const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {state,markup,paint,now:clockNow,serverOffset,deadline}=require('./offer-clock.js');
const now=Date.UTC(2026,11,24,20,0,0);
const second=1000,minute=second*60,hour=minute*60;
const sample=ms=>state(now+ms,now);

test('The eBay deadline survives frame loads, clock changes and repeated syncs',t=>{
 const start=now+4*hour;
 const dashboard={timeOrigin:now-2000,now:()=>2000};
 const desk={timeOrigin:now+1000,now:()=>40000};
 const offer={expires:new Date(start+2*minute).toISOString(),offset:serverOffset(start,clockNow(dashboard))};
 const end=deadline(offer);
 assert.equal(end,now+2*minute);
 for(const jump of [3*hour,-3*hour]){
  const wall=t.mock.method(Date,'now',()=>now+jump);
  assert.equal(state(end,clockNow(desk)).label,'1m 19s left');
  wall.mock.restore();
 }
 const resync=serverOffset(start+41000,clockNow(desk));
 assert.equal(deadline({...offer,offset:resync}),end);
 assert.equal(state(end,end).label,'Expired');
});

test('Each eBay expiry is authoritative, including short, extended and missing values',()=>{
 const offset=serverOffset(now,now-3*hour);
 const read=expires=>state(deadline({expires,offset}),now-3*hour);
 for(const ms of [0,12345,90*minute,30*hour]){
  assert.deepEqual(read(new Date(now+ms).toISOString()),sample(ms));
 }
 for(const expires of [null,undefined,'','unavailable',0]){
  assert.equal(read(expires).label,'Expiry Unavailable');
  assert.equal(read(expires).active,false);
 }
 assert.equal(deadline({expires:new Date(now).toISOString(),offset:serverOffset(null,now)}),now);
});

test('The six offer milestones match the sandbox preview',()=>{
 for(const [ms,label,tone] of [
  [24*hour,'24h 00m left','open'],[6*hour,'6h 00m left','watch'],
  [2*hour,'2h 00m left','soon'],[15*minute,'15m 00s left','last'],
  [minute,'1m 00s left','last'],[0,'Expired','idle']
 ]){
  const view=sample(ms);
  assert.deepEqual(view,{label,tone,active:ms>0});
  for(const compact of [false,true]){
   const html=markup(view,compact);
   assert.ok(html.includes(label));
   assert.ok(html.includes(`data-tone="${tone}"`));
   assert.equal(html.includes('data-compact'),compact);
  }
 }
});

test('Colour changes at the exact deadline boundary, independent of rounding',()=>{
 for(const [ms,before,after] of [
  [6*hour,'open','watch'],[2*hour,'watch','soon'],[15*minute,'soon','last'],[0,'last','idle']
 ]){
  assert.equal(sample(ms+1).tone,before);
  assert.equal(sample(ms).tone,after);
  assert.equal(sample(ms-1).tone,after);
 }
 assert.equal(sample(119*minute+10*second).tone,'soon');
 assert.equal(sample(45*minute).label,'45m left');
 assert.equal(sample(15*minute-second).label,'14m 59s left');
 assert.equal(sample(minute-second).label,'59s left');
 assert.equal(sample(1).label,'1s left');
 assert.equal(sample(-1).label,'Expired');
});

test('Expired, declined, accepted and missing dates never become actionable',()=>{
 for(const value of [NaN,null,undefined,Infinity,'']){
  const view=state(value,now);
  assert.equal(view.active,false);
  assert.equal(view.label,'Expiry Unavailable');
 }
 for(const status of ['Expired','Waiting for Buyer','Accepted on eBay','Declined','Expiry Unavailable']){
  assert.equal(state(now+hour,now,status).active,false);
  assert.equal(state(now-1,now,status).label,status);
 }
 assert.ok(!markup(state(now,now,'<b>text</b>')).includes('<b>'));
});

test('A tab resuming, simultaneous buyers and a replacement use their own deadlines',()=>{
 const deadlines=[now+second,now+10*minute,now+6*hour];
 assert.deepEqual(deadlines.map(t=>state(t,now+1000).label),['Expired','9m 59s left','6h 00m left']);
 assert.deepEqual(deadlines.map(t=>state(t,now+4*hour).tone),['idle','idle','soon']);
 assert.equal(state(now+24*hour,now).tone,'open');
 assert.equal(state(now+24*hour,now+24*hour).active,false);
});

test('Clock paint updates only changed text and colours in place',()=>{
 const label={textContent:'2h 01m left'};
 const face={dataset:{tone:'watch'},querySelector:()=>label};
 paint(face,sample(2*hour));
 assert.equal(face.dataset.tone,'soon');
 assert.equal(label.textContent,'2h 00m left');
 paint(face,sample(0));
 assert.equal(face.dataset.tone,'idle');
 assert.equal(label.textContent,'Expired');
});

test('Each colour uses the approved ink, background and border',()=>{
 const css=fs.readFileSync(path.join(__dirname,'offer-clock.css'),'utf8');
 for(const [name,ink,paper,line] of [
  ['open','394650','f5f7f8','e9edf0'],['watch','87500c','fff7e7','f7e7c3'],
  ['soon','aa3541','fff0f1','fad4d7'],['last','a52232','ffe3e6','f5b9c0'],
  ['idle','596570','f6f7f8','e5e8eb']
 ]){
  const start=css.indexOf(name==='open'?'.sf-offer-clock {':`[data-tone="${name}"]`);
  assert.ok(start>=0);
  const block=css.slice(start,css.indexOf('}',start));
  assert.ok(block.includes('--clock-ink: #'+ink));
  assert.ok(block.includes('--clock-paper: #'+paper));
  assert.ok(block.includes('--clock-line: #'+line));
 }
});
