(function(){
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn,cls='')=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n;};
 const money=n=>typeof n==='number'?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n):'Not reported';
 const stamp=v=>v?new Date(v).toLocaleString():'';
 function imageUrl(url){try{const u=new URL(url);return u.protocol==='https:'&&['m.media-amazon.com','images-na.ssl-images-amazon.com'].includes(u.hostname)?u.href:null;}catch{return null;}}
 function photo(url,title){const n=el('img'),src=imageUrl(url);if(src)n.src=src;n.alt=title;n.loading='lazy';n.decoding='async';n.width=320;n.height=320;n.referrerPolicy='no-referrer';n.onerror=()=>{n.replaceWith(el('span','Image unavailable','research-image-missing'));};return n;}
 function link(label,url){const n=el('a',label);try{const u=new URL(url);if(u.protocol==='https:'&&u.hostname==='www.amazon.com')n.href=u.href;}catch{}n.target='_blank';n.rel='noopener noreferrer';return n;}
 function checkbox(label,fn){const n=el('input');n.type='checkbox';n.setAttribute('aria-label',label);n.onchange=()=>fn(n.checked);return n;}
 window.ResearchWorkspace={mount(page,client,storeId){
  page.classList.add('research-workspace');
  page.innerHTML='<header class="research-heading"><div><h1>Research</h1><p>Keep promising products in one place.</p></div></header><div class="research-toolbar"><div class="research-search"><input type="search" placeholder="Search title or ASIN" aria-label="Search research"></div><span class="research-count"></span></div><div class="research-scroll"><div class="research-table"><div class="research-columns"><span class="research-select-all"></span><span>Product</span><span>Price</span><span>Prime</span><span>Rating</span><span>Monthly bought</span><span>Returns</span><span>Variants</span></div><div class="research-rows"></div></div></div><footer class="research-footer"></footer><p class="research-status" role="status" aria-live="polite"></p>';
  const rowsHost=page.querySelector('.research-rows'),status=page.querySelector('.research-status'),count=page.querySelector('.research-count'),search=page.querySelector('input[type=search]'),footer=page.querySelector('.research-footer');
  let rows=[],total=0,offset=0,disposed=false,version=0,timer,dialog=null,busy=false,view='grid',imagesOn=true,productDialog=null;
  const selected=new Set(),expanded=new Set(),cache=new Map(),pending=new Map(),angles=new Map(),shelfPositions=new Map();
  let discover=true,detailId=null,softBackground=true;
  const selectAll=checkbox('Select all products on this page',checked=>{rows.forEach(r=>checked?selected.add(r.id):selected.delete(r.id));render();});
  page.querySelector('.research-select-all').append(selectAll);
  async function request(action,fields={}){const {data,error}=await client.functions.invoke('research-products',{body:{action,store_id:storeId,...fields}});if(error){let message;try{message=(await error.context.json()).error;}catch{}throw Error(message||error.message||'Research request failed.');}if(data?.error)throw Error(data.error);return data;}
  function metric(value,sub=''){const n=el('div','', 'research-metric');n.append(el('span',value));if(sub)n.append(el('small',sub));return n;}
  function counters(){const hidden=selected.size-rows.filter(r=>selected.has(r.id)).length;count.textContent=selected.size?selected.size+' selected'+(hidden?' · '+hidden+' outside this page':''):total+' '+(total===1?'product':'products');selectAll.checked=!!rows.length&&rows.every(r=>selected.has(r.id));selectAll.indeterminate=rows.some(r=>selected.has(r.id))&&!selectAll.checked;}
  function gallery(d,compact=false,onOpen=null){
   const urls=[...new Set((Array.isArray(d.images)&&d.images.length?d.images:[d.image]).map(imageUrl).filter(Boolean))];
   if(!urls.length||!imagesOn)return null;
   let index=Math.min(angles.get(d.asin)||0,urls.length-1),revision=0;
   const section=el('section','', 'research-gallery'+(compact?' is-card-gallery':'')),stage=el('div','', 'research-image-stage'),surface=button('',()=>onOpen?.(),'research-image-open'),position=el('span','','research-photo-counter'),original=el('a','Open original image ↗'),thumbs=el('div','','research-gallery-thumbs');original.target='_blank';original.rel='noopener noreferrer';
   surface.setAttribute('aria-label',compact?'View images for '+d.title:'Open original image for '+d.title);
   if(!compact)surface.onclick=()=>original.click();
   position.setAttribute('aria-live','polite');
   const previous=button('‹',()=>change(index-1,-1),'research-photo-arrow previous'),next=button('›',()=>change(index+1,1),'research-photo-arrow next');previous.setAttribute('aria-label','Previous photo for '+d.asin);next.setAttribute('aria-label','Next photo for '+d.asin);
   function change(i,direction=0){
    index=(i+urls.length)%urls.length;angles.set(d.asin,index);const own=++revision,img=photo(urls[index],d.title+' — photo '+(index+1));
    const source=urls[index];stage.style.background='#f1f3f5';stage.dataset.background='original';
    async function tint(){if(!softBackground||!window.ResearchBackground)return;const result=await window.ResearchBackground.prepare(source);if(disposed||own!==revision||!softBackground||!surface.isConnected)return;stage.style.background=result.color;stage.dataset.background=result.mode;if(result.src!==source)img.src=result.src;}
    function finish(){if(own!==revision)return;surface.replaceChildren(img);stage.removeAttribute('aria-busy');tint();if(direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches)img.animate([{transform:'translateX('+direction*12+'%)',opacity:.3},{transform:'none',opacity:1}],{duration:280,easing:'ease-out'});}
    if(direction){stage.setAttribute('aria-busy','true');img.loading='eager';img.onload=()=>{img.onload=null;finish();};img.onerror=()=>{if(own!==revision)return;stage.removeAttribute('aria-busy');surface.replaceChildren(el('span','Image unavailable — try another photo','research-image-missing'));};if(img.complete&&img.naturalWidth)finish();}else{surface.replaceChildren(img);img.addEventListener('load',tint,{once:true});if(img.complete&&img.naturalWidth)tint();}
    position.textContent=(index+1)+' / '+urls.length;original.href=urls[index];
    [...thumbs.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===index)));
   }
   if(urls.length>1&&!compact)urls.forEach((u,i)=>{const b=button('',()=>change(i,i>index?1:-1));b.setAttribute('aria-label','Photo '+(i+1)+' for '+d.asin);b.append(photo(u,'Photo '+(i+1)));thumbs.append(b);});
   stage.append(surface);if(urls.length>1)stage.append(previous,next,position);section.append(stage);if(!compact)section.append(thumbs,original);
   let start=null,suppressClick=false;
   surface.addEventListener('pointerdown',e=>{if(e.isPrimary)start=[e.clientX,e.clientY];});
   surface.addEventListener('pointercancel',()=>start=null);
   surface.addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(urls.length>1&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){suppressClick=true;change(index+(dx<0?1:-1),dx<0?1:-1);}});
   surface.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
   stage.addEventListener('keydown',e=>{if(urls.length>1&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();const step=e.key==='ArrowLeft'?-1:1;change(index+step,step);}});
   change(index);return section;
  }
  function openProduct(r){if(productDialog)return;const previous=document.activeElement;productDialog=el('dialog','', 'research-dialog research-product-dialog');const top=el('div','', 'research-dialog-heading'),close=button('← Back to library',()=>productDialog.close(),'research-dialog-back'),nav=el('div','','research-detail-nav'),body=el('div','', 'research-dialog-product');close.setAttribute('aria-label','Close product details');
   const prev=button('‹',()=>display(rows[rows.findIndex(x=>x.id===detailId)-1])),next=button('›',()=>display(rows[rows.findIndex(x=>x.id===detailId)+1])),position=el('span');prev.setAttribute('aria-label','Previous product');next.setAttribute('aria-label','Next product');nav.append(position,prev,next);top.append(close,nav);productDialog.append(top,body);productDialog.setAttribute('aria-label','Research product details');
   function display(item){if(!item)return;detailId=item.id;const i=rows.findIndex(x=>x.id===item.id);prev.disabled=i<=0;next.disabled=i>=rows.length-1;position.textContent=(offset+i+1)+' / '+total;body.dataset.productId=item.id;detailsContent(body,item);showDetails(body,item);productDialog.scrollTop=0;}
   productDialog.addEventListener('close',()=>{productDialog.remove();productDialog=null;detailId=null;if(disposed)return;render();const restored=[...rowsHost.querySelectorAll('.research-grid-card')].find(c=>c.dataset.productId===r.id)?.querySelector('.research-image-open,.research-title');(previous?.isConnected?previous:restored||search).focus({preventScroll:true});});document.body.append(productDialog);productDialog.showModal();display(r);
  }
  function detailsContent(panel,r){
   const d=r.data;panel.replaceChildren();
   const heading=el('div','', 'research-detail-heading');heading.append(el('strong','Product details'),link('View source product ↗',d.url));panel.append(heading);
   const photos=gallery(d);if(photos)panel.append(photos);
   if(panel.classList.contains('research-dialog-product')){panel.append(el('h2',d.title,'research-detail-title'),el('strong',money(d.price),'research-detail-price'));}
   const facts=el('dl','', 'research-facts');
   for(const [label,value] of [['Supplier','Amazon · '+d.asin],['Rating',d.rating==null?'Not reported':'★ '+d.rating],['Prime',d.prime==null?'Not reported':d.prime?'Prime':'Non-Prime'],['Availability',d.availability||'Not reported'],['Returns',d.returnsText||'Not reported'],['Checked',stamp(d.capturedAt)]]){const pair=el('div');pair.append(el('dt',label),el('dd',value));facts.append(pair);}panel.append(facts);
   if(d.sourceMethod==='saved-amazon-page')panel.append(el('p','Imported from a saved Amazon page. Values reflect that page, not a fresh live check.','research-muted'));
   if(d.sourceMethod==='browser-verified')panel.append(el('p','Verified from the open Amazon product page at the checked time.','research-muted'));
   if(d.sourceMethod==='amazon-search-browser')panel.append(el('p',d.metadataCheckedAt?'Rating, review count, Prime and return policy checked on the Amazon product page '+stamp(d.metadataCheckedAt)+'. Missing fields remain unverified. Price reflects the earlier capture; availability and variants have not been rechecked.':'Captured from Amazon search results at the checked time. Price and title reflect that result; Prime, returns, availability and variant information have not been verified.','research-muted'));
   if(d.ratingCount!=null){const reviews=el('div');reviews.append(el('dt','Reviews'),el('dd',d.ratingCount.toLocaleString()));facts.append(reviews);}
   const variants=el('section','', 'research-variants');variants.append(el('h3','Variants'+(d.variants?.length?' ('+d.variants.length+')':'')));
   if(d.variants?.length){for(const v of d.variants){const row=el('div','', 'research-variant');if(v.image)row.append(photo(v.image,'Variant'));const info=el('div');info.append(el('strong',Object.entries(v.options||{}).map(([k,x])=>k+': '+x).join(' · ')||'Selected product'),link(v.asin,v.url));row.append(info,metric(money(v.price)),metric(v.inStock===true?'In stock':v.inStock===false?'Out of stock':'Stock not reported'));variants.append(row);}variants.append(el('p','Variant price and stock are shown only when explicitly reported by the supplier.','research-muted'));}
   else variants.append(el('p','No variation data reported by the supplier.','research-muted'));panel.append(variants);
   const desc=el('section','', 'research-description');desc.append(el('h3','Description'));if(d.features?.length){const list=el('ul');d.features.forEach(t=>list.append(el('li',t)));desc.append(list);}if(d.description)desc.append(el('p',d.description));if(!d.description&&!d.features?.length)desc.append(el('p','Description not reported.'));panel.append(desc);
  }
  async function showDetails(panel,r){
   if(cache.has(r.id)){detailsContent(panel,cache.get(r.id));return;}
   if(!panel.classList.contains('research-dialog-product'))panel.textContent='Loading product details…';panel.setAttribute('aria-busy','true');
   try{if(!pending.has(r.id))pending.set(r.id,request('get',{id:r.id}).finally(()=>pending.delete(r.id)));const result=await pending.get(r.id);if(disposed)return;cache.set(r.id,result);if(cache.size>100)cache.delete(cache.keys().next().value);if(panel.isConnected&&(!panel.dataset.productId||panel.dataset.productId===r.id))detailsContent(panel,result);}
   catch(e){if(!disposed&&panel.isConnected&&(!panel.dataset.productId||panel.dataset.productId===r.id)){panel.replaceChildren(el('p',e.message),button('Retry',()=>showDetails(panel,r)));}}finally{if(!panel.dataset.productId||panel.dataset.productId===r.id)panel.removeAttribute('aria-busy');}
  }
  function render(){
   page.classList.toggle('research-grid-view',view!=='rows');page.classList.toggle('research-photos-view',view==='photos'&&imagesOn);page.classList.toggle('research-discover-view',discover&&view!=='rows'&&!search.value.trim());page.classList.toggle('research-images-off',!imagesOn);
   page.querySelectorAll('.research-shelf-track').forEach(t=>shelfPositions.set(t.dataset.shelf,t.scrollLeft));
   rowsHost.replaceChildren();
   if(!rows.length){const empty=el('div','', 'research-empty');empty.append(el('h2',search.value?'No matching products':'Start your product research'),el('p',search.value?'Try another title or ASIN.':'Add an Amazon URL or ASIN to collect its source information.'));rowsHost.append(empty);}
   rows.forEach((r,rowIndex)=>{
    const d=r.data,card=el('article','', 'research-card'),row=el('div','', 'research-row'),pick=checkbox('Select '+d.title,checked=>{checked?selected.add(r.id):selected.delete(r.id);card.classList.toggle('is-selected',checked);counters();});pick.checked=selected.has(r.id);card.classList.toggle('is-selected',pick.checked);
    const select=el('label','', 'research-select');select.append(pick);
    if(view!=='rows')select.append(el('span','#'+(offset+rowIndex+1),'research-serial'));
    if(view!=='rows'){
     card.classList.add('research-grid-card');card.dataset.productId=r.id;card.dataset.group=d.testGroup||'';const visual=imagesOn?gallery(d,true,()=>openProduct(r)):null;
     const copy=el('div','', 'research-grid-copy'),supplier=el('div','Amazon · '+d.asin,'research-grid-source'),title=button(d.title,()=>openProduct(r),'research-title');title.title=d.title;
     supplier.textContent='';const supplierName=el('span','Amazon'),prime=el('span',d.prime===true?'Prime':d.prime===false?'Non-Prime':'Prime unverified',d.prime===true?'research-prime':'research-unknown'),rating=el('span',d.rating==null?'Rating unverified':'★ '+d.rating+' '+(d.ratingCount==null?'(count unverified)':'('+d.ratingCount.toLocaleString()+')'),'research-rating');supplier.append(supplierName,el('span','·'),prime,rating);
     const bottom=el('div','', 'research-grid-bottom');bottom.append(el('strong',money(d.price)),el('small',d.returnable===true?'Returnable':d.returnable===false?'Non-returnable':'Returns unverified',d.returnable===false?'research-nonreturnable':''));bottom.lastChild.title=d.returnsText||'Return policy has not been verified from the supplier.';
     const slot=el('div','','research-card-slot');slot.append(el('small','Checked '+new Date(d.capturedAt).toLocaleDateString()),button('View product details',()=>openProduct(r),'research-primary'));
     const sourceId=el('div',d.asin,'research-source-id');copy.append(supplier,title,bottom,sourceId,slot);card.append(select);if(visual)card.append(visual);card.append(copy);rowsHost.append(card);return;
    }
    const product=el('div','', 'research-product'),toggle=button('','', 'research-toggle');toggle.setAttribute('aria-label','Expand '+d.title);toggle.setAttribute('aria-expanded',String(expanded.has(r.id)));toggle.textContent=expanded.has(r.id)?'⌄':'›';
    const info=el('div','', 'research-product-copy'),title=button(d.title,()=>toggle.click(),'research-title');title.title=d.title;
    info.append(title,link(d.asin,d.url),el('small','Amazon · Checked '+new Date(d.capturedAt).toLocaleDateString()));product.append(toggle);if(imagesOn)product.append(photo(d.image,d.title));product.append(info);
    row.append(select,product,metric(money(d.price)),metric(d.prime===true?'Prime':d.prime===false?'Non-Prime':'Not reported'),metric(d.rating==null?'Not reported':'★ '+d.rating,d.ratingCount==null?'':d.ratingCount.toLocaleString()+' ratings'),metric(d.monthlyBought||'Not reported'),metric(d.returnable===true?'Returnable':d.returnable===false?'Non-returnable':'Not reported'),metric(d.variantCount==null?'Not reported':String(d.variantCount)));
    const panel=el('div','', 'research-details');panel.id='research-details-'+r.id;toggle.setAttribute('aria-controls',panel.id);panel.hidden=!expanded.has(r.id);card.classList.toggle('is-expanded',!panel.hidden);
    toggle.onclick=()=>{const open=panel.hidden;panel.hidden=!open;toggle.textContent=open?'⌄':'›';toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',(open?'Collapse ':'Expand ')+d.title);card.classList.toggle('is-expanded',open);open?expanded.add(r.id):expanded.delete(r.id);if(open)showDetails(panel,r);};
    row.onclick=e=>{if(!e.target.closest('button,a,input'))toggle.click();};card.append(row,panel);rowsHost.append(card);if(!panel.hidden)showDetails(panel,r);
   });
   if(page.classList.contains('research-discover-view')&&rows.length){
    const cards=[...rowsHost.children],groups=[...new Set(rows.map(r=>r.data.testGroup).filter(Boolean))];rowsHost.replaceChildren();
    const appendShelf=(name,items)=>{if(!items.length)return;const shelf=el('section','','research-shelf'),head=el('div','','research-shelf-heading'),track=el('div','','research-shelf-track');track.dataset.shelf=name;const prev=button('‹',()=>move(-1)),next=button('›',()=>move(1));prev.setAttribute('aria-label','Previous products in '+name);next.setAttribute('aria-label','Next products in '+name);head.append(el('h2',name),prev,next);track.append(...items);shelf.append(head,track);rowsHost.append(shelf);function move(dir){track.scrollBy({left:dir*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}const sync=()=>{prev.disabled=track.scrollLeft<2;next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;};track.onscroll=sync;requestAnimationFrame(()=>{track.scrollLeft=shelfPositions.get(name)||0;sync();});};
    if(groups.length)groups.forEach(g=>appendShelf(g,cards.filter(c=>c.dataset.group===g)));appendShelf(groups.length?'Other products':'Explore products',cards.filter(c=>!groups.length||!c.dataset.group));
   }
   counters();footer.replaceChildren();const prev=button('Previous',()=>load(Math.max(0,offset-50))),next=button('Next',()=>load(offset+50));prev.disabled=offset===0||busy;next.disabled=offset+rows.length>=total||busy;footer.append(el('span',total?(offset+1)+'–'+(offset+rows.length)+' of '+total:'0 products'),prev,next);
  }
  async function load(start=0){const own=++version;busy=true;rowsHost.setAttribute('aria-busy','true');status.textContent='Loading research…';try{const data=await request('list',{offset:start,query:search.value.trim()});if(disposed||own!==version)return;rows=data.items;total=data.total;offset=data.offset;render();status.textContent='';}catch(e){if(!disposed&&own===version){status.replaceChildren(el('span',e.message+' '),button('Retry',()=>load(start)));}}finally{if(own===version){busy=false;rowsHost.removeAttribute('aria-busy');if(!disposed)footer.querySelectorAll('button').forEach((b,i)=>b.disabled=i===0?offset===0:offset+rows.length>=total);}}}
  function addResearch(){
   if(dialog)return;const previous=document.activeElement;dialog=el('dialog','', 'research-dialog');dialog.setAttribute('aria-labelledby','research-dialog-title');
   const form=el('form'),head=el('div','', 'research-dialog-heading'),close=button('×',()=>dialog.close(),'research-dialog-close');close.setAttribute('aria-label','Close new research');const h=el('h2','New research');h.id='research-dialog-title';head.append(h,close);
   const label=el('label','Amazon product URL or ASIN'),input=el('input');input.type='text';input.placeholder='https://www.amazon.com/dp/…';input.required=true;input.maxLength=2000;label.append(input);
   const saved=el('details','', 'research-saved-page'),summary=el('summary','Import a saved Amazon page'),file=el('input');file.type='file';file.accept='.html,.htm,text/html';file.setAttribute('aria-label','Saved Amazon HTML page');saved.append(summary,el('p','If Amazon blocks a live request, save the product page as HTML and choose it here. Its original capture date may differ.'),file);
   const feedback=el('p','', 'research-import-status');feedback.setAttribute('role','status');const submit=el('button','Add research','research-primary');submit.type='submit';form.append(head,el('p','Collect the main image, source price and available product information.'),label,saved,feedback,submit);dialog.append(form);document.body.append(dialog);
   let importing=false;dialog.addEventListener('cancel',e=>{if(importing)e.preventDefault();});dialog.addEventListener('close',()=>{dialog.remove();dialog=null;previous?.focus();});
   form.onsubmit=async e=>{e.preventDefault();if(importing)return;importing=true;submit.disabled=true;close.disabled=true;input.readOnly=true;feedback.textContent='Collecting product information…';form.setAttribute('aria-busy','true');
    try{const f=file.files[0];if(f&&f.size>6000000)throw Error('Choose an HTML file smaller than 6 MB.');const result=await request(f?'import_html':'import',{url:input.value.trim(),...(f?{html:await f.text()}: {})});if(disposed)return;cache.set(result.id,result);search.value='';await load(0);status.textContent='Research saved. Source values checked '+stamp(result.data.capturedAt)+'.';dialog?.close();}
    catch(error){feedback.textContent=error.message;}finally{importing=false;submit.disabled=false;close.disabled=false;input.readOnly=false;form.removeAttribute('aria-busy');}
   };dialog.showModal();input.focus();
  }
  page.querySelector('.research-heading').append(button('+ New research',addResearch,'research-primary'));
  const refresh=button('Refresh list',()=>load(offset));page.querySelector('.research-toolbar').append(refresh);
  const views=el('div','', 'research-view-controls'),grid=button('Grid',()=>setView('grid')),photosView=button('Photos',()=>setView('photos')),list=button('Rows',()=>setView('rows')),imagesLabel=el('label','Images'),images=checkbox('Show product images',checked=>{imagesOn=checked;render();});images.checked=true;imagesLabel.prepend(images);views.append(grid,photosView,list,imagesLabel,button('Clear selection',()=>{selected.clear();render();}));page.querySelector('.research-toolbar').append(views);
  const tabs=el('nav','','research-browse-tabs'),discoverButton=button('Discover',()=>{discover=true;setView(view==='rows'?'grid':view);}),allButton=button('All products',()=>{discover=false;setView(view);});tabs.setAttribute('aria-label','Research browsing');tabs.append(discoverButton,allButton);page.querySelector('.research-toolbar').after(tabs);
  const backgroundLabel=el('label','Soft background'),backgroundToggle=checkbox('Automatic soft image background',checked=>{softBackground=checked;render();});backgroundToggle.checked=true;backgroundLabel.prepend(backgroundToggle);views.append(backgroundLabel);
  function setView(value){view=value;grid.setAttribute('aria-pressed',String(view==='grid'));photosView.setAttribute('aria-pressed',String(view==='photos'));list.setAttribute('aria-pressed',String(view==='rows'));discoverButton.setAttribute('aria-pressed',String(discover&&view!=='rows'));allButton.setAttribute('aria-pressed',String(!discover||view==='rows'));render();}grid.setAttribute('aria-pressed','true');list.setAttribute('aria-pressed','false');photosView.setAttribute('aria-pressed','false');discoverButton.setAttribute('aria-pressed','true');
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>load(0),250);};load();
  return ()=>{disposed=true;++version;clearTimeout(timer);dialog?.close();productDialog?.close();cache.clear();pending.clear();page.classList.remove('research-workspace','research-grid-view','research-images-off','research-photos-view','research-discover-view');};
 }};
})();
