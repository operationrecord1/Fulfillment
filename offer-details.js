'use strict';
// The profit strip and this receipt always use the same cents-based quote.
const OfferDetails=(()=>{
  const costs=typeof module!=='undefined'&&module.exports?require('./offer-cost-model.js'):CostModel;
  const money=n=>costs.money(n);
  const pct=n=>String(Number(n.toFixed(4)))+'%';
  const qty=n=>n===1?'1 item':n+' items';
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const byId=id=>document.getElementById(id);
  const icons={
    copy:'<rect x="7.25" y="7.25" width="9.75" height="10" rx="2.25"/><path d="M4.4 13H4a2 2 0 0 1-2-2V4.6a2 2 0 0 1 2-2h6.1a2 2 0 0 1 2 2v.15"/>',
    chain:'<path d="M8.1 6.4 10.4 4a4.1 4.1 0 0 1 5.8 5.8l-2.1 2.1a4.1 4.1 0 0 1-5.6.16m3-4.12a4.1 4.1 0 0 0-5.6.16L3.8 10.2A4.1 4.1 0 0 0 9.6 16l2.3-2.4"/>',
    tick:'<path d="m3.8 10.3 4.1 4.1L16.6 5.6"/>',
    plus:'<path d="M10 3.8v12.4M3.8 10h12.4"/>',
    arrow:'<path d="m5 8 5 5 5-5"/>'
  };
  const icon=(key,size=16)=>`<svg class="sl-icon sl-${key}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;

  function model(q,b,t){
    const base=t.cost===null?null:t.cost*b.qty;
    const outcome=costs.status(q).key;
    const label={unknown:'Profit',negative:'Loss',flat:'Break-even',positive:'Profit'}[outcome];
    const note=base===null?'Add an Amazon price to complete this breakdown.':null;
    const profitDetail=note||(q.profit<0?`Costs exceed the ${money(q.gross)} offer by ${money(-q.profit)}.`:
      q.profit===0?'The offer exactly covers all costs.':
      `You keep ${money(q.profit)} after ${money(q.total)} in costs. That is ${costs.status(q).margin} of this offer.`);
    const rate=pct(t.fee*(t.plus ? .9 : 1));
    const lines=[
      {key:'product',label:'Product cost',basis:note?'Price missing':b.qty===1?'1 item':qty(b.qty)+' at '+money(t.cost),value:base,
        detail:note||`Amazon price for ${qty(b.qty)} at ${money(t.cost)} each.`},
      {key:'extra',label:'Additional cost',basis:pct(t.extra)+' of '+(note?'cost':money(base)),value:q.added,
        detail:note||`The additional cost is ${pct(t.extra)} of the ${money(base)} product cost for ${qty(b.qty)}.`},
      // The commission in the quote includes the once-per-order fee.
      {key:'fee',label:'eBay fee',basis:rate+' of '+money(q.gross),value:q.ebay-q.fixed,
        detail:`${rate} of the ${money(q.gross)} offer${t.plus?' with the Top Rated Plus discount':''}. The fixed fee is separate.`},
      {key:'fixed',label:'Fixed fee',basis:'Per order',value:q.fixed,
        detail:`One ${money(q.fixed)} fee for the order, regardless of quantity.`}
    ];
    if(t.ad===null||t.ad>0||q.promo!==0)lines.push({
      key:'promo',label:'Promotion',basis:t.ad===null?'7% estimate':pct(t.ad)+' of '+money(q.gross),value:q.promo,
      detail:t.ad===null?`The promotion rate is unknown. This estimate uses 7% of ${money(q.gross)}.`:
        `The promotion fee is ${pct(t.ad)} of the ${money(q.gross)} offer.`
    });
    if(t.ship!==0)lines.push({
      key:'ship',label:'Shipping',basis:'Per order',value:t.ship,
      detail:`Shipping is charged once for ${qty(b.qty)} in this order.`
    });
    const result=[
      {key:'total',label:b.totalLabel||'Total offer',value:q.gross,detail:b.negotiated?`${b.negotiated} for ${qty(b.qty)} at ${money(b.price)} each.`:`The buyer offered ${money(b.price)} per item for ${qty(b.qty)}.`},
      {key:'costs',label:'Total costs',value:q.total,
        detail:note||`${money(base)} for the product and ${money(q.total-base)} in other costs bring the total to ${money(q.total)}.`},
      {key:'profit',label,value:q.profit,detail:profitDetail}
    ];
    return {lines,result,outcome,note,long:[...lines,...result].some(r=>r.value!==null&&Math.abs(r.value)>=100000)};
  }
  function field(item){
    const value=money(item.value);
    const cash=item.key==='costs'&&item.value>0?'−'+value:value;
    const basis=item.basis?`<span class="receipt-basis">${esc(item.basis)}</span>`:'';
    return `<button class="receipt-line receipt-${item.key}" type="button" data-part="${item.key}" aria-controls="od-info" aria-expanded="false" data-detail="${esc(item.detail)}">
      <span class="receipt-label">${esc(item.label)}</span>${basis}<span class="receipt-money">${cash}</span>
    </button>`;
  }
  function ledger(q,b,t,open){
    const a=model(q,b,t);
    const total=a.note?'Incomplete':money(q.total);
    const mark=`<svg class="od-chart" width="19" height="19" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2.2h12v15.5l-3-1.9-3 1.9-3-1.9-3 1.9Z"/><path d="M7 6.1h6M7 9.3h3.2m2.3 0h.5"/></svg>`;
    return `<button class="fold sl-fold od-fold receipt-fold" type="button" aria-expanded="${open}" id="sl-disclosure" aria-controls="sl-ledger">
      <span class="sl-heading">${mark}Cost breakdown</span>
      <span class="sl-right"><span class="receipt-fold-total"><span class="od-total-label">Total costs</span><span class="sl-sum${a.note?' sl-unknown':''}">${total}</span></span>${icon('arrow',17)}</span>
    </button>
    <div id="sl-ledger" class="od-ledger" role="region" aria-labelledby="sl-disclosure" aria-hidden="${!open}" ${open?'':'inert'}>
      <div class="sl-clip"><div class="sl-sheet">
        <div class="od-panel receipt-receipt" data-result="${a.outcome}" data-long="${a.long}">
          <div class="od-overview receipt-overview">
            <div class="receipt-costs-list" role="group" aria-label="Itemized costs">${a.lines.map(field).join('')}</div>
            <div class="receipt-net" role="group" aria-label="Offer after costs">${a.result.map(field).join('')}</div>
          </div>
          <div class="od-feedback receipt-feedback" id="od-info" role="status" aria-live="polite" hidden></div>
          ${a.note?`<div class="od-missing">${esc(a.note)}</div>`:''}
        </div>
      </div></div>
    </div>`;
  }

  function toggle(button){
    const open=button.getAttribute('aria-expanded')!=='true';
    button.setAttribute('aria-expanded',String(open));
    const panel=button.nextElementSibling;
    panel.setAttribute('aria-hidden',String(!open));
    panel.inert=!open;
    if(!open){
      const active=panel.querySelector('[data-part][aria-expanded=true]');
      if(active)explain(active);
    }
  }
  function explain(target){
    const panel=target.closest('#sl-ledger'),box=panel.querySelector('#od-info');
    const chosen=target.getAttribute('aria-expanded')!=='true';
    for(const btn of panel.querySelectorAll('[data-part]'))btn.setAttribute('aria-expanded',String(chosen&&btn===target));
    box.hidden=!chosen;
    box.textContent=chosen?target.dataset.detail:'';
  }
  function bindLedger(article){
    article.addEventListener('click',event=>{
      const control=event.target.closest('#sl-disclosure, #sl-ledger [data-part]');
      if(!control)return;
      if(control.id==='sl-disclosure')toggle(control);
      else explain(control);
      const detail=article.querySelector('#od-info');
      if(!detail.hidden)detail.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    });
    article.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||event.defaultPrevented||!event.target.closest('#sl-ledger,#sl-disclosure'))return;
      const button=article.querySelector('#sl-disclosure[aria-expanded=true]');
      if(!button)return;
      event.preventDefault();
      const active=article.querySelector('#sl-ledger [data-part][aria-expanded=true]');
      if(active){explain(active);active.focus({preventScroll:true})}
      else {toggle(button);button.focus({preventScroll:true})}
    });
  }

  // Let the product name keep its natural size if it fits. Reduce only as
  // far as 15px (at normal zoom), then wrap instead of hiding any text.
  function sizeTitle(heading){
    const available=heading.getBoundingClientRect().width;
    if(!available)return;
    const text=heading.querySelector('span');
    const root=parseFloat(getComputedStyle(document.documentElement).fontSize);
    const min=root*15/16;
    text.style.removeProperty('font-size');
    text.style.whiteSpace='nowrap';
    const max=parseFloat(getComputedStyle(text).fontSize);
    const measure=document.createRange();
    measure.selectNodeContents(text);
    const width=measure.getBoundingClientRect().width;
    if(width>available){
      let size=Math.max(min,Math.floor(max*available/width*4)/4);
      text.style.fontSize=size+'px';
      if(size>min&&measure.getBoundingClientRect().width>available)text.style.fontSize=Math.max(min,size-.5)+'px';
    }
    text.style.removeProperty('white-space');
  }
  function bindLayout(article){
    const side=document.querySelector('.layout>aside'),title=side.querySelector('h2');
    let width,body;
    const titles=new ResizeObserver(([entry])=>{
      if(width!==entry.contentRect.width){width=entry.contentRect.width;sizeTitle(title)}
    });
    titles.observe(title);
    document.fonts.ready.then(()=>sizeTitle(title));
    const sizing=new ResizeObserver(([entry])=>{
      const h=entry.target.getBoundingClientRect().height;
      if(h>0)side.style.setProperty('--od-height',h+'px');
    });
    new MutationObserver(()=>{
      const next=article.querySelector('.od-overview');
      if(next===body)return;
      sizing.disconnect();
      body=next;
      if(body)sizing.observe(body);
      else side.style.removeProperty('--od-height');
    }).observe(article,{childList:true});
  }

  const domains=new Set(['com','ca','co.uk','com.au','de','fr','it','es','in','co.jp','com.mx','com.br','nl','sa','sg','ae','be','com.tr','pl','se','ie','co.za','eg'].map(t=>'amazon.'+t));
  function amazonProduct(input){
    const raw=String(input||'').trim();
    let host='amazon.com',asin=raw;
    if(!/^[A-Z0-9]{10}$/i.test(raw)){
      let url;
      try {url=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw)}catch{return null}
      host=url.hostname.toLowerCase().replace(/^(www|m|smile)\./,'');
      if(!domains.has(host)||url.port||url.username||url.password)return null;
      const found=url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|product|exec\/obidos\/ASIN)\/([a-z0-9]{10})(?:\/|$)/i);
      if(!found)return null;
      asin=found[1];
    }
    asin=asin.toUpperCase();
    return {id:asin,url:`https://www.${host}/dp/${asin}`};
  }
  const brands={ebay:'eBay',amazon:'Amazon'};
  const refNames={ebay:'item ID',amazon:'ASIN'};
  const brand=key=>byId('sl-'+key).innerHTML;
  const feedbackGlyph=type=>`<span class="sl-icon-stack">${icon(type)}${icon('tick')}</span>`;
  function link(key,ref){
    const name=key==='ebay'?'eBay':'Amazon';
    const label=key==='ebay'?'item ID':'ASIN';
    const logo=`<span class="od-logo">${brand(key)}</span>`;
    if(!ref&&key==='ebay')return '';
    if(!ref)return `<div class="sl-tile od-ref sl-absent" role="group" aria-label="Amazon link missing">
      <div class="od-brandline">${logo}<span class="od-unlinked">Not linked</span></div>
      <div class="od-empty-id">Amazon ASIN unavailable</div>
      <button class="sl-add" type="button" aria-label="Add Amazon link" aria-haspopup="dialog">${icon('plus',16)}Add link</button>
    </div>`;
    const arrow='<svg class="receipt-launch" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55" aria-hidden="true"><path d="M6 3H3.7A1.7 1.7 0 0 0 2 4.7v7.6A1.7 1.7 0 0 0 3.7 14h7.6a1.7 1.7 0 0 0 1.7-1.7V10M9 2h5v5M14 2 7 9"/></svg>';
    return `<div class="sl-tile od-ref receipt-ref" role="group" aria-label="${name} product" data-market="${key}">
      <a class="sl-out od-brandline receipt-link" href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open on ${name}, product ${esc(ref.id)}, in a new tab">
        ${logo}
        <span class="receipt-open"><span>Open on ${name}</span>${arrow}</span>
      </a>
      <button type="button" class="sl-copy-id" data-kind="id" aria-label="Copy ${name} ${label} ${esc(ref.id)}" data-hint="Copy ${label}">
        <span class="od-label">${key==='ebay'?'Item ID':'ASIN'}</span>
        <span class="sl-id">${esc(ref.id)}</span>${feedbackGlyph('copy')}
      </button>
      <button type="button" class="sl-copy-link" data-kind="link" aria-label="Copy ${name} link" data-hint="Copy ${name} link">${feedbackGlyph('chain')}<span class="sl-copy-word" aria-hidden="true">Copy link</span></button>
    </div>`;
  }
  function ebayProduct(id,sandbox){
    if(!/^\d+$/.test(id))return null;
    return {id:String(id),url:(sandbox?'https://www.sandbox.ebay.com':'https://www.ebay.com')+'/itm/'+id};
  }

  const previewLinks=new Map();
  let current,links,backTo,feedbackTimer,copyTurn=0;
  function draw(){
    clearCopy();
    ++copyTurn;
    links.innerHTML=link('ebay',current.ebay)+link('amazon',current.amazon);
  }
  function setProduct(item,asin,title,api){
    const heading=document.querySelector('.markets h2'),text=heading.querySelector('span');
    if(text.textContent!==title){
      text.textContent=title;
      sizeTitle(heading);
    }
    const sandbox=api?.environment==='sandbox';
    const key=JSON.stringify([api?.store??null,sandbox,item]);
    const ebay=ebayProduct(item,sandbox);
    const save=!sandbox&&!api?.readOnly&&api?.saveSupplier;
    const amazon=amazonProduct(asin)||(!save?previewLinks.get(key):null);
    const changed=current?.key!==key||current?.amazon?.url!==amazon?.url;
    current={key,ebay,amazon,save};
    if(changed){
      clearTimeout(feedbackTimer);
      byId('sl-feedback').classList.remove('sl-visible');
      draw();
    }
  }
  let last=null;
  function clearCopy(){
    if(!last)return;
    const {button,status,timer}=last;
    clearTimeout(timer);
    button.classList.remove('sl-copied');
    if(status.dataset.inline==='yes'){
      status.textContent='';
      delete status.dataset.inline;
    }
    last=null;
  }
  function copied(button,status,message){
    clearCopy();
    button.classList.add('sl-copied');
    // Keep the visible feedback on the control and the accessible description
    // in the existing live region. A failed write never reaches this function.
    status.classList.remove('sl-visible');
    status.dataset.inline='yes';
    status.textContent=message;
    last={button,status,timer:setTimeout(clearCopy,1500)};
  }
  function manual(value){
    const field=byId('sl-manual-value'),dialog=byId('sl-manual');
    field.value=value;dialog.showModal();field.focus();field.select();
  }
  function announce(message){
    const status=byId('sl-feedback');
    clearTimeout(feedbackTimer);
    status.textContent=message;
    status.classList.add('sl-visible');
    feedbackTimer=setTimeout(()=>{status.classList.remove('sl-visible')},1650);
  }
  async function copy(button){
    const tile=button.closest('[data-market]'),key=tile.dataset.market;
    const isLink=button.dataset.kind==='link';
    const text=isLink?tile.querySelector('a').href:tile.querySelector('.sl-id').textContent;
    const turn=++copyTurn;
    let ok=false;
    try {await navigator.clipboard.writeText(text);ok=true}
    catch {
      const input=document.createElement('textarea');
      input.value=text;input.style.cssText='position:fixed;top:0;left:-10000px;opacity:0';
      document.body.append(input);input.select();
      try{ok=document.execCommand('copy')}catch{}
      input.remove();button.focus({preventScroll:true});
    }
    if(!button.isConnected||turn!==copyTurn)return;
    if(!ok)return manual(text);
    clearTimeout(feedbackTimer);
    copied(button,byId('sl-feedback'),brands[key]+' '+(isLink?'link':refNames[key])+' copied');
  }
  function addLink(button){
    backTo=button;
    const d=byId('sl-editor');
    byId('sl-input').value='';
    byId('sl-error').hidden=true;
    byId('sl-match').hidden=true;
    byId('sl-explainer').textContent=current.save?
      'Save the Amazon product for this listing in Sourcefy. This will not change the eBay listing.':
      'This link stays in this preview until you leave the page.';
    d.showModal();
    byId('sl-input').focus();
  }
  function bindEditor(){
    const d=byId('sl-editor'),field=byId('sl-input'),match=byId('sl-match'),check=byId('sl-check'),error=byId('sl-error');
    function validate(force){
      const found=amazonProduct(field.value);
      field.setAttribute('aria-invalid',String(force&&!found));
      error.hidden=!force||Boolean(found);
      if(!error.hidden)error.textContent='Enter a 10-character ASIN or the full Amazon product URL.';
      match.hidden=!found;
      if(found){byId('sl-id').textContent=found.id;check.href=found.url}
      else check.removeAttribute('href');
      return found;
    }
    field.addEventListener('input',()=>validate(false));
    byId('sl-cancel').addEventListener('click',()=>d.close());
    d.addEventListener('close',()=>{
      field.removeAttribute('aria-invalid');
      backTo?.focus({preventScroll:true});
    });
    const submit=byId('sl-submit'),cancel=byId('sl-cancel');
    d.addEventListener('cancel',event=>{if(submit.disabled)event.preventDefault()});
    d.querySelector('form').addEventListener('submit',async event=>{
      event.preventDefault();
      if(submit.disabled)return;
      const link=validate(true),listing=current;
      if(!link){field.focus();return}
      if(listing.save&&new URL(link.url).hostname!=='www.amazon.com'){
        error.textContent='Use an Amazon.com product URL or ASIN for this US store.';
        error.hidden=false;field.focus();return;
      }
      try{
        field.disabled=cancel.disabled=submit.disabled=true;
        submit.textContent='Adding…';
        if(listing.save)await listing.save(listing.ebay.id,link.id);
        else previewLinks.set(listing.key,link);
        if(listing!==current||!d.open)return;
        current.amazon=link;
        draw();
        backTo=links.querySelector('[data-market="amazon"] a');
        d.close();
        const status=byId('sl-feedback');
        clearTimeout(feedbackTimer);status.removeAttribute('data-inline');
        announce('Amazon link added');
      }catch{
        error.textContent='Link not saved. Refresh to check the current listing and try again.';
        error.hidden=false;
      }finally{
        field.disabled=cancel.disabled=submit.disabled=false;
        submit.textContent='Add link';
      }
    });
    for(const dlg of [d,byId('sl-manual')]){
      let outside=false;
      const onBackdrop=ev=>{const r=dlg.getBoundingClientRect();return ev.target===dlg&&(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)};
      dlg.addEventListener('pointerdown',e=>{outside=onBackdrop(e)});
      dlg.addEventListener('click',e=>{if(!submit.disabled&&outside&&onBackdrop(e))dlg.close();outside=false});
    }
  }

  function init(){
    links=document.querySelector('.sl-links');
    links.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button)return;
      if(button.classList.contains('sl-add'))addLink(button);
      else if(button.dataset.kind)copy(button);
    });
    const article=document.querySelector('.layout>article');
    bindLedger(article);
    bindLayout(article);
    bindEditor();
  }
  return {init,setProduct,ledger,model,amazonProduct,ebayProduct};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=OfferDetails;
