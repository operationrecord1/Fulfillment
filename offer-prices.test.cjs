'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {compare,render}=require('./offer-prices.js');
const sample={listPrice:4749,available:2};
const demo={price:4600,qty:1,events:[
  ['Buyer made an offer',4600,6],['Offer declined',4500,5],
  ['Buyer made an offer',4500,4],['You sent a counteroffer',4450,3],
  ['Buyer made an offer',4100,2]
]};
const prior={id:'32000998012494655779',item:'78432',buyer:'customer',price:'45.00',qty:1,sent:false};
const live=(raw={})=>({
  price:4600, qty:1,
  raw:{...prior,id:'32000998012494655781',current:'47.49',price:'46.00',currency:'USD',history:[prior],...raw}
});
const rows=html=>[...html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].matchAll(/<tr>(.+?)<\/tr>/g)]
 .map(m=>m[1].replace(/<[^>]*>/g,' ').trim().replace(/\s+/g,' '));

test('The price list uses the same three rows in a demo, a store and eBay Sandbox',()=>{
  const expected=['Buyer’s offer $46.00','Previous offer $45.00','List price $47.49'];
  for(const [b,listing] of [[demo,sample],[live(),null],[live({environment:'sandbox'}),null]]){
    const html=render(b,4600,listing);
    assert.deepEqual(rows(html),expected);
    assert.match(html,/Offer per item[\s\S]+Quantity[\s\S]+Total offer/);
    assert.match(html,/3\.1% below list, compare prices/);
    assert.match(html,/\$1\.49<\/strong> below list/);
    assert.doesNotMatch(html,/×|NaN|undefined|\$41\.00|\$44\.50/);
  }
  assert.equal(render(demo,4600,sample),render(live({available:2}),4600,null));
});
test('History selects the latest earlier price for this buyer and item using full-length IDs',()=>{
  const other=(id,fields)=>({...prior,id:'320009980124946557'+id,price:'35.00',...fields});
  const history=[other('78',{}),other('80',{sent:true}),other('80',{buyer:'someone else'}),
    other('80',{item:'71234'}),other('82',{}),other('81',{}),prior,other('77',{})];
  for(const list of [history,[...history].reverse()]){
    const tx=live({history:list});
    assert.deepEqual(compare(tx,4600,null).previous,{price:4500,qty:1});
    assert.deepEqual(tx.raw.history,list);
  }
});
test('An absent previous bid is distinct from history not supplied by eBay',()=>{
  for(const history of [[],[{...prior,sent:true}],[{...prior,buyer:'another'}]]){
    assert.equal(rows(render(live({history}),4600,null))[1],'Previous offer No prior offer');
  }
  for(const raw of [{history:undefined},{error:true},{buyer:''},{history:[{...prior,price:'?'}]},{history:[{...prior,currency:'GBP'}]}]){
    assert.equal(rows(render(live(raw),4600,null))[1],'Previous offer Unavailable');
  }
  assert.doesNotMatch(render(live(),4600,null),/2 available/);
});
test('Per-item and total prices use the quantity for each offer, including changed quantities',()=>{
  const pair={...live({history:[{...prior,qty:1}]}),price:4550,qty:2};
  const html=render(pair,9100,null);
  assert.deepEqual(rows(html),['Buyer’s offer $45.50 $91.00','Previous offer 1 item $45.00 $45.00','List price $47.49 $94.98']);
  assert.match(html,/4\.2% below list/);
  assert.match(html,/\$3\.98<\/strong> below list/);
  assert.match(html,/\$1\.99 per item/);
  const single=render(live({history:[{...prior,qty:'2'}]}),4600,null);
  assert.equal(rows(single)[1],'Previous offer 2 items $45.00 $90.00');
  assert.doesNotMatch(single,/\$180\.00/);
});
test('Live list prices come from eBay and missing values never borrow the demo price',()=>{
  const other=render(live({current:'50.00'}),4600,null);
  assert.match(other,/8\.0% below list/);
  assert.equal(rows(other)[2],'List price $50.00');
  for(const current of [null,undefined,'',0,'0.00','n/a',-1,Infinity]){
    const html=render(live({current}),4600,null);
    assert.equal(rows(html)[2],'List price Unavailable');
    assert.match(html,/Compare prices/);
    assert.doesNotMatch(html,/47\.49|% (?:above|below)|At list price|NaN|Infinity|sf-list-bar/);
  }
});
test('An offer equal to, above or within one cent of list gets a precise caption',()=>{
  for(const [price,word] of [[4749,'At list price'],[4700,'1.0% below list'],[4850,'2.1% above list'],[4748,'&lt;0.1% below list']]){
    const b={...demo,price};
    const html=render(b,price,sample);
    assert.equal(compare(b,price,sample).discount,word);
    const width=Number(html.match(/--share:([\d.]+)%/)[1]);
    assert.ok(width>0&&width<=100);
    if(price===4748)assert.match(html,/\$0\.01<\/strong> below list/);
  }
});
test('A disclosure is opt-in and the visible panel uses the same accessibility target',()=>{
  const hidden=render(demo,4600,sample),opened=render(demo,4600,sample,true);
  assert.match(hidden,/aria-expanded="false" aria-controls="price-reveal"/);
  assert.match(hidden,/aria-label="Price comparison" aria-hidden="true" inert/);
  assert.match(opened,/aria-expanded="true" aria-controls="price-reveal"/);
  assert.match(opened,/aria-label="Price comparison" aria-hidden="false">/);
  const css=fs.readFileSync(path.join(__dirname,'offer-prices.css'),'utf8');
  assert.match(css,/grid-template-rows: 0fr/);
  assert.match(css,/grid-template-rows: 1fr/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.doesNotMatch(css,/\.price\b|\.offer-figures>div\+div::before/);
});
test('The store and both sandbox routes load the same presentation-only renderer',()=>{
  const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
  const html=read('offer-desk-v7.html');
  assert.match(html,/offerPrices\.view\(b,q\.gross,live\?null:sampleListing\)/);
  assert.doesNotMatch(html,/Buyer Offer \/ Unit/);
  for(const file of ['offer-prices.css','offer-prices.js'])assert.ok(html.includes(file+'?v='));
  for(const file of ['sandbox-offers.js','commerce-dashboard.js'])assert.match(read(file),/offer-desk-v7\.html\?v=\d+&/);
  assert.doesNotMatch(read('offer-prices.js'),/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage)\b|\.send\(/);
});
