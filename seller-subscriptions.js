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
    const when=iso=>new Date(iso).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    const shell=view.ownerDocument.createElement('div');
    shell.className='sh-subscriptions';
    view.replaceChildren(shell);
    shell.innerHTML=loading('Checking subscription…');
    const find=selector=>shell.querySelector(selector);
    const actions=selector=>Array.from(shell.querySelectorAll(selector));
    let choice='annual',volume=state?.volume??null,eligible=0,live,verified=false,plan,info,dialog,lastFocus;
    let inventory=null,volumeSource=sandbox?'manual':'active',inventoryRequest=0;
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
      const summary=verified?termName(choice)+' plan · Billed monthly':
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
        <button type="button" class="sh-active-sub" data-bill aria-label="Billing details · ${activeName} · ${esc(summary)}${verified?' · '+usd(info.price)+'/mo':''}">
          <span class="sh-store-icon">${icon('store')}</span>
          <span class="sh-account-copy"><span class="sh-product-title"><strong>${activeName}</strong>${verified?'<span class="sh-active-flag">Active</span>':''}</span>
            <span class="sh-account-rate">${verified?`${termName(choice)} plan · <span class="sh-desktop-billing">Billed monthly</span><span class="sh-mobile-rate">${usd(info.price)}/mo</span>`:esc(summary)}</span>
          </span>
          ${verified?`<span class="sh-sub-metric"><small>Base rate</small><b>${usd(info.price)}/mo</b></span>
            <span class="sh-sub-metric"><small>Fixed-price insertions</small><b>${formatted(plan.limit)}/mo</b></span>`:''}
          <span class="sh-billing-link"><span>Billing details</span>${icon('right')}</span>
        </button>
        ${pending?pendingView():''}
        <div class="sh-row sh-plan-heading">
          <h2>Store plans</h2>
          <button class="sh-cost-toggle" type="button" aria-expanded="true" data-cost-toggle>${icon('calculator')} Estimate costs ${icon('down')}</button>
          ${termSwitch('Compare billing terms',choice)}
        </div>
        <section class="sh-cost-tools" aria-label="Estimate listing costs">
          <div class="sh-calc">
            <label>Fixed-price insertions per month
              <input type="text" value="${volume??''}" inputmode="numeric" autocomplete="off" maxlength="12" required data-volume aria-describedby="sh-volume-hint" placeholder="Enter count"></label>
            <div class="sh-range">
              <input type="range" min="0" max="600" step="1" data-slider aria-label="Monthly insertion estimate">
              <div class="sh-ticks" aria-hidden="true">${['0','250','1k','10k','25k','100k','200k'].map(t=>`<span>${t}</span>`).join('')}</div>
            </div>
          </div>
          <div class="sh-calc-caption">
            <div class="sh-volume-source" id="sh-volume-hint">
              <span data-volume-source></span><button type="button" data-use-active hidden></button>
              <button type="button" data-use-goal hidden></button>
            </div>
            <div class="sh-estimate" role="status" aria-atomic="true"></div>
          </div>
        </section>
        <div class="sh-plans" role="group" aria-label="Store plans">${plans.map(p=>`
          <button class="sh-plan" type="button" data-plan="${p.id}" aria-pressed="false">
            <span class="sh-tier"><strong>${p.name}</strong><span class="sh-radio">${icon('check')}</span></span>
            <span class="sh-price"><strong></strong><span>/mo</span></span>
            <span class="sh-allowance">${formatted(p.limit)} included</span>
            <span class="sh-extra">${usd(p.extra)} per extra</span>
            <span class="sh-plan-cost" hidden><small></small><b></b></span>
          </button>`).join('')}
          <div class="sh-decision" hidden>
            <div class="sh-delta" aria-live="polite" aria-atomic="true"></div>
            <div class="sh-decision-buttons"><button type="button" class="sh-button" data-clear-plan>Reset</button>
              <button type="button" class="sh-button sh-primary" data-review>Review change</button></div>
          </div>
        </div>
        <details class="sh-more"><summary>How costs are calculated ${icon('down')}</summary>
          <p>Monthly base rate plus extra US fixed-price insertions. Count new listings, renewals and relists. Active listings are a starting estimate. Starter shares its 250 insertions with auctions.</p>
          <label class="sh-eligible">Of these, in select categories
            <input type="text" value="0" inputmode="numeric" autocomplete="off" maxlength="12" data-eligible></label>
          <p>Select categories have additional allowances. Only include qualifying insertions. Estimates exclude taxes, promotions, final value fees, special categories and add-ons. Twelve-month totals assume the same volume each month.</p>
          ${sandbox?'':`<div class="sh-sub-links">${link('Eligible categories','https://www.ebay.com/help/selling/free-listings/listing-tips/listings?id=4163')}${link('US Store fees',ratesUrl)}${link('Store terms',termsUrl)}${link('Compare on eBay',planList)}</div>`}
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
      const alternateTerm=()=>choice==='annual'?'monthly':'annual';
      find('[data-review]').onclick=()=>{
        if(pending)return showPending();
        if(verified&&selected===plan&&choice===active().term){
          if(plan[alternateTerm()]==null)return showBilling();
          cycle.querySelector(`[data-term="${alternateTerm()}"]`).click();
          return;
        }
        if(selected&&selected[choice]!=null)review(selected,choice);
      };
      for(const card of cards){
        const target=byId(card.dataset.plan);
        card.onclick=()=>{
          if(selected===target){
            if(verified&&plan===target&&active().term===choice)showBilling();
            else if(pending)showPending();
            else if(!find('[data-review]').disabled)review(target,choice);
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
      const category=find('[data-eligible]'),sourceNote=find('[data-volume-source]');
      const useActive=find('[data-use-active]'),useGoal=find('[data-use-goal]');
      let ceiling=200000,busy=false;
      function parseCount(input){
        const s=input.value.trim();
        if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))return null;
        const n=Number(s.replaceAll(',',''));
        return Number.isSafeInteger(n)&&n<=10000000?n:null;
      }
      function setVolume(value,mode,updateText=true){
        volume=value;
        volumeSource=mode;
        if(updateText)number.value=value==null?'':formatted(value);
        if(value!==null){
          if(updateText||mode==='manual')ceiling=Math.max(200000,Math.ceil(value/100000)*100000);
          slider.value=String(model.volumePosition(value,ceiling));
          slider.setAttribute('aria-valuetext',formatted(value)+' insertions');
          find('.sh-ticks span:last-child').textContent=ceiling>=1000000?(ceiling/1000000)+'m':(ceiling/1000)+'k';
          simulation?.send({type:'volume',value});
        }
        paint('cost');
      }
      function sourceCaption(){
        const count=inventory?.active_fixed_us,goal=inventory?.goal,asOf=inventory?.sync?.last_success;
        const known=Number.isInteger(count)&&count>=0&&count<=10000000;
        useActive.hidden=!known||volumeSource==='active';
        useActive.textContent=known?'Use active ('+formatted(count)+')':'';
        useGoal.hidden=!Number.isInteger(goal)||goal===volume;
        useGoal.textContent=goal?'Use target ('+formatted(goal)+')':'';
        const notes=[];
        if(volumeSource==='active'){
          if(known){
            notes.push('Based on active US listings');
            if(asOf)notes.push(when(asOf));
            if(inventory?.sync?.error)notes.push('Sync delayed');
          }else notes.push(busy?'Checking active listings…':'Active count unavailable');
        }else notes.push(volumeSource==='target'?'Listing target':sandbox?'Sandbox estimate':'Custom estimate');
        if(eligible>0)notes.push(formatted(eligible)+' in select categories');
        sourceNote.textContent=notes.join(' · ');
      }
      async function syncInventory(){
        if(tools.hidden)return;
        const id=++inventoryRequest;
        busy=true;sourceCaption();
        try{
          const data=await source.overview();
          if(!present()||id!==inventoryRequest)return;
          inventory=data;
        }catch{
          if(!present()||id!==inventoryRequest)return;
          inventory=inventory?{...inventory,sync:{...inventory.sync,error:true}}:null;
        }
        busy=false;
        const activeCount=inventory?.active_fixed_us;
        if(volumeSource==='active'){
          const valid=Number.isInteger(activeCount)&&activeCount>=0&&activeCount<=10000000;
          setVolume(valid?activeCount:null,'active');
        }else paint('cost');
      }
      shell.addEventListener('update-inventory',()=>{
        if(tools.hidden){inventory=null;return;}
        syncInventory();
      });
      useActive.onclick=()=>setVolume(inventory.active_fixed_us,'active');
      useGoal.onclick=()=>setVolume(inventory.goal,'target');
      toggle.onclick=()=>{
        tools.hidden=!tools.hidden;
        toggle.setAttribute('aria-expanded',String(!tools.hidden));
        find('.sh-more').hidden=tools.hidden;
        if(!tools.hidden){
          if(!inventory&&!busy)syncInventory();
          reveal([tools]);
        }
        paint('cost');
      };
      number.oninput=()=>setVolume(parseCount(number),'manual',false);
      category.oninput=()=>{eligible=parseCount(category);paint('cost');};
      for(const input of [number,category])input.onblur=()=>{
        const value=parseCount(input);
        if(value!==null)input.value=formatted(value);
      };
      slider.oninput=()=>{
        volume=model.sliderVolume(slider.valueAsNumber,ceiling);
        volumeSource='manual';number.value=formatted(volume);
        slider.setAttribute('aria-valuetext',formatted(volume)+' insertions');
        paint('cost');
      };
      slider.onchange=()=>simulation?.send({type:'volume',value:volume});
      function paint(reason){
        const missing=volume==null,badCategory=eligible==null||(!missing&&eligible>volume);
        const estimating=!tools.hidden&&!missing&&!badCategory;
        const invalid=!tools.hidden&&((missing&&volumeSource==='manual')||badCategory);
        number.setAttribute('aria-invalid',String(missing&&volumeSource==='manual'));
        category.setAttribute('aria-invalid',String(badCategory));
        sourceCaption();
        const prior=verified?active():null;
        const comparison=model.comparePlans(choice,estimating?volume:0,prior,estimating?eligible:0);
        const {lowest,rows}=comparison;
        const estimateBox=find('.sh-estimate');
        estimateBox.classList.toggle('is-invalid',invalid);
        estimateBox.textContent=missing?(busy&&volumeSource==='active'?'':'Enter a whole number from 0 to 10,000,000.'):
          badCategory?'Check the select-category count below.':
          lowest.length?'Lowest estimate · '+lowest.map(a=>a.plan.name).join(' / ')+' '+fmt(lowest[0].total)+'/mo':'';
        if(badCategory&&!tools.hidden)find('.sh-more').open=true;
        cards.forEach((b,i)=>{
          const p=plans[i],row=rows[i],unavailable=!row;
          const pressed=p===selected,isCurrent=p===plan&&verified&&choice===prior.term;
          const price=b.querySelector('.sh-price strong');
          const label=b.querySelector('.sh-plan-cost');
          const rate=unavailable?'Yearly only':usd(p[choice]);
          if(price.textContent!==rate)price.textContent=rate;
          b.disabled=unavailable;
          b.setAttribute('aria-pressed',String(pressed));
          b.classList.toggle('sh-low',estimating&&lowest.includes(row));
          b.classList.toggle('sh-current',isCurrent);
          b.setAttribute('aria-label',p.name+' Store, '+(unavailable?'Yearly only':termName(choice)+', '+rate+' base per month')+
            ', '+formatted(p.limit)+' fixed-price insertions per month, '+usd(p.extra)+' per extra'+
            (estimating&&row?', estimated '+fmt(row.total)+' per month':'')+(isCurrent?', current plan, billing details':''));
          label.hidden=!estimating||unavailable;
          if(!label.hidden){
            label.querySelector('small').textContent=lowest.includes(row)?'Lowest / mo':'Est. / mo';
            label.querySelector('b').textContent=fmt(row.total);
          }
        });
        if(reason==='term')reveal(cards.filter(b=>!b.disabled).map(b=>b.querySelector('.sh-price strong')),choice==='monthly'?5:-5);
        if(reason==='choice'&&selected)reveal([cards[plans.indexOf(selected)].querySelector('.sh-radio svg')],-3);
        const unchanged=verified&&selected===plan&&choice===prior.term;
        const wasHidden=panel.hidden;
        panel.hidden=!selected||(unchanged&&!estimating&&!invalid);
        if(panel.hidden)return;
        const anchor=cards[plans.indexOf(selected)],row=rows[plans.indexOf(selected)];
        if(panel.previousElementSibling!==anchor)anchor.after(panel);
        const delta=row.delta;
        const comparisonText=delta==null?'':delta===0?'Same as current':fmt(Math.abs(delta))+(delta>0?' more':' less')+'/mo vs current';
        const change=invalid?'Check your insertion count':unchanged?'Current plan':comparisonText;
        const details=invalid?[]:[fmt(row.base)+' base'];
        if(estimating)details.push(row.extra?formatted(row.extra)+' extra × '+usd(selected.extra)+' = '+fmt(row.overage):'No overage');
        if(!invalid)details.push(fmt(row.year)+' over 12 months');
        find('.sh-delta').innerHTML=`<strong>${selected.name} · ${termName(choice)}${!invalid?' · '+fmt(row.total)+'/mo':''}</strong>
          ${change?`<span class="sh-impact" data-effect="${invalid?'invalid':delta<0?'saving':'normal'}">${change}</span>`:''}
          <span class="sh-formula">${details.join(' · ')}</span>`;
        const reviewBtn=find('[data-review]');
        reviewBtn.disabled=invalid&&!pending;
        const compare=unchanged&&plan[alternateTerm()]!=null?'Compare '+termName(alternateTerm()).toLowerCase():'Billing details';
        reviewBtn.textContent=pending?'View scheduled change':unchanged?compare:verified&&selected===plan?'Review '+termName(choice).toLowerCase():noPlan?'Review plan':'Review change';
        find('[data-clear-plan]').hidden=unchanged;
        if(reason==='choice'&&panel.offsetWidth)panel.scrollIntoView({block:'nearest',inline:'nearest'});
        if(reason==='choice'||reason==='term')reveal([wasHidden?panel:find('.sh-delta')]);
      }
      syncInventory();
      setVolume(volume,volumeSource);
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
      const usage=!cancel&&!find('.sh-cost-tools').hidden?estimate(picked,term,volume,eligible):null;
      const existing=verified&&usage?estimate(byId(prior.id),prior.term,volume,eligible):null;
      const difference=existing?usage.total-existing.total:null;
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
          ${kv('Current plan',currentName)}
          ${usage?kv('Monthly insertions',formatted(volume))+
            (eligible?kv('In select categories',formatted(eligible)):'')+
            kv('Extra insertion fees',fmt(usage.overage))+
            kv('Estimated monthly cost',fmt(usage.total),'sh-total')+
            (difference==null?'':kv('Compared with current',difference===0?'No change':fmt(Math.abs(difference))+(difference>0?' more/mo':' less/mo')))+
            kv('12 months at this volume',fmt(usage.total*12)):''}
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
      const mini=verified?kv('Subscription',title(prior)+' · '+termName(prior.term))+kv('Monthly base rate',usd(info.price))+
        kv('Included fixed-price insertions',formatted(plan.limit)+'/mo')+kv('Per extra insertion',usd(plan.extra)):'';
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
        <div class="sh-bill-header"><h3>Recent charges</h3><button type="button" data-bill-refresh>${icon('refresh')}Refresh</button></div>
        <div class="sh-bills" aria-live="polite"></div>`,billingActions());
      bindBilling();
      const box=find('.sh-bills'),refresh=find('[data-bill-refresh]');
      function paintCharges(data,fees,status){
        const item=r=>{
          const span=labelDate(r.at),range=r.period?.split(' - ');
          const period=range?.length===2?' · '+labelDate(range[0],false)+' – '+labelDate(range[1]):'';
          return `<li><div><strong>${esc(feeLabels[r.kind])}</strong><span>${esc(span+period)}</span></div><b class="${r.entry==='CREDIT'?'sh-credit':''}">${r.entry==='CREDIT'?'Credit ':''}${esc(money({currency:r.currency,value:r.value}))}</b></li>`;
        };
        const sync=data.sync?.asOf?'Synced '+when(data.sync.asOf):'Sync time unavailable';
        const wasOpen=!!box.querySelector('details[open]');
        box.innerHTML=`<p class="sh-muted">${data.sync?.delayed?'Sync delayed · ':''}${esc(sync)}</p>
          ${fees.length?`<ul class="sh-fees">${fees.slice(0,3).map(item).join('')}</ul>`:
            '<p>No Store billing records in the latest sync.</p>'}
          ${fees.length>3?`<details class="sh-other" ${wasOpen?'open':''}><summary>Earlier charges (${fees.length-3}) ${icon('down')}</summary>
            <ul class="sh-fees">${fees.slice(3).map(item).join('')}</ul></details>`:''}
          ${status?`<p class="sh-muted">${esc(status)}</p>`:''}
          ${fees.some(x=>x.kind==='OTHER_FEES')?'<p class="sh-muted">Other fees are not confirmed subscription charges.</p>':''}`;
      }
      async function refreshBills(force=false){
        if(refresh.disabled)return;
        refresh.disabled=true;
        if(force)source.invalidate('billing');
        if(!box.children.length)box.innerHTML=loading('Checking fees…');
        try{
          const data=await source.billing();
          if(!present()||!box.isConnected)return;
          const fees=data.rows.filter(x=>Object.hasOwn(feeLabels,x.kind));
          const latest=fees[0],date=latest?.at?.slice(0,10);
          const age=Date.now()-Date.parse(date);
          if(latest?.kind!=='OTHER_FEES'||!(age>=0&&age<=119*86400000)||!source.billingCheck){
            paintCharges(data,fees,'');
            return;
          }
          paintCharges(data,fees,'Checking the latest fee with eBay…');
          try{
            const check=await source.billingCheck(date);
            if(!present()||!box.isConnected)return;
            fees[0]=model.confirmFee(latest,check.rows);
            const verified=fees[0]!==latest;
            paintCharges(data,fees,verified?'Latest fee verified with eBay.':
              check.partial?'eBay returned partial billing data for this date.':'');
          }catch{
            if(present()&&box.isConnected)paintCharges(data,fees,'Live verification unavailable. Showing synced records.');
          }
        }catch{
          if(present()&&box.isConnected)box.textContent='Billing activity unavailable. Refresh or check eBay Transactions.';
        }finally{refresh.disabled=false;}
      }
      refresh.onclick=()=>refreshBills(true);
      refreshBills();
    }
  }
  root.SellerSubscriptions={mount};
})(window);
