'use strict';
const OfferDecision=(()=>{
  const M=ResponseModel,usd=CostModel.money;
  const node=s=>document.querySelector(s);
  const dialog=()=>dlg;
  function listing(){
    if(!live)return sampleListing;
    const x=buyers[idx].raw;
    return {listPrice:+x.current>0?cent(x.current):null,currency:x.currency,
      available:x.available!=null&&x.available!==''&&Number.isSafeInteger(+x.available)&&+x.available>=0?+x.available:null,
      listedAt:x.listedAt,checking:!x.checked&&!x.error};
  }
  const qty=n=>n+(n===1?' item':' items');
  const displayDate=(time,opts)=>new Date(time).toLocaleString('en-US',opts);
  const exact=t=>displayDate(t,{month:'short',day:'numeric',year:'numeric'});
  const timeText=t=>displayDate(t,{hour:'numeric',minute:'2-digit'});
  const labelDate=t=>{
    const today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);
    const day=exact(t)===exact(today)?'Today':exact(t)===exact(yesterday)?'Yesterday':displayDate(t,{month:'short',day:'numeric'});
    return day+', '+timeText(t);
  };
  const paths={
    accept:'<path d="m4.3 12.4 5.1 5L19.8 6.9"/>',
    counter:'<path d="M9.5 17H7l-4 3.3V6.6A2.6 2.6 0 0 1 5.6 4h12.8A2.6 2.6 0 0 1 21 6.6V9M7.5 8.4h8M7.5 12h3"/><path d="m13.7 17.6 5.9-5.9 2.2 2.2-5.9 5.9-2.9.7z"/>',
    decline:'<circle cx="12" cy="12" r="8.6"/><path d="M6 6l12 12"/>',
    tag:'<path d="M3.5 5.2c0-1 1-1.7 1.9-1.7h6.2c.8 0 1.2.3 1.8.9l7 7a2 2 0 0 1 0 2.8l-6.1 6a2 2 0 0 1-2.8 0l-7.2-7.1c-.5-.5-.8-1.1-.8-1.8Z"/><circle cx="8.3" cy="8.3" r="1.2"/>',
    stock:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3.5 7l8.5 5 8.5-5M12 12v10M7.5 4.5l9 5"/>',
    bag:'<path d="M5.3 7h13.4l1.4 12.2a1.5 1.5 0 0 1-1.5 1.7H5.4a1.5 1.5 0 0 1-1.5-1.7ZM8.5 9.8V6.2a3.5 3.5 0 1 1 7 0v3.6"/>',
    listed:'<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M7.5 3v4m9-4v4M4 10h16M8 14h3m2 0h2m-7 3h3"/>',
    replay:'<path d="M3.6 3.9v5.5h5.5M4 9.1a8.5 8.5 0 1 1 .4 6.4"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pending:'<path d="M5 18H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 3z"/><path d="M7 9h10M7 13h6"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.2"/>',
    more:'<path d="m6.8 9.5 5.2 5.2 5.2-5.2"/>'
  };
  const icon=(name,size=18)=>`<svg class="dc-icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  const actionNames=['Accept offer','Make a counteroffer','Decline offer'];
  let current=null,snapshots=new WeakMap(),replayID=0,showingAll=false,lastBuyer=null;
  const announce=message=>{node('#decision-announcement').textContent=message};
  function beforeRender(){
    clearInterval(replayID);replayID=0;
    OfferSequence.stopExpansion();
    const buyer=buyers[idx],key=live?api.store+':'+buyer.raw.item+':'+buyer.raw.id:buyer;
    if(lastBuyer!==key)showingAll=false;
    lastBuyer=key;
    const dl=node('aside dl');
    dl.classList.add('dc-facts');
    dl.setAttribute('aria-label','Listing details');
    dl.innerHTML=OfferSequence.facts(listing(),cost,icon,usd,exact,offerNow()+(buyer.raw?.offset||0));
  }
  const actionButton=(i,disabled)=>`<button type="button" class="dc-btn dc-${M.names[i]}" data-respond="${i}" aria-haspopup="dialog"${disabled?' disabled':''}>${icon(M.names[i],18)}${actionNames[i]}</button>`;
  const kind=label=>/accepted/i.test(label)?'accept':/declin/i.test(label)?'decline':/counter/i.test(label)?'counter':'pending';
  function eventRow(event,b,index){
    return OfferSequence.row(event,b,index,{safe,icon,usd,labelDate,stamp,qty});
  }
  function eventsMarkup(b,events=b.events){
    return OfferSequence.history(b,events,showingAll,eventRow,icon);
  }
  function historyPanel(b){
    return `<section class="history dc-history" aria-labelledby="dc-history-name">
      <div class="dc-hist-head"><h2 id="dc-history-name">Offer history</h2><span class="dc-count">${b.events.length}</span>
      ${b.events.length>1?`<button type="button" data-replay class="dc-text">${icon('replay',16)}Replay</button>`:''}</div>
      <div class="dc-history-content">${eventsMarkup(b)}</div>
    </section>`;
  }
  function replayTimeline(btn){
    const b=buyers[idx],el=node('.dc-history-content');
    OfferSequence.stopExpansion();
    const restore=()=>{
      clearInterval(replayID);replayID=0;
      el.innerHTML=eventsMarkup(b);btn.innerHTML=icon('replay',16)+'Replay';
    };
    if(replayID){restore();return}
    const all=b.events;
    let count=1;
    btn.textContent='Show latest';
    const step=()=>{
      el.innerHTML=`<ol aria-label="Offer history replay">${all.slice(-count).map((e,i)=>eventRow(e,b,i)).join('')}</ol>`;
      if(count===all.length)restore();
      count++;
    };
    step();replayID=setInterval(step,850);
  }
  function outcome(b,view){
    const [label,price]=b.events[0];
    const total=price==null?'':' · '+usd(price*b.qty);
    const type=view.tone==='idle'?'clock':kind(label);
    const buyer=label.startsWith('Buyer');
    const message=type==='clock'?'This offer expired':type==='counter'?'Counteroffer sent'+total:
      type==='accept'?(buyer?'Buyer accepted':'Offer accepted')+total:
      type==='decline'?(buyer?'Buyer declined':'Offer declined')+total:safe(view.label);
    const detail=type==='clock'?'The response window has closed.':type==='counter'?'Waiting for '+b.name+' to reply.':
      type==='accept'?'Awaiting payment from '+b.name+'.':type==='decline'?'This offer is closed.':'Review this offer on eBay.';
    const controls=!live&&type==='counter'?`<div class="dc-play"><span>Simulate buyer reply</span>
      <div><button type="button" data-reply="accept">Accepts</button>
      ${price>b.price+1?'<button type="button" data-reply="revise">Counters again</button>':''}
      <button type="button" data-reply="decline">Declines</button></div></div>`:'';
    return `<footer class="dc-outcome" data-outcome-type="${type}"><div class="dc-state">
        <span class="dc-marker">${icon(type)}</span>
        <div class="dc-state-copy" tabindex="-1"><strong>${message}</strong><span>${detail}</span></div>
        ${live?'':`<button class="dc-text" type="button" data-retry>${icon('replay',16)}${type==='clock'?'Restart offer':'Try again'}</button>`}
      </div>${controls}</footer>`;
  }
  function review(b,reason){
    const sandboxApi=api?.environment==='sandbox';
    const host=sandboxApi?'www.sandbox.ebay.com':'www.ebay.com';
    const link=`<a target="_blank" rel="noopener noreferrer" href="https://${host}/bo/seller/showOffers/${encodeURIComponent(b.raw.item)}">Review on eBay${sandboxApi?' Sandbox':''}</a>`;
    return `<p class="dc-review" role="status">${reason==='Review this offer on eBay.'?'':safe(reason)+' '}${link}</p>`;
  }
  function section(b,view){
    const reason=live?M.eligibility(b,api):'';
    const actions=view.active?`<footer class="dc-actions" aria-label="Respond to the buyer">${[0,1,2].map(i=>actionButton(i,!!reason)).join('')}${reason?review(b,reason):''}</footer>`:outcome(b,view);
    return actions+historyPanel(b);
  }
  function revealAction(){
    const area=node('.dc-outcome,.dc-actions');
    if(!area)return;
    const rect=area.getBoundingClientRect();
    const header=node('.page-header')?.getBoundingClientRect().bottom||0;
    if(rect.top<Math.max(0,header)+12||rect.bottom>innerHeight-12)
      area.scrollIntoView({block:'center',behavior:'instant'});
  }
  function apply(b,update){
    if(live||!update?.event)return;
    if(!snapshots.has(b)){
      const events=b.events.slice(b.status===M.pending?0:1);
      snapshots.set(b,{price:b.price,end:b.end,status:M.pending,events});
    }
    M.apply(b,update);
    showingAll=false;
    render();
    const target=node('.dc-state-copy')||node('[data-respond="0"]');
    target?.focus({preventScroll:true});
    revealAction();
    announce(update.event[0]+'. '+usd(update.event[1]*b.qty)+' total.');
  }
  function retry(){
    if(live)return;
    const b=buyers[idx],initial=snapshots.get(b);
    if(initial){Object.assign(b,initial);snapshots.delete(b)}
    else if(b.status!==M.pending){
      b.events=b.events.slice(1);b.status=M.pending;
    }
    if(b.end<=offerNow()){
      const now=offerNow(),offset=now-b.events[0][2];
      b.end=now+86400000;
      for(const event of b.events)event[2]+=offset;
    }
    showingAll=false;render();node('[data-respond="0"]')?.focus({preventScroll:true});announce('Sample offer reopened.');
  }
  function profit(q){
    if(!q)return '<span class="dc-subtle">Enter a valid price to see the estimate.</span>';
    return `<div class="dc-est" data-key="${q.key}"><div><span>${q.title}</span>
      ${q.key==='unknown'?'<small>Add the Amazon price in Edit costs to see the estimate.</small>':
        `<small>${safe(q.margin)} margin</small>`}</div>
      <strong>${q.amount}</strong></div>`;
  }
  function counterMarkup(b,value){
    const list=listing().listPrice,{min,max,possible}=M.range(b,list),prices=M.presets(b,list);
    if(!list)return '<p class="dc-warning">Buy It Now price is unavailable. Review this listing on eBay.</p>';
    if(!possible)return '<p class="dc-warning">There is no price between this offer and Buy It Now.</p>';
    return `<div class="dc-editor">
      <div class="dc-field-header"><label for="dc-price"><span>Your </span>price per item</label><span>Buy It Now <b>${usd(list)}</b></span></div>
      <div class="dc-field"><div class="dc-money"><span aria-hidden="true">$</span><input id="dc-price" type="text" value="${safe(value)}" inputmode="decimal" autocomplete="off" maxlength="14" spellcheck="false" aria-label="Your price per item in dollars" aria-describedby="dc-range dc-error" placeholder="0.00"></div>
      <div class="dc-presets" aria-label="Suggested prices">${prices.map(n=>`<button type="button" data-cents="${n}" aria-pressed="false">${usd(n)}</button>`).join('')}</div></div>
      <p class="dc-hint" id="dc-range">Enter ${usd(min)} to ${usd(max)} per item.</p>
      <p id="dc-error" role="alert" hidden></p>
      <div class="dc-counter-preview" aria-live="polite" aria-atomic="true"></div>
    </div>`;
  }
  function dialogContent(type,b,price){
    const total=usd(b.price*b.qty);
    const heading=type==='counter'?'Make a counteroffer':(type==='accept'?'Accept ':'Decline ')+total+'?';
    const explanation=type==='counter'?'Set your price for '+b.name+'.':
      type==='accept'?b.name+' will be asked to pay for '+(b.qty===1?'this item.':'these items.'):'This ends the current offer. Your listing stays available.';
    const item=qty(b.qty)+(b.qty>1?' at '+usd(b.price)+'&nbsp;each':'');
    const timer=offerView(b);
    const content=type==='counter'?counterMarkup(b,price):
      type==='accept'?profit(M.quote(b.price,b,costValues())):'';
    const button={accept:'Accept offer',decline:'Decline offer',counter:'Send counteroffer'}[type];
    return `<form novalidate>
      <div class="dc-dialog-head">
        <h2 id="decision-title" tabindex="-1">${heading}</h2>
        <div class="dc-time" ${['soon','last'].includes(timer.tone)?'':'hidden'}>${SourcefyOfferClock.markup(timer,true)}</div>
      </div>
      <p id="decision-summary">${explanation}</p>
      <div class="dc-item">
        <img alt="" width="52" height="52">
        <div><strong>${safe(node('.markets h2').textContent)}</strong>
        <span>${b.name} · ${item}</span></div>
        <div><span>${b.qty===1?'Buyer’s offer':'Total offer'}</span><strong>${total}</strong></div>
      </div>
      ${content}
      <p class="dc-expired" role="alert" hidden></p>
      <div class="dc-commands"><button type="button" data-cancel class="dc-btn">Cancel</button>
        <button type="submit" data-submit class="dc-btn">${button}</button></div>
      <div class="dc-notice">${icon('info',15)}<span>${!live?'Nothing is sent to eBay.':api.environment==='sandbox'?'This sends a real response to eBay Sandbox only. No production offer is changed.':'This sends a real response to eBay.'}</span></div>
    </form>`;
  }
  function refreshCounter(){
    const s=current,box=dialog(),field=box.querySelector('input');
    if(!s||s.sending||s.failed||s.type!=='counter'||!field)return;
    const result=M.parse(field.value,s.b,listing().listPrice);
    const error=box.querySelector('#dc-error'),hint=box.querySelector('#dc-range');
    const bad=Boolean(result.error);
    field.setAttribute('aria-invalid',String(bad));
    hint.hidden=bad;error.hidden=!bad;
    if(error.textContent!==(result.error||''))error.textContent=result.error||'';
    for(const btn of box.querySelectorAll('[data-cents]'))btn.setAttribute('aria-pressed',String(+btn.dataset.cents===result.value));
    box.querySelector('[data-submit]').disabled=bad||s.expired;
    const quote=bad?null:M.quote(result.value,s.b,costValues());
    box.querySelector('.dc-counter-preview').innerHTML=`<div class="dc-counter-total"><span>Counteroffer total</span><strong>${usd(quote?.gross)}</strong></div>${profit(quote)}`;
  }
  function close(){
    const d=dialog();
    if(!d.open||current?.sending)return;
    const expired=current?.expired,action=M.names.indexOf(current?.type);
    current=null;d.close();
    delete document.documentElement.dataset.responding;
    if(pendingStore){
      const update=pendingStore;pendingStore=null;
      window.showStore(...update);
    }
    if(expired)node('[data-retry]')?.focus({preventScroll:true});
    if(!document.activeElement||document.activeElement===document.body)
      node('[data-respond="'+action+'"]')?.focus({preventScroll:true});
  }
  function open(i,keyboard=false){
    const d=dialog(),b=buyers[idx],type=M.names[i];
    if(!type||d.open||!M.open(b,offerNow())||mode===3||document.querySelector('dialog[open]')||CostEditor.opened)return;
    if(live&&M.eligibility(b,api))return;
    clearInterval(replayID);
    if(replayID){
      node('.dc-history-content').innerHTML=eventsMarkup(b);
      node('[data-replay]').innerHTML=icon('replay',16)+'Replay';
      replayID=0;
    }
    const range=M.presets(b,listing().listPrice);
    const price=((range[Math.floor(range.length/2)]||0)/100).toFixed(2);
    current={b,type,expired:false,sending:false,failed:false};
    revealAction();
    d.dataset.type=type;
    d.dataset.keyboard=String(keyboard);
    d.innerHTML=dialogContent(type,b,price);
    const photo=node('#photo img'),image=d.querySelector('img');
    if(!photo.hidden&&photo.src)image.src=photo.src;
    else {image.hidden=true;image.parentElement.classList.add('no-photo')}
    if(type==='counter'){
      if(!d.querySelector('input'))d.querySelector('[data-submit]').disabled=true;
      else refreshCounter();
    }
    document.documentElement.dataset.responding='true';
    d.showModal();
    d.scrollTop=0;
    const input=d.querySelector('input');
    if(input&&matchMedia('(pointer:fine)').matches){input.focus({preventScroll:true});input.select()}
    else d.querySelector('h2').focus({preventScroll:true});
  }
  async function submit(e){
    e.preventDefault();
    const s=current;
    if(!s||s.expired||s.sending||s.failed||s.b!==buyers[idx])return;
    const {b,type}=s;
    const result=M.decide(b,type,dialog().querySelector('input')?.value,listing().listPrice,offerNow());
    if(result.error){
      if(!M.open(b,offerNow())){refreshClocks();expire(b)}
      else {refreshCounter();dialog().querySelector('input')?.focus()}
      return;
    }
    if(!live){close();apply(b,result);return}
    const bridge=api,decision=['Accept','Counter','Decline'][M.names.indexOf(type)];
    const counter=type==='counter'?result.event[1]:null;
    const d=dialog(),submit=d.querySelector('[data-submit]');
    s.sending=true;
    d.querySelectorAll('button,input').forEach(el=>el.disabled=true);
    submit.textContent='Checking eBay…';
    try{
      const reason=M.eligibility(b,bridge);
      if(reason||pendingStore)throw Error(reason||'Offer changed. Refresh and review again.');
      const response=await bridge.send(b.raw.id,decision,counter);
      if(response?.confirmed!==true)throw Error('Unconfirmed. Check eBay before retrying.');
      if(s!==current||!d.isConnected)return;
      s.sending=false;
      pendingStore=null;
      close();
      bridge.done(b.raw.id,decision,{decision,counter,at:response.now||offerNow()+(b.raw.offset||0)});
    }catch(err){
      if(s!==current)return;
      s.sending=false;s.failed=true;
      submit.textContent='Not confirmed';
      stopForm(err.message||'Check eBay before retrying.');
    }
  }
  function tick(view){
    if(!current)return;
    const time=dialog().querySelector('.dc-time');
    time.hidden=!['soon','last'].includes(view.tone);
    if(!time.hidden)SourcefyOfferClock.paint(time.querySelector('.sf-offer-clock'),view);
    if(!view.active)expire(current.b);
  }
  function expire(b){
    const action=node('.dc-actions');
    if(action){
      node('.dc-review')?.remove();
      action.outerHTML=outcome(b,offerView(b));
    }
    if(!current||current.b!==b||current.expired||current.sending||current.failed)return;
    current.expired=true;
    stopForm('Offer expired. No response was sent.');
  }
  function stopForm(message){
    const d=dialog(),alert=d.querySelector('.dc-expired');
    d.querySelectorAll('[data-submit],input,[data-cents]').forEach(el=>el.disabled=true);
    alert.hidden=false;alert.textContent=message;
    d.querySelector('[data-cancel]').disabled=false;
    const cancel=d.querySelector('[data-cancel]');
    cancel.textContent='Close';cancel.focus({preventScroll:true});
    if(cancel.getBoundingClientRect().bottom>d.getBoundingClientRect().bottom)
      d.scrollTop=d.scrollHeight;
  }
  function init(){
    let down=false;
    const d=dialog();
    d.addEventListener('submit',submit);
    d.addEventListener('cancel',e=>{e.preventDefault();close()});
    d.addEventListener('input',refreshCounter);
    d.addEventListener('keydown',()=>{d.dataset.keyboard='true'});
    d.addEventListener('pointerdown',e=>{
      down=e.target===d;
      d.dataset.keyboard='false';
    });
    d.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(down&&e.target===d||btn?.hasAttribute('data-cancel')){close();return}
      down=false;
      if(btn?.hasAttribute('data-cents')){
        const field=d.querySelector('input');
        field.value=(Number(btn.dataset.cents)/100).toFixed(2);
        refreshCounter();
      }
    });
    node('.layout').addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(!btn||btn.disabled)return;
      if(btn.dataset.respond!==undefined)return open(Number(btn.dataset.respond),e.detail===0);
      if(btn.hasAttribute('data-add-price'))return edit();
      if(btn.hasAttribute('data-retry'))return retry();
      if(btn.hasAttribute('data-replay'))return replayTimeline(btn);
      const b=buyers[idx];
      if(!live&&btn.dataset.reply)return apply(b,M.reply(b,btn.dataset.reply,offerNow()));
      if(btn.hasAttribute('data-earlier')){
        showingAll=!showingAll;
        OfferSequence.toggle(btn,showingAll,e.detail===0);
      }
    });
  }
  return {beforeRender,section,tick,expire,init};
})();
