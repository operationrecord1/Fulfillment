// Render only Grid and its Quick view. Keep the underlying sheet values intact.
import { safe as esc, validASIN, noPrice, issueTexts, flags } from './library.mjs?v=3'
import { icon } from './view.mjs?v=3'
import { glyph } from './grid-icons.mjs?v=1'

const fmt = (n) => n.toLocaleString('en-US')
const dollars = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const number = (s) =>
  /^[\d,]+$/.test(s) && Number.isSafeInteger(+String(s).replaceAll(',', ''))
    ? fmt(+String(s).replaceAll(',', ''))
    : String(s)
const button = (label, content, attrs = '', cls = 'rg-icon') =>
  `<button type="button" class="${cls}" aria-label="${esc(label)}" ${attrs}>${content}</button>`
const external = (x, cls, content, label = '') =>
  x.link
    ? `<a class="${cls}" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer"${label ? ' aria-label="' + esc(label) + '"' : ''}>${content}</a>`
    : `<span class="${cls}">${content}</span>`
const iconButton = (label, name, attrs) => button(label, glyph(name), attrs + ' title="' + esc(label) + '"')
const field = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`

// A price band from the import is meaningful even when there isn't a single numeric price.
export function gridPrice(x) {
  const raw = String(x.p ?? '').trim()
  const amount = raw
    .replace(/^(?:US(?:D)?\s*)?\$\s*|^USD\s*/i, '')
    .replaceAll(',', '')
    .trim()
  const exact = /^\d+(?:\.\d+)?$/.test(amount)
  if (
    x.priceSource === 'unavailable' ||
    noPrice(x) ||
    !/\d/.test(raw) ||
    /out of stock|unavailable|sold out|no (?:price|offer)|buying options only/i.test(raw) ||
    /^-\s*\$?\d/.test(raw) ||
    (exact && (!Number.isFinite(+amount) || +amount <= 0))
  )
    return { unavailable: true, label: 'Out of stock' }
  if (!exact) return { label: raw }
  const [whole, cents] = dollars.format(+amount).split('.')
  return { whole, cents, label: '$' + whole + '.' + cents }
}

function supplier(x, category, detail = false) {
  const amazon = /^amazon(?:\.com)?$/i.test(x.supplier)
  const logo = amazon ? '<span class="rg-amazon" aria-hidden="true"></span>' : icon('shopping-bag')
  const name = amazon ? 'Amazon' : x.supplier
  const seller = external(
    x,
    'rg-seller',
    logo + '<span>' + esc(name) + '</span>' + (x.link ? icon('arrow-up-right') : ''),
    'View ' + x.t + ' on Amazon',
  )
  const labels = x.labels.join(' · ')
  const cat = (detail ? labels : category) || 'Uncategorized'
  const rendered =
    detail && x.labels.length
      ? x.labels
          .map((label) =>
            button('Show ' + label, esc(label), 'data-show-category="' + esc(label) + '"', 'rg-filter'),
          )
          .join('<span aria-hidden="true"> · </span>')
      : esc(cat)
  const more = !detail && x.labels.length > 1 ? `<small>+${x.labels.length - 1}</small>` : ''
  const trail = x.rowNo ? ' — ' + (x.sheet || 'Sheet') + ' · Row ' + fmt(x.rowNo) : ''
  return `<div class="rg-origin">${seller}<span class="rg-dot"></span>
    <span class="rg-category" title="${esc((labels || cat) + trail)}"><span>${rendered}</span>${more}</span>
    ${detail ? iconButton((labels ? 'Edit' : 'Add') + ' Categories', 'Pencil', 'id="editCategories"') : ''}</div>`
}
function asin(x) {
  if (!validASIN(x.a)) return '<span class="rg-muted">ASIN unavailable</span>'
  return button(
    'Copy ASIN ' + x.a,
    `<code>${esc(x.a)}</code>${glyph('Copy')}${glyph('Check')}<span class="rg-copy-hint" aria-hidden="true"></span>`,
    'data-copy="asin"',
    'rg-asin',
  )
}
function returns(x) {
  const [type, mark] =
    x.ret === 'Returnable'
      ? ['yes', 'RotateCcw']
      : x.ret === 'Non-Returnable'
        ? ['no', 'CircleOff']
        : x.ret === 'Paid Returns'
          ? ['paid', 'RotateCcw']
          : ['unknown', '']
  return `<span class="rg-policy rg-${type}">${mark ? glyph(mark) : icon('circle-help')}${esc(x.ret === 'Unknown' ? 'Returns unknown' : x.ret)}</span>`
}
function offer(x, priceInfo) {
  const { whole, cents, label, unavailable } = priceInfo
  const price = whole
    ? `<strong class="rg-money" aria-label="${label}"><span>$</span>${whole}<span><span class="rg-sr">.</span>${cents}</span></strong>`
    : `<strong class="rg-band${unavailable ? ' rg-out' : ''}">${esc(label)}</strong>`
  const prime =
    x.pr === 'Prime'
      ? '<span class="rg-prime" role="img" aria-label="Prime" title="Prime eligible"></span>'
      : x.pr === 'Non-Prime'
        ? `<span class="rg-basic">${glyph('Truck')}Non-Prime</span>`
        : `<span class="rg-basic">${icon('circle-help')}Prime unknown</span>`
  return `<div class="rg-offer">${price}${prime}</div>`
}
function rating(x) {
  const score = x.r ? x.r.toFixed(1) : ''
  const count = x.c !== '' ? number(x.c) : ''
  const votes = count && (score || count !== '0') ? count + (count === '1' ? ' rating' : ' ratings') : ''
  const label = [score ? score + ' out of 5 stars' : 'No rating', votes].filter(Boolean).join(', ')
  // Stop within the actual star, excluding the gap between stars.
  const stars = score
    ? `<span class="rg-stars" aria-hidden="true">${Array.from(
        { length: 5 },
        (_, i) =>
          `<span style="--fill:${Math.round(Math.min(1, Math.max(0, +score - i)) * 100)}%">${glyph('Star')}${glyph('Star')}</span>`,
      ).join('')}</span><b>${score}</b>`
    : '<span class="rg-muted">No rating</span>'
  return `<div class="rg-rating" role="img" aria-label="${esc(label)}" title="${esc(label)}">${stars}${votes ? '<span class="rg-votes">' + esc(votes) + '</span>' : ''}</div>`
}
function warning(x, alertLabel, priceInfo) {
  if (
    priceInfo.unavailable &&
    /^(?:out of stock|price not found|unavailable|buying options only)$/i.test(x.warning) &&
    !(x.bits & 22)
  )
    return ''
  if (flags(x).length) return alertLabel(x)
  return x.priceSource === 'new-offer' && !priceInfo.unavailable
    ? '<span class="rg-new">New offer</span>'
    : ''
}

export function productCard(x, { box, active, category, image, alertLabel, saved }) {
  const priceInfo = gridPrice(x)
  const title = esc(x.t)
  const long = Array.from(x.t.trim()).length > 80
  return `<article class="rg-card${active ? ' picked' : ''}" data-id="${esc(x.id)}" aria-label="${title}">
    <div class="rg-top">${supplier(x, category)}
      <div class="rg-tools">
      ${iconButton((saved ? 'Unsave ' : 'Save ') + x.t, 'Bookmark', `data-save aria-pressed="${saved}"`)}
      ${iconButton('Actions for ' + x.t, 'Ellipsis', 'data-actions-menu aria-haspopup="menu" aria-expanded="false" aria-controls="rg-actions"')}
      </div>
    </div>
    <div class="rg-picture">
      ${button('Quick view ' + (x.a || x.id), image + `<span class="rg-peek" aria-hidden="true">${glyph('Expand')}Quick view</span>`, 'aria-haspopup="dialog"', 'rg-open')}
      <label class="rg-select">${box}<span>${glyph('Check')}</span></label>
      ${warning(x, alertLabel, priceInfo)}
    </div>
    <div class="rg-info">
      <h2 class="rg-title${long ? ' rg-long' : ''}">${external(x, 'rg-title-link', title)}</h2>
      ${offer(x, priceInfo)}
      ${rating(x)}
    </div>
    <footer class="rg-bottom">${returns(x)}${asin(x)}</footer>
    <span role="status" class="rg-sr rg-announcement"></span>
  </article>`
}

const time = (value) => {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const d = new Date(value)
  const zone = new Intl.DateTimeFormat('en-US', { timeZoneName: 'shortOffset' })
    .formatToParts(d)
    .find((x) => x.type === 'timeZoneName')
    ?.value.replace('GMT', 'UTC')
  return `<time datetime="${d.toISOString()}">${esc(d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }))}${zone ? ' (' + esc(zone) + ')' : ''}</time>`
}
function priceSource(x) {
  if (x.priceSource === 'unavailable') return 'Unavailable on Amazon'
  if (x.priceSource === 'new-offer') return 'First new offer in Buying Options'
  return x.priceSource ? 'Amazon product page' : x.rowNo ? 'Source sheet' : 'Not reported'
}

export function productPreview(x, { index, total, image, selected, duplicates, more, recheck, custom }) {
  const priceInfo = gridPrice(x)
  const length = Array.from(x.t.trim()).length
  const copyTitle = button(
    'Copy full product title, ' + length + ' characters',
    length + ' characters ' + glyph('Copy') + glyph('Check'),
    'data-copy="title" title="Copy title"',
    'rg-copy-title',
  )
  const check = time(x.priceCheckedAt)
  const issues = issueTexts(x).filter(
    (t) => !/^out of stock$/i.test(t) && !(x.bits & 8 && /^missing info(?:rmation)?$/i.test(t)),
  )
  const extra = [...issues]
  if (x.pr === 'Unknown' && x.rawPr) extra.push('Prime in sheet · ' + x.rawPr)
  if (x.ret === 'Unknown' && x.rawRet) extra.push('Returns in sheet · ' + x.rawRet)
  const raw = String(x.p ?? '').trim()
  if (
    raw &&
    priceInfo.unavailable &&
    !/^out of stock$/i.test(raw) &&
    !extra.includes(raw) &&
    !(/buying options/i.test(raw) && extra.some((v) => /buying options/i.test(v)))
  )
    extra.push('Source price · ' + raw)
  return `<div class="rg-inspector">
    <div class="rg-header">
      <div class="rg-nav">
        ${button('Previous product', icon('chevron-left'), 'id="before" ' + (index === 0 ? 'disabled' : ''))}
        <span aria-live="polite">Product ${fmt(index + 1)} of ${fmt(total)}</span>
        ${button('Next product', icon('chevron-right'), 'id="after" ' + (index >= total - 1 ? 'disabled' : ''))}
      </div>
      <div class="rg-tools">
        ${iconButton('Restore original image', 'Undo2', custom ? 'data-restore' : 'data-restore hidden')}
        ${button('Change image', glyph('ImageUp') + '<span>Change image</span>', 'data-image title="Change image on this device"', 'rg-change')}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden aria-label="Choose one product image">
        ${button('Close preview', icon('x'), 'id="close" autofocus')}
      </div>
    </div>
    <div class="rg-content">
      <div class="rg-large">
        ${button('Zoom product image', image + '<span>' + glyph('Maximize2') + glyph('Minimize2') + '</span>', 'aria-pressed="false"', 'rg-zoom')}
        ${button(selected ? 'Deselect product' : 'Select product', glyph('Check'), 'id="pick" aria-pressed="' + selected + '" title="' + (selected ? 'Deselect product' : 'Select product') + '"', 'rg-select')}
      </div>
      <div class="rg-summary">
        ${supplier(x, null, true)}
        <h2>${esc(x.t)}</h2>
        ${rating(x)}
        <dl>
          ${field('Title length', copyTitle)}
          ${field('ASIN<span class="rg-copied" aria-hidden="true"> copied</span>', asin(x))}
          ${field('Return policy', returns(x))}
          ${field('Price source', priceSource(x))}
          ${x.rowNo ? field('Source sheet', esc(x.sheet || 'Sheet') + ' · Row ' + esc(fmt(x.rowNo))) : ''}
          ${check ? field('Sourcefy check', check) : ''}
          ${time(x.amazonCheckedAt) ? field('Amazon check', time(x.amazonCheckedAt)) : ''}
          ${recheck ? field('Supplier', button('Check Supplier', icon('refresh-cw') + 'Check Supplier', 'id="recheck"', 'rg-check')) : ''}
        </dl>
        ${extra.map((v) => `<p class="rg-explain">${icon('triangle-alert')}${esc(v)}</p>`).join('')}
        ${duplicates}${more}
        <div class="rg-footer">${offer(x, priceInfo)}${x.link ? external(x, 'rg-external', 'View on Amazon' + glyph('ExternalLink')) : ''}</div>
      </div>
    </div>
    <span role="status" class="rg-sr rg-announcement"></span>
    <div class="rg-feedback" role="status" hidden></div>
  </div>`
}

export function actionMenu(x, pages) {
  const item = (action, label, shape, attrs = '') =>
    button(
      label,
      shape + '<span>' + esc(label) + '</span>',
      `role="menuitem" tabindex="-1" data-action="${action}" ${attrs}`,
      'rg-action',
    )
  const transfer = pages
    .map(({ name, id }) =>
      item(
        'transfer',
        name,
        glyph(name.toLowerCase() === 'ready to list' ? 'FolderCheck' : 'Clipboard'),
        `data-dest="${esc(id)}"`,
      ),
    )
    .join('')
  return (
    (transfer ? '<div class="rg-menu-label">Copy listing</div>' + transfer + '<hr>' : '') +
    item('title', 'Copy title', glyph('Copy')) +
    (x.link ? item('link', 'Copy product link', icon('link-2')) : '') +
    item('preview', 'Quick view', glyph('Expand'))
  )
}
