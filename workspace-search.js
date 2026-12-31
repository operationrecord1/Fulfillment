(function(){
'use strict';
// Compare small previews on-device. A user's file is never sent to the store or eBay.
async function signature(source){
 const bitmap=await createImageBitmap(source,{resizeWidth:24,resizeHeight:24,resizeQuality:'high'});
 const canvas=document.createElement('canvas');canvas.width=canvas.height=24;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 try{
  ctx.fillStyle='#fff';ctx.fillRect(0,0,24,24);ctx.drawImage(bitmap,0,0,24,24);
  return ctx.getImageData(0,0,24,24).data;
 }finally{bitmap.close()}
}
function distance(a,b){
 let error=0;
 for(let i=0;i<a.length;i+=4)error+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
 return error;
}
function mount({root,icon,context,choices,go}){
 const dialog=document.createElement('dialog');dialog.className='ws-search-dialog';
 dialog.setAttribute('aria-label','Search workspace');
 dialog.innerHTML=`<div class="ws-query">
  ${icon('search')}<input type="search" maxlength="140" autocomplete="off" aria-label="Search workspace" placeholder="Search workspace" autofocus>
  <button type="button" class="ws-photo" aria-label="Search by image">${icon('camera')}</button>
  <button type="button" aria-label="Close search" class="ws-close">${icon('x')}</button>
 </div>
 <div class="ws-photo-box" hidden>
  ${icon('image-up')}<strong>Find a product by image</strong>
  <span>Compare a photo with up to 24 recent listing images on this device. Your photo stays here.</span>
  <div><button type="button" data-file="choose">Choose photo</button><button type="button" data-file="capture">Take photo</button></div>
  <input type="file" hidden name="choose" accept="image/png,image/jpeg,image/webp,image/avif">
  <input type="file" hidden name="capture" accept="image/*" capture="environment">
 </div><div class="ws-search-results"></div><p class="ws-status" role="status"></p>`;
 root.append(dialog);
 const $=s=>dialog.querySelector(s);
 const input=$('input[type=search]'),results=$('.ws-search-results'),zone=$('.ws-photo-box'),status=$('.ws-status');
 let ticket=0,delay,cancel;
 const reset=()=>{
  clearTimeout(delay);ticket++;cancel?.abort();cancel=null;
  results.replaceChildren();status.textContent='';
  for(const file of zone.querySelectorAll('input'))file.value='';
 };
 function close(){
  if(dialog.open)dialog.close();
  reset();input.value='';
 }
 function option({icon:name,label,extra,count,go}){
  const b=document.createElement('button');b.type='button';
  b.innerHTML=icon(name)+'<span></span>';b.lastChild.textContent=label;
  if(extra||count){
   const end=document.createElement('small');end.textContent=extra||count;b.append(end);
  }
  b.onclick=()=>{close();go()};results.append(b);
 }
 async function lookup(kind,query,size){
  const {client,store}=context();
  const {data,error}=await client.rpc('ebay_workspace_page',{
   target:store,kind,query_text:query,status_filter:'',page_number:1,page_size:size
  });
  if(error||!Array.isArray(data?.rows))throw Error('Unavailable');
  return data.rows.map(r=>{
   const item=r.data?.lineItems?.[0],product=r.data?.listing?.sellerProduct;
   const image=r.image||product?.images?.[0]?.ebayImageUrl||product?.images?.[0]?.imageUrl;
   return {kind,id:String(r.id||''),title:String(item?.title||product?.title||r.id||''),image};
  }).filter(row=>row.id);
 }
 function record(row){
  const order=row.kind==='orders';
  option({icon:order?'package':'tags',label:row.title,extra:(order?'Order ':'Listing ')+row.id,go:()=>go(row.kind,row.id)});
 }
 async function findRecords(query,request){
  const answers=await Promise.allSettled(['orders','listings'].map(k=>lookup(k,query,10)));
  if(request!==ticket)return;
  for(const answer of answers)if(answer.status==='fulfilled')answer.value.slice(0,5).forEach(record);
  status.textContent=answers.some(a=>a.status==='rejected')?'Some store results are unavailable.':results.childElementCount?'':'No matching pages, updates, orders or listings.';
 }
 function find(){
  reset();zone.hidden=true;
  const query=input.value.trim(),lower=query.toLowerCase();
  for(const item of choices()){
   if((item.label+' '+(item.alias||'')).toLowerCase().includes(lower))option(item);
  }
  if(query.length>=2){
   status.textContent='Searching orders and listings…';
   const request=ticket;delay=setTimeout(()=>findRecords(query,request),250);
  }else if(!results.childElementCount)status.textContent='Type another character to search orders and listings.';
 }
 function photo(){
  reset();input.value='';zone.hidden=false;zone.querySelector('button').focus();
 }
 async function match(file){
  if(!file)return;
  reset();
  if(!/^image\/(jpeg|png|webp|avif)$/i.test(file.type)||file.size>12582912){
   status.textContent='Choose a JPG, PNG, WebP or AVIF file up to 12 MB.';return;
  }
  const request=ticket;
  status.textContent='Comparing listing images on this device…';
  cancel=new AbortController();const signal=cancel.signal;
  try{
   const ref=await signature(file);if(request!==ticket)return;
   const rows=await lookup('listings','',24);if(request!==ticket)return;
   const queue=rows.filter(r=>/^https:\/\/i\.ebayimg\.com\/images\//i.test(r.image)),matches=[];
   async function worker(){
    while(queue.length&&!signal.aborted){
     const row=queue.shift();
     try{
      const url=row.image.replace(/\/s-l\d+\.(?:jpg|webp|png)(?:\?.*)?$/i,'/s-l140.jpg');
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
      if(!response.ok)continue;
      const pixels=await signature(await response.blob());
      matches.push([distance(ref,pixels),row]);
     }catch{/* Skip unavailable thumbnails. */}
    }
   }
   await Promise.all(Array.from({length:4},worker));
   if(request!==ticket)return;
   matches.sort((a,b)=>a[0]-b[0]).slice(0,5).forEach(([,row])=>record(row));
   status.textContent=matches.length?'Closest visual matches from '+matches.length+' listing images.':'No readable listing images. Try searching by name or item ID.';
  }catch{if(request===ticket)status.textContent='Unable to compare this image. Try a different photo or search by name.'}
 }
 for(const b of zone.querySelectorAll('[data-file]')){
  const file=zone.querySelector('[name="'+b.dataset.file+'"]');
  b.onclick=()=>file.click();file.onchange=()=>match(file.files[0]);
 }
 zone.ondragover=e=>e.preventDefault();
 zone.ondrop=e=>{e.preventDefault();match(e.dataTransfer.files[0])};
 input.oninput=find;$('.ws-photo').onclick=photo;$('.ws-close').onclick=close;
 dialog.oncancel=()=>reset();
 dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
 };
 dialog.onkeydown=e=>{
  const buttons=Array.from(results.querySelectorAll('button'));
  if(!buttons.length||!zone.hidden)return;
  if(e.key==='Enter'&&e.target===input){e.preventDefault();buttons[0].click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();
   const i=buttons.indexOf(e.target),next=i<0?(e.key==='ArrowDown'?0:buttons.length-1):i+(e.key==='ArrowDown'?1:-1);
   (buttons[next]||input).focus();
  }
 };
 return {
  show(image){
   input.value='';input.placeholder=context().sandbox?'Search Sandbox':'Search workspace';
   dialog.showModal();
   if(image)photo();else{find();input.focus()}
  },
  close,dispose(){close();dialog.remove()}
 };
}
window.WorkspaceSearch={mount};
})();
