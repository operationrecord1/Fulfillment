import { safe as esc } from './library.mjs?v=3'
import { productCard, productPreview, actionMenu } from './grid.mjs?v=1'
import { gridPreferences } from './grid-preferences.mjs?v=1'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Fit the actual glyphs after the sidebar, scrollbar and the Research font have settled.
// Batched reads and writes keep layout work independent of the number of products.
function fitTitles(grid) {
  const titles = [...grid.querySelectorAll('.rg-title:not(.rg-long) .rg-title-link')]
  for (const el of titles) el.style.removeProperty('--fit')
  let overflowing = titles
  for (const size of [0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79, 0.76, 0.72, 0.68, 0.62]) {
    overflowing = overflowing.filter((el) => el.scrollHeight > el.clientHeight + 1)
    if (!overflowing.length) break
    for (const el of overflowing) el.style.setProperty('--fit', size)
  }
}

// Load the shared motion library only when a Grid is displayed. Rendering never waits for it.
function prepareMotion() {
  if (reduced() || window.gsap || document.querySelector('script[src*="/gsap/gsap.min.js"]')) return
  const script = document.createElement('script')
  script.src = new URL('../assets/vendor/gsap/gsap.min.js?v=3.13.0', import.meta.url).href
  script.async = true
  document.head.append(script)
}

function reveal(el, signal) {
  if (reduced() || signal.aborted) return
  const props = { opacity: 0, y: 6 }
  if (window.gsap) {
    window.gsap.fromTo(el, props, {
      opacity: 1,
      y: 0,
      duration: 0.18,
      ease: 'power2.out',
      overwrite: true,
      clearProps: 'opacity,transform',
    })
  } else {
    el.animate?.(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 180, easing: 'cubic-bezier(.2,.7,.3,1)' },
    )
  }
}

export function createGrid({
  root,
  storeId,
  signal,
  imageOf,
  alertLabel,
  notify,
  details,
  targets,
  transfer,
  photos,
}) {
  const results = root.getElementById('results'),
    modal = root.getElementById('modal')
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = new URL('./grid.css?v=1', import.meta.url).href
  const menu = document.createElement('div')
  menu.id = 'rg-actions'
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', 'Listing actions')
  menu.className = 'rg-menu'
  menu.hidden = true
  if (menu.showPopover) menu.popover = 'manual'
  root.append(style, menu)
  const entries = new Map()
  let grid, trigger, subject, current, previousFocus, menuTargets, copied, copyTimer, feedbackTimer, frame
  const prefs = gridPreferences(storeId, signal, updateImage)
  const observer = new ResizeObserver(fit)
  style.onload = fit
  document.fonts?.addEventListener('loadingdone', fit, { signal })
  function fit() {
    if (!grid || !grid.isConnected || signal.aborted) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (grid?.isConnected && grid.clientWidth) fitTitles(grid)
    })
  }
  function image(x) {
    const src = prefs.pictures.get(x.id)
    return src ? `<img class="rg-custom" src="${esc(src)}" alt="${esc(x.t)}">` : imageOf(x)
  }
  function updateImage(id) {
    const x = entries.get(id)
    if (!x) return
    const target = [...results.querySelectorAll('.rg-card')]
      .find((el) => el.dataset.id === id)
      ?.querySelector('.rg-open')
    if (target) {
      target.firstElementChild.outerHTML = image(x)
      if (!prefs.pictures.has(id)) photos.render()
    }
    if (current?.id === id && isPreview()) {
      const zoom = modal.querySelector('.rg-zoom')
      zoom.firstElementChild.outerHTML = image(x)
      zoom.setAttribute('aria-pressed', 'false')
      zoom.setAttribute('aria-label', 'Zoom product image')
      modal.querySelector('[data-restore]').hidden = !prefs.pictures.has(id)
      photos.showDetail(modal)
    }
  }
  function renderCard(x, props) {
    entries.set(x.id, x)
    return productCard(x, { ...props, alertLabel, saved: prefs.saved.has(x.id), image: image(x) })
  }
  function beforeDraw() {
    dismiss()
    observer.disconnect()
    entries.clear()
    grid = null
    cancelAnimationFrame(frame)
  }
  function afterDraw(selected) {
    grid = results.querySelector('.rg-grid')
    if (!grid) return
    grid.classList.toggle('rg-has-selection', selected)
    prepareMotion()
    observer.observe(grid)
    fit()
    prefs.load([...entries.values()])
  }
  function isPreview() {
    return modal.open && modal.classList.contains('rg-dialog')
  }
  function message(text) {
    if (signal.aborted) return
    if (!isPreview()) return notify(text)
    const status = modal.querySelector('.rg-feedback')
    status.hidden = false
    status.textContent = text
    clearTimeout(feedbackTimer)
    feedbackTimer = setTimeout(() => {
      status.hidden = true
    }, 2300)
  }
  function confirmCopy(el, text) {
    clearTimeout(copyTimer)
    copied?.classList.remove('rg-done')
    copied = el
    el.classList.add('rg-done')
    const live = el.closest('.rg-card,.rg-dialog')?.querySelector('.rg-announcement')
    if (live) live.textContent = text
    copyTimer = setTimeout(() => {
      el.classList.remove('rg-done')
      if (live) live.textContent = ''
    }, 1650)
  }
  async function copy(x, kind, el) {
    const [value, label] = { asin: [x.a, 'ASIN'], title: [x.t, 'Title'], link: [x.link, 'Product link'] }[
      kind
    ]
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const field = document.createElement('textarea')
      field.value = value
      field.className = 'rg-sr'
      const focus = root.activeElement
      ;(isPreview() ? modal : root).append(field)
      field.select()
      let ok = false
      try {
        ok = document.execCommand('copy')
      } catch {}
      field.remove()
      focus?.focus({ preventScroll: true })
      if (!ok) return message('Clipboard unavailable. Copy the text manually.')
    }
    if (signal.aborted) return
    if (el) confirmCopy(el, label + ' copied')
    else notify(label + ' copied')
  }
  function dismiss(refocus = false) {
    if (!trigger) return
    const anchor = trigger
    trigger = null
    anchor.setAttribute('aria-expanded', 'false')
    if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover()
    menu.hidden = true
    if (refocus) anchor.focus({ preventScroll: true })
  }
  function openMenu(button, x, end = false) {
    if (!x) return
    const same = button === trigger
    dismiss()
    if (same) return
    trigger = button
    subject = x
    menuTargets = targets()
    button.setAttribute('aria-expanded', 'true')
    menu.innerHTML = actionMenu(x, menuTargets)
    menu.hidden = false
    menu.showPopover?.()
    const r = button.getBoundingClientRect(),
      w = menu.offsetWidth,
      h = menu.offsetHeight
    const left = Math.max(8, Math.min(innerWidth - w - 10, r.right - w))
    const top = r.bottom + h + 14 <= innerHeight ? r.bottom + 5 : Math.max(8, r.top - h - 5)
    menu.style.left = left + 'px'
    menu.style.top = top + 'px'
    const items = menu.querySelectorAll('button')
    items[end ? items.length - 1 : 0].focus({ preventScroll: true })
    reveal(menu, signal)
  }
  function cycle(e) {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault()
      dismiss(true)
      return
    }
    if (!keys.includes(e.key)) return
    e.preventDefault()
    const items = [...menu.querySelectorAll('button')]
    const i = items.indexOf(root.activeElement)
    const dest =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? items.length - 1
          : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[dest].focus()
  }
  menu.onkeydown = cycle
  menu.onclick = (e) => {
    const b = e.target.closest('[data-action]')
    if (!b || !trigger) return
    const { action, dest } = b.dataset
    const target = menuTargets.find((t) => t.id === dest)
    const x = subject
    dismiss(true)
    if (action === 'transfer' && target) transfer(x, target)
    else if (action === 'preview') details(x)
    else if (action === 'title' || action === 'link') copy(x, action)
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (trigger && !e.composedPath().includes(menu) && !e.composedPath().includes(trigger)) dismiss()
    },
    { signal, capture: true },
  )
  root.getElementById('scroll').addEventListener('scroll', () => dismiss(), { signal, passive: true })
  window.addEventListener('resize', () => dismiss(), { signal })
  results.addEventListener(
    'keydown',
    (e) => {
      const b = e.target.closest('[data-actions-menu]')
      if (b && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        openMenu(b, entries.get(b.closest('article').dataset.id), e.key === 'ArrowUp')
      }
    },
    { signal },
  )
  function click(e, x) {
    const b = e.target.closest('button')
    if (b?.hasAttribute('data-save')) {
      const persistent = prefs.toggle(x.id)
      const saved = prefs.saved.has(x.id)
      b.setAttribute('aria-pressed', saved)
      b.title = (saved ? 'Unsave ' : 'Save ') + x.t
      b.setAttribute('aria-label', b.title)
      if (!persistent) notify('Bookmark changed for this tab only')
    } else if (b?.hasAttribute('data-actions-menu')) openMenu(b, x)
    else if (b?.dataset.copy) copy(x, b.dataset.copy, b)
    else details(x)
  }

  function show(x, props) {
    const first = !modal.open
    if (first) previousFocus = root.activeElement
    current = x
    modal.className = 'rg-dialog'
    modal.setAttribute('aria-label', 'Quick view · ' + x.t)
    modal.innerHTML = productPreview(x, { ...props, image: image(x), custom: prefs.pictures.has(x.id) })
    modal.querySelector('#close').onclick = () => modal.close()
    const input = modal.querySelector('input[type=file]')
    input.onchange = () => {
      if (input.files.length === 1) changePhoto(x, input.files[0])
      input.value = ''
    }
    if (first) {
      modal.showModal()
      reveal(modal.querySelector('.rg-inspector'), signal)
    }
    modal.querySelector('#close').focus({ preventScroll: true })
  }
  async function changePhoto(x, file) {
    try {
      const persistent = await prefs.replace(x.id, file)
      if (current === x && isPreview())
        message(
          (file ? 'Image replaced' : 'Original image restored') +
            (persistent ? ' on this device' : ' for this tab'),
        )
    } catch (e) {
      if (current === x && isPreview()) message(e.message)
    }
  }
  modal.addEventListener(
    'click',
    (e) => {
      if (!isPreview()) return
      const b = e.target.closest('button')
      if (!b) return
      if (b.dataset.copy) copy(current, b.dataset.copy, b)
      if (b.hasAttribute('data-image')) modal.querySelector('input[type=file]').click()
      if (b.hasAttribute('data-restore')) changePhoto(current, null)
      if (b.matches('.rg-zoom') && b.querySelector('img:not([data-loading])')) {
        const zoom = b.getAttribute('aria-pressed') !== 'true'
        b.setAttribute('aria-pressed', zoom)
        b.setAttribute('aria-label', zoom ? 'Reset image zoom' : 'Zoom product image')
        const img = b.querySelector('img'),
          r = img.getBoundingClientRect()
        img.style.transformOrigin = e.detail
          ? ((e.clientX - r.x) * 100) / r.width + '% ' + ((e.clientY - r.y) * 100) / r.height + '%'
          : 'center'
      }
    },
    { signal },
  )
  modal.addEventListener(
    'close',
    () => {
      current = null
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
      previousFocus = null
    },
    { signal },
  )
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      dismiss()
      cancelAnimationFrame(frame)
      clearTimeout(copyTimer)
      clearTimeout(feedbackTimer)
    },
    { once: true },
  )
  return { renderCard, beforeDraw, afterDraw, click, show, isPreview }
}
