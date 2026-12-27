import { photoQueue } from './research/photos.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import reader from './research/sheet-reader.js'
import {
  prepareImport,
  productUrl,
  productView,
  queryValue,
  amazonImage,
  issueTexts,
} from './research/library.mjs'
import { preview } from './research/preview.mjs'
import { exportHeader, exportRow } from './research/sheets.mjs'
const a = 'B000000001',
  b = 'B000000002',
  c = 'B000000003'
const src = 'https://m.media-amazon.com/images/I/synthetic+image._AC_SL400_.jpg'
test('Research keeps exact prices, star ratings, counts and a single return notice', () => {
  const item = productView({ a, t: 'Example', p: '37.99', r: 4, c: '14,588', bits: 5,
    warning: 'Frequent Return', firstImage: src, pr: 'Prime', ret: 'Returnable' })
  const exported = exportRow(item)
  assert.equal(exportHeader[4], 'Price (USD)')
  assert.equal(exportHeader[6], 'Rating Count')
  assert.equal(exported[4], 37.99)
  assert.equal(exported[6], 14588)
  assert.equal(exported[9], 4)
  assert.equal(exported[11], src)
  assert.equal(issueTexts(item).length, 1)
  assert.equal(exportRow(productView({ a, p: null, c: 0 }))[6], 0)
  assert.equal(exportRow(productView({ a, p: null }))[4], '')
  const rows = [exportHeader, exported.map(String)]
  const tab = { rows, header: reader.findTable(rows) }
  const result = reader.profile(tab)
  assert.equal(result.map.price, 4)
  assert.equal(result.map.reviews, 6)
  assert.equal(tab.products[0].r, 4)
  assert.equal(tab.products[0].firstImage, src)
})
const header = [
  'Supplier',
  'Title',
  'Note',
  'IDEA 1',
  'IDEA 2',
  'IDEA 3',
  'ASIN',
  'Reference Link',
  'Amazon Link',
  'Price Range',
  'Warning',
  'Review Count',
  'Prime Check',
  'Retun Policy',
  'First Image',
]
function row(asin, extra = {}) {
  return Object.assign(
    [
      productUrl(asin),
      'A, “quoted” title',
      '',
      '',
      '',
      '',
      asin,
      'https://www.ebay.com/itm/123',
      productUrl(asin),
      '$10 – $20',
      'Warning',
      '1,001+',
      'Non-Prime',
      'Paid Returnable',
      src,
    ],
    extra,
  )
}
function parse(rows) {
  const sheet = { name: 'Copy', rows, header: reader.findTable(rows) }
  return { summary: reader.profile(sheet), rows: sheet.products }
}
test('sheet detection ignores eBay reference, reads actual row numbers and preserves sheet-provided values', () => {
  const { summary, rows } = parse([
    ['Welcome'],
    [],
    header,
    row(a),
    [],
    row(b, { 0: '', 13: 'Non-Returnable', 14: src + '|https://example.org/another.png' }),
    row(c, { 8: '', 12: '', 13: '', 10: '' }),
    [],
  ])
  assert.deepEqual([summary.header, summary.first, summary.last, summary.count], [3, 4, 7, 3])
  assert.deepEqual(
    rows.map((x) => x.rowNo),
    [4, 6, 7],
  )
  assert.equal(rows[0].c, '1,001+')
  assert.equal(rows[0].pr, 'Non-Prime')
  assert.equal(rows[0].ret, 'Paid Returns')
  assert.equal(rows[0].rawRet, 'Paid Returnable')
  assert.equal(rows[1].ret, 'Non-Returnable')
  assert.equal(rows[2].ret, 'Unknown')
  assert.equal(rows[2].pr, 'Unknown')
  assert.deepEqual(
    rows.map((x) => x.link),
    [a, b, c].map(productUrl),
  )
  assert.ok(rows.every((x) => x.firstImage === src))
  assert.equal(rows[0].warning, 'Warning')
  assert.deepEqual(issueTexts({ ...rows[0], bits: 1 }), ['Warning · The sheet did not specify the reason.'])
  assert.equal(rows[2].warning, '')
  assert.ok(!Object.values(summary.map).includes(7))
})
test('XLSX excludes marked redirects only, retaining ordinary cell highlights', () => {
  const cells = (r) => r.map((v) => ({ v }))
  const red = (r, n) => cells(r).map((x, i) => (i < n ? { ...x, s: { fgColor: { rgb: 'FFB0B0' } } } : x))
  const { summary, rows } = parse(
    reader.sheetRows([[], cells(header), red(row(a), 14), red(row(b), 3), cells(row(c))]),
  )
  assert.equal(summary.marked, 1)
  assert.deepEqual(
    rows.map((x) => x.a),
    [b, c],
  )
})
test('a different ASIN in a supplier URL prevents a mislinked import', () => {
  const { summary, rows } = parse([header, row(a, { 8: productUrl(b) })])
  assert.equal(summary.invalid, 1)
  assert.throws(() => prepareImport([{ name: 'Tab', rows }]), /No matching|Check the Amazon links/)
  assert.equal(queryValue(productUrl(a) + '?th=1'), a)
  assert.equal(productUrl('untrusted'), '')
})
test('import uses one Amazon image, merges ASINs only within the same page, and records source rows', () => {
  const { rows } = parse([header, row(a), row(a), row(b, { 14: 'https://tracking.example/image.jpg' })])
  const plan = prepareImport([
    { name: 'Copy', rows },
    { name: 'Research', rows: rows.slice(0, 1) },
  ])
  assert.equal(plan.count, 3)
  assert.equal(plan.duplicate, 1)
  assert.equal(plan.ignoredImages, 1)
  assert.equal(plan.parts[0][0].image, src)
  assert.equal(plan.parts[0][0].duplicates[0].rowNo, 3)
  assert.equal(plan.parts[0][1].image, '')
  assert.equal(plan.parts[1][0].page, 'Research')
  assert.equal(productView({ ...rows[0], firstImage: 'javascript:invalid' }).firstImage, '')
  assert.equal(amazonImage('https://m.media-amazon.com.other.site/images/I/x.jpg'), false)
})
test('ten thousand products are chunked in source order without an individual request per row', () => {
  const rows = Array.from({ length: 10000 }, (_, i) => ({
    rowNo: i + 3,
    a: 'T' + String(i).padStart(9, '0'),
    firstImage: src,
    pr: 'Prime',
    ret: 'Returnable',
  }))
  const plan = prepareImport([{ name: 'Copy', rows }])
  assert.equal(plan.count, 10000)
  assert.equal(plan.parts.length, 25)
  assert.deepEqual(
    plan.parts.flat().map((x) => x.a),
    rows.map((x) => x.a),
  )
})
test('sandbox keeps page membership isolated across previews, respects filters and skips duplicates', async () => {
  const source = [a, b, c].map((asin, i) => ({
    data: {
      asin,
      title: asin,
      image: src,
      prime: i !== 1,
      returnable: i !== 2,
      rating: 4.5,
      price: 10,
      ratingCount: 50,
    },
  }))
  const { rpc } = preview(source),
    state = { offset: 0, size: 50 }
  const base = await rpc('init', state)
  const { ids } = await rpc('range', { offset: 0, size: 2 })
  const dest = base.pages[0].id
  assert.equal((await rpc('transfer', { dest, ids })).added, 2)
  assert.equal((await rpc('transfer', { dest, ids })).added, 0)
  const filtered = await rpc('list', { ...state, page: dest, filters: { pr: 'Non-Prime', ret: 'Returnable' } })
  assert.deepEqual(
    filtered.items.map((x) => x.a),
    [b],
  )
  assert.equal((await preview(source).rpc('init', state)).pages[0].count, 0)
})
test('only two first photos load at once, work follows the viewport and errors do not loop', () => {
  let observe
  const prev = globalThis.IntersectionObserver
  globalThis.IntersectionObserver = class {
    constructor(cb) {
      observe = cb
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  try {
    const started = [],
      errors = []
    const ctrl = new AbortController()
    class Thumbnail extends EventTarget {
      constructor(index) {
        super()
        this.dataset = { photo: 'image' + index }
        this.isConnected = true
      }
      set src(v) {
        started.push(v)
      }
      removeAttribute() {}
      finish(ok = true) {
        this.complete = true
        this.naturalWidth = this.naturalHeight = ok ? 300 : 0
        this.dispatchEvent(new Event(ok ? 'load' : 'error'))
      }
    }
    const imgs = Array.from({ length: 50 }, (_, k) => new Thumbnail(k))
    const queue = photoQueue({
      scroller: { querySelectorAll: () => imgs },
      signal: ctrl.signal,
      onError: (img) => errors.push(img),
    })
    queue.render()
    assert.equal(started.length, 0)
    observe(imgs.slice(0, 6).map((target) => ({ target, isIntersecting: true })))
    assert.deepEqual(started, ['image0', 'image1'])
    observe([{ target: imgs[3], isIntersecting: false }])
    imgs[0].finish(false)
    assert.equal(started[2], 'image2')
    imgs[1].finish()
    assert.equal(started[3], 'image4')
    const details = new Thumbnail(40)
    queue.showDetail({ querySelector: () => details })
    imgs[2].finish()
    assert.equal(started[4], 'image40')
    imgs[4].finish()
    imgs[5].finish()
    details.finish()
    assert.equal(started.length, 6)
    const repeated = new Thumbnail(0)
    observe([{ target: repeated, isIntersecting: true }])
    assert.equal(started.length, 6)
    assert.equal(errors.length, 2)
    ctrl.abort()
    observe([{ target: imgs[6], isIntersecting: true }])
    assert.equal(started.length, 6)
  } finally {
    if (prev) globalThis.IntersectionObserver = prev
    else delete globalThis.IntersectionObserver
  }
})
