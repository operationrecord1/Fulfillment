'use strict';
// Carrier events run on a visible desk. A dialog, history replay or pointer press freezes the countdown.
const updates=(()=>{
  let last=performance.now(),pressed=false,timer=null;
  // A case can stay on screen after providing its label removes it from
  // the due queue. Continue that case's preview until the next selection.
  const visibleCases=()=>ReturnPreview.withCurrent(openCases(),c);
  const jobs=()=>visibleCases().filter(x=>playback.read(x)?.running);
  function paintClock(){
    const node=$('.playUpdates[aria-pressed=true] span');
    const job=playback.read(c);
    if(!node||!job?.running)return;
    const label=ReturnPreview.nextScan(c)+' in '+Math.ceil(job.left/1000)+'s';
    if(node.textContent!==label)node.textContent=label;
  }
  function focusTarget(){
    const node=document.activeElement;
    if(!node||!node.matches('button[data-do]'))return '';
    if(node.dataset.do==='step')return '.milestone[data-index="'+Number(node.dataset.index)+'"]';
    if(node.dataset.do==='copy')return '';
    return '[data-do="'+node.dataset.do+'"]';
  }
  function tick(now=performance.now()){
    const dt=Math.max(0,now-last);last=now;
    if(document.hidden||pressed||replay||sheet.open||window.frameElement?.getClientRects().length===0)return;
    const rows=visibleCases(),changed=[];
    playback.tick(rows,dt,x=>{
      const problem=journal.apply(group,x,'advance');
      if(!problem){changed.push(x);if(x!==c)unseen.add(x)}
    });
    if(!changed.length){paintClock();return}
    const focus=focusTarget();
    if(changed.includes(c)){
      detail=-1;render();
      $('.review').classList.add('justUpdated');
      announce(c.history[0].title);
    }else{
      drawQueue();
      const x=changed[0];
      announce(x.product.short+' · '+x.history[0].title,x);
    }
    if(focus&&document.activeElement===document.body){
      const target=$(focus)||$('#statusTitle');
      target?.focus({preventScroll:true});
    }
    sync();
  }
  function sync(){
    last=performance.now();
    const running=jobs().length>0;
    if(running&&!timer)timer=setInterval(tick,200);
    else if(!running&&timer){clearInterval(timer);timer=null}
    paintClock();
  }
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('pointerdown',()=>{pressed=true});
  const release=()=>{pressed=false;last=performance.now()};
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  window.addEventListener('blur',release);
  window.addEventListener('pageshow',sync);
  const changes=new MutationObserver(sync);
  changes.observe(panel,{childList:true});
  changes.observe(sheet,{attributes:true,attributeFilter:['open']});
  sync();
  return {sync};
})();
function toggleUpdates(){
  if(!ReturnPreview.moves(c))return;
  const before=$('.playUpdates');
  playback.toggle(c);
  before.outerHTML=playControl(c);
  $('.playUpdates').focus({preventScroll:true});
  updates.sync();
  announce(playback.read(c).running?'Simulating carrier updates':'Carrier updates paused');
}
