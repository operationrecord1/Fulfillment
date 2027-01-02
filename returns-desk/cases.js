'use strict';
// Fictional cases only. All monetary values in integer cents, all dates in local calendar days.
const Returns=(()=>{
  const day=(when,n=0)=>{const d=new Date(when);d.setDate(d.getDate()+n);return d.getTime()};
  const clock=(when,h=12,m=0)=>{const d=new Date(when);d.setHours(h,m,0,0);return +d};
  const usd=c=>c==null?'Unavailable':'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=(when,year=false)=>new Date(when).toLocaleDateString('en-US',{month:'short',day:'numeric',...(year?{year:'numeric'}:{})});
  const time=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  const products={
    charger:{image:'charger',title:'45W USB-C Laptop Charger with 6 ft Braided Cable',short:'45W USB-C charger',variant:'Graphite / 45W',item:'239164205718',sku:'PD45-GR-6',price:2699},
    jacket:{image:'jacket',title:'Armored Textile Motorcycle Jacket with Removable Liner',short:'Motorcycle jacket',variant:'Black / Large',item:'239164206882',sku:'MOTO-BK-L',price:11999},
    phone:{image:'handset',title:'Wireless Retro Telephone Handset for Smartphones',short:'Retro handset',variant:'Cherry red / Bluetooth',item:'239164208901',sku:'TEL-CH-BT',price:3199}
  };
  const base={
    charger:{product:'charger',buyer:'jordan.m82',reason:'Ordered the wrong item',comment:'I needed the round connector for my laptop and ordered USB-C by mistake. The box is still sealed.',tax:216,held:2326,stage:'label',dates:[-18,-15,-1],due:5},
    jacket:{product:'jacket',buyer:'northtrail_26',reason:'Doesn’t fit',comment:'The sleeves are a bit too short with the liner in. I’ll send the jacket back with the tags on.',tax:960,held:10455,stage:'waiting',dates:[-20,-17,-5],due:15,carrier:'UPS',tracking:'1ZTEST390027610405',fee:895},
    phone:{product:'phone',buyer:'rory.shop',reason:'No longer needed',comment:'I received the same handset as a gift, so I no longer need this one.',tax:256,held:2765,stage:'waiting',dates:[-14,-11,-7],due:12,carrier:'USPS',tracking:'9400 0000 0000 0000 0012 06',fee:495},
    replacement:{product:'phone',buyer:'casey_j32',reason:'Arrived damaged',comment:'The earpiece was cracked when I opened the package. Could you replace it with the same red model?',tax:256,held:2765,stage:'replace',dates:[-7,-3,-1],due:2,photo:true,stock:4},
    request:{product:'jacket',buyer:'arbor_22',reason:'Ordered by mistake',comment:'I ordered two sizes to try on. I’m keeping the medium and returning this large jacket.',tax:960,held:10455,stage:'review',dates:[-12,-8,-2],due:1},
    transit:{product:'charger',buyer:'alex_118',reason:'Doesn’t work',comment:'The charger stopped working after a couple of days. I tested it with two different cables.',tax:216,held:2326,stage:'transit',dates:[-15,-12,-6],due:2,carrier:'UPS',tracking:'1ZTEST100027610498',fee:485},
    refund:{product:'jacket',buyer:'riderpark_4',reason:'Doesn’t fit',comment:'The shoulder pads are too tight. I packed everything back in the original box.',tax:960,held:10455,stage:'refund',dates:[-23,-19,-9],due:1,carrier:'UPS',tracking:'1ZTEST765027621055',fee:895},
    multiple:{product:'charger',buyer:'gardenstudio_7',reason:'Ordered too many',comment:'I’m keeping one charger for my desk. The other two are unopened.',tax:432,held:4652,stage:'label',quantity:2,ordered:3,dates:[-10,-6,-2],due:0},
    overdue:{product:'phone',buyer:'cedar_928',reason:'Changed my mind',comment:'',tax:256,held:null,stage:'label',dates:[-22,-17,-9],due:-1},
    closed:{product:'charger',buyer:'studio_k21',reason:'Wrong connector',comment:'I ordered the USB-C version by mistake.',tax:216,held:0,stage:'refunded',dates:[-25,-20,-12],carrier:'USPS',tracking:'9400 0000 0000 0000 0012 03',fee:485}
  };
  const samples=[
    ['charger','Open returns','Three cases, including a return label to provide','cases'],
    ['replacement','Replacement request','Damaged item with a buyer photo','swap'],
    ['request','New return request','Review the request before accepting','return'],
    ['transit','Return in transit','Check tracking and expected delivery','truck'],
    ['refund','Refund due','The returned item has arrived','refund'],
    ['multiple','Multiple items','Two of three items being returned','box'],
    ['overdue','Overdue label','Missed deadline and missing comment','alert'],
    ['closed','Closed return','Completed refund with a receipt','checkCircle'],
    ['empty','No open cases','All requests resolved','cases']
  ];
  const states={
    review:['Review return request','Needs review','Respond by','review','Accept return'],
    label:['Provide a return label','Label needed','Respond by','label','Provide label'],
    waiting:['Waiting for buyer to ship','Awaiting shipment','Buyer ships by','track','View tracking'],
    transit:['Return in transit','In transit','Expected by','track','View tracking'],
    refund:['Refund the buyer','Refund due','Refund by','refund','Review refund'],
    replace:['Review replacement request','Replacement requested','Respond by','replace','Approve replacement'],
    ship:['Ship the replacement','Ready to ship','Ship by','ship','Add tracking'],
    outbound:['Replacement in transit','Replacement shipped','Expected by','track','View tracking'],
    replaced:['Replacement delivered','Replaced','','receipt','View summary'],
    refunded:['Refund issued','Refunded','','receipt','View receipt'],
    offered:['Waiting for buyer’s reply','Refund offered','Offered on','reply','Preview reply'],
    issue:['Return under review','Under review','Reported on','receipt','View report']
  };
  const isClosed=c=>['refunded','replaced'].includes(c.stage);
  const needsAction=c=>['label','review','replace','ship','refund'].includes(c.stage);
  const total=c=>c.product.price*c.quantity+c.tax;
  const amount=text=>{
    const m=String(text).trim().replace(',','.').match(/^(\d{1,7})(?:\.(\d{1,2}))?$/);
    return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):null;
  };
  const add=(c,kind,title,body,when=c.now)=>c.history.unshift({kind,title,body,when});
  function seed(key,now=Date.now()){
    const r=base[key];
    if(!r)return null;
    const seq=Object.keys(base).indexOf(key);
    const c={key,now,quantity:1,ordered:1,...r,product:products[r.product],history:[],
      order:'14-81263-'+String(19042+seq*273),id:String(5814306721+seq*41256),
      purchased:clock(day(now,r.dates[0]),11,23),delivered:clock(day(now,r.dates[1]),13,7),
      requested:clock(day(now,r.dates[2]),9,32),deadline:day(now,r.due||0),labelMethod:r.tracking?'Uploaded label':''};
    c.flow=r.stage==='replace'?'replace':'return';
    add(c,'order',c.buyer+' purchased the item',c.ordered+' '+(c.ordered===1?'item':'items')+' · Order '+c.order,c.purchased);
    add(c,'truck','Order delivered','The original order reached the buyer.',c.delivered);
    add(c,'return',c.buyer+(c.flow==='replace'?' requested a replacement':' opened a return'),c.reason,c.requested);
    if(!['review','replace'].includes(c.stage)){
      add(c,'checkCircle','Return approved automatically','A return label is needed before the buyer can ship.',c.requested+60000);
    }
    if(c.tracking){
      c.labelAt=clock(day(c.requested,1),10,18);
      add(c,'label','You provided a return label',c.carrier+' · '+c.tracking,c.labelAt);
    }
    if(['transit','refund','refunded'].includes(c.stage)){
      c.shippedAt=clock(day(c.requested,3),14,4);
      add(c,'truck','Buyer shipped the item',c.carrier+' received the package.',c.shippedAt);
    }
    if(['refund','refunded'].includes(c.stage)){
      c.receivedAt=clock(day(now,c.stage==='refund'?-1:-3),11,8);
      add(c,'box','Returned item delivered','Delivery to your return address was confirmed.',c.receivedAt);
    }
    if(c.stage==='refunded'){
      c.refund=total(c);c.closedAt=clock(day(now,-2),15,40);c.deadline=null;
      add(c,'refund','You refunded '+usd(c.refund),'The full requested amount was refunded.',c.closedAt);
    }
    return c;
  }
  function next(c,stage,days){
    c.stage=stage;c.deadline=days==null?null:day(c.now,days);
  }
  function paid(c,value){
    c.refund=value;c.held=0;c.closedAt=c.now;
    next(c,'refunded');
    const note=c.receivedAt?'Refund issued after delivery.':c.shippedAt?'The refund was issued while the return was in transit.':'The buyer can keep the item. The case is closed.';
    add(c,'refund','You refunded '+usd(value),note);
  }
  function validateShip(p){
    if(!['USPS','UPS','FedEx','DHL'].includes(p.carrier))return 'Choose a carrier.';
    const t=String(p.tracking||'').trim();
    if(!/^[a-z0-9 -]+$/i.test(t)||!/^[a-z0-9]{8,34}$/i.test(t.replace(/[\s-]/g,'')))return 'Enter 8–34 letters or numbers for tracking.';
    if(p.method==='Upload a label'&&!p.file)return 'Select a label file or use the sample.';
    return '';
  }
  // Only a confirmed preview step mutates a case. No real marketplace calls.
  function apply(c,action,p={}){
    const can=(...s)=>s.includes(c.stage);
    const original=c.stage;
    const error='This case has changed. Review its current status.';
    if(isClosed(c))return error;
    if(action==='message'){
      if(!p.text?.trim()||p.text.trim().length>1000)return 'Enter a message of up to 1,000 characters.';
      add(c,'chat','You messaged '+c.buyer,p.text.trim());
    }else if(action==='review'&&can('review')){
      next(c,'label',3);add(c,'checkCircle','You accepted the return','Provide a label so the buyer can ship it back.');
    }else if((action==='label'&&can('label'))||(action==='ship'&&can('ship'))){
      if(action==='label'&&!['Get an eBay label','Upload a label','Confirm you sent a label'].includes(p.method))return 'Choose a return label method.';
      const problem=validateShip(p);if(problem)return problem;
      c.carrier=p.carrier;c.tracking=p.tracking.trim();
      if(action==='label'){
        c.labelAt=c.now;c.labelMethod=p.method;c.fee=p.fee??null;
        next(c,'waiting',14);add(c,'label','You provided a return label',p.method+' · '+c.carrier+' · '+c.tracking);
      }else{
        c.shippedAt=c.now;next(c,'outbound',4);
        add(c,'truck','You shipped the replacement',c.carrier+' · '+c.tracking);
      }
    }else if(action==='replace'&&can('replace')&&c.stock>=c.quantity){
      c.stock-=c.quantity;c.approvedAt=c.now;
      next(c,'ship',2);add(c,'swap','You approved a replacement','Send the same item at no cost to the buyer. No return is required in this scenario.');
    }else if(action==='refund'&&can('review','label','replace','waiting','transit','refund')){
      if(!Number.isSafeInteger(p.value)||p.value<1||p.value>total(c))return 'Enter a valid amount up to '+usd(total(c))+'.';
      if(p.value===total(c))paid(c,p.value);
      else{
        if(!can('review','label','replace','waiting'))return error;
        c.previous={stage:original,deadline:c.deadline};c.offer=p.value;c.offeredAt=c.now;
        next(c,'offered');add(c,'refund','You offered a partial refund of '+usd(p.value),p.text||'The buyer can keep the item if they accept.');
      }
    }else if(action==='yes'&&can('offered')){
      add(c,'checkCircle','Buyer accepted your offer',usd(c.offer)+' partial refund.');paid(c,c.offer);
    }else if(action==='no'&&can('offered')){
      Object.assign(c,c.previous);add(c,'chat','Buyer declined your refund offer','The original request is still open.');c.offer=null;
    }else if(action==='issue'&&can('refund')){
      if(!p.text?.trim()||p.text.trim().length>1000)return 'Describe the problem in up to 1,000 characters.';
      c.report=p.text.trim();c.reportedAt=c.now;
      next(c,'issue');add(c,'alert','You reported a problem',c.report);
    }else if(action==='advance'&&can('waiting','transit','outbound')){
      c.now=original==='waiting'?day(c.now,1):Math.max(c.now,c.deadline);
      if(can('waiting')){
        c.shippedAt=c.now;next(c,'transit',2);
        add(c,'truck','Buyer shipped the item',c.carrier+' scanned the return package.');
      }else if(can('transit')){
        c.receivedAt=c.now;next(c,'refund',2);add(c,'box','Returned item delivered','Delivery to your return address was confirmed.');
      }else{
        c.closedAt=c.now;c.held=0;next(c,'replaced');add(c,'checkCircle','Replacement delivered','The replacement reached the buyer. The case is closed.');
      }
    }else return error;
    c.changed=true;
    return '';
  }
  function deadlines(c){
    const when=c.stage==='offered'?c.offeredAt:c.stage==='issue'?c.reportedAt:c.deadline;
    if(isClosed(c))return {label:'Closed '+date(c.closedAt),tone:'good',when:c.closedAt};
    const normalize=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
    const days=(normalize(when)-normalize(c.now))/86400000;
    const label=states[c.stage][2];
    if(needsAction(c)&&days<0)return {label:'Overdue since '+date(when),tone:'urgent',when};
    const action=needsAction(c);
    return {label:days===0&&action?label.replace(' by','')+' today':label+' '+date(when),tone:!action?'neutral':days<=1?'urgent':'pending',when};
  }
  return {seed,states,samples,needsAction,deadlines,validateShip,isClosed,usd,amount,date,time,total,apply};
})();
if(typeof module!=='undefined')module.exports=Returns;
