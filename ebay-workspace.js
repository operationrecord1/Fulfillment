(function(){'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=window.EbayPresentation;
const formatAmount=x=>x?.value!=null?new Intl.NumberFormat('en-US',{style:'currency',currency:x.currency||'USD'}).format(Number(x.value)):'—';
const compactOrderDate=value=>date(value).replace(/^([A-Za-z]{6,})(?= )/,month=>month.slice(0,3)).replace(',','');
const date=x=>x?new Date(x).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'America/Los_Angeles'}):'—';
const human=x=>String(x||'Unknown').toLowerCase().replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
const safeImage=x=>{try{const u=new URL(x);return u.protocol==='https:'&&/(^|\.)ebayimg\.com$/.test(u.hostname)?u.href:'';}catch{return '';}};
window.EbayWorkspace={mount({container,client,storeId,view='orders',listingSection='active',readOnly=false,variationDisplay=true,navigate,workspace,readWorkspace,onExpenses}){
 let platformOptions=workspace?.options||{},supplierLinks={},supplierError='',earningsMessage='',disposed=false,request=0,page=1,query='',filter=view==='listings'?window.ListingNavigation.initialStock(listingSection):'',total=0,timer,debounce,rows=[],rowSignature='',inflight=0,polls=0,savedReloadQueued=false;
 const selected=new Set(),excluded=new Set();let allSelected=false;const isSelected=id=>allSelected?!excluded.has(String(id)):selected.has(String(id));
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-2l2 2M4 17l2 2a7 7 0 0 0 12-2"/></svg>';
 container.className='ebay-workspace commerce-'+view;
 container.innerHTML=`<div class="ebay-page-head"><div><span class="ebay-kicker">CONNECTED COMMERCE</span><h1><span class="ebay-page-name">${human(view)}</span></h1><p>${view==='orders'?'From sale to fulfillment. Every order, clearly organized.':'Your live catalog. Inventory, performance and product details.'}</p></div><div class="ebay-store-tools"><span class="ebay-store-pill"><i></i><span id="ebay-seller-name">Connected store</span></span><button class="ebay-resync" type="button">${icon}Resync store</button><a class="ebay-connect-link" href="#connect-ebay">Manage connection ↗</a></div></div><nav class="ebay-tabs" aria-label="eBay pages"><a href="#workspace/orders" ${view==='orders'?'aria-current="page"':''}>Orders</a><a href="#workspace/listings" ${view==='listings'?'aria-current="page"':''}>Listings</a></nav><p class="ebay-event-status" role="status"></p><div class="ebay-metrics" aria-label="Store summary"></div><section class="ebay-data-panel"><div class="ebay-toolbar"><div><h2>${view==='listings'?'Active Listings':human(view)} <span class="ebay-count"></span></h2><p class="ebay-sync-time">Checking your store…</p></div><div class="ebay-filters"><input type="search" aria-label="Search eBay ${view}" placeholder="${view==='orders'?'Search order ID, product or buyer':'Search listing ID or product'}"><select aria-label="${view==='orders'?'Order':'Listing'} status"><option value="">All statuses</option>${(view==='listings'?['ACTIVE','ENDED','SCHEDULED','UNAVAILABLE']:['NOT_STARTED','IN_PROGRESS','FULFILLED','CANCELLED']).map(x=>`<option value="${x}" ${filter===x?'selected':''}>${human(x)}</option>`).join('')}</select></div></div><div class="ebay-notice" role="status" aria-live="polite"></div><div class="ebay-table-scroll"><table class="ebay-table">${view==='orders'?'<colgroup>'+[286,73,234,145,115,168,44.5,180,160,220,190,280,220].map(w=>'<col style="width:'+w+'px">').join('')+'</colgroup>':''}<thead><tr>${(view==='orders'?['Product','Quantity','Order ID','Price','Profit','Order Status','','Date','Platform','Item ID','Customer Name','Address','Tracking']:listingSection==='performance'?['Product','Views','Impressions','CTR','Conversion Rate','Sold','Last Revised','DWS','']:['Product','Item ID','SKU','Variations','Price','Profit','Quantity',...(variationDisplay?['Available','On Hold','Out of Stock','Total']:[]),'Last Stock Update','Sold','Views','Impressions','CTR','Conversion Rate','Watchers','Listed','Last Revised','DWS','']).map(x=>`<th scope="col">${x==='Product'?'<input type="checkbox" class="commerce-select-all" aria-label="Select all rows on this page"> ':''}<span class="commerce-header-label${view==="listings"&&["Listed","Last Revised","Conversion Rate","Last Stock Update"].includes(x)?" listing-wide":""}">${x}</span></th>`).join('')}</tr></thead><tbody></tbody></table><div class="ebay-empty" hidden></div></div><nav class="sheet-pagination commerce-pagination" aria-label="Commerce pages"></nav></section><p class="ebay-footnote">${view==='orders'?'eBay orders with matching Dashboard records · Buy information is shown only when recorded. Profit uses recorded earnings and costs; missing costs are not estimated.':'Active listings are shown by default. Ended listings are kept separately. Traffic metrics reflect eBay reporting availability.'}</p><dialog class="ebay-detail"><button class="ebay-close" aria-label="Close details">×</button><div class="ebay-detail-body"></div></dialog>`;
 const $=s=>container.querySelector(s),notice=$('.ebay-notice');
 if(readOnly){for(const selector of ['.ebay-tabs','.ebay-resync','.ebay-connect-link'])$(selector).style.setProperty('display','none','important');}
 let catalog=null,listingResizeFrame=0;
 if(view==='listings'){
  catalog=window.ListingNavigation.mountCatalog(container,listingSection,next=>{
   clearTimeout(debounce);
   filter=next;
   page=1;
   resetSelection();
   syncSelection();
   catalog.scope(filter);
   window.ListingNavigation.saveStockRoute(filter);
   container.scrollLeft=0;
   load();
  });
  catalog.scope(filter);
  notice.addEventListener('click',e=>{if(e.target.closest('[data-retry-listing]'))load();});
 }
 const mobileOrderTitles=window.matchMedia('(width < 1025px)');
 const desktopOrderTitles=window.matchMedia('(width >= 1025px)');
 const cleanOrderTitle=value=>typeof value==='string'?value.trim():'';
 const savedTitles=new Map();
 const savedTitleItemIds=new Map();
 let titleFrame=0,columnFrame=0;
 let titlesFitted=false;
 let titleFitCache=new WeakMap();
 function fitOrderTitles(){
  if(view!=='orders'||disposed)return;
  const fitting=mobileOrderTitles.matches||desktopOrderTitles.matches;
  if(!fitting&&!titlesFitted)return;
  titlesFitted=fitting;
  // Sidebar movement often leaves fixed-width order titles unchanged. Read
  // dimensions first and leave their word visibility untouched in that case.
  const titles=[...container.querySelectorAll('.commerce-title[data-full-title]')].filter(title=>{
   const box=title.getBoundingClientRect();if(!box.width)return false;
   const style=getComputedStyle(title);
   const key=JSON.stringify([box.width,box.height,style.font,style.letterSpacing,style.lineHeight,title.dataset.fullTitle,fitting,mobileOrderTitles.matches]);
   if(titleFitCache.get(title)===key)return false;
   titleFitCache.set(title,key);return true;
  });
  for(const title of titles){
   for(const word of title.querySelectorAll('[hidden]'))word.hidden=false;
   const dots=title.querySelector('.commerce-title-ellipsis');
   if(dots)dots.hidden=true;
  }
  if(!fitting)return;
  const truncations=[];
  const limitLength=mobileOrderTitles.matches;
  for(const title of titles){
   const words=[...title.querySelectorAll('.commerce-title-word')];
   const dots=title.querySelector('.commerce-title-ellipsis');
   const box=title.getBoundingClientRect();
   if(!dots||!box.width)continue;
   let previewLength=0;
   const firstHidden=words.findIndex(word=>{
    if(limitLength)previewLength+=Array.from(word.textContent).length+(previewLength?1:0);
    const rect=word.getBoundingClientRect();
    return previewLength>80||rect.right>box.right+.25||rect.bottom>box.bottom+.25;
   });
   if(firstHidden>=0)truncations.push({words,dots,box,firstHidden});
  }
  // Read the rows together before changing them, so resizing does not force layout per order.
  for(const entry of truncations){
   for(let i=entry.firstHidden;i<entry.words.length;i++)entry.words[i].hidden=true;
   entry.dots.hidden=false;
  }
  let pending=truncations;
  while(pending.length){
   pending=pending.filter(({dots,box,firstHidden})=>{
    if(!firstHidden)return false;
    const rect=dots.getBoundingClientRect();
    return rect.right>box.right+.25||rect.bottom>box.bottom+.25;
   });
   for(const entry of pending)entry.words[--entry.firstHidden].hidden=true;
  }
 }
 const badgeBounds=new Map();
 let badgeMeasure;
 function fitBadgeBacking(){
  const badges=[...container.querySelectorAll('.commerce-badge-ink')];
  const updates=[];
  badgeMeasure??=document.createElement('canvas').getContext('2d');
  if(!badgeMeasure)return;
  for(const badge of badges){
   const marker=badge.firstElementChild;
   const value=badge.textContent.toUpperCase();
   const computed=getComputedStyle(badge);
   const scale=4;
   const font=computed.fontStyle+' '+computed.fontWeight+' '+(parseFloat(computed.fontSize)*scale)+'px '+computed.fontFamily;
   const spacing=computed.letterSpacing==='normal'?'0px':(parseFloat(computed.letterSpacing)*scale)+'px';
   const kerning=computed.fontKerning;
   const key=JSON.stringify([font,spacing,kerning,value]);
   const textRange=document.createRange();
   textRange.selectNode(badge.lastChild);
   const textBox=textRange.getBoundingClientRect();
   const baseline=marker.getBoundingClientRect();
   if(!textBox.width)continue;
   const origin=textBox.left-baseline.left;
   const placement=key+':'+origin;
   if(marker.dataset.bounds===placement)continue;
   let bounds=badgeBounds.get(key);
   if(!bounds){
    badgeMeasure.font=font;
    badgeMeasure.letterSpacing=spacing;
    badgeMeasure.fontKerning=kerning;
    const m=badgeMeasure.measureText(value);
    const padding=1;
    bounds=[-m.actualBoundingBoxLeft/scale-padding,-m.actualBoundingBoxAscent/scale-padding,
     (m.actualBoundingBoxLeft+m.actualBoundingBoxRight)/scale+2*padding,
     (m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)/scale+2*padding];
    badgeBounds.set(key,bounds);
   }
   updates.push([marker,placement,bounds,origin]);
  }
  for(const [marker,key,[x,y,width,height],origin] of updates){
   marker.style.cssText='--badge-x:'+(x+origin)+'px;--badge-y:'+y+'px;--badge-width:'+width+'px;--badge-height:'+height+'px';
   marker.dataset.bounds=key;
  }
 }
 function scheduleOrderTitles(){
  if(view==='orders'&&!titleFrame)titleFrame=requestAnimationFrame(()=>{
   titleFrame=0;
   fitOrderTitles();
   fitBadgeBacking();
  });
 }
 const toolsFirst=window.matchMedia('(1025px <= width <= 1250px)');
 const sharedDesktop=window.matchMedia('(1025px <= width <= 2560px)');
 const insetDate=window.matchMedia('(1250px < width <= 2560px)');
 const itemIdFirst=window.matchMedia('(1441px <= width <= 2560px)');
 function syncOrderColumnOrder(){
  if(view!=='orders')return;
  const table=$('.ebay-table'),first=toolsFirst.matches;
  for(const row of table.querySelectorAll('colgroup,thead tr,tbody tr')){
   if(row.children.length<10)continue;
   if(!itemIdFirst.matches&&row.children[2].classList.contains('order-leading-item')){
    const item=row.children[2];
    row.insertBefore(item,row.children[10]);
    item.classList.remove('order-leading-item');
   }
   if((row.dataset.toolsFirst==='true')!==first){
    row.insertBefore(row.children[6],row.children[5]);
    row.dataset.toolsFirst=String(first);
   }
   if(itemIdFirst.matches&&!row.children[2].classList.contains('order-leading-item')){
    const item=row.children[9];
    item.classList.add('order-leading-item');
    row.insertBefore(item,row.children[2]);
   }
  }
 }
 if(view==='orders'){
  for(const breakpoint of [toolsFirst,sharedDesktop,insetDate,itemIdFirst])breakpoint.addEventListener('change',resizeOrderColumns);
  syncOrderColumnOrder();
  mobileOrderTitles.addEventListener('change',scheduleOrderTitles);
  desktopOrderTitles.addEventListener('change',scheduleOrderTitles);
  document.fonts.ready.then(()=>{if(!disposed){titleFitCache=new WeakMap();badgeBounds.clear();for(const marker of container.querySelectorAll(".commerce-badge-baseline"))delete marker.dataset.bounds;scheduleOrderTitles();}});
 }
 function resizeOrderColumns(){
  if(!columnFrame)columnFrame=requestAnimationFrame(()=>{
   columnFrame=0;
   if(disposed)return;
   syncOrderColumnOrder();
   sizeOrderColumns();
  });
 }
 function sizeOrderColumns(){
  if(disposed||view!=='orders')return;
  const table=$('.ebay-table'),compact=sharedDesktop.matches,probe=document.createElement('div');
  probe.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font-family:CommerceInter,Inter,sans-serif;font-size:13px;font-variant-numeric:tabular-nums;pointer-events:none';
  const samples=new Map();
  const sample=(text,weight,size=13)=>{
   const key=JSON.stringify([text,weight,size]);
   if(!samples.has(key)){
    const element=document.createElement('span');
    element.style.cssText='display:inline-block;font-size:'+size+'px;font-weight:'+weight;
    element.textContent=text;
    probe.append(element);
    samples.set(key,element);
   }
   return samples.get(key);
  };
  const idSample=sample('888-8888888-8888888','500');
  const priceSamples=[sample(toolsFirst.matches?'$999.99':'-$9,999.99','500')];
  if(toolsFirst.matches)for(const row of rows){
   const order=P.order(row);
   for(const [value,currency] of [[order.totalCost,'USD'],[order.earning,order.currency]]){
    if(value!==null)priceSamples.push(sample(formatAmount({value:Math.abs(value),currency}),'500'));
   }
  }
  const profitSample=sample('$999.99','600');
  const marginSample=sample(toolsFirst.matches?'-100.00%':'· -100.00%','500',12);
  container.append(probe);
  const width=element=>element.getBoundingClientRect().width;
  const id=width(idSample),money=Math.max(...priceSamples.map(width)),profit=width(profitSample),margin=width(marginSample);
  const profitColumn=toolsFirst.matches?Math.max(profit,margin)+6:profit+margin+23;
  const dateColumn=compact?151.5625+(insetDate.matches?15:0):180;
  probe.remove();
  const widths=[286,73,8+30+5+24+5+id+10,30+4+money+(toolsFirst.matches?10:15),profitColumn,toolsFirst.matches?213:168,44.5,dateColumn,compact?179:160,compact?193.09375:220,compact?196:190,compact?286:280,compact?208:220];const columnWidths=widths.slice();
  if(toolsFirst.matches)[columnWidths[5],columnWidths[6]]=[columnWidths[6],columnWidths[5]];
  if(itemIdFirst.matches)columnWidths.splice(2,0,columnWidths.splice(9,1)[0]);
  table.querySelectorAll('col').forEach((col,i)=>col.style.width=columnWidths[i]+'px');
  const orderIdLeft=widths[0]+widths[1]+(itemIdFirst.matches?widths[9]:0);
  container.style.setProperty('--order-id-left',orderIdLeft+'px');table.style.width=table.style.minWidth=widths.reduce((a,b)=>a+b,0)+'px';container.style.setProperty('--order-price-left',(orderIdLeft+widths[2])+'px');container.style.setProperty('--order-profit-left',(orderIdLeft+widths[2]+widths[3])+'px');container.style.setProperty('--order-status-left',(orderIdLeft+widths[2]+widths[3]+widths[4])+'px');container.style.setProperty('--order-money-width',money+'px');container.style.setProperty('--order-profit-width',profit+'px');sizeScrollCanvas();}
 if(view==='orders')Promise.all(['400','500','600'].map(weight=>document.fonts.load(weight+' 13px CommerceInter'))).then(sizeOrderColumns);

 if(view==='orders'){
  $('.ebay-sync-time').classList.add('orders-sync-history');
  container.prepend($('.ebay-sync-time'));
  // Keep these labels independent of the current page of orders until the rules are defined.
  const heading=$('.ebay-toolbar > div:first-child');
  heading.classList.add('orders-toolbar-heading');
  const slot=document.createElement('div');
  slot.className='orders-toolbar-slot';
  const checks=document.createElement('ul');
  checks.className='orders-toolbar-checks';
  checks.setAttribute('aria-label','Order checks');
  checks.innerHTML=`
   <li><svg viewBox="0 0 24 24" aria-hidden="true" stroke="#2864a7"><path d="M19 9V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M7 2v4m8-4v4M3 9h15"/><circle cx="16.5" cy="16.5" r="5.5"/><path d="M16.5 13.5v3l2 1"/></svg>Due Today</li>
   <li><svg viewBox="0 0 24 24" aria-hidden="true" stroke="#b22d2b"><circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12h4"/></svg>Overdue</li>
   <li><svg viewBox="0 0 24 24" aria-hidden="true" stroke="#926007"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5m0 4v.1"/></svg>Missing Cost</li>
   <li><svg viewBox="0 0 24 24" aria-hidden="true" stroke="#7154ab"><path d="M4 17H2V5h12v12H8m6-9h4l4 5v4h-2m-4 0h-2"/><circle cx="6" cy="17" r="2.2"/><circle cx="18" cy="17" r="2.2"/></svg>Tracking Pending</li>`;
  slot.append(checks);
  heading.append(slot);
 }
 const sizeKey='fulfillment-commerce-page-size:'+view;let savedSize;try{savedSize=Number(localStorage.getItem(sizeKey));}catch{}
 let size=[50,100,200].includes(savedSize)?savedSize:100,overview=null;
 if(view==='orders'){const overviewHost=document.createElement('section');overviewHost.className='orders-overview';$('.ebay-metrics').before(overviewHost);$('.ebay-metrics').hidden=true;overview=window.OrdersOverview.mount(overviewHost,{initial:workspace,read:readWorkspace,onExpenses,onPeriod:()=>{resetSelection();page=1;rows=[];rowSignature='';$('tbody').replaceChildren();$('.commerce-pagination').textContent='Loading selected period…';load();}});}
 {const canvas=document.createElement('div');canvas.className=view==='orders'?'orders-page-canvas':'listings-page-canvas';while(container.firstChild)canvas.append(container.firstChild);container.append(canvas);}

 function sizeScrollCanvas(){
  const widthFloor=view==='orders'&&window.matchMedia("(width < 320px)").matches?0:260;
  const available=Math.max(widthFloor,container.clientWidth-20),mobile=window.innerWidth<=700,all=false,limit=2200;
  const referenceWidth=listingSection==='performance'?available:Math.min(limit,window.innerWidth>=1600?available:Math.max(2000,available));
  const kpi=view==='orders'&&window.innerWidth<600?available*3+8:referenceWidth;
  const charts=referenceWidth;
  container.style.setProperty('--workspace-view-width',available+'px');
  const table=(view==='orders'?window.innerWidth<1025:mobile)?available:(view==='orders'?parseFloat($('.ebay-table').style.width)||2180:1420);
  const width=Math.max(Math.min(limit,available),table,all?available:kpi,all?available:charts),margin=Math.max(0,(available-width)/2);
  container.style.setProperty('--commerce-canvas-width',width+'px');container.style.setProperty('--commerce-canvas-margin',margin+'px');
  container.style.setProperty('--commerce-visible-width',Math.min(available,limit)+'px');
  for(const [name,value] of [['kpi',kpi],['chart',charts]]){container.style.setProperty('--commerce-'+name+'-width',value+'px');container.style.setProperty('--commerce-'+name+'-left',(10+Math.min(0,available-value))+'px');}
 }
 const canvasResize=new ResizeObserver(()=>{
  if(catalog){
   if(!listingResizeFrame)listingResizeFrame=requestAnimationFrame(()=>{listingResizeFrame=0;if(!disposed)sizeScrollCanvas();});
  }else{sizeScrollCanvas();scheduleOrderTitles();}
 });
 canvasResize.observe(container);
 sizeScrollCanvas();
 const pagerProto=window.OrderSheetGrid.prototype;
 const pager={host:container,scroll:container,showPopup:pagerProto.showPopup,closePopup:pagerProto.closePopup,async changePage(next,nextSize=size){if(inflight)return;this.closePopup();size=nextSize;try{localStorage.setItem(sizeKey,String(size));}catch{}page=Math.max(1,Math.min(Math.ceil(total/size)||1,Math.trunc(next)||1));await load();}};
 function paintPagination(){pager.page=page;pager.pageSize=size;pager.totalPages=Math.max(1,Math.ceil(total/size));pagerProto.paintPagination.call(pager);}
 const pagerOutside=e=>{if(pager.popup&&!pager.popup.contains(e.target)&&!pager.popupAnchor?.contains(e.target))pager.closePopup();};
 document.addEventListener('pointerdown',pagerOutside);
 const pagerScroll=()=>pager.closePopup();container.addEventListener('scroll',pagerScroll,{passive:true});
 function metric(label,value,note=''){return `<article><span>${label}</span><strong>${Number(value||0).toLocaleString()}</strong><small>${note}</small></article>`;}
 const muted=text=>'<span class="commerce-unlinked">'+esc(text)+'</span>';
 const link=(text,href)=>P.url(href)?'<a class="commerce-link" href="'+esc(P.url(href))+'" target="_blank" rel="noopener noreferrer">'+esc(text)+' <span aria-hidden="true">↗</span></a>':esc(text);
 const badgeInk=label=>'<span class="commerce-badge-ink"><span class="commerce-badge-baseline" aria-hidden="true"></span>'+esc(label)+'</span>';
 const field=(label,value)=>'<div class="commerce-field"><span'+(/^(BUY|SELL)$/.test(label)?' data-orders-side-label="'+label+'"':'')+'>'+(/^(BUY|SELL)$/.test(label)?'<span>'+(view==='orders'?badgeInk(label):esc(label))+'</span>':esc(label))+'</span><div>'+value+'</div></div>';
 const list=(items,empty='Not recorded')=>items?.length?items.map(esc).join('<br>'):muted(empty);
 const amount=(value,currency='USD')=>value===null?'<span class="commerce-unlinked commerce-missing-amount">-</span>':esc(formatAmount({value,currency}));
 const failedOrderImages=new Set();
 function orderThumbnail(row,image){
  const state=!image?'missing':failedOrderImages.has(image)?'failed':'loading';
  const unavailable='<span class="commerce-thumbnail-fallback" role="img" aria-label="Image unavailable"></span>';
  if(!image)return '<span class="ebay-image-empty commerce-order-thumbnail" data-thumbnail-state="missing">'+unavailable+'</span>';
  return '<button type="button" class="commerce-image commerce-order-thumbnail" data-thumbnail-state="'+state+'" data-edit-order="'+esc(row.id)+'" aria-label="Edit order '+esc(row.id)+(state==='failed'?', image unavailable':'')+'">'+
   (state==='failed'?'':'<img loading="lazy" decoding="async" src="'+esc(image)+'" alt="">')+unavailable+'</button>';
 }
 function monitorOrderThumbnail(image){
  const frame=image.closest('.commerce-order-thumbnail');
  const source=image.getAttribute('src');
  const label=frame.getAttribute('aria-label');
  const settle=()=>{
   if(!image.complete)return;
   const ready=image.naturalWidth>0;
   frame.dataset.thumbnailState=ready?'ready':'failed';
   frame.setAttribute('aria-label',ready?label:label+', image unavailable');
   if(ready)failedOrderImages.delete(source);
   else failedOrderImages.add(source);
   image.removeEventListener('load',settle);
   image.removeEventListener('error',settle);
  };
  image.addEventListener('load',settle);
  image.addEventListener('error',settle);
  settle();
 }
 function titleItemId(orderId,item){
  const saved=savedTitleItemIds.get(orderId);
  const received=String(item?.legacyItemId??'').trim();
  const id=saved||received;
  if(!saved&&received)savedTitleItemIds.set(orderId,received);
  return '<span class="commerce-title-item-id"><span'+(id?'':' class="commerce-title-item-id-unavailable"')+'>'+esc(id||'Item ID Unavailable')+'</span></span>';
 }
 function product(row){const d=row.data,l=view==='orders'?d.lineItems?.[0]:null,title=cleanOrderTitle(l?.title)||(view==='listings'?d.listing?.sellerProduct?.title||'Untitled product':''),image=safeImage(row.image),id=l?.legacyItemId||row.id;return '<div class="ebay-product"><input type="checkbox" class="commerce-select-row" data-select-id="'+esc(row.id)+'" aria-label="Select '+(view==='orders'?'order ':'listing ')+esc(row.id)+'" '+(isSelected(row.id)?'checked':'')+'>'+(view==='orders'?orderThumbnail(row,image):image?'<a class="commerce-image" href="https://www.ebay.com/itm/'+encodeURIComponent(id)+'" target="_blank" rel="noopener noreferrer">'+'<img loading="lazy" decoding="async" src="'+esc(image)+'" alt="'+esc(title)+'">'+'</a>':'<span class="ebay-image-empty" aria-label="Image unavailable">▧</span>')+'<div>'+(view==='orders'?'<button class="commerce-title" data-full-title="'+esc(title)+'"'+(title?' aria-label="'+esc(title)+'"':'')+'>'+(title?title.split(/\s+/u).map(word=>'<span class="commerce-title-word">'+esc(word)+'</span>').join(' ')+'<span class="commerce-title-ellipsis" hidden>...</span>':'<span class="commerce-title-unavailable">Title unavailable</span>')+'</button>'+titleItemId(row.id,l):'<span class="commerce-title">'+esc(title)+'</span>')+ (view==='listings'&&row.policy_hold?window.ListingNavigation.holdBadge(row):'')+'<small>eBay · '+esc(d.buyer?.username||d.listing?.marketplace||'Connected store')+'</small>'+(view==='orders'&&d.lineItems?.length>1?'<small class="commerce-multi">'+d.lineItems.length+' items · View all in details</small>':'')+(view==='orders'?'<button type="button" class="commerce-mobile-details" data-edit-order="'+esc(row.id)+'">View Details</button>':'')+'</div></div>';}
 const brandLink=(text,url,brand)=>{
  const destination=P.url(url);
  if(!destination)return esc(text);
  const logo=brand?'<img class="commerce-platform-logo" src="assets/'+brand+'-commerce.svg'+(brand==='ebay'?'?v=ash-balanced':'')+'" alt="'+(brand==='amazon'?'Amazon':'eBay')+'">':'';
  const content=logo+esc(text);
  if(readOnly)return '<span class="commerce-link commerce-brand-link">'+content+'</span>';
  return '<a class="commerce-link commerce-brand-link" href="'+esc(destination)+'" target="_blank" rel="noopener noreferrer">'+content+'</a>';
 };
 function itemIdentities(row,model){const ids=view==='orders'?[...new Set(model.items.map(x=>x.legacyItemId).filter(Boolean))]:[row.id];const buy=ids.map(id=>{const asin=P.amazonAsin(row.edit?.data?.buy_url)||supplierLinks[id];return asin?brandLink(asin,'https://www.amazon.com/dp/'+asin,'amazon'):'<button class="commerce-add-product" data-product="'+esc(id)+'"><span>N/A <span class="commerce-product-dash">-</span> </span><span>Add Product</span></button>';}).join('<br>')||muted('N/A');const itemField=(label,value)=>'<div class="commerce-field"><span class="commerce-item-side">'+badgeInk(label)+'</span><span class="commerce-tablet-item-label" data-orders-side-label="Item ID"><span>'+badgeInk('Item ID')+'</span></span><div>'+value+'</div></div>';return '<div class="commerce-identities commerce-item-identities">'+itemField('BUY',buy)+itemField('SELL',ids.map(id=>brandLink(id,'https://www.ebay.com/itm/'+encodeURIComponent(id),'ebay')).join('<br>'))+'</div>';}
 function identities(row,model){const purchase=model?.purchase||[],buy=purchase.length?purchase.map(value=>{const parsed=window.OrderCore.link(value,'purchase_id');const url=parsed.url||(/^\d{3}-\d{7}-\d{7}$/.test(parsed.text)?'https://www.amazon.com/your-orders/order-details?orderID='+encodeURIComponent(parsed.text):'');if(!url)return '<span class="commerce-link commerce-brand-link commerce-buy-text">'+(/^(?:fba\s+order)$/i.test(parsed.text.trim())?'<img class="commerce-platform-logo" src="assets/amazon-commerce.svg" alt="Amazon">':'<span class="commerce-platform-logo" aria-hidden="true"></span>')+esc(parsed.text)+'</span>';return brandLink(parsed.text,url,/^\d{3}-\d{7}-\d{7}$/.test(parsed.text)?'amazon':null);}).join('<br>'):'<button class="commerce-add-product" data-edit-order="'+esc(row.id)+'"><span>N/A</span><span>Add <span class="commerce-order-article">an </span>Order ID</span></button>';return '<div class="commerce-identities commerce-order-identities">'+field('BUY',buy)+field('SELL',view==='orders'?brandLink(row.id,'https://www.ebay.com/mesh/ord/details?mode=SH&orderid='+encodeURIComponent(row.id)+'&source=Orders','ebay'):brandLink(row.id,'https://www.ebay.com/itm/'+encodeURIComponent(row.id),'ebay'))+'</div>';}
 function statusValue(row,m){return window.OrderCore.statusLabel(P.orderStatus(row));}
 function statusButton(row,m){const value=statusValue(row,m),colors=window.OrderCore.statusColors[value]||['transparent','#202124'];return '<button type="button" class="sheet-chip sheet-select-frame select-status commerce-status-edit '+(!value?'empty':'')+'" data-status-order="'+esc(row.id)+'" aria-label="Order Status for '+esc(row.id)+'" aria-haspopup="listbox" aria-expanded="false" style="background:'+colors[0]+';color:'+colors[1]+'"><span class="sheet-selected-value">'+window.OrderCore.statusIcon(value)+'<span>'+esc(value)+'</span></span><i class="sheet-chip-arrow"></i></button>';}
 let statusMenu=null,statusSaving=false;
 function positionOrderDropdown(adapter,anchor){
  const pop=adapter.popup;if(!pop)return;adapter.popupPositionCleanup?.();pop.classList.add('commerce-choice-menu');
  const viewport=window.visualViewport;let naturalWidth=0,frame=0,resizeFrame=0,settlingResize=false,closed=false;
  const measure=()=>{
   pop.classList.add('commerce-choice-measure');
   const width=Math.ceil(pop.getBoundingClientRect().width);
   pop.classList.remove('commerce-choice-measure');
   return width;
  };
  const position=(dismissOffscreen=false)=>{
   if(closed||adapter.popup!==pop)return;
   if(!anchor.isConnected||!anchor.getClientRects().length){adapter.closePopup();return;}
   const a=anchor.getBoundingClientRect(),leftEdge=viewport?.offsetLeft||0,rightEdge=leftEdge+(viewport?.width||document.documentElement.clientWidth),topLimit=Math.max(70,(viewport?.offsetTop||0)+8),bottomLimit=(viewport?.offsetTop||0)+(viewport?.height||innerHeight)-8;
   if(a.width<=0||a.height<=0){adapter.closePopup();return;}
   if(bottomLimit<=topLimit)return;
   if(dismissOffscreen&&(a.bottom<topLimit||a.top>bottomLimit||a.right<=leftEdge||a.left>=rightEdge)){adapter.closePopup();return;}
   if(!naturalWidth)naturalWidth=measure();
   const cap=Math.max(1,rightEdge-leftEdge-16),appearance=getComputedStyle(pop),borderX=(parseFloat(appearance.borderLeftWidth)||0)+(parseFloat(appearance.borderRightWidth)||0),borderY=(parseFloat(appearance.borderTopWidth)||0)+(parseFloat(appearance.borderBottomWidth)||0);
   const scrollTop=pop.scrollTop;let width=Math.min(cap,Math.max(a.width,naturalWidth));pop.style.width=width+'px';pop.style.maxWidth=cap+'px';pop.style.maxHeight='none';
   const height=pop.scrollHeight+borderY,below=Math.max(0,bottomLimit-a.bottom-4),above=Math.max(0,a.top-topLimit-4),down=height<=below||below>=above;
   pop.style.maxHeight=Math.max(1,down?below:above)+'px';
   if(pop.scrollHeight>pop.clientHeight){width=Math.min(cap,width+Math.max(0,pop.offsetWidth-pop.clientWidth-borderX));pop.style.width=width+'px';}
   const idealLeft=a.left+(a.width-width)/2;
   pop.style.left=Math.max(leftEdge+8,Math.min(idealLeft,rightEdge-width-8))+'px';
   pop.style.top=Math.max(topLimit,Math.min(down?a.bottom+4:a.top-pop.offsetHeight-4,bottomLimit-pop.offsetHeight))+'px';
   pop.scrollTop=scrollTop;
  };
  const schedule=()=>{if(!closed&&!frame)frame=requestAnimationFrame(()=>{frame=0;position();});};
  const resize=()=>{
   naturalWidth=0;settlingResize=true;schedule();cancelAnimationFrame(resizeFrame);
   resizeFrame=requestAnimationFrame(()=>{resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;settlingResize=false;position();});});
  };
  const scroll=e=>{
   if(e.target===pop||(e.target?.nodeType&&pop.contains(e.target)))return;
   if(!closed&&!frame)frame=requestAnimationFrame(()=>{frame=0;position(!settlingResize);});
  };
  adapter.popupPositionCleanup=()=>{closed=true;if(frame)cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);pop.removeEventListener('input',schedule);window.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',scroll);viewport?.removeEventListener('resize',resize);};
  pop.addEventListener('input',schedule);window.addEventListener('scroll',scroll,true);window.addEventListener('resize',resize);viewport?.addEventListener('scroll',scroll);viewport?.addEventListener('resize',resize);
  position();if(document.fonts?.status==='loading')document.fonts.ready.then(()=>{if(!closed)resize();});
 }
 function closeStatus(){statusMenu?.closePopup();statusMenu=null;}
 const statusOutside=e=>{if(statusMenu&&!statusMenu.popup?.contains(e.target)&&!e.target.closest('[data-status-order],[data-platform-order]'))closeStatus();};
 document.addEventListener('pointerdown',statusOutside);
 $('tbody').addEventListener('click',e=>{const trigger=e.target.closest('[data-status-order]');if(!trigger||statusSaving)return;
 if(statusMenu?.popup&&statusMenu.trigger===trigger){closeStatus();return;}
 const row=rows.find(r=>r.id===trigger.dataset.statusOrder);if(!row)return;closeStatus();const proto=window.OrderSheetGrid.prototype,model=P.order(row);const adapter={trigger,host:container,scroll:container,cols:[{key:'status',label:'Order Status'}],formats:{},allowStatusClear:false,statuses:window.OrderCore.statuses,activeCell:()=>({r:0,c:0}),canEdit:()=>true,table:{querySelector:()=>trigger},raw:()=>statusValue(row,model),say:message=>notice.textContent=message,showPopup(el){this.popup=el;this.host.append(el);positionOrderDropdown(this,trigger);},menuKeys:proto.menuKeys,closePopup(){this.popupPositionCleanup?.();this.popupPositionCleanup=null;this.popup?.remove();this.popup=null;trigger.setAttribute('aria-expanded','false');},async setCell(r,c,value){statusSaving=true;trigger.disabled=true;try{const result=await client.rpc('ebay_order_edit_save',{target:storeId,order_id:row.id,changes:{status:value||'Pending'},expected_revision:row.edit?.revision||0});if(result.error)throw result.error;row.edit=result.data;trigger.outerHTML=statusButton(row,P.order(row));rowSignature='';await load(true,true);}catch(err){notice.textContent='Could not save status: '+err.message;trigger.disabled=false;}finally{statusSaving=false;}}};statusMenu=adapter;trigger.setAttribute('aria-expanded','true');proto.openDropdown.call(adapter);positionOrderDropdown(adapter,trigger);trigger.setAttribute('aria-expanded',String(!!adapter.popup));});
 function platformButton(row,model){const account=window.PlatformAccounts.resolve(row,platformOptions),value=account.label,color=value?(platformOptions.platform_colors?.[value]||'#f1f3f4'):'transparent',text=platformOptions.platform_text_colors?.[value]||'#3c4043',safe=v=>/^#[0-9a-f]{3,8}$/i.test(v)?v:'';return '<button type="button" class="sheet-chip sheet-select-frame commerce-platform-edit" data-account-tooltip="'+esc(account.name)+'" data-platform-order="'+esc(row.id)+'" aria-label="Platform for '+esc(row.id)+'" aria-haspopup="listbox" aria-expanded="false" style="background:'+safe(color)+';color:'+safe(text)+'"><span>'+esc(value)+'</span><i class="sheet-chip-arrow"></i></button>';}
 $('tbody').addEventListener('click',e=>{const trigger=e.target.closest('[data-platform-order]');if(!trigger||statusSaving)return;
 if(statusMenu?.popup&&statusMenu.trigger===trigger){closeStatus();return;}
 const row=rows.find(r=>r.id===trigger.dataset.platformOrder);if(!row)return;closeStatus();const proto=window.OrderSheetGrid.prototype,model=P.order(row),account=window.PlatformAccounts.resolve(row,platformOptions),options=[...new Set([...(platformOptions.platforms||[]),account.label].filter(Boolean))];const adapter={trigger,host:container,scroll:container,cols:[{key:'platform',label:'Platform'}],formats:{},platforms:options,platformColorsFor:value=>window.PlatformAccounts.palette(platformOptions,value),activeCell:()=>({r:0,c:0}),canEdit:()=>true,table:{querySelector:()=>trigger},raw:()=>account.label,say:message=>notice.textContent=message,showPopup(el){el.classList.add("commerce-platform-options");this.popup=el;this.host.append(el);positionOrderDropdown(this,trigger);},menuKeys:proto.menuKeys,closePopup(){this.popupPositionCleanup?.();this.popupPositionCleanup=null;this.popup?.remove();this.popup=null;trigger.setAttribute('aria-expanded','false');},async setCell(r,c,value){statusSaving=true;trigger.disabled=true;try{let result;for(let attempt=0;attempt<3;attempt++){result=await client.rpc('ebay_order_edit_save',{target:storeId,order_id:row.id,changes:window.PlatformAccounts.changes(value,platformOptions),expected_revision:row.edit?.revision||0});if(!result.error||!String(result.error.message).includes('changed in another session'))break;const fresh=await client.rpc('ebay_orders_period_page',{target:storeId,kind:'orders',query_text:row.id,status_filter:'',page_number:1,page_size:10,period_year:overview.period().year,period_month:overview.period().month});if(fresh.error)throw fresh.error;const current=fresh.data?.rows?.find(r=>r.id===row.id);if(!current)throw Error('Order could not refresh. Please try again.');row.edit=current.edit;}if(result.error)throw result.error;row.edit=result.data;trigger.outerHTML=platformButton(row,P.order(row));rowSignature='';editor?.refreshAccounts();}catch(err){notice.textContent='Could not save platform: '+err.message;trigger.disabled=false;}finally{statusSaving=false;}}};statusMenu=adapter;proto.openDropdown.call(adapter);trigger.setAttribute('aria-expanded',String(!!adapter.popup));adapter.popup?.querySelector('input')?.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();e.stopImmediatePropagation();const typed=e.target.value.trim();if(typed.length>60){adapter.say('Maximum 60 characters for account labels.');return;}const value=options.find(v=>v.toLowerCase()===typed.toLowerCase())||typed;adapter.closePopup();adapter.setCell(0,0,value);},true);});
 function badge(status){return `<span class="ebay-badge ${status==='ACTIVE'||status==='FULFILLED'?'positive':status==='NOT_STARTED'?'pending':'neutral'}">${esc(human(status))}</span>`;}
 function listingRate(row,ctr){
  const label=ctr?'Search views / search impressions':'Transactions / listing views';
  return '<span title="'+esc(label+' · '+window.EbayTraffic.period(row.traffic))+'">'+(window.EbayTraffic.rate(row.traffic,ctr)??'—')+'</span>';
 }
 function listingTime(raw,stock){
  const stamp=Date.parse(raw);
  if(!Number.isFinite(stamp))return '—';
  const minutes=Math.floor((Date.now()-stamp)/60000);
  const label=stock&&minutes>=0&&minutes<1440?(minutes<1?'Just now':minutes<60?minutes+'m ago':Math.floor(minutes/60)+'h ago'):date(raw);
  return '<span title="'+esc('Change detected · '+new Date(stamp).toLocaleString())+'">'+esc(label)+'</span>';
 }
 function traffic(row,key){const t=row.traffic,n=window.EbayTraffic.value(t,key),label=window.EbayTraffic.period(t),updated=t?.lastUpdatedDate?' · eBay report updated '+new Date(t.lastUpdatedDate).toLocaleString():'';return '<span title="'+esc((n===null?'eBay supplied no value for this metric. ':'')+label+updated)+'">'+(n===null?'<span aria-label="No value in eBay traffic report">—</span>':n.toLocaleString())+'</span>';}

 function paint(data){
  platformOptions=data.platform_options||platformOptions;editor?.refreshAccounts();rows=data.rows||[];
  if(view==='orders')for(const row of rows){
   const item=row.data?.lineItems?.[0];
   if(!item)continue;
   const key=JSON.stringify([row.id,item.lineItemId??item.legacyItemId??null]);
   const known=savedTitles.get(key);
   if(known)item.title=known;
   else {
    const title=cleanOrderTitle(item.title);
    if(title)savedTitles.set(key,title);
   }
  }
  total=Number(data.total);if(overview){overview.setImported({count:Number(data.period_count),sizes:data.size_counts||[],averageDaily:data.average_daily_orders,elapsedDays:data.elapsed_days,earnings:data.earnings_summary,metrics:data.order_metrics});$('.ebay-footnote').textContent='eBay order dates: '+data.timezone+' · '+Number(data.imported_total||0).toLocaleString()+' imported orders across history · '+(data.history?.complete?'Available API history imported':data.history?.error?'Historical import needs attention; saved orders remain visible':'Older order history is importing in the background')+'. Order earnings use eBay financial transactions. Costs use recorded Dashboard values.';}const counts=data.counts||{};
  $('.ebay-event-status').textContent=data.events?.enabled?'eBay events connected · Queue processed every 2 minutes'+(data.events.pending?' · '+data.events.pending+' pending':''):'eBay notification setup pending';
  $('#ebay-seller-name').textContent=data.store||data.seller||'Store not connected';
  $('.ebay-count').textContent=(view==='listings'?Number(listingSection==='untracked'?total:counts.ACTIVE??total):total).toLocaleString();
  $('.ebay-metrics').innerHTML=view==='listings'?metric('Active listings',counts.ACTIVE,'Live catalog')+metric('Ended listings',counts.ENDED,'Kept out of active total')+metric('Scheduled',counts.SCHEDULED,'Upcoming listings'):metric('Imported orders',Object.values(counts).reduce((a,b)=>a+Number(b),0),'Across imported history')+metric('Awaiting fulfillment',counts.NOT_STARTED,'Ready for your review')+metric('Fulfilled',counts.FULFILLED,'eBay fulfillment status');
  $('.ebay-sync-time').textContent=data.sync?.error?(view==='listings'?'Listing Sync Delayed: '+data.sync.error+' · Showing Last Saved Catalog.':'Sync needs attention. Saved data remains available.'):data.sync?.running?'Syncing in the background…':data.sync?.last_success?'Last synced '+new Date(data.sync.last_success).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'First sync is being prepared';
  catalog?.paint(data,filter);
  if(!data.seller&&readOnly)notice.textContent='No eBay store is connected.';
  if(!data.seller&&!readOnly)notice.innerHTML='This workspace does not have an eBay store connected. <a href="#connect-ebay">Connect your store</a>';
  if(view==='listings'){const reports=rows.map(r=>r.traffic).filter(Boolean),periods=[...new Set(reports.map(t=>window.EbayTraffic.period(t)))];$('.ebay-footnote').textContent='Source: eBay Analytics · '+(periods.length===1?periods[0]:'Reporting dates are shown on each metric')+(data.analytics_sync?.error?' · Refresh delayed by eBay; showing saved report':'')+' · Views And Impressions Cover The Reporting Period Shown On Hover (Last 30 Days), Not Lifetime Totals. Refreshed Twice Daily When eBay Permits. Not Reported Means No Valid Provider Value. Views are not unique visitors.';}
  const body=$('tbody'),nextSignature=JSON.stringify([rows,supplierLinks,platformOptions]);if(nextSignature!==rowSignature){rowSignature=nextSignature;body.innerHTML=rows.map((row,i)=>{const d=row.data;let cells;
   if(view==='orders'){const m=P.order(row);const contact=d.fulfillmentStartInstructions?.[0]?.shippingStep?.shipTo||{},a=contact.contactAddress||{},edit=row.edit?.data||{},name=[edit.first_name,edit.last_name].filter(Boolean).join(' ')||contact.fullName||'—',country=edit.country||a.countryCode||'',address=[edit.address1||a.addressLine1,edit.address2||a.addressLine2,[edit.city||a.city,edit.state||a.stateOrProvince,edit.zip||a.postalCode].filter(Boolean).join(', '),country==='US'?'United States':country].filter(Boolean);cells=[product(row),'<strong class="commerce-quantity">'+m.quantity+'</strong>',identities(row,m),'<div class="commerce-identities">'+field('BUY',m.totalCost===null?'<span class="commerce-buy-placeholder">—</span>':amount(m.totalCost))+field('SELL','<span class="commerce-sell-amount '+(m.earning<0?'loss':'')+'" title="'+esc(m.earningSource)+'">'+(m.earning===null?muted('-'):(m.earning<0?'<span class="commerce-sell-minus">-</span>':'')+amount(Math.abs(m.earning),m.currency))+'</span>')+'</div>','<div class="commerce-profit-stack"><div class="commerce-profit '+((m.gross===null||m.gross===0)?'neutral':m.gross<0?'loss':'gain')+'">'+(m.gross!==null&&m.gross<0?'<span class="commerce-profit-minus">-</span>'+amount(Math.abs(m.gross)):amount(m.gross===0?null:m.gross))+'</div><span class="commerce-profit-divider" aria-hidden="true">·</span><div class="commerce-profit-margin" title="Profit Margin">'+(m.margin===null?'—':esc(m.margin.toFixed(2)+'%'))+'</div></div>',statusButton(row,m),'<span class="order-detail-date" data-compact-date="'+esc(compactOrderDate(m.date))+'" title="'+esc(date(m.date))+'"><span class="order-date-full">'+esc(date(m.date))+'</span><span class="order-date-compact">'+esc(compactOrderDate(m.date))+'</span></span>',platformButton(row,m),itemIdentities(row,m),'<div class="order-customer-lines"><span class="order-customer-name">'+esc(name)+'</span><span class="order-customer-username">'+(d.buyer?.username?'('+esc(d.buyer.username)+')':'—')+'</span></div>','<div class="order-shipping-address">'+(address.length?address.map(esc).join('<br>'):'—')+'</div>','<div class="order-tracking-lines">'+(m.tracking||[]).map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'];}
   else {
    const items=d.listing?.items||[], terms=d.listing?.listingTerms;
    const variants=Array.isArray(d.variants)?d.variants:[];
    const counts=variants.length?variants.map(v=>P.number(v.available)):items.map(item=>P.number(item.itemTerms?.availability?.quantityAvailable));
    const inventoryKnown=counts.length>0&&counts.every(value=>value!==null&&value>=0);
    const calculated=inventoryKnown?counts.reduce((sum,value)=>sum+value,0):null;
    const available=variants.length&&inventoryKnown?calculated:P.number(terms?.totalQuantityAvailable)??calculated;
    const held=Boolean(row.policy_hold);
    // Marketplace enforcement applies to the product, independently of its unit count.
    const blocked=held?Math.max(counts.length,1):0;
    const asin=row.supplier?.asin||supplierLinks[row.id];
    const buy=P.number(row.supplier?.buy_price);
    const prices=items.map(item=>P.number(item.itemTerms?.pricingTerms?.fixedPrice?.original?.value));
    const pricesKnown=prices.length>0&&prices.every(value=>value!==null);
    const sell=variationDisplay?(pricesKnown&&prices.every(value=>value===prices[0])?prices[0]:null):(prices[0]??null);
    const sellingPrice=!variationDisplay?amount(sell):pricesKnown?(sell===null?amount(Math.min(...prices))+' – '+amount(Math.max(...prices)):amount(sell)):'—';
    const lastSale=Date.parse(row.last_sold_at);
    const daysWithoutSale=Number.isFinite(lastSale)?Math.max(0,Math.floor((Date.now()-lastSale)/86400000)):null;
    const sold=items.map(item=>P.number(item.itemTerms?.availability?.quantitySold));
    const totalSold=sold.length&&sold.every(value=>value!==null)?sold.reduce((sum,value)=>sum+value,0):null;
    const start=terms?.lifecycleTerms?.startAt;
    const displayCount=value=>value==null?'—':value.toLocaleString();
    const supplier=asin?brandLink(asin,'https://www.amazon.com/dp/'+encodeURIComponent(asin),'amazon'):'<button class="commerce-add-product" data-product="'+esc(row.id)+'">Add Product</button>';
    // The listing feed does not supply a verified per-item fee or promotion charge.
    const fees=P.number(d.listing_fee_amount);
    const promotion=P.number(d.promotion_fee_amount);
    const cost=buy===null?null:Math.round(buy*108);
    const feeDataKnown=fees!==null&&promotion!==null;
    const canCalculate=items.length===1&&cost!==null&&sell!==null&&sell>0;
    const profit=canCalculate?(Math.round(sell*100)-cost-
     (feeDataKnown?Math.round(fees*100)+Math.round(promotion*100):0))/100:null;
    const margin=profit===null?'—':(profit/sell*100).toFixed(2)+'%';
    const profitReason=buy===null?'Add buying price':items.length>1?'Per-variation buying costs and fees are required':sell===null?'Selling price unavailable':'Selling price minus Amazon buying cost plus 8%';
    const profitLabel=feeDataKnown?'':' before eBay fees and promotion';
    cells=[
     product(row),
     '<div class="commerce-identities">'+field('BUY',supplier)+field('SELL',brandLink(row.id,'https://www.ebay.com/itm/'+encodeURIComponent(row.id),'ebay'))+'</div>',
     esc(items[0]?.sku||'—'),
     d.variants?.length?'<button class="listing-cost-edit" data-row="'+i+'">'+d.variants.length+' Variation'+(d.variants.length===1?'':'s')+'</button>':'—',
     '<div class="commerce-identities">'+field('BUY','<button class="listing-cost-edit" data-product="'+esc(row.id)+'" title="Edit supplier and buying price">'+(buy===null?'Add Price':amount(buy))+'</button>')+field('SELL',sellingPrice)+'</div>',
     '<div class="listing-profit-values" title="'+esc(profit===null?profitReason:profitReason+(feeDataKnown?', minus eBay fees and promotion':profitLabel))+'"><span>'+amount(profit)+'</span><small>'+esc(margin)+(profit!==null&&!feeDataKnown?' before fees':'')+'</small></div>',
     displayCount(available),
     ...(variationDisplay?[
      displayCount(held?0:inventoryKnown?counts.filter(value=>value>0).length:null),
      held?'<span class="sf-held-count" title="All options on this listing are on hold for an eBay policy violation">'+displayCount(blocked)+'</span>':'0',
      displayCount(held?0:inventoryKnown?counts.filter(value=>value===0).length:null),
      displayCount(counts.length||null)
     ]:[]),
     listingTime(d.stockChangedAt,true),
     displayCount(totalSold),
     traffic(row,'LISTING_VIEWS_TOTAL'),
     traffic(row,'TOTAL_IMPRESSION_TOTAL'),
     listingRate(row,true),listingRate(row,false),
     '—',
     start?esc(date(start)):'—',
     listingTime(d.revisionDetectedAt,false),
     daysWithoutSale===null?'—': '<span title="Last sale: '+esc(date(row.last_sold_at))+'">'+daysWithoutSale+'</span>',

    ];
    if(listingSection==='performance')cells=[cells[0],traffic(row,'LISTING_VIEWS_TOTAL'),traffic(row,'TOTAL_IMPRESSION_TOTAL'),listingRate(row,true),listingRate(row,false),displayCount(totalSold),listingTime(d.revisionDetectedAt,false),cells.at(-1)];
   }
   if(view==='orders'){cells.splice(6,0,'<div class="order-row-tools"><button type="button" data-note-order="'+esc(row.id)+'" aria-label="Internal Note for '+esc(row.id)+'" data-note-tooltip="Add Note" aria-expanded="false" class="'+(P.order(row).note.length?'has-note':'')+'"><span class="note-tooltip-arrow" aria-hidden="true"></span><svg class="order-note-icon" viewBox="0 0 14 18" aria-hidden="true"><path d="M.6 .6h12.8v11.8l-5 5H.6Z M8.4 17.4v-5h5"/></svg></button><button type="button" data-more-order="'+esc(row.id)+'" aria-label="More Options for '+esc(row.id)+'" aria-haspopup="menu" aria-expanded="false"><svg class="order-more-icon" viewBox="0 0 2.5 14" aria-hidden="true"><circle cx="1.25" cy="1.25" r="1.25"/><circle cx="1.25" cy="7" r="1.25"/><circle cx="1.25" cy="12.75" r="1.25"/></svg></button></div>');return '<tr>'+cells.map((c,i)=>'<td'+(i===8?' class="order-platform-cell"':'')+'>'+c+'</td>').join('')+'</tr>'; }
   return (row.policy_hold?'<tr class="sf-held-row">':'<tr>')+cells.map(c=>'<td>'+c+'</td>').join('')+`<td><button class="ebay-detail-button" data-row="${i}" aria-label="View ${view==='orders'?'order':'listing'} ${esc(row.id)}" title="View details and more">⋯</button></td></tr>`;
  }).join('');
  if(readOnly){
   for(const button of body.querySelectorAll('[data-edit-order],[data-status-order],[data-platform-order],[data-product],[data-buy-id],[data-more-order]')){
    button.disabled=true;
    button.removeAttribute('aria-haspopup');
   }
  }
  syncOrderColumnOrder();
  if(view==='orders'&&sharedDesktop.matches)sizeOrderColumns();
  scheduleOrderTitles();
  body.querySelectorAll('img').forEach(img=>{
   if(img.closest('.commerce-order-thumbnail'))monitorOrderThumbnail(img);
   else img.addEventListener('error',()=>{img.hidden=true;},{once:true});
  });}
  syncSelection();
  $('.ebay-empty').hidden=rows.length>0;$('.ebay-empty').textContent=query||filter?'No '+view+' match these filters.':'No imported '+view+' yet.';
  if(catalog&&!rows.length&&!query)$('.ebay-empty').textContent=filter==='ON_HOLD'?'No active listings are on hold.':filter==='UNTRACKED'?'All active listings have a supplier ASIN.':'No listings in this group.';
  paintPagination();
 }
 // A committed edit invalidates older snapshots and coalesces one fresh read after them.
 async function load(quiet=false,afterSave=false){if(disposed)return false;if(quiet&&inflight){if(afterSave){request++;savedReloadQueued=true;}return false;}savedReloadQueued=false;inflight++;const ticket=++request;if(!quiet){container.classList.add('ebay-loading');if(catalog){container.classList.add('sf-waiting');$('.ebay-table-scroll').setAttribute('aria-busy','true');}}try{const {data,error}=await client.rpc(view==='orders'?'ebay_orders_period_page':'ebay_workspace_page',{target:storeId,kind:view,query_text:query,status_filter:filter,page_number:page,page_size:size,...(view==='orders'?{period_year:overview.period().year,period_month:overview.period().month}: {})});if(ticket!==request||disposed)return false;if(error)throw Error(error.message||'Could not load store data.');if(catalog){
  if(!Number.isInteger(data.counts?.ON_HOLD))throw Error('Availability data is not ready yet.');
  if(!data.rows.length&&page>1&&page>Math.max(1,Math.ceil(data.total/size))){page=Math.max(1,Math.ceil(data.total/size));return load();}
 }supplierError='';if(view==='orders'||view==='listings'){const ids=view==='listings'?(data.rows||[]).map(r=>r.id):[...new Set((data.rows||[]).flatMap(r=>(r.data.lineItems||[]).map(i=>i.legacyItemId).filter(Boolean)))];const links=await client.rpc('ebay_supplier_products_get',{target:storeId,item_ids:ids});if(ticket!==request||disposed)return false;if(links.error)supplierError='Product links could not refresh. Please retry before editing.';else supplierLinks=links.data||{};}let noteMessage='';if(view==='listings'){const changes=await client.rpc('ebay_listing_changes_get',{target:storeId});if(ticket!==request||disposed)return false;if(!changes.error){const log=catalog.changes;log.hidden=false;log.innerHTML='<summary>Listing Sync Changes</summary><ul>'+((changes.data||[]).map(c=>'<li><a href="https://www.ebay.com/itm/'+encodeURIComponent(c.item_id)+'" target="_blank" rel="noopener noreferrer">'+esc(c.item_id)+'</a> · '+esc(c.change_type)+' · '+esc(new Date(c.changed_at).toLocaleString())+(c.change_type==='Price Changed'?' · '+esc(c.old_value?.value??'—')+' → '+esc(c.new_value?.value??'—'):'')+'</li>').join('')||'<li>No Catalog Changes Recorded Yet</li>')+'</ul>';}}if(view==='orders'&&!readOnly){const notes=await client.rpc('ebay_note_status',{target:storeId,order_ids:(data.rows||[]).map(r=>r.id)});if(ticket!==request||disposed)return false;if(notes.error)noteMessage='eBay Note Sync Status Could Not Refresh.';else{const pending=Object.values(notes.data?.pending||{});noteMessage=pending.some(n=>n.error)?'Note Saved in Workspace. eBay Sync Needs Attention: '+pending.find(n=>n.error).error:pending.length?'Note Saved. Syncing to eBay…':notes.data?.error?'eBay Note Sync: '+notes.data.error:'';}}if(view==='orders'){const changes=(data.rows||[]).flatMap(r=>{const previous=rows.find(x=>x.id===r.id);return previous&&previous.earnings?.value!=null&&r.earnings?.value!=null&&Number(previous.earnings.value)!==Number(r.earnings.value)?[r.id+': '+formatAmount(previous.earnings)+' → '+formatAmount(r.earnings)]:[];});if(changes.length)earningsMessage='Order Earnings Updated — '+changes.join('; ');}notice.textContent=[supplierError,noteMessage,earningsMessage,view==='orders'&&data.pending_total>0?data.pending_total+' orders are awaiting eBay earnings. They remain visible; profit is not estimated.':''].filter(Boolean).join(' ');paint(data);
 if(catalog){container.classList.remove('sf-waiting');$('.ebay-table-scroll').removeAttribute('aria-busy');}
 return true;}catch(e){if(!disposed&&ticket===request){
  notice.textContent='Could not refresh eBay data. '+e.message;
  if(catalog){$('.ebay-table-scroll').removeAttribute('aria-busy');notice.insertAdjacentHTML('beforeend',' <button type="button" data-retry-listing>Try Again</button>');}
 }return false;}finally{inflight--;if(ticket===request||!inflight)container.classList.remove('ebay-loading');if(!disposed&&!inflight&&savedReloadQueued)load(true);}}
 function details(index,startTab,trackingAnchor){const row=rows[index];if(!row)return;if(editor){editor.open(row,supplierLinks[row.data.lineItems?.[0]?.legacyItemId],startTab,trackingAnchor);return;}const d=row.data,body=$('.ebay-detail-body');body.innerHTML=`<span class="ebay-kicker">${view==='orders'?'ORDER DETAILS':'LISTING DETAILS'}</span><h2>${esc(row.id)}</h2>`;
  if(row.policy_hold)body.innerHTML+=window.ListingNavigation.policyDetails(row.policy_hold);
  if(view==='listings'&&d.variants?.length){
   body.innerHTML+='<h3>Variations</h3>'+d.variants.map(v=>'<div class="ebay-detail-item"><strong>'+esc(v.specifics||v.sku||'Variation')+'</strong><p>SKU '+esc(v.sku||'—')+' · Available '+esc(String(v.available??'—'))+' · '+amount(P.number(v.price))+'</p></div>').join('');
  }
  const fields=view==='orders'?[['Placed',date(d.creationDate)],['Fulfillment',human(d.orderFulfillmentStatus)],['Payment',human(d.orderPaymentStatus)],['Buyer',d.buyer?.username],['Cancellation',human(d.cancelStatus?.cancelState||'None')]]:[['Title',d.listing?.sellerProduct?.title],['Marketplace',d.listing?.marketplace],['Status',row.policy_hold?'On Hold':human(d.listing?.listingTerms?.lifecycleTerms?.listingStatus)],['Started',date(d.listing?.listingTerms?.lifecycleTerms?.startAt)]];
  body.innerHTML+='<dl>'+fields.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'—')}</dd></div>`).join('')+'</dl>';
  if(view==='orders'){const m=P.order(row);body.innerHTML+='<h3>Workspace information</h3><p class="commerce-source">Matched by Order ID within this store. Unrecorded information is never estimated.</p><dl>'+[['Order ID',esc(row.id)],['Purchase ID',list(m.purchase)],['Supplier reference',list(m.supplier)],['Platform',list(m.platform,'Not connected')],['Order earning',amount(m.earning,m.currency)],['Product cost',amount(m.cost)],['Shipping cost',amount(m.shipping)],['Additional cost',amount(m.extra)],['Gross profit',amount(m.gross)],['Profit margin',m.margin===null?muted('Not recorded'):esc(m.margin.toFixed(2)+'%')],['Tracking',list(m.tracking)],['Secondary tracking',list(m.secondary)],['Note',list(m.note)],['Unique ID',list(m.unique)]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl><p class="commerce-source">'+esc(m.earningSource)+'. Costs use recorded Dashboard values in USD.</p>';}
  if(view==='orders')body.innerHTML+='<h3>Items</h3>'+(d.lineItems||[]).map(x=>`<div class="ebay-detail-item"><strong>${esc(x.title)}</strong><p>Quantity ${esc(x.quantity)}</p><a href="https://www.ebay.com/itm/${encodeURIComponent(x.legacyItemId||'')}" target="_blank" rel="noopener noreferrer">View listing on eBay ↗</a></div>`).join('');
  else {body.innerHTML+='<h3>eBay traffic report</h3><p>'+esc(window.EbayTraffic.period(row.traffic))+'</p><p>Views: '+traffic(row,'LISTING_VIEWS_TOTAL')+' · Impressions: '+traffic(row,'TOTAL_IMPRESSION_TOTAL')+'</p><p>Source updated: '+esc(row.traffic?.lastUpdatedDate?new Date(row.traffic.lastUpdatedDate).toLocaleString():'Not reported')+'</p>';body.innerHTML+=`<a class="ebay-external" href="https://www.ebay.com/itm/${encodeURIComponent(row.id)}" target="_blank" rel="noopener noreferrer">View listing on eBay ↗</a>`;}
  $('.ebay-detail').showModal();
 }
 const rowActions=view==='orders'?window.OrderRowActions.mount({container,client,storeId,readOnly,getRow:id=>rows.find(r=>r.id===id),onSave:async()=>{rowSignature='';await load(true,true);},onEdit:row=>details(rows.findIndex(r=>r.id===row.id)),onTracking:(row,trackingAnchor)=>details(rows.findIndex(r=>r.id===row.id),'Actions',trackingAnchor)}):null;
 const editor=view==='orders'?window.OrderEditor.mount({container,client,storeId,getPlatformOptions:()=>platformOptions,onSave:()=>{rowSignature='';load(true,true);}}):null;
 const productDialog=document.createElement('dialog');productDialog.className='commerce-product-dialog';productDialog.innerHTML='<form><h2>Connecting Your Product</h2><label>Amazon URL or ASIN<input name="product" required autocomplete="off" placeholder="Enter Amazon URL or ASIN"></label><label class="listing-buy-price-field" hidden>Amazon Buying Price (USD)<input name="buying_price" type="number" min="0" max="99999999" step="0.01" placeholder="17.99"></label><p class="listing-buy-price-help" hidden>Profit uses buying cost plus 8%. A verified eBay fee and any applicable promotion charge are required.</p><p class="product-error" role="alert"></p><div><button type="button" class="product-cancel">Cancel</button><button type="submit">Save product</button></div></form>';container.append(productDialog);let editingProduct=null,expectedAsin=null;
 productDialog.querySelector('.product-cancel').onclick=()=>productDialog.close();
 $('tbody').addEventListener('click',e=>{const b=e.target.closest('[data-product]');if(!b)return;if(supplierError){notice.textContent=supplierError;return;}editingProduct=b.dataset.product;expectedAsin=supplierLinks[editingProduct]||null;productDialog.querySelector('input').value=expectedAsin||'';productDialog.querySelector('.listing-buy-price-field').hidden=view!=='listings';productDialog.querySelector('.listing-buy-price-help').hidden=view!=='listings';productDialog.querySelector('[name=buying_price]').value=rows.find(r=>r.id===editingProduct)?.supplier?.buy_price??'';productDialog.querySelector('.product-error').textContent='';productDialog.showModal();productDialog.querySelector('input').focus();});
 productDialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const asin=P.amazonAsin(productDialog.querySelector('input').value),error=productDialog.querySelector('.product-error'),button=productDialog.querySelector('[type=submit]');if(!asin){error.textContent='Enter a valid Amazon.com product URL (/dp/ or /gp/product/) or a 10-character ASIN.';return;}button.disabled=true;error.textContent='';try{const result=await client.rpc(view==='listings'?'ebay_listing_details_save':'ebay_supplier_product_save',{target:storeId,item_id:editingProduct,product_asin:asin,...(view==='listings'?{buying_price:productDialog.querySelector('[name=buying_price]').value===''?null:Number(productDialog.querySelector('[name=buying_price]').value)}:{expected_asin:expectedAsin})});if(result.error)throw result.error;productDialog.close();await load(true);}catch(err){error.textContent=err.message||'Could not save. Your input is preserved.';}finally{button.disabled=false;}};
 const titleTooltip=view==='orders'?window.OrderTitleTooltip.mount(container):null;
 const selectionBar=document.createElement('div');selectionBar.className='commerce-selection';selectionBar.innerHTML='<span role="status"></span><button type="button" class="commerce-select-everything">Select all '+view+'</button><button type="button" class="commerce-clear-selection">Clear selection</button>';if(catalog)catalog.tools.prepend(selectionBar);else $('.ebay-toolbar').after(selectionBar);
 function resetSelection(){allSelected=false;selected.clear();excluded.clear();}
 selectionBar.querySelector('.commerce-select-everything').onclick=()=>{allSelected=true;selected.clear();excluded.clear();syncSelection();};selectionBar.querySelector('.commerce-clear-selection').onclick=()=>{resetSelection();syncSelection();};
 function syncSelection(){const n=rows.filter(r=>isSelected(r.id)).length,b=$('.commerce-select-all');b.checked=rows.length>0&&n===rows.length;b.indeterminate=n>0&&n<rows.length;b.disabled=!rows.length;const count=allSelected?Math.max(0,total-excluded.size):selected.size;selectionBar.querySelector('span').textContent=count.toLocaleString()+(catalog?' Selected':' selected');selectionBar.querySelector('.commerce-select-everything').textContent=catalog?'Select All '+total.toLocaleString()+' '+(total===1?'Listing':'Listings'):'Select all '+total.toLocaleString()+' '+view;selectionBar.querySelector('.commerce-select-everything').disabled=!total;selectionBar.querySelector('.commerce-clear-selection').hidden=!count;container.querySelectorAll('[data-select-id]').forEach(c=>{c.checked=isSelected(c.dataset.selectId);c.closest('tr').classList.toggle('commerce-selected',c.checked);});}
 $('.commerce-select-all').onchange=e=>{for(const r of rows){if(allSelected){if(e.target.checked)excluded.delete(String(r.id));else excluded.add(String(r.id));}else if(e.target.checked)selected.add(String(r.id));else selected.delete(String(r.id));}syncSelection();};
 $('tbody').addEventListener('change',e=>{const c=e.target.closest('[data-select-id]');if(!c)return;if(allSelected){if(c.checked)excluded.delete(c.dataset.selectId);else excluded.add(c.dataset.selectId);}else if(c.checked)selected.add(c.dataset.selectId);else selected.delete(c.dataset.selectId);syncSelection();});
 $('tbody').addEventListener('click',e=>{const flag=e.target.closest('[data-policy-item]');if(flag){details(rows.findIndex(r=>r.id===flag.dataset.policyItem));return;}const image=e.target.closest('[data-edit-order]');if(image){details(rows.findIndex(r=>r.id===image.dataset.editOrder));return;}const b=e.target.closest('[data-row]');if(b)details(Number(b.dataset.row));});$('.ebay-close').onclick=()=>$('.ebay-detail').close();
 $('.ebay-tabs').addEventListener('click',e=>{const a=e.target.closest('a');if(a&&!e.ctrlKey&&!e.metaKey){e.preventDefault();navigate(a.hash.split('/').at(-1));}});
 $('input[type=search]').addEventListener('input',e=>{clearTimeout(debounce);if(catalog)request++;query=e.target.value;resetSelection();page=1;debounce=setTimeout(()=>load(),220);});
 $('.ebay-filters select').onchange=e=>{if(catalog)return;filter=e.target.value;resetSelection();page=1;load();};
 $('.ebay-resync').onclick=async()=>{const b=$('.ebay-resync');b.disabled=true;try{const {error}=await client.rpc('ebay_resync_store',{target:storeId});if(error)throw error;notice.textContent='Resync started. Recent changes will be collected automatically; you can keep working.';load(true);}catch(e){notice.textContent='Could not start resync: '+e.message;}finally{setTimeout(()=>{if(!disposed)b.disabled=false;},60000);}};
 const refreshGate=window.CommerceRefresh.create({revision:async()=>{const r=await client.rpc('ebay_workspace_revision',{target:storeId});if(r.error)throw r.error;return r.data;},refresh:async()=>{const ok=await load(true);if(ok)overview?.refresh();return ok;}});
 load();timer=setInterval(()=>{if(!inflight&&!document.hidden&&!rowActions?.isOpen()&&!statusMenu?.popup&&!pager.popup&&!statusSaving&&!$('.ebay-detail').open&&!productDialog.open)(readOnly?load(true):refreshGate.tick());},15000);
 return {dispose(){catalog?.dispose();if(listingResizeFrame)cancelAnimationFrame(listingResizeFrame);for(const breakpoint of [toolsFirst,sharedDesktop,insetDate,itemIdFirst])breakpoint.removeEventListener('change',resizeOrderColumns);canvasResize.disconnect();mobileOrderTitles.removeEventListener('change',scheduleOrderTitles);desktopOrderTitles.removeEventListener('change',scheduleOrderTitles);cancelAnimationFrame(titleFrame);cancelAnimationFrame(columnFrame);pager.closePopup();document.removeEventListener('pointerdown',pagerOutside);container.removeEventListener('scroll',pagerScroll);refreshGate.dispose();rowActions?.dispose();closeStatus();document.removeEventListener('pointerdown',statusOutside);editor?.dispose();titleTooltip?.dispose();overview?.dispose();disposed=true;request++;clearInterval(timer);clearTimeout(debounce);container.remove();}};
}};
})();
