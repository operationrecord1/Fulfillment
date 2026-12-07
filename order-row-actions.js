(function(){'use strict';
window.OrderRowActions={mount({container,client,storeId,readOnly=false,getRow,onSave,onEdit,onProduct,onTracking}){
const tabletOrderMenu=window.matchMedia('(901px <= width <= 2560px)');
const menuIcon=path=>'<svg class="order-menu-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+path+'"/></svg>';
const orderIcon=menuIcon('M8 5H6v15h12v-5M9 4h6v3H9zM9 11h4M9 15h2m4 1 5-5-2-2-5 5-.5 2.5z');
const productIcon=menuIcon('m3 7 9-4 9 4-9 4-9-4v10l9 4 3-1m-3 1V11m6.5 8.5 3-3-2-2-3 3-.5 2.5z');
const trackingIcon=menuIcon('M3 6h11v11H9m-4 0H3V6m11 4h4l3 4v3h-2m-4 0h-1m-5 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z');
let popup=null,anchor=null,busy=false,positionFrame=0,settleFrame=0;
const schedulePosition=()=>{if(!popup||positionFrame)return;positionFrame=requestAnimationFrame(()=>{positionFrame=0;position();});};
const close=()=>{if(busy)return;popup?.remove();popup=null;if(anchor?.isConnected){anchor.setAttribute('aria-expanded','false');}anchor=null;};
const followResize=()=>{if(!popup)return;position();cancelAnimationFrame(settleFrame);settleFrame=requestAnimationFrame(()=>{settleFrame=0;schedulePosition();});};
function position(){if(!popup||!anchor)return;if(!anchor.isConnected||!anchor.getClientRects().length){close();return;}const r=anchor.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;popup.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';if(popup.classList.contains('order-customer-popup')){const left=Math.max(8,Math.min(innerWidth-w-8,r.left+(r.width-w)/2));popup.style.left=left+'px';popup.style.top=Math.max(8,r.top-h-8)+'px';popup.style.setProperty('--arrow-x',Math.max(8,Math.min(w-8,r.left+r.width/2-left))+'px');return;}const menu=popup.getAttribute('role')==='menu',last=anchor.closest('tr')===anchor.closest('tbody')?.lastElementChild;if(menu){const product=popup.querySelector('button:disabled');if(tabletOrderMenu.matches){product.removeAttribute('title');const menuWidth=popup.getBoundingClientRect().width;const dots=innerWidth>=1025?anchor.querySelector('.order-more-icon')?.getBoundingClientRect():null;const center=dots?.width?dots.right+2.25:r.left+r.width/2;popup.style.left=Math.max(8,center-menuWidth)+'px';const gap=1.5,above=r.top-h-gap,below=r.bottom+gap;popup.style.top=((last||below+h>innerHeight-8)&&above>=8?above:Math.max(8,Math.min(innerHeight-h-8,below)))+'px';return;}product.title='Not available yet';}popup.style.top=(menu?(last?Math.max(8,r.top-h-8):r.bottom+8):Math.max(8,r.top-h-8>=8?r.top-h-8:Math.min(innerHeight-h-8,r.bottom+8)))+'px';}
function open(button,note){close();anchor=button;const row=getRow(button.dataset.noteOrder||button.dataset.moreOrder);if(!row||(readOnly&&!note))return;popup=document.createElement('div');popup.className='order-row-popup';popup.setAttribute('role',note?'dialog':'menu');popup.setAttribute('aria-label',note?'Internal Note':'Order Actions');button.setAttribute('aria-expanded','true');
if(note&&readOnly){
 popup.innerHTML='<label>Note<textarea aria-label="Internal Note" rows="3" readonly></textarea></label>';
 popup.querySelector('textarea').value=window.EbayPresentation.order(row).note.join('\n');
}else if(note){popup.innerHTML='<form><label>Note<textarea aria-label="Internal Note" placeholder="Enter note" maxlength="255" rows="3"></textarea></label><p role="alert"></p><button type="submit" aria-label="Save Note">✓</button></form>';const form=popup.querySelector('form'),input=form.querySelector('textarea');input.value=window.EbayPresentation.order(row).note.join('\n');form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const save=form.querySelector('button');save.disabled=true;try{const {data,error}=await client.rpc('ebay_order_edit_save',{target:storeId,order_id:row.id,changes:{note:input.value.trim()},expected_revision:row.edit?.revision||0});if(error)throw error;row.edit=data;busy=false;close();await onSave(row);}catch(err){form.querySelector('[role=alert]').textContent=err.message||'Could Not Save Note';}finally{busy=false;save.disabled=false;}};
}else{popup.innerHTML='<button type="button" role="menuitem">'+orderIcon+'Edit Order</button><button type="button" role="menuitem" disabled title="Not available yet">'+productIcon+'Edit Product</button><button type="button" role="menuitem">'+trackingIcon+'Add Tracking</button>';popup.firstElementChild.onclick=()=>{close();onEdit(row);};popup.lastElementChild.onclick=()=>{const trackingAnchor=tabletOrderMenu.matches?button.getBoundingClientRect():null;close();onTracking(row,trackingAnchor);};}
(note?container:document.body).append(popup);position();(popup.querySelector('textarea')||popup.querySelector('button')).focus({preventScroll:true});}
const customerOver=e=>{
 const customer=e.target.closest('.order-customer-lines > .order-customer-username');
 if(customer){
  if(busy||anchor===customer||(popup&&!popup.classList.contains('order-customer-popup')))return;
  close();
  if(customer.scrollWidth<=customer.clientWidth)return;
  anchor=customer;
  popup=document.createElement('div');
  popup.className='order-row-popup order-customer-popup';
  popup.setAttribute('role','tooltip');
  popup.textContent=customer.textContent;
  container.append(popup);
  position();
  return;
 }
};
const customerOut=e=>{if(popup?.classList.contains('order-customer-popup')&&anchor?.contains(e.target)&&!anchor.contains(e.relatedTarget))close();};
const click=e=>{
 const username=e.target.closest('.order-customer-username');
 if(username&&e.detail>=2){
  const text=username.firstChild, selection=window.getSelection();
  if(text?.nodeType===Node.TEXT_NODE&&selection){
   const value=text.textContent;
   const inner=e.detail===2&&value.startsWith('(')&&value.endsWith(')');
   const range=document.createRange();
   range.setStart(text,inner?1:0);
   range.setEnd(text,value.length-(inner?1:0));
   selection.removeAllRanges();
   selection.addRange(range);
  }
 }
 const b=e.target.closest('[data-note-order],[data-more-order]');if(b&&!busy){if(anchor===b){close();return;}open(b,b.hasAttribute('data-note-order'));}};
const tipPlacement=e=>{const b=e.target.closest('[data-note-tooltip]');if(b)b.dataset.tipPlacement=b.getBoundingClientRect().top<48?'bottom':'top';};
const outside=e=>{if(popup&&!popup.contains(e.target)&&!anchor?.contains(e.target))close();};
const key=e=>{if(!popup)return;if(e.key==='Escape'){e.preventDefault();const target=anchor;close();target?.focus();}if(popup.getAttribute('role')==='menu'&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const items=Array.from(popup.querySelectorAll('button:not(:disabled)')),i=items.indexOf(document.activeElement);items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus();}};
container.addEventListener('pointerover',tipPlacement);container.addEventListener('pointerover',customerOver);container.addEventListener('pointerout',customerOut);container.addEventListener('focusin',tipPlacement);container.addEventListener('click',click);document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);window.addEventListener('resize',followResize);window.visualViewport?.addEventListener('resize',followResize);window.addEventListener('scroll',schedulePosition,{capture:true,passive:true});
return {isOpen:()=>!!popup,dispose(){busy=false;close();container.removeEventListener('pointerover',tipPlacement);container.removeEventListener('pointerover',customerOver);container.removeEventListener('pointerout',customerOut);container.removeEventListener('focusin',tipPlacement);container.removeEventListener('click',click);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);window.removeEventListener('resize',followResize);window.visualViewport?.removeEventListener('resize',followResize);cancelAnimationFrame(settleFrame);window.removeEventListener('scroll',schedulePosition,true);cancelAnimationFrame(positionFrame);}};
}};
})();
