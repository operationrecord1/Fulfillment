/* Runs in a dedicated worker. Spreadsheet data stays in memory until commit or cancellation. */
'use strict'
if (typeof importScripts === 'function') importScripts('./xlsx.full.min.js')
const fields = {
  supplier: [
    'supplier',
    'supplierlink',
    'supplierurl',
    'supplierproductlink',
    'source',
    'suppliername',
    'sourceurl',
    'sourceproducturl',
    'sourceproductlink',
    'sourcelink',
    'storelink',
    'supplierwebsite',
  ],
  title: [
    'title',
    'producttitle',
    'amazontitle',
    'amazonproducttitle',
    'itemtitle',
    'titleamazon',
    'productname',
    'product',
    'productdescription',
    'itemname',
    'name',
    'listingtitle',
  ],
  asin: ['asin', 'amazonasin', 'asinid', 'asinnumber', 'productasin', 'asinno', 'amazonid', 'asincode'],
  amazon: [
    'amazonlink',
    'amazonurl',
    'productlink',
    'producturl',
    'amazonproductlink',
    'amazonproducturl',
    'buyurl',
    'buylink',
    'amazon',
    'link',
    'url',
    'itemlink',
    'itemurl',
  ],
  price: [
    'pricerange',
    'range',
    'priceband',
    'costrange',
    'amazonpricerange',
    'price',
    'priceusd',
    'amazonprice',
    'buyingprice',
    'supplierprice',
    'buyprice',
    'pricerangeusd',
  ],
  warning: [
    'warning',
    'warnings',
    'alert',
    'alerts',
    'warningcheck',
    'issue',
    'issues',
    'warningstatus',
    'productwarning',
    'warningmessage',
    'flag',
  ],
  reviews: [
    'reviewcount',
    'reviewscount',
    'reviewrange',
    'numberofreviews',
    'reviews',
    'reviewsrange',
    'review',
    'ratingcount',
    'ratingscount',
    'totalreviews',
    'reviewscounts',
    'amazonreviews',
    'reviewcountrange',
  ],
  prime: [
    'primecheck',
    'prime',
    'amazonprime',
    'isprime',
    'primestatus',
    'primecondition',
    'primenonprime',
    'primemembership',
    'primeeligible',
  ],
  returns: [
    'returnpolicy',
    'retunpolicy',
    'returnablepolicy',
    'returnstatus',
    'returns',
    'return',
    'returnable',
    'returncheck',
    'returnspolicy',
    'returncondition',
    'returntype',
    'isreturnable',
    'returnablestatus',
  ],
  rating: ['rating', 'stars', 'starrating', 'averagerating', 'amazonrating', 'productrating', 'ratingoutof5'],
  image: [
    'firstimage',
    'mainimage',
    'primaryimage',
    'imageurl',
    'image1',
    'image',
    'images',
    'image1url',
    'productimage',
    'productimageurl',
    'mainimageurl',
    'firstimageurl',
    'imagelink',
    'thumbnail',
    'thumbnailurl',
  ],
  category: ['category', 'productcategory', 'categories'],
  sourceRow: ['sourcerow', 'sourcerownumber'],
  imageCheck: ['imagecheck', 'imagestatus', 'photostatus'],
}
const labels = Object.keys(fields),
  lookup = new Map()
for (const k of labels) for (const alias of fields[k]) lookup.set(alias, k)
const clean = (s) =>
    String(s ?? '')
      .replace(/\u00a0/g, ' ')
      .trim(),
  norm = (s) =>
    clean(s)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
const skipName = (s) =>
  /^(?:ref(?:erence)?(?:url|link|id)?(?:ebay)?|ebay(?:item|reference)?(?:url|link|id)?|note[s]?|ideas?\d*|serial(?:no)?|no|row|sn)$/.test(
    norm(s),
  )
const empty = (v) =>
  /^(?:-|—|n\/a|na|not (?:reported|available|found)|unknown|null|#(?:ref!|name\?|value!|n\/a|error!|div\/0!|num!|null!))?$/i.test(
    clean(v),
  )
const keyOf = (v) => lookup.get(norm(v))
const asCode = (v) => (/^[a-z0-9]{10}$/i.test(v) && /[0-9]/.test(v) ? v.toUpperCase() : '')
function web(s) {
  s = clean(s)
  if (!s || s.length > 8192) return ''
  const formula = /^=?\s*(?:_xlfn\.)?(?:hyperlink|image)\s*\(\s*"([^"]+)"/i.exec(s)
  if (formula) s = formula[1]
  if (/^(?:www\.|amazon\.com\/|amzn\.to\/|a\.co\/)/i.test(s)) s = 'https://' + s
  if (!/^https?:\/\/[^\s]+$/i.test(s)) return ''
  try {
    let u = new URL(s)
    if (u.username || u.password || !u.hostname) return ''
    return u.href
  } catch {
    return ''
  }
}
function isAmazon(s) {
  return /^https?:\/\/(?:[\w-]+\.)*(?:amazon\.com|amzn\.to|a\.co)(?:[:/?#]|$)/i.test(s)
}
function productLink(s) {
  const link = web(s)
  if (!isAmazon(link)) return link
  const path = new URL(link).pathname
  return /^(?:\/|.*\/(?:dp|gp\/product|gp\/aw\/d)\/?)$/i.test(path) && !asinFrom(link) ? '' : link
}
function asinFrom(s) {
  if (!isAmazon(s)) return ''
  let path = s
  try {
    path = decodeURIComponent(s)
  } catch {}
  return asCode(
    path.match(
      /(?:\/(?:dp|gp\/(?:product|aw\/d|offer-listing)|product|exec\/obidos\/asin|d)|[?&](?:asin|pd_rd_i)=)\/?([a-z0-9]{10})(?:[^a-z0-9]|$)/i,
    )?.[1] || '',
  )
}
function prValue(v) {
  const k = norm(v)
  return /^(?:nonprime|notprime|notprimemember|noprime|no|false|0|noteligible|notprimeeligible|nonprimeeligible)$/.test(
    k,
  )
    ? 'Non-Prime'
    : /^(?:prime|amazonprime|primemember|primeeligible|yes|true|1|eligible)$/.test(k) || /^(?:✅|✓|✔)$/.test(v)
      ? 'Prime'
      : 'Unknown'
}
function retValue(v) {
  const k = norm(v)
  if (
    /^(?:notpaid|free|freereturns?|returnable|returnablefree|returnablefreereturns|returneligible|yes|1|true)$/.test(
      k,
    )
  )
    return 'Returnable'
  if (/^(?:nonreturnable|notreturnable|noreturns?|noreturnable|noteligibleforreturns?|false|no|0)$/.test(k))
    return 'Non-Returnable'
  return /paidreturn|returnablepaid|returnspaid|buyerpaid|returnfee/.test(k) ? 'Paid Returns' : 'Unknown'
}
function detectHeader(row) {
  const map = {},
    skip = [],
    names = []
  for (let i = 0; i < row.length; i++) {
    const v = clean(row[i])
    names.push(v.slice(0, 75))
    if (skipName(v)) {
      skip.push(i)
      continue
    }
    const k = keyOf(v)
    if (k && (!(k in map) || fields[k].indexOf(norm(v)) < fields[k].indexOf(norm(row[map[k]])))) map[k] = i
  }
  const hasID = ['supplier', 'asin', 'amazon'].some((k) => k in map)
  const score = Object.keys(map).length + (hasID ? 3 : 0) + ('title' in map ? 3 : 0)
  return { map, skip, names, score: hasID || 'title' in map ? score : 0 }
}
function infer(rows) {
  const map = {},
    samples = []
  for (const r of rows) {
    if (r && r.some(Boolean)) samples.push(r)
    if (samples.length === 60) break
  }
  const cols = Math.min(200, Math.max(0, ...samples.map((r) => r.length)))
  const used = new Set()
  for (let j = 0; j < cols; j++) {
    const values = samples.map((r) => r.links?.[j] || r[j]).filter((s) => !empty(s)),
      freq = (fn) => values.length && values.filter(fn).length / values.length >= 0.63
    let k = ''
    if (freq((v) => isAmazon(web(v)) || /^amazon(?:.com)?$/i.test(v)))
      k = map.supplier == null ? 'supplier' : 'amazon'
    else if (freq((v) => asCode(v))) k = 'asin'
    else if (freq((v) => /[$]|price not found|above \$|up to \$/i.test(v))) k = 'price'
    else if (freq((v) => /^(?:[0-9,]+\s*(?:to|[–-])\s*[\d,]+|[\d,]+\+?)$/i.test(v))) k = 'reviews'
    else if (freq((v) => /prime/i.test(v) && prValue(v) !== 'Unknown')) k = 'prime'
    else if (freq((v) => /return/i.test(v) && retValue(v) !== 'Unknown')) k = 'returns'
    else if (freq((v) => /warning|below 4|frequently returned/i.test(v))) k = 'warning'
    else if (freq((v) => v.length >= 5 && !web(v) && !/^=?\w+\(/.test(v) && /[a-z]/i.test(v) && /\s/.test(v)))
      k = 'title'
    if (k && !used.has(k)) {
      map[k] = j
      used.add(k)
    }
  }
  return map
}
function findTable(rows) {
  let best = null,
    first = -1
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (!r || !r.some(Boolean)) continue
    if (first < 0) first = i
    // Titles / captions and repeated headings must not replace the actual header.
    if (!r.some((v) => v && v.length < 60 && ['supplier', 'amazon', 'title', 'asin'].includes(keyOf(v)))) continue
    const h = detectHeader(r)
    if (Object.keys(h.map).length === 1 && h.map.title != null && norm(r[h.map.title]) === 'name') continue
    if (
      !('title' in h.map || 'supplier' in h.map || 'asin' in h.map) &&
      'amazon' in h.map &&
      norm(r[h.map.amazon]) === 'amazon'
    )
      continue
    if (h.score && (best == null || h.score > best.score)) best = { ...h, header: i + 1 }
    if (h.score >= 12) break
  }
  if (best && best.score >= 5) {
    // Fill unlabeled columns from strong content evidence only. Named and ignored columns remain untouched.
    const sample = rows.slice(best.header, best.header + 80)
    const implied = infer(sample)
    for (const [field, col] of Object.entries(implied)) {
      if (best.names[col] || best.skip.includes(col) || Object.values(best.map).includes(col)) continue
      if (!(field in best.map) && field !== 'title') best.map[field] = col
    }
    return best
  }
  if (best && best.score >= 4 && rows[best.header - 1].filter(Boolean).length === 1) return best
  return { map: infer(rows), header: 0, names: [], skip: [], score: 0 }
}
function delimited(text, separator) {
  text = text.replace(/^\ufeff/, '')
  if (!separator) {
    const lines = text.slice(0, 12000).split(/\r?\n/).slice(0, 60)
    separator = ['\t', ',', ';']
      .map((s) => [
        s,
        Math.max(...lines.map((l) => l.split(s).filter((v) => keyOf(v.replace(/^"|"$/g, ''))).length)),
        lines.filter((l) => l.includes(s)).length,
      ])
      .sort((a, b) => b[1] - a[1] || b[2] - a[2])[0][0]
  }
  let rows = [],
    row = [],
    v = '',
    quoted = false
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n'
    if (c === '"' && (quoted || !v)) {
      if (quoted && text[i + 1] === '"') {
        v += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === separator || c === '\n' || c === '\r')) {
      if (row.length < 512) row.push(clean(v))
      else if (clean(v)) throw Error('Too many columns. Export only the product columns, up to 512.')
      v = ''
      if (c !== separator) {
        rows.push(row)
        row = []
        if (c === '\r' && text[i + 1] === '\n') i++
      }
    } else v += c
  }
  if (
    row.length === 0 &&
    rows.length > 1 &&
    rows.at(-1).length === 1 &&
    rows.at(-1)[0] === '' &&
    /[\r\n]$/.test(text)
  )
    rows.pop()
  if (quoted) throw Error('A quoted cell is incomplete. Export the sheet again or paste a complete range.')
  return rows
}
function numberLower(raw) {
  const s = clean(raw).replace(/,/g, '')
  if (/^(up to|less than|under|below|<)/i.test(s)) return 0
  return Number(s.match(/\d+(?:\.\d+)?/)?.[0] ?? NaN)
}
function extract(line, m, rowNo) {
  const value = (k) => {
    let v = clean((['supplier', 'amazon', 'image'].includes(k) && line.links?.[m[k]]) || line[m[k]])
    return empty(v) ? '' : v
  }
  const source = value('supplier'),
    title = value('title'),
    av = value('asin'),
    linkCell = value('amazon')
  if (!(source || title || av || linkCell)) return
  if (
    [source, title, av, linkCell].filter((v) => v && keyOf(v)).length >= 2 &&
    (!title || keyOf(title) === 'title') &&
    !web(source) &&
    !asCode(av) &&
    !web(linkCell)
  )
    return
  const src = productLink(source),
    amazon = productLink(linkCell) || productLink(line.links?.[m.title])
  const a =
    asCode(av) || asinFrom(web(av)) || asinFrom(amazon) || asinFrom(src) || asCode(source) || asCode(linkCell)
  const conflict = [asinFrom(amazon), asinFrom(src)].some((v) => v && a && v !== a)
  const link = amazon || (a ? 'https://www.amazon.com/dp/' + a : src)
  const p = value('price'),
    c = value('reviews'),
    rawPr = value('prime'),
    rawRet = value('returns'),
    rawWarn = value('warning'),
    r0 = parseFloat(value('rating').replace(/^[^0-9.]*/, ''))
  const r = r0 > 0 && r0 <= 5 ? r0 : 0
  if (!link && !a) {
    if (
      !title ||
      keyOf(title) === 'title' ||
      /^(?:grand )?(?:sub)?total(?:s|[\s:–-].*)?$|^(?:notes?|end|summary)(?:[: ].*)?$/i.test(title)
    )
      return
    if (
      (m.supplier != null || m.amazon != null || m.asin != null) &&
      !source &&
      !av &&
      !p &&
      !c &&
      !rawPr &&
      !rawRet &&
      !r
    )
      return
  }
  const supplier = src
    ? isAmazon(src)
      ? 'Amazon'
      : new URL(src).hostname.replace(/^www\./, '')
    : source && !asCode(source) && !/^=|:\/\//.test(source)
      ? source
      : a || isAmazon(link)
        ? 'Amazon'
        : link
          ? new URL(link).hostname
          : 'Unknown'
  const first = web((value('image') || '').split(/\||[,;]\s*(?=https?:)|\s+(?=https?:)/i)[0])
  const pr = prValue(rawPr),
    ret = retValue(rawRet)
  const warning = /^(?:none|no|false|clear|no warnings?|0)$/i.test(rawWarn) ? '' : rawWarn
  const rawRow = Number(value('sourceRow')),
    check = value('imageCheck')
  return {
    rowNo: Number.isInteger(rawRow) && rawRow > 0 && rawRow < 1e8 ? rawRow : rowNo,
    conflict,
    photoIssue: check === 'Unavailable' ? 'status-404' : '',
    a,
    t: title,
    p,
    c,
    pr,
    ret,
    warning,
    r,
    link,
    source: src || link,
    supplier,
    cat: value('category'),
    firstImage: first.startsWith('https://') ? first : '',
    rawPr,
    rawRet,
  }
}
function profile(sheet, custom) {
  const rows = sheet.rows,
    info = sheet.header,
    header = custom?.header ?? info.header
  const def =
    header === info.header
      ? info
      : header === 0
        ? { map: infer(rows), skip: [], names: [] }
        : detectHeader(rows[header - 1] || [])
  const map = { ...(custom?.map || def.map) },
    skip = def.skip || []
  for (const k in map) if (skip.includes(map[k])) delete map[k]
  const headers = def.names || []
  const from = custom?.from ?? header + 1,
    to = custom?.to ?? rows.length
  let products = [],
    blanks = 0,
    dupes = 0,
    missingLinks = 0,
    first = 0,
    last = 0,
    invalid = 0,
    marked = 0
  const keys = new Set()
  for (let i = from - 1; i < Math.min(to, rows.length); i++) {
    const row = rows[i]
    if (!row || !row.some(Boolean)) {
      blanks++
      continue
    }
    if (row.changedAsin) {
      marked++
      continue
    }
    const x = extract(row, map, i + 1)
    if (!x) continue
    if (!first) first = i + 1
    last = i + 1
    products.push(x)
    if (!x.a || x.conflict) invalid++
    if (!x.link) missingLinks++
    if (x.a) {
      if (keys.has(x.a)) dupes++
      keys.add(x.a)
    }
  }
  sheet.products = products
  let width = headers.length
  for (const r of rows) if (r) width = Math.max(width, r.length)
  const sample = rows[(first || from) - 1] || []
  const columns = Array.from({ length: Math.min(width, 512) }, (_, i) => ({
    index: i,
    label: headers[i] || clean(sample[i]).slice(0, 40),
  })).filter((c) => !skip.includes(c.index) && !/^reference(?:link|url)?$/.test(norm(c.label)))
  let summary = {
    name: sheet.name,
    file: sheet.file,
    map,
    columns,
    header,
    first,
    last,
    count: products.length,
    missingLinks,
    dupes,
    invalid,
    marked,
    skipped: first ? last - first + 1 - products.length : 0,
    limit: rows.length,
    sample: products.slice(0, 4),
    tail: products.length > 4 ? products.slice(-3) : [],
    hidden: sheet.hidden,
  }
  sheet.summary = summary
  return summary
}

// Reject excessively large or encrypted ZIP containers before expanding workbook XML.
function guardXlsx(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let e = bytes.length - 22
  for (; e >= Math.max(0, bytes.length - 65557); e--) if (view.getUint32(e, true) === 0x06054b50) break
  if (e < Math.max(0, bytes.length - 65557))
    throw Error('This is not a complete Excel workbook. Download an .xlsx copy from Google Sheets.')
  const n = view.getUint16(e + 10, true)
  let pos = view.getUint32(e + 16, true),
    total = 0
  if (n > 10000) throw Error('Workbook has too many attachments. Try CSV.')
  for (let k = 0; k < n; k++) {
    if (pos + 46 > e || view.getUint32(pos, true) !== 0x02014b50)
      throw Error('Cannot read this workbook. Download a new .xlsx copy.')
    if (view.getUint16(pos + 8, true) & 1) throw Error('Password-protected workbooks are not supported.')
    total += view.getUint32(pos + 24, true)
    if (total > 450 * 1024 * 1024)
      throw Error('This workbook is too large when expanded. Export just the research tabs as CSV.')
    pos += 46 + view.getUint16(pos + 28, true) + view.getUint16(pos + 30, true) + view.getUint16(pos + 32, true)
  }
}
function sheetRows(ws) {
  const dense = ws['!data'] || ws,
    rows = []
  if (!Array.isArray(dense)) return rows
  for (const key of Object.keys(dense)) {
    const i = +key,
      r = dense[i]
    if (!Number.isInteger(i) || !r) continue
    const line = []
    for (let c = 0; c < r.length; c++) {
      const cell = r[c]
      if (!cell || cell.t === 'e') continue
      const href = cell.l?.Target || cell.f?.match(/^(?:_xlfn\.)?(?:HYPERLINK|IMAGE)\(\s*"([^"]+)"/i)?.[1]
      let v = clean(cell.w ?? cell.v)
      if (href && web(href) && !web(v) && !asCode(v)) {
        // Store rich-link targets alongside display text. Column role is resolved after header detection.
        if (!line.links) line.links = {}
        line.links[c] = web(href)
        v = v || web(href)
      }
      if (!v) continue
      if (c >= 512) throw Error('Product sheets can contain up to 512 columns. Export just the research columns.')
      line[c] = v
    }
    // The approved red ASIN marker on the source sheet means "do not import".
    const isRed = (cell) => /^FFB0B0$/i.test(cell?.s?.fgColor?.rgb?.slice(-6) || '')
    if (
      [0, 1, 6, 8].every((i) => isRed(r[i])) &&
      asCode(line[6]) &&
      asinFrom(line[0]) === asCode(line[6]) &&
      asinFrom(line[8]) === asCode(line[6])
    )
      line.changedAsin = true
    if (line.length) rows[i] = line
  }
  return rows
}
function decode(bytes) {
  const enc =
    bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8'
  try {
    return new TextDecoder(enc, { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}
const sheets = []
function register(name, file, rows, hidden = false) {
  const sheet = { name, file, rows, hidden, header: findTable(rows) }
  sheets.push(sheet)
  const summary = profile(sheet)
  postMessage({ type: 'sheet', summary })
}
async function readInput(f) {
  const label = f.name || 'Research'
  if (f.size > 64 * 1024 * 1024) throw Error('Select a file smaller than 64 MB.')
  const bytes = new Uint8Array(await f.arrayBuffer())
  if (!bytes.length) throw Error('The file is empty.')
  if (bytes[0] === 80 && bytes[1] === 75) {
    guardXlsx(bytes)
    let wb = XLSX.read(bytes, {
      type: 'array',
      dense: true,
      cellHTML: false,
      cellFormula: true,
      cellText: true,
      cellStyles: true,
      bookVBA: false,
      bookDeps: false,
    })
    if (!wb.SheetNames?.length) throw Error('This workbook has no sheets.')
    for (let i = 0; i < wb.SheetNames.length; i++) {
      const name = wb.SheetNames[i]
      postMessage({
        type: 'progress',
        message: 'Reading ' + name + ' · ' + (i + 1) + ' of ' + wb.SheetNames.length,
      })
      const rows = sheetRows(wb.Sheets[name] || {})
      delete wb.Sheets[name]
      register(name, label, rows, !!wb.Workbook?.Sheets?.[i]?.Hidden)
    }
  } else {
    if (/\.xlsx?$/i.test(label) || (bytes[0] === 208 && bytes[1] === 207))
      throw Error('Choose a standard .xlsx workbook, CSV or TSV file. Check for password protection.')
    const raw = decode(bytes)
    if (/^\s*(?:<!doctype\s+html|<html|<head|<script)/i.test(raw))
      throw Error('This link returned a web page. Download an Excel copy or paste the rows.')
    register(
      label.replace(/\.(?:csv|tsv|txt)$/i, ''),
      label,
      delimited(raw, /\.tsv$/i.test(label) ? '\t' : undefined),
    )
  }
}
function choose(ids, existing, skip, emit) {
  const seen = new Set(existing || [])
  let n = 0,
    duplicate = 0
  for (const id of ids) {
    const rows = []
    for (const x of sheets[id].products) {
      if (x.a && seen.has(x.a)) {
        duplicate++
        if (skip) continue
      }
      if (x.a) seen.add(x.a)
      n++
      if (emit) rows.push(x)
    }
    if (emit) postMessage({ type: 'batch', name: sheets[id].name, rows })
  }
  return { n, duplicate }
}
function saveWorkbook(pages, rows) {
  const book = XLSX.utils.book_new(),
    names = new Set()
  for (const page of pages) {
    const label =
      page.name
        .replace(/[\[\]:\\/?*\x00-\x1F]/g, ' ')
        .replace(/^'+|'+$/g, '')
        .trim()
        .slice(0, 31) || 'Products'
    let name = label
    for (let j = 2; names.has(name.toLowerCase()); j++) {
      const suffix = ' (' + j + ')'
      name = label.slice(0, 31 - suffix.length) + suffix
    }
    names.add(name.toLowerCase())
    const ws = XLSX.utils.aoa_to_sheet([[], rows[0], ...page.ids.map((id) => rows[id])], { dense: true })
    for (const line of ws['!data'].slice(2)) {
      if (line?.[4]?.t === 'n') line[4].z = '"$"#,##0.00'
      if (line?.[6]?.t === 'n') line[6].z = '#,##0'
      if (line?.[9]?.t === 'n') line[9].z = '0.0'
    }
    ws['!cols'] = [36, 62, 15, 38, 20, 26, 17, 18, 22, 9, 20, 48, 14, 19, 24, 30].map((wch) => ({ wch }))
    ws['!autofilter'] = { ref: 'A2:P' + (page.ids.length + 2) }
    XLSX.utils.book_append_sheet(book, ws, name)
  }
  return XLSX.write(book, { type: 'array', bookType: 'xlsx', compression: true })
}
let existing = []
if (typeof self !== 'undefined')
  self.onmessage = async ({ data: m }) => {
    try {
      if (m.type === 'save') {
        const blob = saveWorkbook(m.pages, m.rows)
        postMessage({ type: 'saved', blob }, [blob])
      } else if (m.type === 'load') {
        sheets.length = 0
        existing = m.existing || []
        for (const f of m.files) {
          postMessage({ type: 'progress', message: 'Opening ' + f.name })
          await readInput(f)
        }
        postMessage({ type: 'ready' })
      } else if (m.type === 'change') {
        const sh = sheets[m.idx]
        postMessage({ type: 'changed', idx: m.idx, summary: profile(sh, m.custom) })
      } else if (m.type === 'count' || m.type === 'commit') {
        const out = choose(m.ids, m.append ? existing : [], m.skip, m.type === 'commit')
        postMessage({ type: m.type, ...out, ticket: m.ticket })
      }
    } catch (err) {
      postMessage({ type: 'error', message: err.message || 'Could not open this file.' })
    }
  }
if (typeof module !== 'undefined')
  module.exports = {
    delimited,
    findTable,
    extract,
    profile,
    prValue,
    retValue,
    asinFrom,
    web,
    numberLower,
    guardXlsx,
    sheetRows,
  }
