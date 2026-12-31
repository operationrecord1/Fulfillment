(function(root){
  'use strict';
  // Official US references: https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4809
  // https://pages.ebay.com/stores/subscriptionterms.html (sections 5 through 9).
  // These are comparison rates, never proof of a particular seller's charge.
  // US base rates and fixed-price allowances from eBay's Store plan comparison.
  // The Account API supplies the active level and term. eBay owns the final quote and confirmation.
  const plans=[
    {id:'HOBBY',name:'Starter',annual:4.95,monthly:7.95,limit:250,extra:.30},
    {id:'BASIC',name:'Basic',annual:21.95,monthly:27.95,limit:1000,extra:.25},
    {id:'PREMIUM',name:'Premium',annual:59.95,monthly:74.95,limit:10000,extra:.10},
    {id:'ANCHOR',name:'Anchor',annual:299.95,monthly:349.95,limit:25000,extra:.05},
    {id:'SUPERANCHOR',name:'Enterprise',annual:2999.95,monthly:null,limit:100000,extra:.05}
  ];
  plans.forEach(Object.freeze);
  Object.freeze(plans);
  const byId=id=>plans.find(p=>p.id===id);
  const cents=price=>Math.round(price*100);
  const iso=date=>date.toISOString().slice(0,10);
  const nextMonth=(day,count=1)=>iso(new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7)-1+count,1)));
  const monthDistance=(a,b)=>(+b.slice(0,4)- +a.slice(0,4))*12 + +b.slice(5,7)- +a.slice(5,7);
  const dayBefore=day=>iso(new Date(Date.parse(day)-86400000));
  const termName=term=>term==='annual'?'Yearly':'Monthly';
  const priceFor=sub=>sub?byId(sub.id)?.[sub.term]??null:null;
  function estimate(plan,term,volume){
    if(!plans.includes(plan)||!['annual','monthly'].includes(term)||plan[term]==null||
      !Number.isInteger(volume)||volume<0||volume>10000000)return null;
    const extra=Math.max(0,volume-plan.limit);
    const overage=extra*cents(plan.extra);
    return {extra,overage,total:cents(plan[term])+overage};
  }
  function makeSubscription(id,term,date,fullMonth=false){
    if(!['annual','monthly'].includes(term)||byId(id)?.[term]==null)throw new Error('Invalid plan or term');
    const first=nextMonth(date,fullMonth?0:1);
    return {id,term,start:date,minimum:nextMonth(first),renewal:nextMonth(first,term==='annual'?12:1)};
  }
  function changeType(active,id,term){
    if(!active)return id?'subscribe':'same';
    if(!id)return 'cancel';
    if(active.id!==id)return plans.indexOf(byId(id))>plans.indexOf(byId(active.id))?'upgrade':'downgrade';
    return active.term===term?'same':term==='annual'?'yearly':'monthly';
  }
  // All estimates are integer US cents. A first partial month is followed by full billing months.
  function quote(state,id,term){
    const {day,active}=state;
    const change=changeType(active,id,term);
    if(change==='same'||state.pending)throw new Error('No change available');
    const immediate=['upgrade','subscribe','yearly'].includes(change);
    const first=nextMonth(day);
    const date=immediate?day:active.term==='monthly'&&active.minimum>first?active.minimum:first;
    const target=id?makeSubscription(id,term,date,!immediate):null;
    const days=+dayBefore(first).slice(8,10);
    const remaining=days-Number(day.slice(8,10))+1;
    const portion=sub=>Math.round(cents(priceFor(sub))*remaining/days);
    const credit=immediate&&active?portion(active):0;
    const charge=immediate?portion(target):0;
    const months=!immediate&&active.term==='annual'?Math.max(0,monthDistance(first,active.renewal)):0;
    const fee=months?Math.round(cents(priceFor(active))*months/3):0;
    return {change,immediate,date,target,credit,charge,months,fee,net:charge-credit,days,remaining};
  }
  function initial(day){
    const first=nextMonth(day,-3).slice(0,8)+'05';
    const active=makeSubscription('PREMIUM','annual',first);
    return {day,active,pending:null,ledger:[{day:nextMonth(day,0),label:'Premium Store · Yearly',amount:cents(priceFor(active))}],goal:6000,volume:5000};
  }
  function apply(state,event){
    const {active,day,pending}=state;
    const name=sub=>byId(sub.id).name+' Store · '+termName(sub.term);
    const record=(date,label,amount)=>state.ledger.unshift({day:date,label,amount});
    switch(event.type){
      case 'change':
      case 'cancel': {
        if(event.type==='change'&&!byId(event.id))throw new Error('Invalid plan');
        const q=quote(state,event.type==='cancel'?null:event.id,event.term);
        if(!q.immediate)state.pending=q;
        else{
          if(q.credit)record(day,'Unused time · '+name(active),-q.credit);
          record(day,'Prorated · '+name(q.target),q.charge);
          state.active=q.target;
        }
        break;
      }
      case 'undo':
        if(!pending)throw new Error('Nothing scheduled');
        state.pending=null;
        break;
      case 'advance':
        state.day=nextMonth(day);
        if(pending&&state.day>=pending.date){
          if(pending.fee)record(state.day,'Estimated early termination fee',pending.fee);
          state.active=pending.target;
          state.pending=null;
        }
        if(state.active){
          const sub=state.active;
          if(state.day>=sub.renewal)sub.renewal=nextMonth(sub.renewal,sub.term==='annual'?12:1);
          record(state.day,name(sub),cents(priceFor(sub)));
        }
        break;
      default: throw new Error('Unsupported simulation event');
    }
    state.ledger=state.ledger.slice(0,36);
    return state;
  }
  const key='sourcefy:sandbox:seller-hub:v1';
  const quantity=(v,min)=>Number.isInteger(v)&&v>=min&&v<=10000000;
  function simulation(storage,today=iso(new Date())){
    // Only replay validated, non-sensitive test selections. Do not persist live API payloads.
    let seed=today,events=[],state=initial(today);
    try{
      const saved=JSON.parse(storage?.getItem(key)||'null');
      if(saved&&typeof saved.seed==='string'&&/^\d{4}-\d\d-\d\d$/.test(saved.seed)&&
          iso(new Date(saved.seed))===saved.seed&&Array.isArray(saved.events)&&saved.events.length<=500){
        const draft=initial(saved.seed);
        for(const e of saved.events)apply(draft,e);
        if(saved.goal===null||quantity(saved.goal,1))draft.goal=saved.goal;
        if(quantity(saved.volume,0))draft.volume=saved.volume;
        seed=saved.seed;events=saved.events;state=draft;
      }
    }catch{/* A stale or blocked storage entry must never prevent use. */}
    function persist(){
      try{storage?.setItem(key,JSON.stringify({seed,events,goal:state.goal,volume:state.volume}));}catch{}
    }
    return {
      read:()=>state,
      send(event){
        if(event.type==='reset'){
          seed=today;events=[];state=initial(seed);
        }else if(event.type==='goal'&&(event.value===null||quantity(event.value,1)))state.goal=event.value;
        else if(event.type==='volume'&&quantity(event.value,0))state.volume=event.value;
        else{
          if(events.length>=500)throw new Error('Reset the simulation to continue.');
          const e={type:event.type,id:event.id,term:event.term};
          apply(state,e);events.push(e);
        }
        persist();
        return state;
      }
    };
  }
  const api={plans,byId,estimate,termName,nextMonth,dayBefore,priceFor,changeType,quote,simulation};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.StorePlans=api;
})(typeof window==='undefined'?globalThis:window);
