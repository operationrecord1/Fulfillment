const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const M=require('../store-plans.js');
const {create}=require('../sandbox-seller-hub.js');
const {createSource}=require('../seller-hub.js');
const start=()=>M.simulation(null,'2026-12-31');
const change=(s,id,term)=>s.send({type:'change',id,term});
const next=s=>s.send({type:'advance'});
const noop=()=>{},current=()=>true;

test('all five plans support yearly, with four monthly choices and accurate fixed-price costs',()=>{
  assert.deepEqual(M.plans.map(p=>p.name),['Starter','Basic','Premium','Anchor','Enterprise']);
  for(const p of M.plans){
    assert.equal(M.estimate(p,'annual',0).total,Math.round(p.annual*100));
    assert.equal(M.estimate(p,'annual',p.limit).extra,0);
    assert.equal(M.estimate(p,'annual',p.limit+2).overage,Math.round(p.extra*200));
    assert.equal(!!M.estimate(p,'monthly',0),p.name!=='Enterprise');
  }
  assert.equal(M.estimate(M.byId('PREMIUM'),'monthly',10010).total,7595);
  assert.equal(M.estimate(M.byId('BASIC'),'annual',-1),null);
  assert.equal(M.estimate(M.byId('BASIC'),'annual',1.8),null);
  assert.equal(M.estimate(M.byId('BASIC'),'annual',10000001),null);
});

test('review is pure, yearly to monthly is scheduled, then the next period bills only simulated amounts',()=>{
  const sim=start(),before=structuredClone(sim.read());
  const q=M.quote(sim.read(),'PREMIUM','monthly');
  assert.deepEqual(sim.read(),before);
  assert.equal(q.date,'2027-01-01');assert.equal(q.months,9);assert.equal(q.fee,17985);
  change(sim,'PREMIUM','monthly');
  assert.equal(sim.read().active.term,'annual');
  assert.throws(()=>change(sim,'BASIC','annual'),/No change/);
  assert.equal(sim.read().ledger.length,1);
  next(sim);
  assert.equal(sim.read().active.term,'monthly');assert.equal(sim.read().active.renewal,'2027-02-01');
  assert.deepEqual(sim.read().ledger.map(x=>x.amount),[7495,17985,5995]);
  next(sim);assert.equal(sim.read().active.renewal,'2027-03-01');
  assert.equal(sim.read().ledger.filter(x=>x.amount===17985).length,1);
});

test('all tiers are selectable, upgrades apply now and downgrades apply to the next calendar month',()=>{
  for(const p of M.plans)for(const term of ['annual','monthly']){
    const s=start();
    if(!p[term]){assert.throws(()=>change(s,p.id,term),/Invalid/);continue;}
    if(p.id==='PREMIUM'&&term==='annual'){assert.throws(()=>change(s,p.id,term),/No change/);continue;}
    change(s,p.id,term);
    if(['HOBBY','BASIC','PREMIUM'].includes(p.id)){assert.ok(s.read().pending);next(s);}
    else{
      assert.equal(s.read().pending,null);
      assert.ok(s.read().ledger[1].amount<0);
      assert.equal(s.read().ledger.length,3);
    }
    assert.equal(s.read().active.id,p.id);
    assert.equal(s.read().active.term,term);
  }
});

test('mid-month upgrade prorates credit and charge in cents, with no early fee even on a monthly upgrade',()=>{
  const s=M.simulation(null,'2028-02-15');
  const q=M.quote(s.read(),'ANCHOR','monthly');
  assert.equal(q.remaining,15);assert.equal(q.days,29);
  assert.equal(q.credit,Math.round(5995*15/29));assert.equal(q.charge,Math.round(34995*15/29));
  assert.equal(q.fee,0);assert.equal(q.immediate,true);
  change(s,'ANCHOR','monthly');
  assert.equal(s.read().active.renewal,'2028-04-01');
  const monthly=M.quote(s.read(),'ANCHOR','annual');
  assert.equal(monthly.immediate,true);assert.equal(monthly.fee,0);
  assert.equal(monthly.target.renewal,'2029-03-01');
});

test('annual last month and monthly cancellation, undo and subsequent signup obey their own terms',()=>{
  const s=start();
  s.send({type:'cancel'});assert.equal(s.read().pending.fee,17985);
  s.send({type:'undo'});assert.equal(s.read().pending,null);
  for(let n=0;n<9;n++)next(s);
  s.send({type:'cancel'});assert.equal(s.read().pending.fee,0);
  next(s);assert.equal(s.read().active,null);
  change(s,'HOBBY','monthly');s.send({type:'cancel'});
  assert.equal(s.read().pending.fee,0);
  assert.equal(s.read().pending.date,'2027-12-01');
  next(s);assert.equal(s.read().active.id,'HOBBY');
  next(s);assert.equal(s.read().active,null);
  assert.throws(()=>s.send({type:'cancel'}),/No change/);
  change(s,'SUPERANCHOR','annual');assert.equal(s.read().active.id,'SUPERANCHOR');
});

test('sandbox choices survive a tab reload, bad IDs are rejected and reset clears only the simulation',()=>{
  const db=new Map([['unrelated','preserved']]);
  const storage={setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)};
  const sim=M.simulation(storage,'2026-12-31');
  change(sim,'BASIC','annual');sim.send({type:'volume',value:32000});sim.send({type:'goal',value:4600});
  const loaded=M.simulation(storage,'2027-01-08');
  assert.deepEqual(loaded.read(),sim.read());
  assert.throws(()=>change(loaded,'UNKNOWN','annual'),/Invalid/);
  assert.equal(db.size,2);
  loaded.send({type:'reset'});
  assert.equal(db.get('unrelated'),'preserved');
  assert.equal(loaded.read().pending,null);assert.equal(loaded.read().active.id,'PREMIUM');
  assert.equal(M.simulation({getItem:()=>'{invalid'}).read().active.id,'PREMIUM');
  assert.equal(M.simulation({getItem:()=>JSON.stringify({seed:'2026-12-31',events:[{type:'change',id:'<script>',term:'annual'}]})}).read().active.id,'PREMIUM');
});

test('simulated payment ledger, reports, inventory and holds work without a connection',async()=>{
  const side=create(null,'2026-12-31');
  const range={from:'2026-12-01',to:'2026-12-31'};
  const before=await side.funds();
  change(side.simulation,'ANCHOR','annual');
  assert.equal((await side.subscription()).plan.level,'ANCHOR');
  assert.notEqual((await side.funds()).available.value,before.available.value);
  const transactions=await side.records('transactions',range,noop,current);
  assert.match(transactions.rows[0].type,/Prorated/);assert.equal(transactions.rows[1].entry,'CREDIT');
  assert.equal((await side.records('holds',null)).rows.length,2);
  assert.equal((await side.records('orders',range)).total,62);
  assert.equal((await side.records('traffic',range)).rows.length,31);
  assert.equal((await side.records('listings',null,noop,current,'TEST-10100')).total,1);
  assert.equal((await side.exportAll('listings',null,noop,current)).rows.length,(await side.overview()).counts.ACTIVE);
  await side.saveGoal('sandbox.seller',2000);assert.equal((await side.overview()).goal,2000);
  assert.doesNotMatch(fs.readFileSync('sandbox-seller-hub.js','utf8'),/fetch\(|\.rpc\(|\.invoke\(|https?:\/\//);
  assert.doesNotMatch(fs.readFileSync('store-plans.js','utf8'),/fetch\(|\.rpc\(|\.invoke\(/);
});

test('subscription checks deduplicate, reuse fresh Store results and avoid billing reads until requested',async()=>{
  const calls=[];
  const client={functions:{invoke:async(_name,{body})=>{
    calls.push(body.action);
    return {data:{plan:{level:'BASIC',unit:'MONTH',duration:12},subscribed:true,store:{name:'shop'}}};
  }},rpc:async(name,args)=>{calls.push(name);assert.deepEqual(args,{target:'shop'});return {data:{rows:[]}};}};
  const source=createSource(client,'shop');
  await Promise.all([source.store(),source.subscription(),source.subscription()]);
  assert.deepEqual(calls,['store']);
  source.invalidate('subscription','billing');
  await Promise.all([source.subscription(),source.subscription()]);
  assert.deepEqual(calls,['store','subscription']);
  await Promise.all([source.billing(),source.billing()]);
  assert.deepEqual(calls,['store','subscription','seller_hub_billing']);
  const next=createSource(client,'shop');
  await next.subscription();await next.store();
  assert.deepEqual(calls.slice(-2),['subscription','profile']);
});

test('the sandbox uses a dedicated adapter and nested tab, and does not pass through a production client',()=>{
  const shell=fs.readFileSync('sandbox-workspace.js','utf8');
  assert.match(shell,/'messages','seller-hub','settings'/);
  assert.match(shell,/window\.SellerHub\.mountSandbox\(\{page:hubPanel,tab,navigateWorkspace\}\)/);
  assert.match(shell,/id!=='seller-hub'&&!live/);
  const hub=fs.readFileSync('seller-hub.js','utf8');
  assert.match(hub,/sandbox\?'#workspace\/sandbox\/seller-hub':'#workspace\/seller-hub'/);
  const index=fs.readFileSync('index.html','utf8');
  for(const f of ['store-plans.js','sandbox-seller-hub.js','seller-subscriptions.js']){
    assert.ok(index.indexOf('src="'+f+'?v=')>=0);
    assert.ok(index.indexOf('src="'+f+'?v=')<index.indexOf('src="seller-hub.js?v='));
  }
});
