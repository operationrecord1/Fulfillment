'use strict';
const OfferSequence=(()=>{
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dayISO=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  function amount(cents,currency,usd){
    if(cents==null)return 'Unavailable';
    return !currency||currency==='USD'?usd(cents):(/^[A-Z]{3}$/.test(currency)?currency+' ':'')+(cents/100).toFixed(2);
  }
  function listedDate(value,now,exact){
    const listed=new Date(value),today=new Date(now);
    if(!value||!Number.isFinite(+listed))return 'Unavailable';
    const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
    const days=(day(today)-day(listed))/86400000;
    const age=days<0?'':days===0?'Today':days===1?'Yesterday':days+' days ago';
    return `<time datetime="${dayISO(listed)}"><span>${exact(listed)}</span>${age?`<small>${age}</small>`:''}</time>`;
  }
  function facts(listing,cost,icon,usd,exact,now){
    const stock=listing.available;
    const missing=listing.checking?'Checking…':'Unavailable';
    const data=[
      ['tag','Buy It Now',amount(listing.listPrice,listing.currency,usd)],
      ['stock','Available',stock==null?missing:stock+(stock===1?' unit':' units')],
      ['bag','Amazon per unit',cost==null?'<button type="button" class="dc-price" data-add-price>Add price</button>':usd(cost)],
      ['listed','Listed',listing.listedAt?listedDate(listing.listedAt,now,exact):missing]
    ];
    return data.map(([key,label,value])=>`<div class="sq-fact"><dt>${icon(key,16)}${label}</dt><dd>${value}</dd></div>`).join('');
  }

  // A decline can belong to either party. Use the recorded action, rather
  // than inferring the actor from the amount, position or adjacent event.
  const actions=new Map([
    ['Buyer made an offer',['buyer','offer','made an offer']],
    ['Buyer accepted your counteroffer',['buyer','accept','accepted your counteroffer']],
    ['Buyer declined your counter',['buyer','decline','declined your counteroffer']],
    ['You sent a counteroffer',['seller','counter','sent a counteroffer']],
    ['You accepted the offer',['seller','accept','accepted the offer']],
    ['You declined the offer',['seller','decline','declined the offer']],
    ['Offer declined',['seller','decline','declined the offer']],
    ['Offer expired',['event','clock','Offer expired']],
    ['Counteroffer expired',['event','clock','Counteroffer expired']]
  ]);
  function describe(event,b){
    const [label,unit,when,quantity=b.qty]=event;
    const [party,type,verb]=actions.get(label)||['event','pending',label];
    const actor=party==='buyer'?(b.raw?.buyer||b.name):party==='seller'?'You':'';
    return {actor,party,type,verb,unit,quantity,when,total:unit!=null&&quantity?unit*quantity:null};
  }
  function row(event,b,index,{safe,icon,usd,labelDate,stamp,qty}){
    const {actor,party,type,verb,unit,quantity,when,total}=describe(event,b);
    const mark=icon(type==='offer'?'pending':type,16);
    const main=type==='offer'?`Offer from <strong>${safe(actor)}</strong>`:
      actor?`<strong>${safe(actor)}</strong> ${safe(verb)}`:safe(verb);
    const meta=event[4]||{},money=n=>amount(n,meta.currency,usd);
    const detail=!quantity?'':quantity===1||unit==null?qty(quantity):`${quantity} at ${money(unit)}`;
    const valid=when!=null&&Number.isFinite(+new Date(when));
    const reference=meta.id?'Offer ID '+safe(meta.id):'';
    const sub=valid?`<time datetime="${new Date(when).toISOString()}" title="${safe(stamp(when))}">${safe(labelDate(when))}</time>`:
      (reference?`<small class="sq-ref">${reference}</small>`:'');
    return `<li class="dc-event sq-event" data-actor="${party}" data-type="${type}"${index===0?' aria-current="step"':''}>
      <span class="dc-marker" aria-hidden="true">${mark}</span>
      <div class="sq-who"><div>${main}</div>${sub}</div>
      <div class="sq-amount"><strong>${money(total)}</strong><small>${detail}</small></div>
    </li>`;
  }
  const earlier=n=>'Show '+n+' earlier '+(n===1?'event':'events');
  function history(b,events,expanded,renderRow,icon){
    const remaining=events.length-3, visible=events.slice(0,3);
    const recent=`<ol id="dc-history-list" aria-label="Latest offer activity, newest first">${visible.map((e,i)=>renderRow(e,b,i)).join('')}</ol>`;
    if(remaining<1)return recent;
    const extra=events.slice(3).map((e,i)=>renderRow(e,b,i+3)).join('');
    return recent+`<div id="sq-older"${expanded?'':' hidden inert'}><ol start="4" aria-label="Earlier offer activity, newest first">${extra}</ol></div>
      <button type="button" class="dc-text dc-more sq-more" data-earlier data-count="${remaining}" aria-controls="sq-older" aria-expanded="${expanded}">
        <span class="sq-marker" aria-hidden="true">${icon('more',16)}</span><span>${expanded?'Show less':earlier(remaining)}</span>
      </button>`;
  }
  let pending=null;
  function stopExpansion(){
    if(!pending)return;
    pending.cancel();
    pending=null;
  }
  function toggle(btn,expanded,keyboard){
    const box=document.getElementById('sq-older');
    if(!box)return;
    const start=box.hidden?0:box.getBoundingClientRect().height;
    const fromOpacity=box.hidden?0:parseFloat(getComputedStyle(box).opacity);
    stopExpansion();
    btn.setAttribute('aria-expanded',String(expanded));
    btn.lastElementChild.textContent=expanded?'Show less':earlier(+btn.dataset.count);
    box.hidden=false;
    box.inert=!expanded;
    const height=box.scrollHeight;
    const instant=keyboard||reduced()||!box.animate;
    function finish(){
      box.hidden=!expanded;
      pending=null;
      if(!btn.isConnected)return;
      const r=btn.getBoundingClientRect();
      const top=document.querySelector('.page-header')?.getBoundingClientRect().bottom||0;
      if(r.bottom>innerHeight-8||r.top<top)btn.scrollIntoView({block:'nearest',behavior:instant?'instant':'smooth'});
    }
    if(instant){finish();return}
    pending=box.animate([
      {height:start+'px',opacity:fromOpacity},
      {height:(expanded?height:0)+'px',opacity:expanded?1:0}
    ],{duration:200,easing:getComputedStyle(box).getPropertyValue('--dc-ease').trim()});
    pending.onfinish=finish;
  }
  return {facts,listedDate,describe,row,history,toggle,stopExpansion};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=OfferSequence;
