// Tooltips live outside scrolling toolbars so their labels cannot be clipped.
export function installImageTooltips(root,{selector='[data-tooltip]',attribute='data-tooltip',editor=false}={}){
 const doc=root.ownerDocument||root,win=doc.defaultView;
 const tip=doc.createElement('div');tip.className='image-action-tooltip'+(editor?' editor-action-tooltip':'');tip.setAttribute('role','tooltip');tip.id='image-tooltip-'+Math.random().toString(36).slice(2);tip.hidden=true;
 root.append(tip);let active;
 const hide=()=>{if(active?.getAttribute('aria-describedby')===tip.id)active.removeAttribute('aria-describedby');active=null;tip.hidden=true;};
 const show=target=>{const control=target.closest?.(selector);if(!control||!root.contains(control))return;hide();active=control;tip.textContent=control.getAttribute(attribute);if(!tip.textContent)return;tip.hidden=false;control.setAttribute('aria-describedby',tip.id);
  const r=control.getBoundingClientRect(),t=tip.getBoundingClientRect();const left=Math.max(4,Math.min(win.innerWidth-t.width-4,editor?r.left:r.left+(r.width-t.width)/2));tip.style.left=left+'px';tip.style.top=Math.max(4,r.top-t.height-7)+'px';tip.style.setProperty('--arrow-left',Math.max(7,Math.min(t.width-7,r.left+r.width/2-left))+'px');
 };
 const over=e=>show(e.target),out=e=>{if(active&&!active.contains(e.relatedTarget))hide();};
 root.addEventListener('pointerover',over);root.addEventListener('pointerout',out);root.addEventListener('focusin',over);root.addEventListener('focusout',hide);root.addEventListener('pointerdown',hide);
 win.addEventListener('resize',hide);root.addEventListener('scroll',hide,true);
 return ()=>{hide();tip.remove();root.removeEventListener('pointerover',over);root.removeEventListener('pointerout',out);root.removeEventListener('focusin',over);root.removeEventListener('focusout',hide);root.removeEventListener('pointerdown',hide);win.removeEventListener('resize',hide);root.removeEventListener('scroll',hide,true);};
}
