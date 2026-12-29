import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preview } from './research/preview.mjs'
import { productView, prepareImport, queryValue } from './research/library.mjs'
import { exportHeader, exportRow } from './research/sheets.mjs'
import {
  groups, groupFor, categoryQuery, searchLabel, splitLabels, joinLabels, withoutCategories,
} from './research/categories.mjs'

const samples = [
  ['Garden lights', 'Garden | Home | Christmas'],
  ['Outdoor light', 'Garden | Electronics | Winter'],
  ['Indoor light', 'Home | Electronics'],
  ['Snow gloves', 'Fashion | Winter'],
  ['Infant fruit snack', 'Baby | Grocery'],
  ['Foam ball', 'Sports & Outdoors | Toys & Hobbies'],
  ['Valve spring', 'Tools | Automotive'],
  ['Seedling tray', 'Garden | Spring'],
]
const library = () => preview(samples.map(([title, category], i) => ({
  data: { title, category, asin: 'T00000000' + i, price: '12.99', rating: 4, ratingCount: 71 },
})))
const base = { offset: 0, size: 50 }

test('Research labels are distinct, filterable and keep the workbook field intact', () => {
  const all = Object.values(groups).flat()
  assert.equal(new Set(all).size, all.length)
  for (const [k, names] of Object.entries(groups)) for (const name of names) assert.equal(groupFor(name), k)
  assert.deepEqual(splitLabels('Tools | Home | Home'), ['Tools', 'Home'])
  assert.deepEqual(splitLabels(null), [])
  for (const [i, [t, cat]] of samples.entries()) {
    const p = productView({ a: 'T00000000' + i, t, cat, rowNo: 4 })
    assert.equal(joinLabels(p.labels), cat)
    const saved = exportRow(p)[exportHeader.indexOf('Category')]
    assert.equal(saved, cat)
    assert.equal(prepareImport([{ name: 'Copy', rows: [{ ...p, cat: saved }] }]).parts[0][0].cat, cat)
  }
})

test('Search recognizes short category names, retaining title, link and ASIN searches', async () => {
  const { rpc } = library(), { options } = await rpc('init', base)
  for (const [text, title] of [['toys', 'Foam ball'], ['Sports', 'Foam ball'], ['hobbies', 'Foam ball'],
    ['Spring', 'Seedling tray'], ['4th of July', undefined], ['XMAS', 'Garden lights'],
    ['fruit', 'Infant fruit snack'], ['https://www.amazon.com/dp/T000000003', 'Snow gloves']]) {
    const result = await rpc('list', { ...base, ...categoryQuery({}, queryValue(text), options) })
    assert.equal(result.items[0]?.t, title)
  }
  assert.equal(searchLabel('FATHER’S DAY', { cat: ["Father's Day"] }), "Father's Day")
  assert.equal(searchLabel('garden', { cat: [] }), '')
})

test('Any, all and intersecting groups return each ASIN once across list, range and export', async () => {
  const { rpc } = library(), init = await rpc('init', base)
  assert.equal(init.options.categoryCounts.Garden, 3)
  assert.equal(init.options.categoryCounts.Winter, 2)
  assert.equal(init.options.categoryCounts['Home | Electronics'], undefined)
  for (const [filters, n] of [
    [{ categories: ['Home', 'Garden'] }, 4],
    [{ categories: ['Home', 'Garden'], match: 'all' }, 1],
    [{ categories: ['Garden'], seasons: ['Winter', 'Spring'] }, 2],
    [{ categories: ['Home'], occasions: ['Christmas'] }, 1],
    [{ categories: ['Grocery', 'Baby'], match: 'all' }, 1],
    [{ categories: ['Fashion'], seasons: ['Spring'] }, 0],
    [{ cat: 'Electronics', categories: ['Garden'] }, 1],
    [{ categories: ['Garden'], min: 20 }, 0],
  ]) {
    const q = { ...base, filters }
    const { items } = await rpc('list', q)
    assert.equal(new Set(items.map((p) => p.a)).size, n)
    assert.equal((await rpc('count', q)).count, n)
    assert.deepEqual((await rpc('range', q)).ids, items.map((p) => p.id))
    assert.deepEqual((await rpc('export', q)).items, items)
  }
  assert.deepEqual(withoutCategories({ categories: ['Baby'], seasons: ['Winter'], match: 'all', min: 8 }), { min: 8 })
})

test('Quick View edits follow the product to Ready to List and stay in the sandbox instance', async () => {
  const { rpc } = library(), before = await rpc('init', base)
  const item = before.items[0], dest = before.pages[0].id
  await rpc('transfer', { ids: [item.id], dest })
  const request = { id: item.id, asin: item.a, previous: item.cat, categories: ['Home', 'Winter'] }
  await assert.rejects(() => rpc('setCategories', { ...request, asin: 'T000000009' }), /changed/)
  await rpc('setCategories', request)
  await assert.rejects(() => rpc('setCategories', request), /changed/)
  const updated = await rpc('list', { ...base, page: dest, filters: { seasons: ['Winter'] } })
  assert.equal(updated.items[0].a, item.a)
  assert.equal(updated.options.categoryCounts.Winter, 3)
  assert.equal((await library().rpc('init', base)).items[0].cat, request.previous)
})
