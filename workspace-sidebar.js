(function(){
'use strict';
// Lucide paths and Geist licensing information are in fonts/sidebar-NOTICES.txt.
const paths={'seller-hub':'M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05'};
const glyphs={
  'layout-dashboard':'<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  'chart-spline':'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7"/>',
  'package':'<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
  'tags':'<path d="M13.172 2a2 2 0 0 1 1.414.586l6.71 6.71a2.4 2.4 0 0 1 0 3.408l-4.592 4.592a2.4 2.4 0 0 1-3.408 0l-6.71-6.71A2 2 0 0 1 6 9.172V3a1 1 0 0 1 1-1z"/><path d="M2 7v6.172a2 2 0 0 0 .586 1.414l6.71 6.71a2.4 2.4 0 0 0 3.191.193"/><circle cx="10.5" cy="6.5" r=".5" fill="currentColor"/>',
  'scan-search':'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>',
  'messages-square':'<path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/>',
  'flask-conical':'<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>',
  'settings':'<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
  'search':'<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  'camera':'<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  'panel-left':'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  'chevron-up':'<path d="m18 15-6-6-6 6"/>',
  'chevron-down':'<path d="m6 9 6 6 6-6"/>',
  'eye':'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  'chevron-right':'<path d="m9 18 6-6-6-6"/>',
  'chevrons-up-down':'<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  'x':'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'undo-2':'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
  'calendar-clock':'<path d="M16 2v3"/><path d="M17 15.5v1.7l1 .625"/><path d="M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935"/><path d="M3 9h9.873"/><path d="M8 2v3"/><circle cx="17" cy="17" r="5"/>',
  'banknote':'<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  'truck':'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  'package-check':'<path d="M12 22V12"/><path d="m16 17 2 2 4-4"/><path d="M21 11.127V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.32-.753"/><path d="M3.29 7 12 12l8.71-5"/><path d="m7.5 4.27 8.997 5.148"/>',
  'badge-alert':'<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  'package-search':'<path d="M12 22V12"/><path d="M20.27 18.27 22 20"/><path d="M21 10.498V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l.98-.559"/><path d="M3.29 7 12 12l8.71-5"/><path d="m7.5 4.27 8.997 5.148"/><circle cx="18.5" cy="16.5" r="2.5"/>',
  'circle-x':'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6m0-6 6 6"/>',
  'shield-alert':'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  'hand-coins':'<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/>',
  'menu':'<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  'arrow-right':'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-left':'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'image':'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'image-up':'<path d="M10.3 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10l-3.1-3.1a2 2 0 0 0-2.814.014L6 21"/><path d="m14 19.5 3-3 3 3"/><path d="M17 22v-5.5"/><circle cx="9" cy="9" r="2"/>',
  'log-out':'<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  'check':'<path d="M20 6 9 17l-5-5"/>',
  'seller-hub':'<path d="'+paths['seller-hub']+'"/>'
};
const brand='<svg class="ws-mark" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><path fill="#25272b" d="M5.2 7.9A6 6 0 0 1 10.6 4h20.2l-3.4 6.7a4.5 4.5 0 0 1-4 2.5H8.7L3 17.8z"/><path fill="#676b72" d="M3 17.8 8.7 13.2h14.7l9.6 5L27.3 23H12.6z"/><path fill="#282a2d" d="M30.8 28.1a6 6 0 0 1-5.4 3.9H5.2l3.4-6.7a4.5 4.5 0 0 1 4-2.5h14.7l5.7-4.6z"/></svg>';

const pageIcons={
 'commerce-dashboard':'layout-dashboard',dashboard:'chart-spline',orders:'package',listings:'tags',
 research:'scan-search',messages:'messages-square','seller-hub':'seller-hub',sandbox:'flask-conical',settings:'settings'
};
const tasks={
 0:['Orders to Ship','package-check'],1:['Listing Issues','badge-alert'],2:['Return Requests','undo-2'],
 3:['Cancellations','circle-x'],4:['Due Refunds','banknote'],5:['Item Not Received','package-search'],
 6:['Open Disputes','shield-alert'],8:['Buyer Offers','hand-coins'],11:['Due Returns','calendar-clock'],12:['Due Tracking','truck']
};
const testTab=page=>({'commerce-dashboard':'dashboard',dashboard:'overview',sandbox:'tests'}[page]||page);
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';
const countText=(count,partial=false)=>String(count)+(partial?'+':'');
const empty=()=>({entries:[],messageCount:0});
const sessions=new WeakMap();
function mount({root,nav,profile,userId,investor,client,store,onTask,onOrder}){
 const events=new AbortController(),opts={signal:events.signal},key='fulfilment.sidebar.'+userId;
 const head=root.querySelector('.om-head'),side=document.createElement('aside');
 const desktop=matchMedia('(min-width:1025px)'),motion=matchMedia('(prefers-reduced-motion:reduce)');
 const pages=Array.from(nav.querySelectorAll('a[data-page]'));
 const original=new Map(pages.map(a=>[a,{href:a.getAttribute('href'),title:a.textContent}]));
 const page=id=>pages.find(a=>a.dataset.page===id);
 const dash=page('commerce-dashboard'),messages=page('messages');
 let sandbox=null,unsubscribe,expanded=true,compact=false,saved=false,liveExpanded=true,activePage='',summary=empty();
 try{saved=localStorage.getItem(key)==='closed';liveExpanded=localStorage.getItem(key+'.updates')!=='closed';}catch{}
 expanded=liveExpanded;
 side.className='workspace-sidebar';side.id='workspace-sidebar';side.setAttribute('aria-label','Workspace sidebar');
 side.innerHTML=`<div class="ws-brand">
  <span class="ws-name">${brand}Sourcefy</span>
  <button class="ws-collapse" type="button" aria-label="Collapse sidebar" aria-expanded="true" aria-controls="workspace-page-links">
   ${brand}${icon('panel-left')}
  </button>
 </div>${investor?'':`<div class="ws-search-box">
  <button class="ws-search" type="button" aria-label="Search workspace" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">${icon('search')}<span>Search workspace</span></button>
  <button class="ws-camera" type="button" aria-label="Search by image" aria-haspopup="dialog">${icon('camera')}</button>
 </div>`}
 <div class="ws-account"></div>`;
 const $=s=>side.querySelector(s),toggle=$('.ws-collapse'),account=$('.ws-account');
 const crumb=document.createElement('h1');crumb.className='ws-current-page';
 const menu=document.createElement('button');menu.type='button';menu.className='ws-mobile';
 menu.setAttribute('aria-controls',side.id);menu.setAttribute('aria-label','Open workspace menu');menu.innerHTML=icon('menu');
 const shade=document.createElement('div');shade.className='ws-shade';shade.hidden=true;
 head.prepend(menu,crumb);root.classList.add('workspace-shell');root.prepend(shade,side);
 nav.id='workspace-page-links';side.insertBefore(nav,account);account.append(profile);
 const list=document.createElement('div');list.className='ws-list';nav.prepend(list);
 for(const a of pages){
  const name=a.dataset.page,label=name==='seller-hub'?'Store Manager':original.get(a).title;
  a.setAttribute('aria-label',label);a.innerHTML=icon(pageIcons[name])+'<span class="ws-link-label"></span>';
  a.querySelector('span').textContent=label;
  if(name==='settings')a.classList.remove('workspace-mobile-settings');else list.append(a);
 }
 const queue=document.createElement('div');queue.className='ws-queue';
 const branch=document.createElement('div');branch.className='ws-branch';
 const children=document.createElement('div');children.className='ws-tasks';children.id='workspace-updates';children.hidden=true;
 children.setAttribute('role','group');children.setAttribute('aria-label','Dashboard updates');
 children.innerHTML='<div class="ws-trunk"><div class="ws-top-tasks"></div><div id="workspace-updates-extra" hidden></div>'+
  '<button type="button" class="ws-more" aria-controls="workspace-updates-extra" aria-expanded="false" hidden></button></div>';
 const trunk=children.firstChild,[firstRows,extra,more]=trunk.children;
 const limit=4;
 let showAll=false,selectedRow=null,fold;
 const disclosure=document.createElement('button');disclosure.type='button';disclosure.className='ws-disclosure';
 disclosure.setAttribute('aria-controls',children.id);disclosure.hidden=true;
 disclosure.innerHTML='<span class="ws-count"></span><span class="ws-caret">'+icon('chevron-right')+'</span>';
 const unread=document.createElement('span');unread.className='ws-count';unread.hidden=true;
 if(dash){
  dash.before(queue);queue.append(branch,children);branch.append(dash,disclosure);messages.append(unread);
 }
 const fly=document.createElement('div');fly.className='ws-fly';fly.hidden=true;fly.id='ws-dashboard-menu';
 fly.setAttribute('role','group');fly.setAttribute('aria-label','Dashboard updates');root.append(fly);
 const exit=document.createElement('button');exit.type='button';exit.className='ws-exit';exit.hidden=true;
 exit.setAttribute('aria-label','Exit Sandbox');exit.innerHTML='<span class="profile-avatar">SB</span><span class="profile-identity"><strong>Sandbox Store</strong><small>Exit Sandbox</small></span>'+icon('log-out');account.append(exit);
 const tip=document.createElement('span');tip.className='ws-tooltip';tip.setAttribute('role','tooltip');tip.hidden=true;root.append(tip);
 let tipTarget,delay,lastShown=0;
 function hideTip(){
  clearTimeout(delay);if(!tip.hidden)lastShown=performance.now();tip.hidden=true;tipTarget=null;
 }
 function showTip(e){
  const target=e.target.closest('.ws-peek, a, button');
  const peek=target?.matches('.ws-peek');
  if(!target||e.pointerType==='touch'||(!peek&&(!fly.hidden||(!compact&&target!==toggle&&!target.matches('.ws-camera')))))return;
  if(tipTarget===target)return;
  hideTip();tipTarget=target;
  const draw=()=>{
   if(!target.isConnected||!target.getClientRects().length)return;
   const r=target.getBoundingClientRect();
   tip.textContent=target.dataset.tip||target.getAttribute('aria-label');
   if(peek){
    tip.hidden=false;
    const edge=(fly.contains(target)?fly:side).getBoundingClientRect().right+7;
    const width=tip.offsetWidth,height=tip.offsetHeight,room=edge+width<=innerWidth-6;
    tip.style.left=Math.max(6,Math.min(innerWidth-width-6,room?edge:r.left+(r.width-width)/2))+'px';
    tip.style.top=Math.max(6,Math.min(innerHeight-height-6,room?r.top+(r.height-height)/2:r.top-height-4))+'px';
    return;
   }
   tip.style.left=(compact?r.right+8:Math.max(6,r.left-94))+'px';
   tip.style.top=Math.max(6,Math.min(innerHeight-36,compact?r.top+(r.height-30)/2:r.bottom+5))+'px';
   tip.hidden=false;
  };
  if(e.type==='focusin'||(lastShown&&performance.now()-lastShown<350))draw();else delay=setTimeout(draw,145);
 }
 for(const host of [side,fly]){
  host.addEventListener('pointerover',showTip,opts);
  host.addEventListener('pointerout',e=>{if(tipTarget&&!tipTarget.contains(e.relatedTarget))hideTip()},opts);
  host.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))showTip(e)},opts);
  host.addEventListener('focusout',hideTip,opts);
  host.addEventListener('pointerdown',hideTip,opts);
  host.addEventListener('scroll',hideTip,opts);
 }
 function closeFly(focus=false){
  if(fly.hidden)return;
  hideTip();fly.hidden=true;paintDisclosure();if(focus)disclosure.focus({preventScroll:true});
 }
 function drawer(open,focus=false){
  const visible=!desktop.matches&&open;
  side.classList.toggle('ws-open',visible);shade.hidden=!visible;menu.setAttribute('aria-expanded',String(visible));
  if(visible)toggle.focus({preventScroll:true});else if(focus)menu.focus({preventScroll:true});
  hideTip();
 }
 menu.onclick=()=>drawer(true);shade.onclick=()=>drawer(false,true);
 function current(){
  const selected=pages.find(a=>a.hasAttribute('aria-current'));
  const id=selected?.dataset.page||'dashboard';
  // The combined grid route can stay open while sidebar counts split into
  // Return Requests and Due Returns, or disappear after the last resolution.
  const returnTask={'#workspace/dashboard/returns':2,'#workspace/dashboard/return-requests':2,'#workspace/dashboard/due-returns':11}[location.hash];
  const active=sandbox?summary.active:returnTask??summary.entries.find(t=>location.hash==='#workspace/dashboard/'+t.route)?.key;
  const child=id==='commerce-dashboard'&&active!=null&&active>=0;
  const returnsTitle=child&&active===11?'Due Returns':child&&active===2?
   (location.hash.endsWith('/return-requests')?'Return Requests':'Open returns & replacements'):'';
  const title=returnsTitle||(child&&active===8?'Buyer Offers':sandbox?.title||original.get(selected)?.title||'Overview');
  if(crumb.textContent!==title)crumb.textContent=title;
  const previous=selectedRow;selectedRow=null;
  for(const btn of root.querySelectorAll('[data-ws-task]')){
   if(child&&Number(btn.dataset.wsTask)===active){
    btn.setAttribute('aria-current','page');
    if(children.contains(btn))selectedRow=btn;
   }else btn.removeAttribute('aria-current');
  }
  if(selectedRow&&selectedRow!==previous&&extra.contains(selectedRow))showAll=true;
  paintMore();
  if(id!==activePage){activePage=id;closeFly();hideTip();
   if(selected&&selected!==page('settings')){
    const target=selected.getBoundingClientRect(),visible=list.getBoundingClientRect();
    if(target.bottom>visible.bottom)list.scrollTop+=target.bottom-visible.bottom;
    else if(target.top<visible.top)list.scrollTop+=target.top-visible.top;
   }}
 }
 const observer=new MutationObserver(entries=>{if(entries.some(e=>e.target.matches('a[data-page]')))current()});
 observer.observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
 window.addEventListener('hashchange',current,opts);
 function openPage(a){closeFly();drawer(false);if(sandbox)sandbox.select(testTab(a.dataset.page));else a.click()}
 function openTask(t){
  closeFly();drawer(false);hideTip();
  if(sandbox)sandbox.onTask(t.key);else onTask(t.route);
 }
 function taskRow(t){
  const [label,name]=tasks[t.key];
  const row=document.createElement('div');row.className='ws-entry';
  const button=document.createElement('button');button.type='button';button.className='ws-task';button.dataset.wsTask=t.key;
  button.innerHTML=icon(name)+'<span>'+label+'</span><span class="ws-count"></span>';
  row.append(button);
  // The eye uses the existing return or refund view for the current workspace.
  const view={2:'View return',11:'View return',4:'View refund'}[t.key];
  if(view){
   const peek=document.createElement('button');peek.type='button';peek.className='ws-peek';
   peek.dataset.tip=view;peek.setAttribute('aria-label',view+' in '+label);
   peek.innerHTML=icon('eye');row.append(peek);
  }
  return row;
 }
 function syncRows(host,entries){
  // Keep the same controls through count changes, even across the four-row boundary.
  const old=new Map(Array.from(host.querySelectorAll('[data-ws-task]'),b=>[Number(b.dataset.wsTask),b.parentElement]));
  for(const [index,t] of entries.entries()){
   const row=old.get(t.key)||taskRow(t);old.delete(t.key);
   const button=row.firstElementChild,count=countText(t.count,t.partial);
   if(button.lastElementChild.textContent!==count){
    button.lastElementChild.textContent=count;
    row.classList.toggle('ws-wide-count',count.length===3);
    row.classList.toggle('ws-long-count',count.length>3);
   }
   for(const control of row.children)control.onclick=()=>openTask(t);
   const target=host!==children?host:index<limit?firstRows:extra;
   const at=target===extra?index-limit:index;
   if(target.children[at]!==row)target.insertBefore(row,target.children[at]||null);
  }
  for(const row of old.values())row.remove();
 }
 function paintSelected(){
  const visible=queue.classList.contains('ws-updates-open')&&selectedRow&&selectedRow.isConnected&&!selectedRow.closest('[hidden]');
  branch.classList.toggle('ws-child-selected',!!visible);
 }
 function paintMore(){
  const n=extra.childElementCount;
  if(!n)showAll=false;
  extra.hidden=!showAll;more.hidden=!n;
  more.setAttribute('aria-expanded',String(showAll));
  const label=showAll?'Show fewer':'Show '+n+' more';
  if(n&&more.textContent!==label)more.innerHTML=icon(showAll?'chevron-up':'chevron-down')+'<span>'+label+'</span>';
  paintSelected();
 }
 more.onclick=()=>{
  showAll=!showAll;paintMore();
  const box=list.getBoundingClientRect(),gap=more.getBoundingClientRect().bottom-box.bottom;
  if(showAll&&gap>0)list.scrollTop+=Math.min(gap+6,Math.max(0,queue.getBoundingClientRect().top-box.top));
 };
 // Only the group changes height. Keep the page fixed and let a second click
 // reverse from the current height, including partway through a transition.
 function setFold(open,animate){
  const wasOpen=queue.classList.contains('ws-updates-open');
  if(wasOpen===open)return;
  const moving=animate&&!motion.matches&&typeof children.animate==='function';
  const start=moving?children.getBoundingClientRect().height:0;
  fold?.cancel();fold=null;
  if(!open&&children.contains(document.activeElement))disclosure.focus({preventScroll:true});
  if(!open&&animate)list.scrollTop=0;
  queue.classList.toggle('ws-updates-open',open);
  children.toggleAttribute('inert',!open);
  children.hidden=!open&&!moving;
  if(!moving)return;
  const end=open?trunk.offsetHeight:0;
  if(start===end){children.hidden=!open;return}
  const anim=children.animate([{height:start+'px'},{height:end+'px'}],{
   duration:open?180:150,easing:'cubic-bezier(.23,1,.32,1)'
  });
  fold=anim;
  anim.onfinish=()=>{if(fold===anim){children.hidden=!open;fold=null}};
 }
 // The link and the updates toggle are siblings. Toggling changes visibility
 // only, without rebuilding task rows or reloading the current workspace.
 function paintDisclosure(animate=false){
  const open=compact?!fly.hidden:expanded&&!disclosure.hidden;
  setFold(!compact&&open,animate);
  disclosure.setAttribute('aria-controls',compact?fly.id:children.id);
  disclosure.setAttribute('aria-expanded',String(open));
  disclosure.setAttribute('aria-label',(open?'Hide':'Show')+' Dashboard updates, '+disclosure.firstChild.textContent+' pending');
  paintSelected();
 }
 function update(info){
  if(!dash||events.signal.aborted)return;
  summary=info;
  const {entries,messageCount,partialMessages}=info;
  const total=entries.reduce((n,t)=>n+t.count,0),text=countText(total,entries.some(t=>t.partial));
  disclosure.hidden=!total;disclosure.firstChild.textContent=text;
  branch.classList.toggle('ws-has-tasks',!!total);
  if(!compact||!total)closeFly();
  syncRows(children,entries);
  if(!fly.hidden){
   fly.querySelector('.ws-count').textContent=text;
   syncRows(fly.lastElementChild,entries);
  }
  unread.hidden=!messageCount;unread.textContent=countText(messageCount,partialMessages);
  messages.classList.toggle('ws-has-tasks',!!messageCount);
  paintDisclosure();current();
 }
 disclosure.onclick=e=>{
  hideTip();
  if(compact){showFly();return}
  expanded=!expanded;
  paintDisclosure(e.detail>0);
  if(!sandbox){
   liveExpanded=expanded;
   try{localStorage.setItem(key+'.updates',expanded?'open':'closed')}catch{}
  }
 };
 function showFly(){
  if(!fly.hidden){closeFly(true);return}
  fly.innerHTML='<div class="ws-fly-head"><button type="button" class="ws-fly-title">'+icon('layout-dashboard')+'Dashboard</button><button type="button" class="ws-count" aria-label="Hide Dashboard updates"></button></div><div></div>';
  const title=fly.querySelector('.ws-fly-title'),badge=fly.querySelector('.ws-count');
  title.onclick=()=>openPage(dash);
  badge.textContent=disclosure.firstChild.textContent;badge.onclick=()=>closeFly(true);
  syncRows(fly.lastElementChild,summary.entries);fly.hidden=false;paintDisclosure();current();
  fly.style.left=(side.getBoundingClientRect().right+7)+'px';
  fly.style.top=Math.max(8,Math.min(dash.getBoundingClientRect().top-5,innerHeight-fly.offsetHeight-8))+'px';
  title.focus({preventScroll:true});
 }
 // A normal link still supports opening the page in another tab. In a test
 // workspace every link, including a modified click, stays under /sandbox.
 nav.addEventListener('click',e=>{
  const a=e.target.closest('a[data-page]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  hideTip();
  closeFly();drawer(false);
  if(a===dash&&!sandbox&&location.hash===dash.getAttribute('href')&&dash.hasAttribute('aria-current')){
   const page=root.querySelector('.commerce-dashboard');
   if(page){e.preventDefault();e.stopImmediatePropagation();page.scrollTop=0;return}
  }
  if(sandbox){e.preventDefault();e.stopImmediatePropagation();sandbox.select(testTab(a.dataset.page))}
 },{capture:true,signal:events.signal});

 let animations=[];
 function arrange(animate=false){
  const narrow=desktop.matches&&saved;
  const moving=animate&&compact!==narrow&&!motion.matches&&typeof side.animate==='function';
  const panels=moving?Array.from(root.children).filter(el=>el.matches('.om-head,.om-main,section,.om-settings-surface')&&el.getClientRects().length):[];
  const starts=panels.map(el=>el.getBoundingClientRect().left);
  animations.forEach(a=>a.cancel());animations=[];
  closeFly();drawer(false);
  compact=narrow;root.classList.toggle('ws-collapsed',compact);side.classList.toggle('ws-compact',compact);
  toggle.setAttribute('aria-expanded',String(!compact));
  toggle.setAttribute('aria-label',!desktop.matches?'Close workspace menu':compact?'Expand sidebar':'Collapse sidebar');
  update(summary);
  if(moving){
   // Resize once. Only the position moves, so tables and charts are never stretched.
   const ends=panels.map(el=>el.getBoundingClientRect().left);
   const options={duration:165,easing:'cubic-bezier(.2,.8,.2,1)'};
   animations=panels.map((el,i)=>el.animate([{transform:'translateX('+(starts[i]-ends[i])+'px)'},{transform:'translateX(0)'}],options));
   if(!compact)animations.push(side.animate([{clipPath:'inset(0 207px 0 0)'},{clipPath:'inset(0)'}],options));
  }
 }
 toggle.onclick=()=>{
  if(!desktop.matches){drawer(false,true);return}
  saved=!saved;arrange(true);
  if(!sandbox)try{localStorage.setItem(key,saved?'closed':'open')}catch{}
 };
 desktop.addEventListener('change',()=>arrange(),opts);
 window.addEventListener('resize',()=>{hideTip();closeFly()},opts);
 list.addEventListener('scroll',()=>{hideTip();closeFly()},opts);
 document.addEventListener('pointerdown',e=>{if(!fly.contains(e.target)&&!branch.contains(e.target))closeFly()},opts);
 document.addEventListener('focusin',e=>{if(!fly.contains(e.target)&&!branch.contains(e.target))closeFly()},opts);
 const search=investor?null:window.WorkspaceSearch.mount({
  root,icon,context:()=>({client:sandbox?sandbox.client:client,store:sandbox?'sandbox-preview':store,sandbox:!!sandbox}),
  choices:()=>[
   ...pages.map(a=>({label:a.getAttribute('aria-label'),alias:original.get(a).title,icon:pageIcons[a.dataset.page],go:()=>openPage(a)})),
   ...summary.entries.map(t=>({label:tasks[t.key][0],icon:tasks[t.key][1],count:countText(t.count,t.partial),go:()=>openTask(t)}))
  ],
  go:(kind,id)=>{
   if(!sandbox&&kind==='orders')return onOrder(id);
   openPage(page(kind));
   const box=root.querySelector('.ebay-workspace .ebay-filters input[type="search"]');
   if(box){box.value=id;box.dispatchEvent(new Event('input',{bubbles:true}));box.focus()}
  }
 });
 const startSearch=photo=>{hideTip();closeFly();drawer(false);search?.show(photo)};
 if(search){
  $('.ws-search').onclick=()=>startSearch(false);$('.ws-camera').onclick=()=>startSearch(true);
 }
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||root.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){
   hideTip();
   if(!fly.hidden){closeFly(true);return}
   if(!shade.hidden&&!profile.querySelector('[aria-expanded="true"]'))drawer(false,true);
  }
  if(e.key==='Tab'&&!shade.hidden){
   const targets=Array.from(side.querySelectorAll('button:not(:disabled),a[href]')).filter(el=>el.getClientRects().length);
   if(e.shiftKey&&document.activeElement===targets[0]){e.preventDefault();targets.at(-1)?.focus()}
   else if(!e.shiftKey&&document.activeElement===targets.at(-1)){e.preventDefault();targets[0]?.focus()}
  }
  if(search&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();startSearch(false)}
 },opts);
 function startFeed(){
  if(events.signal.aborted||sandbox||investor||!client||!store||store==='sandbox-preview'||unsubscribe)return;
  unsubscribe=window.CommerceDashboard.subscribe(client,store,update);
 }
 function enterSandbox(context){
  if(investor||events.signal.aborted)return;
  unsubscribe?.();unsubscribe=null;search?.close();closeFly();drawer(false);
  sandbox=context;context.wasCompact=saved;context.wasShowingAll=showAll;showAll=false;expanded=true;side.dataset.mode='sandbox';profile.hidden=true;exit.hidden=false;
  for(const a of pages)a.setAttribute('href','#workspace/sandbox/'+testTab(a.dataset.page));
  update(empty());
  return {
   update(info){if(sandbox===context)update(info)},
   activate(tab){
    if(sandbox!==context)return;
    const selected=pages.find(a=>testTab(a.dataset.page)===tab)||page('sandbox');
    for(const a of pages){
     if(selected===a)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    context.title=tab==='tests'?'Workflow Tests':tab==='connection'?'Connection':original.get(selected).title;
    current();hideTip();closeFly();drawer(false);
   },
   expand(){if(sandbox===context){expanded=true;update(summary)}},
   dispose(){
    if(sandbox!==context)return;
    sandbox=null;search?.close();hideTip();closeFly();drawer(false);
    for(const a of pages)a.setAttribute('href',original.get(a).href);
    delete side.dataset.mode;expanded=liveExpanded;saved=context.wasCompact;arrange();profile.hidden=false;exit.hidden=true;
    update(empty());showAll=context.wasShowingAll;queueMicrotask(startFeed);
   }
  };
 }
 exit.onclick=()=>sandbox?.exit();
 sessions.set(root,enterSandbox);
 arrange();current();
 return {start:startFeed,dispose(){
  sessions.delete(root);events.abort();unsubscribe?.();observer.disconnect();search?.dispose();
  fold?.cancel();animations.forEach(a=>a.cancel());hideTip();tip.remove();fly.remove();side.remove();shade.remove();menu.remove();crumb.remove();
  root.classList.remove('workspace-shell','ws-collapsed');
 }};
}
window.WorkspaceSidebar={mount,enterSandbox:(root,context)=>sessions.get(root)?.(context)};
})();
