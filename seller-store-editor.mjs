// Read dimensions before decoding. Limit both the decoded bitmap and retained crop.
async function dimensions(file){
 const head=new DataView(await file.slice(0,262144).arrayBuffer());
 if(head.byteLength<26)return null;
 if(head.getUint32(0)===0x89504e47&&head.getUint32(4)===0x0d0a1a0a)return [head.getUint32(16),head.getUint32(20)];
 if(head.getUint16(0)===0xffd8){
   let i=2;
   while(i+9<head.byteLength){
    if(head.getUint8(i++)!==255)break;
    while(i<head.byteLength-8&&head.getUint8(i)===255)i++;
    const type=head.getUint8(i++);if(type===0xda||type===0xd9)break;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(type))return [head.getUint16(i+5),head.getUint16(i+3)];
    const len=head.getUint16(i);if(len<2)break;i+=len;
   }
 }
 if(head.getUint32(0)===0x52494646&&head.getUint32(8)===0x57454250&&head.byteLength>=30){
  const type=head.getUint32(12);
  if(type===0x56503858)return [(head.getUint32(23,true)>>>8)+1,(head.getUint32(26,true)>>>8)+1];
  if(type===0x56503820)return [head.getUint16(26,true)&16383,head.getUint16(28,true)&16383];
  if(type===0x5650384c){const wh=head.getUint32(21,true);return [(wh&16383)+1,((wh>>>14)&16383)+1]}
 }
 return null;
}
async function decodeImage(file,kind){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP image.');
 if(file.size>=12000000)throw Error('Choose an image under 12 MB.');
 const size=await dimensions(file);
 if(!size||size.some(v=>!v))throw Error('Could not read this image. Choose another file.');
 if(size[0]*size[1]>40000000||Math.max(...size)>18000)throw Error('Choose a photo up to 40 megapixels or crop it first.');
 const max=kind==='logo'?820:2048;
 const options={resizeQuality:'high',imageOrientation:'from-image'};
 if(Math.max(...size)>max)options[size[0]>=size[1]?'resizeWidth':'resizeHeight']=max;
 try{return await createImageBitmap(file,options)}
 catch{throw Error('This image could not be opened. Try another file.')}
}

const clamp=x=>Math.max(0,Math.min(1,x));
export function cropRect(w,h,tw,th,x,y,zoom){
 const scale=Math.max(tw/w,th/h)*Math.min(3,Math.max(1,zoom));
 const width=Math.min(w,tw/scale),height=Math.min(h,th/scale);
 return {left:(w-width)*clamp(x),top:(h-height)*clamp(y),width,height};
}

export function ebayBannerLink(value){
 const url=String(value??'').trim();
 return /^https:\/\/i\.ebayimg\.com\/images\/g\/[A-Za-z0-9_~-]{4,100}\/s-l[0-9]{2,4}\.(?:webp|jpe?g|png)$/.test(url)?url:'';
}

export function openProfileEditor({identity,field,icon,custom,name,logo,banner,submit,file}){
 const dialog=document.createElement('dialog');
 const nameMode=field==='name',round=field==='logo';
 const title=nameMode?'Edit store name':'Change '+field;
 const baseImage=round?logo:banner;
 const resetText=nameMode||baseImage?'Use eBay '+field:'Remove '+field;
 const [width,height]=round?[300,300]:[1280,290];
 dialog.className='sh-dialog sh-brand-dialog'+(nameMode?' sh-edit-name':round?' sh-edit-logo':'');
 dialog.setAttribute('aria-labelledby','sh-brand-heading');
 const photo=`<div class="sh-crop-area ${round?'is-logo':'is-banner'}">
   <div class="sh-crop-stage">
     <div class="sh-original"></div>
     <canvas aria-label="Move the image by dragging or using arrow keys" tabindex="0" width="${width}" height="${height}" hidden></canvas>
   </div>
 </div>
 <div class="sh-crop-tools" hidden>
   <label>Zoom<input type="range" min="100" max="300" value="100" step="1"><output>100%</output></label>
   <button type="button" data-crop-reset>${icon('reset')}Reset crop</button>
   <div class="sh-crop-help"><span>${icon('move')}<span data-crop-hint></span></span>
     <button type="button" aria-pressed="false" data-compare>${icon('compare')}Compare</button>
   </div>
 </div>
 <input hidden type="file" accept="image/jpeg,image/png,image/webp">
 <button type="button" class="sh-file-pick" data-pick>
   <span class="sh-upload-icon">${icon('upload')}</span>
   <span><strong>Upload ${field}</strong><span class="sh-drop-hint"> or drop a file here</span>
    <small>${width} × ${height} px · JPG, PNG, WebP · &lt;12&nbsp;MB</small></span>
   <span class="sh-pick-label">Choose file</span>
 </button>`;
 dialog.innerHTML=`<form class="sh-sheet">
   <div class="sh-row"><h2 id="sh-brand-heading">${title}</h2>
    <button type="button" class="sh-close" aria-label="Close" data-close>${icon('close')}</button></div>
   <div class="sh-sheet-body">
    ${nameMode?'<label class="sh-name-field">Store name<input type="text" maxlength="35" autocomplete="off" required></label>':photo}
    ${field==='banner'?`<label class="sh-name-field sh-link-field" hidden>eBay banner image link<input type="url" placeholder="https://i.ebayimg.com/images/…" autocomplete="off" maxlength="180" spellcheck="false"></label>`:''}
    <div class="sh-brand-links">
     <a href="https://www.ebay.com/sh/str/edit" class="sh-external" target="_blank" rel="noopener noreferrer">Edit on eBay ${icon('launch')}</a>
     ${field==='banner'?'<button type="button" data-link-mode>Use eBay image link</button>':''}
     ${custom[field]?`<button type="button" data-default>${resetText}</button>`:''}
    </div>
    <p class="sh-brand-note" role="status" hidden></p>
   </div>
   <div class="sh-brand-footer">
    <button type="button" class="sh-button" data-close>Cancel</button>
    <span class="sh-save-scope">Saves to Sourcefy</span>
    <button type="submit" class="sh-button sh-primary" disabled>Save</button>
   </div>
 </form>`;
 const q=s=>dialog.querySelector(s),form=q('form'),note=q('.sh-brand-note'),apply=q('[type=submit]'),restore=q('[data-default]');
 const input=q('input[type=text]'),picker=q('[type=file]'),choose=q('[data-pick]'),canvas=q('canvas'),original=q('.sh-original');
 const tools=q('.sh-crop-tools'),compare=q('[data-compare]'),slider=q('[type=range]'),reset=q('[data-crop-reset]');
 const linkField=q('.sh-link-field'),link=q('[type=url]'),switchMode=q('[data-link-mode]');
 let linking=false,verified='',checking;
 let bitmap=null,loading=false,saving=false,disposed=false,comparing=false,revert=false,stale=false;
 let x=.5,y=.5,zoom=1,drag=null,roomX=0,roomY=0;
 const cleanup=()=>{
   if(disposed)return;
   disposed=true;bitmap?.close();bitmap=null;checking=null;
   if(canvas){canvas.width=0;canvas.height=0}
   dialog.remove();
 };
 const close=()=>{
   if(dialog.open)dialog.close();
   cleanup();
   if(identity.isConnected)identity.querySelector('[data-brand="'+field+'"]')?.focus({preventScroll:true});
 };
 function message(text='',error=false){
   note.textContent=text;note.hidden=!text;note.classList.toggle('is-error',error);
 }
 function paint(){
   if(disposed)return;
   const locked=loading||saving||stale;
   if(!saving)apply.textContent='Save';
   if(restore){restore.disabled=locked||revert;restore.hidden=linking}
   if(switchMode){
     linkField.hidden=!linking;link.disabled=locked;switchMode.disabled=locked;
     switchMode.textContent=linking?'Use file upload':'Use eBay image link';
     choose.hidden=linking;
   }
   if(linking){
     canvas.hidden=tools.hidden=true;
     original.hidden=false;
     apply.disabled=locked||!verified||verified===baseImage;
     return;
   }
   if(nameMode){
     input.disabled=saving||stale;
     apply.disabled=locked||(!revert&&(!input.value.trim()||input.value.trim()===(custom.name||name)));
     return;
   }
   choose.disabled=locked;
   canvas.hidden=!bitmap||comparing;
   original.hidden=!canvas.hidden;
   tools.hidden=!bitmap;
   apply.disabled=locked||comparing||(!bitmap&&!revert);
   if(!bitmap)return;
   slider.disabled=locked||comparing;
   slider.value=String(Math.round(zoom*100));
   q('output').value=slider.value+'%';
   reset.disabled=locked||comparing||(zoom===1&&x===.5&&y===.5);
   compare.disabled=locked;
   compare.setAttribute('aria-pressed',String(comparing));
   compare.innerHTML=icon('compare')+(comparing?'Show changes':'Compare');
   q('[data-crop-hint]').textContent=comparing?'Original '+field:roomX>.01||roomY>.01?'Drag to reposition':'Zoom in to move';
 }
 function draw(){
   if(!bitmap||disposed)return;
   const r=cropRect(bitmap.width,bitmap.height,width,height,x,y,zoom);
   roomX=(bitmap.width-r.width)/r.width;roomY=(bitmap.height-r.height)/r.height;
   const ctx=canvas.getContext('2d');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.clearRect(0,0,width,height);
   ctx.drawImage(bitmap,r.left,r.top,r.width,r.height,0,0,width,height);
   canvas.classList.toggle('can-move',roomX>.01||roomY>.01);
 }
 function showOriginal(src){
   const fallback=round?Array.from(name)[0]?.toUpperCase():'';
   original.textContent=fallback||'';
   if(!src)return;
   const img=new Image();
   img.referrerPolicy='no-referrer';img.alt='Current '+field;img.draggable=false;
   img.onerror=()=>{img.remove()};
   img.src=src;original.append(img);
 }
 if(switchMode){
   switchMode.onclick=()=>{
     linking=!linking;checking=null;verified='';message();
     showOriginal(linking||comparing||revert?baseImage:custom[field]||baseImage);
     paint();
     if(linking){link.value=baseImage||'';link.focus();link.select()}
   };
   link.oninput=()=>{
     checking=null;verified='';paint();
     const src=ebayBannerLink(link.value);
     showOriginal(baseImage);
     if(!src||src===baseImage){
       message(!src&&link.value.trim()?'Paste a direct i.ebayimg.com image link.':'',true);
       return;
     }
     message('Checking image…');
     const img=new Image();
     checking=img;img.referrerPolicy='no-referrer';img.alt='New banner';
     img.onload=()=>{
       if(disposed||checking!==img)return;
       if(img.naturalWidth<img.naturalHeight*2){message('Choose a wide store banner.',true);return}
       verified=src;original.replaceChildren(img);message();paint();
     };
     img.onerror=()=>{if(checking===img)message('This image could not be loaded. Check the link.',true)};
     img.src=src;
   };
 }
 async function loadImage(f){
   if(!f||disposed||saving||loading||stale||linking)return;
   loading=true;message('Preparing image…');paint();
   try{
     const decoded=await decodeImage(f,field);
     if(disposed){decoded.close();return}
     bitmap?.close();bitmap=decoded;
     showOriginal(baseImage);
     revert=comparing=false;
     x=y=.5;zoom=1;draw();message();
     q('.sh-pick-label').textContent='Replace';
   }catch(e){if(!disposed)message(e.message,true)}
   finally{loading=false;paint()}
 }
 if(restore)restore.onclick=()=>{
   revert=true;message('Save to '+(nameMode||baseImage?'restore the eBay '+field:'remove the '+field)+'.');
   if(input)input.value=name;
   else{bitmap?.close();bitmap=null;comparing=false;showOriginal(baseImage);q('.sh-pick-label').textContent='Choose file'}
   paint();
 };
 if(nameMode){
   input.value=custom.name||name;
   input.oninput=()=>{revert=false;message();paint()};
 }else{
   showOriginal(custom[field]||baseImage);
   choose.onclick=()=>picker.click();
   picker.onchange=()=>{loadImage(picker.files?.[0]);picker.value=''};
   dialog.ondragover=e=>{e.preventDefault();choose.classList.add('dragging')};
   dialog.ondragleave=e=>{if(!dialog.contains(e.relatedTarget))choose.classList.remove('dragging')};
   dialog.ondrop=e=>{e.preventDefault();choose.classList.remove('dragging');loadImage(e.dataTransfer?.files?.[0])};
   compare.onclick=()=>{comparing=!comparing;if(comparing)showOriginal(baseImage);paint()};
   reset.onclick=()=>{x=y=.5;zoom=1;draw();paint()};
   slider.oninput=()=>{zoom=Number(slider.value)/100;draw();paint()};
   canvas.onpointerdown=e=>{
     if(e.button!==0||saving||loading||stale||!bitmap)return;
     e.preventDefault();canvas.setPointerCapture(e.pointerId);
     drag={id:e.pointerId,x,y,left:e.clientX,top:e.clientY};
   };
   canvas.onpointermove=e=>{
     if(!drag||drag.id!==e.pointerId||saving||loading||stale)return;
     if(roomX>.01)x=clamp(drag.x-(e.clientX-drag.left)/(canvas.clientWidth*roomX));
     if(roomY>.01)y=clamp(drag.y-(e.clientY-drag.top)/(canvas.clientHeight*roomY));
     draw();reset.disabled=false;
   };
   canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;paint()};
   canvas.onkeydown=e=>{
     const dir={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[1,0],ArrowRight:[-1,0]}[e.key];
     if(!dir||saving||loading||stale)return;
     e.preventDefault();
     if(roomX>.01)x=clamp(x+dir[0]*.05);
     if(roomY>.01)y=clamp(y+dir[1]*.05);
     draw();paint();
   };
 }
 const exits=dialog.querySelectorAll('[data-close]');
 for(const btn of exits)btn.onclick=()=>{if(!saving)close()};
 dialog.oncancel=e=>{e.preventDefault();if(!saving)close()};
 dialog.onclose=cleanup;
 form.onsubmit=async e=>{
   e.preventDefault();
   if(apply.disabled||saving||disposed)return;
   saving=true;
   for(const b of exits)b.disabled=true;
   apply.textContent='Saving…';message();paint();
   try{
     const value=linking?verified:revert?null:nameMode?input.value.trim():canvas.toDataURL('image/webp',.91);
     await submit(value,linking?'ebay_banner':field);
     if(!disposed)close();
   }catch(e){
     if(disposed)return;
     stale=e.message==='stale_profile'||e.message==='store_unavailable';
     message(stale?'Store details changed. Close and reopen to use the latest version.':
       e.message==='invalid_profile'?'Check the store '+field+' and try again.':'Could not save. Check your connection and try again.',true);
     saving=false;for(const b of exits)b.disabled=false;
     paint();
   }
 };
 identity.after(dialog);dialog.showModal();paint();
 if(input){input.focus();input.select()}
 if(file)loadImage(file);
 return {get open(){return dialog.open},close,closeIfUnchanged(){
   if(!disposed&&!saving&&!loading&&!bitmap&&!linking&&!revert&&(!input||input.value===(custom.name||name)))close();
 }};
}
