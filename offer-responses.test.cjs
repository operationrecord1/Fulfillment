'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const M=require('./offer-response-model.js'),S=require('./offer-sequence.js'),costs=require('./offer-cost-model.js');
const {listingFacts}=require('./supabase/functions/sourcefy-attention/offer-listing.mjs');
const {getOffers,offerDetails}=require('./supabase/functions/ebay-sandbox/offers.mjs');
const base={item:'118',buyer:'bayview_27',qty:1,currency:'USD'};
const offer={...base,id:'9007199254740996',price:'46.00',status:'Pending',checked:1};
const earlier=[
  {...base,id:'9007199254740993',price:'41',status:'Countered'},
  {...base,id:'9007199254740994',price:'44.5',status:'Declined',sent:true},
  {...base,id:'9007199254740995',price:'45.00',status:'Declined'}
];
const buyer=()=>({name:base.buyer,qty:1,price:4600,status:M.pending,end:20000,events:[['Buyer made an offer',4600,10,1]]});
const helpers={usd:costs.money,safe:t=>String(t).replaceAll('<','&lt;').replaceAll('>','&gt;'),icon:k=>'['+k+']',labelDate:t=>String(t),stamp:t=>String(t),qty:n=>n+' item'};

test('Both adapters return the same listing date and unsold quantity, including zero',async()=>{
  const date='2026-12-06T12:10:00.000Z';
  const item={ItemID:'118',Seller:{UserID:'test-seller'},ListingDetails:{StartTime:date},
    Quantity:'11',SellingStatus:{QuantitySold:'9'},BuyItNowPrice:{'#text':'47.49','@_currencyID':'USD'}};
  const b={BestOfferID:offer.id,Price:{'#text':'46.00','@_currencyID':'USD'},Quantity:'1',
    Buyer:{UserID:base.buyer},Status:'Active'};
  assert.deepEqual(listingFacts(item),{listedAt:date,available:2});
  assert.equal(listingFacts({...item,Quantity:'9'}).available,0);
  assert.equal(listingFacts({...item,Quantity:{'#text':'11'}}).available,2);
  for(const value of [null,'','6','11.1','??',undefined])assert.equal(listingFacts({...item,Quantity:value}).available,null);
  assert.deepEqual(listingFacts({Quantity:'2'}),{available:null,listedAt:null});
  const fetcher=async(url,o)=>{
    const call=o.headers['X-EBAY-API-CALL-NAME'];
    assert.ok(['GetBestOffers','GetItem'].includes(call));
    const response=call==='GetItem'?{Item:item}:o.body.includes('<BestOfferStatus>All')?{BestOfferArray:{BestOffer:b}}:
      {ItemBestOffersArray:{ItemBestOffers:{Role:'Seller',Item:{ItemID:'118'},BestOfferArray:{BestOffer:b}}}};
    return Response.json({[call+'Response']:{Ack:'Success',...response}});
  };
  for(const row of [(await getOffers('test','test-seller',JSON.parse,'118',fetcher)).rows[0],
                     (await offerDetails('test','test-seller',JSON.parse,'118',fetcher))[0]]){
    assert.equal(row.listedAt,date);
    assert.equal(row.available,2);
    assert.equal(row.qty,1);
  }
});

test('Listed uses calendar days across month and year changes, absent values are never sample ones',()=>{
  const now=new Date(2027,0,2,2),listed=new Date(2026,11,6,19),show=t=>t.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  const html=S.facts({listedAt:listed,available:0,listPrice:4749},2999,helpers.icon,costs.money,show,now);
  assert.match(html,/Buy It Now.*\$47\.49.*Available.*0 units.*Amazon per unit.*\$29\.99.*Listed.*Dec 6, 2026.*27 days ago/);
  assert.match(S.listedDate(now,now,show),/Today/);
  assert.match(S.listedDate(new Date(2027,0,1),now,show),/Yesterday/);
  const missing=S.facts({},null,helpers.icon,costs.money,show,now);
  assert.equal((missing.match(/Unavailable/g)||[]).length,3);
  assert.match(missing,/data-add-price/);
  assert.doesNotMatch(missing,/days ago|0 units|1970/);
});

test('Repeat negotiation preserves both actors and does not mix buyers, items or duplicated eBay records',()=>{
  const history=[...earlier,earlier[0],offer,{...earlier[2],buyer:'other',id:7},{...earlier[2],item:'119',id:8}];
  const b=buyer();b.raw={...offer,history};b.events=M.timeline(b.raw);
  assert.deepEqual(b.events.map(e=>S.describe(e,b).party+':'+S.describe(e,b).type),
    ['buyer:offer','seller:decline','buyer:offer','buyer:decline','seller:counter','buyer:offer']);
  assert.deepEqual(b.events.map(e=>e[1]),[4600,4500,4500,4450,4450,4100]);
  assert.equal(M.timeline({...b.raw,buyer:null}).length,1);
  const render=(e,b,i)=>S.row(e,b,i,helpers);
  const html=S.history(b,b.events,false,render,helpers.icon);
  assert.match(html,/Show 3 earlier events/);
  assert.match(html,/id="sq-older" hidden inert/);
  assert.equal(html.split('id="sq-older"')[0].match(/<li /g).length,3);
  assert.match(html,/Offer ID 9007199254740996/);
  assert.doesNotMatch(html,/avatar|Demo only|<time |<img |1970/);
  assert.match(S.history(b,b.events,true,render,helpers.icon),/Show less/);
  assert.doesNotMatch(render(b.events[0],{...b,raw:{buyer:'<img src=x>'}},0),/<img/);
});

test('Confirmed replies use the confirmed amount and never overwrite a buyer price',()=>{
  const b=buyer(),raw={...offer,status:'Countered',confirmedResponse:{decision:'Counter',at:1300,counter:4700}};
  b.raw=raw;b.status='Waiting for Buyer';b.events=M.timeline(raw);
  assert.deepEqual(b.events.slice(0,2).map(e=>e.slice(0,3)),[['You sent a counteroffer',4700,1300],['Buyer made an offer',4600,null]]);
  assert.equal(M.summary(b).price,4700);assert.equal(b.price,4600);
  const posted={...raw,history:[{...base,id:'9007199254740997',price:47,sent:true,status:'Active'}]};
  assert.equal(M.timeline(posted).filter(e=>e[0]==='You sent a counteroffer').length,1);
  assert.equal(M.timeline({...raw,confirmedResponse:null})[0][1],null);
  for(const [status,label] of [['SellerAccept','You accepted the offer'],['PendingBuyerPayment','You accepted the offer'],['Declined','You declined the offer']]){
    assert.equal(M.timeline({...offer,status})[0][0],label);
  }
  assert.equal(M.apply(b,{status:'Declined',event:[]}),false);
  assert.equal(M.reply(b,'accept',42),null);
});

test('Only eligible verified offers can be submitted, and expiry stops each action',()=>{
  const b={...buyer(),raw:offer},api={send(){}};
  assert.equal(M.eligibility(b,api),'');
  for(const change of [{sent:true},{error:true},{checked:0},{currency:'GBP'},{qty:2},{price:'47.00'},{status:'Expired'}])
    assert.ok(M.eligibility({...b,raw:{...offer,...change}},api));
  assert.ok(M.eligibility(b,{...api,readOnly:true}));
  assert.ok(M.eligibility(b,{}));
  for(const type of M.names)assert.ok(M.decide(b,type,'47',4749,b.end).error);
  for(const price of ['46','47.49','47.5','47.111','-0','1e3',''])assert.ok(M.parse(price,b,4749).error);
  assert.equal(M.parse('47.48',b,4749).value,4748);
  assert.deepEqual(M.presets(b,4749),[4625,4675,4700]);
  assert.deepEqual(M.presets(b,null),[]);
});

test('Local previews keep the agreed price, counter-reply history and multi-unit profit in sync',()=>{
  for(const reply of ['accept','decline','revise']){
    const b={...buyer(),qty:2};
    assert.ok(M.apply(b,M.decide(b,'counter','47',4749,500)));
    assert.equal(M.summary(b).price,4700);
    assert.ok(M.apply(b,M.reply(b,reply,1000)));
    const summary=M.summary(b);
    assert.equal(summary.price,reply==='revise'?4650:4700);
    assert.equal(b.events.length,3);
    assert.equal(S.describe(b.events[0],b).quantity,2);
    assert.equal(M.quote(summary.price,b,{cost:2999,extra:8,fee:13.6,ship:0,ad:0}).gross,summary.price*2);
  }
});

test('Both dashboards load the same revision and suppress rechecks while confirming',()=>{
  const read=f=>fs.readFileSync(f,'utf8');
  const version=f=>read(f).match(/offer-desk-v7.html\?v=(\d+)&/)[1];
  assert.equal(version('commerce-dashboard.js'),version('sandbox-offers.js'));
  for(const file of ['sandbox-offers.js','commerce-dashboard.js'])assert.match(read(file),/html\[data-responding\]/);
  assert.match(read('offer-responses.js'),/response\?\.confirmed!==true/);
  const desk=read('offer-desk-v7.html');
  for(const asset of ['offer-response-model.js','offer-sequence.js','offer-responses.js','offer-responses.css'])assert.ok(desk.includes(asset+'?v='));
  assert.doesNotMatch(desk,/onclick="act\(|<dialog id=modal/);
});

test('An empty visible store refreshes only offers and picks up the first buyer with product metadata',async()=>{
  const source=fs.readFileSync('commerce-dashboard.js','utf8');
  const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
  const check=section('async function checkOffer(r)','function render()');
  const poll=section('function refreshOffers()','const watch=setInterval(refreshOffers');
  const cache={extra:{8:[]},last:1000,failed:[8,9],partial:[8]};
  const clock={now:()=>61000},doc={hidden:true},calls=[];
  const client={
    functions:{async invoke(name,{body}){
      calls.push([name,body]);return {data:{out:{8:[{...offer,checked:null}]},partial:[],failed:[]}};
    }},
    async rpc(name,{items}){assert.equal(name,'sourcefy_attention');assert.deepEqual(items,['118']);return {data:{118:{title:'Test title',image:'thumb'}}}}
  };
  const run=Function('client','cache','document','Date',`
    let active=8,checking=false,loading=false,selected,lastOfferCheck=0;
    const store='test',disposeSignal={aborted:false},group=k=>cache.extra[k],render=()=>{};
    const SourcefyOfferClock={serverOffset:()=>0},$=()=>null;
    ${check}
    ${poll}
    return refreshOffers;
  `)(client,cache,doc,clock);
  run();assert.equal(calls.length,0);
  doc.hidden=false;clock.now=()=>60999;run();assert.equal(calls.length,0);
  clock.now=()=>61000;run();run();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'sourcefy-attention');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][1])),{store_id:'test',offersOnly:true});
  assert.deepEqual(cache.failed,[9]);
  assert.deepEqual(cache.partial,[]);
  assert.equal(cache.extra[8][0].id,offer.id);
  assert.equal(cache.extra[8][0].image,'thumb');
});
