import {installImageTooltips} from './listing-image-tooltips.mjs?v=images29';
const base=new URL('./assets/vendor/tui-image-editor/',import.meta.url);
const editorWindow=window.top.location.origin===window.location.origin?window.top:window;
const editorDocument=editorWindow.document;
let assets;
function asset(file,style=false){return new Promise((resolve,reject)=>{const el=editorDocument.createElement(style?'link':'script');if(style){el.rel='stylesheet';el.href=new URL(file,base);}else el.src=new URL(file,base);el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('Image editor could not load. Please try again.'));};editorDocument.head.append(el);});}
async function loadAssets(){if(!assets)assets=(async()=>{await Promise.all([asset('../../../listing-photo-editor.css?v=images29',true),asset('tui-color-picker.min.css',true),asset('tui-image-editor.min.css',true),asset('tui-color-picker.min.js')]);await asset('tui-image-editor.min.js');})().catch(e=>{assets=null;throw e;});return assets;}
export async function openImageEditor({url,title,onSave}){
 await loadAssets();
 const previous=editorDocument.activeElement,dialog=editorDocument.createElement('dialog');dialog.id='full-photo-editor';dialog.setAttribute('aria-label','Edit listing image');
 dialog.innerHTML='<button type="button" class="full-editor-close" aria-label="Close image editor">×</button><div class="full-editor-shell"><header class="full-editor-header"><h2></h2><button type="button" class="secondary" data-cancel>Cancel</button><button type="button" data-save disabled>Save</button></header><div class="full-editor-host"></div><p class="full-editor-status" role="status">Loading image…</p></div>';
 dialog.querySelector('h2').textContent=title||'Edit photo';editorDocument.body.append(dialog);dialog.showModal();
 const host=dialog.querySelector('.full-editor-host'),status=dialog.querySelector('[role=status]'),save=dialog.querySelector('[data-save]'),cancel=dialog.querySelector('[data-cancel]');let editor,busy=false,removeTooltips=()=>{};
 const editorHeight=()=>Math.max(300,Math.min(780,editorWindow.innerHeight-120));const fitDialog=()=>{dialog.style.maxHeight=(editorWindow.innerHeight-32)+'px';};fitDialog();
 const resize=()=>{fitDialog();if(editor){
  const compact=editorWindow.innerWidth<=760;
  // Pinned TOAST UI 3.15.3: CSS-only sizing must not add an Undo history entry.
  editor._graphics.setCssMaxDimension({width:Math.max(80,Math.min(700,host.clientWidth-24)),height:Math.max(100,Math.min(500,editorHeight()-(editorWindow.innerWidth<=320?398:compact?350:278)))});
  editor._graphics.adjustCanvasDimension();
  editor.ui.resizeEditor({uiSize:{width:'100%',height:editorHeight()+'px'}});
 }};
 const close=()=>{if(!busy)dialog.close();};cancel.onclick=close;dialog.querySelector('.full-editor-close').onclick=close;dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{editorWindow.removeEventListener('resize',resize);removeTooltips();editor?.destroy();dialog.remove();previous?.focus();},{once:true});
 try{
 const source=new Image();source.crossOrigin='anonymous';source.src=url;await source.decode();if(!dialog.open)return;if(source.naturalWidth*source.naturalHeight>40000000)throw Error('Resize this photo before editing: maximum 40 megapixels.');
 editor=new editorWindow.tui.ImageEditor(host,{includeUI:{menu:['crop','flip','rotate','draw','shape','icon','text','mask','filter'],menuBarPosition:'bottom',uiSize:{width:'100%',height:editorHeight()+'px'},theme:{'common.bi.image':'','common.backgroundColor':'#fff','common.border':'0','header.backgroundColor':'transparent','submenu.backgroundColor':'#1e1e1e','menu.normalIcon.color':'#ddd','menu.activeIcon.color':'#fff','menu.hoverIcon.color':'#fff','menu.disabledIcon.color':'#777'}},cssMaxWidth:Math.max(160,Math.min(700,host.clientWidth-24)),cssMaxHeight:Math.max(140,Math.min(500,editorHeight()-250)),usageStatistics:false});
 // Use the engine's own load control so Reset retains this image as its baseline.
 await editor.loadImageFromURL(url,title||'Listing image');editor.clearUndoStack();editor.clearRedoStack();editor.ui.initializeImgUrl=url;editor.ui.activeMenuEvent();resize();
 for(const control of host.querySelectorAll('.tui-image-editor-item.normal,.tui-image-editor-item.help')){const name=control.getAttribute('tooltip-content');if(name){control.setAttribute('aria-label',name);control.setAttribute('role','button');control.tabIndex=0;control.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();control.click();}});}}
 for(const name of ['tint','multiply','blend'])host.querySelector('input.tie-'+name)?.setAttribute('aria-label',name[0].toUpperCase()+name.slice(1));
 removeTooltips=installImageTooltips(dialog,{selector:'[tooltip-content]',attribute:'tooltip-content',editor:true});
 status.textContent='';save.disabled=false;editorWindow.addEventListener('resize',resize);
 save.onclick=async()=>{busy=true;save.disabled=cancel.disabled=true;status.textContent='Saving image…';try{editor.stopDrawingMode();editor.deactivateAll();const blob=await(await fetch(editor.toDataURL({format:'png'}))).blob();await onSave(blob);busy=false;dialog.close();}catch(e){status.textContent=e.message||'Could not save image.';}finally{busy=false;if(dialog.isConnected)save.disabled=cancel.disabled=false;}};
 }catch(e){status.textContent=e.message||'Could not load image. Upload the original photo and try again.';}
}
