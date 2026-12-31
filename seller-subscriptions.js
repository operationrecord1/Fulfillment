(function(root){
  'use strict';
  const model=root.StorePlans;
  const {plans,byId,estimate,termName,nextMonth,dayBefore,priceFor,changeType,quote}=model;
  const chargesUrl='https://www.ebay.com/mes/transactionlist?sh=true';
  const termsUrl='https://pages.ebay.com/stores/subscriptionterms.html';
  const ratesUrl='https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4809';
  const labels={upgrade:'Upgrade',downgrade:'Downgrade',subscribe:'Subscribe',monthly:'Switch to monthly',yearly:'Switch to yearly',cancel:'Cancel subscription'};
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
      const checked=data?.asOf?'eBay US · Checked '+when(data.asOf):'eBay US · Unverified';
      choice=info.monthly?'monthly':'annual';
      const dates=state?.active?`<span>Started ${labelDate(state.active.start)}</span>
        <span>${pending?'Benefits through '+labelDate(dayBefore(pending.date)):'Renews '+labelDate(state.active.renewal)}</span>`:
        !sandbox&&plan?link('Billing & renewal dates',planManage):'';
      const activeName=esc(plan||noPlan?info.label:'Plan unavailable');
      shell.innerHTML=`<div class="sh-row sh-sub-heading">
          <div class="sh-title-group">
            <a data-tab="store" class="sh-back" aria-label="Store overview" title="Store overview" href="${route('store')}">${icon('left')}</a>
            <div><h2>Manage subscriptions</h2>
              ${sandbox?'':`<span class="sh-checked${verified?' is-verified':''}">${esc(checked)}</span>`}</div>
          </div>
          ${sandbox?'':`<div class="sh-head-links"><a href="#workspace/sandbox/seller-hub/subscriptions">Try in Sandbox</a>${link('Manage on eBay',planManage)}</div>`}
        </div>
        ${error?errorNotice(error):!verified&&!noPlan?'<p class="sh-notice" role="alert">eBay did not confirm the plan and billing term. Verify your subscription on eBay before making a change.</p>':''}
        <section class="sh-active-sub" aria-label="Current subscription">
          <div class="sh-overview">
            <div class="sh-product">
              <span class="sh-store-icon">${icon('store')}</span><div>
              <div class="sh-product-title"><h3>${activeName}</h3>${verified?'<span class="sh-active-flag">Active</span>':''}</div>
              <p>${verified?esc(info.term)+' · Billed monthly':noPlan?'Choose a plan below.':'Check your plan on eBay.'}</p></div>
            </div>
            ${plan?`<div class="sh-stat"><span>${sandbox?'Monthly rate':'US base rate / month'}</span>
              <strong>${verified?usd(info.price):'—'}</strong></div>
              <div class="sh-stat"><span>Fixed-price insertions</span><strong>${formatted(plan.limit)}</strong><small> / mo</small></div>`:''}
            <button class="sh-button sh-primary" type="button" data-change>${pending?'Review change':plan?'Change subscription':'Choose a plan'} ${icon('right')}</button>
          </div>
          <div class="sh-sub-foot">
            <div class="sh-dates">${dates}</div>
            <div class="sh-manage">
              <button type="button" class="sh-button" data-bill>${icon('card')} Billing details</button>
              ${verified&&!pending?`<button type="button" class="sh-button" data-cancel-plan>${icon('stop')} Cancel subscription</button>`:''}
            </div>
          </div>
        </section>
        ${pending?pendingView():''}
        <div class="sh-row sh-plan-heading"><div><h2 tabindex="-1">Review Store plans</h2>
          <p class="sh-muted" data-term-note aria-live="polite"></p></div>
          ${termSwitch('Compare billing terms',choice)}
        </div>
        <div class="sh-plans"></div>
        <details class="sh-more"><summary>${icon('calculator')} Additional information &amp; cost comparison ${icon('down')}</summary>
          <div class="sh-calc"><label>Fixed-price insertions per month
            <input type="number" min="0" max="10000000" step="1" value="${volume}" inputmode="numeric" required data-volume></label>
            <p class="sh-muted">Count new listings, renewals and relists. Active listings alone don’t measure monthly usage.</p>
          </div>
          <div class="sh-estimate" aria-live="polite"></div>
          <p class="sh-muted">Estimates use standard US allowances. Starter shares 250 insertions across listing formats. Category bonuses, promotions, taxes, final value fees and add-ons are excluded. Unused insertions expire each month.</p>
          <p class="sh-muted">Both terms are billed monthly. A yearly commitment can incur a fee when ending early. Enterprise is available yearly only.</p>
          <div class="sh-sub-links">${link('US Store fees',ratesUrl)}${link('Store terms',termsUrl)}${link('Compare on eBay',planList)}</div>
        </details>
        <p class="sh-terms sh-muted">${sandbox?'Changes stay in this tab. Rates are estimates in USD before tax.':'US rates before tax. eBay confirms the final price, effective date and any fees.'}</p>
        <dialog class="sh-dialog" aria-labelledby="sh-dialog-title"></dialog>`;
      dialog=find('.sh-dialog');
      dialog.onclose=()=>{if(present())lastFocus?.focus({preventScroll:true});};
      find('[data-bill]').onclick=showBilling;
      if(find('[data-cancel-plan]'))find('[data-cancel-plan]').onclick=()=>review(null,null);
      find('[data-change]').onclick=()=>pending?showPending():choosePlan();
      if(pending){
        find('[data-open-pending]').onclick=showPending;
        find('[data-undo]').onclick=()=>commit({type:'undo'},'Scheduled change removed.');
      }
      bindCycle(find('.sh-cycle'),value=>{choice=value;renderChoices(true);});
      find('[data-volume]').oninput=e=>{
        const input=e.target;
        if(!input.validity.valid){find('.sh-estimate').textContent='Enter a whole number from 0 to 10,000,000.';return;}
        volume=input.valueAsNumber;
        simulation?.send({type:'volume',value:volume});
        estimates();
      };
      renderChoices();
    }
    function pendingView(){
      const next=pending.target;
      return `<div class="sh-pending" role="status"><div><strong>${next?title(next)+' · '+termName(next.term)+' scheduled':'Cancellation scheduled'}</strong>
        <p>${next?'Starts':'Store ends'} ${labelDate(pending.date)}${next?' · '+usd(priceFor(next))+'/mo':''}${pending.fee?' · Estimated one-time fee '+fmt(pending.fee):''}</p></div>
        <button type="button" data-open-pending>View details</button><button type="button" data-undo>Undo change</button></div>`;
    }
    function renderChoices(animate=false){
      const monthly=choice==='monthly';
      const note=find('[data-term-note]');
      const diff=verified&&plan.monthly?Math.round((plan[choice]-info.price)*100):0;
      note.textContent=diff?`${plan.name} · ${fmt(Math.abs(diff))} ${diff>0?'more':'less'} per month than your current rate.`:
        monthly?'Pay month to month. Enterprise requires a yearly plan.':'One-year commitment, billed monthly.';
      find('.sh-plans').innerHTML=plans.map(p=>{
        const selected=p===plan&&verified, special=monthly&&p.monthly==null;
        const rate=special?p.annual:p[choice];
        const sameTerm=selected&&active().term===(special?'annual':choice);
        const cta=pending?'Review change':sameTerm?'View billing':selected?'Change to '+termName(choice).toLowerCase():special?'Review yearly':'Select and review';
        const alternative=p.monthly==null?'Yearly only':monthly?usd(p.annual)+'/mo with a year':'Save '+fmt(Math.round((p.monthly-p.annual)*1200))+' per year';
        return `<article class="sh-plan${selected?' is-current':''}" aria-label="${p.name} Store">
          <div class="sh-tier"><h3>${p.name}</h3>${selected?`<span class="sh-current">${icon('check')}${sameTerm?'Current':'Your tier'}</span>`:''}</div>
          <div class="sh-plan-rate"><div class="sh-price"><strong>${usd(rate)}</strong><span>/mo</span></div>
            <p class="sh-muted">${alternative}</p></div>
          <div class="sh-allowance"><strong>${formatted(p.limit)}</strong><p>fixed-price insertions/mo</p><p class="sh-muted">${usd(p.extra)} per extra listing</p></div>
          <button type="button" class="sh-button${selected&&!sameTerm?' sh-primary':''}" data-plan="${p.id}" data-offer="${special?'annual':choice}">${cta}</button>
        </article>`;
      }).join('');
      actions('[data-plan]').forEach(b=>b.onclick=()=>{
        if(pending)return showPending();
        const picked=byId(b.dataset.plan);
        if(verified&&picked===plan&&b.dataset.offer===active().term)return showBilling();
        review(picked,b.dataset.offer);
      });
      if(animate)reveal(actions('.sh-plan:not(:last-child) .sh-price strong'),monthly?5:-5);
      estimates();
    }
    function estimates(){
      if(!find('[data-volume]').validity.valid)return;
      const data=plans.map(p=>({p,amounts:estimate(p,choice,volume)}));
      const lowest=Math.min(...data.filter(x=>x.amounts).map(x=>x.amounts.total));
      find('.sh-estimate').innerHTML=data.map(({p,amounts:a})=>`<div class="${a?.total===lowest?'sh-low':''}">
        <strong>${p.name}</strong><span>${a?formatted(a.extra)+' extra · '+fmt(a.overage):'Yearly only'}</span>
        <b>${a?fmt(a.total)+'/mo':'—'}</b>${a?.total===lowest?'<small>Lowest estimate</small>':''}</div>`).join('');
    }
    function openDialog(heading,body,footer='',focus=true){
      const opening=!dialog.open;
      if(opening)lastFocus=shell.ownerDocument.activeElement;
      const scroll=dialog.querySelector('.sh-sheet-body')?.scrollTop||0;
      dialog.innerHTML=`<div class="sh-sheet"><div class="sh-row"><h2 id="sh-dialog-title">${esc(heading)}</h2>
        <button type="button" class="sh-close" aria-label="Close dialog" data-close>${icon('close')}</button></div>
        <div class="sh-sheet-body">${body}</div><div class="sh-footer">${footer}</div></div>`;
      actions('[data-close]').forEach(b=>b.onclick=()=>dialog.close());
      if(opening)dialog.showModal();
      if(focus)dialog.querySelector('[data-close]').focus({preventScroll:true});
      else dialog.querySelector('.sh-sheet-body').scrollTop=scroll;
      if(opening)reveal([dialog],9);
      else reveal([dialog.querySelector('.sh-total')]);
    }
    function choosePlan(term=choice){
      openDialog(verified?'Change subscription':'Choose a plan',
        `<p class="sh-dialog-env">${sandbox?'Sandbox · No real charges':'Live eBay Store · Review only'}</p>
        <div class="sh-term-choice"><strong>Billing term</strong>${termSwitch('Choose billing term',term)}</div>
        <div class="sh-picker"></div>
        <p class="sh-muted">Both terms are billed monthly. Review the price and effective date before confirming.</p>`,
        closeButton('Close'));
      const list=find('.sh-picker');
      function rows(){
        list.innerHTML=plans.map(p=>{
          const yearlyOnly=term==='monthly'&&!p.monthly;
          const currentPlan=verified&&p===plan&&active().term===term;
          return `<button type="button" data-pick="${p.id}" ${yearlyOnly||currentPlan?'disabled':''}>
            <span><strong>${p.name}</strong><small>${formatted(p.limit)} insertions / mo</small></span>
            <span>${yearlyOnly?'Yearly only':usd(p[term])+'/mo'}${currentPlan?'<small>Current plan</small>':''}</span>
            ${icon(currentPlan?'check':'right')}</button>`;
        }).join('');
        actions('[data-pick]').forEach(b=>b.onclick=()=>review(byId(b.dataset.pick),term,true,()=>choosePlan(term)));
      }
      bindCycle(find('.sh-dialog .sh-cycle'),value=>{term=value;rows();reveal(list.querySelectorAll('button:not(:disabled) span+span'));});
      rows();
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
    function review(picked,term,focus=true,back){
      const prior=active();
      const cancel=!picked;
      const action=changeType(prior,picked?.id,term);
      if(action==='same')return showBilling();
      const q=sandbox?quote(state,picked?.id,term):null;
      const immediate=q?q.immediate:['upgrade','subscribe','yearly'].includes(action);
      const next=cancel?null:{id:picked.id,term};
      const cost=priceFor(next);
      const canFlip=!!(picked?.monthly&&(!verified||picked!==plan));
      const change=verified&&next?Math.round((cost-info.price)*100):0;
      const allowsFee=prior?.term==='annual'&&!immediate;
      const isUnknown=!sandbox&&(!live||(!verified&&live.subscribed!==false));
      const message=isUnknown?'Confirm the existing subscription and your eligibility on eBay.':
        cancel?'Existing listings remain. Standard fees may apply to future listings and renewals after Store benefits end.':
        immediate?'The new allowance starts immediately. Unused insertions do not carry over.':
        action==='monthly'?'Your plan benefits stay the same. The month-to-month rate starts after the current billing month.':
        'Keep your existing benefits through the current period. The new allowance starts when the change takes effect.';
      const effective=sandbox?labelDate(q.date):isUnknown?'Verify on eBay':immediate?'On approval':'Next month or after minimum term';
      const warning=sandbox&&q.fee?`${q.months} remaining ${q.months===1?'month':'months'} × ${usd(info.price)} ÷ 3. This is a one-time estimate.`:
        allowsFee&&!sandbox?'Ending a yearly commitment before its last month may cost one third of the remaining monthly fees. Check the exact amount on eBay.':'';
      const options=canFlip?`<div class="sh-term-choice"><strong>Billing term</strong>${termSwitch('Billing term',term)}</div>`:'';
      const summary=next?`<div class="sh-result">
        <div><span>New monthly rate</span><strong>${usd(cost)}</strong></div>
        <div><span>Fixed-price insertions</span><b>${formatted(picked.limit)} / mo</b></div>
        ${change?`<small>${fmt(Math.abs(change))} ${change>0?'more':'less'} per month than your current rate</small>`:''}
        </div>`:'';
      const quoteLines=q?immediate?
        `${q.credit?kv('Credit for unused time','−'+fmt(q.credit)):''}${kv('Prorated charge · '+q.remaining+' of '+q.days+' days',fmt(q.charge))}
          ${kv('Estimated today',fmt(q.net),'sh-total')}${kv('Next full monthly charge',labelDate(nextMonth(state.day)))}`:
        `${kv('Current term billed through',labelDate(dayBefore(q.date)))}${kv('Estimated early termination fee',fmt(q.fee),'sh-total')}`:'';
      const url=cancel?planManage:planReviewUrl(picked,verified?plan:null);
      const label=cancel?'Continue to eBay':'Review on eBay';
      const cta=sandbox?`<button class="sh-button ${cancel?'sh-danger':'sh-primary'}" type="button" data-confirm>${cancel?'Confirm cancellation':'Confirm sandbox change'}</button>`:
        link(label,url,'sh-button sh-primary');
      const head=cancel?'Cancel subscription':(isUnknown?'Review':labels[action]||'Review')+' · '+picked.name+' Store';
      openDialog(head,`<p class="sh-dialog-env">${sandbox?'Sandbox · No real charges':'Live eBay Store · Review only'}</p>
        ${options}${summary}<dl class="sh-breakdown">
          ${kv('Current plan',isUnknown?'Check on eBay':prior?title(prior)+' · '+termName(prior.term):'No Store subscription')}
          ${next?kv('Selected plan',title(next)+' · '+termName(term)):''}
          ${cancel&&verified?kv('Current monthly rate',usd(info.price)):''}
          ${kv(sandbox?'Effective date':cancel?'Expected end':'Expected start',effective)}${quoteLines}</dl>
          <p>${esc(message)}</p>${warning?`<p class="sh-fee-note">${esc(warning)}</p>`:''}
          <p class="sh-muted">${sandbox?'This only affects the simulation in this tab. Estimates exclude taxes and promotions.':
            cancel?'On eBay, select Cancel subscription and review any fees before confirming. Nothing is cancelled here.':
            'Select the same plan and term on eBay. The price and date shown there take precedence. No change is submitted here.'}</p>`,
        closeButton(cancel?'Keep subscription':'Back')+cta,focus);
      if(back)find('.sh-footer [data-close]').onclick=back;
      const cycle=find('.sh-dialog .sh-cycle');
      if(cycle)bindCycle(cycle,value=>{
        review(picked,value,false,back);
        find(`.sh-dialog [data-term="${value}"]`).focus({preventScroll:true});
        reveal([find('.sh-result')]);
      });
      if(sandbox)find('[data-confirm]').onclick=()=>{
        const event=cancel?{type:'cancel'}:{type:'change',id:picked.id,term};
        commit(event,q.immediate?title(q.target)+' is active in Sandbox.':(cancel?'Cancellation':'Change')+' scheduled for '+labelDate(q.date)+'.');
      };
    }
    function showBilling(){
      const prior=active();
      const mini=verified?kv('Subscription',title(prior)+' · '+termName(prior.term))+kv('Monthly base rate',usd(info.price)):'';
      if(sandbox){
        const logs=state.ledger.map(row=>`<li><div><strong>${esc(row.label)}</strong><span>${labelDate(row.day)}</span></div><b class="${row.amount<0?'sh-credit':''}">${row.amount<0?'Credit ':''}${fmt(Math.abs(row.amount))}</b></li>`).join('');
        const next=pending?.date===nextMonth(state.day)?pending.target:prior;
        const dates=prior?kv('Start date',labelDate(prior.start))+kv(pending?'Benefits through':'Renewal date',labelDate(pending?dayBefore(pending.date):prior.renewal)):'';
        openDialog('Billing details',`<p class="sh-dialog-env">Sandbox · ${labelDate(state.day)}</p>
          <dl class="sh-breakdown">${mini}${dates}${kv('Next billing cycle',next?labelDate(nextMonth(state.day)):'No further subscription charge')}
          ${kv('Next monthly rate',next?usd(priceFor(next)):usd(0),'sh-total')}
          ${pending?.fee?kv('Estimated one-time fee',fmt(pending.fee)):''}</dl>
          <h3>Simulated billing activity</h3><ul class="sh-fees">${logs}</ul>`,
          closeButton('Close')+'<button class="sh-button sh-primary" type="button" data-advance>Advance month</button>');
        find('[data-advance]').onclick=()=>commit({type:'advance'},'Sandbox advanced one billing month.');
        return;
      }
      openDialog('Billing details',`<p class="sh-dialog-env">eBay US · Store billing</p><dl class="sh-breakdown">${mini}</dl>
        <p>${link('View start and renewal dates on eBay',planManage)}</p>
        <h3>Recent billing activity</h3><div class="sh-bills">${loading('Checking synced fees…')}</div>`,
        closeButton('Close')+link('All transactions',chargesUrl,'sh-button sh-primary'));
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
