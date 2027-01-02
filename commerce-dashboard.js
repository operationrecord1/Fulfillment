(function(){
'use strict';
const products=[
['10 lb Aquarium Sand, Fish Tank Substrate','4hMAAeSw8nxq8P3F'],
['Analog Tone Generator & Probe Kit, Wire Tracer, Cable Toner Tool','DjIAAeSw55NrHtgx'],
['Coffee Canister, Airtight Coffee Jar, 12.5oz','hhwAAeSwD8xrHQY3'],
['4PCS Ring Magnet, Grade 10','EyQAAeSwqR9qoWxD'],
['Lava Lamp Bulbs, 25 Watt','3P4AAeSwD5RrGr8Q'],
['Transforming Remote Control Car','-1sAAeSwM35rDtvf'],
['Pearl in Shell Night Light','ScUAAeSww0VrEydJ'],
['Wireless Retro Telephone Handset','j9oAAeSwyolrG9X6'],
['Guitar Cable, 10 ft','91UAAeSwgYBrGkWT'],
['Pressure Washer Pump, 3400 PSI','RoEAAeSw79prGirZ'],
['Winch Cover, 12000 lb','qIEAAeSwM9Nq7X-V']];
const types=[
['Orders to ship','Awaiting shipment','Paid · Add carrier and tracking before dispatch','Add tracking'],
['Listing issues','Policy review','Hidden from buyers','Start appeal|End listing|Revise listing'],
['Open returns & replacements','Return requested','Buyer reports a damaged lid. Choose a return or replacement.','Accept return|Offer replacement'],
['Open cancellations','Buyer requested cancellation','Ordered by mistake · Payment received · Not shipped','Accept cancellation|Decline cancellation'],
['Due refunds','Item received','Return inspected · Refund due within 12 hours','Issue refund'],
['Item not received','Response required','Buyer reports the parcel has not arrived. Respond within 18 hours.','Add tracking|Reply|Issue refund'],
['Payment disputes','Evidence requested','Payment not recognized · Submit delivery evidence within 2 days','Submit evidence|Accept dispute'],
['Unread buyer messages','Unread','Can you confirm when this will arrive?','Reply|Mark read'],
['Offers from Buyer','Review Buyer Offer','Buyer offered $18.00 for one item · Listed at $24.99','Accept $18|Counteroffer|Decline'],
['Eligible to send offers','3 interested buyers','Seller-initiated discount · Choose a price below the listing price.','Send offer'],
['Awaiting feedback','Delivered','Delivery confirmed · Feedback not yet left','Leave feedback'],
['Due Returns','Return label due','The return was approved. Send a prepaid return label.','Send return label'],
['Due Tracking','Tracking due','Add the carrier and tracking number before dispatch.','Add tracking']];
const prices=[24.99,45.99,33.49,37.99,11.49,31.49,39.49,33.49,24.99,74.49,31.49];
const snapshots=new WeakMap();
// The page and its sidebar share one read per store. Only counts leave this module.
const routes=['ship','issues','returns','cancellations','refunds','inquiries','disputes','messages','buyer-offers','eligible','feedback','due-returns','due-tracking','return-requests','shipping'];
const daily=[2,11,4,12],cases=[8,6,5,3],workOrder=[...daily,0,...cases,1];
const returnPage=k=>k===2||k===11||k===13;
// A label may already exist even when sellerResponseDue still says PROVIDE_LABEL.
// Only an outstanding label state belongs in Due Returns.
const pendingReturn=r=>/^(?:DUE_RETURN|RETURN_DUE|RETURN_LABEL_REQUIRED|WAITING_FOR_(?:SELLER|RETURN)_LABEL|SELLER_LABEL_PENDING|(?:RETURN|REPLACEMENT)_LABEL_(?:PENDING|REQUESTED)(?:_TIMEOUT)?|LABEL_REQUIRED|SELLER_ACTION_REQUIRED)$/.test(String(r.status||r.returnInfo?.status||'').replace(/[ -]+/g,'_').toUpperCase());
// An unstarted paid shipment is due for tracking at its ship-by time.
// IN_PROGRESS is ambiguous for multi-parcel orders, so keep those in Orders to Ship.
const pendingTracking=r=>r.trackingPending===true||r.status==='Due Tracking'||
 (r.status==='NOT_STARTED'&&!!r.due&&Date.parse(r.due)<=Date.now()+86400000);
function getGroup(c,k){
 if(k===11||k===13)return c.rows.filter(x=>x.k===2&&pendingReturn(x)===(k===11));
 if(k===12||k===14)return c.rows.filter(x=>x.k===0&&pendingTracking(x)===(k===12));
 return k<5?c.rows.filter(x=>x.k===k):c.extra[k]||[];
}
function snapshot(client,store){
 let c=snapshots.get(client);
 if(!c||c.store!==store){
  c={store,rows:[],extra:{},failed:[],last:0,readAt:0,listeners:new Set(),owners:0};
  snapshots.set(client,c);
 }
 return c;
}
function publish(c){
 const failed=k=>k<5||k>10?c.unavailable:c.failed.includes(k);
 const entries=workOrder.map(k=>{
  // Split the sidebar without double-counting. The original Dashboard cards stay intact.
  const key=k===2&&getGroup(c,11).length?13:k===0&&getGroup(c,12).length?14:k;
  return {key:k,route:routes[key],count:failed(k)?0:getGroup(c,key).length,partial:c.partial?.includes(k)||false};
 }).filter(g=>g.count>0);
 const messageCount=failed(7)?0:getGroup(c,7).length;
 const data={entries,messageCount,partialMessages:c.partial?.includes(7)||false};
 for(const fn of c.listeners)fn(data);
}
function readPrimary(c,client){
 if(c.primary)return c.primary;
 c.primary=(async()=>{
  try{
   const {data,error}=await client.rpc('sourcefy_attention',{target:c.store});
   if(error||!Array.isArray(data?.rows))throw Error();
   c.rows=data.rows.filter(row=>row.k!==2||![row.status,row.returnInfo?.status].some(s=>s==='CLOSED'||s==='REPLACEMENT_CLOSED'));c.stamp=data.stamp;c.unavailable=false;c.readAt=Date.now();
  }catch{c.unavailable=true}
 })().finally(()=>{c.primary=null;publish(c)});
 return c.primary;
}
function readExtras(c,client,force){
 if(c.remote)return c.remote;
 if(!force&&Date.now()-c.last<300000)return Promise.resolve();
 c.remote=(async()=>{
  try{
   const {data,error}=await client.functions.invoke('sourcefy-attention',{body:{store_id:c.store}});
   if(error||!data?.out)throw Error();
   const offset=SourcefyOfferClock.serverOffset(data.now);
   const rows=Object.values(data.out).flat(),ids=[...new Set(rows.map(x=>x.item).filter(Boolean).map(String))];
   if(ids.length){
    const {data:items}=await client.rpc('sourcefy_attention',{target:c.store,items:ids.slice(0,500)});
    for(const r of rows)if(items?.[r.item])Object.assign(r,items[r.item]);
   }
   for(const o of data.out[8]||[])o.offset=offset;
   Object.assign(c.extra,data.out);c.partial=data.partial||[];c.failed=data.failed||[];c.last=Date.now();
  }catch{c.failed=[5,6,7,8,9,10]}
 })().finally(()=>{c.remote=null;publish(c)});
 return c.remote;
}
function subscribe(client,store,onChange){
 const c=snapshot(client,store),events=new AbortController();
 let scheduled;
 c.listeners.add(onChange);
 publish(c);
 function refresh(signal=false){
  if(c.owners||document.hidden||events.signal.aborted)return;
  if(signal||Date.now()-c.readAt>60000)void readPrimary(c,client);
  if(!signal&&Date.now()-c.last>=300000)void readExtras(c,client,false);
 }
 function wake(){refresh()}
 function attention(e){
  if(e.detail!==store||c.owners)return;
  clearTimeout(scheduled);scheduled=setTimeout(()=>refresh(true),900);
 }
 const opts={signal:events.signal};
 window.addEventListener('sourcefy-attention',attention,opts);
 window.addEventListener('focus',wake,opts);
 document.addEventListener('visibilitychange',wake,opts);
 const cycle=setInterval(wake,60000);
 queueMicrotask(wake);
 return ()=>{events.abort();c.listeners.delete(onChange);clearTimeout(scheduled);clearInterval(cycle)};
}

function desk(root,mode,update,demoCount=1){
const split=root.querySelector('.split');
let frame=root.querySelector('#offers7');
split.hidden=!!mode;
if(!mode){frame?.disconnect?.();frame?.remove();return}
if(!frame){
 frame=document.createElement('iframe');
 frame.id='offers7';frame.title=mode==='live'?'Buyer Offers':'Sandbox buyer offers';
 frame.style.cssText='display:block;width:100%;height:clamp(560px,78vh,1050px);border:none;border-radius:12px;background:#f6f7fa';
 frame.onload=()=>{
 if(!frame.isConnected)return;
 frame.update?.();
 const doc=frame.contentDocument;
 let resizeTicket,labels;
 const size=new ResizeObserver(()=>{
  cancelAnimationFrame(resizeTicket);
  resizeTicket=requestAnimationFrame(()=>{
   if(!frame.isConnected){size.disconnect();return}
   if(!doc.body.offsetHeight)return;
   const height=(doc.body.offsetHeight+72)+'px';
   if(frame.style.height!==height)frame.style.height=height;
  });
 });
 size.observe(doc.body);
 frame.disconnect=()=>{cancelAnimationFrame(resizeTicket);size.disconnect();labels?.disconnect()};
 if(mode==='sandbox'){
  // Replay the selected number of simulated offers once, before reporting
  // the embedded demo's count. Never seed live or connected Sandbox offers.
  const missing=Math.min(500,demoCount)-Number(frame.dataset.count||1);
  for(let i=0;i<missing;i++)frame.contentWindow.receiveDemo?.(false);
  frame.demoReady=true;
  const label=()=>{root.querySelector('#title').textContent='Offers from Buyer · '+frame.dataset.count};
  labels=new MutationObserver(label);labels.observe(frame,{attributes:true,attributeFilter:['data-count']});label();
 }
};
 frame.src='./offer-desk-v7.html?v=30&'+mode;
 split.after(frame);
}
frame.update=()=>update?.(frame.contentWindow);
frame.update();
return frame
}
function connect(root,client,store,disposeSignal){
const $=s=>root.querySelector(s);
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const urls=['#workspace/orders','https://resolution.ebay.com/rw/regulatory/fork','https://www.ebay.com/sh/ord/return','#workspace/orders','#workspace/orders','https://www.ebay.com/sh/resolutions','https://www.ebay.com/sh/resolutions','#workspace/messages','https://www.ebay.com/sh/lst/active','https://www.ebay.com/sh/lst/active?pill_status=sioEligible','#workspace/orders'];
const cache=snapshot(client,store);
cache.owners++;
disposeSignal.addEventListener('abort',()=>{cache.owners--},{once:true});
urls.push(urls[2],urls[0],urls[2],urls[0]);
let active=routes.indexOf(location.hash.split('/')[2]),selected,loading=false,failed=false;
const group=k=>getGroup(cache,k);
const taskName=k=>k===13?'Return Requests':k===14?'Orders to Ship':types[k]?.[0]||'Dashboard';
const date=v=>v?new Date(v).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' PT':'';
function pic(r){return /^https:\/\/i\.ebayimg\.com\//.test(r.image)?'<img loading="lazy" alt="" src="'+escape(r.image)+'">':''}
let checking=false,outcome=null,lastOfferCheck=0;
async function checkOffer(r){
if(checking||disposeSignal.aborted)return;
checking=true;lastOfferCheck=Date.now();
try{
const {data,error}=await client.functions.invoke('sourcefy-attention',{body:{store_id:store,offersOnly:true,offerItem:r?.item}});
if(disposeSignal.aborted)return;
if(error||!Array.isArray(data?.out?.[8])||data.failed?.includes(8))throw Error();
const offset=SourcefyOfferClock.serverOffset(data.now);
for(const offer of data.out[8])offer.offset=offset;
const current=new Map(data.out[8].map(x=>[x.id,x]));
const fresh=current.get(r?.id);
// One complete eBay response retires all superseded timers. A partial
// response cannot prove an offer missing from this page has ended.
const complete=Array.isArray(data.partial)&&!data.partial.includes(8);
cache.failed=cache.failed.filter(k=>k!==8);
cache.partial=(cache.partial||[]).filter(k=>k!==8);
if(!complete)cache.partial.push(8);
const retained=group(8).filter(row=>{
 const update=current.get(row.id);
 if(!update)return !complete;
 row.expires=update.expires;row.offset=offset;row.message=update.message;
 current.delete(row.id);
 return true;
});
const added=[...current.values()];
if(added.length){
 // New offers can appear without a full dashboard reload. Get the same
 // local product metadata as the first dashboard read.
 const items=[...new Set(added.map(x=>x.item).filter(Boolean).map(String))].slice(0,500);
 if(items.length)try{
   const {data:info}=await client.rpc('sourcefy_attention',{target:store,items});
   for(const row of added)if(info?.[row.item])Object.assign(row,info[row.item]);
 }catch{} // Optional thumbnails must not block current offers.
}
if(disposeSignal.aborted)return;
cache.extra[8]=retained.concat(added);
if(!r)return;
if(!fresh){if(!complete)throw Error();return}
if(!r.asin){
 const links=await client.rpc('ebay_supplier_products_get',{target:store,item_ids:[r.item]});
 if(!links.error)r.asin=links.data?.[r.item];
}
Object.assign(r,fresh,{error:false,checked:Date.now(),history:fresh.history||[]});
}catch{
 if(r){r.error=true;r.checked=Date.now()}
 else if(!cache.failed.includes(8))cache.failed.push(8);
}
finally{checking=false;render()}
}
function render(){
if(disposeSignal.aborted)return;
publish(cache);
const grid=$('.grid'),section=$('section');
root.host.dataset.offerPage=String(active===8);
const pageLabel=root.host.closest('.om')?.querySelector('.ws-current-page');
const returns=returnPage(active);
if(pageLabel)pageLabel.textContent=returns?taskName(active):active===8?'Buyer Offers':'Dashboard';
$('.head').hidden=active===8||returns;
$('#health').hidden=active===8||returns;
section.querySelector('.heading').hidden=returns||active===8&&group(8).length>0;
$('#close').hidden=active===8;
grid.hidden=active>=0;$('.heading').hidden=active>=0;section.hidden=active<0;
$('#notice').textContent=loading?'Checking store…':failed?'Sync unavailable · Check again':cache.stamp?'Orders synced '+date(cache.stamp):'No synced orders';
$('#refresh').disabled=loading;
$('#health').textContent=cache.failed.length?'Unavailable · '+cache.failed.map(k=>types[k][0]).join(', '):'';
grid.innerHTML=types.slice(0,11).map(([name],k)=>{
const rows=group(k);if(!rows.length)return '';
let hint=k===10?'eBay feedback queue · first page':k===5&&rows.every(x=>x.status==='WAITING_BUYER_RESPONSE')?'Waiting for buyers':k===4?'Sourcefy flag':k===2?'Review return status':'View details';
if(!k){let deadlines=rows.map(r=>Date.parse(r.due)-Date.now());let late=deadlines.filter(d=>d<0).length;hint=deadlines.filter(d=>d>=0&&d<=86400000).length+' due within 24h'+(late?' · '+late+' overdue':'')}
return '<button data-k="'+k+'"><span><b>'+name+'</b><small>'+hint+'</small></span><strong>'+rows.length+(cache.partial?.includes(k)?'+':'')+'</strong><i>›</i></button>'
}).join('')||'<p>'+(loading?'Loading store activity…':'No confirmed pending tasks')+'</p>';
if(active!==8)outcome=null;
if(returns){
 desk(root,null);
 window.SourcefyReturnDesk.mount(root,{mode:'live',key:active,name:taskName(active),
  records:group(active).map(r=>({...r,needsLabel:pendingReturn(r)})),checked:cache.readAt,loading,
  failed:!!cache.unavailable,refresh:()=>sync(true,true),back:()=>$('#close').click()});
 return;
}
window.SourcefyReturnDesk?.release(root);
if(active<0){desk(root,null);return}
const rows=group(active);
const display=outcome?[outcome,...rows.filter(x=>x.id!==outcome.id)]:rows;
const r=display.find(x=>x.id===selected)||display[0];
$('#title').textContent=taskName(active)+' · '+rows.length+(cache.partial?.includes(active)?' shown · more on eBay':'');
$('#list').innerHTML=rows.map((x,i)=>'<button data-row="'+i+'" aria-pressed="'+(x===r)+'">'+pic(x)+'<span><b>'+escape(x.title||x.item||x.id)+'</b><small>'+escape(x.id)+' · '+escape(active===0?'Awaiting shipment':String(x.status||'').replaceAll('_',' '))+'</small></span></button>').join('');
desk(root,active===8&&r?'live':null,w=>w.showStore?.(display,r.id,{
 store,select:id=>{outcome=null;selected=id;render()},
 // Only the live store bridge can persist supplier links. The database
 // rejects changes when another session has already linked the listing.
 async saveSupplier(item,asin){
   const offers=group(8);
   if(disposeSignal.aborted||active!==8||r.item!==item||!offers.includes(r)||
      (offers.find(row=>row.id===selected)||offers[0])!==r||r.asin||!/^[A-Z0-9]{10}$/.test(asin))
     throw Error('Listing changed. Refresh and review again.');
   const {data,error}=await client.rpc('ebay_supplier_product_save',{
     target:store,item_id:item,product_asin:asin,expected_asin:null
   });
   if(error||data?.asin!==asin)throw Error('Unable to save supplier link.');
   for(const row of group(8))if(row.item===item)row.asin=asin;
 },
 async send(id,decision,counter){
 const row=group(8).find(x=>x.id===id);
 if(!row||row!==r||disposeSignal.aborted||active!==8)throw Error('Offer changed. Refresh and review again.');
 const {data,error}=await client.functions.invoke('sourcefy-attention',{body:{store_id:store,decision,counter,offerItem:row.item,offerId:id,price:+row.price,quantity:+row.qty,confirm:true}});
 if(error||data?.confirmed!==true)throw Error(data?.error||'Unconfirmed. Check eBay before retrying.');
 return data;
 },
 done(id,decision,confirmedResponse){
   if(disposeSignal.aborted||active!==8||id!==r.id)return;
   // Keep the confirmed response visible, outside the active queue and badge count.
   outcome={...r,status:{Accept:'SellerAccept',Counter:'Countered',Decline:'Declined'}[decision],confirmedResponse};
   cache.extra[8]=group(8).filter(x=>x.id!==id);
   selected=id;render();$('#notice').textContent='eBay confirmed · '+decision;
 }
}));
if(active===8&&r){
 if(r!==outcome&&!loading&&Date.now()-(r.checked||0)>60000)checkOffer(r);
 return
}
$('#detail').innerHTML=!r?(active===8&&cache.failed.includes(8)?'Unable to check offers. Waiting for the next refresh.':'No pending records'):('<div class="product">'+pic(r)+'<h2>'+escape(r.title||r.item||r.id)+'</h2></div><dl>'+[['Reference',r.id],['Order ID',r.order!==r.id?r.order:null],['Product ID',r.item],['Buyer',r.buyer],['Quantity',r.qty],['Order total',r.price&&[r.price,r.currency].join(' ')],['Status',active===0?'Awaiting shipment':String(r.status||'').replaceAll('_',' ')],['Sourcefy',active===0&&r.status!=='NOT_STARTED'&&r.status],['Ship by',[0,12,14].includes(active)&&date(r.due)],['Response date',date(r.respond)]].filter(x=>x[1]).map(([l,v])=>'<dt>'+l+'</dt><dd>'+escape(v)+'</dd>').join('')+'</dl><a href="'+urls[active]+'">'+(urls[active].startsWith('#')?'Open '+(active===7?'Messages':'Orders'):'Open eBay')+' →</a>');
}
let timer;
function schedule(){clearTimeout(timer);timer=setTimeout(()=>loading?schedule():sync(false,true),900)}
window.addEventListener('sourcefy-attention',e=>{if(e.detail===store)schedule()},{signal:disposeSignal});
disposeSignal.addEventListener('abort',()=>clearTimeout(timer));
async function sync(force=false,ordersOnly=false){
if(loading||disposeSignal.aborted)return;
loading=true;failed=false;render();
try{
const primary=readPrimary(cache,client).then(()=>{failed=cache.unavailable;render()});
await Promise.all([primary,ordersOnly?Promise.resolve():readExtras(cache,client,force)])
}catch{failed=true}finally{loading=false;render()}
}

$('.grid').onclick=e=>{let b=e.target.closest('[data-k]');if(!b)return;active=+b.dataset.k;history.pushState({...history.state,workspaceDepth:(history.state?.workspaceDepth||0)+1,taskView:true},"","#workspace/dashboard/"+routes[active]);selected=null;render();root.host.scrollTop=0};
$('#list').onclick=e=>{let b=e.target.closest('[data-row]');if(b){selected=group(active)[+b.dataset.row].id;render()}};
$('#close').onclick=()=>{if(history.state?.taskView){history.back();return}history.replaceState(history.state,'','#workspace/dashboard');active=-1;render()};
// Keep the visible Buyer Offers page current even if it started empty.
function refreshOffers(){
 if(active!==8||document.hidden||loading||checking||disposeSignal.aborted||
    $('#offers7')?.contentDocument?.querySelector('dialog[open],html[data-editing-costs],html[data-responding]'))return;
 const rows=group(8),r=rows.find(x=>x.id===selected)||rows[0];
 const checked=r?r.checked||0:Math.max(lastOfferCheck,cache.last);
 if(Date.now()-checked>=60000)void checkOffer(r);
}
const watch=setInterval(refreshOffers,15000);
document.addEventListener('visibilitychange',refreshOffers,{signal:disposeSignal});
disposeSignal.addEventListener('abort',()=>clearInterval(watch));
$('#refresh').onclick=()=>sync(true);
const current=()=>{if(!document.hidden&&!loading&&active!==8&&(Date.now()-cache.readAt>60000||Date.now()-cache.last>300000))sync()};
const keepFresh=setInterval(current,60000);
document.addEventListener('visibilitychange',current,{signal:disposeSignal});
disposeSignal.addEventListener('abort',()=>clearInterval(keepFresh));
window.addEventListener('focus',()=>{if(active===8&&$('#offers7')?.contentDocument?.querySelector('dialog[open],html[data-editing-costs],html[data-responding]'))return;if(active===8&&group(8).length&&!loading)checkOffer(group(8).find(x=>x.id===selected)||group(8)[0]);else if(Date.now()-cache.last>300000)sync()},{signal:disposeSignal});
sync()
}

window.CommerceDashboard={subscribe,mount(container,sandbox=false,client,store,onTasks){
if(!sandbox)container.classList.add('commerce-dashboard');
const root=container.attachShadow({mode:'open'});
root.innerHTML=`<style>
[hidden]{display:none!important}dd,b{overflow-wrap:anywhere}:host{display:block;color:#263337;font:14px/1.5 CommerceInter,Inter,Arial,sans-serif}
*{box-sizing:border-box}:host(.commerce-dashboard) .head h1{display:none}h1,h2,p{margin:0}h1{font-size:26px;letter-spacing:-.8px}h2{font-size:17px;letter-spacing:-.3px}
.head,.heading,.tools,.product,button{display:flex;align-items:center;gap:10px}.head,.heading{justify-content:space-between;flex-wrap:wrap}.heading{margin:24px 0 12px}.tools{flex-wrap:wrap}small{display:block;color:#62706d;font-size:12px;margin-top:4px}
button,a,select,input,textarea{font:inherit;color:inherit;cursor:pointer;padding:9px 13px;border:1px solid #dfe5e3;background:white;border-radius:7px;text-decoration:none;max-width:100%}
button,a{font-size:13px;font-weight:550;text-align:left}button:hover,a:hover{border-color:#82978f}button:focus-visible,a:focus-visible{outline:2px solid #237a62}
.dark,#add{background:#202124;color:white}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,248px),1fr));gap:10px}
.grid button{padding:18px 16px;min-height:92px;box-shadow:0 2px 5px #14342b0a;border-radius:10px;font-size:14px}
small{font-weight:400}.head{padding-bottom:16px;border-bottom:1px solid #e6ebe9}.grid button{border-left:3px solid #bcd4f1}.grid button:is([data-k='0'],[data-k='4'],[data-k='6']){border-left-color:#efbe83}.grid button:is([data-k='8'],[data-k='9'],[data-k='10']){border-left-color:#9acfb9}#detail .tools button[data-action]:first-child,#detail [data-tab][aria-pressed=true]{background:#202124;color:white}strong{margin-left:auto;font-size:23px}i{color:#85958e;font:21px Arial}
[aria-pressed=true]{background:#f2f8f5;border-color:#8bb5a5}section{scroll-margin:80px}
.split{display:grid;grid-template-columns:minmax(280px,36%) 1fr;gap:16px;align-items:start}
#list{display:grid;gap:6px;max-height:490px;overflow:auto}#list button{width:100%;gap:14px}img{width:72px;height:72px;object-fit:contain;background:white;border-radius:5px;flex:none}
#detail,dialog{padding:22px;border:1px solid #dfe5e3;border-radius:12px;background:white;color:inherit}#detail img{width:110px;height:110px}.product{gap:18px}.product h2{margin:6px 0}
dl{display:grid;grid-template-columns:32% 1fr;margin:18px 0}dt,dd{margin:0;padding:11px 0;border-top:1px solid #edf0ef}dt{color:#687570}dialog{width:min(440px,94vw)}dialog::backdrop{background:#142a274d}label,dialog p,dialog small{display:block;margin:15px 0}input,textarea{display:block;width:100%;cursor:text}textarea{min-height:90px}
@media(max-width:760px){.split{grid-template-columns:1fr}#list{max-height:205px}.grid{grid-template-columns:1fr 1fr}.grid button{padding:10px;gap:4px;font-size:12px}.grid i{display:none}strong{font-size:18px}#detail{padding:12px}#detail img{width:72px;height:72px}dd{padding-left:8px}}
</style>
<div class="head"><div><h1>${sandbox?'Sandbox dashboard':'Dashboard'}</h1><small>Demo data · No changes to eBay</small></div><div class="tools">${sandbox?'<select aria-label="Simulated event">'+types.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select><button id="add">Simulate event</button>':'<a href="#workspace/sandbox/dashboard">Open simulator ↗</a>'}<button id="reset">Reset demo</button></div></div>
<div class="heading"><h2>Needs attention</h2><small id="notice" role="status"></small></div><div class="grid"></div>
<section hidden><div class="heading"><h2 id="title"></h2><button id="close">Close ×</button></div><div class="split"><div id="list"></div><div id="detail"></div></div></section>
<dialog><form><h2></h2><p></p><div id="fields"></div><small>Simulation only · No external action</small><div class="tools"><button type="button" id="cancel">Cancel</button><button class="dark">Confirm demo</button></div></form></dialog>`;
const $=s=>root.querySelector(s);
if(!sandbox){
const ac=new AbortController();
$('.head small').textContent='Connected store · eBay';
$('.head .tools').innerHTML='<a href="https://resolution.ebay.com/rw/regulatory/fork" target="_blank" rel="noopener">Listing issues ↗</a><a href="#workspace/sandbox/dashboard">Sandbox</a><button id="refresh">Refresh</button>';
$('.head').insertAdjacentHTML('afterend','<small id="health"></small>');
$('#close').textContent='← Dashboard';
connect(root,client,store,ac.signal);
return ()=>{ac.abort();desk(root,null);window.SourcefyReturnDesk?.release(root)}
}
let rows,serial,active,selected,pending,offerWatch=null;
const previews=new Map();
const previewCount=key=>previews.get(key)?.count??rows.filter(r=>r.k===key).length;
function clearPreviews(){
 window.SourcefyReturnDesk?.release(root);previews.clear();
}
function previewReturns(key){
 const count=previewCount(key);
 const initial=previews.get(key)||{group:key===11?(count>1?'labels':'due'):count===2?'requests':'open'};
 window.SourcefyReturnDesk.mount(root,{mode:'sandbox',key,name:types[key][0],initial,
   report(n,group,which){
    if(active!==key||!Number.isInteger(n)||n<0||n>500)return;
    previews.set(key,{count:n,group,active:which});
    report();
   }
 });
}
function report(){
 if(!onTasks)return;
 const entries=workOrder.map(key=>({key,route:routes[key],count:previewCount(key)})).filter(g=>g.count);
 onTasks({entries,active:active>=0&&selected?active:-1,messageCount:rows.filter(r=>r.k===7).length});
}
function scenario(name){
 if(!['daily','cases','all','none'].includes(name))return;
 clearPreviews();
 offerWatch?.disconnect();offerWatch=null;desk(root,null);selected=null;active=-1;serial=100;rows=[];
 log.replaceChildren();
 if(name==='all'){reset();return;}
 for(const k of name==='daily'?[2,2,11,4,4,12,12,12,12,12,12]:name==='cases'?[8,8,6,5,3]:[])add(k,(serial+1)%products.length);
 render('');
}
function choose(key){
 if(key===-1){active=-1;selected=null;render('');return;}
 if(rows.some(r=>r.k===key))open(key);
}
function add(k,p=k%products.length,hours=8){rows.unshift({id:++serial,k,p,hours,created:Date.now()})}
function reset(){clearPreviews();offerWatch?.disconnect();offerWatch=null;selected=null;serial=100;rows=[];types.forEach((_,k)=>add(k));add(2);add(0,3,32);add(0,4,3);add(1,2);add(1,6);active=-1;render('')}
function image(r){return '<img alt="'+products[r.p][0]+'" src="https://i.ebayimg.com/images/g/'+products[r.p][1]+'/s-l140.jpg">'}
function open(k){$('.grid').hidden=true;$('.heading').hidden=true;active=k;selected=rows.find(r=>r.k===k);render('');const shell=container.closest('.sandbox-workspace');if(shell)shell.scrollTop=0;else $('section').scrollIntoView({block:'nearest'})}
function render(msg){
 report();
const focused=active===8||returnPage(active);
$('.head').hidden=focused;$('#close').hidden=focused;$('section .heading').hidden=focused;
$('.grid').hidden=!!selected&&active>=0;$('.heading').hidden=$('.grid').hidden;$('#notice').textContent=msg;
$('.grid').innerHTML=types.map(([name,hint],k)=>{
const group=rows.filter(r=>r.k===k);
if(!group.length)return '';
if(k===0)hint=group.filter(r=>r.hours<=24).length+' due within 24h';
if(returnPage(k))hint=previewCount(k)===0?'No open cases · Preview scenarios':'Preview return scenarios';
if(k===1)hint=group.filter(r=>r.p!==6).length+' revisable';
return `<button data-k="${k}" aria-pressed="${k===active}"><span><b>${name}</b><small>${hint}</small></span><strong>${previewCount(k)}</strong><i>›</i></button>`}).join('')||'<p>All caught up</p>';
$('section').hidden=!selected||active<0;
const frame=desk(root,active===8&&selected?'sandbox':null,null,rows.filter(r=>r.k===8).length);
offerWatch?.disconnect();offerWatch=null;
if(frame&&onTasks){
 const reflect=()=>{
  if(active!==8||!frame.isConnected||!frame.demoReady||!frame.hasAttribute('data-count'))return;
  const count=Number(frame.dataset.count);
  if(!Number.isInteger(count)||count<0||count>500)return;
  if(rows.filter(r=>r.k===8).length===count)return;
  rows=rows.filter(r=>r.k!==8);
  for(let i=0;i<count;i++)add(8);
  report();
 };
 offerWatch=new MutationObserver(reflect);offerWatch.observe(frame,{attributes:true,attributeFilter:['data-count']});reflect();
}
if(returnPage(active)&&selected){previewReturns(active);return}
window.SourcefyReturnDesk?.release(root);
if($('section').hidden)return;
const group=rows.filter(r=>r.k===active);
$('#title').textContent=types[active][0]+' · '+group.length;
$('#list').innerHTML=group.map(r=>`<button data-id="${r.id}" aria-pressed="${r===selected}">${image(r)}<span><b>${products[r.p][0]}</b><small>DEMO-${r.id} · ${active===0?'Ship in '+r.hours+'h':active===1?'Review case':types[active][1]}</small></span></button>`).join('');
const r=selected,[,status,desc,actions]=types[active],issue=active===1,restricted=issue&&r.p===6;
if(active===8){$('#title').textContent='Offers from Buyer';return;}
let policy=r.p===1?'Electronic equipment · Verify the FCC ID for this device before revising.':r.p===2?'Intellectual property rights · Check image and description permissions.':'Product safety · Listing not allowed. Review the safety notice before appealing.';
$('#detail').innerHTML=`<div class="product">${image(r)}<div><small>${status} · DEMO-${r.id}</small><h2>${products[r.p][0]}</h2><b>$${prices[r.p].toFixed(2)}</b> · Qty 1</div></div>
<dl><dt>${issue?'Reference ID':active===9?'Listing ID':'Reference'}</dt><dd>TEST-${active+1}-${r.id}</dd>
<dt>${issue?'Policy violation':'Status'}</dt><dd>${issue?policy:desc}</dd>
<dt>${issue?'Decision':active===9?'Audience':'Buyer'}</dt><dd>${issue?(restricted?'Not allowed':'Hidden · Revision available'):active===9?'3 interested buyers':'demo_buyer_'+r.id}</dd>
${active===0?'<dt>Ship by</dt><dd>Within '+r.hours+' hours</dd><dt>Tracking</dt><dd>Not uploaded</dd>':''}</dl>
<div class="tools">${actions.split('|').filter(a=>!restricted||a!=='Revise listing').map(a=>'<button data-action="'+a+'">'+a+'</button>').join('')}</div>`;
}
$('.grid').onclick=e=>{const b=e.target.closest('[data-k]');if(b)open(+b.dataset.k)};
$('#list').onclick=e=>{const b=e.target.closest('[data-id]');if(b){selected=rows.find(r=>r.id===+b.dataset.id);render('')}};
$('#close').onclick=()=>{active=-1;render('')};
$('#close').textContent='← Dashboard';$('#reset').onclick=()=>{desk(root,null);reset();log.replaceChildren()};
if(sandbox)$('#add').onclick=()=>{const k=+$('select').value;if(k===8&&active===8&&$('#offers7')){$('#offers7').contentWindow.receiveDemo?.();return}if(returnPage(k))previews.delete(k);add(k);open(k);$('#title').textContent+=' · Added DEMO-'+serial};
const log=document.createElement('div');log.setAttribute('aria-live','polite');root.append(log);
const dlg=$('dialog');
$('#cancel').onclick=()=>dlg.close();
$('#detail').onclick=e=>{
const a=e.target.dataset.action;if(!a)return;
pending=a;$('dialog h2').textContent=a;$('dialog p').textContent=products[selected.p][0]+' · DEMO-'+selected.id;
const price=prices[selected.p];
$('form .dark').textContent=a==='Reply'?'Send demo message':'Confirm demo';$('#fields').innerHTML=a==='Add tracking'?'<label>Carrier<input required pattern=".*[^ ].*"></label><label>Tracking number<input required pattern=".*[^ ].*"></label>':
/Counteroffer|Send offer/.test(a)?'<label>Offer in USD<input type="number" step=".01" required min="'+(active===8?'18.01':'0.01')+'" max="'+(price-.01).toFixed(2)+'"></label>':
a==='Revise listing'?'<label>Listing title<input required maxlength="80" value="'+products[selected.p][0]+'"></label><label>Policy correction<textarea required></textarea></label>':
/Reply|appeal|evidence|feedback/.test(a)?'<label>'+a+'<textarea required></textarea></label>':'<p>'+(/refund|dispute/i.test(a)?'$'+price.toFixed(2)+' · ':'')+'Confirm this simulated action?</p>';
dlg.showModal()
};
$('form').onsubmit=e=>{
e.preventDefault();
for(const f of root.querySelectorAll('#fields input,#fields textarea'))if(!f.value.trim()){f.value='';f.reportValidity();return}
dlg.close();const id=selected.id;const draft=$('#fields textarea')?.value||(active===8&&pending==='Counteroffer'?'USD '+$('#fields input').value:'');
rows=rows.filter(r=>r!==selected);
selected=rows.find(r=>r.k===active);
const entry=document.createElement('p');entry.style.cssText='margin-top:12px;padding:14px;background:#f4f7f6;overflow-wrap:anywhere';entry.textContent='DEMO-'+id+' · '+pending+' simulated'+(draft?' · '+draft:'');log.prepend(entry);active=-1;render('Demo updated')
};
reset();
const release=()=>{clearPreviews();offerWatch?.disconnect();desk(root,null);if(dlg.open)dlg.close()};
return Object.assign(release,{choose,scenario});
}};
})();
