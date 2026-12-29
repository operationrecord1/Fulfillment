// Shared between the authenticated Research workspace and its isolated sandbox.
import { splitLabels } from './categories.mjs?v=1'
export const safe = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const validASIN = (s) => /^[A-Z0-9]{10}$/.test(s)
export const amazonImage = (s) =>
  /^https:\/\/(?:m\.media-amazon\.com|images-na\.ssl-images-amazon\.com)\/images\/[IP]\/[-_.%+a-zA-Z0-9,]+\.(?:jpg|jpeg|png|webp|avif)$/.test(
    s,
  )
export const productUrl = (a) => (validASIN(a) ? 'https://www.amazon.com/dp/' + a : '')
export const queryValue = (s) =>
  s.trim().match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([a-z0-9]{10})(?:[\s\/?#]|$)/i)?.[1] || s.trim()
export const allowedImage = (p) =>
  amazonImage(p.firstImage) ||
  (p.preview === true && /^https:\/\/i\.ebayimg\.com\/images\/g\/[\w~-]+\/s-l500\.jpg$/.test(p.firstImage))
export function productView(p) {
  const rating = Number(p.r)
  return {
    ...p,
    t: p.t || p.a || 'Title not reported',
    missingTitle: !p.t,
    link: productUrl(p.a),
    r: rating > 0 && rating <= 5 ? rating : 0,
    c: p.c === 0 ? '0' : p.c ?? '',
    cat: p.cat || '',
    labels: splitLabels(p.cat),
    warning: p.warning || '',
    pr: p.pr || 'Unknown',
    ret: p.ret || 'Unknown',
    supplier: p.supplier || 'Amazon',
    firstImage: allowedImage(p) ? p.firstImage : '',
    duplicates: Array.isArray(p.duplicates) ? p.duplicates : [],
  }
}
export const noPrice = (x) =>
  x.p == null || x.p === '' || /price (?:not found|unavailable|unknown)/i.test(String(x.p))
export function flags(x) {
  const f = []
  if (x.bits & 23) f.push(1)
  if (x.bits & 2) f.push(2)
  if (x.bits & 4) f.push(3)
  if (x.bits & 8) f.push(4)
  return f
}
export function issueTexts(x) {
  const issues = []
  if (x.bits & 16)
    issues.push('Variant changed · The supplier opened another ASIN. Check the selected variant before listing.')
  if (x.bits & 2) issues.push('Below 4 stars' + (x.r ? ' · Rated ' + x.r.toFixed(1) + ' out of 5.' : ''))
  if (x.bits & 4) issues.push('Frequently returned · Check the supplier’s return notice before listing.')
  if (x.warning && !/^(?:below 4(?: stars)?|under 4|<\s*4|frequent(ly)?[ -]return(ed|s)?)$/i.test(x.warning))
    issues.push(
      x.warning.toLowerCase() === 'warning' ? 'Warning · The sheet did not specify the reason.' : x.warning,
    )
  if (x.bits & 8)
    issues.push(
      'Missing information · ' +
        [
          !x.c ? 'reviews' : '',
          x.missingTitle ? 'title' : '',
          noPrice(x) ? 'price' : '',
          x.pr === 'Unknown' ? 'Prime' : '',
          x.ret === 'Unknown' ? 'returns' : '',
        ]
          .filter(Boolean)
          .join(', '),
    )
  if (x.bits & 32)
    issues.push(
      x.photoIssue === 'status-404'
        ? 'Product page not found at the last check.'
        : 'First image not verified. Check the supplier link or import a matching image.',
    )
  return issues
}

// Assemble one batch per sheet boundary. An ASIN may belong to multiple pages but only one product.
export function prepareImport(batches) {
  const parts = [],
    names = new Set(),
    skipped = [],
    warnings = []
  let count = 0,
    duplicate = 0
  for (const b of batches) {
    const name = String(b.name).trim().slice(0, 70) || 'Imported products'
    let page = name.toLowerCase() === 'all products' ? 'Imported products' : name
    const base = page
    for (let i = 2; names.has(page.toLowerCase()); i++) page = base + ' (' + i + ')'
    names.add(page.toLowerCase())
    const products = new Map()
    for (const x of b.rows) {
      if (!validASIN(x.a) || x.conflict) {
        skipped.push(name + ' · ' + x.rowNo)
        continue
      }
      const old = products.get(x.a)
      if (old) {
        duplicate++
        if ((old.duplicates?.length || 0) < 25)
          (old.duplicates ??= []).push({ rowNo: x.rowNo, title: x.t.slice(0, 200) })
        if (!old.image && amazonImage(x.firstImage)) old.image = x.firstImage
        continue
      }
      if (x.firstImage && !amazonImage(x.firstImage)) warnings.push(name + ' · ' + x.rowNo)
      const row = {
        page,
        sheet: name,
        rowNo: x.rowNo,
        a: x.a,
        t: x.t || '',
        p: x.p || '',
        c: x.c || '',
        pr: x.pr,
        ret: x.ret,
        warning: x.warning || '',
        r: x.r || 0,
        cat: x.cat || '',
        image: amazonImage(x.firstImage) ? x.firstImage : '',
        rawPr: x.rawPr,
        rawRet: x.rawRet,
      }
      if (x.photoIssue) row.photoIssue = x.photoIssue
      products.set(x.a, row)
    }
    let bytes = 0,
      rows = []
    for (const row of products.values()) {
      const n = new TextEncoder().encode(JSON.stringify(row)).length
      if (n > 15000) throw Error(name + ' · Check the long text in row ' + row.rowNo + '.')
      if (rows.length === 400 || bytes + n > 800000) {
        parts.push(rows)
        rows = []
        bytes = 0
      }
      bytes += n
      rows.push(row)
      count++
    }
    if (rows.length) parts.push(rows)
  }
  if (parts.length > 500 || count > 100000 || names.size > 100)
    throw Error('Import up to 100,000 rows and 100 sheets at a time.')
  if (!count) throw Error('No matching Amazon ASINs. Check the supplier or ASIN column.')
  if (skipped.length)
    throw Error(
      'Check the Amazon links and ASINs in ' +
        skipped.slice(0, 4).join(', ') +
        (skipped.length > 4 ? ' and ' + (skipped.length - 4) + ' other rows' : '') +
        '. Nothing was saved.',
    )
  return { parts, count, duplicate, ignoredImages: warnings.length, job: crypto.randomUUID() }
}

export async function connect(client, storeId, signal) {
  if (storeId === 'sandbox-preview') {
    const { preview } = await import('./preview.mjs?v=2')
    const { data, error } = await client.functions.invoke('research-products', {
      body: { action: 'list', store_id: storeId },
    })
    if (error) throw error
    return preview(data.items)
  }
  if (!storeId) throw Error('Choose a store to start Research.')
  async function rpc(operation, request = {}) {
    if (signal.aborted) throw new DOMException('Closed', 'AbortError')
    const call = client.rpc('research_library', { operation, request: { ...request, store_id: storeId } })
    const { data, error } = await (call.abortSignal ? call.abortSignal(signal) : call)
    if (error) throw Error(error.message || 'Could not open Research.')
    if (!data) throw Error('No reply from Research. Please try again.')
    return data
  }
  async function single(url, file) {
    if (file?.size > 6000000) throw Error('Choose an Amazon HTML file smaller than 6 MB.')
    const { error, data } = await client.functions.invoke('research-products', {
      body: {
        store_id: storeId,
        url,
        action: file ? 'import_html' : 'import',
        ...(file ? { html: await file.text() } : {}),
      },
    })
    if (error) {
      let reason
      try {
        reason = (await error.context.json()).error
      } catch {}
      throw Error(reason || error.message || 'Unable to check this product.')
    }
    if (!data?.id) throw Error(data?.error || 'This product could not be saved.')
    return data
  }
  function watch(onChange) {
    if (!client.channel || signal.aborted) return
    const channel = client
      .channel('research:' + storeId + ':' + crypto.randomUUID())
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'research_library_changes', filter: 'store_id=eq.' + storeId },
        (event) => onChange(Number(event.new?.revision) || 0),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') onChange(0)
      })
    signal.addEventListener(
      'abort',
      () => {
        void client.removeChannel(channel)
      },
      { once: true },
    )
  }
  return { rpc, watch, single }
}
