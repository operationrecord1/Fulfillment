const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {
  period, reportCsv, order, listing, money, chart, tableRow, safeUrl, categoryList, createSource, ebayLinks
} = require('../seller-hub.js');

const dashboard=fs.readFileSync('dashboard.js','utf8');
const sidebar=fs.readFileSync('workspace-sidebar.js','utf8');
const oneDollar={currency:'USD',value:'1.00'};
const live=()=>true;
const noop=()=>{};

test('one workspace link between Messages and Sandbox, keeping the investor menu restricted',()=>{
  const html=dashboard.slice(dashboard.indexOf('workspaceNav.innerHTML='),dashboard.indexOf(';host.querySelector',dashboard.indexOf('workspaceNav.innerHTML=')));
  const render=new Function('investor','return '+html.slice(html.indexOf('=')+1));
  const labels=value=>Array.from(value.matchAll(/>([^<]+)<\/a>/g),m=>m[1]);
  assert.deepEqual(labels(render(false)),['Dashboard','Overview','Orders','Listings','Research','Messages','Seller Hub','Sandbox','Settings']);
  assert.deepEqual(labels(render(true)),['Orders']);
  assert.match(sidebar,/'seller-hub':'M/);
  assert.match(dashboard,/paintWorkspaceNav\('seller-hub'\)/);
  const index=fs.readFileSync('index.html','utf8');
  assert.ok(index.includes('seller-hub.css?v='));
  assert.ok(index.includes('seller-hub.js?v='));
  assert.ok(index.indexOf('seller-hub.js?v=')<index.indexOf('src="dashboard.js?v='));
});

test('nested tabs are routable and cannot bypass the investor restriction',()=>{
  const source = dashboard.slice(dashboard.indexOf('function syncWorkspaceRoute('),dashboard.indexOf('function openSettings('));
  const visits=[];
  const state={location:{},disposed:false,investor:false,ebayPage:null,openSellerHub:tab=>visits.push(tab),
    history:{replaceState:(_a,_b,hash)=>state.location.hash=hash},openEbay:s=>visits.push(s)};
  vm.runInNewContext(source,state);
  for (const suffix of ['','/reports','/payments','/reports','/store']) {
    state.location.hash='#workspace/seller-hub'+suffix;
    state.syncWorkspaceRoute();
  }
  assert.deepEqual(visits,['store','reports','payments','reports','store']);
  state.investor=true;
  state.location.hash='#workspace/seller-hub/payments';
  state.syncWorkspaceRoute();
  assert.equal(state.location.hash,'#workspace/orders');
  assert.equal(visits.at(-1),'orders');
});

test('UTC activity and Pacific traffic windows have inclusive dates even at a year boundary',()=>{
  const now=Date.parse('2026-01-02T01:00:00Z');
  assert.deepEqual(period(7,false,now),{from:'2025-12-27',to:'2026-01-02'});
  assert.deepEqual(period(7,true,now),{from:'2025-12-25',to:'2025-12-31'});
  const leap=period(30,false,Date.parse('2024-03-01T00:00:00Z'));
  assert.equal(leap.from,'2024-02-01');
});

test('each eBay menu opens its own Seller Hub destinations in separate tabs',()=>{
  for (const [tab,paths] of Object.entries({
    store:['/sh/str/edit','/sh/str/category','/sh/str/edit/stats','/sh/str/newsletter','/sh/str/edit/promote','/sh/social'],
    reports:['/sh/reports/uploads','/sh/reports/downloads','/sh/reports/schedule'],
    payments:['/mes/summary','/mes/transactionlist','/mes/payouts','/mes/report-landing','/mes/order-earnings','/mes/transaction-reports','/mes/seller-capital-portal']
  })) {
    const markup=ebayLinks(tab);
    assert.match(markup,/<summary>eBay /);
    const urls=Array.from(markup.matchAll(/href="([^"]+)" target="_blank" rel="noopener noreferrer"/g),m=>new URL(m[1].replaceAll('&amp;','&')));
    assert.deepEqual(urls.map(u=>u.pathname),paths);
    assert.ok(urls.every(u=>u.origin==='https://www.ebay.com'));
    if (tab==='payments') assert.equal(urls.find(u=>u.pathname==='/mes/transaction-reports').searchParams.get('sh'),'true');
  }
});

test('eBay fields are escaped and spreadsheet formulas cannot be injected into text columns',()=>{
  assert.equal(safeUrl('https://ebay.com.example.com/test'),'');
  assert.equal(safeUrl('https://example.test@www.ebay.com/'),'');
  assert.equal(safeUrl('https://www.ebay.com/str/abc'),'https://www.ebay.com/str/abc');
  const row={id:'111',name:'=A1,"x"\n<script>x</script>',sku:'   @cmd',amount:oneDollar};
  const output=reportCsv('listings',[row]);
  assert.ok(output.includes('"\'=A1,""x""'));
  assert.ok(output.includes('"\'   @cmd"'));
  assert.ok(output.startsWith('\ufeff"Item ID"'));
  assert.doesNotMatch(tableRow('listings',row),/<script>/);
  assert.doesNotMatch(categoryList([{name:'<img src=x>',children:[]}]),/<img/);
  assert.doesNotMatch(tableRow('transactions',{id:'a',order:'" onclick="',entry:'DEBIT',amount:oneDollar}),/ onclick="/);
});

test('no reported balance and a real zero have distinct output, with signed debit exports',()=>{
  assert.equal(money(null),'—');
  assert.equal(money({value:'0',currency:'USD'}),'$0.00');
  const tx={id:'tx-1',date:'2026-12-15',amount:oneDollar,entry:'DEBIT',type:'REFUND'};
  assert.match(tableRow('transactions',tx),/-\$1\.00/);
  assert.match(reportCsv('transactions',[tx]),/"-1","USD","tx-1","DEBIT"/);
  const records=[{date:'2026-04-01',views:0,impressions:100,transactions:0}];
  assert.doesNotMatch(reportCsv('traffic',records),/NaN|Infinity/);
  assert.match(chart({rows:records},'views'),/data-zero/);
  assert.match(chart({rows:records},'views'),/Highest day 0\./);
  assert.match(chart({rows:[]},'transactions'),/no traffic data/i);
});

test('order and listing exports use public business fields and retain unknown quantities',()=>{
  const r=order({id:'a',data:{creationDate:'2026-12-12T14:00:00Z',pricingSummary:{total:oneDollar},
    cancelStatus:{cancelState:'CANCELED'},buyer:{username:'private-name'},lineItems:[{quantity:2},{quantity:3}]}});
  assert.equal(r.items,5);
  assert.equal(r.state,'Cancelled');
  assert.doesNotMatch(reportCsv('orders',[r]),/private-name/);
  const l=listing({id:'b',data:{listing:{listingTerms:{totalQuantityAvailable:0},items:[{sku:'ABC'}]}}});
  assert.equal(l.available,0);
  assert.equal(l.sold,null);
  assert.equal(l.amount,undefined);
});

test('active listings export all pages and aborts instead of exporting a mixed snapshot',async()=>{
  const calls=[];
  const client={rpc:async(_name,args)=>{
    calls.push(args);
    const n=(args.page_number-1)*200;
    return {data:{total:415,rows:Array.from({length:Math.min(200,415-n)},(_,i)=>({id:n+i}))}};
  }};
  const source=createSource(client,'assigned');
  const data=await source.exportListings(noop,live,'cup');
  assert.equal(data.rows.length,415);
  assert.deepEqual(calls.map(c=>c.page_number),[1,2,3]);
  assert.ok(calls.every(c=>c.target==='assigned'&&c.status_filter==='ACTIVE'&&c.query_text==='cup'));
  client.rpc=async(_name,args)=>({data:{total:args.page_number===1 ? 415 : 416,rows:[{id:'one'}]}});
  await assert.rejects(source.exportListings(noop,live,''),/incomplete_page/);
  await assert.rejects(source.exportListings(noop,()=>false,''),/cancelled/);
});

test('payments follow provider pages, and switching tabs stops further loads',async()=>{
  const offsets=[];
  const source=createSource({functions:{invoke:async(name,{body})=>{
    assert.equal(name,'ebay-seller-hub');assert.equal(body.store_id,'test');
    offsets.push(body.offset);
    return {data:{total:101,rows:Array.from({length:body.offset===0?100:1},(_,i)=>({id:i+body.offset})),next:body.offset?null:100}};
  }}},'test');
  const data=await source.records('transactions',period(30),noop,live);
  assert.equal(data.rows.length,101);
  assert.deepEqual(offsets,[0,100]);
  await assert.rejects(source.records('payouts',period(7),()=>source.close(),live),/cancelled/);
  assert.deepEqual(offsets,[0,100,0]);
});

test('traffic is reused within a mount and refresh clears the scoped cache',async()=>{
  let calls=0;
  const source=createSource({functions:{invoke:async()=>({data:{rows:[],seq:++calls}})}},'s');
  const range=period(7,true);
  await Promise.all([source.traffic(range),source.traffic(range)]);
  assert.equal(calls,1);
  source.refresh();
  await source.traffic(range);
  assert.equal(calls,2);
});
