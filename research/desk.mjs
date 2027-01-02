import { createGrid } from './grid-controls.mjs?v=1'
import { photoQueue } from './photos.mjs?v=1'
import { layout, icon } from './view.mjs?v=3'
import {
  groupFor, selections, withoutCategories, categoryQuery, searchLabel,
} from './categories.mjs?v=1'
import { categoryDialog } from './category-dialog.mjs?v=1'
import {
  safe,
  productView,
  allowedImage,
  queryValue,
  flags,
  noPrice,
  issueTexts,
  connect,
} from './library.mjs?v=3'
import { importTools, saveWorkbook, saveBlob, exportRow, exportHeader } from './sheets.mjs?v=4'

const button = (a, t, c = '') => '<button type="button" class="' + c + '" ' + a + '>' + t + '</button>'
const fmt = (n) => n.toLocaleString('en-US')
const workerCSS = new URL('./workspace.css?v=4', import.meta.url)
const groups = ['All', 'Warnings', 'Below 4 stars', 'Frequently returned', 'Missing info']
const labels = {
  supplier: 'Supplier',
  min: 'Min price ($)',
  max: 'Max price ($)',
  pr: 'Prime',
  ret: 'Returns',
  r: 'Min stars',
  count: 'Min rating count',
  warning: 'Warning',
  band: 'Price range',
  reviews: 'Rating count range',
}
const columnNames = [
  '<input type="checkbox" id="all" aria-label="Select current page">',
  'Supplier',
  'Title',
  'Price (USD)',
  'Warning',
  'Rating Count',
  'Prime',
  'Return Policy',
  '',
]
const pageDefault = { name: 'All Products', count: 0, id: null }

export async function mount({ page: host, client, storeId, signal }) {
  const [api, css] = await Promise.all([
    connect(client, storeId, signal),
    fetch(workerCSS).then((r) => {
      if (!r.ok) throw Error('Styles unavailable')
      return r.text()
    }),
  ])
  if (signal.aborted) return
  const { rpc } = api
  const parent = host.closest('.om')
  const bar = parent?.querySelector('.om-head')
  const mobileNav = parent?.querySelector('.workspace-primary-nav')
  const frame = document.createElement('div')
  frame.style.cssText = 'height:100%;min-width:0'
  const root = frame.attachShadow({ mode: 'open' })
  const outside = document.createElement('div')
  outside.setAttribute('data-actions', '')
  const actions = outside.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = css
  const $ = (id) => root.getElementById(id) || actions.getElementById(id)
  root.innerHTML = layout
  root.prepend(style)
  actions.append(style.cloneNode(true))
  const head = root.querySelector('header'),
    main = root.querySelector('main'),
    modal = $('modal')
  root.querySelectorAll('[data-i]').forEach((i) => (i.outerHTML = icon(i.dataset.i)))
  host.replaceChildren(frame)
  function fit() {
    const visible = bar && bar.offsetHeight > 0,
      wide = visible && bar.clientWidth >= 850
    if (wide && head.parentNode !== actions) {
      bar.insertBefore(outside, bar.querySelector('.om-report-nav'))
      actions.append(head)
    } else if (!wide && head.parentNode !== main) {
      outside.remove()
      main.prepend(head)
    }
    let space = 0
    if (mobileNav && getComputedStyle(mobileNav).position === 'fixed') {
      const r = mobileNav.getBoundingClientRect()
      if (r.top > innerHeight / 2) space = Math.max(0, innerHeight - r.top)
    }
    host.style.setProperty('--research-nav-height', space + 'px')
    if (!visible) host.style.setProperty('--mobile-header-height', '0px')
    else host.style.removeProperty('--mobile-header-height')
  }
  const resize = new ResizeObserver(fit)
  for (const node of [host, bar, mobileNav]) if (node) resize.observe(node)
  fit()
  let page = null,
    work = [],
    allCount = 0,
    filters = {},
    focusGroup = 0,
    offset = 0,
    size = 50,
    total = 0,
    mode = innerWidth < 760 ? 1 : 0,
    list = [],
    counts = [0, 0, 0, 0, 0],
    revision = null,
    options = {},
    picked = new Set(),
    timer,
    debounce,
    liveTimer,
    serial = 0,
    pending = 0,
    saving = false,
    loading = false,
    writing = false,
    ready = false,
    query = '',
    order = 0,
    exporting = false
  const currentTab = () => work.find((t) => t.id === page) || { ...pageDefault, count: allCount }
  const state = (f = filters) => ({
    page, ...categoryQuery(f, query, options), group: focusGroup, sort: order, offset, size, revision,
  })
  const notice = $('notice')
  function notify(text) {
    if (signal.aborted) return
    notice.textContent = text
    notice.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => (notice.hidden = true), 4800)
  }
  function fail(error) {
    if (!signal.aborted) notify(error?.message || 'Could not complete the request.')
  }
  function setBusy(active) {
    loading = active
    main.setAttribute('aria-busy', String(active))
    $('scroll').inert = active
    $('pager').inert = active
    for (const k of ['range', 'filters', 'categories', 'exporter', 'newPage', 'saveExcel', 'importer'])
      $(k).disabled =
        !ready ||
        (active && (k === 'range' || k === 'filters' || k === 'categories' || k === 'exporter')) ||
        (exporting && (k === 'saveExcel' || k === 'exporter'))
  }
  async function refresh({ reset = false, preserve = false } = {}) {
    if (signal.aborted) return false
    clearTimeout(debounce)
    if (reset) {
      offset = 0
      picked.clear()
    }
    const run = ++serial,
      scroll = $('scroll').scrollTop
    setBusy(true)
    try {
      const data = await rpc(ready ? 'list' : 'init', state())
      if (signal.aborted || run !== serial) return false
      work = data.pages
      allCount = data.allCount
      list = data.items.map(productView)
      counts = data.counts
      total = counts[focusGroup]
      revision = data.revision
      if (data.options) options = data.options
      ready = true
      if (offset && offset >= total) {
        offset = Math.max(0, (Math.ceil(total / size) - 1) * size)
        return refresh()
      }
      if (picked.size && currentTab().count === 0) picked.clear()
      draw()
      if (preserve) $('scroll').scrollTop = scroll
      return true
    } catch (error) {
      if (run !== serial || signal.aborted) return false
      if (preserve && ready) {
        notify('Could not update Research. Showing the last saved view.')
        return false
      }
      list = []
      total = 0
      $('results').innerHTML =
        '<div class="empty"><h2>Research could not load</h2><p>' +
        safe(error.message) +
        '</p>' +
        button('id="retry"', 'Try Again', 'outline') +
        '</div>'
      $('pager').replaceChildren()
      return false
    } finally {
      if (run === serial && !signal.aborted) {
        setBusy(false)
        if (pending > revision) wake(pending)
      }
    }
  }
  function resetTo(pageId) {
    page = pageId || null
    focusGroup = 0
    query = ''
    order = 0
    filters = {}
    $('q').value = ''
    $('sort').selectedIndex = 0
    return refresh({ reset: true })
  }
  // A store revision is the only Realtime payload. No fetch runs for each product or each timer tick.
  function wake(value) {
    if (signal.aborted || (value && value <= revision)) return
    if (value) pending = Math.max(pending, value)
    clearTimeout(liveTimer)
    liveTimer = setTimeout(async () => {
      if (signal.aborted || !ready || document.hidden || writing || loading || modal.open) return
      try {
        const latest = pending > revision ? pending : value || Number((await rpc('revision')).revision)
        if (latest <= revision || signal.aborted || modal.open || loading || writing) return
        pending = 0
        await refresh({ preserve: true })
      } catch {
        if (!signal.aborted) notify('Could not check for updates. Reconnect to sync Research.')
      }
    }, 320)
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) wake(0)
    },
    { signal },
  )
  window.addEventListener('online', () => wake(0), { signal })
  modal.addEventListener('close', () => {
    clearTimeout(filterTimer)
    if (pending > revision) wake(pending)
  })
  signal.addEventListener(
    'abort',
    () => {
      ++serial
      resize.disconnect()
      outside.remove()
      clearTimeout(timer)
      clearTimeout(debounce)
      clearTimeout(liveTimer)
      clearTimeout(filterTimer)
      modal.close()
    },
    { once: true },
  )
  function destUrl(x) {
    return safe(x.link)
  }
  function imageOf(x) {
    if (!allowedImage(x))
      return (
        '<span class="missingPhoto" role="img" aria-label="First image unavailable" title="First image unavailable">' +
        icon('image') +
        '</span>'
      )
    return (
      '<img data-loading decoding="async" referrerpolicy="no-referrer" alt="' +
      safe(x.t) +
      '" data-photo="' +
      safe(x.firstImage) +
      '">'
    )
  }
  const photos = photoQueue({
    scroller: $('scroll'),
    signal,
    onError(img) {
      img.outerHTML =
        '<span class="missingPhoto" role="img" aria-label="Image unavailable" title="Image unavailable">' +
        icon('image') +
        '</span>'
    },
  })

  // Grid-only actions keep their own product separate from the bulk selection.
  const cards = createGrid({
    root, storeId, signal, imageOf, alertLabel, notify, details, photos,
    targets: () => ['ready to list', 'needs review']
      .map(name => work.find(w => w.name.toLowerCase() === name && w.id !== page))
      .filter(Boolean),
    transfer: async (product, target) => {
      if (writing || saving || loading) return
      writing = true
      main.inert = outside.inert = true
      try {
        const saved = await rpc('transfer', {
          page, ids: [product.id], dest: target.id, name: '', move: false,
        })
        if (signal.aborted) return
        const refreshed = await refresh({ preserve: true })
        if (refreshed) notify((saved.added ? 'Copied to ' : 'Already in ') + target.name)
      } catch (error) {
        fail(error)
      } finally {
        main.inert = outside.inert = false
        writing = false
        if (pending > revision) wake(pending)
      }
    },
  })

  function go(x, body, cls) {
    const h = destUrl(x),
      attr = 'class="' + cls + '" title="' + safe(x.t) + '"'
    return h
      ? '<a ' + attr + ' href="' + h + '" target="_blank" rel="noreferrer">' + body + '</a>'
      : '<button ' + attr + ' type="button">' + body + '</button>'
  }
  function links(x) {
    let href = destUrl(x)
    return (
      '<div class="sub">' +
      (href
        ? '<a target="_blank" rel="noreferrer" href="' +
          href +
          '">' +
          safe(x.a || 'Product link') +
          icon('arrow-up-right') +
          '</a>'
        : safe(x.a || 'Link unavailable')) +
      '</div>'
    )
  }
  function supplierCell(x) {
    const href = destUrl(x),
      name = safe(x.supplier)
    const brand = x.supplier === 'Amazon' ? '<span class="amazon">a</span>' : icon('shopping-bag')
    return href
      ? '<a class="supplier" title="' +
          href +
          '" href="' +
          href +
          '" target="_blank" rel="noreferrer">' +
          brand +
          '<span>' +
          name +
          '</span>' +
          icon('arrow-up-right') +
          '</a>'
      : name
  }
  const amount = (x) =>
      noPrice(x)
        ? '<span class="priceLost" title="Price not verified">' + safe(x.p || '—') + '</span>'
        : typeof x.p === 'number' || /^[0-9]+(?:[.][0-9]+)?$/.test(x.p)
          ? '$' + Number(x.p).toFixed(2)
          : safe(x.p || '—'),
    price = (x) => amount(x) + (x.priceSource === 'new-offer' && !noPrice(x)
      ? '<span class="offerOrigin" title="First new item in Amazon Buying Options">New offer</span>' : ''),
    stars = (x) => (x.r ? '<span class="star">★</span>' + x.r.toFixed(1) : '—')
  function status(x, isPrime, compact = false) {
    const value = isPrime ? x.pr : x.ret,
      unknown = value === 'Unknown',
      no = value.startsWith('Non-')
    const label =
      unknown && compact ? 'Unknown' : unknown ? (isPrime ? 'Prime unknown' : 'Returns unknown') : value
    const shape = unknown
      ? '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01"/>'
      : no
        ? '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>'
        : isPrime
          ? '<path d="M3 12l5 5L21 4M5 20q8 4 16-2"/>'
          : '<path d="M9 4 3 10l6 6M3 10h12a5 5 0 0 1 0 10h-3"/>'
    const kind = unknown
      ? 'uncertain'
      : no
        ? isPrime
          ? 'standard'
          : 'blocked'
        : isPrime
          ? 'fast'
          : value === 'Paid Returns'
            ? 'paid'
            : 'returns'
    return (
      '<span class="status ' +
      kind +
      '"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
      shape +
      '</svg>' +
      safe(label) +
      '</span>'
    )
  }
  function terms(x) {
    return '<div class="terms">' + status(x, true) + status(x, false) + '</div>'
  }
  function alertLabel(x) {
    const f = flags(x),
      special = f.includes(3),
      low = f.includes(2)
    const desc =
      x.bits & 16
        ? 'Variant changed'
        : special
          ? 'Frequent Return'
          : low
            ? 'Below 4 stars'
            : x.warning || 'Missing info'
    return f.length
      ? button(
          'aria-label="Review ' + safe(desc) + '" title="' + safe(issueTexts(x).join(' · ')) + '"',
          icon('triangle-alert') + '<span>' + safe(desc) + '</span>',
          'risk ' + (special ? 'red' : low || x.warning ? 'gold' : 'gray'),
        )
      : '<span class="muted">—</span>'
  }
  let highlighted = []
  function row(x, k) {
    const n = offset + k + 1,
      active = picked.has(x.id),
      box =
        '<input title="Row ' +
        fmt(n) +
        '" type="checkbox" aria-label="Select row ' +
        n +
        '" ' +
        (active ? 'checked' : '') +
        '>'
    const first = highlighted.find((v) => x.labels.includes(v)) || x.labels[0]
    if (mode === 1) return cards.renderCard(x, { box, active, category: first })
    const pic = go(x, imageOf(x), 'thumb'),
      title = go(x, safe(x.t), 'itemTitle')
    const info = button(
      'aria-label="Quick view ' + safe(x.a || x.id) + '" title="Quick View"',
      icon('panel-left'),
      'peek',
    )
    const trail = x.rowNo ? x.sheet + ' · Row ' + fmt(x.rowNo) : x.supplier
    const additional = x.labels.length - 1
    const sub =
      '<div class="byline">' +
      links(x) +
      (first
        ? '<span class="catTrail" title="' + safe(x.labels.join(' · ') + ' — ' + trail) + '"><span>' +
            safe(first) + '</span>' + (additional ? '<b>+' + additional + '</b>' : '') + '</span>'
        : '<span title="' + safe(trail) + '">' + safe(x.rowNo ? 'Row ' + fmt(x.rowNo) : x.supplier) + '</span>') +
      '</div>'
    const rating =
      (x.r ? stars(x) : '') +
      (x.c ? ' <small>' + safe(fmt(x.c)) + (x.r ? '' : ' ratings') + '</small>' : !x.r ? '—' : '')
    if (mode)
      return (
        '<article data-id="' +
        safe(x.id) +
        '" class="' +
        (active ? 'picked' : '') +
        '"><div class="photo">' +
        pic +
        '<label>' +
        box +
        '</label>' +
        info +
        '</div><div class="info">' +
        terms(x) +
        title +
        sub +
        '<div class="foot"><strong class="price">' +
        price(x) +
        '</strong><span>' +
        rating +
        '</span></div><div class="cardwarning">' +
        (flags(x).length ? alertLabel(x) : '') +
        '</div></div></article>'
      )
    const cells = [
      box,
      supplierCell(x),
      '<div class="product">' + pic + '<div>' + title + sub + '</div></div>',
      '<strong>' + price(x) + '</strong>',
      alertLabel(x),
      '<span class="nreviews">' +
        safe(x.c ? fmt(x.c) : '—') +
        '</span>' +
        (x.r ? '<div class="rowrating">' + stars(x) + '</div>' : ''),
      status(x, true, true),
      status(x, false, true),
      info,
    ]
    return (
      '<tr data-id="' +
      safe(x.id) +
      '" class="' +
      (active ? 'sel' : '') +
      '">' +
      cells.map((v) => '<td>' + v + '</td>').join('') +
      '</tr>'
    )
  }

  function draw() {
    const tabs = [{ ...pageDefault, count: allCount }, ...work]
    const prevLeft = $('tabs').scrollLeft
    $('tabs').innerHTML = tabs
      .map((w, i) =>
        button(
          'data-tab="' + (w.id || '') + '" aria-pressed="' + (page === w.id) + '" title="' + safe(w.name) + '"',
          icon(i ? 'folder' : 'grid-2x2') + '<span>' + safe(w.name) + '</span><small>' + fmt(w.count) + '</small>',
          page === w.id ? 'on' : '',
        ),
      )
      .join('')
    $('tabs').scrollLeft = prevLeft
    const active = $('tabs').querySelector('.on')
    if (active) {
      const a = active.getBoundingClientRect(),
        p = $('tabs').getBoundingClientRect()
      if (a.right > p.right) $('tabs').scrollLeft += a.right - p.right
      if (a.left < p.left) $('tabs').scrollLeft += a.left - p.left
    }
    $('quick').innerHTML = groups
      .map((t, j) =>
        button(
          'data-group="' + j + '" aria-pressed="' + (focusGroup === j) + '"',
          (j === 1 ? icon('triangle-alert') : '') + t + ' <small>' + fmt(counts[j]) + '</small>',
          focusGroup === j ? 'chosen' : '',
        ),
      )
      .join('')
    $('modes').innerHTML = ['Rows', 'Grid', 'Photos']
      .map((v, i) =>
        button(
          'data-mode="' + i + '" title="' + v + '" aria-label="' + v + '" aria-pressed="' + (mode === i) + '"',
          icon(['list', 'grid-2x2', 'image'][i]),
          mode === i ? 'on' : '',
        ),
      )
      .join('')
    const other = Object.entries(withoutCategories(filters))
    const selectedCats = selections(filters)
    const searchCat = searchLabel(query, options)
    highlighted = [searchCat, ...selectedCats].filter(Boolean)
    $('categories').textContent = selectedCats.length ? 'Categories · ' + selectedCats.length : 'All Categories'
    $('categories').classList.toggle('on', !!selectedCats.length)
    $('filters').innerHTML = icon('sliders-horizontal') + 'Filters' + (other.length ? ' · ' + other.length : '')
    $('chips').innerHTML =
      (searchCat ? button('id="removeQuery"', 'Category · ' + safe(searchCat) + icon('x')) : '') +
      (filters.match === 'all' ? '<small>Match all product categories</small>' : '') +
      selectedCats.map((name) => button('data-remove-label="' + safe(name) + '"', safe(name) + icon('x'))).join('') +
      other.map(([k, v]) => button('data-rm="' + k + '"', labels[k] + ' · ' + safe(v) + icon('x'))).join('') +
      (selectedCats.length || other.length ? button('id="reset"', 'Clear all') : '')
    cards.beforeDraw()
    const rows = list.map(row).join(''),
      empty = currentTab().count === 0
    const tip = empty
      ? page
        ? 'Select products in All Products, then choose Copy to Page.'
        : 'Import a spreadsheet or add an Amazon product.'
      : 'Try fewer filters or another search.'
    $('results').innerHTML = !rows
      ? '<div class="empty"><h2>' +
        (empty ? 'This page is empty' : 'No matching products') +
        '</h2><p>' +
        tip +
        '</p>' +
        (empty && !page
          ? button('id="emptyImport"', 'Import Sheet', 'primary')
          : button('data-tab=""', 'All Products', 'outline')) +
        '</div>'
      : mode
        ? '<div id="grid" class="' + (mode === 2 ? 'photos' : 'rg-grid') + '">' + rows + '</div>'
        : '<table aria-label="Research products"><thead><tr>' +
          columnNames.map((h) => '<th scope="col">' + h + '</th>').join('') +
          '</tr></thead><tbody>' +
          rows +
          '</tbody></table>'
    if (mode === 1) cards.afterDraw(picked.size > 0)
    photos.render()
    $('scroll').scrollTop = 0
    pager()
  }
  function pager() {
    const n = total,
      pages = Math.ceil(n / size) || 1,
      now = offset / size + 1,
      readyPage = work.find((t) => t.name.toLowerCase() === 'ready to list')
    if ($('all')) {
      const m = list.filter((x) => picked.has(x.id)).length
      $('all').checked = list.length > 0 && m === list.length
      $('all').indeterminate = m > 0 && !$('all').checked
    }
    const direct =
      readyPage && page !== readyPage.id
        ? button(
            'id="toReady" aria-label="Copy to Ready to List" title="Copy selected products to Ready to List"',
            '<span class="prefix">Copy to </span>Ready to List' + icon('arrow-right'),
            'primary toReady',
          )
        : ''
    const selected =
      '<b>' +
      fmt(picked.size) +
      ' selected</b>' +
      direct +
      button(
        'id="copy" aria-label="Copy to Page"',
        'Copy<span class="suffix"> to Page</span>',
        direct ? 'outline' : 'primary',
      ) +
      (page ? button('id="move"', 'Move', 'outline') : '') +
      button('id="clear" aria-label="Clear selection"', icon('x'))
    $('pager').innerHTML =
      (picked.size
        ? selected
        : '<span>' +
          fmt(n ? offset + 1 : 0) +
          '–' +
          fmt(Math.min(offset + size, n)) +
          ' of ' +
          fmt(n) +
          '</span>') +
      '<select class="right" aria-label="Rows per page" id="size">' +
      [25, 50, 100, 200]
        .map((i) => '<option value="' + i + '" ' + (i === size ? 'selected' : '') + '>' + i + ' rows</option>')
        .join('') +
      '</select>' +
      button('id="prev" aria-label="Previous" ' + (offset ? '' : 'disabled'), icon('chevron-left')) +
      '<input id="jump" type="number" aria-label="Page number" min="1" max="' +
      pages +
      '" value="' +
      now +
      '"><span class="page-count"> / ' +
      pages +
      '</span>' +
      button('id="next" aria-label="Next" ' + (now >= pages ? 'disabled' : ''), icon('chevron-right'))
  }
  function popup(title, body, large = false) {
    modal.className = large ? 'large' : ''
    modal.setAttribute('aria-label', title)
    modal.innerHTML =
      '<div class="flex"><h2>' +
      safe(title) +
      '</h2>' +
      button('id="close" aria-label="Close"', icon('x')) +
      '</div>' +
      body
    $('close').onclick = () => modal.close()
    if (!modal.open) modal.showModal()
  }
  let filterTimer
  function openCategories(product) {
    categoryDialog({
      $, modal, popup, options, filters, total, product,
      count: async (f) => (await rpc('count', state(f))).count,
      apply: (next) => {
        filters = next
        modal.close()
        refresh({ reset: true })
      },
      cancel: () => product ? details(product) : modal.close(),
      save: async (categories) => {
        writing = true
        try {
          const { cat } = await rpc('setCategories', {
            id: product.id, asin: product.a, previous: product.cat, categories,
          })
          if (signal.aborted) return
          product.cat = cat
          product.labels = categories
          const refreshed = await refresh({ preserve: true })
          const updated = refreshed && list.find((v) => v.id === product.id)
          if (updated) details(updated)
          else {
            picked.delete(product.id)
            modal.close()
            if (refreshed) syncBoxes()
            notify(refreshed ? 'Categories saved. This product is outside the current view.' : 'Categories saved. Refresh the view.')
          }
        } finally {
          writing = false
        }
      },
    })
  }
  function filterWindow() {
    const bands = (options.band || []).filter((s) => s && s.length < 100 && !noPrice({ p: s }))
    const opts = {
      supplier: options.supplier || [],
      pr: ['Prime', 'Non-Prime', 'Unknown'],
      ret: options.ret || [],
      r: [3, 3.5, 4, 4.5, 4.8],
      warning: [
        ...new Set([
          'No warning',
          'Any warning',
          'Missing info',
          'Below 4',
          'Frequently returned',
          'Image unavailable',
          ...(options.warning || []).filter((w) => w && !/^frequent(ly)?[ -]return(ed|s)?$/i.test(w)).slice(0, 25),
        ]),
      ],
      band: bands,
      reviews: options.reviews || [],
    }
    popup(
      'Filters',
      '<p>Products must match all selected filters.</p><form><div class="fields">' +
        Object.entries(labels)
          .map(([k, t]) =>
            opts[k]?.length === 0
              ? ''
              : '<label>' +
                t +
                (opts[k]
                  ? '<select name="' +
                    k +
                    '"><option value="">Any</option>' +
                    opts[k]
                      .map(
                        (v) =>
                          '<option value="' +
                          safe(v) +
                          '" ' +
                          (String(v) === filters[k] ? 'selected' : '') +
                          '>' +
                          safe(v) +
                          '</option>',
                      )
                      .join('') +
                    '</select>'
                  : '<input type="number" min="0" step="' +
                    (k === 'count' ? 1 : 0.01) +
                    '" name="' +
                    k +
                    '" value="' +
                    safe(filters[k] || '') +
                    '" placeholder="Any">') +
                '</label>',
          )
          .join('') +
        '</div>' +
        (bands.length ? '<p>For ranges, numeric filters use the lower bound.</p>' : '') +
        '<div class="flex bottom">' +
        button('id="zero"', 'Reset') +
        '<button class="primary" id="apply">Show ' +
        fmt(total) +
        ' products</button></div></form>',
      true,
    )
    const form = modal.querySelector('form'),
      read = () => ({
        ...Object.fromEntries(Object.entries(filters).filter(([k]) => !(k in labels))),
        ...Object.fromEntries([...new FormData(form)].filter(([, v]) => v)),
      }),
      apply = $('apply')
    let request = 0
    function update() {
      const f = read(),
        bad = f.min && f.max && +f.min > +f.max,
        n = ++request
      clearTimeout(filterTimer)
      apply.disabled = !!bad
      apply.textContent = bad ? 'Check price range' : 'Show products'
      if (!bad && form.checkValidity())
        filterTimer = setTimeout(async () => {
          try {
            const { count } = await rpc('count', state(f))
            if (n === request && apply.isConnected) apply.textContent = 'Show ' + fmt(count) + ' products'
          } catch {}
        }, 350)
    }
    form.oninput = update
    $('zero').onclick = () => {
      for (const e of form.querySelectorAll('select,input')) e.value = ''
      update()
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      filters = read()
      modal.close()
      refresh({ reset: true })
    }
  }
  function selectRange() {
    if (!total) return notify('No products to select.')
    const max = Math.min(total, offset + 200)
    popup(
      'Select Range',
      '<p>Select positions in this view, including both ends. Hover over a checkbox to see its position.</p><form><div class="fields">' +
        ['From', 'To']
          .map(
            (k, i) =>
              '<label>' +
              k +
              '<input required type="number" min="1" max="' +
              total +
              '" name="' +
              k +
              '" value="' +
              (i ? max : offset + 1) +
              '"></label>',
          )
          .join('') +
        '</div><p id="qty" class="hint"></p><div class="flex bottom">' +
        button('id="every" ' + (total > 50000 ? 'disabled' : ''), 'All ' + fmt(total)) +
        '<button class="primary" id="choose">Select Range</button></div></form>',
    )
    const f = modal.querySelector('form'),
      hint = $('qty'),
      choose = $('choose')
    f.oninput = () => {
      const a = +f.From.value,
        b = +f.To.value,
        bad = !f.checkValidity() || b < a || b - a >= 50000
      hint.textContent = bad
        ? 'Select up to 50,000 products between 1 and ' + fmt(total)
        : fmt(b - a + 1) + ' products · Replaces current selection'
      choose.disabled = bad
    }
    $('every').onclick = () => {
      f.From.value = 1
      f.To.value = total
      f.oninput()
    }
    f.oninput()
    f.onsubmit = async (e) => {
      e.preventDefault()
      const first = +f.From.value - 1,
        amount = +f.To.value - first
      choose.disabled = true
      choose.textContent = 'Selecting…'
      try {
        const { ids } = await rpc('range', { ...state(), size: amount, offset: first })
        if (!f.isConnected || !modal.open || signal.aborted) return
        picked = new Set(ids)
        modal.close()
        const goTo = Math.floor(first / size) * size
        if (goTo !== offset) {
          offset = goTo
          await refresh()
        } else syncBoxes()
        if (list[first - offset])
          $('results').querySelectorAll('[data-id]')[first - offset]?.scrollIntoView({ block: 'nearest' })
      } catch (e) {
        hint.textContent = e.message
        choose.disabled = false
        choose.textContent = 'Select Range'
      }
    }
  }
  async function send(kind) {
    const create = kind === 'new',
      move = kind === 'move',
      direct = kind === 'toReady'
    if (writing || (!create && !picked.size)) return
    const targets = work.filter((w) => w.id !== page)
    if (!direct) {
      popup(
        create ? 'New Page' : move ? 'Move to Page' : 'Copy to Page',
        '<form>' +
          (create
            ? ''
            : '<p>' +
              fmt(picked.size) +
              ' selected · ' +
              (move ? 'Only newly added products leave this page.' : 'Original products stay in place.') +
              '</p><label>Destination<select id="dest">' +
              targets.map((w) => '<option value="' + w.id + '">' + safe(w.name) + '</option>').join('') +
              '<option value="new">+ New Page</option></select></label>') +
          '<label id="nlabel">Page name<input maxlength="70" id="pname" placeholder="e.g. Monday listings"></label><p id="err" role="alert" class="error"></p><div class="flex bottom">' +
          button('id="cancel"', 'Cancel') +
          '<button class="primary" type="submit">' +
          (create ? 'Create Page' : move ? 'Move Products' : 'Copy Products') +
          '</button></div></form>',
      )
      $('cancel').onclick = () => modal.close()
      if (!create) {
        $('dest').onchange = () => ($('nlabel').hidden = $('dest').value !== 'new')
        $('dest').onchange()
      } else $('pname').focus()
      modal.querySelector('form').onsubmit = (e) => {
        e.preventDefault()
        commit(create ? 'new' : $('dest').value)
      }
    } else await commit(targets.find((w) => w.name.toLowerCase() === 'ready to list')?.id)
    async function commit(dest) {
      if (writing || !dest) return
      const name = dest === 'new' ? $('pname').value.trim() : ''
      if (
        dest === 'new' &&
        (!name || ['All Products', ...work.map((w) => w.name)].some((v) => v.toLowerCase() === name.toLowerCase()))
      )
        return ($('err').textContent = 'Enter a new page name.')
      const submit = direct ? $('toReady') : modal.querySelector('button[type=submit]'),
        label = submit.innerHTML,
        err = direct ? null : $('err')
      const ids = create ? [] : [...picked]
      if (ids.length > 50000) return notify('Select at most 50,000 products per transfer.')
      writing = true
      submit.disabled = true
      submit.textContent = create ? 'Creating…' : move ? 'Moving…' : 'Copying…'
      main.inert = true
      outside.inert = true
      if (!direct) {
        $('cancel').disabled = true
        $('close').disabled = true
      }
      try {
        const saved = await rpc(create ? 'newPage' : 'transfer', {
          page,
          ids,
          dest: dest === 'new' ? null : dest,
          name,
          move,
        })
        if (signal.aborted) return
        const skipped = ids.length - saved.added
        if (!direct) modal.close()
        await resetTo(saved.id)
        notify(
          create
            ? 'Page created'
            : fmt(saved.added) +
                (move ? ' moved' : ' copied') +
                (skipped ? ' · ' + fmt(skipped) + ' duplicates skipped' : ''),
        )
      } catch (e) {
        if (err) err.textContent = e.message
        else fail(e)
        submit.disabled = false
        submit.innerHTML = label
        if (!direct && $('cancel')) {
          $('cancel').disabled = false
          $('close').disabled = false
        }
      } finally {
        main.inert = false
        outside.inert = false
        writing = false
        if (pending > revision) wake(pending)
      }
    }
  }

  function details(x) {
    if (!x) return
    const idx = offset + list.indexOf(x)
    const meta = {
      Supplier: x.supplier,
      ...(x.rowNo ? { Sheet: x.sheet, 'Source row': x.rowNo } : { ASIN: x.a }),
      'Rating count': x.c || 'Not reported',
      ...(x.priceSource ? { 'Price source': x.priceSource === 'new-offer' ? 'First New offer in Buying Options'
        : x.priceSource === 'unavailable' ? 'Unavailable on Amazon' : 'Amazon product page' } : {}),
      ...(x.priceCheckedAt && Number.isFinite(Date.parse(x.priceCheckedAt)) ? {
        'Checked on': new Date(x.priceCheckedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }),
      } : {}),
      ...(x.pr === 'Unknown' && x.rawPr ? { 'Prime in sheet': x.rawPr } : {}),
      ...(x.ret === 'Unknown' && x.rawRet ? { 'Returns in sheet': x.rawRet } : {}),
    }
    const dup = x.duplicates.length
      ? '<details><summary>Also in ' +
        x.duplicates.length +
        ' other row' +
        (x.duplicates.length === 1 ? '' : 's') +
        '</summary><ul>' +
        x.duplicates.map((d) => '<li>Row ' + safe(d.rowNo) + ' · ' + safe(d.title) + '</li>').join('') +
        '</ul></details>'
      : ''
    const more =
      x.rowNo || x.preview
        ? ''
        : '<details id="moreDetails"><summary>Product information</summary><p>Loading…</p></details>'
    if (mode === 1) {
      cards.show(x, {
        index: idx, total, selected: picked.has(x.id), duplicates: dup, more,
        recheck: !api.sandbox && !x.rowNo,
      })
    } else {
      popup(
        'Quick View',
        '<div class="navline">' +
          button('id="before" aria-label="Previous product" ' + (!idx ? 'disabled' : ''), icon('chevron-left')) +
          fmt(idx + 1) +
          ' of ' +
          fmt(total) +
          button(
            'id="after" aria-label="Next product" ' + (idx === total - 1 ? 'disabled' : ''),
            icon('chevron-right'),
          ) +
          '</div>' +
          go(x, imageOf(x), 'hero') +
          terms(x) +
          go(x, safe(x.t), 'fullTitle') +
          '<div class="link-row">' +
          links(x) +
          (!api.sandbox && !x.rowNo
            ? button(
                'id="recheck" title="Check this ASIN using the supplier link"',
                icon('refresh-cw') + 'Check Supplier',
                'checkSource',
              )
            : '') +
          '</div><div class="cost">' +
          price(x) +
          '<span>' +
          (x.r ? stars(x) : '') +
          (x.c ? ' ' + safe(fmt(x.c)) + ' ratings' : '') +
          '</span></div>' +
          issueTexts(x)
            .map((t) => '<p class="explain">' + icon('triangle-alert') + safe(t) + '</p>')
            .join('') +
          '<section class="productCategories"><div><h3>Categories</h3>' +
          button('id="editCategories"', x.labels.length ? 'Edit Categories' : 'Add Categories') +
          '</div><div>' +
          x.labels.map((name) => button('data-show-category="' + safe(name) + '"', safe(name))).join('') +
          '</div></section><div class="detail">' +
          Object.entries(meta)
            .map(([k, v]) => '<div><small>' + safe(k) + '</small>' + safe(v || 'Not reported') + '</div>')
            .join('') +
          dup +
          more +
          '</div><div class="flex bottom">' +
          button('id="pick"', picked.has(x.id) ? 'Deselect' : 'Select Product', 'outline') +
          (destUrl(x) ? go(x, 'Open Product' + icon('arrow-up-right'), 'primary') : '') +
          '</div>',
      )
      modal.className = 'drawer'
    }
    $('editCategories').onclick = () => openCategories(x)
    for (const b of modal.querySelectorAll('[data-show-category]')) b.onclick = () => {
      const name = b.dataset.showCategory
      filters = { ...withoutCategories(filters), [groupFor(name)]: [name] }
      $('q').value = query = ''
      modal.close()
      refresh({ reset: true })
    }
    photos.showDetail(modal)
    modal.scrollTop = 0
    $('pick').onclick = () => {
      toggle(x.id)
      if (cards.isPreview()) {
        const selected = picked.has(x.id)
        $('pick').setAttribute('aria-pressed', selected)
        $('pick').title = selected ? 'Deselect product' : 'Select product'
        $('pick').setAttribute('aria-label', $('pick').title)
      } else $('pick').textContent = picked.has(x.id) ? 'Deselect' : 'Select Product'
    }
    if ($('recheck')) $('recheck').onclick = () => singleProduct(x.a)
    const moreDetails = $('moreDetails')
    if (moreDetails)
      moreDetails.ontoggle = async () => {
        if (!moreDetails.open || moreDetails.dataset.loaded) return
        moreDetails.dataset.loaded = '1'
        try {
          const { data } = await rpc('get', { id: x.id })
          const attrs = [
            ['Last checked', data.capturedAt && new Date(data.capturedAt).toLocaleString()],
            ['Monthly bought', data.monthlyBought],
            ['Stock', data.availability],
            ['Returns', data.returnsText],
            ['Variants', data.variantCount || data.variants?.length || ''],
          ]
          const facts = attrs
            .filter(([, v]) => v)
            .map(([k, v]) => '<p><b>' + k + '</b> ' + safe(v) + '</p>')
            .join('')
          const variants = Array.isArray(data.variants)
            ? data.variants
                .map(
                  (v) =>
                    '<li>' +
                    safe(
                      [v.asin, ...Object.values(v.options || {}), v.price != null ? fmt(v.price) : '']
                        .filter(Boolean)
                        .join(' · '),
                    ) +
                    '</li>',
                )
                .join('')
            : ''
          const features = Array.isArray(data.features)
            ? data.features.map((t) => '<li>' + safe(t) + '</li>').join('')
            : ''
          moreDetails.querySelector('p').outerHTML =
            facts +
              (variants ? '<ul>' + variants + '</ul>' : '') +
              (features ? '<ul>' + features + '</ul>' : '') +
              (data.description ? '<p>' + safe(data.description) + '</p>' : '') ||
            '<p>No additional details reported.</p>'
        } catch (e) {
          moreDetails.querySelector('p').textContent = e.message
          delete moreDetails.dataset.loaded
        }
      }
    async function step(i) {
      if (loading || i < 0 || i >= total) return
      if (i < offset || i >= offset + size) {
        offset = Math.floor(i / size) * size
        $('before').disabled = $('after').disabled = true
        if (!(await refresh())) {
          modal.close()
          return
        }
      }
      if (modal.open && (modal.classList.contains('drawer') || cards.isPreview())) details(list[i - offset])
    }
    $('before').onclick = () => step(idx - 1)
    $('after').onclick = () => step(idx + 1)
  }
  function singleProduct(a = '') {
    if (api.sandbox) return
    popup(
      a ? 'Check Supplier' : 'New Research',
      '<form id="singleForm"><label>Amazon product URL or ASIN<input required placeholder="https://www.amazon.com/dp/…" name="source" value="' +
        safe(a) +
        '" ' +
        (a ? 'readonly' : '') +
        '></label><label>Saved Amazon page (optional)<input type="file" name="html" accept=".html,.htm"></label><p class="dim">' +
        (a
          ? 'Update this product with the details reported by the supplier.'
          : 'Save one product to All Products.') +
        '</p><p role="alert" class="error" id="singleError"></p><div class="flex bottom">' +
        button('id="cancelSingle"', 'Cancel') +
        '<button type="submit" class="primary">' +
        (a ? 'Check Product' : 'Add Product') +
        '</button></div></form>',
    )
    $('cancelSingle').onclick = () => modal.close()
    const form = $('singleForm'),
      submit = form.querySelector('button[type=submit]'),
      cancel = $('cancelSingle'),
      close = $('close'),
      label = submit.textContent
    if (!a) form.elements.source.focus()
    form.onsubmit = async (e) => {
      e.preventDefault()
      if (writing) return
      writing = true
      close.disabled = cancel.disabled = submit.disabled = true
      submit.textContent = 'Checking…'
      try {
        const data = await api.single(form.elements.source.value.trim(), form.elements.html.files[0])
        if (signal.aborted) return
        modal.close()
        if (a) await refresh({ preserve: true })
        else {
          page = null
          focusGroup = 0
          filters = {}
          query = data.asin
          $('q').value = query
          await refresh({ reset: true })
        }
        const x = list.find((x) => x.id === data.id)
        if (x) details(x)
        else notify('Product saved in All Products.')
      } catch (e) {
        if (!signal.aborted) $('singleError').textContent = e.message
      } finally {
        writing = false
        close.disabled = cancel.disabled = submit.disabled = false
        submit.textContent = label
      }
    }
  }
  function toggle(id) {
    if (picked.has(id)) picked.delete(id)
    else picked.add(id)
    syncBoxes()
  }
  function syncBoxes() {
    if (mode === 1) $('grid')?.classList.toggle('rg-has-selection', picked.size > 0)
    for (const e of root.querySelectorAll('[data-id]')) {
      const selected = picked.has(e.dataset.id)
      e.classList.toggle(mode ? 'picked' : 'sel', selected)
      e.querySelector('input').checked = selected
    }
    pager()
  }
  $('results').onchange = (e) => {
    if (e.target.id === 'all') {
      for (const x of list) e.target.checked ? picked.add(x.id) : picked.delete(x.id)
      syncBoxes()
    } else if (e.target.type === 'checkbox') toggle(e.target.closest('[data-id]').dataset.id)
  }
  $('results').onclick = (e) => {
    const tr = e.target.closest('[data-id]')
    if (!tr || e.target.closest('input,label,a')) return
    const product = list.find((x) => x.id === tr.dataset.id)
    if (!product) return
    if (mode === 1) cards.click(e, product)
    else details(product)
  }
  modal.oncancel = (e) => {
    if (writing || saving) e.preventDefault()
  }
  modal.onkeydown = (e) => {
    if (!modal.classList.contains('drawer') && !cards.isPreview()) return
    if (e.key === 'ArrowRight') $('after').click()
    if (e.key === 'ArrowLeft') $('before').click()
  }
  modal.onclick = (e) => {
    if (writing || saving || e.target !== modal) return
    const bounds = modal.getBoundingClientRect()
    if (e.clientX < bounds.left || (cards.isPreview() &&
      (e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom))) modal.close()
  }
  const sheets = importTools({
    $,
    modal,
    button,
    api,
    fmt,
    signal,
    notify,
    resetTo,
    singleProduct,
    status,
    setSaving: (active) => (saving = active),
  })
  function click(e) {
    const b = e.target.closest('button')
    if (!b || writing || saving || b.closest('dialog')) return
    if (b.hasAttribute('data-group')) {
      focusGroup = +b.dataset.group
      refresh({ reset: true })
    }
    if (b.hasAttribute('data-tab')) resetTo(b.dataset.tab)
    if (b.hasAttribute('data-mode')) {
      mode = +b.dataset.mode
      draw()
    }
    if (b.hasAttribute('data-rm')) {
      delete filters[b.dataset.rm]
      refresh({ reset: true })
    }
    if (b.hasAttribute('data-remove-label')) {
      const name = b.dataset.removeLabel, key = groupFor(name)
      filters[key] = filters[key].filter((v) => v !== name)
      if (!filters[key].length) delete filters[key]
      if (!(filters.categories?.length > 1)) delete filters.match
      refresh({ reset: true })
    }
    switch (b.id) {
      case 'retry':
        refresh()
        break
      case 'filters':
        filterWindow()
        break
      case 'categories':
        openCategories()
        break
      case 'removeQuery':
        $('q').value = query = ''
        refresh({ reset: true })
        break
      case 'reset':
        filters = {}
        if (searchLabel(query, options)) $('q').value = query = ''
        refresh({ reset: true })
        break
      case 'range':
        selectRange()
        break
      case 'clear':
        picked.clear()
        syncBoxes()
        break
      case 'newPage':
        send('new')
        break
      case 'copy':
      case 'move':
      case 'toReady':
        send(b.id)
        break
      case 'prev':
        offset = Math.max(0, offset - size)
        refresh()
        break
      case 'next':
        offset += size
        refresh()
        break
      case 'exporter':
        download(false)
        break
      case 'saveExcel':
        download(true)
        break
      case 'emptyImport':
      case 'importer':
        sheets.importer()
        break
    }
  }
  root.addEventListener('click', click)
  actions.addEventListener('click', click)
  $('pager').onchange = (e) => {
    if (e.target.id === 'size') {
      size = +e.target.value
      offset = 0
      refresh()
    } else if (e.target.id === 'jump') {
      offset =
        (Math.min(Math.max(1, Math.ceil(total / size)), Math.max(1, Math.floor(+e.target.value))) - 1) * size
      refresh()
    }
  }
  $('pager').onkeydown = (e) => {
    if (e.key === 'Enter') e.target.blur()
  }
  $('q').oninput = () => {
    query = queryValue($('q').value)
    clearTimeout(debounce)
    ++serial
    setBusy(true)
    picked.clear()
    debounce = setTimeout(() => refresh({ reset: true }), 250)
  }
  $('q').onkeydown = (e) => {
    if (e.key === 'Enter') refresh({ reset: true })
  }
  $('sort').onchange = () => {
    order = $('sort').selectedIndex
    refresh({ reset: true })
  }

  async function download(excel) {
    if (exporting || !ready) return
    const snapshot = state(),
      todo = excel ? [{ ...pageDefault, count: allCount }, ...work] : [{ ...currentTab(), count: total }]
    const selected = excel ? new Set() : new Set(picked)
    const rows = [exportHeader],
      pages = [],
      known = new Map()
    const btn = $('saveExcel').querySelector('span')
    exporting = true
    setBusy(loading)
    try {
      for (const tab of todo) {
        const ids = []
        const query = excel ? { page: tab.id, revision: snapshot.revision } : snapshot
        for (let pos = 0; pos < tab.count; pos += 1000) {
          if (signal.aborted) return
          btn.textContent = 'Saving…'
          const data = await rpc('export', { ...query, size: 1000, offset: pos })
          if (data.revision !== snapshot.revision || data.items.length !== Math.min(1000, tab.count - pos))
            throw Error('Products changed. Export again.')
          for (const v of data.items) {
            if (selected.size && !selected.has(v.id)) continue
            if (!known.has(v.id)) {
              known.set(v.id, rows.length)
              rows.push(exportRow(productView(v)))
            }
            ids.push(known.get(v.id))
          }
        }
        pages.push({ name: tab.name, ids })
      }
      if (selected.size && rows.length !== selected.size + 1)
        throw Error('Selection changed. Refresh and select again.')
      if (excel) await saveWorkbook(pages, rows, signal)
      else {
        const cell = (v) => {
          const s = String(v ?? '')
          return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
        }
        const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n')
        saveBlob(
          new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
          'Sourcefy - ' + todo[0].name.replace(/[\\/:*?"<>|]/g, '-') + '.csv',
        )
      }
    } catch (e) {
      fail(e)
    } finally {
      btn.textContent = 'Save Excel'
      exporting = false
      setBusy(loading)
    }
  }
  await refresh()
  if (!signal.aborted) api.watch(wake)
}
