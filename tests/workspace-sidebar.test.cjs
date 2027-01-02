'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const dashboard=fs.readFileSync(path.join(__dirname,'..','commerce-dashboard.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function fixture(){
 const window=new EventTarget(),document=new EventTarget(),requests=[];
 const later=new Set(),cycles=new Set();
 const payload={rows:[],out:{},failed:[],partial:[]};
 const client={
  async rpc(name,args){
   assert.equal(name,'sourcefy_attention');requests.push([name,args.target]);
   return {data:{rows:payload.rows}};
  },
  functions:{async invoke(name,args){
   assert.equal(name,'sourcefy-attention');
   assert.deepEqual(Object.keys(args.body),['store_id']);
   requests.push([name,args.body.store_id]);return {data:payload};
  }}
 };
 const ctx={window,document,AbortController,queueMicrotask,SourcefyOfferClock:{serverOffset:()=>0},
  setTimeout:fn=>{later.add(fn);return fn},clearTimeout:fn=>later.delete(fn),
  setInterval:fn=>{cycles.add(fn);return fn},clearInterval:fn=>cycles.delete(fn)};
 vm.runInNewContext(dashboard,ctx);
 const subscribe=fn=>window.CommerceDashboard.subscribe(client,'shop',fn);
 const signal=id=>window.dispatchEvent(Object.assign(new Event('sourcefy-attention'),{detail:id}));
 const flush=async()=>{for(const fn of later)fn();later.clear();await tick()};
 return {subscribe,payload,signal,flush,requests,cycles,document,window};
}
test('the live menu splits tasks without duplicating shipments or open returns',async()=>{
 const f=fixture();
 f.payload.rows=[
  {k:0,status:'NOT_STARTED',due:new Date(Date.now()+3600000).toISOString()},
  {k:0,status:'IN_PROGRESS',due:new Date().toISOString()},
  {k:0,status:'NOT_STARTED'},
  {k:2,status:'RETURN_REQUESTED'},{k:2,status:'RETURN_LABEL_REQUIRED'},{k:4},{k:3},{k:1}
 ];
 f.payload.out={5:[{}],6:[{}],7:[{},{}],8:[{},{}],9:[{}],10:[{}]};
 f.payload.partial=[8];let state;
 const stop=f.subscribe(info=>state=info);
 await tick();
 assert.equal(state.messageCount,2);
 const counts=Object.fromEntries(state.entries.map(t=>[t.route,t.count]));
 assert.deepEqual(counts,{'return-requests':1,'due-returns':1,refunds:1,'due-tracking':1,shipping:2,
  'buyer-offers':2,disputes:1,inquiries:1,cancellations:1,issues:1});
 assert.equal(state.entries.find(e=>e.key===8).partial,true);
 assert.equal(state.entries.reduce((n,t)=>n+t.count,0),12);
 stop();
});
test('label deadlines, shipped returns and older closed records stay in their proper queues',async()=>{
 const f=fixture();
 f.payload.rows=[
  {k:2,status:'RETURN_LABEL_PENDING',returnInfo:{status:'WAITING_FOR_RETURN_LABEL'}},
  {k:2,status:'ITEM_READY_TO_SHIP',returnInfo:{status:'READY_FOR_SHIPPING',actions:['SELLER_MARK_AS_RECEIVED']}},
  {k:2,status:'ITEM_READY_TO_SHIP',returnInfo:{status:'READY_FOR_SHIPPING'}},
  {k:2,status:'CLOSED'},{k:2,status:'REPLACEMENT_CLOSED'},{k:2,status:'ITEM_DELIVERED',returnInfo:{status:'CLOSED'}}
 ];
 let state;
 const stop=f.subscribe(info=>state=info);await tick();
 const counts=()=>Object.fromEntries(state.entries.map(t=>[t.route,t.count]));
 assert.deepEqual(counts(),{'return-requests':2,'due-returns':1});
 f.payload.rows[0]={k:2,status:'ITEM_READY_TO_SHIP'};
 f.signal('shop');await f.flush();
 assert.deepEqual(counts(),{returns:3});stop();
});
test('empty and unavailable categories produce no phantom rows',async()=>{
 const f=fixture();
 f.payload.out={5:[],6:[{}],7:[{}],8:[{}]};f.payload.failed=[6,7,8];
 let state;
 const stop=f.subscribe(info=>state=info);await tick();
 assert.equal(state.entries.length,0);
 assert.equal(state.messageCount,0);
 stop();
});
test('one store refresh is shared, debounced and detached on leaving the live workspace',async()=>{
 const f=fixture();let a,b;
 const stopA=f.subscribe(info=>a=info),stopB=f.subscribe(info=>b=info);
 await tick();
 assert.deepEqual(f.requests,[['sourcefy_attention','shop'],['sourcefy-attention','shop']]);
 f.signal('another-shop');await f.flush();assert.equal(f.requests.length,2);
 f.payload.rows=[{k:4}];
 f.signal('shop');f.signal('shop');await f.flush();
 assert.equal(f.requests.length,3);
 assert.equal(a.entries[0].route,'refunds');assert.equal(b.entries[0].count,1);
 stopA();stopB();
 f.signal('shop');f.window.dispatchEvent(new Event('focus'));await f.flush();
 assert.equal(f.requests.length,3);assert.equal(f.cycles.size,0);
});
test('background tabs defer the initial fetch and do not read data after immediate disposal',async()=>{
 const f=fixture();f.document.hidden=true;
 const stop=f.subscribe(()=>{});await tick();
 assert.equal(f.requests.length,0);f.document.hidden=false;
 f.document.dispatchEvent(new Event('visibilitychange'));await tick();
 assert.equal(f.requests.length,2);stop();
 const second=fixture();second.subscribe(()=>{})();await tick();
 assert.equal(second.requests.length,0);
});
