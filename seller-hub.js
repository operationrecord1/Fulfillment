(function (root) {
  'use strict';
  const tabs = { store: 'Store', reports: 'Reports', payments: 'Payments' };
  // Seller Hub's US menus. eBay handles all edits, uploads and account operations.
  const destinations = {
    store: [
      ['Edit store', '/sh/str/edit'],
      ['Store categories', '/sh/str/category'],
      ['Store traffic', '/sh/str/edit/stats'],
      ['Store newsletter', '/sh/str/newsletter'],
      ['Promote your store', '/sh/str/edit/promote'],
      ['Social', '/sh/social']
    ],
    reports: [
      ['Uploads', '/sh/reports/uploads'],
      ['Downloads', '/sh/reports/downloads'],
      ['Schedule', '/sh/reports/schedule']
    ],
    payments: [
      ['Summary', '/mes/summary'],
      ['All transactions', '/mes/transactionlist?sh=true'],
      ['Payouts', '/mes/payouts'],
      ['Reports', '/mes/report-landing?sh=true'],
      ['Earnings', '/mes/order-earnings?sh=true&source=LEFT_NAV'],
      ['Taxes', '/mes/transaction-reports?q=1099-k&sh=true'],
      ['Seller Capital', '/mes/seller-capital-portal?sh=true&source=LEFT_NAV']
    ]
  };
  const reports = { traffic: 'Traffic', orders: 'Orders', listings: 'Active listings', transactions: 'Transactions', payouts: 'Payouts' };
  const columns = {
    traffic: ['Date', 'Impressions', 'Listing views', 'Transactions', 'Conversion'],
    orders: ['Order ID', 'Date', 'Items', 'Payment', 'Fulfillment', 'Order total'],
    listings: ['Item ID', 'Listing', 'SKU', 'Available', 'Sold', 'Price'],
    transactions: ['Date', 'Type', 'Order ID', 'Payout ID', 'Status', 'Amount'],
    payouts: ['Date', 'Payout ID', 'Transactions', 'Status', 'Amount']
  };
  const paths = {
    store:'M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 13v7h14v-7M10 20v-5h4v5',
    launch:'M14 4h6v6m0-6L10 14M10 5H5v14h14v-5',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    refresh:'M20 4v6h-6m-10 10v-6h6M20 10a8 8 0 0 0-14-3M4 14a8 8 0 0 0 14 3',
    right:'m9 6 6 6-6 6', left:'m15 6-6 6 6 6', down:'m6 9 6 6 6-6',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
    folder:'M3 5h7l2 3h9v11H3z'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
  const baseRoute = '#workspace/seller-hub';
  const route = key => baseRoute + (key === 'store' ? '' : '/' + key);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const formatted = v => v == null ? '—' : v.toLocaleString('en-US');
  const titleCase = s => s ? String(s).toLowerCase().replaceAll('_',' ').replace(/^./, c => c.toUpperCase()) : '';
  const currencyFormats = new Map();
  function money(amount) {
    if (!amount || !/^[A-Z]{3}$/.test(amount.currency) || amount.value == null || amount.value === '' || !Number.isFinite(+amount.value)) return '—';
    const c = amount.currency;
    if (!currencyFormats.has(c)) currencyFormats.set(c,new Intl.NumberFormat('en-US',{style:'currency',currency:c,currencyDisplay:c === 'USD' ? 'symbol' : 'code'}));
    return currencyFormats.get(c).format(+amount.value);
  }
  const day = 86400000;
  const ymd = n => new Date(n).toISOString().slice(0,10);
  const labelDate = (value, year = true) => Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleDateString('en-US', { month:'short', day:'numeric', ...(year ? {year:'numeric'} : {}), timeZone:'UTC' }) : '—';
  const stamp = value => Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) : '';
  function period(days, traffic = false, now = Date.now()) {
    // eBay traffic is reported by Pacific calendar day. Other reports use UTC.
    const to = traffic ? new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'}).format(new Date(now - day)) : ymd(now);
    return { from: ymd(Date.parse(to) - (days - 1) * day), to };
  }
  function safeUrl(value, image = false) {
    try {
      const u = new URL(value);
      if (u.protocol === 'https:' && !u.username && !u.password && !u.port &&
          (image ? /(^|\.)ebayimg\.com$/ : /(^|\.)ebay\.com$/).test(u.hostname)) return u.href;
    } catch {}
    return '';
  }
  const external = (name, href, cls = '') => safeUrl(href) ?
    `<a class="sh-external ${cls}" href="${esc(safeUrl(href))}" target="_blank" rel="noopener noreferrer">${esc(name)}${icon('launch')}</a>` : '';
  function ebayLinks(key) {
    const links = destinations[key].map(([label,path]) => external(label,'https://www.ebay.com'+path));
    return `<summary>eBay ${tabs[key]} ${icon('down')}</summary>
      <div class="sh-links-list"><span>Open on eBay</span>${links.join('')}</div>`;
  }
  const csvCell = value => {
    let s = String(value ?? '');
    if (typeof value === 'string' && (/^[\s\u0000-\u001f]*[=+@-]/.test(s) || /^[\t\r\n]/.test(s)) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"','""') + '"';
  };
  function csv(headers, rows) {
    return '\ufeff' + [headers,...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }
  function download(file, data) {
    const url = URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = file;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url),30000);
  }
  function amountValue(item) {
    const amount = item.amount;
    if (!amount || amount.value == null || amount.value === '' || !Number.isFinite(+amount.value)) return null;
    return item.entry === 'DEBIT' ? -Math.abs(+amount.value) : +amount.value;
  }
  const ratio = row => row.views > 0 && row.transactions != null
    ? (row.transactions * 100 / row.views).toFixed(2) + '%' : '';
  const sum = values => values.length && values.every(n => n !== null && n !== undefined && n !== '' && Number.isFinite(+n))
    ? values.reduce((total,v) => total + Number(v),0) : null;
  function listing(row) {
    const item = row.data?.listing || {}, parts = item.items || [];
    const prices = parts.map(p => p.itemTerms?.pricingTerms?.fixedPrice?.original);
    const fixed = prices.length && prices.every(p => p?.currency === prices[0]?.currency && p?.value === prices[0]?.value);
    return {
      id: row.id, name: item.sellerProduct?.title || '', sku: parts.map(p => p.sku).filter(Boolean).join(', '),
      available: item.listingTerms?.totalQuantityAvailable ?? sum(parts.map(p => p.itemTerms?.availability?.quantityAvailable)),
      sold: sum(parts.map(p => p.itemTerms?.availability?.quantitySold)),
      amount: fixed ? prices[0] : null, varies: !fixed && parts.length > 1
    };
  }
  function order(row) {
    const d = row.data || {};
    return { id: row.id, date: d.creationDate, items: sum((d.lineItems || []).map(i => i.quantity)),
      payment: titleCase(d.orderPaymentStatus), state: d.cancelStatus?.cancelState === 'CANCELED' ? 'Cancelled' : titleCase(d.orderFulfillmentStatus),
      amount: d.pricingSummary?.total };
  }
  function cells(kind, r) {
    switch (kind) {
      case 'traffic': return [r.date,r.impressions,r.views,r.transactions,ratio(r)];
      case 'orders': return [r.id,r.date,r.items,r.payment,r.state,amountValue(r)];
      case 'listings': return [r.id,r.name,r.sku,r.available,r.sold,r.varies ? 'Varies' : amountValue(r)];
      case 'transactions': return [r.date,titleCase(r.type),r.order,r.payout,titleCase(r.status),amountValue(r)];
      case 'payouts': return [r.date,r.id,r.count,titleCase(r.status),amountValue(r)];
    }
  }
  function reportCsv(kind, rows) {
    const headers = [...columns[kind]];
    if (kind !== 'traffic') headers.push('Currency');
    if (kind === 'transactions') headers.push('Transaction ID','Entry','Fee','Fee currency');
    if (headers.includes('Date')) headers[headers.indexOf('Date')] = kind === 'traffic' ? 'Date (Pacific)' : 'Date (UTC)';
    return csv(headers,rows.map(r => {
      const values = cells(kind,r);
      if (kind !== 'traffic') values.push(r.amount?.currency);
      if (kind === 'transactions') values.push(r.id,r.entry,r.fee?.value,r.fee?.currency);
      return values;
    }));
  }
  function connectedAccount(username) {
    return username ? 'eBay · ' + username : 'eBay';
  }
  const errorMessages = {
    store_unavailable:'Check the eBay connection for this store in Settings.',
    sign_in:'Sign in to Sourcefy again to see this store.',
    ebay_access:'eBay could not authorize this view. Check the connection in Settings.',
    rate_limit:'eBay is limiting requests. Try again in a few minutes.',
    incomplete_page:'The report changed while loading. Refresh for a complete copy.',
    invalid_range:'Choose a valid date range of up to 90 days.',
    invalid_response:'eBay returned an incomplete report. Please try again.'
  };
  const errorNotice = error => `<div class="sh-notice" role="alert"><span>${esc(errorMessages[error?.message] || 'Could not load this eBay data right now.')}</span><button type="button" data-retry>Try again</button></div>`;
  const loading = label => `<div class="sh-loading" role="status"><span></span>${esc(label)}</div>`;

  function createSource(client, storeId) {
    const saved = new Map();
    let closed = false, generation = 0;
    function memo(key, read) {
      const cached = saved.get(key);
      if (cached && cached.expires > Date.now()) return cached.promise;
      const entry = { expires: Date.now() + 90000, promise: read() };
      saved.set(key,entry);
      entry.promise.catch(() => { if (saved.get(key) === entry) saved.delete(key); });
      return entry.promise;
    }
    async function invoke(action, params = {}) {
      const {data, error} = await client.functions.invoke('ebay-seller-hub', {
        body: { store_id: storeId, action, ...params }
      });
      if (error || !data || data.error) {
        let code = data?.error;
        if (!code && error?.context?.json) {
          try { code = (await error.context.json()).error; } catch {}
        }
        throw new Error(code || 'unavailable');
      }
      return data;
    }
    async function page(kind, number, size, query = '') {
      const {data,error} = await client.rpc('ebay_workspace_page', {
        target:storeId, kind, page_number:number, page_size:size, query_text:query,
        status_filter:kind === 'listings' ? 'ACTIVE' : ''
      });
      if (error || !Array.isArray(data?.rows) || !Number.isInteger(data.total)) throw new Error('unavailable');
      return data;
    }
    async function allRows(kind, range, progress, current, query = '') {
      const version = generation;
      const check = () => {
        if (closed || version !== generation || !current()) throw new Error('cancelled');
      };
      const rows = [];
      let total = null, asOf, sync;
      if (kind === 'orders' || kind === 'listings') {
        for (let n = 1; ; n++) {
          check();
          const data = await page(kind,n,200,query);
          check();
          if (total !== null && data.total !== total) throw new Error('incomplete_page');
          total = data.total;
          sync = data.sync;
          const records = data.rows.map(kind === 'orders' ? order : listing);
          rows.push(...records);
          progress(rows.length,total);
          if (rows.length >= total) break;
          if (!records.length) throw new Error('incomplete_page');
          // The workspace page RPC orders creation timestamps newest first.
          if (kind === 'orders' && records.at(-1)?.date?.slice(0,10) < range.from) break;
        }
      } else {
        let offset = 0;
        do {
          check();
          const batch = await invoke(kind,{...range,offset});
          check();
          if (!Array.isArray(batch.rows) || (total !== null && batch.total !== total)) throw new Error('incomplete_page');
          total = batch.total ?? null;
          asOf ||= batch.asOf;
          rows.push(...batch.rows);
          progress(rows.length,total);
          if (batch.next != null && batch.next !== offset + batch.rows.length) throw new Error('incomplete_page');
          if (batch.next != null && !batch.rows.length) throw new Error('incomplete_page');
          offset = batch.next;
        } while (offset != null);
        if (total !== null && rows.length !== total) throw new Error('incomplete_page');
      }
      if (kind === 'orders' || kind === 'listings') {
        if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('incomplete_page');
      }
      const filtered = kind === 'orders' ? rows.filter(r => r.date?.slice(0,10) >= range.from && r.date.slice(0,10) <= range.to) : rows;
      return { rows:filtered, asOf:sync?.last_success || asOf, sync };
    }
    return {
      refresh() { generation++;saved.clear(); },
      close() { closed = true;generation++;saved.clear(); },
      store: () => memo('store',() => invoke('store')),
      overview: () => memo('overview',() => page('listings',1,10)),
      funds: () => memo('funds',() => invoke('funds')),
      async account() {
        return memo('account',async () => {
          const {data,error} = await client.rpc('ebay_store_status',{target:storeId});
          if (error || !data) throw new Error('unavailable');
          return { connected: data.connected, username: data.username };
        });
      },
      traffic: range => memo('traffic'+range.from+range.to,() => invoke('traffic',range)),
      async records(kind, range, progress, current, query, n) {
        if (kind === 'traffic') return this.traffic(range);
        if (kind !== 'listings') return allRows(kind,range,progress,current);
        const data = await page('listings',n,25,query);
        return {rows:data.rows.map(listing),total:data.total,asOf:data.sync?.last_success,sync:data.sync};
      },
      exportListings: (progress, current, query) => allRows('listings',null,progress,current,query)
    };
  }

  const metrics = { views:'Listing views', impressions:'Impressions', transactions:'Transactions' };
  const dateSelect = (id, days) => `<select data-period="${id}" aria-label="Date range">${[7,30,90].map(d =>
    `<option value="${d}"${days === d ? ' selected' : ''}>Last ${d} days</option>`).join('')}</select>`;
  function chart(data, metric) {
    const rows = [...data.rows].sort((a,b) => a.date.localeCompare(b.date));
    if (!rows.length) return '<p class="sh-empty">eBay has no traffic data for this period yet.</p>';
    const totals = Object.keys(metrics).map(key => {
      const n = sum(rows.map(row => row[key]));
      return `<button type="button" data-metric="${key}" aria-pressed="${metric === key}"><span>${metrics[key]}</span><strong>${formatted(n)}</strong></button>`;
    }).join('');
    const last = rows.at(-1);
    const points = rows.map(r => r[metric]).filter(Number.isFinite);
    const peak = points.length ? Math.max(...points) : null;
    const max = peak || 1;
    const ticks = [0,Math.floor((rows.length-1)/2),rows.length-1].filter((v,i,a) => a.indexOf(v) === i);
    const bars = rows.map((r,i) => {
      const n = r[metric], height = n == null ? 0 : (n/max * 100);
      const hint = labelDate(r.date,false) + ' · ' + formatted(n);
      return `<span class="sh-bar${i < rows.length/4 ? ' sh-start' : i > rows.length*0.75 ? ' sh-end' : ''}" data-tip="${esc(hint)}"><i style="height:${height}%"${n > 0 ? '' : ' data-zero'}></i></span>`;
    }).join('');
    return `<div class="sh-metrics">${totals}</div>
      <div class="sh-graph" role="img" aria-label="${metrics[metric]} from ${labelDate(rows[0].date)} to ${labelDate(last.date)}. Highest day ${formatted(peak)}. Daily values are in Reports.">
        <div class="sh-scale"><span>${peak ? formatted(peak) : ''}</span><span>0</span></div>
        <div class="sh-series">${bars}</div>
        <div class="sh-ticks">${ticks.map(i => '<span>'+labelDate(rows[i].date,false)+'</span>').join('')}</div>
      </div>
      <div class="sh-caption"><span>eBay US · Through ${labelDate(last.date)} PT</span><a data-tab="reports" data-traffic href="${route('reports')}">View report ${icon('right')}</a></div>`;
  }
  function categoryList(nodes) {
    return `<ul>${nodes.map(n => `<li>${n.children?.length
      ? `<details><summary>${icon('right')}${esc(n.name)} <small>${n.children.length}</small></summary>${categoryList(n.children)}</details>`
      : `<span>${icon('folder')}${esc(n.name)}</span>`}</li>`).join('')}</ul>`;
  }

  function storePage(view, source, current, state) {
    view.innerHTML = `<div class="sh-identity">${loading('Loading store…')}</div>
      <div class="sh-layout">
        <section class="sh-activity"><div class="sh-row"><h2>Listing traffic</h2>${dateSelect('store',state.days)}</div>
          <div class="sh-chart">${loading('Loading traffic…')}</div>
        </section>
        <div class="sh-aside">
          <section class="sh-inventory">${loading('Loading inventory…')}</section>
          <section class="sh-categories">${loading('Loading categories…')}</section>
        </div>
      </div>`;
    const identity = view.querySelector('.sh-identity'), cats = view.querySelector('.sh-categories');
    const inventory = view.querySelector('.sh-inventory'), plot = view.querySelector('.sh-chart');
    const account = source.account(), store = source.store(), stock = source.overview();
    Promise.allSettled([account,store,stock]).then(([member,profile,catalog]) => {
      if (!current()) return;
      const seller = member.value?.username || catalog.value?.seller;
      const info = profile.value?.store, categories = profile.value?.categories;
      const name = info?.name || catalog.value?.store || seller || 'eBay store';
      const logo = safeUrl(info?.logo,true);
      const connected = member.value?.connected;
      const details = [connectedAccount(seller)];
      if (info?.opened && labelDate(info.opened) !== '—') details.push('Last opened ' + labelDate(info.opened));
      identity.innerHTML = `<div class="sh-mark">${icon('store')}${logo ? `<img src="${esc(logo)}" referrerpolicy="no-referrer" alt="">` : ''}</div>
        <div class="sh-name"><h2>${esc(name)}</h2><p>${esc(details.join(' · '))}</p>
          ${info?.description ? `<details class="sh-about"><summary>About this store</summary><p>${esc(info.description)}</p></details>` : ''}
        </div>
        <div class="sh-store-actions">${external('View store',info?.url,'sh-button')}<a class="sh-button sh-primary" href="#workspace/listings">View listings ${icon('right')}</a></div>`;
      const img = identity.querySelector('img');
      if (img) img.onerror = () => img.remove();
      if (connected === false) {
        identity.innerHTML = '<p>Connect this store to eBay in <a href="#workspace/settings">Settings</a> to see its data.</p>';
      } else if (profile.status === 'rejected' || (!info && profile.value?.subscribed)) {
        identity.insertAdjacentHTML('beforeend',errorNotice(profile.reason));
      }
      cats.innerHTML = '<h2>Store categories</h2>' + (profile.value?.subscribed === false ?
        '<p class="sh-muted">eBay reports no active Store subscription for this account.</p>' :
        !Array.isArray(categories) ? errorNotice(profile.reason) : categories.length ?
        categoryList(categories) : '<p class="sh-muted">No custom store categories yet.</p>');
    });
    stock.then(data => {
      if (!current()) return;
      const counts = data.counts || {};
      inventory.innerHTML = `<div class="sh-row"><h2>Inventory</h2><a data-tab="reports" data-listings href="${route('reports')}">Listing report ${icon('right')}</a></div>
        <dl>${[['Active',counts.ACTIVE ?? data.total],['Scheduled',counts.SCHEDULED ?? 0],['Ended',counts.ENDED ?? 0]].map(([label,v]) =>
          `<div><dt>${label}</dt><dd>${formatted(v)}</dd></div>`).join('')}</dl>
        ${data.sync?.error ? '<p class="sh-muted">Listing sync delayed. Showing saved inventory.</p>' : ''}`;
    }).catch(e => { if (current()) inventory.innerHTML = errorNotice(e); });
    let ticket = 0, traffic;
    const display = () => { plot.innerHTML = chart(traffic,state.metric); };
    function update() {
      const id = ++ticket;
      traffic = null;
      plot.innerHTML = loading('Loading traffic…');
      source.traffic(period(state.days,true)).then(data => {
        if (!current() || id !== ticket) return;
        traffic = data;
        display();
      }).catch(error => { if (current() && id === ticket) plot.innerHTML = errorNotice(error); });
    }
    view.querySelector('select').onchange = e => { state.days = Number(e.target.value); update(); };
    plot.onclick = e => {
      const selected = e.target.closest('[data-metric]')?.dataset.metric;
      if (!traffic || !selected || selected === state.metric) return;
      state.metric = selected;
      display();
      plot.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    update();
  }

  function fundsView(box,source,current) {
    box.innerHTML = loading('Checking eBay funds…');
    source.funds().then(data => {
      if (!current()) return;
      const funds = [['Total funds',data.total],['Available',data.available],['Processing',data.processing],['On hold',data.held]];
      if (!funds.some(([,v]) => v)) {
        box.innerHTML = '<p class="sh-muted">eBay has not reported a funds balance. Your payment activity is below.</p>';
        return;
      }
      const partial = funds.some(([,v]) => !v);
      box.innerHTML = `<div class="sh-row"><h2>Funds</h2><span class="sh-muted">Updated ${esc(stamp(data.asOf))}</span></div>
        <dl>${funds.map(([name,value]) => `<div><dt>${name}</dt><dd>${esc(money(value))}</dd></div>`).join('')}</dl>
        ${partial ? '<p class="sh-muted">A dash means eBay did not report that balance.</p>' : ''}`;
    }).catch(e => { if (current()) box.innerHTML = errorNotice(e); });
  }
  function tableRow(kind, row) {
    const values = cells(kind,row);
    const tds = values.map((value,i) => {
      const label = columns[kind][i];
      let content = value == null || value === '' ? '—' : esc(formatted(value));
      let cls = '';
      if (label === 'Date') {
        content = `<time datetime="${esc(value)}" title="${esc(value)}">${labelDate(value)}</time>`;
      } else if (label === 'Status' || label === 'Payment') {
        const ok = ['paid','payout','funds transferred','funds available','succeeded','completed','successful'].includes(value?.toLowerCase());
        const issue = /failed|blocked|hold|cancelled/i.test(value);
        content = `<span class="sh-status${ok ? ' sh-ok' : issue ? ' sh-issue' : ''}">${content}</span>`;
      } else if (label === 'Order ID' && value) {
        content = `<a href="#workspace/orders/product/${encodeURIComponent(value)}">${esc(value)}</a>`;
      } else if (label === 'Listing') {
        cls = 'sh-title';
        content = external(value || row.id, 'https://www.ebay.com/itm/'+encodeURIComponent(row.id));
      } else if (label === 'SKU') {
        cls = 'sh-sku';
      } else if (['Price','Order total','Amount'].includes(label)) {
        content = row.varies ? 'Varies' : value == null ? '—' : esc(money({value,currency:row.amount?.currency}));
        cls = 'sh-money' + (value < 0 ? ' sh-debit' : '');
      }
      return `<td class="${cls}" data-label="${label}">${content}</td>`;
    });
    return '<tr>' + tds.join('') + '</tr>';
  }
  function table(kind, rows, start, total, search) {
    if (!rows.length) return `<p class="sh-empty" role="status">${search ? 'No matches. Try another search.' : 'No '+reports[kind].toLowerCase()+' to show'+(kind === 'listings' ? '.' : ' for these dates.')}</p>`;
    const end = start + rows.length;
    return `<div class="sh-table-wrap" tabindex="0" role="region" aria-label="${reports[kind]}">
      <table><thead><tr>${columns[kind].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => tableRow(kind,row)).join('')}</tbody></table></div>
      <div class="sh-pager"><span aria-live="polite">${formatted(start+1)}–${formatted(end)} of ${formatted(total)}</span>
        <div><button type="button" data-page-step="-1" aria-label="Previous page" ${start === 0 ? 'disabled' : ''}>${icon('left')}</button>
        <button type="button" data-page-step="1" aria-label="Next page" ${end >= total ? 'disabled' : ''}>${icon('right')}</button></div>
      </div>`;
  }

  function recordsPage(view,source,current,state,payments) {
    const sections = ['transactions','payouts'];
    const selector = payments ? `<div class="sh-switch" role="group" aria-label="Payment activity">
      ${sections.map(k => `<button type="button" data-kind="${k}" aria-pressed="${state.kind === k}">${reports[k]}</button>`).join('')}</div>` :
      `<label class="sh-report-select"><span>Report</span><select aria-label="Report type" data-report>${Object.entries(reports).map(([k,name]) =>
        `<option value="${k}"${state.kind === k ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
    view.innerHTML = `${payments ? '<section class="sh-funds" aria-label="eBay funds"></section>' : ''}
      <section class="sh-records"><div class="sh-filters">${selector}
        ${dateSelect('report',state.days)}
        <label class="sh-find">${icon('search')}<input type="search" placeholder="Search" aria-label="Search report" maxlength="100"></label>
        <button class="sh-button sh-primary" data-download type="button" disabled>${icon('download')}<span>Download CSV</span></button>
      </div><div class="sh-note sh-muted" role="status"></div><div class="sh-results"></div></section>`;
    if (payments) fundsView(view.querySelector('.sh-funds'),source,current);
    const find = s => view.querySelector(s);
    const dates = find('[data-period]'), search = find('input'), downloadBtn = find('[data-download]');
    const results = find('.sh-results'), note = find('.sh-note');
    let requestId = 0, n = 1, records, matched = [], range, timer, exporting = false;
    const active = ticket => current() && requestId === ticket;
    function draw() {
      const {kind} = state;
      const listingReport = kind === 'listings';
      const term = search.value.trim().toLowerCase();
      matched = !term || listingReport ? records.rows : records.rows.filter(row =>
        [...cells(kind,row),row.id].some(v => String(v ?? '').toLowerCase().includes(term)));
      const total = listingReport ? records.total : matched.length;
      const start = (n-1)*25;
      const rows = listingReport ? matched : matched.slice(start,start+25);
      downloadBtn.disabled = !total || exporting;
      downloadBtn.title = term ? 'Download all matching rows' : 'Download all rows';
      const sourceLabel = kind === 'orders' || listingReport ? 'Sourcefy · Synced from eBay' : 'eBay';
      let dateInfo = listingReport ? 'Current inventory' :
        labelDate(range.from) + ' – ' + labelDate(range.to) + (kind === 'traffic' ? ' PT' : ' UTC');
      if (kind === 'traffic' && records.rows.length) {
        dateInfo = labelDate(records.rows.at(-1).date) + ' – ' + labelDate(records.rows[0].date) + ' PT';
      }
      const fresh = records.sync?.error ? ' · Sync delayed' : records.asOf ? ' · ' + stamp(records.asOf) : '';
      note.textContent = reports[kind] + ' · ' + dateInfo + ' · ' + sourceLabel + fresh;
      results.innerHTML = table(kind,rows,start,total,term);
    }
    function progress(ticket,loaded,total) {
      if (active(ticket) && total > loaded) note.textContent = 'Loading ' + formatted(loaded) + ' of ' + formatted(total) + '…';
    }
    async function loadRows() {
      if (!current()) return;
      clearTimeout(timer);
      const ticket = ++requestId;
      const {kind} = state;
      dates.hidden = kind === 'listings';
      search.placeholder = kind === 'listings' ? 'Title or item ID' :
        kind === 'transactions' ? 'Order or transaction ID' : kind === 'payouts' ? 'Payout ID or status' : 'Search report';
      range = kind === 'listings' ? null : period(state.days,kind === 'traffic');
      const query = kind === 'listings' ? search.value.trim() : '';
      downloadBtn.disabled = true;
      records = null;
      note.textContent = '';
      results.innerHTML = loading('Loading ' + reports[kind].toLowerCase() + '…');
      try {
        const data = await source.records(kind,range,(...args) => progress(ticket,...args),() => active(ticket),query,n);
        if (!active(ticket)) return;
        records = data;
        draw();
      } catch (e) {
        if (!active(ticket)) return;
        note.textContent = '';
        results.innerHTML = errorNotice(e);
      }
    }
    function reset() {
      n = 1;
      search.value = '';
      loadRows();
    }
    dates.onchange = () => { state.days = Number(dates.value);reset(); };
    if (payments) {
      find('.sh-switch').onclick = e => {
        const key = e.target.closest('[data-kind]')?.dataset.kind;
        if (!key || key === state.kind) return;
        state.kind = key;
        view.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.kind === key)));
        reset();
      };
    } else {
      find('[data-report]').onchange = e => { state.kind = e.target.value;reset(); };
    }
    search.oninput = () => {
      n = 1;
      if (state.kind === 'listings') {
        requestId++;
        clearTimeout(timer);
        downloadBtn.disabled = true;
        results.innerHTML = loading('Finding listings…');
        timer = setTimeout(loadRows,300);
      } else if (records) draw();
    };
    results.onclick = e => {
      const step = e.target.closest('[data-page-step]');
      if (!step || step.disabled || !records) return;
      n = Math.max(1,n + Number(step.dataset.pageStep));
      if (state.kind === 'listings') loadRows(); else draw();
      find('.sh-filters').scrollIntoView({block:'start',behavior:'instant'});
    };
    downloadBtn.onclick = async () => {
      if (!records || exporting || downloadBtn.disabled) return;
      const kind = state.kind, ticket = requestId;
      const file = 'sourcefy-'+kind+'-'+(range ? range.from+'_'+range.to : ymd(Date.now()))+'.csv';
      if (kind !== 'listings') { download(file,reportCsv(kind,matched));return; }
      exporting = true;
      const controls = [...view.querySelectorAll('select,input,button')];
      controls.forEach(c => c.disabled = true);
      downloadBtn.querySelector('span').textContent = 'Preparing…';
      try {
        const data = await source.exportListings((...args) => progress(ticket,...args),() => active(ticket),search.value.trim());
        if (!active(ticket)) return;
        if (data.rows.length !== records.total) throw new Error('incomplete_page');
        download(file,reportCsv(kind,data.rows));
        draw();
      } catch (e) {
        if (active(ticket)) note.textContent = errorMessages[e.message] || 'Could not finish the export. Please try again.';
      } finally {
        if (active(ticket)) {
          exporting = false;
          controls.forEach(c => c.disabled = false);
          downloadBtn.disabled = false;
          downloadBtn.querySelector('span').textContent = 'Download CSV';
          results.querySelectorAll('[data-page-step]').forEach(b => {
            b.disabled = b.dataset.pageStep === '-1' ? n === 1 : n*25 >= records.total;
          });
        }
      }
    };
    loadRows();
    return () => { requestId++;clearTimeout(timer); };
  }

  function mount({ page, client, storeId, tab, navigateWorkspace }) {
    const source = createSource(client,storeId);
    const state = { store:{days:30,metric:'views'}, reports:{days:30,kind:'traffic'}, payments:{days:30,kind:'transactions'} };
    let active, epoch = 0, release;
    page.setAttribute('aria-label','Seller Hub');
    page.innerHTML = `<div class="sh-inner"><div class="sh-top">
      <nav aria-label="Seller Hub pages">${Object.entries(tabs).map(([k,v]) => `<a href="${route(k)}" data-tab="${k}">${v}</a>`).join('')}</nav>
      <div class="sh-actions"><button type="button" class="sh-refresh" aria-label="Refresh Seller Hub" title="Refresh">${icon('refresh')}</button><details class="sh-links"></details></div>
      </div><div class="sh-view"></div></div>`;
    const view = page.querySelector('.sh-view');
    const links = page.querySelector('.sh-links');
    const events = new AbortController();
    const outside = e => { if (links.open && !links.contains(e.target)) links.open = false; };
    document.addEventListener('pointerdown',outside,{signal:events.signal});
    document.addEventListener('focusin',outside,{signal:events.signal});
    links.addEventListener('keydown',e => {
      if (e.key === 'Escape' && links.open) {
        e.preventDefault();
        links.open = false;
        links.querySelector('summary').focus();
      }
    });
    links.addEventListener('click',e => { if (e.target.closest('a')) links.open = false; });
    function show(next,force = false) {
      const key = Object.hasOwn(tabs,next) ? next : 'store';
      if (!force && key === active) return;
      release?.();
      active = key;
      const id = ++epoch;
      const current = () => epoch === id;
      for (const a of page.querySelectorAll('nav a')) {
        if (a.dataset.tab === key) a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      }
      links.open = false;
      links.innerHTML = ebayLinks(key);
      view.setAttribute('aria-label',tabs[key]);
      view.setAttribute('role','region');
      page.scrollTop = 0;
      release = key === 'store' ? storePage(view,source,current,state.store)
        : recordsPage(view,source,current,state[key],key === 'payments');
    }
    page.onclick = e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[data-tab]');
      if (a) {
        e.preventDefault();
        if (a.hasAttribute('data-traffic')) {
          state.reports.kind = 'traffic';state.reports.days = state.store.days;
        }
        if (a.hasAttribute('data-listings')) state.reports.kind = 'listings';
        navigateWorkspace(a.getAttribute('href'));
        show(a.dataset.tab);
      } else if (e.target.closest('.sh-refresh,[data-retry]')) {
        source.refresh();show(active,true);
      }
    };
    show(tab);
    return {show,dispose() { epoch++;events.abort();release?.();source.close();page.onclick=null; }};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mount,createSource,period,reportCsv,order,listing,money,chart,tableRow,safeUrl,categoryList,ebayLinks };
  } else root.SellerHub = { mount };
})(typeof window === 'undefined' ? globalThis : window);
