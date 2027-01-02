'use strict';
const ReturnFlow=(function(data){
  const {date,states,deadlines,isClosed,samples,needsAction}=data;
  // The multi-product demo and the walkthrough use separate case instances.
  const groups={
    due:['charger'],
    labels:['charger','multiple','overdue'],
    requests:['jacket','phone'],
    open:['charger','jacket','phone'],
    live:['jacket','charger','phone'],
    stages:['charger','request','phone','transit','refund']
  };
  const scenarios=[
    ['due','Return label due','A single return awaiting a shipping label','label'],
    ['labels','Multiple labels due','Three products with different deadlines','label'],
    ['requests','Awaiting buyer shipment','Two products ready to ship','truck'],
    ['open','Multiple products','Three open returns, one product at a time','cases'],
    ['live','Live tracking preview','See a sample scan every 12 seconds, then review the refund','play'],
    ['stages','Different return stages','Five cases from a new request to a refund due','preview'],
    ...samples.filter(([key])=>key!=='charger')
  ];
  const single=new Set(scenarios.filter(([key])=>!Object.hasOwn(groups,key)).map(([key])=>key));
  function route(params){
    let key=params.get('case');
    let group=Object.hasOwn(groups,params.get('queue'))?params.get('queue'):'open';
    if(key==='stages'){group='stages';key=null}
    if(groups[group].includes(key))return {group,key};
    if(single.has(key))return {group:key,key};
    if(groups.open.includes(key))return {group:'open',key};
    return {group,key:groups[group][0]};
  }
  function address(url,group,key){
    const dest=new URL(url);
    if(group!=='open'&&Object.hasOwn(groups,group))dest.searchParams.set('queue',group);else dest.searchParams.delete('queue');
    if(key===groups[group]?.[0])dest.searchParams.delete('case');else dest.searchParams.set('case',key);
    return dest;
  }
  const keys=group=>groups[group] || (group==='empty'?[]:[group]);
  function pending(rows){
    return rows.filter(x=>x&&!isClosed(x)).sort((a,b)=>b.requested-a.requested||a.id.localeCompare(b.id));
  }
  // Identical to the offer desk. Only open rows participate in the cycle.
  function next(rows,key){
    const index=rows.findIndex(row=>row.key===key);
    if(!rows.length||(rows.length===1&&index===0))return null;
    return rows[(index+1)%rows.length];
  }
  function match(row,query){
    const normalize=v=>String(v??'').toLowerCase().replace(/[\s.,_-]/g,'');
    const q=normalize(query);
    return [row.product.title,row.product.short,row.buyer,row.order,row.id,row.product.sku,
      row.product.item,row.tracking,row.reason,states[row.stage][1],deadlines(row).label].some(v=>normalize(v).includes(q));
  }
  function milestones(x){
    const output=[];
    const stage=x.stage,finished=isClosed(x);
    const add=(title,short,ic,note,when,active=false,caption='')=>{
      const state=active?'current':when?'past':'future';
      output.push({label:title,short,ic,note,when,state,caption:caption||(when?date(when):'')});
    };
    const due=needsAction(x)?deadlines(x).label.replace(/^(Respond|Refund|Ship) by /,'Due ').replace(/^(Respond|Refund|Ship) today/,'Due today').replace(/^Overdue since .*/,'Overdue'):'';
    add('Requested','Requested','return',x.buyer+' requested a '+(x.flow==='replace'?'replacement':'return')+'. '+x.reason+'.',x.requested,stage==='review');
    if(stage==='offered'||stage==='refunded'&&!x.receivedAt&&!x.shippedAt){
      if(x.labelAt)add('Return label','Label','label','A '+x.carrier+' label was provided to the buyer.',x.labelAt);
      if(x.offer)add('Refund offer','Offer','chat','You offered '+data.usd(x.offer)+' for the buyer to keep the item.',x.offeredAt);
      if(stage==='offered')add('Buyer reply','Reply','chat','The buyer can accept or decline your offer.',null,true,'Waiting');
      else add('Refunded','Refund','refund','The buyer received '+data.usd(x.refund)+' and can keep the item.',x.closedAt);
      return output;
    }
    if(x.flow==='replace'){
      add(x.approvedAt?'Approved':'Approval','Approval','note',x.approvedAt?'You reserved a replacement.':'Confirm an identical unit is in stock.',x.approvedAt,stage==='replace',stage==='replace'?due:'');
      add(stage==='ship'?'Ship item':stage==='outbound'?'In transit':'Shipped','Shipping','truck',x.shippedAt?'The replacement is with '+x.carrier+'.':'Add tracking for the replacement shipment.',x.shippedAt,['ship','outbound'].includes(stage),stage==='ship'?due:'');
      add('Delivered','Delivered','box',finished?'The replacement reached the buyer.':'The replacement will be delivered to the buyer.',x.closedAt,false,stage==='outbound'?'Est. '+date(x.deadline):'');
      return output;
    }
    add('Return label','Label','label',x.labelAt?'A '+x.carrier+' label was provided to the buyer.':stage==='review'?'Accept the return before providing a label.':'Provide a return shipping label for the buyer.',x.labelAt,stage==='label',stage==='label'?due:'');
    add(stage==='waiting'?'Buyer shipment':'In transit',stage==='waiting'?'Waiting':'Transit',stage==='waiting'?'clock':'truck',x.shippedAt?x.carrier+' scanned the return package.':stage==='waiting'?'Waiting for the carrier’s first scan. The buyer has not shipped yet.':'This step begins when the carrier scans the return.',x.shippedAt,['waiting','transit'].includes(stage),stage==='waiting'?'By '+date(x.deadline):'');
    if(!finished||x.receivedAt){
      add('Received','Received','box',x.receivedAt?'The returned item arrived at your return address.':'The seller receives the returned item.',x.receivedAt,false,stage==='transit'?'Est. '+date(x.deadline):'');
    }
    if(stage==='issue')add('Under review','Review','alert','You reported a problem with the returned item.',x.reportedAt,true);
    else add(x.refund?'Refunded':'Refund','Refund','refund',x.refund?'You refunded '+data.usd(x.refund)+'.':'Review the return and confirm the refund amount.',x.closedAt,stage==='refund',stage==='refund'?due:'');
    return output;
  }
  function start(group,open){
    if(group==='live')return 'jacket';
    return open[0]?.key||keys(group)[0]||'empty';
  }
  return {scenarios,keys,route,address,pending,next,match,milestones,start};
})(typeof module!=='undefined'?require('./cases.js'):Returns);
if(typeof module!=='undefined')module.exports=ReturnFlow;
