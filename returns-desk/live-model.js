'use strict';
// Read-only adapter. No scenario catalog, test IDs, writes or local storage on the store page.
const Returns=(()=>{
  const tz='America/Los_Angeles';
  const text=v=>typeof v==='string'||typeof v==='number'?String(v).trim():'';
  const stamp=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
  const qty=v=>Number.isSafeInteger(+v)&&+v>0?+v:null;
  // Keep the thumbnail in the picker. Prefer the same eBay photo at display size.
  const displayImage=url=>url.replace(/\/s-l(?:64|80|96|140|160|200|225|300)\.(jpg|png|webp)(?=\?|$)/i,'/s-l500.$1');
  const date=(when,year=false)=>when==null?'Unavailable':new Date(when).toLocaleDateString('en-US',{
    month:'short',day:'numeric',...(year?{year:'numeric'}:{}),timeZone:tz});
  const time=when=>new Date(when).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:tz})+' PT';
  const money=(value,currency)=>{
    if(!text(value)||!Number.isFinite(+value)||!/^[A-Z]{3}$/.test(currency||''))return null;
    return new Intl.NumberFormat('en-US',{style:'currency',currency}).format(+value);
  };
  const human=value=>{
    const words=text(value).replaceAll('_',' ').toLowerCase();
    return words.slice(0,1).toUpperCase()+words.slice(1);
  };
  const reasons={ORDERED_WRONG_ITEM:'Ordered the wrong item',WRONG_SIZE:'Wrong size',NO_LONGER_NEED_ITEM:'No longer needed',
    DOES_NOT_FIT:'Doesn’t fit',NOT_AS_DESCRIBED:'Not as described',DEFECTIVE_ITEM:'Defective item'};
  const states={
    review:['Review return request','Needs review','Respond by'],
    label:['Provide a return label','Label needed','Respond by'],
    waiting:['Waiting for buyer to ship','Awaiting shipment','Buyer ships by'],
    transit:['Return in transit','In transit',''],
    refund:['Return received','Received','Refund by'],
    replace:['Review replacement request','Replacement','Respond by'],
    ship:['Ship the replacement','Ready to ship','Ship by'],
    outbound:['Replacement in transit','Shipped',''],
    delivered:['Replacement delivered','Delivered',''],
    processing:['Refund in progress','Processing',''],
    other:['Review case on eBay','Open case','']
  };
  function stageOf(row){
    const state=text(row.status).toUpperCase();
    const info=row.returnInfo||{};
    if(row.needsLabel)return 'label';
    if(state==='REPLACEMENT_DELIVERED')return 'delivered';
    if(state==='REPLACEMENT_SHIPPED')return 'outbound';
    if(state==='REPLACEMENT_STARTED')return 'ship';
    if(state==='REPLACEMENT_REQUESTED')return 'replace';
    if(/REFUND.*INITIATED|^REFUND_SENT_PENDING_CONFIRMATION$/.test(state))return 'processing';
    if(['ITEM_DELIVERED','ITEM_RECEIVED','REFUND_DUE'].includes(state))return 'refund';
    if(['ITEM_SHIPPED','RETURN_IN_TRANSIT'].includes(state))return 'transit';
    if(['ITEM_READY_TO_SHIP','READY_FOR_SHIPPING'].includes(state)){
      if(info.deliveryStatus==='DELIVERED')return 'refund';
      if(info.deliveryStatus==='IN_TRANSIT')return 'transit';
      return 'waiting';
    }
    if(state==='RETURN_REQUESTED')return /REPLACE/.test(info.kind)?'replace':'review';
    return 'other';
  }
  function deadlines(x,now=Date.now()){
    const prefix=states[x.stage][2],when=x.deadline;
    if(!prefix||when==null)return {when:null,label:states[x.stage][1],tone:'neutral'};
    const buyer=x.stage==='waiting',today=date(now,true)===date(when,true);
    if(!buyer&&when<now)return {when,label:'Overdue since '+date(when),tone:'urgent'};
    if(buyer&&when<now)return {when,label:'Ship date passed · '+date(when),tone:'neutral'};
    return {when,label:today?prefix.replace(' by','')+' today':prefix+' '+date(when),
      tone:buyer?'neutral':today||when-now<86400000?'urgent':'pending'};
  }
  function history(x){
    const list=[];
    const event=(when,kind,title,body)=>{if(when!=null)list.push({when,kind,title,body})};
    event(x.receivedAt,'box','Returned item delivered','The return reached its destination.');
    event(x.shippedAt,'truck','Return in transit',x.tracking||'The buyer shipped the return.');
    event(x.labelAt,'label','Return label provided',x.tracking?'Tracking number: '+x.tracking:'A return label was shared with the buyer.');
    event(x.requested,'return',x.buyer+(x.flow==='replace'?' requested a replacement':' opened a return'),x.reason);
    event(x.delivered,'truck','Order delivered','The original order reached the buyer.');
    event(x.purchased,'order',x.buyer+' purchased the item',[(x.ordered?x.ordered+(x.ordered===1?' item':' items'):''),x.order&&'Order '+x.order].filter(Boolean).join(' · '));
    return list.sort((a,b)=>b.when-a.when);
  }
  function read(row){
    const info=row.returnInfo||{},stage=stageOf(row);
    const id=text(row.id),buyer=text(row.buyer)||'Buyer',item=text(row.item);
    const title=text(row.title)||(item?'Item '+item:'Product details unavailable');
    const replacement=/REPLACE/.test(info.kind)||/^REPLACEMENT_/.test(row.status);
    const actions=Array.isArray(info.actions)?info.actions.filter(a=>typeof a==='string'):[];
    const direct=actions.length>0&&/^\d+$/.test(id);
    const x={
      id,key:id,order:text(row.order),buyer,stage,flow:replacement?'replace':'return',actions,direct,
      link:direct?'https://www.ebay.com/rt/ReturnDetails?returnId='+id:'https://www.ebay.com/sh/ord/return',
      product:{title,short:title,sku:text(info.sku),item,
        image:/^https:\/\/i\.ebayimg\.com\/[^\s"<>\\]+$/i.test(text(row.image))?text(row.image):''},
      reason:Object.hasOwn(reasons,info.reason)?reasons[info.reason]:human(info.reason)||'Not provided',
      comment:text(info.comment),quantity:qty(row.qty),ordered:qty(info.ordered),
      requested:stamp(info.requested),purchased:stamp(info.purchased),delivered:stamp(info.delivered),
      labelAt:stamp(info.labelAt),receivedAt:stamp(info.receivedAt),shippedAt:stamp(info.shippedAt),
      // The seller's case deadline is the date shown in the seller return details.
      // Only use the separate buyer deadline as a fallback for a waiting shipment.
      deadline:stamp(info.sellerBy)??(stage==='waiting'?stamp(info.buyerBy):null),
      tracking:text(info.tracking),carrier:text(info.carrier),deliveryStatus:text(info.deliveryStatus),
      buyerAmount:money(info.buyerAmount,info.buyerCurrency),sellerAmount:money(info.sellerAmount,info.sellerCurrency),
      orderAmount:money(row.price,row.currency),status:human(row.status)
    };
    x.context={
      label:buyer+' needs a shipping label to return the item.',
      waiting:x.labelAt?'Label shared. Waiting for the carrier’s first scan.':'The buyer can now ship the item back.',
      transit:'The carrier is bringing the item back to you.',
      refund:'Review the item and the refund details on eBay.',
      review:'Review the buyer’s reason and choose a response on eBay.',
      replace:'Review the buyer’s request and check replacement stock.',
      ship:'Confirm shipment and add tracking on eBay.',
      outbound:'The replacement is on its way to the buyer.',
      delivered:'Check the latest case status on eBay.',
      processing:'Check the refund status before taking any further action.',
      other:x.status?'eBay status: '+x.status+'.':'Check the current status and available actions on eBay.'
    }[stage];
    x.history=history(x);
    return x;
  }
  function milestones(x){
    const due=deadlines(x),stage=x.stage;
    const currentDate=due.when?date(due.when):'';
    const request=['Requested','Requested','return',x.reason,x.requested];
    const steps=stage==='other'||stage==='processing'?[request,[states[stage][1],'Status','info',x.context,null]]
    :x.flow==='replace'&&['replace','ship','outbound','delivered'].includes(stage)?[
      request,['Approval','Approval','note','Review the replacement request on eBay.'],
      ['Shipping','Shipping','truck','Send the replacement and record tracking.'],
      ['Delivered','Delivered','box','The replacement reaches the buyer.']]
    :[request,['Return label','Label','label',x.labelAt?'The buyer received a return label.':'Review label details on eBay.',x.labelAt],
      [stage==='waiting'?'Buyer shipment':'In transit',stage==='waiting'?'Waiting':'Transit','truck',
        stage==='waiting'?x.context:'The buyer ships the return.',x.shippedAt],
      ['Received','Received','box','The return arrives at the seller’s address.',x.receivedAt],
      ['Refund','Refund','refund','Review the refund on eBay.']];
    const index={review:0,replace:0,label:1,waiting:2,transit:2,refund:4,ship:2,outbound:2,delivered:3,other:1,processing:1}[stage];
    return steps.map(([label,short,ic,note,when],i)=>({
      label,short,ic,when,note:i===index?x.context:note,
      state:i<index?'past':i===index?'current':'future',
      caption:when?date(when):i===index&&currentDate?(stage==='waiting'?'By ':'Due ')+currentDate:''
    }));
  }
  const match=(x,q)=>{
    const clean=v=>text(v).toLowerCase().replace(/[\s.,_-]/g,'');
    return [x.product.title,x.product.item,x.product.sku,x.buyer,x.order,x.id,x.tracking,x.reason,x.status,
      states[x.stage][1],deadlines(x).label].some(v=>clean(v).includes(clean(q)));
  };
  const next=(rows,key)=>rows.length<2?null:rows[(rows.findIndex(x=>x.key===key)+1)%rows.length];
  const total=x=>x.flow==='replace'?null:x.buyerAmount;
  const usd=formatted=>formatted??'Unavailable';
  return {read,states,stageOf,date,time,money,deadlines,milestones,match,next,total,usd,displayImage,isClosed:()=>false};
})();
const ReturnFlow=Returns;
if(typeof module!=='undefined')module.exports=Returns;
