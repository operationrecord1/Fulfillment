import { safe } from './library.mjs?v=3'
import { groups, groupKeys, groupTitles, selections, withoutCategories, joinLabels } from './categories.mjs?v=1'

const fmt = (n) => n.toLocaleString('en-US')
const summary = (n) => 'Show ' + fmt(n) + (n === 1 ? ' Product' : ' Products')
const allNames = new Set(Object.values(groups).flat())

export function categoryDialog({ $, modal, popup, options, filters, total, product, count, apply, cancel, save }) {
  const active = product ? product.labels : selections(filters)
  const counts = options.categoryCounts || {}
  const extra = [...new Set([...(options.cat || []), ...active])].filter((v) => v && !allNames.has(v))
  const categories = { ...groups, categories: [...groups.categories, ...extra] }
  const choice = (name, group) => {
    const n = Object.hasOwn(counts, name) ? counts[name] : 0
    return '<label class="catOption"><input type="checkbox" name="' + group + '" value="' + safe(name) +
      '" aria-label="' + safe(name) + '"' + (active.includes(name) ? ' checked' : '') + '>' +
      '<span>' + safe(name) + '</span>' + (product ? '' : '<small>' + fmt(n) + '</small>') + '</label>'
  }
  const content = groupKeys.map((k) =>
    '<section class="catSection"><div class="catHeading"><h3>' + groupTitles[k] + '</h3>' +
    (k === 'categories' && !product
      ? '<select id="categoryMatch" aria-label="Match product categories"><option value="any">Match any</option>' +
        '<option value="all"' + (filters.match === 'all' ? ' selected' : '') + '>Match all</option></select>' : '') +
    '</div><div class="catChoices">' + categories[k].map((v) => choice(v, k)).join('') + '</div></section>',
  ).join('')
  popup(
    product ? 'Edit Categories' : 'Categories',
    '<form id="categoryForm"><div class="catTop">' +
      (product ? '<p class="catIdentity" title="' + safe(product.t) + '"><b>' + safe(product.a) + '</b> ' + safe(product.t) + '</p>' : '') +
      '<input id="findCategory" type="search" aria-label="Find a category" placeholder="Find a category">' +
    '</div><div class="catBody">' + content + '<p id="noCategory" hidden>No matching categories</p></div>' +
    '<div class="catEnd"><div id="catHint" role="status"></div><div class="flex">' +
      '<button type="button" id="catReset">' + (product ? 'Cancel' : 'Reset') + '</button>' +
      '<button class="primary" type="submit" id="catApply">' + (product ? 'Save Categories' : summary(total)) +
      '</button></div></div></form>',
  )
  modal.className = 'categoryDialog'
  modal.scrollTop = 0
  const form = $('categoryForm'), search = $('findCategory'), submit = $('catApply'), hint = $('catHint')
  const match = $('categoryMatch')
  const buttons = [...form.querySelectorAll('.catOption')]
  const read = () => {
    const data = new FormData(form), next = withoutCategories(filters)
    for (const key of groupKeys) {
      const labels = data.getAll(key)
      if (labels.length) next[key] = labels
    }
    if (match?.value === 'all' && next.categories?.length > 1) next.match = 'all'
    return next
  }
  let version = 0, timer
  function update(recount = true) {
    const f = read(), n = selections(f).length, seq = ++version
    clearTimeout(timer)
    if (product) {
      const error = !f.categories?.length ? 'Select at least one product category.' :
        joinLabels(selections(f)).length > 256 ? 'Select fewer categories.' : ''
      submit.disabled = !!error
      hint.textContent = error || n + ' selected'
      hint.classList.toggle('invalid', !!error)
      return
    }
    hint.textContent = n ? n + ' selected · Counts across All Products' : 'Counts across All Products'
    if (!recount) return
    submit.textContent = 'Show Products'
    timer = setTimeout(async () => {
      if (!form.isConnected) return
      try {
        const value = await count(f)
        if (seq === version && submit.isConnected) submit.textContent = summary(value)
      } catch {
        if (seq === version && submit.isConnected) hint.textContent = 'Apply to see matching products.'
      }
    }, 180)
  }
  const find = () => {
    const query = search.value.trim().toLowerCase().replace(/['’]/g, '')
    for (const el of buttons) el.hidden = !el.firstElementChild.value.toLowerCase().replace(/['’]/g, '').includes(query)
    for (const el of form.querySelectorAll('.catSection')) el.hidden = !el.querySelector('.catOption:not([hidden])')
    $('noCategory').hidden = !!form.querySelector('.catSection:not([hidden])')
    form.querySelector('.catBody').scrollTop = 0
  }
  search.oninput = find
  form.onchange = (event) => {
    if (event.target !== search) update()
  }
  $('catReset').onclick = () => {
    if (product) return cancel()
    for (const el of buttons) el.firstElementChild.checked = false
    match.value = 'any'
    search.value = ''
    find()
    update()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    const f = read()
    clearTimeout(timer)
    if (!product) return apply(f)
    const next = selections(f)
    const ordered = [...active.filter((v) => next.includes(v)), ...next.filter((v) => !active.includes(v))]
    if (joinLabels(ordered) === product.cat) return cancel()
    submit.disabled = true
    $('close').disabled = true
    form.inert = true
    submit.textContent = 'Saving…'
    try {
      await save(ordered)
    } catch (e) {
      if (!form.isConnected) return
      form.inert = false
      $('close').disabled = false
      submit.disabled = false
      submit.textContent = 'Save Categories'
      hint.classList.add('invalid')
      hint.textContent = e.message
    }
  }
  update(false)
  if (matchMedia('(pointer: fine)').matches) search.focus()
}
