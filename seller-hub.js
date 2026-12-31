(function (root) {
  'use strict';
  const planModel=typeof module!=='undefined'&&module.exports?require('./store-plans.js'):root.StorePlans;
  // Motion is a local, on-demand enhancement. Rendering and controls never wait on GSAP.
  function enableMotion(){
    if(root.gsap || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.querySelector('script[data-seller-motion]'))return;
    const script=document.createElement('script');
    script.src='assets/vendor/gsap/gsap.min.js?v=3.13.0';
    script.dataset.sellerMotion='';
    script.onerror=()=>script.remove();
    document.head.appendChild(script);
  }
  function reveal(nodes,offset=5){
    if(!root.gsap||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const targets=Array.from(nodes).filter(Boolean);
    if(!targets.length)return;
    root.gsap.fromTo(targets,{y:offset,opacity:.52},{y:0,opacity:1,duration:.21,ease:'power2.out',
      stagger:.018,overwrite:'auto',clearProps:'opacity,transform'});
  }
  // Each sandbox mount has its own routes and data adapter, independent of the signed-in hub.
  function buildHub(sample=null){
  const sandbox=!!sample;
  const tabs = { store: 'Store', reports: 'Reports', payments: 'Payments' };
  // Marketplace changes are completed on eBay. Sourcefy profiles never write to eBay.
  const destinations = {
    store: [
      ['Edit store', '/sh/str/edit'],
      ['Store categories', '/sh/str/category'],
      ['Store traffic', '/sh/str/edit/stats'],
      ['Store newsletter', '/sh/str/newsletter'],
      ['Promote your store', '/sh/str/edit/promote'],
      ['Social', '/sh/social'],
      ['Subscriber discounts', '/sub/subscriberdiscounts'],
      ['Manage subscriptions', '/sub/manage']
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
  const reports = { traffic: 'Traffic', orders: 'Orders', listings: 'Active listings', transactions: 'Transactions', payouts: 'Payouts', holds: 'On hold' };
  const columns = {
    traffic: ['Date', 'Impressions', 'Listing views', 'Transactions', 'Conversion'],
    orders: ['Order ID', 'Date', 'Items', 'Payment', 'Fulfillment', 'Order total'],
    listings: ['Item ID', 'Listing', 'SKU', 'Available', 'Sold', 'Price'],
    transactions: ['Date', 'Type', 'Order ID', 'Payout ID', 'Status', 'Amount'],
    payouts: ['Date', 'Payout ID', 'Transactions', 'Status', 'Amount']
  };
  columns.holds = ['Date','Order ID','Payout ID','Status','eBay note','Amount'];
  const paths = {
    photo:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 17l5-5 4 4 5-6 4 5M11 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    pen:'m14 5 5 5m-15 5L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1Z',
    listings:'M9 5h12M9 12h12M9 19h12M3 4h2v2H3zM3 11h2v2H3zM3 18h2v2H3z',
    upload:'M12 16V3M7 8l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
    move:'M4 12h16m-8-8v16M7 9l-3 3 3 3m10-6 3 3-3 3M9 7l3-3 3 3m-6 10 3 3 3-3',
    store:'M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 13v7h14v-7M10 20v-5h4v5',
    launch:'M14 4h6v6m0-6L10 14M10 5H5v14h14v-5',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    refresh:'M20 4v6h-6m-10 10v-6h6M20 10a8 8 0 0 0-14-3M4 14a8 8 0 0 0 14 3',
    right:'m9 6 6 6-6 6', left:'m15 6-6 6 6 6', down:'m6 9 6 6 6-6',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
    folder:'M3 5h7l2 3h9v11H3z',
    close:'M6 6l12 12M18 6 6 18',
    card:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20M6 15h4',
    calendar:'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8 3v4m8-4v4M3 10h18',
    reset:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
    check:'m5 12 4 4L19 6',
    stop:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6 6l12 12',
    compare:'M3 7h18M3 17h18M8 4 5 7l3 3m8 4 3 3-3 3',
    calculator:'M5 3h14v18H5zM9 7h6m-6 5h.1m5.9 0h.1M9 16h.1m5.9 0h.1'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
  const baseRoute = sandbox?'#workspace/sandbox/seller-hub':'#workspace/seller-hub';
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
  function period(days, traffic = false, now = sandbox?Date.parse(sample.simulation.read().day+'T12:00:00Z'):Date.now()) {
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
  const external = (name, href, cls = '') => !sandbox&&safeUrl(href) ?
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
      case 'holds': return [r.date,r.order,r.payout,titleCase(r.status),r.note,amountValue(r)];
      case 'transactions': return [r.date,titleCase(r.type),r.order,r.payout,titleCase(r.status),amountValue(r)];
      case 'payouts': return [r.date,r.id,r.count,titleCase(r.status),amountValue(r)];
    }
  }
  function reportCsv(kind, rows) {
    const headers = [...columns[kind]];
    if (kind !== 'traffic') headers.push('Currency');
    if (kind === 'transactions' || kind === 'holds') headers.push('Transaction ID','Entry','Fee','Fee currency');
    if (kind === 'payouts') headers.push('eBay note','Last attempt (UTC)');
    if (headers.includes('Date')) headers[headers.indexOf('Date')] = kind === 'traffic' ? 'Date (Pacific)' : 'Date (UTC)';
    return csv(headers,rows.map(r => {
      const values = cells(kind,r);
      if (kind !== 'traffic') values.push(r.amount?.currency);
      if (kind === 'transactions' || kind === 'holds') values.push(r.id,r.entry,r.fee?.value,r.fee?.currency);
      if (kind === 'payouts') values.push(r.note,r.lastAttempt);
      return values;
    }));
  }
  const errorMessages = {
    store_unavailable:'Check the eBay connection for this store in Settings.',
    sign_in:'Sign in to Sourcefy again to see this store.',
    ebay_access:'eBay could not authorize this view. Check the connection in Settings.',
    rate_limit:'eBay is limiting requests. Try again in a few minutes.',
    incomplete_page:'The report changed while loading. Refresh for a complete copy.',
    invalid_range:'Choose a valid date range of up to 90 days.',
    invalid_response:'eBay returned an incomplete report. Please try again.',
    profile_unavailable:'Could not load the saved store profile.'
  };
  const errorNotice = error => `<div class="sh-notice" role="alert"><span>${esc(errorMessages[error?.message] || 'Could not load this eBay data right now.')}</span><button type="button" data-retry>Try again</button></div>`;
  const loading = label => `<div class="sh-loading" role="status"><span></span>${esc(label)}</div>`;

  function createSource(client,storeId,saved=new Map()) {
    let closed=false,generation=0;
    function memo(key,read,ttl=90000){
      const cached=saved.get(key);
      if(cached && cached.expires>Date.now())return cached.promise;
      const entry={expires:Infinity,promise:Promise.resolve().then(read)};
      saved.delete(key);
      saved.set(key,entry);
      while(saved.size>40)saved.delete(saved.keys().next().value);
      entry.promise.then(()=>{entry.expires=Date.now()+ttl;},()=>{if(saved.get(key)===entry)saved.delete(key);});
      return entry.promise;
    }
    async function invoke(action,params={}){
      const {data,error}=await client.functions.invoke('ebay-seller-hub',{body:{store_id:storeId,action,...params}});
      if(error||!data||data.error){
        let code=data?.error;
        if(!code&&error?.context?.json){try{code=(await error.context.json()).error;}catch{}}
        throw new Error(code||'unavailable');
      }
      return data;
    }
    async function rpc(name,args={}){
      const {data,error}=await client.rpc(name,{target:storeId,...args});
      if(error||!data)throw new Error(error?.code==='40001'?(name==='seller_hub_branding'?'stale_profile':'stale_goal'):error?.code==='42501'?'store_unavailable':error?.code==='22023'?'invalid_profile':'unavailable');
      return data;
    }
    const keyFor=(kind,range,part='')=>[kind,range?.from,range?.to,part].join('|');
    function forget(...kinds){
      for(const key of saved.keys())if(kinds.includes(key.split('|')[0]))saved.delete(key);
    }
    const page=(kind,range,n,size,query='')=>memo(keyFor(kind,range,[n,size,query].join(':')),async()=>{
      const data=await rpc('seller_hub_report_page',{kind,first_day:range?.from||null,last_day:range?.to||null,
        page_number:n,page_size:size,query_text:query});
      if(!Array.isArray(data.rows)||!Number.isInteger(data.total))throw new Error('unavailable');
      return {...data,rows:data.rows.map(kind==='orders'?order:listing),asOf:data.sync?.last_success};
    },60000);
    const batch=(kind,range,offset)=>memo(keyFor(kind,range,offset),()=>invoke(kind,{...range,offset}));
    async function allRows(kind,range,progress,current,query=''){
      const version=generation, rows=[];
      const check=()=>{if(closed||version!==generation||!current())throw new Error('cancelled');};
      const local=kind==='orders'||kind==='listings';
      let total=null,asOf,sync;
      for(let n=1; ;n++){
        check();
        const data=local?await page(kind,range,n,200,query):await batch(kind,range,rows.length);
        check();
        if(!Array.isArray(data.rows)||(total!==null&&data.total!==total))throw new Error('incomplete_page');
        total=data.total??null;
        asOf ||= data.asOf;
        sync ||= data.sync;
        rows.push(...data.rows);
        progress(rows.length,total);
        if(local?rows.length>=total:data.next==null)break;
        if(!data.rows.length||(!local&&data.next!==rows.length))throw new Error('incomplete_page');
      }
      if(total!==null&&rows.length!==total)throw new Error('incomplete_page');
      if(local&&new Set(rows.map(r=>r.id)).size!==rows.length)throw new Error('incomplete_page');
      return {rows,asOf,sync};
    }
    function subscription(){
      return memo('subscription',()=>invoke('subscription'),60000);
    }
    async function store(){
      // A cold overview combines the three reads in a single round trip. Other pages
      // can check the subscription alone, without repeating the Store and category calls.
      const valid=key=>saved.get(key)?.expires>Date.now();
      if(!valid('store')&&!valid('subscription')){
        const full=memo('store',()=>invoke('store'),60000);
        memo('subscription',async()=>{
          const data=await full;
          if(!data.plan&&data.subscribed!==false)throw new Error('invalid_response');
          return {plan:data.plan,subscribed:data.subscribed,asOf:data.asOf};
        },60000).catch(()=>{});
        return full;
      }
      const [profile,account]=await Promise.allSettled([
        memo('store',()=>invoke('profile'),60000),subscription()
      ]);
      if(profile.status==='rejected')throw profile.reason;
      return {...profile.value,plan:null,...account.value};
    }
    return {
      invalidate:forget,
      refresh(...kinds){generation++;if(kinds.length)forget(...kinds);else saved.clear();},
      close(){closed=true;generation++;},
      store,subscription,
      billing:()=>memo('billing',()=>rpc('seller_hub_billing'),90000),
      billingCheck:date=>memo('billing|'+date,()=>invoke('billing',{date}),300000),
      overview:()=>memo('overview',()=>rpc('seller_hub_store'),30000),
      branding(seller,revision){
        if(!seller||!revision)return Promise.resolve({});
        return memo('branding|'+seller+'|'+revision,()=>rpc('seller_hub_branding',{seller}),600000);
      },
      async saveBranding(seller,field,value,revision){
        const result=await rpc('seller_hub_branding',{seller,field_name:field,field_value:value,expected_revision:revision||null});
        if(!result.revision)throw new Error('unavailable');
        forget('overview','branding');
        return result.revision;
      },
      profile:()=>memo('store',()=>invoke('profile'),60000),
      async saveGoal(seller,goal,revision){
        const data=await rpc('seller_hub_set_target',{seller,goal_value:goal,expected_revision:revision||null});
        forget('overview');
        return data;
      },
      funds:()=>memo('funds',()=>invoke('funds')),
      traffic:range=>memo(keyFor('traffic',range),async()=>{
        const data=await rpc('seller_hub_traffic',{first_day:range.from,last_day:range.to});
        if(!Array.isArray(data.rows))throw new Error('invalid_response');
        // A cold workspace may not yet have daily records. Never refetch already collected days.
        if(!data.rows.length)return invoke('traffic',range);
        return data;
      },300000),
      async records(kind,range,progress,current,query='',n){
        if(kind==='traffic')return this.traffic(range);
        if(kind==='listings'||kind==='orders')return page(kind,range,n||1,25,query);
        if(n && !query && (kind==='transactions'||kind==='holds')){
          const start=(n-1)*25,offset=Math.floor(start/100)*100;
          const data=await batch(kind,range,offset);
          if(!Array.isArray(data.rows))throw new Error('invalid_response');
          if(data.total!==null&&data.total!==undefined||data.next==null){
            return {rows:data.rows.slice(start-offset,start-offset+25),total:data.total??offset+data.rows.length,asOf:data.asOf};
          }
        }
        return allRows(kind,range,progress,current);
      },
      exportAll:allRows,
      exportListings:(progress,current,query)=>allRows('listings',null,progress,current,query)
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
      <div class="sh-caption"><span>${sandbox?'Sandbox':'eBay US'} · Through ${labelDate(last.date)} PT</span><a data-tab="reports" data-traffic href="${route('reports')}">View report ${icon('right')}</a></div>`;
  }
  function categoryList(nodes) {
    return `<ul>${nodes.map(n => `<li>${n.children?.length
      ? `<details><summary>${icon('right')}${esc(n.name)} <small>${n.children.length}</small></summary>${categoryList(n.children)}</details>`
      : `<span>${icon('folder')}${esc(n.name)}</span>`}</li>`).join('')}</ul>`;
  }

  const {plans}=planModel;
  const planManage='https://www.ebay.com/sub/manage';
  const planList='https://www.ebay.com/sub/subscriptions';
  const usd=value=>money({value,currency:'USD'});
  function planInfo(data){
    const raw=data?.plan;
    const name=String(raw?.level||'').toUpperCase().replace(/EBAY|STORE|[^A-Z]/g,'');
    const plan=plans.find(p=>p.id===name||p.name.toUpperCase()===name||(name==='FEATURED'&&p.id==='PREMIUM'));
    const yearly=(raw?.unit==='YEAR'&&raw.duration===1)||(raw?.unit==='MONTH'&&raw.duration===12);
    const monthly=raw?.unit==='MONTH'&&raw.duration===1;
    const price=yearly?plan?.annual:monthly?plan?.monthly:null;
    const label=plan?plan.name+' Store':data?.subscribed===false?'No active Store subscription':raw?.level||'Store subscription';
    const term=yearly?'Yearly plan':monthly?'Monthly plan':'';
    return {plan,yearly,monthly,price,label,term};
  }
  function planReviewUrl(plan,active){
    return active && plans.includes(plan) ? 'https://www.ebay.com/sub/review/change?plan='+plan.id : planList;
  }
  function planStrip(data){
    const {plan,price,label,term}=planInfo(data);
    const upcoming=sample?.simulation.read().pending;
    const change=upcoming?(upcoming.target?planModel.byId(upcoming.target.id).name+' · '+planModel.termName(upcoming.target.term):'Cancellation')+' on '+labelDate(upcoming.date):'';
    return `<div class="sh-plan-strip"><div><strong>${esc(label)}</strong>
      <span>${[term,price!=null?usd(price)+'/mo'+(sandbox?'':' US base rate'):'',plan?formatted(plan.limit)+' fixed-price insertions/mo':''].filter(Boolean).join(' · ')}</span>
      ${change?'<p>'+esc(change)+'</p>':''}</div>
      <a class="sh-button sh-primary" data-tab="subscriptions" href="${route('subscriptions')}">Manage subscriptions ${icon('right')}</a></div>`;
  }
  function subscriptionsPage(view,source,current,redraw){
    return root.SellerSubscriptions.mount({view,source,current,redraw,planInfo,planManage,planList,planReviewUrl,
      esc,external,formatted,usd,money,icon,route,labelDate,stamp,loading,errorNotice,reveal});
  }

  function inventoryPanel(inventory,source,current,data,message=''){
    const counts=data.counts||{}, active=counts.ACTIVE??0, goal=data.goal;
    inventory.innerHTML=`<div class="sh-row"><h2>Inventory</h2><a data-tab="reports" data-listings href="${route('reports')}">Listing report ${icon('right')}</a></div>
      <dl>${[['Active',active],['Scheduled',counts.SCHEDULED??0],['Ended',counts.ENDED??0]].map(([label,v])=>
        `<div><dt>${label}</dt><dd>${formatted(v)}</dd></div>`).join('')}</dl>
      <div class="sh-goal">
        <div class="sh-row"><strong>Active listing target</strong>
        <button type="button" data-edit ${data.seller?'':'disabled'}>${goal?'Edit target':'Set target'}</button></div>
        ${goal?`<progress value="${Math.min(active,goal)}" max="${goal}" aria-label="Active listings against target"></progress>
          <p>${formatted(active)} of ${formatted(goal)} · ${active>=goal?'Target reached':formatted(goal-active)+' to go'}</p>`:'<p>No target set for this store.</p>'}
        <div data-editor></div><div role="status">${esc(message)}</div>
      </div>
      ${data.sync?.error?'<p class="sh-muted">Listing sync delayed. Showing saved inventory.</p>':''}`;
    const edit=inventory.querySelector('[data-edit]'), box=inventory.querySelector('[data-editor]');
    edit.onclick=()=>{
      edit.hidden=true;
      inventory.querySelector('[role=status]').textContent='';
      box.innerHTML=`<form class="sh-target-form"><label>Target for this store
        <input name="goal" type="number" required min="1" max="10000000" step="1" inputmode="numeric" value="${goal??''}" placeholder="e.g. 10000"></label>
        <p>${sandbox?'Saved in this sandbox tab only.':'For tracking in Sourcefy only. This won’t change your eBay plan or selling limits.'}</p>
        <div><button type="submit" class="sh-button sh-primary">Save target</button>
        <button type="button" data-cancel>Cancel</button>${goal?'<button type="button" data-clear>Clear</button>':''}</div>
        <div role="alert"></div></form>`;
      const input=box.querySelector('input');
      input.focus();
      const close=()=>{
        box.replaceChildren();edit.hidden=false;edit.focus();
        if(inventory.dataset.pending)inventory.dispatchEvent(new Event('update-inventory'));
      };
      box.querySelector('[data-cancel]').onclick=close;
      box.querySelector('form').onsubmit=e=>{e.preventDefault();save(input.valueAsNumber);};
      if(goal)box.querySelector('[data-clear]').onclick=()=>save(null);
      async function save(value){
        if(input.disabled)return;
        const controls=box.querySelectorAll('input,button');
        controls.forEach(c=>c.disabled=true);
        try{
          const saved=await source.saveGoal(data.seller,value,data.revision);
          if(!current())return;
          inventoryPanel(inventory,source,current,{...data,...saved},value===null?'Target cleared.':'Target saved.');
          if(inventory.dataset.pending)inventory.dispatchEvent(new Event('update-inventory'));
        }catch(error){
          if(!current())return;
          const stale=error.message==='stale_goal';
          if(stale)inventory.dataset.pending='1';
          controls.forEach(c=>c.disabled=stale&&!c.hasAttribute('data-cancel'));
          box.querySelector('[role=alert]').textContent=stale?'This target changed in another session. Cancel to see the latest value.':'Could not save this target. Try again.';
        }
      }
    };
  }

  function storefront(value){
    const url=safeUrl(value);
    if(!url)return '';
    const {hostname,pathname}=new URL(url);
    if(!(['www.ebay.com','ebay.com'].includes(hostname)&&/^\/str\/[^/]+\/?$/i.test(pathname))&&
      !(hostname==='stores.ebay.com'&&/^\/[^/]+\/?$/.test(pathname)))return '';
    return 'https://'+hostname+pathname;
  }
  const savedPhoto=value=>typeof value==='string'&&/^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+=*$/.test(value)?value:'';
  // The API supplies the name and logo. eBay exposes the billboard only as a CDN
  // image, so keep its seller-specific link separate from the workspace images.
  function storeIdentity(info,custom={},preview=false){
    const draft=preview?custom:{};
    return {
      name:draft.name||info?.name||'eBay store',
      logo:savedPhoto(draft.logo)||safeUrl(info?.logo,true),
      banner:savedPhoto(draft.banner)||safeUrl(info?.banner,true)||safeUrl(custom.ebay_banner,true)
    };
  }
  function storeCard(info,account,custom={},canEdit=true,preview=!!custom.revision){
    const hasSaved=!!(custom.name||savedPhoto(custom.logo)||savedPhoto(custom.banner));
    const {name,logo,banner}=storeIdentity(info,custom,preview&&hasSaved);
    const href=storefront(info?.url);
    const initials=name.trim().split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
    const disabled=canEdit?'':'disabled';
    return `<section class="sh-profile" aria-label="Store profile">
      ${banner?`<div class="sh-cover"><img src="${esc(banner)}" alt="${esc(name)} banner" referrerpolicy="no-referrer" draggable="false" decoding="async"></div>`:''}
      <div class="sh-profile-row">
        <button type="button" class="sh-banner-edit" data-brand="banner" ${disabled}>${icon('photo')}Change banner</button>
        <button type="button" class="sh-avatar" data-brand="logo" ${disabled}>
          <span class="sh-avatar-circle" aria-hidden="true">${esc(initials)}${logo?`<img src="${esc(logo)}" alt="" referrerpolicy="no-referrer" draggable="false">`:''}</span>
          <span class="sh-avatar-label">${icon('camera')}Change logo</span>
        </button>
        <div class="sh-profile-details">
          <div class="sh-store-title"><h2>${esc(name)}</h2>
            <button type="button" class="sh-name-edit" aria-label="Edit store name" data-brand="name" ${disabled}>${icon('pen')}</button>
          </div>
          ${hasSaved?`<button type="button" data-preview aria-pressed="${preview}">${icon('compare')}${preview?'Show eBay':'Show saved'}</button>`:''}
        </div>
        <div class="sh-store-actions">
          <a class="sh-button" data-go-listings href="#workspace/listings">${icon('listings')}View listings</a>
          ${href?external('View store',href,'sh-button sh-primary'):'<button type="button" class="sh-button sh-primary" disabled title="Store link unavailable">View store</button>'}
        </div>
      </div>
    </section>`;
  }

  function storePage(view, source, current, state) {
    view.innerHTML = `<div class="sh-identity">${loading('Loading store…')}</div>
      <div class="sh-sub-slot"></div>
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
    let info,account,custom={},profileTicket=0,editor,editorOpening=false,connectionError,preview=true,feedbackTimer;
    const stock = source.overview(), store = source.store();
    const live=()=>current()&&identity.isConnected;
    function paintProfile(error){
      if(!live())return;
      if(account?.connected===false){
        identity.innerHTML='<p>Connect this store to eBay in <a href="#workspace/settings">Settings</a> to see its data.</p>';
        return;
      }
      const enabled=!!account?.seller&&!error;
      identity.innerHTML=storeCard(info,account,custom,enabled,preview);
      const img=identity.querySelector('.sh-avatar img');
      if(img)img.onerror=()=>img.remove();
      const cover=identity.querySelector('.sh-cover img');
      if(cover)cover.onerror=()=>cover.parentElement?.remove();
      if(error||connectionError)identity.insertAdjacentHTML('beforeend',errorNotice(error||connectionError));
    }
    async function loadBrand(revision){
      const ticket=++profileTicket;
      try{
        const result=await source.branding(account?.seller,revision);
        if(!live()||ticket!==profileTicket)return;
        custom=result;
        paintProfile();
        return true;
      }catch{
        if(live()&&ticket===profileTicket)paintProfile(new Error('profile_unavailable'));
      }
    }
    if(!sandbox){
      const edit=async(field,file)=>{
        if(!live()||editorOpening||editor?.open||!account?.seller)return;
        editorOpening=true;
        try{
          const {openProfileEditor}=await import('./seller-store-editor.mjs?v=3');
          if(!live())return;
          const before=custom, seller=account.seller;
          editor=openProfileEditor({identity,field,file,icon,custom:before,...storeIdentity(info,before),
            submit:async (value,key=field)=>{
              let revision;
              try{revision=await source.saveBranding(seller,key,value,before.revision);}
              catch(e){
                if(e.message==='stale_profile'&&live()){
                  source.invalidate('branding','overview');
                  loadBrand('latest');
                }
                throw e;
              }
              if(!live())return;
              profileTicket++;
              custom={...before,[key]:value,revision};
              if(key==='ebay_banner')custom.banner=null;
              preview=true;
              paintProfile();
              const status=document.createElement('span');
              status.className='sh-save-status';status.setAttribute('role','status');
              identity.querySelector('.sh-profile-details')?.append(status);
              status.textContent='Saved to Sourcefy';
              clearTimeout(feedbackTimer);
              feedbackTimer=setTimeout(()=>status.remove(),3200);
            }
          });
        }catch{
          if(live()&&!identity.querySelector('.sh-notice'))identity.insertAdjacentHTML('beforeend',errorNotice(new Error('profile_unavailable')));
        }finally{editorOpening=false;}
      };
      identity.onclick=e=>{
        if(e.target.closest('[data-preview]')){
          preview=!preview;
          paintProfile();
          identity.querySelector('[data-preview]')?.focus({preventScroll:true});
          return;
        }
        const btn=e.target.closest('[data-brand]');
        if(btn&&!btn.disabled)edit(btn.dataset.brand);
      };
      identity.ondragover=e=>{
        if(e.dataTransfer?.types.includes('Files'))e.preventDefault();
      };
      identity.ondrop=e=>{
        e.preventDefault();
        const btn=e.target.closest('[data-brand]');
        const file=e.dataTransfer?.files?.[0];
        if(file&&e.target.closest('.sh-cover')&&!identity.querySelector('[data-brand="banner"]')?.disabled)edit('banner',file);
        if(btn&&!btn.disabled&&btn.dataset.brand!=='name'&&file)edit(btn.dataset.brand,file);
      };
      identity.addEventListener('brand-change',e=>{
        if(!account?.seller||custom.revision===e.detail)return;
        source.invalidate('branding');
        preview=true;
        loadBrand(e.detail||'latest');
      });
      identity.addEventListener('ebay-profile',()=>{
        preview=false;
        editor?.closeIfUnchanged();
        source.profile().then(result=>{
          if(!live())return;
          connectionError=!result.store&&result.subscribed?new Error('ebay_access'):null;
          if(!connectionError)info=result.store;
          paintProfile();
        }).catch(error=>{if(live()){connectionError=error;paintProfile();}});
      });
    }
    Promise.allSettled([store,stock]).then(([profile,catalog]) => {
      if (!current()) return;
      view.querySelector('.sh-sub-slot').innerHTML=planStrip(profile.value);
      const categories=profile.value?.categories;
      info=profile.value?.store;
      account=catalog.value;
      if(sandbox){
        identity.innerHTML=`<div class="sh-mark">${icon('store')}</div><div class="sh-name"><h2>${esc(info?.name||'Sandbox Store')}</h2>
          <p>Sandbox · Sample seller</p></div><div class="sh-store-actions"><a class="sh-button" href="#workspace/sandbox/listings">View listings ${icon('right')}</a></div>`;
      }else{
        connectionError=profile.reason||catalog.reason||(!info&&profile.value?.subscribed?new Error('ebay_access'):null);
        custom={ebay_banner:account?.ebay_banner,revision:account?.brand_revision};
        if(account?.brand_revision&&account.has_draft!==false)loadBrand(account.brand_revision);
        else paintProfile();
      }
      cats.innerHTML = '<h2>Store categories</h2>' + (profile.value?.subscribed === false ?
        `<p class="sh-muted">${sandbox?'No active Store subscription in this simulation.':'eBay reports no active Store subscription for this account.'}</p>` :
        !Array.isArray(categories) ? errorNotice(profile.reason) : categories.length ?
        categoryList(categories) : '<p class="sh-muted">No custom store categories yet.</p>');
    });
    let stockTicket=0;
    function updateInventory(){
      if(!current())return;
      if(inventory.querySelector('form')){inventory.dataset.pending='1';return;}
      delete inventory.dataset.pending;
      const id=++stockTicket;
      source.overview().then(data=>{
        if(!current()||id!==stockTicket)return;
        if(inventory.querySelector('form')){inventory.dataset.pending='1';return;}
        inventoryPanel(inventory,source,current,data,inventory.querySelector('.sh-goal [role=status]')?.textContent);
      }).catch(e=>{if(current()&&id===stockTicket&&!inventory.querySelector('form'))inventory.innerHTML=errorNotice(e);});
    }
    inventory.addEventListener('update-inventory',updateInventory);
    updateInventory();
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
    return ()=>{profileTicket++;clearTimeout(feedbackTimer);editor?.close();};
  }

  function payoutGroup(status){
    if(['RETRYABLE_FAILED','TERMINAL_FAILED','REVERSED','FAILED','BLOCKED','ON_HOLD'].includes(status))return 'attention';
    if(['INITIATED','IN_PROGRESS','PENDING'].includes(status))return 'processing';
    if(status==='SUCCEEDED')return 'sent';
    return 'other';
  }

  function payoutLabel(status){
    return ({TERMINAL_FAILED:'Failed',RETRYABLE_FAILED:'Retry pending',REVERSED:'Reversed',INITIATED:'In progress',SUCCEEDED:'Sent'})[status]||titleCase(status);
  }

  function reportsMenu(view,state,open){
    const summaries={traffic:'Impressions, views and conversion',orders:'Payments and fulfillment',listings:'Stock, sales and prices',payouts:'Transfers and their status',transactions:'Sales, refunds and fees'};
    view.innerHTML=`<section class="sh-report-menu"><div class="sh-row"><h2>Reports</h2><div class="sh-report-links">${destinations.reports.map(([name,path])=>external(name,'https://www.ebay.com'+path)).join('')}</div></div>
      <div>${Object.entries(summaries).map(([kind,desc])=>`<button type="button" data-view-report="${kind}"><strong>${reports[kind]}</strong><span class="sh-muted">${desc}</span>${icon('right')}</button>`).join('')}</div></section>`;
    view.querySelectorAll('[data-view-report]').forEach(btn=>btn.onclick=()=>{
      state.kind=btn.dataset.viewReport;
      state.open=true;
      open();
    });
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
      box.innerHTML = `<div class="sh-row"><h2>Funds</h2><span class="sh-muted">${sandbox?'Simulated balances':'Updated '+esc(stamp(data.asOf))}</span></div>
        <dl>${funds.map(([name,value]) => `<div><dt>${name==='On hold'?'<button type="button" aria-label="See held transactions" data-held>On hold '+icon('right')+'</button>':name}</dt><dd>${esc(money(value))}</dd></div>`).join('')}</dl>
        ${partial ? '<p class="sh-muted">A dash means eBay did not report that balance.</p>' : ''}`;
      box.querySelector('[data-held]').onclick=()=>box.parentNode.querySelector('[data-kind="holds"]')?.click();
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
        if(kind==='payouts')content=esc(payoutLabel(row.status)||'—');
        const ok = ['paid','payout','funds transferred','funds available','succeeded','completed','successful'].includes(value?.toLowerCase());
        const issue = /failed|blocked|hold|cancelled|reversed/i.test(value);
        if(kind==='payouts'&&issue&&row.lastAttempt)content+=' · '+labelDate(row.lastAttempt,false);
        content = `<span class="sh-status${ok ? ' sh-ok' : issue ? ' sh-issue' : ''}">${content}</span>`;
        if(kind==='payouts'&&issue&&row.note)content+='<small class="sh-payment-note">'+esc(row.note)+'</small>';
      } else if (label === 'eBay note') {
        cls='sh-payment-note';
      } else if (label === 'Order ID' && value) {
        content = sandbox?esc(value):`<a href="#workspace/orders/product/${encodeURIComponent(value)}">${esc(value)}</a>`;
      } else if (label === 'Listing') {
        cls = 'sh-title';
        content = sandbox?esc(value||row.id):external(value || row.id, 'https://www.ebay.com/itm/'+encodeURIComponent(row.id));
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
    if(!rows.length&&kind==='holds'&&!search)return '<p class="sh-empty" role="status">No sales are currently on hold.</p>';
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

  function paymentKind(tab){
    return tab==='holds'||tab==='transactions'?tab:tab==='payments'?'payouts':null;
  }
  function recordsPage(view,source,current,state,payments,navigate) {
    const sections = ['payouts','holds','transactions'];
    const selector = payments ? `<div class="sh-switch" role="group" aria-label="Payment activity">
      ${sections.map(k => `<button type="button" data-kind="${k}" aria-pressed="${state.kind === k}">${reports[k]}</button>`).join('')}</div>` :
      `<label class="sh-report-select"><span>Report</span><select aria-label="Report type" data-report>${Object.entries(reports).filter(([k])=>k!=='holds').map(([k,name]) =>
        `<option value="${k}"${state.kind === k ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
    view.innerHTML = `${payments ? '<section class="sh-funds" aria-label="eBay funds"></section>' : `<a class="sh-back" data-tab="reports" href="${route('reports')}">${icon('left')} All reports</a>`}
      <section class="sh-records"><div class="sh-filters">${selector}
        ${dateSelect('report',state.days)}
        <label class="sh-find">${icon('search')}<input type="search" placeholder="Search" aria-label="Search report" maxlength="100"></label>
        <button class="sh-button sh-primary" data-download type="button" disabled>${icon('download')}<span>Download CSV</span></button>
      </div><div class="sh-payout-filters" role="group" aria-label="Payout status" hidden></div><div class="sh-note sh-muted" role="status"></div><div class="sh-results"></div></section>`;
    if (payments) fundsView(view.querySelector('.sh-funds'),source,current);
    const find = s => view.querySelector(s);
    const dates = find('[data-period]'), search = find('input'), downloadBtn = find('[data-download]');
    const results = find('.sh-results'), note = find('.sh-note');
    let requestId = 0, n = 1, records, matched = [], range, timer, exporting = false;
    const active = ticket => current() && requestId === ticket;
    let filter='all';
    const filters=find('.sh-payout-filters');
    filters.onclick=e=>{
      const b=e.target.closest('[data-filter]');
      if(!b||!records||exporting)return;
      filter=b.dataset.filter;n=1;draw();
      filters.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    function draw(){
      const {kind}=state;
      const paged=Number.isInteger(records.total),term=search.value.trim().toLowerCase();
      matched=!term||paged?records.rows:records.rows.filter(row=>
        [...cells(kind,row),row.id,kind==='payouts'?payoutLabel(row.status):''].some(v=>String(v??'').toLowerCase().includes(term)));
      if(kind==='payouts'){
        const labels={all:'All',attention:'Needs attention',processing:'In progress',sent:'Sent'};
        const counts={all:matched.length,attention:0,processing:0,sent:0,other:0};
        for(const row of matched)counts[payoutGroup(row.status)]++;
        if(counts.other)labels.other='Other';
        if(!labels[filter])filter='all';
        filters.hidden=false;
        filters.innerHTML=Object.entries(labels).map(([key,label])=>
          `<button type="button" data-filter="${key}" aria-pressed="${key===filter}">${label} <b>${formatted(counts[key])}</b></button>`).join('');
        if(filter!=='all')matched=matched.filter(row=>payoutGroup(row.status)===filter);
      }
      const total=paged?records.total:matched.length;
      const start=(n-1)*25,rows=paged?matched:matched.slice(start,start+25);
      downloadBtn.disabled=!total||exporting;
      downloadBtn.title=term||filter!=='all'?'Download matching rows':'Download all rows';
      const sourceLabel=sandbox?'Sandbox · Sample data':kind==='orders'||kind==='listings'||records.synced?'Sourcefy · Synced from eBay':'eBay';
      let dateInfo=kind==='listings'?'Current inventory':kind==='holds'?'Held transactions':
        labelDate(range.from)+' – '+labelDate(range.to)+(kind==='traffic'?' PT':' UTC');
      if(kind==='traffic'&&records.rows.length)dateInfo=labelDate(records.rows.at(-1).date)+' – '+labelDate(records.rows[0].date)+' PT';
      const fresh=records.sync?.error?' · Sync delayed':records.asOf?' · '+stamp(records.asOf):'';
      note.textContent=reports[kind]+' · '+dateInfo+' · '+sourceLabel+fresh;
      results.innerHTML=table(kind,rows,start,total,term||filter!=='all');
    }
    function progress(ticket,loaded,total) {
      if (active(ticket) && total > loaded) note.textContent = 'Loading ' + formatted(loaded) + ' of ' + formatted(total) + '…';
    }
    async function loadRows() {
      if (!current()) return;
      clearTimeout(timer);
      const ticket = ++requestId;
      const {kind} = state;
      filters.hidden=true;
      dates.hidden=kind==='listings'||kind==='holds';
      search.placeholder=kind==='listings'?'Title, SKU or item ID':kind==='orders'?'Order ID':
        kind==='transactions'||kind==='holds'?'Search IDs · Enter':kind==='payouts'?'Payout ID or status':'Search report';
      range=dates.hidden?null:period(state.days,kind==='traffic');
      const query=['listings','orders','transactions','holds'].includes(kind)?search.value.trim():'';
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
      filter='all';search.value = '';
      loadRows();
    }
    dates.onchange = () => { state.days = Number(dates.value);reset(); };
    if (payments) {
      find('.sh-switch').onclick = e => {
        const key = e.target.closest('[data-kind]')?.dataset.kind;
        if (!key || key === state.kind) return;
        state.kind = key;
        navigate(route(key==='payouts'?'payments':key));
        view.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.kind === key)));
        reset();
      };
    } else {
      find('[data-report]').onchange = e => { state.kind = e.target.value;reset(); };
    }
    search.oninput = () => {
      n=1;
      if(['listings','orders','transactions','holds'].includes(state.kind)){
        requestId++;
        clearTimeout(timer);
        records=null;
        downloadBtn.disabled=true;
        if(['transactions','holds'].includes(state.kind)){
          if(!search.value.trim())return loadRows();
          results.innerHTML='<p class="sh-empty" role="status">Press Enter to search all matching transactions.</p>';
          return;
        }
        results.innerHTML=loading('Searching…');
        timer=setTimeout(loadRows,350);
      }else if(records)draw();
    };
    search.onkeydown=e=>{
      if(e.key==='Enter'&&!records&&['transactions','holds','listings','orders'].includes(state.kind)){
        e.preventDefault();loadRows();
      }
    };
    results.onclick = e => {
      const step = e.target.closest('[data-page-step]');
      if (!step || step.disabled || !records) return;
      n = Math.max(1,n + Number(step.dataset.pageStep));
      if (Number.isInteger(records.total)) loadRows(); else draw();
      find('.sh-filters').scrollIntoView({block:'start',behavior:'instant'});
    };
    downloadBtn.onclick = async () => {
      if (!records || exporting || downloadBtn.disabled) return;
      const kind = state.kind, ticket = requestId;
      const file = (sandbox?'sourcefy-sandbox-':'sourcefy-')+kind+'-'+(range ? range.from+'_'+range.to : ymd(Date.now()))+'.csv';
      if (!Number.isInteger(records.total)||records.total===matched.length) { download(file,reportCsv(kind,matched));return; }
      exporting = true;
      const controls = [...view.querySelectorAll('select,input,button')];
      controls.forEach(c => c.disabled = true);
      downloadBtn.querySelector('span').textContent = 'Preparing…';
      try {
        const data = await source.exportAll(kind,range,(...args) => progress(ticket,...args),() => active(ticket),search.value.trim());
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

  function mount({ page, client, storeId, tab, navigateWorkspace,cache,openListings }) {
    enableMotion();
    const source = sample||createSource(client,storeId,cache);
    const state = { store:{days:30,metric:'views'}, reports:{days:30,kind:'traffic',open:false}, payments:{days:30,kind:'payouts'} };
    let active, epoch = 0, release;
    page.setAttribute('aria-label',sandbox?'Sandbox Seller Hub':'Seller Hub');
    page.innerHTML = `<div class="sh-inner"><div class="sh-top">
      <nav aria-label="Seller Hub pages">${Object.entries(tabs).map(([k,v]) => `<a href="${route(k)}" data-tab="${k}">${v}</a>`).join('')}</nav>
      <div class="sh-actions"><button type="button" class="sh-refresh" aria-label="Refresh Seller Hub" title="Refresh">${icon('refresh')}</button><details class="sh-links"></details></div>
      </div>${sandbox?'<div class="sh-sim-bar"></div>':''}<div class="sh-view"></div></div>`;
    const view = page.querySelector('.sh-view');
    const links = page.querySelector('.sh-links');
    if(sandbox)page.querySelector('.sh-actions').hidden=true;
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
    function redraw(message){show(active,true,message);}
    function simulationTools(message=''){
      if(!sandbox)return;
      const bar=page.querySelector('.sh-sim-bar'),state=source.simulation.read();
      bar.innerHTML=`<div><span>No live charges</span></div>
        <div><time datetime="${state.day}">${icon('calendar')}${labelDate(state.day)}</time>
        <button type="button" data-next-month>Advance month ${icon('right')}</button>
        <button type="button" data-reset>${icon('reset')} Reset</button></div>
        <div class="sh-confirm-reset" hidden>Reset all simulated plans, charges and targets in this tab?
          <button type="button" data-keep>Keep changes</button><button type="button" data-do-reset>Reset simulation</button></div>
        ${message?`<p role="status">${esc(message)}</p>`:''}`;
      const confirm=bar.querySelector('.sh-confirm-reset');
      bar.querySelector('[data-reset]').onclick=()=>{confirm.hidden=false;confirm.querySelector('button').focus();reveal([confirm]);};
      bar.querySelector('[data-keep]').onclick=()=>{confirm.hidden=true;bar.querySelector('[data-reset]').focus();};
      bar.querySelector('[data-do-reset]').onclick=()=>{source.simulation.send({type:'reset'});redraw('Simulation reset.');};
      bar.querySelector('[data-next-month]').onclick=()=>{
        const pending=state.pending;
        source.simulation.send({type:'advance'});
        redraw(pending&&!state.pending?(state.active?'Scheduled plan applied.':'Sandbox subscription ended.'):'Sandbox advanced one billing month.');
      };
    }

    function show(next,force = false,message='') {
      const requested=paymentKind(next);
      const key=requested?'payments':next==='subscriptions'||Object.hasOwn(tabs,next)?next:'store';
      if(requested&&!force&&state.payments.kind!==requested){
        state.payments.kind=requested;
        force=true;
      }
      const top = key==='subscriptions'?'store':key;
      if(key!=='reports')state.reports.open=false;
      if (!force && key === active) return;
      release?.();
      active = key;
      const id = ++epoch;
      const current = () => epoch === id;
      for (const a of page.querySelectorAll('nav a')) {
        if (a.dataset.tab === top) a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      }
      links.open = false;
      if(!sandbox)links.innerHTML = ebayLinks(top);
      simulationTools(message);
      if(message)reveal([page.querySelector('.sh-sim-bar [role=status]')]);
      view.setAttribute('aria-label',tabs[key]||'Manage subscriptions');
      view.setAttribute('role','region');
      page.scrollTop = 0;
      release = key === 'store' ? storePage(view,source,current,state.store)
        : key === 'subscriptions' ? subscriptionsPage(view,source,current,redraw)
        : key === 'reports'&&!state.reports.open ? reportsMenu(view,state.reports,()=>show('reports',true))
        : recordsPage(view,source,current,state[key],key === 'payments',navigateWorkspace);
    }
    page.onclick = e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if(!sandbox&&openListings&&e.target.closest('a[data-go-listings]')){
        e.preventDefault();openListings();return;
      }
      const a = e.target.closest('a[data-tab]');
      if (a) {
        e.preventDefault();
        if(a.dataset.tab==='reports')state.reports.open=a.hasAttribute('data-traffic')||a.hasAttribute('data-listings');
        if (a.hasAttribute('data-traffic')) {
          state.reports.kind = 'traffic';state.reports.days = state.store.days;
        }
        if (a.hasAttribute('data-listings')) state.reports.kind = 'listings';
        navigateWorkspace(a.getAttribute('href'));
        show(a.dataset.tab,a.dataset.tab==='reports'&&active==='reports'&&!state.reports.open);
      } else if (e.target.closest('.sh-refresh,[data-retry]')) {
        if(active==='store')source.refresh('store','subscription','overview','traffic','branding');
        else if(active==='subscriptions')source.refresh('subscription','billing','overview');
        else if(active==='payments')source.refresh('funds',state.payments.kind);
        else if(state.reports.open)source.refresh(state.reports.kind);
        show(active,true);
      }
    };
    // A user can complete a Store change only on eBay. Re-read the plan once on return,
    // without polling the browser or loading other reports and balances.
    let checkSubscription=false,checkProfile=false;
    if(!sandbox)page.addEventListener('click',e=>{
      const link=e.target.closest('a.sh-external');
      if(link?.href==='https://www.ebay.com/sh/str/edit'){
        checkProfile=true;
        source.invalidate('store');
        return;
      }
      if(!link||!link.href.startsWith('https://www.ebay.com/sub/'))return;
      checkSubscription=true;
      source.invalidate('subscription','billing');
    },{signal:events.signal});
    function returned(){
      if(document.hidden)return;
      if(checkProfile){
        checkProfile=false;
        source.invalidate('store');
        if(active==='store')view.querySelector('.sh-identity')?.dispatchEvent(new Event('ebay-profile'));
      }
      if(!checkSubscription)return;
      checkSubscription=false;
      if(active==='subscriptions')show('subscriptions',true);
      else if(active==='store'){
        const id=epoch;
        source.store().then(data=>{
          if(id===epoch)view.querySelector('.sh-sub-slot').innerHTML=planStrip(data);
        }).catch(error=>{
          if(id===epoch)view.querySelector('.sh-sub-slot').innerHTML=errorNotice(error);
        });
      }
    }
    if(!sandbox)window.addEventListener('focus',returned,{signal:events.signal});
    if(!sandbox)document.addEventListener('visibilitychange',returned,{signal:events.signal});
    let inventoryTimer;
    if(!sandbox)window.addEventListener('sourcefy-seller-hub',e=>{
      if(e.detail?.storeId!==storeId)return;
      source.invalidate('overview',...(e.detail.kind==='inventory'?['listings']:[]));
      if(e.detail.kind==='branding'){
        if(active==='store')view.querySelector('.sh-identity')?.dispatchEvent(new CustomEvent('brand-change',{detail:e.detail.revision}));
        return;
      }
      if(active!=='store'&&active!=='subscriptions')return;
      clearTimeout(inventoryTimer);
      inventoryTimer=setTimeout(()=>view.querySelector('.sh-inventory,.sh-subscriptions')?.dispatchEvent(new Event('update-inventory')),350);
    },{signal:events.signal});
    show(tab);
    return {show,dispose() { epoch++;clearTimeout(inventoryTimer);events.abort();release?.();source.close();page.onclick=null; }};
  }
  return { mount,createSource,period,reportCsv,order,listing,money,chart,tableRow,safeUrl,storefront,storeCard,categoryList,ebayLinks,planInfo,planReviewUrl,plans,planStrip,payoutGroup,payoutLabel,reportsMenu,paymentKind };
  }
  const live=buildHub();
  if(typeof module!=='undefined'&&module.exports)module.exports=live;
  else root.SellerHub={
    mount:live.mount,
    mountSandbox({page,tab,navigateWorkspace}){
      let storage;
      try{storage=root.sessionStorage;}catch{}
      const sample=root.SandboxSellerHub.create(storage);
      return buildHub(sample).mount({page,tab,navigateWorkspace});
    }
  };
})(typeof window === 'undefined' ? globalThis : window);
