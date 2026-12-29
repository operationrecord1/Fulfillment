// The sandbox has no reference to a production RPC, a real store, or a shared storage key.
import { productView, flags } from './library.mjs?v=3'
import { matchesCategories, categoryOptions, joinLabels } from './categories.mjs?v=1'
const lower = (x) =>
  /^(?:up to|under|below|<)/i.test(String(x))
    ? 0
    : Number(
        String(x)
          .replaceAll(',', '')
          .match(/\d+(?:\.\d+)?/)?.[0] ?? NaN,
      )
const makePage = (name) => ({ name, id: crypto.randomUUID(), ids: new Set() })
export function preview(source) {
  const data = new Map(),
    pages = [makePage('Ready to List'), makePage('Needs Review')],
    cache = new Map(),
    receipts = new Map()
  let revision = 1
  const byId = (id) => pages.find((p) => p.id === id)
  function insert(x) {
    const found = cache.get(x.a)
    if (found) return found
    const id = crypto.randomUUID()
    const v = productView({ ...x, id, firstImage: x.image })
    v.bits =
      (v.warning ? 1 : 0) |
      ((v.r > 0 && v.r < 4) || /below 4|under 4|<\s*4/i.test(v.warning) ? 2 : 0) |
      (/frequent(ly)?[ -]return/i.test(v.warning) ? 4 : 0) |
      (v.missingTitle || !v.c || !v.p || /price not found/i.test(v.p) || v.pr === 'Unknown' || v.ret === 'Unknown'
        ? 8
        : 0) |
      (v.photoIssue === 'variant-changed' ? 16 : v.firstImage ? 0 : 32)
    data.set(id, v)
    cache.set(x.a, id)
    return id
  }
  for (const { data: x } of source)
    insert({
      preview: true,
      a: x.asin,
      t: x.title,
      cat: x.category || x.sheet?.category || x.cat || '',
      p: x.price,
      r: x.rating,
      c: x.ratingCount,
      pr: x.prime === true ? 'Prime' : x.prime === false ? 'Non-Prime' : 'Unknown',
      ret: x.returnable === false ? 'Non-Returnable' : x.returnable === true ? 'Returnable' : 'Unknown',
      image: x.image,
      warning: x.warning,
    })
  const jobs = new Map()
  function resolve(o) {
    const f = o.filters || {},
      s = o.q?.toLowerCase() || ''
    const base = o.page ? [...byId(o.page).ids].map((id) => data.get(id)) : [...data.values()]
    return base.filter((x) => {
      const w = f.warning
      return (
        (x.t + ' ' + x.a).toLowerCase().includes(s) &&
        matchesCategories(x, f) &&
        ['supplier', 'pr', 'ret'].every((k) => !f[k] || x[k] === f[k]) &&
        (!f.min || lower(x.p) >= +f.min) &&
        (!f.max || lower(x.p) <= +f.max) &&
        (!f.count || lower(x.c) >= +f.count) &&
        (!f.r || x.r >= +f.r) &&
        (!f.band || x.p === f.band) &&
        (!f.reviews || x.c === f.reviews) &&
        (!w ||
          (w === 'No warning' && !(x.bits & 23)) ||
          (w === 'Any warning' && x.bits & 23) ||
          (w === 'Missing info' && x.bits & 8) ||
          (w === 'Below 4' && x.bits & 2) ||
          (w === 'Frequently returned' && x.bits & 4) ||
          (w === 'Variant changed' && x.bits & 16) ||
          (w === 'Image unavailable' && x.bits & 32) ||
          x.warning === w)
      )
    })
  }
  async function rpc(operation, o = {}) {
    if (operation === 'revision') return { revision }
    if (operation === 'get') return { data: data.get(o.id) }
    if (operation === 'setCategories') {
      const row = data.get(o.id)
      if (!row || row.a !== o.asin || row.cat !== o.previous)
        throw Error('This product changed. Refresh and try again.')
      if (!o.categories?.length || joinLabels(o.categories).length > 256) throw Error('Check the selected categories.')
      row.labels = [...o.categories]
      row.cat = joinLabels(row.labels)
      revision++
      return { cat: row.cat }
    }
    if (operation === 'stage') {
      if (!jobs.has(o.job)) jobs.set(o.job, [])
      jobs.get(o.job)[o.part] = o.rows
      return { part: o.part, rows: o.rows.length }
    }
    if (operation === 'abort') {
      jobs.delete(o.job)
      return {}
    }
    if (operation === 'finish') {
      if (receipts.has(o.job)) return receipts.get(o.job)
      const saved = new Map(),
        before = data.size
      for (const x of jobs.get(o.job).flat()) {
        let p = pages.find((t) => t.name.toLowerCase() === x.page.toLowerCase())
        if (!p) {
          p = makePage(x.page)
          pages.push(p)
        }
        const id = insert(x)
        if (!saved.has(p.id)) saved.set(p.id, { id: p.id, name: p.name, added: 0 })
        if (!p.ids.has(id)) saved.get(p.id).added++
        p.ids.add(id)
      }
      jobs.delete(o.job)
      revision++
      const res = { added: data.size - before, pages: [...saved.values()] }
      receipts.set(o.job, res)
      return res
    }
    if (operation === 'newPage' || operation === 'transfer') {
      let dest = byId(o.dest)
      if (!dest) {
        dest = makePage(o.name)
        pages.push(dest)
      }
      let added = 0
      for (const id of o.ids || []) {
        if (dest.ids.has(id)) continue
        dest.ids.add(id)
        added++
        if (o.move) byId(o.page).ids.delete(id)
      }
      revision++
      return { added, id: dest.id }
    }
    let list = resolve(o),
      counts = [list.length, 0, 0, 0, 0]
    for (const x of list) for (const i of flags(x)) counts[i]++
    if (o.group) list = list.filter((x) => flags(x).includes(o.group))
    if (operation === 'count') return { count: list.length }
    if (o.sort) {
      const kind = ['', 'p', 'p', 'c', 'r'][o.sort]
      list.sort((a, b) => {
        const x = lower(a[kind]),
          y = lower(b[kind])
        return Number.isNaN(x) ? Number(!Number.isNaN(y)) : Number.isNaN(y) ? -1 : o.sort === 1 ? x - y : y - x
      })
    }
    const items = list.slice(o.offset, o.offset + o.size)
    if (operation === 'range') return { ids: items.map((x) => x.id) }
    const values = (k) => [...new Set([...data.values()].map((x) => x[k]).filter(Boolean))].sort()
    return {
      revision,
      items,
      counts,
      allCount: data.size,
      pages: pages.map((p) => ({ id: p.id, name: p.name, count: p.ids.size })),
      options: {
        supplier: values('supplier'),
        ...categoryOptions(data.values()),
        ret: values('ret'),
        warning: values('warning'),
        band: values('p').filter((x) => isNaN(x)),
        reviews: values('c').filter((x) => isNaN(x)),
      },
    }
  }
  return { rpc, watch() {}, sandbox: true }
}
