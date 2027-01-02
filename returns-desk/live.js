'use strict';
let rows=[],refreshStore,lastSnapshot=null;
const openCases=()=>rows;
const refreshButton=$('#refresh');
refreshButton.innerHTML=icon('reset',17)+'Refresh';
const estimateLabel=x=>x.flow==='replace'?'Order details':x.sellerAmount?'Seller estimate '+x.sellerAmount:'View details';
function moneyContent(x){
  return `<dl class="details money">
    ${pair('Original order total',usd(x.orderAmount))}
    ${x.flow==='return'?pair('Estimated buyer refund',usd(x.buyerAmount),'sum'):''}
    ${x.sellerAmount?pair('Seller refund estimate',x.sellerAmount):''}
  </dl><p class="hint">The order total includes all items. Confirm the final amount and any label charge on eBay.</p>`;
}
function order(){
  view='order';
  show('Order details',mini()+'<dl class="details modalDetails">'+orderPairs(c)+
    pair('Buyer',escapeText(c.buyer))+pair('Item ID',copy('item ID',c.product.item))+
    (c.product.sku?pair('SKU',copy('SKU',c.product.sku)):'')+
    pair('Ordered quantity',c.ordered??'Unavailable')+pair('Return quantity',c.quantity??'Unavailable')+
    pair('Order total',usd(c.orderAmount),'sum')+'</dl>',doneButton());
}
function onEbay(x,label,primary=false){
  return `<a href="${x.link}" class="control${primary?' primary':''}" target="_blank" rel="noopener noreferrer" title="Open in a new tab">${label}${icon('external',16)}</a>`;
}
function actions(x){
  const refund=x.actions.includes('SELLER_ISSUE_REFUND')&&['label','waiting','transit','review'].includes(x.stage)?
    button('reviewRefund',icon('refund',18)+'Review refund','control','aria-haspopup="dialog"'):'';
  const track=x.tracking?button('track',icon('truck',18)+'View tracking','control primary','aria-haspopup="dialog"'):'';
  const label=x.stage==='label'&&x.actions.includes('SELLER_PROVIDE_LABEL')?'Provide label on eBay':
    x.stage==='refund'&&x.actions.includes('SELLER_ISSUE_REFUND')?'Review refund on eBay':
    !x.direct?'Open eBay returns':'Open on eBay';
  return `<div class="actions">${track}${track?refund:''}${onEbay(x,label,!track)}${track?'':refund}</div>`;
}
function reviewRefund(){
  view='refund';
  show('Review refund',mini()+moneyContent(c)+
    '<p class="hint">Review the current return on eBay before issuing a refund.</p>',
    cancel('Close')+onEbay(c,'Continue on eBay',true));
}
function track(){
  view='track';
  show('Return tracking',mini()+'<dl class="details modalDetails">'+
    (c.carrier?pair('Carrier',escapeText(c.carrier)):'')+
    pair('Tracking number',copy('tracking number',c.tracking))+
    (c.labelAt?pair('Label provided',fullDate(c.labelAt)):'')+
    pair('Status',escapeText(c.stage==='waiting'?'Waiting for first scan':c.status||'Unavailable'))+
    '</dl>',cancel('Close')+onEbay(c,'Open on eBay',true));
}
function drawQueue(){
  queue.innerHTML=rows.length>1?
    button('cases',rows.length+(section==='due'?' Due Returns':' Open Returns')+icon('down',16),'control queuePick','aria-haspopup="dialog" aria-controls="sheet"')+
    button('next','Next Return'+icon('arrow',17),'control queueNext'):
    button('back',icon('arrow',16)+'Dashboard','quiet backDesk');
}
function pick(key,interacted=true){
  const item=rows.find(x=>x.key===key);
  if(!item)return;
  if(sheet.open)closeSheet();
  stopReplay();
  toast.classList.remove('on');
  if(active!==key){expanded=false;detail=-1;more=false}
  active=key;c=item;
  drawQueue();
  panel.innerHTML=workspace(c);
  if(interacted){
    $('#statusTitle').focus({preventScroll:true});
    window.frameElement?.returnToTop?.();
  }
}
function blank(kind){
  const [title,note]={
    loading:['Loading returns…','Checking the latest store data.'],
    error:['Returns unavailable','Refresh to check the store again.'],
    empty:section==='due'?['No returns due','No return labels are waiting for you.']:['No open cases','There are no open cases in this queue.']
  }[kind];
  drawQueue();
  panel.innerHTML=`<div class="empty" role="status">${icon(kind==='loading'?'clock':kind==='error'?'alert':'checkCircle',40)}<h2>${title}</h2><p>${note}</p>
    ${kind==='error'?button('refresh','Try again','control primary'):''}</div>`;
}
window.showReturns=({records,loading,failed,checked,refresh,name})=>{
  refreshStore=refresh;
  $('#pageName').textContent=name;
  refreshButton.disabled=loading;
  refreshButton.setAttribute('aria-busy',String(loading));
  $('#syncNote').textContent=failed&&records.length?'Refresh failed. Showing the last available data.':
    checked&&!failed?'Checked '+time(checked)+' · Dates shown in Pacific time.':'';
  $('#syncNote').classList.toggle('stale',!!failed);
  const state=records.length?'ready':loading&&!checked?'loading':failed?'error':'empty';
  // Do not reset a disclosure, selection, or dialog on background checks.
  const signature=JSON.stringify([state,records,date(Date.now(),true)]);
  if(lastSnapshot===signature)return;
  lastSnapshot=signature;
  if(sheet.open)closeSheet();
  stopReplay();
  rows=records.map(Returns.read).sort((a,b)=>b.requested-a.requested||a.id.localeCompare(b.id));
  if(rows.length){
    const same=rows.find(x=>x.key===active);
    if(same?.stage!==c?.stage)detail=-1;
    pick((same||rows[0]).key,false);
  }else{
    active='';c=null;blank(state);
  }
};
bindDesk({...sharedActions,track,reviewRefund,back:()=>window.frameElement?.backToDashboard?.(),
  refresh:()=>{if(!refreshButton.disabled)refreshStore?.()}});
blank('loading');
