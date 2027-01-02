'use strict';
const ReturnPreview=((data,flow)=>{
  const {date,usd,total}=data;
  const duration=12000;
  const moves=x=>!!x&&['waiting','transit','outbound'].includes(x.stage);
  const nextScan=x=>x.stage==='waiting'?'Pickup':'Delivery';
  function context(x){
    const after=Math.round((x.requested-x.delivered)/86400000);
    const summary={
      review:`${x.buyer} opened this return ${after} ${after===1?'day':'days'} after delivery.`,
      label:`Return approved. ${x.buyer} needs a shipping label.`,
      waiting:`Label shared. Waiting for ${x.carrier} to scan the package.`,
      transit:`${x.carrier} scanned the return on ${date(x.shippedAt)}. Delivery is pending.`,
      refund:`Received ${date(x.receivedAt)}. Check the item before refunding ${usd(total(x))}.`,
      replace:`${x.stock} units in stock. Check the buyer’s photo before deciding.`,
      ship:'One unit reserved. Add the carrier and tracking number when it ships.',
      outbound:`${x.carrier} is delivering the replacement to ${x.buyer}.`,
      replaced:'The buyer received the replacement. No further action is needed.',
      refunded:`${usd(x.refund)} refunded to ${x.buyer}. This case is closed.`,
      offered:`You offered ${usd(x.offer)}. The case stays open until the buyer responds.`,
      issue:'Your report is under review. No refund has been issued.'
    };
    return summary[x.stage]||'';
  }
  // Only confirmed commands are replayed. Never persist a file, a draft or untrusted markup.
  function record(action,p={}){
    if(['issue','message'].includes(action))return {text:String(p.text||'').trim().slice(0,1000)};
    if(action==='refund')return {value:p.value,text:String(p.text||'').trim().slice(0,500)};
    if(action==='label'||action==='ship'){
      const shipping={carrier:p.carrier,tracking:String(p.tracking||'').trim().slice(0,46)};
      if(action==='label')Object.assign(shipping,{method:p.method,fee:Number.isSafeInteger(p.fee)?p.fee:null,file:p.file?'sample.pdf':''});
      return shipping;
    }
    return {};
  }
  function makeJournal(storage,section='returns'){
    const storeKey='sourcefy.returns.v3.sandbox.'+section;
    let log=new Map(),persistent=!!storage;
    try{
      const entries=JSON.parse(storage?.getItem(storeKey)||'[]');
      if(Array.isArray(entries))for(const row of entries){
        if(!row||typeof row.id!=='string'||!Number.isFinite(row.base)||!Array.isArray(row.changes)||!row.changes.length)continue;
        const [scope,key]=row.id.split('/');
        if(flow.scenarios.some(s=>s[0]===scope)&&flow.keys(scope).includes(key))log.set(row.id,row);
      }
    }catch{persistent=false}
    function save(){
      if(!persistent)return;
      try{
        if(log.size)storage.setItem(storeKey,JSON.stringify([...log.values()]));
        else storage.removeItem(storeKey);
      }catch{
        persistent=false;
        try{storage.removeItem(storeKey)}catch{}
      }
    }
    function restore(scope,key,now=Date.now()){
      const id=scope+'/'+key,entry=log.get(id);
      const x=data.seed(key,entry?.base??now);
      if(!x)return null;
      if(entry){
        try{
          for(const ev of entry.changes){
            if(!ev||typeof ev.action!=='string'||!Number.isSafeInteger(ev.at)||!Number.isFinite(new Date(ev.at).getTime()))throw Error();
            x.now=Math.max(x.now,ev.at);
            if(data.apply(x,ev.action,record(ev.action,ev.payload)))throw Error();
          }
          x.now=Math.max(x.now,now);
        }catch{
          log.delete(id);save();return data.seed(key,now);
        }
      }
      return x;
    }
    function apply(scope,x,action,raw={},at=Date.now()){
      const id=scope+'/'+x.key;
      const entry=log.get(id)||{id,base:x.now,changes:[]};
      const before=x.now;
      x.now=Math.max(before,at);
      const problem=data.apply(x,action,raw);
      if(problem){x.now=before;return problem}
      entry.changes.push({action,payload:record(action,raw),at});
      log.set(id,entry);save();return '';
    }
    return {restore,apply,saved:()=>persistent,count:()=>log.size,reset(){log.clear();save()}};
  }
  // The demo advances carrier events only. Messages, decisions and refunds always need an explicit action.
  function createPlayback(){
    const jobs=new Map();
    function toggle(x){
      if(!moves(x))return;
      const old=jobs.get(x);
      if(old&&old.stage===x.stage){old.running=!old.running;return}
      jobs.set(x,{stage:x.stage,left:duration,running:true});
    }
    function read(x){
      const job=jobs.get(x);
      if(job&&(!moves(x)||x.stage!==job.stage))jobs.delete(x);
      return jobs.get(x);
    }
    function tick(visible,elapsed,onScan){
      if(!Number.isFinite(elapsed)||elapsed<=0)return;
      for(const x of visible){
        const job=read(x);if(!job?.running)continue;
        job.left-=elapsed;
        if(job.left>0)continue;
        jobs.delete(x);onScan(x);
        if(moves(x)&&job.stage!==x.stage)toggle(x);
      }
    }
    return {toggle,read,tick,clear:x=>jobs.delete(x),reset:()=>jobs.clear()};
  }
  const withCurrent=(rows,x)=>moves(x)&&!rows.includes(x)?[...rows,x]:rows;
  return {context,moves,nextScan,duration,makeJournal,createPlayback,withCurrent};
})(typeof module!=='undefined'?require('./cases.js'):Returns,typeof module!=='undefined'?require('./flow.js'):ReturnFlow);
if(typeof module!=='undefined')module.exports=ReturnPreview;
