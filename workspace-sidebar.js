(function(){'use strict';
const paths={dashboard:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',orders:'M4 9h16v12H4zM4 9l3-5h10l3 5M9 13h6',listings:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',research:'M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',messages:'M4 4h16v13H9l-5 4zM8 8h8M8 12h5','seller-hub':'M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 13v7h14v-7M10 20v-5h4v5',sandbox:'M9 3h6M10 3v6l-6 10v2h16v-2L14 9V3M7 15h10',settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',create:'M12 5v14M5 12h14',search:'M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',panel:'M3 4h18v16H3zM9 4v16'};
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name==='commerce-dashboard'?'dashboard':name]+'"/></svg>';
window.WorkspaceSidebar={mount({root,nav,profile,userId,investor,onCreate}){
 const events=new AbortController(),key='fulfilment.sidebar.'+userId;
 const side=document.createElement('aside');side.className='workspace-sidebar';side.setAttribute('aria-label','Workspace sidebar');
 side.innerHTML='<div class="ws-brand"><span class="ws-brand-name">Sourcefy</span><button type="button" class="ws-collapse" aria-controls="workspace-page-links" aria-label="Collapse sidebar" aria-expanded="true">'+icon('panel')+'</button></div>'+(investor?'':'<button type="button" class="ws-create" aria-label="Create listing">'+icon('create')+'<span>Create listing</span></button><button type="button" class="ws-search" aria-label="Search workspace">'+icon('search')+'<span>Search workspace</span></button>')+'<div class="ws-page-group"><div class="ws-group-label">Workspace</div></div><div class="ws-account"></div>';
 root.classList.add('workspace-shell');root.prepend(side);nav.id='workspace-page-links';side.querySelector('.ws-page-group').append(nav);side.querySelector('.ws-account').append(profile);
 for(const a of nav.querySelectorAll('a')){const label=a.textContent;a.setAttribute('aria-label',label);a.innerHTML=icon(a.dataset.page)+'<span class="ws-link-label"></span>';a.querySelector('span').textContent=label;}
 const crumb=document.createElement('h1');crumb.className='ws-current-page';root.querySelector('.om-head').prepend(crumb);
 const paint=()=>{crumb.textContent=location.hash==='#workspace/dashboard/buyer-offers'?'Buyer Offers':nav.querySelector('[aria-current="page"]')?.getAttribute('aria-label')||'Overview';};const observer=new MutationObserver(paint);observer.observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});window.addEventListener('hashchange',paint,{signal:events.signal});paint();
 // The phone and tablet navigation is a horizontal strip. Keep the selected page in view.
 const revealPage=()=>{
  if(investor||nav.scrollWidth<=nav.clientWidth||matchMedia('(min-width:1025px)').matches)return;
  const active=nav.querySelector('[aria-current="page"]');
  if(!active)return;
  const menu=nav.getBoundingClientRect(),item=active.getBoundingClientRect();
  if(item.left<menu.left||item.right>menu.right)
   nav.scrollLeft+=item.left+item.width/2-menu.left-menu.width/2;
 };
 const scrollObserver=new ResizeObserver(revealPage);
 scrollObserver.observe(nav);
 const pageObserver=new MutationObserver(revealPage);
 pageObserver.observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
 const toggle=side.querySelector('.ws-collapse');
 const motion=matchMedia('(prefers-reduced-motion:reduce)');let animations=[];
 function stopMotion(){for(const animation of animations)animation.cancel();animations=[];}
 function collapse(value,animate=false){
  const changed=root.classList.contains('ws-collapsed')!==value;
  const moving=animate&&changed&&matchMedia('(min-width:1025px)').matches&&!motion.matches&&typeof side.animate==='function';
  // Read all starting positions before writing. Width changes only once; never
  // interpolate page width/padding, which repeatedly resizes charts and tables.
  const panels=moving?Array.from(root.children).filter(el=>el.matches('.om-head,.om-main,section,.om-settings-surface')&&el.getClientRects().length):[];
  const starts=panels.map(el=>el.getBoundingClientRect().left);
  const previousScale=moving?new DOMMatrixReadOnly(getComputedStyle(side,'::before').transform).a:1;
  stopMotion();root.classList.toggle('ws-collapsed',value);side.classList.toggle('ws-compact',value);
  toggle.setAttribute('aria-expanded',String(!value));toggle.setAttribute('aria-label',value?'Expand sidebar':'Collapse sidebar');hideTip();
  if(moving){
   const timing={duration:180,easing:'cubic-bezier(.2,.8,.2,1)'};
   const ends=panels.map(el=>el.getBoundingClientRect().left);
   animations=panels.map((el,i)=>el.animate([{transform:'translateX('+(starts[i]-ends[i])+'px)'},{transform:'translateX(0)'}],timing));
   // A separate background layer expands without scaling text or icons.
   animations.push(side.animate([{transform:'scaleX('+previousScale+')'},{transform:'scaleX('+((value?54:288)/288)+')'}],{...timing,pseudoElement:'::before'}));
   if(!value)for(const label of side.querySelectorAll('.ws-brand-name,.ws-link-label,.ws-create span,.ws-search,.ws-group-label,.profile-identity'))animations.push(label.animate([{opacity:0},{opacity:1}],timing));
   const active=animations;Promise.all(active.map(a=>a.finished.catch(()=>{}))).then(()=>{if(animations===active)animations=[];});
  }
  try{localStorage.setItem(key,value?'closed':'open');}catch{}
 }
 let saved=false;try{saved=localStorage.getItem(key)==='closed';}catch{}toggle.onclick=()=>collapse(!root.classList.contains('ws-collapsed'),true);
 const tip=document.createElement('div');tip.className='ws-tooltip';tip.setAttribute('role','tooltip');tip.hidden=true;
 const tipLabel=document.createTextNode('');tip.append(tipLabel);root.append(tip);let tipTarget=null;
 function hideTip(){if(!tip.hidden)tip.hidden=true;tipTarget=null;}
 function showTip(e){
  const target=e.target.closest('a,button');
  if(!target||!root.classList.contains('ws-collapsed')||!matchMedia('(min-width:1025px)').matches)return;
  if(tipTarget===target&&!tip.hidden)return;
  const r=target.getBoundingClientRect(),right=side.getBoundingClientRect().right;
  // Keep one text node: replacing tooltip children invalidates document-wide
  // relational CSS selectors, even though only a tiny tooltip changed.
  tipLabel.data=target.getAttribute('aria-label')||target.textContent;
  tip.style.left=(right+8)+'px';tip.style.top=Math.max(8,Math.min(innerHeight-40,r.top+(r.height-32)/2))+'px';
  tipTarget=target;tip.hidden=false;
 }
 side.addEventListener('pointerover',showTip,{signal:events.signal});side.addEventListener('focusin',showTip,{signal:events.signal});side.addEventListener('pointerleave',hideTip,{signal:events.signal});side.addEventListener('focusout',hideTip,{signal:events.signal});nav.addEventListener('click',hideTip,{signal:events.signal});
 const search=document.createElement('dialog');search.className='ws-search-dialog';search.setAttribute('aria-label','Search workspace');search.innerHTML='<div class="ws-search-title"><strong>Search workspace</strong><button type="button" aria-label="Close search">×</button></div><input type="search" aria-label="Find a page" placeholder="Find a page…"><div class="ws-search-results"></div>';root.append(search);
 const input=search.querySelector('input'),results=search.querySelector('.ws-search-results');function find(){results.replaceChildren();for(const a of nav.querySelectorAll('a')){const label=a.getAttribute('aria-label');if(!label.toLowerCase().includes(input.value.trim().toLowerCase()))continue;const b=document.createElement('button');b.type='button';b.innerHTML=icon(a.dataset.page)+'<span></span>';b.querySelector('span').textContent=label;b.onclick=()=>{search.close();a.click();};results.append(b);}if(!results.children.length){const p=document.createElement('p');p.textContent='No pages found';results.append(p);}}
 if(!investor){side.querySelector('.ws-create').onclick=onCreate;side.querySelector('.ws-search').onclick=()=>{input.value='';find();search.showModal();input.focus();};}
 input.oninput=find;search.querySelector('button').onclick=()=>search.close();search.addEventListener('click',e=>{if(e.target===search){const r=search.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)search.close();}});collapse(saved);
 const desktop=matchMedia('(min-width:1025px)'),head=root.querySelector('.om-head');
 function arrange(){stopMotion();if(desktop.matches){side.querySelector('.ws-page-group').append(nav);side.querySelector('.ws-account').append(profile);}else{head.querySelector('.om-store-mark')?.after(nav);if(!head.contains(nav))head.prepend(nav);head.append(profile);if(search.open)search.close();}hideTip();}
 desktop.addEventListener('change',arrange,{signal:events.signal});arrange();
 motion.addEventListener('change',stopMotion,{signal:events.signal});
 return {dispose(){stopMotion();events.abort();observer.disconnect();scrollObserver.disconnect();pageObserver.disconnect();search.remove();tip.remove();}};
}};
})();
