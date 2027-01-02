'use strict';
function error(message,selector){
  $('#error').textContent=message;
  const field=selector&&sheet.querySelector(selector);
  if(field){field.setAttribute('aria-invalid','true');field.focus()}
  $('#error').scrollIntoView({block:'nearest'});
}
function scenarios(){
  view='scenarios';
  show('Preview scenarios',`<div class="scenarioList">${ReturnFlow.scenarios.map(([key,t,d,ic])=>button('group',`<span class="scenarioIcon">${icon(ic,20)}</span><span><strong>${t}</strong><small>${d}</small></span>${group===key?icon('check',17):''}`,'option',`data-key="${key}" ${key===group?'aria-current="true"':''}`)).join('')}</div>`,cancel('Close'),{cls:'wide'});
}
function order(){
  const price=c.ordered*c.product.price, tax=Math.round(c.tax*c.ordered/c.quantity);
  show('Order details',`${mini()}<dl class="details modalDetails">
    ${pair('Buyer',c.buyer)}${orderPairs(c)}${pair('Item ID',copy('item ID',c.product.item))}${pair('Seller SKU',copy('SKU',c.product.sku))}
    ${pair('Quantity ordered',c.ordered)}${pair(c.flow==='replace'?'Qty to replace':'Quantity to return',c.quantity)}
    ${pair('Price per item',usd(c.product.price))}${pair('Sales tax',usd(tax))}${pair('Order total',usd(price+tax),'sum')}
  </dl>`,doneButton());
}
function proof(){
  show('Buyer photo',`<img class="evidence" src="assets/damaged.jpg" alt="A crack in the red receiver inside the shipping box"><p class="caption"><strong>${c.buyer}</strong> · ${date(c.requested,true)}</p>${sub(c.comment)}`,doneButton(),{cls:'wide'});
}
function reset(){
  const changed=journal.count();
  if(!changed){restoreDefaults();return}
  show('Reset preview?',sub('This restores every sample case, including its original history. Your changes to '+changed+' sample case'+(changed===1?'':'s')+' will be cleared.'),cancel()+primary('resetAll','Reset preview'),{mode:true});
}
function restoreDefaults(){
  if(sheet.open)closeSheet();
  playback.reset();unseen.clear();journal.reset();model.clear();
  pick(active);announce('Preview reset');
}
function message(issue=false){
  view=issue?'issue':'message';
  const comments=c.history.filter(h=>h.kind==='chat'&&h.title.startsWith('You messaged')).reverse();
  const history=issue?sub('Explain what was wrong with the returned item. This moves the refund to review.'):
    `<div class="conversation"><div><strong>${c.buyer}</strong><p>${c.comment||'No comment from the buyer.'}</p></div>
    ${comments.map(ev=>`<div class="mine"><strong>You</strong><p>${escapeText(ev.body)}</p></div>`).join('')}</div>`;
  show(issue?'Report an issue':'Message buyer',history+`<label class="field">${issue?'What went wrong?':'Your message'}<textarea id="note" rows="4" maxlength="1000" placeholder="${issue?'Describe the returned item':'Write a reply to '+c.buyer}" autofocus></textarea></label>
    <div class="fieldNote"><span>${issue?'Saved in the preview only.':'This message stays in the preview.'}</span><span id="used">0 / 1,000</span></div>`,cancel()+confirm(view,issue?'Submit report':'Send message'),{mode:true});
  $('#note').addEventListener('input',()=>{$('#used').textContent=$('#note').value.length+' / 1,000'});
  const list=$('.conversation');if(list)list.scrollTop=list.scrollHeight;
}
const opt=(id,group,value,description,selected)=>`<label class="radio"><input type="radio" name="${group}" value="${id}" ${selected?'checked':''}><span><strong>${value}</strong><small>${description}</small></span></label>`;
const carrierList=['USPS','UPS','FedEx','DHL'];
const trackingSamples={USPS:'9400 0000 0000 0000 0045 32',UPS:'1ZTEST234057190842',FedEx:'100000001239',DHL:'1000010103'};
function trackingFields(){
  return `<div class="shippingFields"><label class="field">Carrier<span class="select"><select id="carrier">${carrierList.map(v=>`<option ${draft.carrier===v?'selected':''}>${v}</option>`).join('')}</select>${icon('down',16)}</span></label>
    <label class="field">Tracking number<input id="tracking" value="${escapeText(draft.tracking||'')}" placeholder="Enter tracking number" maxlength="46" autocomplete="off"></label></div>
    ${button('sampleTracking','Use sample tracking','bare')}`;
}
const methods=['Get an eBay label','Upload a label','Confirm you sent a label'];
function editShipping(sending=false){
  view=sending?'ship':'label';
  const descriptions=['USPS Ground Advantage · '+usd(485*c.quantity),'Choose a PDF or an image on this device.','Enter the tracking details you already shared.'];
  if(!draft.method)draft.method=methods[0];
  show(sending?'Ship the replacement':'Provide a return label',
    (sending?mini()+sub('Add tracking for the replacement package.')+'<div id="shipFields"></div>':
    `<fieldset class="choices"><legend class="sr">Return label method</legend>${methods.map((m,i)=>opt(i,'method',m,descriptions[i],draft.method===m)).join('')}</fieldset>
      <div id="shipFields"></div>`),
    cancel(draft.guided?'Later':'Cancel')+primary('shippingNext',sending?'Review shipment':'Review label'),{mode:true});
  if(draft.guided){
    const line=sending?'Replacement approved. Add tracking when it ships.':'Return accepted. You can provide the label now or later.';
    sheet.querySelector('.dialogBody').insertAdjacentHTML('afterbegin',`<p class="guided">${icon('checkCircle',17)}${line}</p>`);
  }
  function fields(){
    if(sending){$('#shipFields').innerHTML=trackingFields();return}
    if($('#tracking')){draft.tracking=$('#tracking').value;draft.carrier=$('#carrier').value}
    const method=Number(sheet.querySelector('[name=method]:checked').value);
    draft.method=methods[method];$('#error').textContent='';
    $('#shipFields').innerHTML=method===0?sub('Create a sample prepaid label for the buyer. No postage will be purchased.'):
      (method===1?`<div class="fileRow"><label class="fileChoice">${icon('file')}<span id="fileName">${escapeText(draft.file||'Choose a label')}</span><input type="file" id="upload" accept=".pdf,.jpg,.jpeg,.png"></label>${button('sampleFile','Use sample label','bare')}</div><small class="hint">Only the file name is used. Nothing is uploaded.</small>`:'')+trackingFields();
    if($('#upload'))$('#upload').addEventListener('change',e=>{
      const file=e.target.files[0];if(!file)return;
      if(!/\.(png|jpe?g|pdf)$/i.test(file.name)){draft.file='';$('#fileName').textContent='Choose a label';error('Choose a PDF, JPG or PNG label.');return}
      draft.file=file.name;$('#fileName').textContent=draft.file;
    });
  }
  sheet.querySelectorAll('[name=method]').forEach(el=>el.addEventListener('change',fields));fields();
}
function reviewShipping(){
  const sending=view==='ship';
  const auto=!sending&&draft.method===methods[0];
  draft.carrier=auto?'USPS':$('#carrier').value;
  draft.tracking=auto?trackingSamples.USPS:$('#tracking').value.trim();
  draft.fee=auto?485*c.quantity:null;
  const problem=Returns.validateShip(draft);if(problem)return error(problem,problem.includes('file')?'#upload':'#tracking');
  show(sending?'Review shipment':'Review return label',
    mini()+`<dl class="details modalDetails">${!sending?pair('Method',draft.method):''}
      ${pair('Carrier',draft.carrier)}${pair('Tracking',escapeText(draft.tracking))}
      ${!sending&&draft.method===methods[1]?pair('Label',escapeText(draft.file)):''}
      ${auto?pair('Label cost',usd(draft.fee),'sum'):''}</dl>`+
    sub(sending?'The preview will track delivery of the replacement.':'The case will move to waiting for the buyer to ship.'),
    button('backShipping','Back')+confirm(view,sending?'Confirm shipment':auto?'Provide label':draft.method===methods[1]?'Confirm upload':'Confirm label'),{mode:true});
}

function editRefund(){
  view='refund';
  const partial=!['refund','transit'].includes(c.stage);
  const fullHint=c.receivedAt?'The return was delivered. Confirm its condition first.':c.stage==='transit'?'The package is still in transit. The refund will close the case.':'The buyer keeps the item. This closes the case immediately.';
  const options=opt('full','type','Full refund · '+usd(total(c)),fullHint,!draft.partial)+
      (partial?opt('partial','type','Offer a partial refund','If the buyer accepts, they keep the item.',draft.partial):'');
  show(c.stage==='refund'?'Review refund':'Offer a refund',mini()+`<fieldset class="choices"><legend class="sr">Refund type</legend>${options}</fieldset>
    <div id="partial" ${draft.partial?'':'hidden'}><label class="field">Offer amount<span class="currency"><span>$</span><input type="text" id="dollars" inputmode="decimal" autocomplete="off" placeholder="0.00" maxlength="10" value="${escapeText(draft.amount||'')}"></span></label>
      <small class="hint">Offer between $0.01 and ${usd(total(c)-1)}.</small>
      <label class="field">Message to buyer (optional)<textarea id="note" rows="3" maxlength="500" placeholder="Explain your offer">${escapeText(draft.text||'')}</textarea></label></div>`,
    cancel()+primary('refundNext','Review amount'),{mode:true});
  sheet.querySelectorAll('[name=type]').forEach(el=>el.addEventListener('change',()=>{
    draft.partial=el.value==='partial';$('#partial').hidden=!draft.partial;
    $('#error').textContent='';if(draft.partial)$('#dollars').focus();
  }));
}
function reviewRefund(){
  const partial=draft.partial;
  draft.amount=$('#dollars').value.trim();
  draft.value=partial?Returns.amount(draft.amount):total(c);
  if(partial&&!(draft.value>0&&draft.value<total(c)))return error('Enter an amount between $0.01 and '+usd(total(c)-1)+'.','#dollars');
  draft.text=partial?$('#note').value.trim():'';
  const t=partial?'Review partial refund':'Confirm full refund';
  show(t,mini()+`<dl class="details modalDetails">${pair('Request amount',usd(total(c)))}
      ${pair(partial?'Your offer':'Buyer receives',usd(draft.value),'sum')}</dl>`+
    (draft.text?`<p class="quote">${escapeText(draft.text)}</p>`:'')+
    sub(partial?'The buyer can accept or decline the offer. The case stays open until they respond.':
      (c.receivedAt?'You received the returned item. ':c.stage==='transit'?'The return is still in transit. ':'The buyer can keep the item. ')+'This will close the sample case. No money will move.'),
    button('backRefund','Back')+confirm('refund',partial?'Send offer':'Refund '+usd(draft.value)),{mode:true});
}
function reply(){
  show('Preview buyer’s reply',mini()+sub('You offered '+usd(c.offer)+'. Choose a response to see what happens next.'),
    cancel()+button('commit','Buyer declines','control','data-action="no"')+confirm('yes','Buyer accepts'),{mode:true});
}
function approve(key){
  const rep=key==='replace';
  show(rep?'Approve replacement?':'Accept this return?',mini()+
    `<dl class="details modalDetails">${pair('Reason',c.reason)}${rep?pair('Available stock',c.stock+' units')+pair('Buyer pays',usd(0)):pair('Request amount',usd(total(c)))}</dl>`+
    sub(rep?'Approve the replacement and reserve one unit. You can add tracking next. The buyer keeps the damaged item in this example.':'Accept this request to open the label options. You can supply the label now or later.'),
    cancel()+confirm(key,rep?'Approve & continue':'Accept & continue'),{mode:true});
}
function track(){
  const waiting=c.stage==='waiting',rep=c.stage==='outbound';
  const method=['eBay label','Uploaded label','Shared directly'][methods.indexOf(c.labelMethod)]||c.labelMethod;
  show(rep?'Replacement tracking':'Return tracking',mini()+`<dl class="details modalDetails">
    ${pair('Carrier',c.carrier)}${pair('Tracking',copy('tracking number',c.tracking))}
    ${!rep?pair('Label',method):''}
    ${pair(waiting?'Buyer ships by':'Expected delivery',date(c.deadline,true))}</dl>`+
    `<div class="trackEvent">${icon(waiting?'label':'truck',21)}<div><strong>${waiting?'Waiting for the first scan':rep?'Replacement on the way':'Return on the way'}</strong><small>${fullDate(waiting?c.labelAt:c.shippedAt)}</small></div></div>`+
    sub(waiting?'Simulate the carrier’s first scan to see the return in transit.':rep?'Simulate delivery to the buyer to close this case.':'Simulate delivery to review the refund.'),
    cancel('Close')+confirm('advance',waiting?'Simulate shipment':'Simulate delivery'),{mode:true});
}
function receipt(){
  const issue=c.stage==='issue', rep=c.stage==='replaced';
  show(issue?'Issue report':rep?'Replacement summary':'Refund receipt',mini()+
    `<dl class="details modalDetails">${pair(requestName(c)+' ID',copy('case ID',c.id))}${pair('Order ID',copy('order ID',c.order))}
      ${pair(issue?'Reported':'Closed',date(c.reportedAt||c.closedAt,true))}
      ${c.tracking?pair('Tracking',copy('tracking number',c.tracking)):''}
      ${issue?pair('Status','Under review'):rep?pair('Buyer paid',usd(0),'sum'):pair('Refund type',c.refund===total(c)?'Full refund':'Partial refund')+pair('Refunded',usd(c.refund),'sum')}
    </dl>${issue?`<p class="quote">${escapeText(c.report)}</p>`:''}`,doneButton(),{mode:true});
}
function commit(action){
  const payload=['message','issue'].includes(action)?{text:$('#note').value}:draft;
  const was=c.stage;
  const message=journal.apply(group,c,action,payload);
  if(message)return error(message,'#note');
  if(was!==c.stage)playback.clear(c);
  closeSheet();detail=-1;more=false;render();
  const target=$('#statusTitle');
  target.focus({preventScroll:true});
  if(target.getBoundingClientRect().top<0)target.scrollIntoView({block:'start'});
  if(action==='review'||action==='replace'){
    draft={guided:true};
    editShipping(action==='replace');return;
  }
  const notes={message:'Message added to history',no:'Buyer declined the offer',yes:'Partial refund issued',label:'Return label provided',ship:'Replacement tracking added',refund:c.stage==='offered'?'Refund offer sent':'Refund issued',issue:'Issue reported',advance:c.history[0].title};
  announce(notes[action]||states[c.stage][0]);
}
const handlers={
  ...sharedActions,scenarios,proof,reset,
  group:b=>openGroup(b.dataset.key),resetAll:restoreDefaults,playUpdates:()=>toggleUpdates(),
  label:()=>editShipping(),ship:()=>editShipping(true),track,reply,receipt,
  review:()=>approve('review'),replace:()=>approve('replace'),
  refund:editRefund,backRefund:editRefund,refundNext:reviewRefund,
  message:()=>message(false),issue:()=>message(true),
  backShipping:()=>editShipping(view==='ship'),shippingNext:reviewShipping,
  sampleTracking(){ $('#tracking').value=trackingSamples[$('#carrier').value];$('#error').textContent='';$('#tracking').removeAttribute('aria-invalid') },
  sampleFile(){ draft.file='return-label.pdf';$('#fileName').textContent=draft.file;$('#upload').value='';handlers.sampleTracking() },
  cancel:closeSheet,commit:b=>commit(b.dataset.action)
};
bindDesk(handlers);
sheet.addEventListener('input',e=>{if($('#error'))$('#error').textContent='';e.target.removeAttribute('aria-invalid')});
