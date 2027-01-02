'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const R=require('../returns-desk/live-model.js');
const storeCase=(props={})=>({
  k:2,id:'555101',item:'90210',order:'01-TEST-00001',buyer:'example',title:'USB-C cable',price:120,currency:'USD',qty:'1',
  status:'ITEM_READY_TO_SHIP',returnInfo:{
    reason:'NO_LONGER_NEED_ITEM',kind:'MONEY_BACK',ordered:2,
    sellerBy:'2027-01-22T07:59:59.000Z',buyerBy:'2027-01-15T07:59:59.000Z',
    labelAt:'2027-01-04T01:11:11.000Z',tracking:'TEST-TRACK-1234',
    buyerAmount:31.65,buyerCurrency:'USD',sellerAmount:28.92,sellerCurrency:'USD',
    purchased:'2026-12-03T10:00:00Z',requested:'2027-01-02T05:30:00Z',delivered:'2026-12-20T14:25:00Z',
    actions:['SELLER_MARK_AS_RECEIVED','SELLER_ISSUE_REFUND']
  },...props
});
test('seller case dates follow the eBay Pacific calendar including daylight saving',()=>{
  const x=R.read(storeCase());
  assert.equal(x.stage,'waiting');
  assert.equal(R.date(x.requested,true),'Jan 1, 2027');
  assert.equal(R.date(Date.parse('2027-08-10T06:59:59Z')),'Aug 9');
  assert.equal(R.deadlines(x,Date.parse('2027-01-02T05:00:00Z')).label,'Buyer ships by Jan 21');
  assert.equal(x.ordered,2);assert.equal(x.quantity,1);
  assert.equal(x.orderAmount,'$120.00');assert.equal(x.buyerAmount,'$31.65');assert.equal(x.sellerAmount,'$28.92');
  assert.equal(R.total(x),'$31.65');
  assert.equal(x.history.length,4);assert.equal(x.history[0].when,x.labelAt);
  assert.equal(R.milestones(x).find(s=>s.state==='current').label,'Buyer shipment');
});
test('an outstanding label uses the seller deadline and an exact case link',()=>{
  const x=R.read(storeCase({needsLabel:true,status:'RETURN_LABEL_PENDING',returnInfo:{
    sellerBy:'2027-01-08T07:59:59Z',reason:'ORDERED_WRONG_ITEM',actions:['SELLER_PROVIDE_LABEL']}}));
  assert.equal(x.stage,'label');assert.equal(x.reason,'Ordered the wrong item');
  assert.equal(x.link,'https://www.ebay.com/rt/ReturnDetails?returnId=555101');
  assert.equal(R.deadlines(x,Date.parse('2027-01-02T01:00:00Z')).label,'Respond by Jan 7');
  assert.equal(R.deadlines(x,Date.parse('2027-01-07T21:00:00Z')).label,'Respond today');
  assert.equal(R.deadlines(x,Date.parse('2027-01-08T08:05:00Z')).tone,'urgent');
  assert.equal(R.milestones(x).filter(s=>s.state==='current').length,1);
});
test('unknown data cannot turn order totals, timestamps or a tracking number into a refund or shipment',()=>{
  const x=R.read(storeCase({status:'UNKNOWN',returnInfo:{tracking:'T',requested:'bogus'},qty:null}));
  assert.equal(x.stage,'other');assert.equal(x.quantity,null);assert.equal(x.history.length,0);
  assert.equal(x.buyerAmount,null);assert.equal(R.usd(R.total(x)),'Unavailable');assert.equal(R.date(null),'Unavailable');
  assert.equal(x.direct,false);assert.equal(R.deadlines(x).when,null);
  assert.equal(R.money(0,'USD'),'$0.00');assert.equal(R.money('','USD'),null);
  assert.equal(R.money('32.3','EUR'),'€32.30');assert.equal(R.money('17',null),null);
});
test('replacement, shipment, arrival and refund statuses never fabricate dated events',()=>{
  for(const [status,stage] of Object.entries({RETURN_REQUESTED:'review',REPLACEMENT_REQUESTED:'replace',
    REPLACEMENT_STARTED:'ship',REPLACEMENT_SHIPPED:'outbound',ITEM_SHIPPED:'transit',
    ITEM_DELIVERED:'refund',REFUND_INITIATED:'processing',REPLACEMENT_DELIVERED:'delivered'})){
    const x=R.read(storeCase({status,returnInfo:{}}));
    assert.equal(x.stage,stage);assert.equal(x.history.length,0);
    assert.equal(R.milestones(x).filter(s=>s.state==='current').length,1);
    assert.doesNotMatch(x.context,/undefined|null/);
  }
});
test('case picker matches buyer, product, order and tracking and cycles',()=>{
  const a=R.read(storeCase()),b=R.read(storeCase({id:'555102'}));
  for(const word of ['example','usb c','testtrack','01test00001','555101','90210'])assert.equal(R.match(a,word),true);
  assert.equal(R.match(a,'absent'),false);
  assert.equal(R.next([a,b],b.key),a);assert.equal(R.next([a],a.key),null);
});
test('marketplace URLs accept only validated IDs and https eBay images',()=>{
  for(const image of ['javascript:alert(1)','https://i.ebayimg.com.example.com/p.jpg','https://i.ebayimg.com/"><img>','https://i.ebayimg.com@bad.test/a']){
    const x=R.read(storeCase({id:'99?other=1',image}));
    assert.equal(x.product.image,'');assert.equal(x.link,'https://www.ebay.com/sh/ord/return');
  }
  assert.equal(R.read(storeCase({image:'https://i.ebayimg.com/p.png'})).product.image,'https://i.ebayimg.com/p.png');
  assert.equal(R.displayImage('https://i.ebayimg.com/images/g/item/s-l140.jpg'),'https://i.ebayimg.com/images/g/item/s-l500.jpg');
  assert.equal(R.displayImage('https://i.ebayimg.com/images/g/item/s-l1600.jpg'),'https://i.ebayimg.com/images/g/item/s-l1600.jpg');
});
function renderHarness(){
  const el=()=>({dataset:{mode:'store'},addEventListener(){},classList:{remove(){},toggle(){}},setAttribute(){},innerHTML:''});
  const all={},document={addEventListener(){},body:el(),querySelector(s){return all[s]??=el()}};
  const scope=vm.createContext({document,location:{href:'https://sourcefy.site/returns-desk/live.html'},URL,window:{},setInterval,clearInterval});
  for(const name of ['icons','live-model','workspace','dialogs','live'])vm.runInContext(fs.readFileSync('returns-desk/'+name+'.js','utf8'),scope,{filename:name});
  return {scope,all,show:(records,opts={})=>scope.window.showReturns({records,...opts})};
}
test('the store page escapes buyer text, keeps review state on refresh, and clears a removed return',()=>{
  const {scope,all,show}=renderHarness();
  const x=storeCase({buyer:'<img onerror="x">',title:'<script>sample</script>'});
  x.returnInfo.comment='<iframe src=attack>';x.returnInfo.reason='</div><img>';x.returnInfo.tracking='<img>';
  show([x]);const page=all['#panel'];
  assert.doesNotMatch(page.innerHTML,/<script|<iframe|<img onerror|undefined|NaN|Invalid Date|demo|scenario/i);
  assert.match(page.innerHTML,/&lt;iframe/);assert.match(page.innerHTML,/View tracking/);assert.match(page.innerHTML,/Review refund/);
  assert.doesNotMatch(vm.runInContext('caseRow(c)',scope),/<script|<img onerror/);
  page.innerHTML='retained';show([x],{loading:true});assert.equal(page.innerHTML,'retained');
  show([],{failed:true});assert.match(page.innerHTML,/Returns unavailable/);assert.doesNotMatch(page.innerHTML,/No open cases/);
  show([]);assert.match(page.innerHTML,/No open cases/);assert.doesNotMatch(page.innerHTML,/TEST|Refund breakdown/);
});
