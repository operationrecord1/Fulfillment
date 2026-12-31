(function(root){
  'use strict';
  const model=root.StorePlans;
  const {plans,byId,estimate,termName,nextMonth,dayBefore,priceFor,changeType,quote}=model;
  const chargesUrl='https://www.ebay.com/mes/transactionlist?sh=true';
  const termsUrl='https://pages.ebay.com/stores/subscriptionterms.html';
  const ratesUrl='https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4809';
  const labels={upgrade:'Upgrade',downgrade:'Downgrade',subscribe:'Subscribe',monthly:'Switch to monthly',yearly:'Switch to yearly',cancel:'Cancel subscription'};
  const feeLabels={EBAY_STORE_SUBSCRIPTION_FEE:'Store subscription',STORE_SUBSCRIPTION_EARLY_TERMINATION_FEE:'Early termination',OTHER_FEES:'Other fees'};
  function mount({view,source,current,redraw,planInfo,planManage,planList,planReviewUrl,esc,external,formatted,usd,money,icon,route,labelDate,stamp,loading,errorNotice,ymd}){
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
    function draw(data,error){
      live=data;
      info=planInfo(data);
      plan=info.plan;
      verified=!!(plan&&(info.yearly||info.monthly)&&info.price!=null);
      const noPlan=data?.subscribed===false;
      const checked=data?.asOf?'eBay US · Checked '+when(data.asOf):'eBay US · Unverified';
      choice=info.monthly?'monthly':'annual';
      const dates=state?.active?`<div class="sh-dates"><span>Started ${labelDate(state.active.start)}</span>
        <span>${pending?'Current plan ends '+labelDate(dayBefore(pending.date)):'Renews '+labelDate(state.active.renewal)}</span></div>`:'';
      shell.innerHTML=`<div class="sh-row sh-backrow"><a data-tab="store" class="sh-back" href="${route('store')}">${icon('left')} Store overview</a>
        ${sandbox?'':`<span class="sh-checked${verified?' is-verified':''}">${esc(checked)}</span>`}</div>
        <div class="sh-row"><h2>Manage subscriptions</h2><div class="sh-head-links">${sandbox?'':'<a href="#workspace/sandbox/seller-hub/subscriptions">Try in Sandbox</a>'}${link('Manage on eBay',planManage)}</div></div>
        ${error?errorNotice(error):!verified&&!noPlan?'<p class="sh-notice" role="alert">eBay did not confirm the plan and billing term. Verify your subscription on eBay before making a change.</p>':''}
        <div class="sh-active-sub">
          <div><span class="sh-muted">${noPlan?'Status':verified?'Active subscription':'Subscription status'}</span>
            <h3>${esc(plan||noPlan?info.label:'Plan unavailable')}</h3>
            ${plan?`<span>${esc(info.term||'Term unavailable')} · ${formatted(plan.limit)} fixed-price insertions/mo</span>`:''}
            ${dates}
            <div class="sh-sub-links"><button type="button" data-bill>Billing details</button>
              ${!sandbox&&plan?link('Billing & renewal dates',planManage):''}
              ${verified&&!pending?'<button type="button" data-cancel-plan>Cancel subscription</button>':''}
            </div>
          </div>
          <div class="sh-price-summary"><span class="sh-muted">${sandbox?'Monthly rate':'US base rate / month'}</span>
            <strong>${verified?usd(info.price):noPlan?usd(0):'—'}</strong><span class="sh-muted">USD · before taxes</span></div>
          <button class="sh-button sh-primary" type="button" data-change>${pending?'Review scheduled change':plan?'Change subscription':'Choose a plan'}</button>
        </div>
        ${pending?pendingView():''}
        <div class="sh-row sh-plan-heading"><h2 tabindex="-1">Review Store plans</h2>
          <div class="sh-switch" role="group" aria-label="Compare billing terms">
            <button type="button" data-term="annual">Yearly</button>
            <button type="button" data-term="monthly">Monthly</button>
          </div>
        </div>
        <div class="sh-plans"></div>
        <details class="sh-more"><summary>Additional information &amp; cost comparison ${icon('down')}</summary>
          <div class="sh-calc"><label>Fixed-price insertions per month
            <input type="number" min="0" max="10000000" step="1" value="${volume}" inputmode="numeric" required data-volume></label>
            <p class="sh-muted">Count new listings, renewals and relists. Active listings alone don’t measure monthly usage.</p>
          </div>
          <div class="sh-estimate" aria-live="polite"></div>
          <p class="sh-muted">Estimates use standard US allowances. Starter shares 250 insertions across listing formats. Category bonuses, promotions, taxes, final value fees and add-ons are excluded. Unused insertions expire each month.</p>
          <p class="sh-muted">Both terms are billed monthly. A yearly commitment can incur a fee when ending early. Enterprise is available yearly only.</p>
          <div class="sh-sub-links">${link('US Store fees',ratesUrl)}${link('Store terms',termsUrl)}${link('Compare on eBay',planList)}</div>
        </details>
        <p class="sh-terms sh-muted">${sandbox?'Simulated US Store changes are saved in this tab only. No real subscription or payment changes.':'US comparison rates. eBay confirms the final term, price, effective date and any applicable fees.'}</p>
        <dialog class="sh-dialog" aria-labelledby="sh-dialog-title"></dialog>`;
      dialog=find('.sh-dialog');
      dialog.onclose=()=>{if(present())lastFocus?.focus({preventScroll:true});};
      find('[data-bill]').onclick=showBilling;
      if(find('[data-cancel-plan]'))find('[data-cancel-plan]').onclick=()=>review(null,null);
      find('[data-change]').onclick=()=>{
        if(pending)return showPending();
        const heading=find('.sh-plan-heading');
        heading.querySelector('h2').focus({preventScroll:true});
        heading.scrollIntoView({block:'start'});
        find('.sh-plan:not(.is-current) button')?.focus({preventScroll:true});
      };
      if(pending){
        find('[data-open-pending]').onclick=showPending;
        find('[data-undo]').onclick=()=>commit({type:'undo'},'Scheduled change removed.');
      }
      actions('[data-term]').forEach(b=>b.onclick=()=>{choice=b.dataset.term;renderChoices();});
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
    function renderChoices(){
      const monthly=choice==='monthly';
      actions('[data-term]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.term===choice)));
      find('.sh-plans').innerHTML=plans.map(p=>{
        const selected=p===plan, special=monthly&&p.monthly==null;
        const rate=special?p.annual:p[choice];
        const alt=p.monthly==null?'Annual plan only':monthly?usd(p.annual)+'/mo with a year':usd(p.monthly)+' month to month';
        const sameTerm=selected&&active()?.term===choice;
        const cta=pending?'Review change':selected?(!p.monthly?'View billing':info.yearly?'Change to monthly':'Change to yearly'):special?'Review yearly':'Select and review';
        const sub=special||!monthly?'With a 1-year plan':'Month to month';
        return `<article class="sh-plan${selected?' is-current':''}" aria-label="${p.name} Store">
          <div>${selected?'<span class="sh-current">'+(sameTerm||special?'Current plan':'Current tier')+'</span>':''}
            <h3>${p.name}</h3><div class="sh-price"><strong>${usd(rate)}</strong>/mo</div>
            <p>${sub}</p><p class="sh-muted">${alt}</p></div>
          <div class="sh-allowance"><strong>${formatted(p.limit)}</strong><p>fixed-price insertions/mo</p><p class="sh-muted">${usd(p.extra)} per extra listing</p></div>
          <button type="button" class="sh-button" data-plan="${p.id}" data-offer="${special?'annual':sameTerm&&p.monthly?(monthly?'annual':'monthly'):choice}">${cta}</button>
        </article>`;
      }).join('');
      actions('[data-plan]').forEach(b=>b.onclick=()=>{
        if(pending)return showPending();
        const picked=byId(b.dataset.plan);
        if(picked===plan&&!picked.monthly)return showBilling();
        review(picked,b.dataset.offer);
      });
      estimates();
    }
    function estimates(){
      if(!find('[data-volume]').validity.valid)return;
      const data=plans.map(p=>({p,amounts:estimate(p,choice,volume)}));
      const lowest=Math.min(...data.filter(x=>x.amounts).map(x=>x.amounts.total));
      find('.sh-estimate').innerHTML=data.map(({p,amounts:a})=>`<div class="${a?.total===lowest?'sh-low':''}">
        <strong>${p.name}</strong><span>${a?formatted(a.extra)+' extra · '+fmt(a.overage):'Yearly only'}</span>
        <b>${a?fmt(a.total)+'/mo':'—'}</b></div>`).join('');
    }
    function openDialog(heading,body,footer='',focus=true){
      if(!dialog.open)lastFocus=shell.ownerDocument.activeElement;
      dialog.innerHTML=`<div class="sh-sheet"><div class="sh-row"><h2 id="sh-dialog-title">${esc(heading)}</h2>
        <button type="button" class="sh-close" aria-label="Close dialog" data-close>×</button></div>
        <div class="sh-sheet-body">${body}</div><div class="sh-footer">${footer}</div></div>`;
      actions('[data-close]').forEach(b=>b.onclick=()=>dialog.close());
      if(!dialog.open)dialog.showModal();
      if(focus)dialog.querySelector('[data-close]').focus({preventScroll:true});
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
    function review(picked,term,focus=true){
      const prior=active();
      const cancel=!picked;
      const action=changeType(prior,picked?.id,term);
      if(action==='same')return showBilling();
      const q=sandbox?quote(state,picked?.id,term):null;
      const immediate=q?q.immediate:['upgrade','subscribe','yearly'].includes(action);
      const next=cancel?null:{id:picked.id,term};
      const cost=priceFor(next);
      const canFlip=!!(picked?.monthly&&picked!==plan);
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
      const options=canFlip?`<label class="sh-term-choice">Billing term <select aria-label="Billing term">
        <option value="annual"${term==='annual'?' selected':''}>Yearly · ${usd(picked.annual)}/mo</option>
        <option value="monthly"${term==='monthly'?' selected':''}>Monthly · ${usd(picked.monthly)}/mo</option></select></label>`:'';
      const quoteLines=q?immediate?
        `${q.credit?kv('Credit for unused time','−'+fmt(q.credit)):''}${kv('Prorated charge · '+q.remaining+' of '+q.days+' days',fmt(q.charge))}
          ${kv('Estimated today',fmt(q.net),'sh-total')}${kv('Next full monthly charge',labelDate(nextMonth(state.day)))}`:
        `${kv('Current term billed through',labelDate(dayBefore(q.date)))}${kv('Estimated early termination fee',fmt(q.fee),'sh-total')}`:'';
      const url=cancel?planManage:planReviewUrl(picked,verified?plan:null);
      const label=cancel?'Continue to eBay':'Review on eBay';
      const cta=sandbox?`<button class="sh-button ${cancel?'sh-danger':'sh-primary'}" type="button" data-confirm>${cancel?'Confirm sandbox cancellation':'Confirm sandbox change'}</button>`:
        link(label,url,'sh-button sh-primary');
      const head=cancel?'Cancel subscription':(labels[action]||'Review')+' · '+picked.name+' Store';
      openDialog(head,`<p class="sh-dialog-env">${sandbox?'Sandbox · No real charges':'Live eBay Store · Review only'}</p>
        ${options}<dl class="sh-breakdown">
          ${kv('Current plan',isUnknown?'Check on eBay':prior?title(prior)+' · '+termName(prior.term):'No Store subscription')}
          ${next?kv('Selected plan',title(next)+' · '+termName(term)):''}
          ${next?kv('New monthly rate',usd(cost)+(change?' ('+(change>0?'+':'−')+fmt(Math.abs(change))+')':'')):''}
          ${next?kv('Fixed-price insertions',formatted(picked.limit)+'/mo'):''}
          ${kv(sandbox?'Effective date':'Expected start',effective)}${quoteLines}</dl>
          <p>${esc(message)}</p>${warning?`<p class="sh-fee-note">${esc(warning)}</p>`:''}
          <p class="sh-muted">${sandbox?'This only affects the simulation in this tab. Estimates exclude taxes and promotions.':
            cancel?'On eBay, select Cancel subscription and review any fees before confirming. Nothing is cancelled here.':
            'Select the same plan and term on eBay. The price and date shown there take precedence. No change is submitted here.'}</p>`,
        closeButton(cancel?'Keep subscription':'Back')+cta,focus);
      const select=find('.sh-term-choice select');
      if(select)select.onchange=e=>{review(picked,e.target.value,false);find('.sh-term-choice select').focus();};
      if(sandbox)find('[data-confirm]').onclick=()=>{
        const event=cancel?{type:'cancel'}:{type:'change',id:picked.id,term};
        commit(event,q.immediate?title(q.target)+' is active in Sandbox.':(cancel?'Cancellation':'Change')+' scheduled for '+labelDate(q.date)+'.');
      };
    }
    function showBilling(){
      const prior=active();
      const mini=verified?kv('Subscription',title(prior)+' · '+termName(prior.term))+kv('Monthly base rate',usd(info.price)):'';
      if(sandbox){
        const logs=state.ledger.map(row=>`<li><div><strong>${esc(row.label)}</strong><span>${labelDate(row.day)}</span></div><b>${fmt(row.amount)}</b></li>`).join('');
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
        const other=fees.some(r=>r.kind==='OTHER_FEES');
        const list=fees.map(r=>{
          const range=r.period?.split(' - ');
          const span=range?.length===2?labelDate(range[0],false)+' – '+labelDate(range[1]):labelDate(r.at);
          return `<li><div><strong>${esc(feeLabels[r.kind])}</strong><span>${esc(span)}</span></div><b>${r.entry==='CREDIT'?'Credit ':''}${esc(money({currency:r.currency,value:r.value}))}</b></li>`;
        }).join('');
        box.innerHTML=`<p class="sh-muted">${data.sync?.delayed?'Sync delayed. ':''}${data.sync?.asOf?'Synced from eBay · '+esc(when(data.sync.asOf)):'Sync time unavailable'}</p>
          ${other?'<p class="sh-fee-note">eBay labels some dated charges as Other fees. Verify their purpose in eBay Transactions.</p>':''}
          ${fees.length?`<ul class="sh-fees">${list}</ul>`:'<p>No Store fees identified in the synced records. Check eBay for your statement.</p>'}`;
      }).catch(()=>{if(present()&&box.isConnected)box.textContent='Billing activity unavailable. Check eBay Transactions for the exact amounts.';});
    }
  }
  root.SellerSubscriptions={mount};
})(window);
