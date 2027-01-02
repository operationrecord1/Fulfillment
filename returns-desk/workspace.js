'use strict';
const $=selector=>document.querySelector(selector);
const {usd,date,time,total,deadlines,isClosed,states,samples}=Returns;
const escapeText=value=>String(value??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const sandbox=document.body.dataset.mode==='sandbox';
const section=new URL(location.href).searchParams.get('section')==='due'?'due':'returns';
const pageName=section==='due'?'Due Returns':'Open returns & replacements';
let c=null,active='',more=false,expanded=false,detail=-1,replay=null;
const unseen=new Set();
$('#pageName').textContent=pageName;
const panel=$('#panel'), queue=$('#queue'), sheet=$('#sheet'), toast=$('#toast');
const button=(doKey,content,cls='control',props='')=>`<button type="button" class="${cls}" data-do="${doKey}" ${props}>${content}</button>`;
const pair=(title,value,cls='')=>`<div class="pair ${cls}"><dt>${title}</dt><dd>${value}</dd></div>`;
const copy=(what,value)=>!value?'Unavailable':button('copy',`<span>${escapeText(value)}</span>${icon('copy',15)}`,'copy',`data-value="${escapeText(value)}" aria-label="Copy ${what} ${escapeText(value)}" title="Copy ${what}"`);
const imageUrl=p=>sandbox?'assets/'+p.image+'.jpg':p.image;
function imageMarkup(p,large){
  const original=imageUrl(p);
  if(!original)return icon('box',large?44:24);
  const src=large&&!sandbox?Returns.displayImage(original):original;
  const backup=src!==original?` data-fallback="${escapeText(original)}"`:'';
  return `<img src="${escapeText(src)}"${backup} alt="${large?escapeText(p.short):''}" ${large?'fetchpriority="high" width="460" height="300"':'width="50" height="50"'}>`;
}
const thumb=x=>`<span class="thumb">${imageMarkup(x.product,false)}</span>`;
document.addEventListener('error',event=>{
  const img=event.target;
  if(!(img instanceof HTMLImageElement)||!img.closest('.hero,.thumb'))return;
  if(img.dataset.fallback){
    const fallback=img.dataset.fallback;
    img.removeAttribute('data-fallback');
    img.src=fallback;
  }else img.outerHTML=icon('box',img.closest('.hero')?44:24);
},true);
const fullDate=t=>date(t,true)+' · '+time(t);
const requestName=x=>x.flow==='replace'?'Replacement':'Return';
const actionIcon={label:'label',review:'checkCircle',track:'truck',refund:'refund',replace:'swap',ship:'truck',receipt:'receipt',reply:'chat',message:'chat',issue:'alert',reset:'reset'};
let toastTimer;
function announce(text,link=null){
  clearTimeout(toastTimer);
  (sheet.open?sheet:document.body).append(toast);
  toast.textContent=text;
  if(link)toast.insertAdjacentHTML('beforeend',button('pick','View','toastLink',`data-key="${link.key}"`));
  toast.classList.toggle('linked',!!link);
  toast.classList.add('on');
  toastTimer=setTimeout(()=>toast.classList.remove('on'),link?5600:2500);
}
async function copyText(b){
  const val=b.dataset.value;
  let copied=false;
  try{await navigator.clipboard.writeText(val);copied=true}catch{
    const aux=document.createElement('textarea');aux.value=val;aux.className='aux';
    (sheet.open?sheet:document.body).append(aux);aux.select();
    try{copied=document.execCommand('copy')}catch{}
    aux.remove();b.focus({preventScroll:true});
  }
  if(!copied){
    const selection=window.getSelection(),range=document.createRange();range.selectNodeContents(b.querySelector('span'));
    selection.removeAllRanges();selection.addRange(range);announce('Text selected. Use Copy to copy it.');return;
  }
  b.classList.add('done');b.querySelector('svg').outerHTML=icon('check',15);
  announce('Copied to clipboard');
  clearTimeout(b._copied);
  b._copied=setTimeout(()=>{b.classList.remove('done');b.querySelector('svg').outerHTML=icon('copy',15)},1800);
}
const orderPairs=x=>pair('Order ID',copy('order ID',x.order))+pair(requestName(x)+' ID',copy('case ID',x.id))+
  pair('Purchased',date(x.purchased,true))+pair('Delivered',date(x.delivered,true))+pair('Requested',date(x.requested,true));
function product(x){
  const p=x.product;
  return `<aside class="product" aria-label="Product and order">
    <div class="item">
      <div class="hero">${imageMarkup(p,true)}</div>
      <div class="productText"><h2>${escapeText(p.title)}</h2>
        <div class="market"><img src="assets/ebay.svg" width="44" height="26" alt="eBay"><span>Item ID</span> ${copy('item ID',p.item)}</div>
      </div>
    </div>
    <section class="orderInfo">
      <div class="sectionTitle"><h3>Order details</h3>${button('order','View order','bare','aria-haspopup="dialog"')}</div>
      <dl class="details">${orderPairs(x)}</dl>
    </section>
  </aside>`;
}
function progress(x){
  const stages=ReturnFlow.milestones(x);
  const current=stages[detail];
  return `<ol class="steps steps${stages.length}" aria-label="${requestName(x)} progress">${stages.map(({label,short,state,ic,caption},i)=>{
    const done=state==='past', live=state==='current';
    const text=label+', '+(done?'complete':live?'current':'upcoming')+(caption?', '+caption:'');
    const children=`<span class="node">${icon(done?'check':ic,16)}</span><span class="longStep">${label}</span><span class="shortStep">${short}</span>${caption?`<small>${caption}</small>`:''}`;
    return `<li class="${state}" ${live?'aria-current="step"':''}>${button('step',children,'milestone',`data-index="${i}" aria-expanded="${detail===i}" aria-label="${text}"`)}</li>`;
  }).join('')}</ol>${current?`<div class="stepNote reveal"><b>${current.label}</b><span>${escapeText(current.note)}${current.when?' · '+fullDate(current.when):''}</span></div>`:''}`;
}
function breakdown(x){
  const title=x.flow==='replace'?'Cost breakdown':'Refund breakdown';
  const right=!sandbox?estimateLabel(x):(!x.held&&x.held!=null)?'No hold':x.held==null?'Hold unavailable':usd(x.held)+' on hold';
  return `<section class="breakdown">
    ${button('breakdown',`${icon('receipt',18)}<span>${title}</span><small>${right}</small>${icon('down',17)}`,'moneyToggle',`aria-expanded="${expanded}" aria-controls="detailCosts"`)}
    <div id="detailCosts" class="fold" ${expanded?'':'inert'}><div><div class="inset">${moneyContent(x)}</div></div></div>
  </section>`;
}

function eventRow(ev,i,length){
  return `<li class="event ${ev.kind} ${i===length-1?'last':''}">
    <span class="mark">${icon(ev.kind,17)}</span>
    <div class="eventText"><strong>${escapeText(ev.title)}</strong><p>${escapeText(ev.body)}</p></div>
    <time title="${fullDate(ev.when)}" aria-label="${fullDate(ev.when)}" datetime="${new Date(ev.when).toISOString()}">${date(ev.when)} <span>${time(ev.when)}</span></time>
  </li>`;
}
function historyBody(x){
  const list=replay?x.history.slice(-replay.n):x.history.slice(0,more?undefined:3);
  const rest=x.history.length-3;
  if(!x.history.length)return '<div class="sectionTitle"><h3>'+requestName(x)+' history</h3></div><p class="hint">No dated events available.</p>';
  return `<div class="sectionTitle"><h3>${requestName(x)} history <span class="count">${x.history.length}</span></h3>
    ${x.history.length<2?'':button('replay',icon(replay?'reset':'play',16)+(replay?'Show latest':'Replay'),'quiet')}
    </div><ol class="events ${replay?'playing':''}">${list.map((e,i)=>eventRow(e,i,list.length)).join('')}</ol>
    ${rest>0&&!replay?button('more',(more?'Show less':'Show '+rest+' earlier event'+(rest>1?'s':''))+icon('down',15),'bare more',`aria-expanded="${more}"`):''}`;
}
function stopReplay(){
  if(replay){clearInterval(replay.timer);replay=null}
}
function play(){
  const draw=()=>{$('#history').innerHTML=historyBody(c)};
  if(replay){stopReplay();draw();return}
  more=true;replay={n:1};draw();
  replay.timer=setInterval(()=>{
    if(replay.n>=c.history.length)stopReplay();
    else replay.n++;
    draw();
  },1150);
}
function workspace(x){
  const deadline=deadlines(x), label=requestName(x);
  const count=x.quantity==null?'Unavailable':x.ordered&&x.ordered!==x.quantity?x.quantity+' of '+x.ordered:x.quantity+(x.quantity===1?' item':' items');
  return `<div class="workspace">
    ${product(x)}
    <section class="review" aria-labelledby="statusTitle">
      <div class="status">
        <h2 tabindex="-1" id="statusTitle">${states[x.stage][0]}</h2>
        <span class="deadline ${deadline.tone}" title="${deadline.when?date(deadline.when,true):''}">${icon(isClosed(x)?'checkCircle':'clock',16)}${deadline.label}</span>
      </div>
      <p class="statusHint">${escapeText(sandbox?ReturnPreview.context(x):x.context)}</p>
      <div id="progress">${progress(x)}</div>
      <dl class="metrics">${pair(label+' reason',escapeText(x.reason))}${pair('Quantity',count)}${pair(x.flow==='replace'?'Item value':sandbox?'Request amount':'Est. refund',usd(total(x)))}</dl>
      <div class="comment">
        <div class="who">${icon('chat',17)}<strong>${escapeText(x.buyer)}</strong><span>Buyer</span><time>${date(x.requested,true)}</time></div>
        <div class="content"><p>${escapeText(x.comment||'No comment from the buyer.')}</p>${x.photo?button('proof','<img src="assets/damaged.jpg" width="68" height="58" alt="Cracked earpiece">','proof','aria-label="View buyer photo" aria-haspopup="dialog"'):''}</div>
      </div>
      ${x.tracking&&!isClosed(x)?`<div class="trackingLine">${icon('truck',18)}<span>${escapeText(x.carrier||'Tracking')}</span>${copy('tracking number',x.tracking)}${sandbox?playControl(x):''}</div>`:''}
      ${breakdown(x)}
      ${actions(x)}
    </section>
    <section id="history" class="history">${historyBody(x)}</section>
  </div>`;
}
