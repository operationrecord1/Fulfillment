'use strict';
let draft={},view='',returnFocus=null;
const doneButton=()=>button('cancel','Done','control primary');
const cancel=(label='Cancel')=>button('cancel',label);
const primary=(k,t,props='')=>button(k,t,'control primary',props);
const confirm=(k,t)=>primary('commit',t,`data-action="${k}"`);
const sub=(message)=>`<p class="explain">${message}</p>`;
const mini=(x=c)=>`<div class="mini">${thumb(x)}<div><strong>${escapeText(x.product.short)}</strong><small>${x.product.variant?escapeText(x.product.variant)+' · ':''}Qty ${x.quantity??'—'} · ${escapeText(x.buyer)}</small></div></div>`;
function show(title,body,footer,opts={}){
  if(!sheet.open)returnFocus=document.activeElement;
  if(sheet.contains(toast))document.body.append(toast);
  toast.classList.remove('on');
  sheet.className=opts.cls||'';
  sheet.innerHTML=`<div class="dialog">
    <header class="dialogHead"><h2 id="sheet-title" tabindex="-1">${title}</h2>${opts.mode?'<span class="mode">Sandbox</span>':opts.close||''}</header>
    <div class="dialogBody">${body}<p class="error" id="error" role="alert"></p></div>
    <div class="dialogFoot">${footer}</div>
  </div>`;
  if(!sheet.open)sheet.showModal();
  const target=sheet.querySelector('[autofocus]')||$('#sheet-title');
  target.focus({preventScroll:true});
}
function closeSheet(){
  if(sheet.contains(toast)){toast.classList.remove('on');document.body.append(toast)}
  sheet.close();sheet.replaceChildren();draft={};view='';
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
}
sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
let outside=false;
sheet.addEventListener('pointerdown',e=>{outside=e.target===sheet});
sheet.addEventListener('click',e=>{if(outside&&e.target===sheet)closeSheet();outside=false});
function caseRow(x){
  const isCurrent=x.key===active;
  const when=deadlines(x),status=states[x.stage][1];
  const current=when.label;
  let line=current,subline='';
  const dateText=date(when.when);
  if(when.when&&current.endsWith(dateText)){
    line=dateText;subline=current.slice(0,-dateText.length).trim();
  }else if(current.endsWith(' today')){line='Today';subline=current.split(' ')[0]+' by'}
  const spoken=`View return for ${x.product.short}, ${x.buyer}, ${usd(total(x))}, quantity ${x.quantity??'—'}, ${status}, ${current}`;
  return button('pick',`<span class="returnProduct">${thumb(x)}<span class="identity">
      <strong>${escapeText(x.product.short)}${unseen.has(x)?'<span class="newDot" title="Tracking updated" aria-label="Tracking updated"></span>':''}</strong><small>${escapeText(x.buyer)} · ${date(x.requested)}</small>
    </span></span>
    <span class="returnAmount">${usd(total(x))}</span>
    <span class="returnQty"><span>Qty </span>${x.quantity??'—'}</span>
    <span class="returnStatus"><i class="dot ${when.tone}"></i>${status}</span>
    <span class="returnWhen ${when.tone==='urgent'?'late':''}">${subline?`<small>${subline} </small>`:''}<b>${line}</b></span>`,
    'returnRow',`data-key="${escapeText(x.key)}" aria-label="${escapeText(spoken)}" aria-pressed="${isCurrent}"`);
}
function cases(){
  const list=openCases();
  if(!list.length)return;
  view='cases';
  const heading=(sandbox?dueList(group):section==='due')?'Due Returns':'Open Returns';
  const close=button('cancel',icon('close',20),'iconClose','aria-label="Close Open Returns"');
  const content=`<div class="caseFilter"><p>Newest requests first</p>
      <label class="search">${icon('search',17)}<input id="find" type="search" aria-label="Search open returns" placeholder="Search product, buyer or ID" autocomplete="off"></label>
    </div>
    <div class="returnColumns" aria-hidden="true"><span>Product &amp; buyer</span><span>Amount</span><span>Quantity</span><span>Status</span><span>Deadline</span></div>
    <div id="matches" aria-label="Open returns list"></div>`;
  const foot='<span id="countText" aria-live="polite"></span><span>Select a return to view its details</span>';
  show(heading,content,foot,{cls:'listSheet',close});
  const search=()=>{
    const q=$('#find').value.trim();
    const rows=list.filter(x=>ReturnFlow.match(x,q));
    $('#matches').innerHTML=rows.map(caseRow).join('')||`<div class="noMatch">${icon('search',22)}<strong>No matching returns</strong><span>Try a different buyer, product or ID.</span>${button('clearSearch','Clear search','bare')}</div>`;
    $('#countText').textContent=(q?rows.length+' of ':'')+list.length+' '+heading;
  };
  $('#find').addEventListener('input',search);search();
}

const sharedActions={
  copy:copyText,pick:b=>pick(b.dataset.key),cases,order:()=>order(),cancel:closeSheet,
  next(){const row=ReturnFlow.next(openCases(),active);if(row){pick(row.key);$('.queueNext')?.focus({preventScroll:true})}},
  clearSearch(){const input=$('#find');input.value='';input.dispatchEvent(new Event('input'));input.focus()},
  step(b){
    const i=+b.dataset.index;detail=detail===i?-1:i;
    $('#progress').innerHTML=progress(c);
    $('#progress').querySelector(`[data-index="${i}"]`).focus({preventScroll:true});
  },
  breakdown(b){expanded=!expanded;b.setAttribute('aria-expanded',String(expanded));$('#detailCosts').inert=!expanded},
  replay:play,
  more(){more=!more;$('#history').innerHTML=historyBody(c);$('.more').focus({preventScroll:true})},
};
function bindDesk(handlers){
  document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
  const k=b.dataset.do;
  if(k!=='replay'&&replay){stopReplay();$('#history').innerHTML=historyBody(c)}
  if(!sheet.open)draft={};
  handlers[k]?.(b);
});
}
