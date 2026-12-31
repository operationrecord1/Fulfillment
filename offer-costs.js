'use strict';
const CostEditor=(()=>{
  const {money,quote,status,parse}=CostModel;
  const pencil='<svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="m4 15.7-.9 5.2 5.2-1L20 8.2a2.5 2.5 0 0 0 0-3.6l-.6-.6a2.5 2.5 0 0 0-3.6 0L4 15.7ZM13.8 6l4.2 4.2M4.1 15.6l4.3 4.3"/></svg>';
  function summary(q){
    const state=status(q),missing=state.key==='unknown';
    const amount=missing?'<p class="ce-empty">Add a price to estimate your profit.</p>':
      `<div class="ce-values"><strong>${state.amount}</strong><span>${state.margin.replace('<','&lt;')} margin</span></div>`;
    return `<div class="price ce-card ${state.key}" data-outcome="${state.key}">
      <div class="ce-strip">
        <div><div class="ce-label">${state.title}</div>${amount}</div>
        <button class="push" type="button" id="edit-costs" aria-haspopup="dialog" aria-controls="cost-editor" onclick="edit()">
        ${pencil}${missing?'Add price':'Edit costs'}</button>
      </div>`;
  }
  // The offer card stays in its frame. Use the full workspace viewport for
  // the native dialog, keeping every input bound to its originating desk.
  const editor=document.getElementById('cost-editor');
  const lookup=id=>editor.querySelector('#'+id);
  const desk=document.querySelector('.layout>article');
  const sheet=document.getElementById('offer-cost-style');
  let host=document;
  if(window.frameElement){
    host=window.frameElement.ownerDocument;
    if(!host.getElementById(sheet.id)){
      const copy=host.createElement('link');
      copy.id=sheet.id;copy.rel='stylesheet';copy.href=sheet.href;
      host.head.append(copy);
    }
  }
  function syncLabel(){
    const label=desk.querySelector('.sf-offer-prices dt');
    if(!label)return;
    const style=getComputedStyle(label);
    editor.style.setProperty('--offer-size',style.fontSize);
    editor.style.setProperty('--offer-tracking',style.letterSpacing);
  }
  const labelObserver=new ResizeObserver(syncLabel);
  const keys=['cost','extra','fee','ship'];
  const formatted=(key,value)=>value==null?'':(key==='cost'||key==='ship')?(value/100).toFixed(2):String(value);
  const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active,returning;
  function preview({showAll=false}={}){
    const form=editor.querySelector('form');
    const {price,qty,terms}=active;
    const next={...terms};
    let firstError=null;
    for(const key of keys){
      const input=form.elements.namedItem(key);
      const read=parse(input.value,key);
      const error=lookup('ce-'+key+'-error');
      const visible=Boolean(read.error&&(showAll||input.dataset.visited||input.value.trim()));
      if(read.error)firstError ||= input;
      error.hidden=!visible;
      error.textContent=visible?read.error:'';
      input.setAttribute('aria-invalid',String(visible));
      if(!read.error) next[key]=read.value;
    }
    const q=firstError?null:quote(price,qty,next);
    const state=q?status(q):{key:'unknown',title:'Estimated profit',amount:'—',margin:''};
    const panel=editor.querySelector('.ce-result');
    panel.dataset.outcome=state.key;
    lookup('ce-state').textContent=state.title;
    lookup('ce-profit').textContent=state.amount;
    lookup('ce-margin').textContent=state.margin?state.margin+' margin':'';
    lookup('ce-total').textContent=money(q?.total);
    lookup('ce-save').setAttribute('aria-disabled',String(!!firstError));
    return {firstError,next,q};
  }
  function leave(save=false){
    if(!active||returning)return;
    const dialog=editor;
    const data=save?preview({showAll:true}):null;
    if(data?.firstError){data.firstError.focus();return}
    const session=active;
    if(save&&session.save(data.next)===false){
      const error=lookup('ce-storage-error');
      error.textContent='Could not save costs in this session. Check browser storage and try again.';
      error.hidden=false;
      return;
    }
    returning=true;
    const finish=()=>{
      if(active!==session)return;
      dialog.close();
      dialog.removeAttribute('data-leaving');
      labelObserver.disconnect();
      if(host!==document)document.body.append(dialog);
      document.documentElement.removeAttribute('data-editing-costs');
      active=null;
      returning=false;
      session.afterClose();
      if(save){
        const card=document.querySelector('.ce-card');
        if(card&&!reduce()&&card.animate)card.querySelector('.ce-strip').animate(
          [{backgroundColor:'var(--ce-wash)'},{backgroundColor:'transparent'}],
          {duration:780,easing:'ease-out'});
        const state=status(data.q);
        document.querySelector('.ce-announce').textContent='Costs saved. '+state.title+' '+state.amount+'.';
      }
      document.getElementById('edit-costs')?.focus({preventScroll:true});
    };
    if(reduce()||!dialog.animate){finish();return}
    dialog.dataset.leaving='true';
    const motion=dialog.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(6px)'}],
      {duration:135,easing:'ease-in',fill:'forwards'});
    motion.finished.then(()=>{finish();motion.cancel()},finish);
  }
  function init(){
    const dialog=editor;
    const form=dialog.querySelector('form');
    form.addEventListener('input',()=>preview());
    form.addEventListener('focusout',event=>{
      const field=event.target;
      if(!active||returning||!keys.includes(field.name))return;
      field.dataset.visited='yes';
      const parsed=parse(field.value,field.name);
      if(!parsed.error)field.value=formatted(field.name,parsed.value);
      preview();
    });
    form.addEventListener('submit',e=>{e.preventDefault();leave(true)});
    lookup('ce-cancel').addEventListener('click',()=>leave());
    dialog.addEventListener('cancel',e=>{e.preventDefault();leave()});
    const outside=e=>{
      const r=dialog.getBoundingClientRect();
      return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
    };
    let downOutside=false;
    dialog.addEventListener('pointerdown',e=>{downOutside=outside(e)});
    dialog.addEventListener('click',e=>{if(downOutside&&outside(e))leave();downOutside=false});
    for(const key of keys){
      const field=form.elements.namedItem(key);
      field.setAttribute('aria-label',field.labels[0].textContent+
        (key==='fee'||key==='extra'?' in percent':' in dollars'));
      field.closest('.ce-control').addEventListener('click',e=>{if(e.target!==field)field.focus()});
    }
  }
  function open(options){
    if(active)return;
    active=options;
    const {price,qty,terms,multiple}=options;
    const dialog=editor;
    if(!dialog.dataset.ready){init();dialog.dataset.ready='true'}
    lookup('ce-storage-error').hidden=true;
    const form=dialog.querySelector('form');
    for(const key of keys){
      const input=form.elements.namedItem(key);
      input.value=formatted(key,terms[key]);
      delete input.dataset.visited;
    }
    const initial=quote(price,qty,terms);
    lookup('cost-title').textContent=terms.cost==null?'Add Amazon price':'Edit costs';
    lookup('cost-intro').textContent=multiple?
      `These costs apply to every offer on this listing. Previewing ${money(initial.gross)} for ${qty} ${qty===1?'item':'items'}.`:
      `Preview profit on this ${money(initial.gross)} offer for ${qty} ${qty===1?'item':'items'}.`;
    lookup('ce-fee-help').textContent=`Of offer total + ${money(initial.fixed)} per order`;
    lookup('ce-cost-help').textContent=qty===1?'Per item':`Per item · ${qty} items`;
    const note=lookup('ce-rate-note');
    const notes=[];
    if(terms.plus)notes.push('The Top Rated Plus estimate discounts the percentage fee by 10%.');
    if(terms.ad===null)notes.push('Includes an estimated 7% promotion fee.');
    else if(terms.ad)notes.push(`Includes a ${terms.ad}% promotion fee of ${money(initial.promo)}.`);
    note.textContent=notes.join(' ');
    note.hidden=!notes.length;
    document.querySelector('.ce-announce').textContent='';
    preview();
    document.documentElement.setAttribute('data-editing-costs','');
    if(host!==document)host.body.append(dialog);
    syncLabel();
    labelObserver.observe(desk);
    dialog.showModal();dialog.scrollTop=0;
    if(terms.cost===null && matchMedia('(pointer:fine)').matches)lookup('ce-cost').focus();
  }
  function dispose(){
    active=null;
    returning=false;
    labelObserver.disconnect();
    document.documentElement.removeAttribute('data-editing-costs');
    if(editor.open)editor.close();
    editor.remove();
  }
  return {summary,open,dispose,get opened(){return !!active}};
})();
