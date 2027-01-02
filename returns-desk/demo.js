'use strict';
const fromLink=()=>ReturnFlow.route(new URL(location.href).searchParams);
const model=new Map();
const journal=ReturnPreview.makeJournal((()=>{try{return window.sessionStorage}catch{return null}})(),section);
const playback=ReturnPreview.createPlayback();
let group=fromLink().group;
active=fromLink().key;
function getCase(key,scope=group){
  const id=scope+'/'+key;
  if(!model.has(id)){
    const item=journal.restore(scope,key);
    model.set(id,item);
    if(scope==='live'&&key==='jacket'&&ReturnPreview.moves(item)&&!item.changed)playback.toggle(item);
  }
  return model.get(id);
}
const dueList=scope=>scope==='due'||scope==='labels';
const openCases=(scope=group)=>ReturnFlow.pending(ReturnFlow.keys(scope).map(k=>getCase(k,scope)))
  .filter(row=>!dueList(scope)||row.stage==='label');
c=getCase(active);

const scenariosMenu=$('#scenarios');
scenariosMenu.innerHTML=ReturnFlow.scenarios.map(([key,name])=>`<option value="${key}">${name}</option>`).join('');
scenariosMenu.addEventListener('change',()=>openGroup(scenariosMenu.value));
$('#scenarioIcon').innerHTML=icon('preview',16);
$('#scenarioArrow').innerHTML=icon('down',15);
$('#reset').innerHTML=icon('reset',17)+'<span>Reset</span>';
function drawQueue(){
  const rows=openCases(),count=rows.length;
  scenariosMenu.value=group;
  $('#scenarioName').textContent=scenariosMenu.selectedOptions[0]?.textContent||'Scenarios';
  window.frameElement?.reportReturns?.(count,group,active);
  const next=ReturnFlow.next(rows,active);
  const changed=rows.filter(row=>unseen.has(row)).length;
  const dot=changed?`<span class="newDot" aria-hidden="true" title="${changed} updated"></span>`:'';
  const picker=count>1?button('cases',count+(dueList(group)?' Due Returns':' Open Returns')+dot+icon('down',16),'control queuePick','aria-haspopup="dialog" aria-controls="sheet"'):'';
  const skip=next?button('next','Next Return'+icon('arrow',17),'control queueNext','title="Next return"'):'';
  const outside=!['open','stages','live','due','requests','labels'].includes(group);
  const quiet=outside?button('group',icon('return',16)+'All returns','quiet backCases','data-key="open"'):count===0?'<span class="queueDone">'+icon('checkCircle',17)+(dueList(group)?'No labels due':'All returns resolved')+'</span>':'';
  queue.innerHTML=picker+skip+quiet;
}
function moneyContent(x){
  const replacement=x.flow==='replace';
  return `<dl class="details money">
    ${pair(x.quantity>1?'Item subtotal ('+x.quantity+' items)':'Item price',usd(x.quantity*x.product.price))}
    ${pair('Sales tax',usd(x.tax))}
    ${pair(replacement?'Item value with tax':'Requested refund',usd(total(x)),'sum')}
    ${x.refund?pair('Refund issued',usd(x.refund)):x.offer?pair('Partial refund offered',usd(x.offer)):replacement?pair('Buyer pays for replacement',usd(0)):''}
    ${x.labelAt?pair('Return label',x.fee==null?'Provided separately':usd(x.fee)):''}
    ${pair('Payout on hold',usd(x.held))}
  </dl>
  <p class="hint">${x.held==null?'No hold amount is available for this request.':x.held?'The hold comes from your payout. It doesn’t increase the buyer’s refund.':'No funds are on hold for this case.'}${x.fee!=null?' Label costs are separate.':''}</p>`;
}
function actions(x){
  const [, , ,key,label]=states[x.stage];
  const act=(k,t,primary=false)=>button(k,icon(actionIcon[k],18)+t,'control'+(primary?' primary':''),'aria-haspopup="dialog"');
  const closed=isClosed(x),allowRefund=['replace','label','waiting','transit','review'].includes(x.stage);
  return `<div class="actions">${act(key,label,true)}
    ${allowRefund?act('refund','Offer refund'):x.stage==='refund'?act('issue','Report issue'):''}
    ${closed?act('reset','Reset preview'):act('message','Message buyer')}
  </div>`;
}
function playControl(x){
  if(!ReturnPreview.moves(x))return '';
  const timer=playback.read(x),playing=!!timer?.running;
  const caption=playing?ReturnPreview.nextScan(x)+' in '+Math.ceil(timer.left/1000)+'s':timer?'Resume updates':'Play updates';
  const tip=playing?'Pause updates':timer?'Resume updates':'Play updates';
  return button('playUpdates',icon(playing?'pause':'play',16)+`<span>${caption}</span>`,'playUpdates',`aria-pressed="${playing}" aria-label="${tip}" title="${tip} · Simulated carrier scans only"`);
}
function render(){
  stopReplay();
  unseen.delete(c);
  $('#sessionNote').textContent=journal.saved()?'Sample data. Changes stay in this tab until you reset or close it.':'Sample data. Tab storage is unavailable. Reloading clears this preview.';
  drawQueue();
  panel.innerHTML=c?workspace(c):`<div class="empty">${icon('checkCircle',42)}<h2>No open cases</h2><p>All return and replacement requests have been resolved.</p>${button('group','View sample returns','control primary','data-key="open"')}</div>`;
  document.title=(c?c.product.short:'No open cases')+' · '+pageName+' · Sourcefy';
}
function pick(key,write=true,newGroup=group){
  if(!ReturnFlow.keys(newGroup).includes(key)&&!(newGroup==='empty'&&key==='empty'))return;
  if(sheet.open)closeSheet();
  toast.classList.remove('on');
  group=newGroup;active=key;c=getCase(key);expanded=false;more=false;detail=-1;
  if(write){
    const url=ReturnFlow.address(location.href,group,key);
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  render();
  const target=$('#statusTitle');
  if(target)target.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
  window.frameElement?.returnToTop?.();
}
function openGroup(name){
  const first=ReturnFlow.start(name,openCases(name));
  pick(first,true,name);
}
window.addEventListener('popstate',()=>{const route=fromLink();pick(route.key,false,route.group)});
render();
