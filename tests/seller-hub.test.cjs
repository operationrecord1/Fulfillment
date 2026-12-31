const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {
  period, reportCsv, order, listing, money, chart, tableRow, safeUrl, categoryList, createSource, ebayLinks, planInfo, planStrip, planReviewUrl, plans, payoutGroup, reportsMenu, paymentKind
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
  for (const suffix of ['','/reports','/payments','/reports','/store','/subscriptions']) {
    state.location.hash='#workspace/seller-hub'+suffix;
    state.syncWorkspaceRoute();
  }
  assert.deepEqual(visits,['store','reports','payments','reports','store','subscriptions']);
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
    store:['/sh/str/edit','/sh/str/category','/sh/str/edit/stats','/sh/str/newsletter','/sh/str/edit/promote','/sh/social','/sub/subscriberdiscounts','/sub/manage'],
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
  assert.ok(calls.every(c=>c.target==='assigned'&&c.kind==='listings'&&c.query_text==='cup'));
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
  const source=createSource({rpc:async()=>({data:{rows:[{views:2}],seq:++calls}})},'s');
  const range=period(7,true);
  await Promise.all([source.traffic(range),source.traffic(range)]);
  assert.equal(calls,1);
  source.refresh();
  await source.traffic(range);
  assert.equal(calls,2);
});

test('US subscription terms and review links distinguish an unknown plan from a confirmed subscription',()=>{
  const premium=planInfo({plan:{level:'PREMIUM',unit:'MONTH',duration:12}});
  assert.equal(premium.price,59.95);
  assert.equal(premium.plan.limit,10000);
  assert.equal(planInfo({plan:{level:'Premium Store',unit:'MONTH',duration:1}}).price,74.95);
  assert.equal(planInfo({plan:{level:'SUPERANCHOR',unit:'YEAR',duration:1}}).price,2999.95);
  assert.equal(planInfo({plan:{level:'BASIC'}}).price,null);
  assert.equal(planInfo({plan:{level:'HOBBY'}}).plan.name,'Starter');
  assert.equal(planInfo({plan:{level:'Unrecognized'}}).plan,undefined);
  assert.match(planStrip({subscribed:false}),/No active Store subscription/);
  assert.doesNotMatch(planStrip({}),/Premium|No active|59\.95/);
  for(const plan of plans){
    assert.equal(planReviewUrl(plan,premium.plan),'https://www.ebay.com/sub/review/change?plan='+plan.id);
    assert.equal(planReviewUrl(plan,null),'https://www.ebay.com/sub/subscriptions');
  }
  assert.equal(planReviewUrl({id:'evil'},true),'https://www.ebay.com/sub/subscriptions');
});

test('held transactions, unsuccessful payouts, transfers underway and sent payouts stay distinct',()=>{
  for(const status of ['RETRYABLE_FAILED','TERMINAL_FAILED','REVERSED']){
    assert.equal(payoutGroup(status),'attention');
    assert.match(tableRow('payouts',{status}),/sh-issue/);
  }
  assert.equal(payoutGroup('SUCCEEDED'),'sent');
  assert.equal(payoutGroup('INITIATED'),'processing');
  assert.equal(payoutGroup('UNKNOWN'),'other');
  assert.match(tableRow('holds',{status:'FUNDS_ON_HOLD'}),/Funds on hold/);
  assert.match(reportCsv('holds',[{id:'A',status:'FUNDS_ON_HOLD'}]),/Transaction ID/);
});

test('direct payment links select the requested data and display only escaped eBay notes',()=>{
  assert.equal(paymentKind('holds'),'holds');
  assert.equal(paymentKind('payments'),'payouts');
  assert.equal(paymentKind('transactions'),'transactions');
  assert.equal(paymentKind('reports'),null);
  const row={status:'FUNDS_ON_HOLD',note:'Awaiting <delivery>'};
  assert.match(tableRow('holds',row),/Awaiting &lt;delivery&gt;/);
  assert.doesNotMatch(tableRow('holds',row),/<delivery>/);
  assert.match(reportCsv('holds',[row]),/eBay note/);
  assert.match(tableRow('payouts',{status:'REVERSED',note:'Payout returned'}),/Payout returned/);
  assert.match(reportCsv('payouts',[{note:'=bad'}]),/"'=bad"/);
});

test('the reports landing only renders choices, with the first read deferred to a selection',()=>{
  let load=0;
  const btn={dataset:{viewReport:'orders'}};
  const view={querySelectorAll:()=>[btn]},state={};
  reportsMenu(view,state,()=>load++);
  assert.equal(load,0);
  assert.equal((view.innerHTML.match(/data-view-report="/g)||[]).length,5);
  assert.match(view.innerHTML,/Schedule/);
  btn.onclick();
  assert.equal(load,1);assert.equal(state.kind,'orders');assert.equal(state.open,true);
});

test('payments share provider batches between screen pages, with no hold request until selected',async()=>{
  const calls=[];
  const source=createSource({functions:{invoke:async(_,{body})=>{
    calls.push(body);
    return {data:{total:110,rows:Array.from({length:body.offset?10:100},(_,i)=>({id:i+body.offset})),next:body.offset?null:100}};
  }}},'test');
  const days=period(30);
  const first=await source.records('transactions',days,noop,live,'',1);
  assert.equal(first.rows.length,25);
  const fourth=await source.records('transactions',days,noop,live,'',4);
  assert.equal(fourth.rows.at(-1).id,99);assert.equal(calls.length,1);
  assert.equal((await source.records('transactions',days,noop,live,'',5)).rows.length,10);
  assert.deepEqual(calls.map(c=>c.offset),[0,100]);
  await source.records('holds',null,noop,live,'',1);
  assert.deepEqual(calls[2],{store_id:'test',action:'holds',offset:0});
});

test('store target changes require the current seller and version and invalidate only inventory data',async()=>{
  const calls=[],storeCache=new Map();
  const client={rpc:async(name,args)=>{
    calls.push({name,args});
    if(args.expected_revision==='stale')return {error:{code:'40001'}};
    return {data:{seller:'s',revision:'v',goal:args.goal_value}};
  }};
  const source=createSource(client,'shop',storeCache);
  await Promise.all([source.overview(),source.overview()]);
  assert.equal(calls.length,1);
  const updated=await source.saveGoal('s',9000,'v');
  assert.equal(updated.goal,9000);
  assert.deepEqual(calls[1],{name:'seller_hub_set_target',args:{target:'shop',seller:'s',goal_value:9000,expected_revision:'v'}});
  await source.overview();source.close();
  const reopened=createSource(client,'shop',storeCache);
  await reopened.overview();
  assert.equal(calls.length,3);
  await assert.rejects(reopened.saveGoal('s',3000,'stale'),/stale_goal/);
});
