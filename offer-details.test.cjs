'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const CostModel=require('./offer-cost-model.js');
const details=require('./offer-details.js');
const read=file=>readFileSync(join(__dirname,file),'utf8');
const standard={cost:2999,extra:8,fee:13.6,ship:0,ad:0,plus:false};
function view(terms={},price=4600,qty=1){
  const t={...standard,...terms},buyer={price,qty},q=CostModel.quote(price,qty,t);
  return {...details.model(q,buyer,t),q,html:opened=>details.ledger(q,buyer,t,opened)};
}

test('Each fee has its own row and the net amount agrees with the profit strip',()=>{
  const {lines,result,q}=view();
  assert.deepEqual(lines.map(v=>[v.label,v.basis,v.value]),[
    ['Product cost','1 item',2999],
    ['Additional cost','8% of $29.99',240],
    ['eBay fee','13.6% of $46.00',626],
    ['Fixed fee','Per order',40]
  ]);
  assert.deepEqual(result.map(v=>[v.label,v.value]),[['Total offer',4600],['Total costs',3905],['Profit',695]]);
  assert.equal(result[2].value,q.profit);
});
test('Itemized costs reconcile exactly across discounts, order fees, promotions and quantities',()=>{
  for(const qty of [1,2,4,7])for(const price of [11,500,1000,1001,4600,991231])
  for(const ad of [null,0,3.45])for(const plus of [true,false])for(const ship of [0,107]){
    const {lines,result,q}=view({ad,plus,ship},price,qty);
    assert.equal(lines.reduce((sum,l)=>sum+l.value,0),q.total);
    assert.equal(result[0].value-result[1].value,result[2].value);
    assert.equal(lines[3].value,price*qty<=1000?30:40);
    assert.equal(lines[2].basis.split(' ')[0],plus?'12.24%':'13.6%');
    assert.equal(lines.filter(v=>v.key==='ship').length,ship?1:0);
    assert.equal(lines.filter(v=>v.key==='promo').length,ad===0?0:1);
    if(ad===null)assert.equal(lines.find(v=>v.key==='promo').basis,'7% estimate');
  }
});
test('Missing cost stays incomplete, including while the disclosure is closed',()=>{
  const v=view({cost:null});
  assert.equal(v.outcome,'unknown');
  assert.equal(v.lines[0].value,null);
  assert.equal(v.lines[1].value,null);
  assert.equal(v.result[1].value,null);
  assert.equal(v.result[2].value,null);
  assert.match(v.html(false),/Incomplete/);
  assert.match(v.html(false),/aria-hidden="true" inert/);
  assert.match(v.html(true),/aria-hidden="false"/);
  assert.doesNotMatch(v.html(true),/\binert\b|NaN|undefined/);
  assert.match(v.html(true),/Add an Amazon price/);
  assert.equal(view({cost:0}).outcome,'positive');
});
test('Break-even and loss match the quote including a negative total and zero margin',()=>{
  const even=view({cost:3643}),loss=view({cost:3999});
  assert.equal(even.outcome,'flat');
  assert.equal(even.result[2].label,'Break-even');
  assert.equal(even.q.profit,0);
  assert.equal(loss.outcome,'negative');
  assert.equal(loss.result[2].label,'Loss');
  assert.match(loss.html(true),/−\$3\.85/);
  assert.match(loss.html(false),/−\$49\.85/);
});
test('Amazon cards normalize an ASIN or a product URL and reject unrelated sites and malformed references',()=>{
  const expected={id:'B0B96DQH8V',url:'https://www.amazon.com/dp/B0B96DQH8V'};
  for(const input of [' b0b96dqh8v ','www.amazon.com/Boat/dp/B0B96DQH8V/?ref=test','https://amazon.com/gp/product/B0B96DQH8V#other'])
    assert.deepEqual(details.amazonProduct(input),expected);
  for(const input of ['','amazon.com','https://amazon.com.example.org/dp/B0B96DQH8V',
     'https://other@amazon.com/dp/B0B96DQH8V','https://amazon.com/dp/B0B96DQH8V12',
     'https://example.com/?u=https://amazon.com/dp/B0B96DQH8V','javascript:alert(1)','123'])
    assert.equal(details.amazonProduct(input),null);
});
test('Connected eBay Sandbox always opens its own product URL',()=>{
  const id='237192310679';
  assert.equal(details.ebayProduct(id,true).url,'https://www.sandbox.ebay.com/itm/'+id);
  assert.equal(details.ebayProduct(id,false).url,'https://www.ebay.com/itm/'+id);
  assert.equal(details.ebayProduct('bad/item',false),null);
});
test('All buyer offer entry points use the same release and load the same title, cards and receipt',()=>{
  const html=read('offer-desk-v7.html'),live=read('commerce-dashboard.js'),sandbox=read('sandbox-offers.js');
  const version=js=>js.match(/offer-desk-v7\.html\?v=(\d+)&/)[1];
  assert.equal(version(live),version(sandbox));
  for(const ext of ['css','js'])assert.ok(html.includes('offer-details.'+ext+'?v='));
  assert.equal(html.match(/OfferDetails\.setProduct\(/g).length,2);
  assert.equal(html.match(/OfferDetails\.ledger\(/g).length,1);
  assert.match(html,/OfferDetails\.ledger\(q,b,costValues\(\),expanded\)/);
  assert.doesNotMatch(html,/id=ledger\b|market-ids|id=supplier\b/);
  assert.match(live,/ebay_supplier_product_save/);
  assert.match(live,/expected_asin:null/);
  assert.doesNotMatch(sandbox,/saveSupplier|ebay_supplier_product_save/);
});

test('A confirmed link applies only to offers for that store item and a stale form cannot overwrite it',async()=>{
  // Exercise the dashboard bridge with a fake client, without making a store request.
  const source=read('commerce-dashboard.js');
  const method=source.slice(source.indexOf('async saveSupplier('),source.indexOf('async send(id,decision,counter)'));
  const bind=new Function('group','disposeSignal','active','r','selected','client','store','return ({'+method+'}).saveSupplier');
  const rows=[{item:'21',id:'a'},{item:'21',id:'b'},{item:'30',id:'c'}];
  const calls=[],asin='B0B96DQH8V';
  const client={async rpc(name,args){calls.push([name,args]);return {data:{asin}}}};
  const link=(selected='a',aborted=false,rpc=client)=>bind(()=>rows,{aborted},8,rows[0],selected,rpc,'store-A');
  await assert.rejects(link('b')('21',asin));
  await assert.rejects(link('a',true)('21',asin));
  await assert.rejects(link()('30',asin));
  await assert.rejects(link()('21','bad'));
  assert.equal(calls.length,0);
  await assert.rejects(link('a',false,{rpc:async()=>({error:'Link changed'})})('21',asin));
  assert.equal(rows[0].asin,undefined);
  await link()('21',asin);
  assert.deepEqual(rows.map(x=>x.asin),[asin,asin,undefined]);
  await assert.rejects(link()('21','XXXXXXXXXX'));
  assert.deepEqual(calls,[['ebay_supplier_product_save',{target:'store-A',item_id:'21',product_asin:asin,expected_asin:null}]]);
});
