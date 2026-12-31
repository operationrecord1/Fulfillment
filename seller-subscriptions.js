(function(root){
  'use strict';
  const model=root.StorePlans;
  const {plans,byId,estimate,termName,nextMonth,dayBefore,priceFor,changeType,quote}=model;
  const chargesUrl='https://www.ebay.com/mes/transactionlist?sh=true';
  const termsUrl='https://pages.ebay.com/stores/subscriptionterms.html';
  const ratesUrl='https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4809';
  const labels={upgrade:'Review upgrade',downgrade:'Review downgrade',subscribe:'Review subscription',monthly:'Switch to monthly',yearly:'Switch to yearly'};
  const feeLabels={EBAY_STORE_SUBSCRIPTION_FEE:'Store subscription',STORE_SUBSCRIPTION_EARLY_TERMINATION_FEE:'Early termination',OTHER_FEES:'Other fees'};
  function mount({view,source,current,redraw,planInfo,planManage,planList,planReviewUrl,esc,external,formatted,usd,money,icon,route,labelDate,stamp,loading,errorNotice,reveal}){
    const simulation=source.simulation;
    const sandbox=!!simulation;
    const state=simulation?.read();
    const fmt=c=>usd(c/100);
    const title=sub=>sub?byId(sub.id).name+' Store':'No Store subscription';
    const link=(label,url,cls)=>sandbox?'':external(label,url,cls);
    const when=iso=>labelDate(iso)+' · '+stamp(iso);
    const shell=view.ownerDocument.createElement('div');
    shell.className='sh-subscriptions';
    view.replaceChildren(shell);
    shell.innerHTML=loading('Checking subscription…');
    const find=selector=>shell.querySelector(selector);
    const actions=selector=>Array.from(shell.querySelectorAll(selector));
    let choice='annual',volume=state?.volume??1000,live,verified=false,plan,info,dialog,lastFocus;
    const active=()=>sandbox?state.active:plan?{id:plan.id,term:info.monthly?'monthly':info.yearly?'annual':null}:null;
    const pending=state?.pending;
    let stop=false;
    const present=()=>!stop&&current();
    source.subscription().then(data=>{if(present())draw(data);},e=>{if(present())draw(null,e);});
    return ()=>{stop=true;if(dialog?.open)dialog.close();};
    function termSwitch(group,term){
      return `<div class="sh-switch sh-cycle" role="group" aria-label="${group}" data-selected="${term}">
        <i aria-hidden="true"></i>${['annual','monthly'].map(k=>`<button type="button" data-term="${k}" aria-pressed="${k===term}">${termName(k)}</button>`).join('')}
      </div>`;
    }
    function bindCycle(control,change){
      const buttons=Array.from(control.querySelectorAll('button'));
      for(const button of buttons){
        button.onclick=()=>{
          const value=button.dataset.term;
          if(value===control.dataset.selected)return;
          control.dataset.selected=value;
          for(const option of buttons)option.setAttribute('aria-pressed',String(option===button));
          change(value);
        };
        button.onkeydown=e=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
          e.preventDefault();
          const target=buttons[e.key==='Home'?0:e.key==='End'?1:1-buttons.indexOf(button)];
          target.focus({preventScroll:true});target.click();
        };
      }
    }
    function draw(data,error){
      live=data;
      info=planInfo(data);
      plan=info.plan;
      verified=!!(plan&&(info.yearly||info.monthly)&&info.price!=null);
      const noPlan=data?.subscribed===false;
      choice=info.monthly?'monthly':'annual';
      const activeName=esc(plan||noPlan?info.label:'Plan unavailable');
      const summary=verified?usd(info.price)+'/mo · '+termName(choice)+(sandbox?'':' · US base rate'):
        noPlan?'Choose a plan below':'Check on eBay';
      let selected=verified?plan:null;
      // Changing the comparison and calculator is local. Only review can start a change.
      shell.innerHTML=`<div class="sh-row sh-sub-heading">
          <div class="sh-title-group">
            <a data-tab="store" class="sh-back" aria-label="Store overview" title="Store overview" href="${route('store')}">${icon('left')}</a>
            <h2>Manage subscriptions</h2>
          </div>
          ${sandbox?'':'<a class="sh-try" href="#workspace/sandbox/seller-hub/subscriptions">Try in Sandbox</a>'}
        </div>
        ${error?errorNotice(error):!verified&&!noPlan?'<p class="sh-notice" role="alert">Check your current plan and billing term on eBay before making a change.</p>':''}
        <button type="button" class="sh-active-sub" data-bill aria-label="Billing details · ${activeName} · ${esc(summary)}">
          <span class="sh-store-icon">${icon('store')}</span>
          <span class="sh-account-copy"><span class="sh-product-title"><strong>${activeName}</strong>${verified?'<span class="sh-active-flag">Active</span>':''}</span>
            <span class="sh-account-rate">${esc(summary)}</span>
          </span>
          <span class="sh-billing-link"><span>Billing details</span>${icon('right')}</span>
        </button>
        ${pending?pendingView():''}
        <div class="sh-row sh-plan-heading">
          <h2>Store plans</h2>
          <button class="sh-cost-toggle" type="button" aria-expanded="false" data-cost-toggle>${icon('calculator')} Estimate costs</button>
          ${termSwitch('Compare billing terms',choice)}
        </div>
        <section class="sh-cost-tools" hidden aria-label="Estimate listing costs">
          <div class="sh-calc">
            <label>Fixed-price insertions per month
              <input type="number" min="0" max="10000000" step="1" value="${volume}" inputmode="numeric" required data-volume></label>
            <input type="range" min="0" max="1000" step="1" data-slider aria-label="Monthly insertion estimate">
          </div>
          <div class="sh-estimate" role="status"></div>
        </section>
        <div class="sh-plans" role="group" aria-label="Store plans">${plans.map(p=>`
          <button class="sh-plan" type="button" data-plan="${p.id}" aria-pressed="false">
            <span class="sh-tier"><strong>${p.name}</strong><span class="sh-radio">${icon('check')}</span></span>
            <span class="sh-price"><strong></strong><span>/mo</span></span>
            <span class="sh-allowance">${formatted(p.limit)} insertions</span>
            <span class="sh-extra" hidden></span>
          </button>`).join('')}
          <div class="sh-decision" hidden>
            <div class="sh-delta" aria-live="polite" aria-atomic="true"></div>
            <div class="sh-decision-buttons"><button type="button" class="sh-button" data-clear-plan>Reset choice</button>
              <button type="button" class="sh-button sh-primary" data-review>Review change</button></div>
          </div>
        </div>
        <details class="sh-more" hidden><summary>How costs are calculated ${icon('down')}</summary>
          <p>Monthly base rate plus extra fixed-price insertions, including renewals and relists. Starter shares its 250 insertions across listing formats.</p>
          <p>US estimates exclude taxes, promotions, category bonuses, final value fees and add-ons. Both terms are billed monthly.</p>
          ${sandbox?'':`<div class="sh-sub-links">${link('US Store fees',ratesUrl)}${link('Store terms',termsUrl)}${link('Compare on eBay',planList)}</div>`}
        </details>
        <dialog class="sh-dialog" aria-labelledby="sh-dialog-title"></dialog>`;
      dialog=find('.sh-dialog');
      dialog.onclose=()=>{if(present())lastFocus?.focus({preventScroll:true});};
      find('[data-bill]').onclick=showBilling;
      if(pending){
        find('[data-open-pending]').onclick=showPending;
        find('[data-undo]').onclick=()=>commit({type:'undo'},'Scheduled change removed.');
      }
      const cycle=find('.sh-cycle'),cards=actions('[data-plan]'),panel=find('.sh-decision');
      const tools=find('.sh-cost-tools'),toggle=find('[data-cost-toggle]'),number=find('[data-volume]'),slider=find('[data-slider]');
      function chooseTerm(value){
        choice=value;
        if(selected?.[choice]==null)selected=null;
        if(!selected&&verified&&plan[choice]!=null)selected=plan;
        paint('term');
      }
      bindCycle(cycle,chooseTerm);
      const resetChoice=()=>{
        selected=verified?plan:null;
        const term=verified?active().term:choice;
        if(term!==choice)cycle.querySelector(`[data-term="${term}"]`).click();
        else paint('choice');
        (cards.find(b=>b.getAttribute('aria-pressed')==='true')||cards[0]).focus({preventScroll:true});
      };
      find('[data-clear-plan]').onclick=resetChoice;
      find('[data-review]').onclick=()=>{
        if(pending)return showPending();
        if(selected&&selected[choice]!=null)review(selected,choice);
      };
      for(const card of cards){
        const target=byId(card.dataset.plan);
        card.onclick=()=>{
          if(selected===target){
            if(verified&&plan===target&&active().term===choice)showBilling();
            else if(pending)showPending();
            else review(target,choice);
            return;
          }
          selected=target;
          paint('choice');
        };
        card.onkeydown=e=>{
          const enabled=cards.filter(b=>!b.disabled);
          const index=enabled.indexOf(card);
          if(e.key==='Escape'){e.preventDefault();resetChoice();return;}
          const next={ArrowLeft:index-1,ArrowUp:index-1,ArrowRight:index+1,ArrowDown:index+1,Home:0,End:enabled.length-1}[e.key];
          if(next==null)return;
          e.preventDefault();
          const target=enabled[(next+enabled.length)%enabled.length];
          target.focus();
          selected=byId(target.dataset.plan);paint('choice');
        };
      }
      // Scale the slider by plan thresholds so the small tiers are easy to reach.
      const stops=[0,...plans.map(p=>p.limit),200000];
      function atPosition(value){
        const pos=(stops.length-1)*value/1000;
        const i=Math.min(stops.length-2,Math.floor(pos));
        const q=stops[i]+(pos-i)*(stops[i+1]-stops[i]);
        const step=[5,10,50,100,500,1000][i];
        return Math.round(q/step)*step;
      }
      function matchSlider(){
        const index=stops.findIndex(n=>n>=volume);
        const position=index===-1?stops.length-1:index===0?0:index-1+(volume-stops[index-1])/(stops[index]-stops[index-1]);
        slider.value=String(Math.round(1000*position/(stops.length-1)));
        slider.setAttribute('aria-valuetext',formatted(Math.min(volume,stops.at(-1)))+' insertions');
      }
      toggle.onclick=()=>{
        tools.hidden=!tools.hidden;
        toggle.setAttribute('aria-expanded',String(!tools.hidden));
        find('.sh-more').hidden=tools.hidden;
        if(!tools.hidden){number.value=volume;matchSlider();reveal([tools]);}
        paint('cost');
      };
      number.oninput=()=>{
        if(number.validity.valid){
          volume=number.valueAsNumber;matchSlider();
          simulation?.send({type:'volume',value:volume});
        }
        paint('cost');
      };
      slider.oninput=()=>{
        volume=atPosition(slider.valueAsNumber);
        number.value=volume;
        slider.setAttribute('aria-valuetext',formatted(volume)+' insertions');
        paint('cost');
      };
      slider.onchange=()=>simulation?.send({type:'volume',value:volume});
      function paint(reason){
        const estimating=!tools.hidden&&number.validity.valid;
        const costs=plans.map(p=>estimating?estimate(p,choice,volume):null);
        const lowest=Math.min(...costs.filter(Boolean).map(a=>a.total));
        const cheapest=plans.filter((p,i)=>costs[i]?.total===lowest);
        const estimateBox=find('.sh-estimate');
        if(!tools.hidden)estimateBox.textContent=!estimating?'Enter a whole number from 0 to 10,000,000.':
          cheapest.map(p=>p.name).join(' and ')+' · Lowest estimate at '+fmt(lowest)+'/mo';
        cards.forEach((b,i)=>{
          const p=plans[i],a=costs[i],unavailable=p[choice]==null;
          const pressed=p===selected;
          const price=b.querySelector('.sh-price');
          const label=b.querySelector('.sh-extra');
          const rate=unavailable?'Yearly only':a?fmt(a.total):usd(p[choice]);
          const numeric=price.querySelector('strong');
          if(numeric.textContent!==rate)numeric.textContent=rate;
          b.disabled=unavailable;
          b.setAttribute('aria-pressed',String(pressed));
          b.classList.toggle('sh-low',!!a&&a.total===lowest);
          b.setAttribute('aria-label',p.name+' Store, '+(unavailable?'Yearly only':termName(choice)+', '+(a?'estimated ':'')+rate+' per month')+
            ', '+formatted(p.limit)+' fixed-price insertions per month'+(p===plan&&verified&&choice===active().term?', current plan, billing details':''));
          label.hidden=!a;
          label.textContent=a?(a.extra?fmt(a.overage)+' extra':'No overage'):'';
        });
        if(reason==='term')reveal(cards.filter(b=>!b.disabled).map(b=>b.querySelector('.sh-price strong')),choice==='monthly'?5:-5);
        if(reason==='choice'&&selected)reveal([cards[plans.indexOf(selected)].querySelector('.sh-radio svg')],-3);
        const unchanged=verified&&selected===plan&&choice===active().term;
        const wasHidden=panel.hidden;
        panel.hidden=!selected||unchanged;
        if(panel.hidden)return;
        const anchor=cards[plans.indexOf(selected)];
        if(panel.previousElementSibling!==anchor)anchor.after(panel);
        const change=verified?Math.round((selected[choice]-info.price)*100):0;
        const delta=verified?selected.limit-plan.limit:0;
        const details=[];
        if(estimating){
          const a=costs[plans.indexOf(selected)];
          details.push(usd(selected[choice])+' base + '+fmt(a.overage)+' extra');
        }else{
          if(change)details.push(fmt(Math.abs(change))+(change>0?' more':' less')+' per month');
          if(delta)details.push(formatted(Math.abs(delta))+(delta>0?' more':' fewer')+' insertions');
          if(!details.length)details.push(usd(selected[choice])+'/mo');
        }
        find('.sh-delta').innerHTML=`<strong>${selected.name} · ${termName(choice)}</strong><span>${details.join(' · ')}</span>`;
        find('[data-review]').textContent=pending?'View scheduled change':verified&&selected===plan?'Change to '+termName(choice).toLowerCase():noPlan?'Review plan':'Review change';
        if(reason==='choice'&&panel.offsetWidth){
          panel.scrollIntoView({block:'nearest',inline:'nearest'});
        }
        if(reason!=='cost')reveal([wasHidden?panel:find('.sh-delta')]);
      }
      paint();
    }
    function pendingView(){
      const next=pending.target;
      return `<div class="sh-pending" role="status"><div><strong>${next?title(next)+' · '+termName(next.term)+' scheduled':'Cancellation scheduled'}</strong>
        <p>${next?'Starts':'Store ends'} ${labelDate(pending.date)}${next?' · '+usd(priceFor(next))+'/mo':''}${pending.fee?' · Estimated one-time fee '+fmt(pending.fee):''}</p></div>
        <button type="button" data-open-pending>View details</button><button type="button" data-undo>Undo change</button></div>`;
    }
    function openDialog(heading,body,footer=''){
      const opening=!dialog.open;
      if(opening)lastFocus=shell.ownerDocument.activeElement;
      dialog.innerHTML=`<div class="sh-sheet"><div class="sh-row"><h2 id="sh-dialog-title">${esc(heading)}</h2>
        <button type="button" class="sh-close" aria-label="Close dialog" data-close>${icon('close')}</button></div>
        <div class="sh-sheet-body">${body}</div><div class="sh-footer">${footer}</div></div>`;
      actions('[data-close]').forEach(b=>b.onclick=()=>dialog.close());
      if(opening)dialog.showModal();
      dialog.querySelector('[data-close]').focus({preventScroll:true});
      if(opening)reveal([dialog],9);
      else reveal([dialog.querySelector('.sh-total')]);
    }
    function kv(label,value,cls=''){
      return `<div class="${cls}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
    }
    function closeButton(label='Back'){
      return `<button type="button" class="sh-button" data-close>${label}</button>`;
    }
    function commit(event,message){
      if(!sandbox||!present())return;
      try{simulation.send(event);}catch{
        find('.sh-sheet-body')?.insertAdjacentHTML('beforeend','<p role="alert">Could not update this simulation. Reset it to start again.</p>');
        return;
      }
      if(dialog.open)dialog.close();
      redraw(message);
    }
    function showPending(){
      const q=pending;
      openDialog(q.target?'Scheduled change':'Scheduled cancellation',
        `<p>Sandbox only. The current subscription stays active until the new period begins.</p>
        <dl class="sh-breakdown">${kv('Current plan',title(active())+' · '+termName(active().term))}
          ${kv('Current plan ends',labelDate(dayBefore(q.date)))}
          ${kv('Effective date',labelDate(q.date))}
          ${kv('Next plan',q.target?title(q.target)+' · '+termName(q.target.term):'No subscription')}
          ${kv('Estimated early termination fee',fmt(q.fee))}
          ${kv('New monthly rate',q.target?usd(priceFor(q.target)):usd(0),'sh-total')}</dl>`,
        closeButton('Close')+'<button class="sh-button sh-primary" type="button" data-advance>Advance month</button>');
      find('[data-advance]').onclick=()=>commit({type:'advance'},'Sandbox advanced one billing month.');
    }
    function review(picked,term){
      const prior=active(),cancel=!picked;
      const action=changeType(prior,picked?.id,term);
      if(action==='same'||pending)return;
      // Include usage only when the open calculator shows more than the base rate.
      const usage=!cancel&&!find('.sh-cost-tools').hidden&&find('[data-volume]').validity.valid
        ?estimate(picked,term,volume):null;
      const q=sandbox?quote(state,picked?.id,term):null;
      const immediate=q?q.immediate:['upgrade','subscribe','yearly'].includes(action);
      const unknown=!sandbox&&(!live||(!verified&&live.subscribed!==false));
      const currentName=unknown?'Check on eBay':prior?title(prior)+' · '+termName(prior.term):'None';
      const warning=prior?.term==='annual'&&!immediate&&!sandbox?
        'An early termination fee may apply. Check the amount on eBay.':'';
      const whenEffective=q?labelDate(q.date):unknown?'Confirm on eBay':immediate?'On approval':
        prior?.term==='monthly'?'After the current or minimum term':'Next month';
      const cta=sandbox?`<button class="sh-button ${cancel?'sh-danger':'sh-primary'}" type="button" data-confirm>${cancel?'Confirm cancellation':'Confirm sandbox change'}</button>`:
        link(cancel?'Continue to eBay':'Review on eBay',cancel?planManage:planReviewUrl(picked,verified?plan:null),'sh-button sh-primary');
      const amounts=q?immediate?
        `${q.credit?kv('Unused time credit','−'+fmt(q.credit)):''}${kv('Prorated charge',fmt(q.charge))}
          ${kv(q.net<0?'Estimated credit today':'Estimated today',fmt(Math.abs(q.net)),'sh-total')}`:
        kv('Estimated early termination fee',fmt(q.fee),'sh-total'):'';
      const target=cancel?'':`<div class="sh-result"><div><span>${picked.name} · ${termName(term)}${usage?.extra?' base':''}</span><strong>${usd(picked[term])}/mo</strong></div>
        <div><span>Fixed-price insertions</span><b>${formatted(picked.limit)} / mo</b></div></div>`;
      const impact=cancel?'Your listings stay active. Standard fees may apply after Store benefits end.':
        immediate?'Unused insertions won’t carry over.':'';
      const head=cancel?'Cancel subscription':unknown?'Review plan':labels[action];
      openDialog(head,`<p class="sh-dialog-env">${sandbox?'Sandbox · No real charges':'Live eBay Store · Review only'}</p>
        ${target}<dl class="sh-breakdown">
          ${usage?.extra?kv('Estimate at '+formatted(volume)+' insertions',fmt(usage.total)+'/mo'):''}
          ${kv('Current plan',currentName)}
          ${cancel&&verified?kv('Monthly rate',usd(info.price)):''}
          ${kv(cancel?'Cancellation date':'Effective date',whenEffective)}${amounts}</dl>
        ${impact?`<p>${impact}</p>`:''}
        ${warning?`<p class="sh-fee-note">${warning}</p>`:''}
        ${q?.fee?`<details class="sh-other"><summary>How the fee is estimated ${icon('down')}</summary><p>${q.months} remaining ${q.months===1?'month':'months'} × ${usd(info.price)} ÷ 3.</p></details>`:''}
        ${!sandbox?`<p class="sh-muted">${cancel?'Confirm the cancellation and any fees on eBay.':'Choose the same plan and term on eBay to confirm the final price and date.'}</p>`:
          !cancel?'<p class="sh-muted">Estimated US rates before tax. Both terms are billed monthly.</p>':''}`,
        closeButton(cancel?'Keep subscription':'Back')+cta);
      if(sandbox)find('[data-confirm]').onclick=()=>{
        const event=cancel?{type:'cancel'}:{type:'change',id:picked.id,term};
        commit(event,q.immediate?title(q.target)+' is active in Sandbox.':(cancel?'Cancellation':'Change')+' scheduled for '+labelDate(q.date)+'.');
      };
    }
    function billingActions(){
      const cancel=verified&&!pending?'<button class="sh-button sh-cancel-link" type="button" data-cancel-plan>Cancel subscription</button>':'';
      return cancel+closeButton('Done');
    }
    function bindBilling(){
      const cancel=find('[data-cancel-plan]');
      if(cancel)cancel.onclick=()=>review(null,null);
    }
    function showBilling(){
      const prior=active();
      const mini=verified?kv('Subscription',title(prior)+' · '+termName(prior.term))+kv('Monthly base rate',usd(info.price)):'';
      if(sandbox){
        const logs=state.ledger.map(row=>`<li><div><strong>${esc(row.label)}</strong><span>${labelDate(row.day)}</span></div><b class="${row.amount<0?'sh-credit':''}">${row.amount<0?'Credit ':''}${fmt(Math.abs(row.amount))}</b></li>`).join('');
        const next=pending?.date===nextMonth(state.day)?pending.target:prior;
        const dates=prior?kv('Start date',labelDate(prior.start))+kv(pending?'Benefits through':'Renewal date',labelDate(pending?dayBefore(pending.date):prior.renewal)):'';
        openDialog('Billing details',`<p class="sh-dialog-env">Sandbox · ${labelDate(state.day)}</p>
          <dl class="sh-breakdown">${mini}${dates}
          ${pending?.fee?kv('Estimated one-time fee',fmt(pending.fee)):''}
          ${kv(next?'Next bill · '+labelDate(nextMonth(state.day)):'Next bill',next?usd(priceFor(next)):'None','sh-total')}</dl>
          <details class="sh-other"><summary>Billing history ${icon('down')}</summary><ul class="sh-fees">${logs}</ul></details>`,
          billingActions());
        bindBilling();
        return;
      }
      openDialog('Billing details',`<p class="sh-dialog-env">${esc(live?.asOf?'eBay US · Checked '+when(live.asOf):'eBay US · Unverified')}</p>
        <dl class="sh-breakdown">${mini}</dl>
        <div class="sh-sub-links">${link('Billing & renewal dates',planManage)}${link('All transactions',chargesUrl)}</div>
        <h3>Recent charges</h3><div class="sh-bills">${loading('Checking synced fees…')}</div>`,billingActions());
      bindBilling();
      const box=find('.sh-bills');
      source.billing().then(data=>{
        if(!present()||!box.isConnected)return;
        const fees=data.rows.filter(x=>Object.hasOwn(feeLabels,x.kind));
        const other=fees.filter(r=>r.kind==='OTHER_FEES');
        const identified=fees.filter(r=>r.kind!=='OTHER_FEES');
        const item=r=>{
          const range=r.period?.split(' - ');
          const span=range?.length===2?labelDate(range[0],false)+' – '+labelDate(range[1]):labelDate(r.at);
          return `<li><div><strong>${esc(feeLabels[r.kind])}</strong><span>${esc(span)}</span></div><b class="${r.entry==='CREDIT'?'sh-credit':''}">${r.entry==='CREDIT'?'Credit ':''}${esc(money({currency:r.currency,value:r.value}))}</b></li>`;
        };
        box.innerHTML=`<p class="sh-muted">${data.sync?.delayed?'Sync delayed. ':''}${data.sync?.asOf?'Synced from eBay · '+esc(when(data.sync.asOf)):'Sync time unavailable'}</p>
          ${identified.length?`<ul class="sh-fees">${identified.map(item).join('')}</ul>`:'<p>No confirmed Store fees in the synced records. Check eBay for your statement.</p>'}
          ${other.length?`<details class="sh-other"><summary>Other fees (${other.length}) ${icon('down')}</summary>
          <p class="sh-muted">eBay doesn’t identify these as subscription charges. Check each item in Transactions.</p>
          <ul class="sh-fees">${other.map(item).join('')}</ul></details>`:''}`;
      }).catch(()=>{if(present()&&box.isConnected)box.textContent='Billing activity unavailable. Check eBay Transactions for the exact amounts.';});
    }
  }
  root.SellerSubscriptions={mount};
})(window);
