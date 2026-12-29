import { icon } from './view.mjs?v=3'
import { safe, prepareImport } from './library.mjs?v=3'
const makeWorker = () => new Worker(new URL('./sheet-reader.js?v=3', import.meta.url))

export function saveBlob(blob, name) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.download = name
  link.href = url
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
}
export const exportHeader = [
  'Supplier',
  'Title',
  'ASIN',
  'Amazon Link',
  'Price (USD)',
  'Warning',
  'Rating Count',
  'Prime Check',
  'Return Policy',
  'Rating',
  'Category',
  'First Image',
  'Source Row',
  'Image Status',
  'Price Source',
  'Checked At (UTC)',
]
export function exportRow(x) {
  return [
    x.link,
    x.missingTitle ? '' : x.t,
    x.a,
    x.link,
    /^\d+(?:\.\d{1,2})?$/.test(x.p) ? Number(x.p) : x.p ?? '',
    x.warning,
    /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(x.c) ? Number(String(x.c).replaceAll(',', '')) : x.c,
    x.rawPr ?? x.pr,
    x.rawRet ?? x.ret,
    x.r || '',
    x.cat,
    x.firstImage || '',
    x.rowNo || '',
    x.photoIssue === 'status-404' ? 'Unavailable' : x.firstImage ? 'Available' : 'Not verified',
    x.priceSource === 'new-offer' ? 'First New offer' : x.priceSource === 'featured' ? 'Amazon product page'
      : x.priceSource === 'unavailable' ? 'Unavailable' : '',
    x.priceCheckedAt || '',
  ]
}
export async function saveWorkbook(pages, rows, signal) {
  const worker = makeWorker()
  let cancelled
  try {
    const bytes = await new Promise((resolve, reject) => {
      cancelled = () => reject(new DOMException('Closed', 'AbortError'))
      if (signal.aborted) return cancelled()
      signal.addEventListener('abort', cancelled, { once: true })
      worker.onmessage = ({ data }) =>
        data.type === 'saved' ? resolve(data.blob) : reject(Error(data.message || 'Unable to export this file.'))
      worker.onerror = () => reject(Error('The workbook writer could not start.'))
      worker.postMessage({ type: 'save', pages, rows })
    })
    saveBlob(
      new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'Sourcefy - Research.xlsx',
    )
  } finally {
    signal.removeEventListener('abort', cancelled)
    worker.terminate()
  }
}
export function importTools({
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
  setSaving,
}) {
  const showIcon = (k, c = '') => '<span class="iicon ' + c + '">' + icon(k) + '</span>'
  const fieldNames = {
    supplier: 'Supplier',
    title: 'Title',
    asin: 'ASIN',
    amazon: 'Amazon Link',
    price: 'Price (USD)',
    warning: 'Warning',
    reviews: 'Rating Count',
    prime: 'Prime Check',
    returns: 'Return Policy',
    rating: 'Rating',
    image: 'First Image',
    category: 'Category',
    sourceRow: 'Original Row',
    imageCheck: 'Image Status',
  }
  const units = (n, name) => fmt(n) + ' ' + name + (n === 1 ? '' : 's')
  const colName = (i) => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))

  let wizard = null,
    reader = null,
    request = null
  function stopReader() {
    reader?.terminate()
    reader = null

    request?.abort()
    request = null
  }
  modal.addEventListener('close', () => {
    modal.removeAttribute('aria-label')
    if (wizard) {
      stopReader()
      wizard = null
    }
  })
  signal.addEventListener('abort', stopReader, { once: true })
  function importer(idx = 0) {
    stopReader()
    wizard = {
      tabs: [],
      selected: new Set(),
      current: 0,
      ticket: 0,
      skip: false,
      append: false,
      source: '',
      batches: [],
      end: false,
      pasted: '',
      url: '',
    }
    sourcePicker(idx)
  }
  function frame(content, footer = '', wide = false, step = 0) {
    modal.className = 'importBox ' + (wide ? 'wide' : '')
    modal.setAttribute('aria-label', 'Import Products')
    modal.innerHTML =
      '<div class="ihead">' +
      showIcon('file-spreadsheet', 'brand') +
      '<div><h2>Import Products</h2><div class="subtitle">Step ' +
      (step + 1) +
      ' of 2 &nbsp;·&nbsp; ' +
      (step ? 'Review Products' : 'Choose Source') +
      '</div></div>' +
      button('id="iclose" aria-label="Close import"', icon('x'), 'right') +
      '</div><div class="ibody">' +
      content +
      '</div>' +
      (footer ? '<div class="ifoot">' + footer + '</div>' : '')
    $('iclose').onclick = () => modal.close()
    if (!modal.open) modal.showModal()
  }
  function sourcePicker(idx = 0, error = '') {
    const w = wizard
    w.tabs = []
    w.current = 0
    w.selected.clear()
    w.batches = []
    w.end = false
    w.skip = false
    const choices = [
      ['file-up', 'Upload File'],
      ['clipboard-list', 'Paste Rows'],
      ['link-2', 'Sheet Link'],
    ]
    const strip =
      '<div class="iswitch">' +
      choices
        .map(([k, t], i) =>
          button(
            'data-choice="' + i + '" aria-pressed="' + (idx === i) + '"',
            icon(k) + t,
            idx === i ? 'active' : '',
          ),
        )
        .join('') +
      '</div>'
    const description = [
      '<div id="drop" tabindex="0" role="button" aria-label="Choose spreadsheet files">' +
        showIcon('upload', 'cloud') +
        '<b>Drop your spreadsheet here</b><span>Excel (.xlsx), CSV or TSV · Up to 64 MB per file</span><span class="fakebutton">Choose Files</span></div><input type="file" hidden id="files" accept=".xlsx,.csv,.tsv,.txt" multiple><div class="helpLine">' +
        icon('sheet') +
        '<span>In Google Sheets, choose <b>File → Download → Microsoft Excel</b> to include every tab.</span></div>',
      '<label class="icontrol">Rows from Google Sheets<textarea id="pasteRows" placeholder="Paste cells here, including the header row when possible.">' +
        safe(w.pasted) +
        '</textarea></label><p>Copy the entire range with its headers for the most accurate match.</p>',
      '<label class="icontrol">Google Sheets link<input type="url" id="sheetLink" placeholder="https://docs.google.com/spreadsheets/d/…" value="' +
        safe(w.url) +
        '"></label><p>Use a link that allows direct download. For a private sheet, download an Excel copy and upload it here. Keep your sharing settings unchanged.</p><div id="fallback"></div>',
    ][idx]
    const example = api.sandbox
      ? ''
      : '<div class="oneProduct"><span>Have just one Amazon link?</span>' +
        button('id="addOne"', 'New Research ' + icon('arrow-right')) +
        '</div>'
    frame(
      strip + description + '<div class="imsg" role="alert" id="ierr">' + safe(error) + '</div>' + example,
      button('id="template"', icon('download') + 'Template CSV', 'ghost') +
        (idx
          ? button('id="readSource"', 'Review Products ' + icon('arrow-right'), 'primary right')
          : '<span class="private">' + icon('shield-check') + 'Local preview</span>'),
    )
    modal.querySelectorAll('[data-choice]').forEach(
      (b) =>
        (b.onclick = () => {
          if ($('pasteRows')) w.pasted = $('pasteRows').value
          if ($('sheetLink')) w.url = $('sheetLink').value
          sourcePicker(+b.dataset.choice)
        }),
    )
    if ($('addOne'))
      $('addOne').onclick = () => {
        stopReader()
        wizard = null
        singleProduct()
      }
    $('template').onclick = () =>
      saveBlob(
        new Blob(['\uFEFF', exportHeader.join(',') + '\r\n'], { type: 'text/csv;charset=utf-8' }),
        'Research-Template.csv',
      )
    if (!idx) {
      const dt = $('drop'),
        file = $('files')
      dt.onclick = () => file.click()
      dt.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          file.click()
        }
      }
      file.onchange = () => loadFiles([...file.files])
      dt.ondragover = (e) => {
        e.preventDefault()
        dt.classList.add('over')
      }
      dt.ondragleave = () => dt.classList.remove('over')
      dt.ondrop = (e) => {
        e.preventDefault()
        loadFiles([...e.dataTransfer.files])
      }
    } else if (idx === 1) {
      $('pasteRows').focus()
      $('readSource').onclick = () => {
        const text = (w.pasted = $('pasteRows').value)
        if (!text.trim()) return ($('ierr').textContent = 'Paste the cells you want to import first.')
        loadFiles([new File([text], text.includes('\t') ? 'Pasted rows.tsv' : 'Pasted rows.csv')])
      }
    } else {
      $('sheetLink').focus()
      $('readSource').onclick = () => readGoogle((w.url = $('sheetLink').value.trim()))
      $('sheetLink').onkeydown = (e) => {
        if (e.key === 'Enter') $('readSource').click()
      }
    }
  }
  function loading(title, hint, step = 0) {
    frame(
      '<div class="loading">' +
        showIcon('loader-circle', 'spin') +
        '<h3 id="progress">' +
        safe(title) +
        '</h3><p>' +
        safe(hint) +
        '</p></div>',
      button('id="stopRead"', 'Cancel', 'outline'),
      false,
      step,
    )
    $('stopRead').onclick = () => importer()
  }
  async function readGoogle(input) {
    const w = wizard
    let target = ''
    try {
      const u = new URL(input)
      const id = u.pathname.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{15,})(?:\/|$)/)?.[1]
      if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com' || !id) throw Error('invalid')
      target = 'https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx'
    } catch {
      return ($('ierr').textContent =
        'Paste a Google Sheets link beginning with https://docs.google.com/spreadsheets/d/.')
    }
    loading('Checking sheet access', 'No sign-in details are sent.')
    request = new AbortController()
    const ctrl = request,
      timeout = setTimeout(() => ctrl.abort(), 30000)
    try {
      const response = await fetch(target, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: ctrl.signal,
      })
      if (!response.ok || Number(response.headers.get('content-length')) > 64 * 1024 * 1024)
        throw Error('download')
      const blob = await response.blob()
      if ((await blob.slice(0, 2).text()) !== 'PK') throw Error('workbook')
      if (wizard === w && request === ctrl) loadFiles([new File([blob], 'Google Sheets.xlsx')])
    } catch {
      if (wizard !== w || request !== ctrl) return
      sourcePicker(
        2,
        'The browser could not read the workbook directly. Use your signed-in Google account to download it, then upload the file.',
      )
      $('fallback').innerHTML =
        '<a class="outline" rel="noreferrer" target="_blank" href="' +
        safe(target) +
        '">' +
        icon('download') +
        'Get Excel Copy</a>' +
        button('id="uploadInstead"', 'Upload File', 'primary')
      $('uploadInstead').onclick = () => sourcePicker(0)
    } finally {
      clearTimeout(timeout)
      if (request === ctrl) request = null
    }
  }
  function loadFiles(files) {
    if (!files.length) return
    const bad = files.find((f) => !/[.](xlsx|csv|tsv|txt)$/i.test(f.name) || f.size > 67108864)
    if (bad)
      return sourcePicker(
        0,
        'Choose an .xlsx, .csv or .tsv file up to 64 MB. In Google Sheets, use File → Download.',
      )
    stopReader()
    const w = wizard
    loading('Reading your spreadsheet', 'Finding headers and product rows in each tab.')
    w.source = files.length > 1 ? files.length + ' files' : files[0].name
    try {
      reader = makeWorker()
      reader.onerror = () => {
        stopReader()
        sourcePicker(0, 'The spreadsheet reader could not start. Reload Research and try again.')
      }
      reader.onmessage = ({ data: m }) => {
        if (w !== wizard) return
        switch (m.type) {
          case 'error':
            stopReader()
            sourcePicker(0, m.message)
            break
          case 'progress':
            if ($('progress')) $('progress').textContent = m.message
            break
          case 'sheet':
            w.tabs.push(m.summary)
            break
          case 'ready':
            if (!w.tabs.length) return sourcePicker(0, 'No worksheets were found.')
            w.tabs.forEach((s, i) => {
              if (s.count && !s.hidden) w.selected.add(i)
            })
            w.current = w.selected.values().next().value ?? 0
            review()
            break
          case 'changed':
            w.tabs[m.idx] = m.summary
            if (m.summary.count) w.selected.add(m.idx)
            else w.selected.delete(m.idx)
            w.end = false
            review()
            break
          case 'count':
            if (m.ticket === w.ticket) showCount(m)
            break
          case 'batch':
            w.batches.push(m)
            break
          case 'commit':
            finishImport(m)
            break
        }
      }
      reader.postMessage({ type: 'load', files, existing: [] })
    } catch {
      stopReader()
      sourcePicker(0, 'Could not start the file reader. Reload Research and try again.')
    }
  }
  function countRequest(commit = false) {
    const w = wizard,
      ids = [...w.selected].sort((a, b) => a - b)
    if (!commit) {
      $('commit').disabled = true
      $('totalRows').textContent = 'Counting…'
    }
    reader.postMessage({
      type: commit ? 'commit' : 'count',
      ticket: ++w.ticket,
      ids,
      append: w.append,
      skip: w.skip,
    })
  }
  function showCount(m) {
    $('totalRows').textContent = units(m.n, 'product') + ' · ' + units(wizard.selected.size, 'tab')
    const chosen = [...wizard.selected].map((i) => wizard.tabs[i]),
      dupes = chosen.reduce((n, t) => n + t.dupes, 0),
      invalid = chosen.reduce((n, t) => n + t.invalid, 0),
      marked = chosen.reduce((n, t) => n + t.marked, 0)
    const unique = m.n - dupes
    $('totalRows').textContent = units(unique, 'product') + ' · ' + units(wizard.selected.size, 'tab')
    $('repeatTotal').textContent = [
      dupes ? units(dupes, 'duplicate row') + ' combined' : '',
      marked ? units(marked, 'red row') + ' excluded' : '',
      invalid ? units(invalid, 'missing or conflicting ASIN') + ' · Check mapping' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    $('commit').disabled = !unique || !!invalid
    $('commit').innerHTML = 'Import ' + fmt(unique) + icon('arrow-right')
  }
  function review() {
    const w = wizard,
      s = w.tabs[w.current],
      m = s.map
    const tabs = w.tabs
      .map(
        (t, i) =>
          '<div class="itab ' +
          (i === w.current ? 'active' : '') +
          '"><input type="checkbox" data-inc="' +
          i +
          '" aria-label="Import ' +
          safe(t.name) +
          '" ' +
          (w.selected.has(i) ? 'checked ' : '') +
          (!t.count ? 'disabled' : '') +
          '>' +
          button(
            'data-preview="' + i + '" title="' + safe(t.file) + '" aria-pressed="' + (i === w.current) + '"',
            safe(t.name) + '<small>' + fmt(t.count) + '</small>',
          ) +
          '</div>',
      )
      .join('')
    const caption =
      (s.header ? 'Header on row <b>' + fmt(s.header) + '</b>' : '<b>No header</b> · Check suggested fields') +
      (s.count ? ' &nbsp;·&nbsp; Products on rows <b>' + fmt(s.first) + '–' + fmt(s.last) + '</b>' : '') +
      (s.skipped ? ' &nbsp;·&nbsp; ' + fmt(s.skipped) + ' skipped' : '')
    const missing = ['supplier', 'title', 'price', 'warning', 'reviews', 'prime', 'returns'].filter(
      (k) => !(k in m) && !(k === 'supplier' && ('asin' in m || 'amazon' in m)),
    )
    const rows = w.end ? s.tail : s.sample
    const message = [
      missing.length ? 'Missing columns: ' + missing.map((k) => fieldNames[k]).join(', ') + '.' : '',
      s.missingLinks ? units(s.missingLinks, 'row') + ' without a product link.' : '',
      s.hidden ? 'This tab was hidden in the workbook.' : '',
    ]
      .filter(Boolean)
      .join(' ')
    const tx = (x) => safe(x || '—')
    const headings = [
      'Row',
      'Supplier',
      'Title',
      'Price (USD)',
      'Warning',
      'Rating Count',
      'Prime',
      'Return Policy',
    ]
    const keys = ['', 'supplier', 'title', 'price', 'warning', 'reviews', 'prime', 'returns']
    const head = headings
      .map((name, i) => {
        const code = keys[i] in m ? colName(m[keys[i]]) : ''
        return (
          '<th scope="col">' +
          name +
          (code ? '<span class="srcLetter" title="Sheet column ' + code + '">' + code + '</span>' : '') +
          '</th>'
        )
      })
      .join('')
    const cells = rows
      .map((x) => {
        const values = [x.rowNo, x.supplier, x.t || x.a || 'Missing title', x.p, x.warning, x.c, x.pr, x.ret]
        return (
          '<tr>' +
          values
            .map(
              (v, i) =>
                '<td data-label="' +
                headings[i] +
                '" title="' +
                safe(v) +
                '">' +
                (i === 2
                  ? '<b>' +
                    tx(v) +
                    '</b><small>' +
                    (x.link
                      ? '<a class="reviewSource" href="' +
                        safe(x.link) +
                        '" target="_blank" rel="noreferrer">' +
                        safe(x.a || 'Product link') +
                        icon('arrow-up-right') +
                        '</a>'
                      : safe(x.a || 'No link')) +
                    '</small>'
                  : i === 4 && v
                    ? '<span class="iwarn">' + icon('triangle-alert') + safe(v) + '</span>'
                    : i === 6 || i === 7
                      ? status(x, i === 6, true)
                      : tx(v)) +
                '</td>',
            )
            .join('') +
          '</tr>'
        )
      })
      .join('')
    const table =
      '<div class="samplewrap"><table class="sampletable"><thead><tr>' +
      head +
      '</tr></thead><tbody>' +
      cells +
      '</tbody></table></div>'
    const file =
      '<div class="fileline">' +
      showIcon('sheet', 'green') +
      '<div><strong>' +
      safe(w.source) +
      '</strong><span>Selected tabs go to matching pages. Existing products stay in place.</span></div>' +
      button('id="other"', 'Change File', 'right outline') +
      '</div>'
    const report =
      '<div class="summary"><div>' +
      showIcon(s.header && s.count ? 'circle-check' : 'circle-help', s.header && s.count ? 'pass' : '') +
      '<span>' +
      caption +
      '</span></div>' +
      button('id="modify"', icon('settings-2') + 'Edit Mapping', 'outline') +
      '</div>'
    const none =
      '<div class="blankTab"><b>No product rows detected</b><p>Choose Edit Mapping to identify the product columns or check another tab.</p></div>'
    const extra = message ? '<div class="mappingnote">' + icon('circle-help') + safe(message) + '</div>' : ''
    const sample = rows.length ? table + extra : ''
    const controls =
      '<div class="sampleFoot"><span>' +
      units(s.count, 'product') +
      ' in ' +
      safe(s.name) +
      '</span>' +
      (s.tail.length ? button('id="edge"', w.end ? 'Show First Rows' : 'Show Last Rows', 'ghost') : '') +
      '</div>'
    frame(
      file +
        '<div class="itabs">' +
        tabs +
        '</div>' +
        report +
        (s.count ? sample + controls : none) +
        '<div class="iprefs"><span id="repeatTotal"></span></div><div class="helpLine">' +
        icon('shield-check') +
        '<span>' +
        (api.sandbox
          ? 'Sandbox only. Changes end with this preview.'
          : 'Matching ASINs reuse the existing product. Only this store is updated.') +
        '</span></div>',
      button('id="iback"', icon('arrow-left') + 'Back', 'ghost') +
        '<b class="right" aria-live="polite" id="totalRows"></b><button id="commit" disabled class="primary">Import</button>',
      true,
      1,
    )
    $('iback').onclick = $('other').onclick = () => importer()
    modal.querySelectorAll('[data-inc]').forEach(
      (b) =>
        (b.onchange = () => {
          if (b.checked) w.selected.add(+b.dataset.inc)
          else w.selected.delete(+b.dataset.inc)
          countRequest()
        }),
    )
    modal.querySelectorAll('[data-preview]').forEach(
      (b) =>
        (b.onclick = () => {
          w.current = +b.dataset.preview
          w.end = false
          review()
        }),
    )
    modal.querySelector('.itab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if ($('edge'))
      $('edge').onclick = () => {
        w.end = !w.end
        review()
      }
    $('modify').onclick = mapping
    $('commit').onclick = () => {
      w.batches = []
      countRequest(true)
      loading('Importing products', 'Preparing a page for each selected tab.', 1)
    }
    countRequest()
  }
  function mapping() {
    const w = wizard,
      s = w.tabs[w.current],
      m = s.map
    const input = (k, label, n, min) =>
      '<label>' +
      label +
      '<input required type="number" name="' +
      k +
      '" min="' +
      min +
      '" max="' +
      Math.max(s.limit, 1) +
      '" value="' +
      n +
      '"></label>'
    const range =
      '<div class="range">' +
      input('header', 'Header row (0 if none)', s.header, 0) +
      input('from', 'First product row', s.first || Math.min(s.header + 1, s.limit) || 1, 1) +
      input('to', 'Last product row', s.last || s.limit || 1, 1) +
      '</div>'
    const fields = Object.entries(fieldNames)
      .map(
        ([k, name]) =>
          '<label>' +
          name +
          '<select name="' +
          k +
          '"><option value="">Skip column</option>' +
          s.columns
            .map(
              (c) =>
                '<option value="' +
                c.index +
                '" ' +
                (c.index === m[k] ? 'selected' : '') +
                '>' +
                colName(c.index) +
                (c.label ? ' · ' + safe(c.label) : '') +
                '</option>',
            )
            .join('') +
          '</select></label>',
      )
      .join('')
    frame(
      '<div class="mapintro"><h3>' +
        safe(s.name) +
        '</h3><p>Use the original sheet row numbers. Change the header row to detect its columns again.</p></div><form id="mapform">' +
        range +
        '<div class="mapfields">' +
        fields +
        '</div><p id="ierr" role="alert"></p></form>',
      button('id="return"', 'Cancel', 'ghost') +
        button('id="restore"', 'Auto Detect', 'right outline') +
        '<button form="mapform" class="primary">Update Preview</button>',
      true,
      1,
    )
    $('return').onclick = review
    function remap(custom) {
      reader.postMessage({ type: 'change', idx: w.current, custom })
      loading('Updating preview', 'Checking the selected rows.', 1)
    }
    $('restore').onclick = () => remap(null)
    const f = $('mapform')
    f.elements.header.onchange = () => {
      if (f.elements.header.checkValidity() && +f.elements.header.value !== s.header)
        remap({ header: +f.elements.header.value })
    }
    f.onsubmit = (e) => {
      e.preventDefault()
      const v = Object.fromEntries(new FormData(f)),
        map = {}
      if (+v.header >= +v.from || +v.from > +v.to)
        return ($('ierr').textContent =
          'Choose a range below the header. The last row must follow or equal the first row.')
      for (const k of Object.keys(fieldNames)) if (v[k] !== '') map[k] = +v[k]
      if (!['title', 'asin', 'amazon', 'supplier'].some((k) => k in map))
        return ($('ierr').textContent = 'Select at least one product title, ASIN or link column.')
      if (new Set(Object.values(map)).size !== Object.keys(map).length)
        return ($('ierr').textContent = 'Use each source column only once.')
      remap({ header: +v.header, from: +v.from, to: +v.to, map })
    }
  }

  // Import parts do not become visible until finish commits the complete job.
  // Use the same job identifier on retry, including after a lost response.
  async function finishImport() {
    const w = wizard
    if (!w || w.running || signal.aborted) return
    let plan
    try {
      plan = w.plan ??= prepareImport(w.batches)
    } catch (e) {
      frame(
        '<h3>Check Your Products</h3><div class="imsg" role="alert">' + safe(e.message) + '</div>',
        button('id="reviewAgain"', 'Review Products', 'primary'),
        false,
        1,
      )
      $('reviewAgain').onclick = review
      return
    }
    w.running = true
    setSaving(true)
    stopReader()
    w.batches = []
    try {
      frame(
        '<div class="loading">' +
          showIcon('loader-circle', 'spin') +
          '<h3>Saving Products</h3><progress max="' +
          plan.count +
          '" value="0" id="importMeter"></progress><p role="status" id="progress"></p></div>',
        '',
        false,
        1,
      )
      $('iclose').disabled = true
      let done = 0
      for (let i = 0; i < plan.parts.length; i++) {
        if (signal.aborted) return
        $('progress').textContent = fmt(done) + ' of ' + units(plan.count, 'product')
        await api.rpc('stage', { job: plan.job, part: i, rows: plan.parts[i] })
        done += plan.parts[i].length
        $('importMeter').value = done
      }
      $('progress').textContent = 'Finishing ' + units(done, 'product') + '…'
      const saved = await api.rpc('finish', { job: plan.job, parts: plan.parts.length })
      if (signal.aborted) return
      modal.close()
      await resetTo(saved.pages?.[0]?.id)
      notify(
        units(saved.added, 'new product') +
          ' · ' +
          units(saved.pages?.length || 1, 'page') +
          (plan.ignoredImages ? ' · ' + units(plan.ignoredImages, 'image link') + ' skipped' : ''),
      )
    } catch (e) {
      if (signal.aborted) return
      frame(
        '<h3>Import Paused</h3><div class="imsg" role="alert">' +
          safe(e.message || 'Check the connection and try again.') +
          '</div>',
        button('id="restart"', 'Choose File', 'ghost') + button('id="retry"', 'Retry Import', 'primary right'),
        false,
        1,
      )
      $('restart').onclick = () => importer()
      $('retry').onclick = finishImport
    } finally {
      w.running = false
      setSaving(false)
    }
  }
  return { importer }
}
