'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const R=require('../returns-desk/cases.js');
const now=+new Date(2027,0,2,13,0);
const sample=k=>R.seed(k,now);
const track={carrier:'UPS',tracking:'1ZTEST390027610405'};
const keyset=new Set(['charger','jacket','phone',...R.samples.map(([k])=>k)]);
const {test}=require('node:test');
function next(x,action,stage,p){
  const count=x.history.length;
  assert.equal(R.apply(x,action,p),'');
  assert.equal(x.stage,stage);
  assert.ok(x.history.length>count);
  assert.ok(x.history.every((v,i)=>i===0||x.history[i-1].when>=v.when));
  assert.ok(R.states[x.stage]&&R.deadlines(x).label);
}
function prevent(x,act,p){
  const before=structuredClone(x);
  assert.ok(R.apply(x,act,p));
  assert.deepEqual(x,before);
}
for(const key of keyset)test(key+' seed',()=>{
  const c=sample(key);
  if(key==='empty')return assert.equal(c,null);
  assert.ok(c.purchased<c.delivered&&c.delivered<c.requested);
  assert.ok(c.history.every((e,i)=>e.when<=c.now&&(!i||e.when<=c.history[i-1].when)));
  assert.ok(R.total(c)>0);
  assert.ok(R.deadlines(c).label);
  assert.ok(c.id&&c.order&&c.buyer&&c.reason);
  assert.ok(fs.existsSync('returns-desk/assets/'+c.product.image+'.jpg'));
  if(c.photo)assert.ok(fs.existsSync('returns-desk/assets/damaged.jpg'));
});
test('money never includes a payout hold',()=>{
  for(const [k,total] of [['charger',2915],['jacket',12959],['multiple',5830],['replacement',3455]]){
    const x=sample(k);assert.equal(R.total(x),total);x.held=0;assert.equal(R.total(x),total);
  }
});
test('currency parsing and cent boundaries',()=>{
  for(const s of ['','1.009','-1.00','0.1234','NaN','1e4','10.1.1'])assert.equal(R.amount(s),null);
  assert.equal(R.amount('0.01'),1);assert.equal(R.amount('1,9'),190);
  assert.equal(R.amount(' 12.56 '),1256);assert.equal(R.amount('230'),23000);
});
test('single and multiple item amounts',()=>{const x=sample('multiple');assert.equal(x.quantity,2);assert.equal(x.ordered,3);assert.equal(R.total(x)*1.5,8745)});
test('distinct clocks and missing data',()=>{
  assert.equal(R.deadlines(sample('charger')).label,'Respond by Jan 7');
  assert.equal(R.deadlines(sample('phone')).label,'Buyer ships by Jan 14');
  assert.equal(R.deadlines(sample('multiple')).label,'Respond today');
  assert.equal(R.deadlines(sample('refund')).tone,'urgent');
  assert.equal(R.deadlines(sample('overdue')).label,'Overdue since Jan 1');
  assert.equal(R.deadlines(sample('closed')).tone,'good');
  assert.equal(R.usd(sample('overdue').held),'Unavailable');
});
test('three label paths to buyer shipment, delivery and refund',()=>{
  for(const method of ['Get an eBay label','Upload a label','Confirm you sent a label']){
    const x=sample('request');
    next(x,'review','label');
    next(x,'label','waiting',{...track,method,file:'label.pdf',fee:485});
    assert.equal(R.deadlines(x).label,'Buyer ships by Jan 16');
    next(x,'advance','transit');
    const eta=x.deadline;
    next(x,'advance','refund');
    assert.equal(x.receivedAt,eta);
    next(x,'refund','refunded',{value:R.total(x)});
    assert.equal(x.refund,12959);assert.equal(x.held,0);
    prevent(x,'refund',{value:R.total(x)});prevent(x,'message',{text:'no'});
  }
});
test('missing label, bad carrier and tracking are rejected',()=>{
  const x=sample('charger');
  for(const bad of [{},{...track},{...track,method:'Upload a label'},{...track,carrier:'',method:'Confirm you sent a label'},{...track,tracking:'x',method:'Confirm you sent a label'}])prevent(x,'label',bad);
});
test('pre-shipment partial offers can be declined, restored and accepted',()=>{
  for(const k of ['request','charger','replacement','jacket']){
    const x=sample(k),due=x.deadline,start=x.stage;
    next(x,'refund','offered',{value:1});
    next(x,'no',start);
    assert.equal(x.deadline,due);assert.equal(x.offer,null);
    next(x,'refund','offered',{value:1455,text:'Partial refund'});
    next(x,'yes','refunded');
    assert.equal(x.refund,1455);assert.equal(x.held,0);assert.ok(R.isClosed(x));
  }
});
test('invalid refunds never change a case',()=>{
  const x=sample('charger');
  for(const value of [0,-230,NaN,Infinity,1.001,2916,undefined,'12'])prevent(x,'refund',{value});
  for(const k of ['refund','transit'])prevent(sample(k),'refund',{value:100});
});
test('refund during a return shipment',()=>{
  const x=sample('transit');
  next(x,'refund','refunded',{value:R.total(x)});
  assert.match(x.history[0].body,/in transit/);
});
test('only approved replacements ship',()=>{
  const x=sample('replacement');prevent(x,'ship',track);
  x.stock=0;prevent(x,'replace');x.stock=4;
  next(x,'replace','ship');assert.equal(x.stock,3);
  next(x,'ship','outbound',track);const due=x.deadline;
  next(x,'advance','replaced');assert.equal(x.closedAt,due);
  assert.equal(x.held,0);prevent(x,'refund',{value:R.total(x)});
});
test('problems and messages need content',()=>{
  const x=sample('refund');
  prevent(x,'message',{text:' '});prevent(x,'message',{text:'x'.repeat(1001)});
  next(x,'message','refund',{text:'  Checking now  '});assert.equal(x.history[0].body,'Checking now');
  prevent(x,'issue',{text:''});next(x,'issue','issue',{text:'Missing pack'});
  assert.equal(x.report,'Missing pack');prevent(x,'refund',{value:R.total(x)});
});
test('no shared action state',()=>{
  const a=sample('charger'),b=sample('charger');
  next(a,'refund','refunded',{value:2915});
  assert.equal(b.history.length,4);assert.equal(b.stage,'label');
});
test('store and simulation load isolated entry points and no network actions',()=>{
  const scripts=file=>[...fs.readFileSync('returns-desk/'+file,'utf8').matchAll(/<script defer src="([a-z-]+\.js)\?/g)].map(m=>m[1]);
  const demo=scripts('index.html'),live=scripts('live.html');
  assert.deepEqual(live,['icons.js','live-model.js','workspace.js','dialogs.js','live.js']);
  assert.ok(demo.includes('cases.js')&&!demo.includes('live.js'));
  for(const file of demo.concat(live)){
    const js=fs.readFileSync('returns-desk/'+file,'utf8');
    assert.doesNotMatch(js,/(fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|indexedDB)/i);
    if(live.includes(file))assert.doesNotMatch(js,/sessionStorage/);
  }
  assert.doesNotMatch(fs.readFileSync('returns-desk/live.html','utf8'),/scenarios|demo|sandbox|reset/i);
});
const flow=require('../returns-desk/flow.js');
const list=g=>flow.keys(g).map(sample);
const current=x=>flow.milestones(x).filter(s=>s.state==='current').map(s=>s.label);
test('order by request date, with three different products',()=>{
  const rows=flow.pending(list('open').reverse());
  assert.equal(new Set(rows.map(x=>x.product.item)).size,3);
  assert.deepEqual(rows.map(x=>x.key),['charger','jacket','phone']);
  assert.deepEqual(rows.map(x=>flow.next(rows,x.key).key),['jacket','phone','charger']);
});
test('next return skips completed cases, respects a single item and stops when empty',()=>{
  const rows=list('open');
  for(let i=0;i<3;i++){
    next(rows[i],'refund','refunded',{value:R.total(rows[i])});
    const pending=flow.pending(rows);
    assert.equal(pending.length,2-i);
    assert.equal(flow.next(pending,rows[i].key)?.key,rows[i+1]?.key);
    if(i===1)assert.equal(flow.next(pending,'phone'),null);
  }
});
test('search by product, buyer, reason, order, case or tracking',()=>{
  const rows=list('open');
  for(const [q,id] of [['JACKET','jacket'],['nortHtrail26','jacket'],['14 81263 19042','charger'],['5814306721','charger'],['needed','phone'],['94000000','phone']]){
    assert.ok(rows.filter(x=>flow.match(x,q)).some(x=>x.key===id));
  }
  assert.equal(rows.filter(x=>flow.match(x,'no-such-name')).length,0);
});
test('all queue and single-case routes survive navigation',()=>{
  for(const [group] of flow.scenarios){
    const keys=group==='empty'?['empty']:flow.keys(group);
    for(const key of keys){
      const url=flow.address('https://example.test/?queue=stages&case=charger',group,key);
      assert.deepEqual(flow.route(url.searchParams),{key,group});
    }
  }
  assert.deepEqual(flow.route(new URLSearchParams('case=invalid')),{key:'charger',group:'open'});
});
test('every open case has just one current stage and no false completion',()=>{
  for(const k of keyset){
    const x=sample(k);if(!x)continue;
    const steps=flow.milestones(x);
    assert.equal(current(x).length,R.isClosed(x)?0:1);
    assert.ok(steps.every(s=>s.state!=='past'||s.when&&s.when<=x.now));
  }
});
test('stage list shows five distinct states in one queue',()=>{
  const mixed=flow.pending(list('stages'));
  assert.deepEqual(mixed.map(x=>x.stage),['label','review','transit','waiting','refund']);
  assert.equal(new Set(mixed.map(x=>x.product.item)).size,3);
});
test('only completed events have dates, scanning and receipt are separate',()=>{
  const x=sample('request');assert.deepEqual(current(x),['Requested']);
  next(x,'review','label');assert.deepEqual(current(x),['Return label']);
  next(x,'label','waiting',{...track,method:'Get an eBay label'});
  assert.deepEqual(current(x),['Buyer shipment']);
  assert.equal(flow.milestones(x)[1].when,x.labelAt);
  next(x,'advance','transit');assert.deepEqual(current(x),['In transit']);
  assert.equal(flow.milestones(x)[3].state,'future');
  next(x,'advance','refund');assert.deepEqual(current(x),['Refund']);
  assert.equal(flow.milestones(x)[3].when,x.receivedAt);
  next(x,'refund','refunded',{value:R.total(x)});
  assert.ok(flow.milestones(x).every(s=>s.state==='past'));
});
test('early partial or full refund does not fabricate a returned parcel',()=>{
  for(const k of ['charger','transit','replacement']){
    const x=sample(k);
    next(x,'refund','refunded',{value:R.total(x)});
    assert.ok(flow.milestones(x).every(s=>s.label!=='Received'&&s.state==='past'));
  }
  const x=sample('charger');
  next(x,'refund','offered',{value:550});assert.deepEqual(current(x),['Buyer reply']);
  next(x,'no','label');assert.deepEqual(current(x),['Return label']);
  next(x,'refund','offered',{value:525});next(x,'yes','refunded');
  assert.deepEqual(flow.milestones(x).map(s=>s.label),['Requested','Refund offer','Refunded']);
});
test('replacement has its own approval and dispatch steps',()=>{
  const x=sample('replacement');
  assert.deepEqual(current(x),['Approval']);
  next(x,'replace','ship');assert.deepEqual(current(x),['Ship item']);
  next(x,'ship','outbound',track);assert.deepEqual(current(x),['In transit']);
  next(x,'advance','replaced');assert.deepEqual(current(x),[]);
  assert.ok(flow.milestones(x).every(s=>s.state==='past'));
});
test('early refund retains a label already provided',()=>{
  const x=sample('phone');
  next(x,'refund','refunded',{value:R.total(x)});
  assert.deepEqual(flow.milestones(x).map(s=>s.label),['Requested','Return label','Refunded']);
});
const P=require('../returns-desk/preview.js');
test('a just-labelled return can play the shipment preview without re-entering Due Returns',()=>{
  const x=sample('charger'),other=sample('overdue'),player=P.createPlayback();
  next(x,'label','waiting',{...track,method:'Upload a label',file:'label.pdf',fee:485});
  const due=[other];
  player.toggle(x);
  assert.deepEqual(P.withCurrent([x],x),[x]);
  player.tick(P.withCurrent(due,x),P.duration,r=>next(r,'advance','transit'));
  assert.equal(x.stage,'transit');
  assert.equal(other.stage,'label');
  assert.deepEqual(due,[other]);
  assert.deepEqual(P.withCurrent([],null),[]);
});
const store=()=>({raw:null,getItem(){return this.raw},setItem(k,v){this.raw=v},removeItem(){this.raw=null}});
test('all step descriptions are readable and complete',()=>{
  for(const key of keyset){
    const x=sample(key);if(!x)continue;
    const h=P.context(x);assert.ok(h);assert.doesNotMatch(h,/undefined|null|invalid|unavailable/i);
  }
});
test('live tracking has a distinct queue and stable routes',()=>{
  assert.deepEqual(flow.route(new URLSearchParams('queue=live')),{group:'live',key:'jacket'});
  assert.equal(flow.keys('live').length,3);
  assert.equal(flow.route(new URLSearchParams('queue=constructor')).group,'open');
});
test('playback is opt-in and cannot act for a seller',()=>{
  for(const k of ['charger','request','refund','replacement','closed','overdue','multiple']){
    const x=sample(k),clock=P.createPlayback();
    clock.toggle(x);clock.tick([x],100000,()=>assert.fail());assert.equal(clock.read(x),undefined);
  }
});
test('timed pickup, pause, resume and stop at refund review',()=>{
  const rows=list('open'),x=rows[1],clock=P.createPlayback();
  const seen=[];
  function onScan(item){assert.equal(item,x);assert.equal(R.apply(item,'advance'),'');seen.push(item.stage)}
  clock.toggle(x);clock.tick(rows,2000,onScan);
  assert.equal(clock.read(x).left,P.duration-2000);
  clock.toggle(x);clock.tick(rows,P.duration*4,onScan);assert.equal(clock.read(x).left,P.duration-2000);
  clock.toggle(x);clock.tick(rows,P.duration-2000,onScan);assert.equal(x.stage,'transit');
  clock.tick(rows,P.duration,onScan);clock.tick(rows,90000,onScan);
  assert.deepEqual(seen,['transit','refund']);assert.equal(clock.read(x),undefined);
  assert.equal(x.refund,undefined);assert.equal(x.held,10455);
});
test('timed replacement delivery closes the shipment and nothing else',()=>{
  const x=sample('replacement');next(x,'replace','ship');next(x,'ship','outbound',track);
  const clock=P.createPlayback();clock.toggle(x);clock.tick([x],P.duration,it=>next(it,'advance','replaced'));
  assert.equal(clock.read(x),undefined);assert.equal(x.refund,undefined);
});
test('manual changes invalidate queued shipping events',()=>{
  const x=sample('phone'),clock=P.createPlayback();clock.toggle(x);next(x,'refund','offered',{value:550});
  clock.tick([x],P.duration,()=>assert.fail());assert.equal(clock.read(x),undefined);
});
test('refresh recovers confirmations and leaves other queues alone',()=>{
  const db=store(),book=P.makeJournal(db),x=book.restore('stages','request',now);
  assert.equal(book.apply('stages',x,'review',{},now),'');
  assert.equal(book.apply('stages',x,'label',{...track,method:'Upload a label',file:'private-user-file.png'},now+5),'');
  assert.doesNotMatch(db.raw,/private-user-file/);
  assert.equal(book.apply('stages',x,'advance',{},now+100),'');
  assert.equal(book.apply('stages',x,'advance',{},now+120),'');
  const fresh=P.makeJournal(db),y=fresh.restore('stages','request',now+125);
  assert.deepEqual(y.history,x.history);assert.equal(y.stage,'refund');
  assert.equal(fresh.restore('request','request',now).stage,'review');
  assert.equal(fresh.count(),1);fresh.reset();assert.equal(db.raw,null);
  assert.equal(P.makeJournal(db).restore('stages','request',now).stage,'review');
});
test('session records do not contain failed actions or duplicate events',()=>{
  const db=store(),book=P.makeJournal(db),x=book.restore('open','charger',now);
  assert.ok(book.apply('open',x,'refund',{value:-1},now));assert.equal(db.raw,null);
  assert.equal(book.apply('open',x,'message',{text:'Test message'},now),'');
  assert.equal(book.apply('open',x,'refund',{value:399,text:'Partial'},now),'');
  assert.equal(book.apply('open',x,'yes',{},now),'');
  const reloaded=P.makeJournal(db).restore('open','charger',now+200);
  assert.equal(reloaded.refund,399);assert.deepEqual(x.history,reloaded.history);
  assert.equal(flow.pending([reloaded,sample('jacket'),sample('phone')]).length,2);
});
test('blocked browser storage degrades to an in-memory preview',()=>{
  const book=P.makeJournal({getItem(){throw Error('disabled')}});
  const x=book.restore('open','charger',now);
  assert.equal(book.saved(),false);assert.equal(book.apply('open',x,'message',{text:'test'},now),'');
  assert.equal(x.history[0].body,'test');book.reset();assert.equal(book.count(),0);
});
test('bad session data is discarded without changing the seed',()=>{
  const db=store();db.raw=JSON.stringify([{id:'open/charger',base:now,changes:[{action:'ship',payload:{},at:now}]}]);
  const book=P.makeJournal(db);
  assert.equal(book.restore('open','charger',now).stage,'label');assert.equal(book.count(),0);
});
test('the live walkthrough always opens the case with tracking, including from the menu',()=>{
  assert.equal(flow.start('live',flow.pending(list('live'))),'jacket');
  assert.equal(flow.start('stages',flow.pending(list('stages'))),'charger');
  assert.equal(flow.start('empty',[]),'empty');
  assert.equal(flow.start('open',[sample('phone')]),'phone');
});
