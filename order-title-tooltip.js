(function(){'use strict';
window.OrderTitleTooltip={mount(container){
 const tip=document.createElement('div');tip.className='order-title-tooltip';tip.id='order-full-title-tooltip';tip.setAttribute('role','tooltip');tip.hidden=true;const titleText=document.createElement('span');titleText.className='order-title-tooltip-text';tip.append(titleText);document.body.append(tip);
 const bridge=document.createElement('div');bridge.className='order-title-hover-bridge';bridge.hidden=true;document.body.append(bridge);
 let active=null,timer=null,expanded=null;
 const compact=window.matchMedia("(240px <= width < 320px)");
 const noRowTips=window.matchMedia("(width < 1025px)");
 const viewport=window.visualViewport;
 const selectCompact=e=>{
  if(e.detail!==3||!window.matchMedia("(240px <= width <= 1024px)").matches)return;
  const target=e.target.closest(".commerce-title,.commerce-title-item-id");
  if(!target)return;
  if(compact.matches&&target.matches(".commerce-title")){expanded?.classList.remove("is-expanded");target.classList.add("is-expanded");expanded=target;}
  window.getSelection()?.selectAllChildren(target);
 };
 const cancel=()=>{clearTimeout(timer);timer=null;};
 function hide(){cancel();active?.removeAttribute('aria-describedby');active=null;tip.hidden=true;bridge.hidden=true;}
 function show(el){if(noRowTips.matches||(viewport?.scale??1)>1||!el.dataset.fullTitle)return;cancel();if(active!==el)active?.removeAttribute('aria-describedby');active=el;titleText.textContent=el.dataset.fullTitle;tip.hidden=false;el.setAttribute('aria-describedby',tip.id);const r=el.getBoundingClientRect();
 tip.style.width='';
 delete tip.dataset.unclipped;
 const center=r.left+r.width/2;
 let minLeft=8;
 {
  const image=el.closest('.ebay-product')?.querySelector('.commerce-image,.ebay-image-empty');
  if(image)minLeft=Math.max(8,Math.ceil(image.getBoundingClientRect().left));
  const maxWidth=Math.max(1,Math.floor(innerWidth-8-minLeft));
  let low=Math.min(tip.offsetWidth,maxWidth),high=maxWidth;
  tip.style.width=low+'px';
  const fits=()=>titleText.scrollHeight<=titleText.clientHeight;
  if(!fits()){
   while(low<high){
    const candidate=Math.floor((low+high)/2);
    tip.style.width=candidate+'px';
    if(fits())high=candidate;
    else low=candidate+1;
   }
   tip.style.width=low+'px';
   if(!fits())tip.dataset.unclipped='';
  }
 }
 const w=tip.offsetWidth,h=tip.offsetHeight;
 const left=Math.max(minLeft,Math.min(innerWidth-w-8,center-w/2));
 const above=r.top-h-12>=70;tip.style.left=left+'px';tip.style.top=(above?r.top-h-12:Math.min(innerHeight-h-8,r.bottom+12))+'px';tip.dataset.placement=above?'top':'bottom';const tr=tip.getBoundingClientRect();bridge.style.cssText='position:fixed;z-index:9999;left:'+Math.min(r.left,tr.left)+'px;width:'+(Math.max(r.right,tr.right)-Math.min(r.left,tr.left))+'px;top:'+(above?tr.bottom:r.bottom)+'px;height:'+Math.max(0,above?r.top-tr.bottom:tr.top-r.bottom)+'px';bridge.hidden=false;tip.style.setProperty('--arrow-left',Math.max(12,Math.min(w-12,r.left+r.width/2-left))+'px');}
 const later=()=>{cancel();timer=setTimeout(hide,400);};
 const suppressNativeTip=e=>{
  const row=e.target.closest(".ebay-table tbody tr");
  if(!row||(!noRowTips.matches&&!(e.target.closest("td")?.cellIndex>0)))return;
  for(let el=e.target;el&&el!==row;el=el.parentElement){
   if(!el.hasAttribute("title"))continue;
   el.dataset.compactHiddenTitle=el.getAttribute("title");
   el.removeAttribute("title");
  }
 };
 const restoreNativeTips=()=>{
  for(const el of container.querySelectorAll("[data-compact-hidden-title]")){
   el.setAttribute("title",el.dataset.compactHiddenTitle);
   delete el.dataset.compactHiddenTitle;
  }
 };
 container.addEventListener("pointerover",suppressNativeTip,true);
 noRowTips.addEventListener("change",restoreNativeTips);
 const over=e=>{const el=e.target.closest('[data-full-title]');if(e.pointerType!=='touch'&&el&&container.contains(el))show(el);};
 const out=e=>{const el=e.target.closest('[data-full-title]');if(!el||el.contains(e.relatedTarget)||tip.contains(e.relatedTarget)||bridge.contains(e.relatedTarget))return;if(safe(e))cancel();else later();};
 const focus=e=>{const el=e.target.closest('[data-full-title]');if(el?.matches(':focus-visible'))show(el);};
 const blur=e=>{if(!tip.contains(e.relatedTarget)&&!tip.matches(':hover'))later();};
 const key=e=>{if(e.key==='Escape')hide();};
 const inside=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
 const safe=e=>{if(!active)return false;return inside(active.getBoundingClientRect(),e.clientX,e.clientY)||inside(tip.getBoundingClientRect(),e.clientX,e.clientY)||inside(bridge.getBoundingClientRect(),e.clientX,e.clientY);};
 const move=e=>{if(!active)return;if(safe(e))cancel();else hide();};
 const outside=e=>{if(expanded&&!expanded.contains(e.target)){expanded.classList.remove("is-expanded");expanded=null;}if(!safe(e))hide();};
 document.addEventListener('pointermove',move);
 bridge.addEventListener('pointerenter',cancel);bridge.addEventListener('pointerleave',later);
 tip.addEventListener('pointerenter',cancel);tip.addEventListener('pointerleave',later);tip.addEventListener('pointerdown',cancel);
 container.addEventListener('click',selectCompact);container.addEventListener('pointerover',over);container.addEventListener('pointerout',out);container.addEventListener('focusin',focus);container.addEventListener('focusout',blur);document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside);container.addEventListener('scroll',hide,{passive:true});window.addEventListener('resize',hide);
 viewport?.addEventListener('resize',hide);
 return {hide,dispose(){hide();restoreNativeTips();noRowTips.removeEventListener("change",restoreNativeTips);container.removeEventListener("pointerover",suppressNativeTip,true);container.removeEventListener('click',selectCompact);tip.remove();bridge.remove();container.removeEventListener('pointerover',over);container.removeEventListener('pointerout',out);container.removeEventListener('focusin',focus);container.removeEventListener('focusout',blur);document.removeEventListener('pointermove',move);document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside);container.removeEventListener('scroll',hide);window.removeEventListener('resize',hide);viewport?.removeEventListener('resize',hide);}};
}};
})();
