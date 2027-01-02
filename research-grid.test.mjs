import test from 'node:test'
import assert from 'node:assert/strict'
import { productView } from './research/library.mjs'
import { gridPrice, productCard, productPreview, actionMenu } from './research/grid.mjs'

const product = (props) =>
  productView({
    id: 'example',
    a: 'B000000001',
    t: 'Card '.repeat(15) + 'title',
    r: 4.4,
    c: '1267',
    cat: 'Home | Office',
    p: '$19.95',
    pr: 'Prime',
    ret: 'Returnable',
    ...props,
  })
const card = (x) =>
  productCard(x, {
    category: x.labels[0],
    box: '<input type="checkbox">',
    image: '<img>',
    alertLabel: () => '',
    saved: false,
  })

test('Grid shows Out of stock in the price position without changing source or export values', () => {
  for (const p of [
    null,
    undefined,
    '',
    '  ',
    0,
    '$0.00',
    '—',
    'Price not found',
    'Buying Options Only',
    'Unavailable',
    'Out of Stock',
    'N/A',
  ]) {
    const row = Object.freeze(product({ p, pr: 'Non-Prime' }))
    const rendered = card(row)
    assert.match(rendered, /rg-offer[^]*?rg-out">Out of stock<\/strong>[^]*?Non-Prime[^]*?rg-rating/)
    assert.doesNotMatch(rendered, /rg-money/)
    assert.equal(row.p, p)
  }
  assert.equal(gridPrice({ p: '$28.99', priceSource: 'unavailable' }).unavailable, true)
})

test('Grid keeps numeric offers, cents, and actual imported ranges', () => {
  for (const [p, expected] of [
    [23, '$23.00'],
    ['$1,455.70', '$1,455.70'],
    ['2.9', '$2.90'],
    ['0.01', '$0.01'],
    ['Up to $15', 'Up to $15'],
    ['$10 - $20', '$10 - $20'],
  ])
    assert.equal(gridPrice({ p }).label, expected)
  assert.match(card(product({ p: 23.99, priceSource: 'new-offer' })), /New offer/)
})

test('One photo, two-line title, price and Prime before rating, then policy and ASIN', () => {
  const row = product()
  const html = card(row)
  assert.equal(row.t.length, 80)
  assert.ok(html.includes(row.t))
  assert.doesNotMatch(html, /rg-long/)
  assert.equal(html.match(/<img>/g).length, 1)
  const order = [
    'rg-seller',
    'rg-category',
    'data-save',
    'data-actions-menu',
    'rg-picture',
    'rg-title-link',
    'rg-money',
    'rg-prime',
    'rg-rating',
    'rg-policy',
    'rg-asin',
  ].map((k) => html.indexOf(k))
  assert.ok(order.every((o, i) => o >= 0 && (!i || order[i - 1] < o)))
  assert.match(html, /href="https:\/\/www\.amazon\.com\/dp\/B000000001"/)
  assert.match(html, /4\.4 out of 5 stars, 1,267 ratings/)
  assert.match(html, /--fill:40%/)
  assert.match(html, /data-copy="asin"/)
})

test('Unknown statuses stay distinct, and missing data never fabricates a rating or supplier link', () => {
  const html = card(product({ pr: 'Unknown', ret: 'Unknown', r: null, c: 0, a: '' }))
  assert.match(html, /Prime unknown/)
  assert.match(html, /Returns unknown/)
  assert.match(html, /No rating/)
  assert.match(html, /ASIN unavailable/)
  assert.doesNotMatch(html, /href=|rg-prime|rg-stars|0 ratings/)
  assert.match(card(product({ r: 0, c: '200 - 500' })), /200 - 500 ratings/)
})

test('Quick view uses only available product data and keeps sheet content inert', () => {
  const row = product({
    t: '<img src=x> quoted " name',
    sheet: 'A & B',
    rowNo: 3,
    cat: 'Tools | <script>',
    priceCheckedAt: '2026-05-10T02:00:00Z',
  })
  const html = productPreview(row, {
    index: 2,
    total: 98,
    image: '',
    selected: false,
    duplicates: '',
    more: '',
  })
  assert.match(html, /Product 3 of 98/)
  assert.match(html, /A &amp; B · Row 3/)
  assert.match(html, /&lt;img src=x&gt;/)
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /Sourcefy check/)
  assert.doesNotMatch(html, /<script>|<img src=x>|Amazon check/)
  assert.equal((html.match(/type="file"/g) || []).length, 1)
  assert.doesNotMatch(html, /multiple/)
  assert.match(html, /data-show-category="Tools"/)
})

test('Listing actions expose the available copy destinations and never request a move', () => {
  const html = actionMenu(product(), [{ id: 'one', name: 'Needs Review' }])
  assert.match(html, /data-dest="one"/)
  assert.match(html, /Needs Review/)
  assert.match(html, /Copy product link/)
  assert.match(html, /Copy title/)
  assert.match(html, /Quick view/)
  assert.doesNotMatch(html, /Ready to List|data-action="move"/)
})
