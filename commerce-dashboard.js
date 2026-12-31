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
['Awaiting feedback','Delivered','Delivery confirmed · Feedback not yet left','Leave feedback']];
const prices=[24.99,45.99,33.49,37.99,11.49,31.49,39.49,33.49,24.99,74.49,31.49];
const snapshots=new WeakMap();
function desk(root,mode,update){
const split=root.querySelector('.split');
let frame=root.querySelector('#offers7');
split.hidden=!!mode;
if(!mode){frame?.remove();return}
if(!frame){
 frame=document.createElement('iframe');
 frame.id='offers7';frame.title=mode==='live'?'Buyer Offers':'Sandbox buyer offers';
 frame.style.cssText='display:block;width:100%;height:clamp(560px,78vh,1050px);border:none;border-radius:12px;background:#f6f7fa';
 frame.onload=()=>{
 frame.update?.();
 const doc=frame.contentDocument;
 const size=new ResizeObserver(()=>{if(!frame.isConnected)return size.disconnect();frame.style.height=(doc.body.offsetHeight+72)+'px'});
 size.observe(doc.body);
 if(mode==='sandbox')new MutationObserver(()=>{root.querySelector('#title').textContent='Offers from Buyer · '+frame.dataset.count}).observe(frame,{attributes:true,attributeFilter:['data-count']});
};
 frame.src='./offer-desk-v7.html?v=25&'+mode;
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
let cache=snapshots.get(client);
if(!cache||cache.store!==store){cache={store,rows:[],extra:{},failed:[],last:0};snapshots.set(client,cache)}
const routes=['ship','issues','returns','cancellations','refunds','inquiries','disputes','messages','buyer-offers','eligible','feedback'];
let active=routes.indexOf(location.hash.split('/')[2]),selected,loading=false,failed=false;
const group=k=>k<5?cache.rows.filter(x=>x.k===k):cache.extra[k]||[];
const date=v=>v?new Date(v).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' PT':'';
function pic(r){return /^https:\/\/i\.ebayimg\.com\//.test(r.image)?'<img loading="lazy" alt="" src="'+escape(r.image)+'">':''}
let checking=false;
async function checkOffer(r){
if(checking||disposeSignal.aborted)return;
checking=true;
try{
const {data,error}=await client.functions.invoke('sourcefy-attention',{body:{store_id:store,offersOnly:true,offerItem:r.item}});
if(error||!Array.isArray(data?.out?.[8])||data.failed?.includes(8))throw Error();
const offset=SourcefyOfferClock.serverOffset(data.now);
for(const offer of data.out[8])offer.offset=offset;
const current=new Map(data.out[8].map(x=>[x.id,x]));
const fresh=current.get(r.id);
// One complete eBay response retires all superseded timers. A partial
// response cannot prove an offer missing from this page has ended.
const complete=Array.isArray(data.partial)&&!data.partial.includes(8);
const retained=group(8).filter(row=>{
 const update=current.get(row.id);
 if(!update)return !complete;
 row.expires=update.expires;row.offset=offset;
 current.delete(row.id);
 return true;
});
cache.extra[8]=retained.concat([...current.values()]);
if(!fresh){if(!complete)throw Error();return}
if(!r.asin){
 const links=await client.rpc('ebay_supplier_products_get',{target:store,item_ids:[r.item]});
 if(!links.error)r.asin=links.data?.[r.item];
}
Object.assign(r,fresh,{error:false,checked:Date.now(),history:fresh.history||[]});
}catch{r.error=true;r.checked=Date.now()}
finally{checking=false;render()}
}
function render(){
if(disposeSignal.aborted)return;
const grid=$('.grid'),section=$('section');
root.host.dataset.offerPage=String(active===8);
const pageLabel=root.host.closest('.om')?.querySelector('.ws-current-page');
if(pageLabel)pageLabel.textContent=active===8?'Buyer Offers':'Dashboard';
$('.head').hidden=active===8;
$('#health').hidden=active===8;
section.querySelector('.heading').hidden=active===8&&group(8).length>0;
$('#close').hidden=active===8;
grid.hidden=active>=0;$('.heading').hidden=active>=0;section.hidden=active<0;
$('#notice').textContent=loading?'Checking store…':failed?'Sync unavailable · Check again':cache.stamp?'Orders synced '+date(cache.stamp):'No synced orders';
$('#refresh').disabled=loading;
$('#health').textContent=cache.failed.length?'Unavailable · '+cache.failed.map(k=>types[k][0]).join(', '):'';
grid.innerHTML=types.map(([name],k)=>{
const rows=group(k);if(!rows.length)return '';
let hint=k===10?'eBay feedback queue · first page':k===5&&rows.every(x=>x.status==='WAITING_BUYER_RESPONSE')?'Waiting for buyers':k===4?'Sourcefy flag':k===2?'Review return status':'View details';
if(!k){let deadlines=rows.map(r=>Date.parse(r.due)-Date.now());let late=deadlines.filter(d=>d<0).length;hint=deadlines.filter(d=>d>=0&&d<=86400000).length+' due within 24h'+(late?' · '+late+' overdue':'')}
return '<button data-k="'+k+'"><span><b>'+name+'</b><small>'+hint+'</small></span><strong>'+rows.length+(cache.partial?.includes(k)?'+':'')+'</strong><i>›</i></button>'
}).join('')||'<p>'+(loading?'Loading store activity…':'No confirmed pending tasks')+'</p>';
if(active<0){desk(root,null);return}
let rows=group(active),r=rows.find(x=>x.id===selected)||rows[0];
$('#title').textContent=types[active][0]+' · '+rows.length+(cache.partial?.includes(active)?' shown · more on eBay':'');
$('#list').innerHTML=rows.map((x,i)=>'<button data-row="'+i+'" aria-pressed="'+(x===r)+'">'+pic(x)+'<span><b>'+escape(x.title||x.item||x.id)+'</b><small>'+escape(x.id)+' · '+escape(active===0?'Awaiting shipment':String(x.status||'').replaceAll('_',' '))+'</small></span></button>').join('');
desk(root,active===8&&r?'live':null,w=>w.showStore?.(rows,r.id,{
 store,select:id=>{selected=id;render()},
 async send(id,decision,counter){
 const row=group(8).find(x=>x.id===id);
 if(!row||row!==r||disposeSignal.aborted||active!==8)throw Error('Offer changed. Refresh and review again.');
 const {data,error}=await client.functions.invoke('sourcefy-attention',{body:{store_id:store,decision,counter,offerItem:row.item,offerId:id,price:+row.price,quantity:+row.qty,confirm:true}});
 if(error||!data?.confirmed)throw Error(data?.error||'Unconfirmed. Check eBay before retrying.')
 },
 done(id,decision){cache.extra[8]=group(8).filter(x=>x.id!==id);selected=null;render();$('#notice').textContent='eBay confirmed · '+decision}
}));
if(active===8&&r){
 if(!loading&&Date.now()-(r.checked||0)>60000)checkOffer(r);
 return
}
$('#detail').innerHTML=!r?'No pending records':('<div class="product">'+pic(r)+'<h2>'+escape(r.title||r.item||r.id)+'</h2></div><dl>'+[['Reference',r.id],['Order ID',r.order!==r.id?r.order:null],['Product ID',r.item],['Buyer',r.buyer],['Quantity',r.qty],['Order total',r.price&&[r.price,r.currency].join(' ')],['Status',active===0?'Awaiting shipment':String(r.status||'').replaceAll('_',' ')],['Sourcefy',active===0&&r.status!=='NOT_STARTED'&&r.status],['Ship by',active===0&&date(r.due)],['Response date',date(r.respond)]].filter(x=>x[1]).map(([l,v])=>'<dt>'+l+'</dt><dd>'+escape(v)+'</dd>').join('')+'</dl><a href="'+urls[active]+'">'+(urls[active].startsWith('#')?'Open '+(active===7?'Messages':'Orders'):'Open eBay')+' →</a>');
}
let timer;
function schedule(){clearTimeout(timer);timer=setTimeout(()=>loading?schedule():sync(false,true),900)}
window.addEventListener('sourcefy-attention',e=>{if(e.detail===store)schedule()},{signal:disposeSignal});
disposeSignal.addEventListener('abort',()=>clearTimeout(timer));
async function sync(force=false,ordersOnly=false){
if(loading||disposeSignal.aborted)return;
loading=true;failed=false;render();
try{
const primary=client.rpc('sourcefy_attention',{target:store}).then(({data,error})=>{if(error||!data)failed=true;else{cache.rows=data.rows;cache.stamp=data.stamp}render()});
const other=async()=>{
if(ordersOnly)return;
if(!force&&Date.now()-cache.last<300000)return;
try{
const {data,error}=await client.functions.invoke('sourcefy-attention',{body:{store_id:store}});
if(error||!data?.out)throw Error();
const offset=SourcefyOfferClock.serverOffset(data.now);
let rows=Object.values(data.out).flat(),ids=[...new Set(rows.map(x=>x.item).filter(Boolean).map(String))];
if(ids.length){let {data:items}=await client.rpc('sourcefy_attention',{target:store,items:ids.slice(0,500)});for(const r of rows)if(items?.[r.item])Object.assign(r,items[r.item])}
for(const o of data.out[8]||[])o.offset=offset;Object.assign(cache.extra,data.out);cache.partial=data.partial;cache.failed=data.failed;cache.last=Date.now()
}catch{cache.failed=[5,6,7,8,9,10]}
};
await Promise.all([primary,other()])
}catch{failed=true}finally{loading=false;render()}
}

$('.grid').onclick=e=>{let b=e.target.closest('[data-k]');if(!b)return;active=+b.dataset.k;history.pushState({...history.state,workspaceDepth:(history.state?.workspaceDepth||0)+1,taskView:true},"","#workspace/dashboard/"+routes[active]);selected=null;render();root.host.scrollTop=0};
$('#list').onclick=e=>{let b=e.target.closest('[data-row]');if(b){selected=group(active)[+b.dataset.row].id;render()}};
$('#close').onclick=()=>{if(history.state?.taskView){history.back();return}history.replaceState(history.state,'','#workspace/dashboard');active=-1;render()};
const watch=setInterval(()=>{if(active===8&&!$('#offers7')?.contentDocument?.querySelector('dialog[open],html[data-editing-costs]')&&!document.hidden&&!loading&&!checking&&group(8).length){const r=group(8).find(x=>x.id===selected)||group(8)[0];if(Date.now()-(r.checked||0)>60000)checkOffer(r)}},15000);
disposeSignal.addEventListener('abort',()=>clearInterval(watch));
$('#refresh').onclick=()=>sync(true);
window.addEventListener('focus',()=>{if(active===8&&group(8).length&&!$('#offers7')?.contentDocument?.querySelector('dialog[open],html[data-editing-costs]')&&!loading)checkOffer(group(8).find(x=>x.id===selected)||group(8)[0]);else if(Date.now()-cache.last>300000)sync()},{signal:disposeSignal});
sync()
}

window.CommerceDashboard={mount(container,sandbox=false,client,store){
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
return ()=>ac.abort()
}
let rows,serial,active,selected,pending;
function add(k,p=k,hours=8){rows.unshift({id:++serial,k,p,hours,created:Date.now()})}
function reset(){selected=null;serial=100;rows=[];types.forEach((_,k)=>add(k));add(0,3,32);add(0,4,3);add(1,2);add(1,6);active=-1;render('')}
function image(r){return '<img alt="'+products[r.p][0]+'" src="https://i.ebayimg.com/images/g/'+products[r.p][1]+'/s-l140.jpg">'}
function open(k){$('.grid').hidden=true;$('.heading').hidden=true;active=k;selected=rows.find(r=>r.k===k);render('');$('section').scrollIntoView({block:'nearest'})}
function render(msg){
$('.head').hidden=active===8;$('#close').hidden=active===8;$('section .heading').hidden=active===8;
$('.grid').hidden=!!selected&&active>=0;$('.heading').hidden=$('.grid').hidden;$('#notice').textContent=msg;
$('.grid').innerHTML=types.map(([name,hint],k)=>{
const group=rows.filter(r=>r.k===k);
if(!group.length)return '';
if(k===0)hint=group.filter(r=>r.hours<=24).length+' due within 24h';
if(k===1)hint=group.filter(r=>r.p!==6).length+' revisable';
return `<button data-k="${k}" aria-pressed="${k===active}"><span><b>${name}</b><small>${hint}</small></span><strong>${group.length}</strong><i>›</i></button>`}).join('')||'<p>All caught up</p>';
$('section').hidden=!selected||active<0;
desk(root,active===8&&selected?'sandbox':null);if($('section').hidden)return;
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
if(sandbox)$('#add').onclick=()=>{const k=+$('select').value;if(k===8&&active===8&&$('#offers7')){$('#offers7').contentWindow.receiveDemo?.();return}add(k);open(k);$('#title').textContent+=' · Added DEMO-'+serial};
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
reset();return ()=>{if(dlg.open)dlg.close()};
}};
})();
