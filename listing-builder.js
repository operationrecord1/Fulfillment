import {mountCategoryPicker} from './listing-category-picker.mjs?v=category-ebay2';
import {createReadCache} from './listing-category-cache.mjs?v=category-ebay2';
import {resolveCategoryFallback} from './listing-category-fallback.mjs?v=category-ebay2';
import {latestCategoryRequest,retryCategoryRead} from './listing-category.mjs?v=category-ebay2';
import {categoryInput,categoryReview,categoryConfirmationKey} from './supabase/functions/listing-builder/category.mjs?v=category-ebay2';
import {mountDescriptionEditor,cleanDescription} from './listing-description-editor.mjs?v=variation-import1';
import {installImageTooltips} from './listing-image-tooltips.mjs?v=variation-import1';
import {mountAspectPicker,readAspect,writeAspect,checkAspectValue} from './listing-specifics.mjs?v=variation-import1';
import {detectSupplier} from './listing-source.mjs';
import {amazonSource,parseAmazon} from './supabase/functions/listing-builder/amazon.mjs?v=description3';
import {allowedValues,conditionNames} from './supabase/functions/listing-builder/model.mjs';
const $=s=>document.querySelector(s),form=$('#editor'),notice=$('#notice');
const params=new URLSearchParams(location.search),draftView=params.get('view')==='drafts';
if(draftView)document.documentElement.classList.add('listing-drafts-page');
const accordion=params.get('accordion')==='1';let editorInitialized=false;if(accordion){document.body.classList.add('accordion-editor');document.documentElement.classList.add('listing-accordion-page');}if(!draftView&&!params.get('id'))document.body.classList.add('url-first');if(params.get('id')){document.body.classList.add('saved-draft-editor');document.querySelector('.product-heading')?.remove();const caption=document.querySelector('#amazon-origin');document.querySelector('.product-title')?.after(caption);}
const embedded=params.get('embedded')==='1';if(embedded)document.body.classList.add('embedded');
let id=params.get('id')||crypto.randomUUID(),revision=0,storeId=params.get('store')||undefined,images=[],mainPhotoIndex=0,variants=[],meta=null,metadataSerial=0,dirty=false,busy=false,state='draft',categoryName='',loadedCategory='',amazonImport=null,omittedAspects=[];
const storage={getItem:k=>sessionStorage.getItem(k)||localStorage.getItem(k),setItem:(k,v)=>{const keep=localStorage.getItem('fulfillment-remember')==='true';(keep?sessionStorage:localStorage).removeItem(k);(keep?localStorage:sessionStorage).setItem(k,v);},removeItem:k=>{sessionStorage.removeItem(k);localStorage.removeItem(k);}};
const client=window.supabase?.createClient('https://glsuoigdjvoojlfyfznq.supabase.co','sb_publishable_FQ-ki5qoIMTizJProupoBw_tJH6apH5',{auth:{storage,persistSession:true}});
const field=n=>form.elements.namedItem(n);
const descriptionEditor=mountDescriptionEditor(field('description'));
function message(text,error=false){notice.textContent=text;notice.classList.toggle('error',error);}
async function api(action,extra={}){
 if(accordion&&['bootstrap','get'].includes(action)){let shared;try{shared=window.parent.readListingDraft;}catch{}if(shared)return shared(window,id,action,extra);}
 if(!client)throw Error('The sign-in library could not load. Reload this page.');
 const {data,error}=await client.functions.invoke('listing-builder',{body:{action,store_id:storeId,...extra}});
 if(error){let detail;try{detail=await error.context.json();}catch{}const failure=Error(detail?.errors?.join('\n')||detail?.error||error.message);failure.status=error.context?.status;throw failure;}
 if(data?.error)throw Error(data.error);if(data?.errors?.length)throw Error(data.errors.join('\n'));return data;
}
function option(select,value,label){const o=new Option(label,value);select.append(o);return o;}
function aspectData(){const data={};for(const e of form.querySelectorAll('[data-aspect]')){const v=e.multiple?[...e.selectedOptions].map(o=>o.value):e.value.trim();if(v.length)data[e.dataset.aspect]=Array.isArray(v)?v:[v];}return data;}
function collect(){descriptionEditor.sync();if(document.querySelector('.aspect-row.is-editing'))throw Error('Confirm or cancel the open item-specific edits first.');for(const [i,row] of [...document.querySelectorAll('.variant')].entries()){for(const e of row.querySelectorAll('[data-variant-aspect]'))variants[i].aspects[e.dataset.variantAspect]=e.value?[e.value]:[];for(const e of row.querySelectorAll('[data-variant-field]'))variants[i][e.dataset.variantField]=e.value;}const d={};for(const e of form.querySelectorAll('[name]'))d[e.name]=e.type==='checkbox'?e.checked:e.value;d.conditionDescription='';for(const name of ['weight','length','width','height'])d[name]='';return {...d,amazonImport,omittedAspects:[...omittedAspects],categoryName,categoryTitle,categoryMode,categorySource,categoryConfirmation,watermarkOriginals:Object.fromEntries([...watermarkOriginals].filter(([url])=>images.includes(url))),imageDisplayOrder:[...images],mainPhotoIndex,images:images.length?[images[mainPhotoIndex],...images.filter((_,i)=>i!==mainPhotoIndex)]:[],variants:structuredClone(variants),aspects:aspectData()};}
function markDirty(){dirty=true;$('#draft-state').textContent='Unsaved changes';notifyDraftParent();}
const dirtyInput=e=>{if(!e.target.matches('#category-display,#select-all-photos,.photo>input[type=checkbox],#variant-select-all,.variant-select'))markDirty();};form.addEventListener('input',dirtyInput);form.addEventListener('change',dirtyInput);form.addEventListener('submit',e=>e.preventDefault());
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
async function run(fn){if(busy)return;busy=true;form.inert=true;for(const b of document.querySelectorAll('.actions button'))b.disabled=true;try{await fn();}catch(e){message(e.message,true);}finally{busy=false;form.inert=state==='published';for(const b of document.querySelectorAll('.actions button'))b.disabled=state==='published';notifyDraftParent();}}
async function save(){await ensureAutomaticCategory();const d=await api('save',{id,revision,data:collect()});revision=d.revision;state=d.state;dirty=false;history.replaceState(null,'','?id='+id+(storeId?'&store='+encodeURIComponent(storeId):'')+(embedded?'&embedded=1':'')+(accordion?'&accordion=1':''));notifyDraftParent();$('#draft-state').textContent='Saved to cloud · '+new Date(d.updated_at).toLocaleTimeString();return d;}
function updateTitleCount(){$('#title-count').textContent=field('title').value.length+' / 80';}
field('title').addEventListener('input',updateTitleCount);
$('#save-draft').onclick=()=>run(async()=>{await save();dirty=false;if(accordion){message('Draft saved. You can collapse this card and keep editing another draft.');return;}if(embedded&&params.get('queue')==='1'){window.parent.postMessage({type:'listing-queue-saved'},location.origin);return;}if(embedded)window.parent.location.hash='#workspace/listings/drafts';else location.href='create-listing.html?view=drafts&v=variation-import1&store='+encodeURIComponent(storeId);});
const categoryRequests=latestCategoryRequest(),categoryReads=createReadCache();let categoryTimer,categoryPending=null,categoryTitle='',categoryMode='automatic',categorySource='',categoryConfirmation='',categorySelectionSerial=0;
const resolvedCategories=new Map();
let categoryTimingStart=0;
function beginCategoryTiming(){if(!params.has('category_timing'))return;categoryTimingStart=performance.now();delete $('#category-control').dataset.selectedMs;delete $('#category-control').dataset.readyMs;}
function recordCategoryTiming(name){if(!params.has('category_timing')||!categoryTimingStart)return;const started=categoryTimingStart;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(started===categoryTimingStart)$('#category-control').dataset[name]=String(Math.round(performance.now()-started));}));}

const categoryQuery=()=>categoryInput(field('title').value,amazonImport?.title).query;
const confirmationData=()=>({title:field('title').value,category:field('category').value,amazonImport});
const categoryRead=(action,extra,force=false)=>categoryReads.read(JSON.stringify([storeId,action,extra]),()=>retryCategoryRead(()=>api(action,extra)),{force});
const categoryPicker=mountCategoryPicker({host:$('#category-control'),input:$('#category-display'),retry:$('#find-category'),search:(query,offset,force)=>categoryRead('category_search',{query,offset},force),onSelect:choice=>selectManualCategory(choice)});
function categoryStatus(text,error=false){
 const current=categoryTitle===categoryQuery()||categoryMode==='manual';
 categoryPicker.setSelected(current&&field('category').value?{id:field('category').value,path:categoryName}:null);
 $('#category-status').textContent=text;$('#category-status').classList.toggle('error',error);
 const review=current&&field('category').value?categoryReview(categoryQuery(),categoryName):{message:'',blocking:false};
 $('#category-review').hidden=!review.message;$('#category-review-message').textContent=review.message;
 $('#category-confirm-label').hidden=review.blocking;$('#confirm-category').checked=categoryConfirmation===categoryConfirmationKey(confirmationData());
}
function hideCategoryChoices(){categoryPicker.setRecommended([]);}
function showCategoryChoices(query,choices,method='ebay'){if(query===categoryQuery())categoryPicker.setRecommended(choices,method);}
function automaticCategoryStatus(){return categorySource==='ebay'?'eBay recommendation · Selected automatically.':categorySource?'Local fallback · Selected automatically.':'Saved category.';}
function clearCategory(){
 field('category').replaceChildren(new Option('Select a category',''));categoryName='';categoryTitle='';categorySource='';loadedCategory='';meta=null;metadataSerial++;
 field('condition').replaceChildren(new Option('Choose a category first',''));$('#category-path').textContent='';$('#aspect-fields').replaceChildren();$('#variant-attributes').replaceChildren();
 $('#specifics-status').textContent='Select a category to load its current eBay item specifics.';syncProductBrand();categoryPicker.setSelected(null);
}
function showSelectedCategory(query,choice,mode='automatic',source='ebay'){
 if(loadedCategory!==choice.id){omittedAspects=[];meta=null;loadedCategory='';metadataSerial++;field('condition').replaceChildren(new Option('Loading category requirements…',''));$('#aspect-fields').replaceChildren();$('#variant-attributes').replaceChildren();$('#specifics-status').textContent='Loading current category requirements from eBay…';}
 field('category').replaceChildren(new Option(choice.path,choice.id));categoryName=choice.path;categoryMode=mode;categorySource=mode==='manual'?'manual':source;categoryTitle=query;$('#category-path').textContent=choice.path;
 recordCategoryTiming('selectedMs');categoryPicker.setLoading(false);categoryStatus(mode==='manual'?'Selected · Loading item specifics…':'Selected automatically · Loading item specifics…');markDirty();
}
async function selectManualCategory(choice){
 clearTimeout(categoryTimer);categoryRequests.invalidate();const ticket=++categorySelectionSerial,query=categoryQuery(),previous=collect();categoryPicker.close();
 showSelectedCategory(query,choice,'manual');categoryConfirmation=categoryConfirmationKey(confirmationData());
 const pending=(async()=>{try{const metadata=await categoryRead('metadata',{category:choice.id});if(ticket!==categorySelectionSerial||query!==categoryQuery())return;await loadMetadata(previous,metadata);categoryStatus('eBay category selected.');}catch(e){if(ticket===categorySelectionSerial)categoryStatus('Category selected. Item specifics could not load; retry recommendation or select again.',true);}})();categoryPending=pending;try{await pending;}finally{if(categoryPending===pending)categoryPending=null;}
}
async function resolveAutomaticCategory(force=false){
 const input=categoryInput(field('title').value,amazonImport?.title),query=input.query;if(state==='published')return;
 if(input.problem){clearCategory();categoryPicker.setLoading(false);categoryStatus(input.problem);return;}
 if(!force&&query===categoryTitle&&field('category').value&&loadedCategory===field('category').value){categoryPicker.setLoading(false);categoryStatus(automaticCategoryStatus());return;}
 const ticket=++categorySelectionSerial,previous=collect();categoryPicker.setLoading(true);categoryStatus('Finding your eBay category…');
 const cacheKey=JSON.stringify([storeId,query]);let selectedThisRequest=false;
 const selected=result=>{if(ticket!==categorySelectionSerial||query!==categoryQuery())return;selectedThisRequest=true;showCategoryChoices(query,result.choices,result.method);showSelectedCategory(query,result.choices[0],'automatic',result.method);};
 const pending=(async()=>{try{
  const cached=resolvedCategories.get(cacheKey);let result;
  if(!force&&cached?.expires>Date.now()){result=cached.result;if(!result.review&&result.choices.length)selected(result);}
  else result=await categoryRequests.resolve(query,
   q=>categoryRead('categories',{query:q},force),
   category=>categoryRead('metadata',{category}),
   (q,choices)=>resolveCategoryFallback(q,choices,query=>categoryRead('category_candidates',{query},force),()=>{}),selected);
  if(!result||ticket!==categorySelectionSerial||query!==categoryQuery())return;
  if(!result.choices.length){clearCategory();showCategoryChoices(query,[]);categoryStatus('Select a category. Search eBay categories or retry recommendation.');return;}
  if(result.review){clearCategory();showCategoryChoices(query,result.choices,result.method);categoryStatus('Local fallback suggestions. Select a category, or search eBay categories.');return;}
  await loadMetadata(previous,result.metadata);categoryTitle=query;categoryStatus(automaticCategoryStatus());recordCategoryTiming('readyMs');markDirty();
  resolvedCategories.set(cacheKey,{expires:Date.now()+600000,result});if(resolvedCategories.size>100)resolvedCategories.delete(resolvedCategories.keys().next().value);
 }catch(e){if(ticket===categorySelectionSerial&&query===categoryQuery()){if(selectedThisRequest&&field('category').value&&categoryTitle===query)categoryStatus('Category selected. Item specifics could not load; retry recommendation.',true);else{clearCategory();hideCategoryChoices();categoryStatus('eBay recommendations could not load. Search or retry recommendation.',true);}}}finally{if(ticket===categorySelectionSerial)categoryPicker.setLoading(false);}})();
 categoryPending=pending;try{await pending;}finally{if(categoryPending===pending)categoryPending=null;}
}
function scheduleAutomaticCategory(){
 beginCategoryTiming();
 hideCategoryChoices();categoryPicker.close();clearTimeout(categoryTimer);categoryRequests.invalidate();++categorySelectionSerial;metadataSerial++;categoryMode='automatic';categoryConfirmation='';
 const input=categoryInput(field('title').value,amazonImport?.title);
 if(input.problem){clearCategory();categoryPicker.setLoading(false);categoryStatus(input.problem);return;}
 categoryPicker.setLoading(true);categoryStatus('Finding your eBay category…');categoryTimer=setTimeout(()=>resolveAutomaticCategory(),250);
}
async function ensureAutomaticCategory(){
 clearTimeout(categoryTimer);if(categoryPending)await categoryPending;
 if(categoryMode==='automatic'&&(!field('category').value||categoryTitle!==categoryQuery()))await resolveAutomaticCategory();
 if(field('category').value&&loadedCategory!==field('category').value)await loadMetadata(collect(),await categoryRead('metadata',{category:field('category').value},true));
}
field('title').addEventListener('input',scheduleAutomaticCategory);
$('#find-category').onclick=()=>{beginCategoryTiming();clearTimeout(categoryTimer);categoryPicker.close();categoryRequests.invalidate();categoryMode='automatic';return resolveAutomaticCategory(true);};
$('#confirm-category').onchange=()=>{categoryConfirmation=$('#confirm-category').checked?categoryConfirmationKey(confirmationData()):'';markDirty();};

function aspectControl(a,values,all){
 const c=a.aspectConstraint||{},label=document.createElement('label');label.textContent=a.localizedAspectName+(c.aspectRequired?' *':'');
 const options=allowedValues(a,all);let input;
 if(c.aspectMode==='SELECTION_ONLY'||c.itemToAspectCardinality==='MULTI'){
  input=document.createElement('select');if(c.itemToAspectCardinality==='MULTI'){input.multiple=true;input.size=4;}else option(input,'','Choose…');
  for(const v of [...new Set([...options,...(c.aspectMode!=='SELECTION_ONLY'?(values||[]):[])])]){const o=option(input,v,v);o.selected=(values||[]).includes(v);}
 }else{
  input=document.createElement('input');input.value=values?.[0]||'';input.maxLength=c.aspectMaxLength||1000;
  if(options.length){const list=document.createElement('datalist');list.id='aspect-options-'+crypto.randomUUID();for(const v of options)option(list,v,v);input.setAttribute('list',list.id);label.append(list);}
 }
 input.setAttribute('aria-label',a.localizedAspectName+(c.aspectRequired?' *':''));input.dataset.aspect=a.localizedAspectName;input.required=!!c.aspectRequired;label.append(input);if(c.itemToAspectCardinality==='MULTI'&&c.aspectMode!=='SELECTION_ONLY'){const custom=document.createElement('input');custom.placeholder='Add a custom value';custom.setAttribute('aria-label','Custom '+a.localizedAspectName);custom.maxLength=c.aspectMaxLength||1000;const add=document.createElement('button');add.type='button';add.className='secondary';add.textContent='Add value';add.onclick=()=>{const value=custom.value.trim();if(!value)return;const existing=[...input.options].find(o=>o.value===value);(existing||option(input,value,value)).selected=true;custom.value='';input.dispatchEvent(new Event('change',{bubbles:true}));markDirty();};label.append(custom,add);}return label;
}
function syncProductBrand(){const brand=meta?.aspects.find(a=>a.localizedAspectName.toLowerCase()==='brand');const input=brand?form.querySelector('[data-aspect="'+CSS.escape(brand.localizedAspectName)+'"]'):null;const control=$('#product-brand');control.disabled=!input;control.value=input?.value||'';control.placeholder=input?'Select or enter the brand':'Choose a category with a Brand field';const list=$('#product-brand-options');list.replaceChildren();if(brand)for(const value of allowedValues(brand,aspectData()))option(list,value,value);}
function commitProductBrand(){const brand=meta?.aspects.find(a=>a.localizedAspectName.toLowerCase()==='brand');if(!brand)return;const input=form.querySelector('[data-aspect="'+CSS.escape(brand.localizedAspectName)+'"]');const value=$('#product-brand').value.trim();if(brand.aspectConstraint?.aspectMode==='SELECTION_ONLY'&&!allowedValues(brand,aspectData()).includes(value)){message('Choose a Brand option allowed by this eBay category.',true);syncProductBrand();return;}input.value=value;const summary=input.parentElement.querySelector('.single-aspect-picker summary');if(summary)summary.textContent=value||'Select or enter a value';input.dispatchEvent(new Event('change',{bubbles:true}));}
$('#product-brand').onchange=commitProductBrand;
$('#product-brand').oninput=()=>{const brand=meta?.aspects.find(a=>a.localizedAspectName.toLowerCase()==='brand');if(brand?.aspectConstraint?.aspectMode!=='SELECTION_ONLY')commitProductBrand();};
function refreshAspectSummary(){for(const group of $('#aspect-fields').querySelectorAll('.aspect-group')){const inputs=[...group.querySelectorAll('[data-aspect]')].filter(e=>!e.closest('.aspect-row').hidden);group.querySelector('.aspect-count').textContent=inputs.filter(e=>readAspect(e).length).length+' / '+inputs.length+' completed';}for(const input of $('#aspect-fields').querySelectorAll('[data-aspect]'))input.refreshPicker?.();}
function renderAspects(values={}){
 const host=$('#aspect-fields');host.replaceChildren();if(!meta.aspects.some(a=>a.aspectConstraint?.aspectRequired)){const note=document.createElement('p');note.className='aspect-help';note.textContent='eBay specifies no required item specifics for this category. Recommended and additional fields are listed below.';host.append(note);}
 for(const group of ['Required','Recommended','Additional']){
  const aspects=meta.aspects.filter(a=>{const c=a.aspectConstraint||{};return group===(c.aspectRequired?'Required':c.aspectUsage==='RECOMMENDED'?'Recommended':'Additional');});
  if(!aspects.length)continue;
  const block=document.createElement(group==='Required'?'div':'details');block.className='aspect-group';if(group!=='Required')block.open=true;
  const heading=document.createElement(group==='Required'?'div':'summary');heading.className='aspect-group-heading';const name=document.createElement('strong');name.textContent=group;const count=document.createElement('span');count.className='aspect-count';heading.append(name,count);block.append(heading);
  const help=document.createElement('p');help.className='aspect-help';help.textContent=group==='Required'?'Complete these fields to list in this eBay category.':group==='Recommended'?'Help buyers find your item with more details.':'Add other details that apply to your item.';block.append(help);
  for(const a of aspects){const row=document.createElement('div');row.className='aspect-row';const original=aspectControl(a,values[a.localizedAspectName],values);original.firstChild.remove();const controls=document.createElement('div');controls.append(...original.childNodes);controls.className='aspect-value';const input=controls.querySelector('[data-aspect]');input.id='aspect-'+crypto.randomUUID();const label=document.createElement('label');label.className='aspect-name';label.htmlFor=input.id;label.textContent=a.localizedAspectName;row.dataset.label=a.localizedAspectName.toLowerCase();row.hidden=!a.aspectConstraint?.aspectRequired&&omittedAspects.includes(a.localizedAspectName);
   for(const child of [...controls.children])if(child!==input)child.remove();mountAspectPicker(input,controls,a,aspectData);label.htmlFor=input.pickerInput.id='specific-input-'+crypto.randomUUID();
   row.append(label,controls);installAspectActions(row,input,controls,a);block.append(row);
  }host.append(block);
 }
 host.onchange=event=>{if(event.target.closest('.aspect-row')?.classList.contains('is-editing')){refreshAspectSummary();return;}const values=aspectData();for(const e of host.querySelectorAll('select[data-aspect]')){const a=meta.aspects.find(a=>a.localizedAspectName===e.dataset.aspect);if(!a?.aspectValues?.some(v=>v.valueConstraints?.length))continue;const current=values[e.dataset.aspect]||[];e.replaceChildren();if(!e.multiple)option(e,'','Choose…');for(const v of allowedValues(a,values)){const o=option(e,v,v);o.selected=current.includes(v);}}refreshAspectSummary();for(const row of host.querySelectorAll('.aspect-row'))row.refreshRead?.();};
 host.addEventListener('change',syncProductBrand);host.oninput=e=>{if(e.target.matches('[data-aspect]'))refreshAspectSummary();};refreshAspectSummary();syncProductBrand();
}


function installAspectActions(row,input,controls,a){
 const read=document.createElement('span');read.className='aspect-read';const actions=document.createElement('div');actions.className='aspect-actions';let before=[];
 const refresh=()=>{read.replaceChildren();if(a.aspectConstraint?.aspectRequired){const star=document.createElement('span');star.className='specific-required';star.textContent='* ';star.title='Required by eBay';read.append(star);}read.append(document.createTextNode(readAspect(input).join(', ')||'Does not apply'));read.classList.toggle('is-placeholder',!readAspect(input).length);};
 const button=(text,label,fn)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=text;b.setAttribute('aria-label',label+' '+a.localizedAspectName);b.title=label;b.onclick=fn;actions.append(b);return b;};
 const finish=(refreshAll=true)=>{row.classList.remove('is-editing');controls.hidden=true;read.hidden=false;edit.hidden=false;remove.hidden=false;ok.hidden=true;cancel.hidden=true;input.closePicker?.();if(refreshAll){refreshAspectSummary();syncProductBrand();}refresh();};
 const edit=button('✎','Edit',()=>{before=readAspect(input);row.classList.add('is-editing');controls.hidden=false;read.hidden=true;edit.hidden=true;remove.hidden=true;ok.hidden=false;cancel.hidden=false;input.refreshPicker?.();input.pickerInput.focus();});
 const remove=button('×','Delete',()=>{writeAspect(input,[]);input.dispatchEvent(new Event('change',{bubbles:true}));refresh();if(!a.aspectConstraint?.aspectRequired){row.hidden=true;omittedAspects=[...new Set([...omittedAspects,a.localizedAspectName])];}refreshAspectSummary();markDirty();});
 const ok=button('✓','Confirm',()=>{const error=checkAspectValue(a,readAspect(input),aspectData());if(error){message(a.localizedAspectName+': '+error,true);return;}finish();input.dispatchEvent(new Event('change',{bubbles:true}));markDirty();});
 const cancel=button('×','Cancel',()=>{writeAspect(input,before);finish();input.dispatchEvent(new Event('change',{bubbles:true}));});
 row.append(read,actions);row.refreshRead=refresh;row.setValues=values=>{writeAspect(input,values);refresh();};finish(false);
}
$('#edit-all-specifics').onclick=()=>{for(const row of $('#aspect-fields').querySelectorAll('.aspect-row'))if(!row.hidden&&!row.classList.contains('is-editing'))row.querySelector('button[title="Edit"]').click();};
function findAspectRow(name){return [...$('#aspect-fields').querySelectorAll('.aspect-row')].find(r=>r.dataset.label===name.toLowerCase());}
function confirmSpecific(name,values){const row=findAspectRow(name);if(!row)return;omittedAspects=omittedAspects.filter(n=>n!==name);row.hidden=false;row.setValues(values);const group=row.closest('details');if(group)group.open=true;row.querySelector('[data-aspect]').dispatchEvent(new Event('change',{bubbles:true}));markDirty();}
let inlineAspect=null,inlineInput=null;
$('#add-specific').onclick=()=>{if(!meta){message('Choose an eBay category first.',true);return;}const add=$('#specific-inline-add');add.hidden=!add.hidden;if(!add.hidden){$('#specific-name-options').replaceChildren();for(const a of meta.aspects)option($('#specific-name-options'),a.localizedAspectName,a.localizedAspectName);$('#specific-name').focus();}};
$('#cancel-inline-specific').onclick=()=>{$('#specific-inline-add').hidden=true;};
function prepareInlineSpecific(){const name=$('#specific-name').value.trim();inlineAspect=meta?.aspects.find(a=>a.localizedAspectName.toLowerCase()===name.toLowerCase());const host=$('#specific-inline-value');host.replaceChildren();inlineInput=null;$('#commit-inline-specific').disabled=true;if(!inlineAspect)return;const control=aspectControl(inlineAspect,[],aspectData());inlineInput=control.querySelector('[data-aspect]');delete inlineInput.dataset.aspect;inlineInput.dataset.inlineAspect=inlineAspect.localizedAspectName;host.append(inlineInput);mountAspectPicker(inlineInput,host,inlineAspect,aspectData);inlineInput.addEventListener('change',()=>{$('#commit-inline-specific').disabled=!readAspect(inlineInput).length;});}
$('#specific-name').oninput=prepareInlineSpecific;$('#specific-name').onchange=prepareInlineSpecific;
$('#commit-inline-specific').onclick=()=>{if(!inlineAspect||!inlineInput)return;const values=readAspect(inlineInput),error=checkAspectValue(inlineAspect,values,aspectData());if(error){message(error,true);return;}const row=findAspectRow(inlineAspect.localizedAspectName);if(row?.classList.contains('is-editing')){message('Confirm or cancel the open edit for '+inlineAspect.localizedAspectName+' first.',true);return;}confirmSpecific(inlineAspect.localizedAspectName,values);$('#specific-inline-add').hidden=true;$('#specific-name').value='';$('#specific-inline-value').replaceChildren();message(inlineAspect.localizedAspectName+' added.');};
function openSpecificOptions(group){if(!meta){message('Choose an eBay category first.',true);return;}const host=$('#optional-specific-fields');host.replaceChildren();$('#specific-options-error').textContent='';$('#specific-options-title').textContent=group+' item specifics';const aspects=meta.aspects.filter(a=>!a.aspectConstraint?.aspectRequired&&(group==='Recommended'?a.aspectConstraint?.aspectUsage==='RECOMMENDED':a.aspectConstraint?.aspectUsage!=='RECOMMENDED'));const values=aspectData();const popupValues=()=>({...values,...Object.fromEntries([...host.querySelectorAll('[data-popup-aspect]')].map(e=>[e.dataset.popupAspect,readAspect(e)]))});for(const a of aspects){const row=document.createElement('div');row.className='specific-option-row';const label=document.createElement('label');const check=document.createElement('input');check.type='checkbox';check.setAttribute('aria-label','Include '+a.localizedAspectName);label.append(check,document.createTextNode(a.localizedAspectName));const controls=document.createElement('div');const original=aspectControl(a,values[a.localizedAspectName]||[],values);const input=original.querySelector('[data-aspect]');delete input.dataset.aspect;input.dataset.popupAspect=a.localizedAspectName;controls.append(input);mountAspectPicker(input,controls,a,popupValues);input.addEventListener('change',()=>{check.checked=readAspect(input).length>0;updateOptionalAdd();});check.onchange=updateOptionalAdd;row.append(label,controls);host.append(row);}updateOptionalAdd();$('#specific-options').showModal();}
function updateOptionalAdd(){const chosen=[...$('#optional-specific-fields').querySelectorAll('.specific-option-row')].filter(row=>row.querySelector('input[type=checkbox]').checked);$('#add-selected-specifics').disabled=!chosen.length||chosen.some(row=>!readAspect(row.querySelector('[data-popup-aspect]')).length);}
$('#recommended-specifics').onclick=()=>openSpecificOptions('Recommended');$('#optional-specifics').onclick=()=>openSpecificOptions('Additional');$('#cancel-specific-options').onclick=()=>$('#specific-options').close();
$('#add-selected-specifics').onclick=()=>{const chosen=[...$('#optional-specific-fields').querySelectorAll('.specific-option-row')].filter(row=>row.querySelector('input[type=checkbox]').checked);const all={...aspectData(),...Object.fromEntries(chosen.map(row=>{const input=row.querySelector('[data-popup-aspect]');return [input.dataset.popupAspect,readAspect(input)];}))};for(const row of chosen){const input=row.querySelector('[data-popup-aspect]'),a=meta.aspects.find(a=>a.localizedAspectName===input.dataset.popupAspect);const error=checkAspectValue(a,readAspect(input),all);if(!readAspect(input).length||error){$('#specific-options-error').textContent=a.localizedAspectName+': '+(error||'Choose a value.');return;}if(findAspectRow(a.localizedAspectName)?.classList.contains('is-editing')){$('#specific-options-error').textContent='Confirm or cancel the open edit for '+a.localizedAspectName+' first.';return;}}for(const row of chosen){const input=row.querySelector('[data-popup-aspect]');findAspectRow(input.dataset.popupAspect)?.setValues(readAspect(input));}for(const row of chosen){const input=row.querySelector('[data-popup-aspect]');confirmSpecific(input.dataset.popupAspect,readAspect(input));}$('#specific-options').close();message(chosen.length+' item specifics added.');};
$('#open-add-photo').onclick=()=>$('#add-photo-dialog').showModal();$('#close-add-photo').onclick=()=>$('#add-photo-dialog').close();


async function loadMetadata(saved,prepared){
 const category=field('category').value;if(!category)return;const serial=++metadataSerial;
 $('#specifics-status').textContent='Loading current category requirements from eBay…';
 const result=prepared||await categoryRead('metadata',{category});if(!accordion||editorInitialized)await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(serial!==metadataSerial||category!==field('category').value)return;meta=result;loadedCategory=category;
 renderAspects(saved?.aspects||{});$('#recommended-specifics').textContent=meta.aspects.filter(a=>!a.aspectConstraint?.aspectRequired&&a.aspectConstraint?.aspectUsage==='RECOMMENDED').length+' Recommended item specifics';$('#optional-specifics').textContent=meta.aspects.filter(a=>!a.aspectConstraint?.aspectRequired&&a.aspectConstraint?.aspectUsage!=='RECOMMENDED').length+' Additional item specifics';field('condition').replaceChildren();option(field('condition'),'','Choose condition');for(const c of meta.conditions){if(c.conditionId==='1000')option(field('condition'),c.conditionId,c.conditionDescription||'New');}
 if(saved?.condition&&saved.condition!=='1000'){field('condition').value='';message('This saved draft has a non-new condition. Confirm the product is new before listing.',true);}else if(meta.conditions.some(c=>c.conditionId==='1000')){field('condition').value='1000';if(notice.textContent==='This category does not offer New condition. Choose a category that supports new products.')message('Current eBay category requirements loaded.');}else message('This category does not offer New condition. Choose a category that supports new products.',true);
 $('#specifics-status').textContent=categoryName+' · '+meta.aspects.length+' item specifics from eBay · Checked '+new Date(meta.checkedAt).toLocaleTimeString()+'. Required fields have an asterisk.';
 $('#variant-help').textContent=meta.variationsSupported?'This eBay category supports variations. Choose attributes, then add 2–10 combinations.':'eBay does not support variations in this category.';
 const attrs=$('#variant-attributes');attrs.replaceChildren();for(const a of meta.aspects.filter(a=>a.aspectConstraint?.aspectEnabledForVariations)){const o=option(attrs,a.localizedAspectName,a.localizedAspectName);o.selected=Object.keys(variants[0]?.aspects||{}).includes(a.localizedAspectName);}
 $('#add-variant').disabled=!meta.variationsSupported;renderVariants();
}
field('category').onchange=()=>{clearTimeout(categoryTimer);categoryRequests.invalidate();categoryMode='manual';categoryTitle=categoryQuery();categoryStatus('Category selected manually. Editing the title will update the recommendation.');return run(async()=>{const previousName=categoryName,previousVariants=variants;categoryName=field('category').selectedOptions[0]?.textContent||'';variants=[];try{await loadMetadata();$('#category-path').textContent=categoryName;message('Category requirements updated. Choose a condition and complete the item specifics.');}catch(e){variants=previousVariants;categoryName=previousName;field('category').value=loadedCategory;$('#specifics-status').textContent='Refresh failed. Previous category fields were kept.';throw e;}});};
$('#refresh-specifics').onclick=()=>run(async()=>{await loadMetadata(collect());message('Item specifics refreshed from eBay.');});
const selectedPhotos=new Set();
const photoIcons={Delete:'M11 5H13V6H18V8H6V6H11V5ZM9 17V9H7V17C7 18.1046 7.89543 19 9 19H15C16.1046 19 17 18.1046 17 17V9H15V17H9Z',Copy:'M7 13V7H13V13H7ZM5 6C5 5.44772 5.44772 5 6 5H14C14.5523 5 15 5.44772 15 6V14C15 14.5523 14.5523 15 14 15H6C5.44772 15 5 14.5523 5 14V6ZM17 8V17H8V19H17C18.1046 19 19 18.1046 19 17V8H17Z',Rotate:'M12.0719 4.46414C13.908 4.46414 15.7522 5.16667 17.1492 6.57172C19.9594 9.37385 19.9594 13.9243 17.1492 16.7264C15.7522 18.1315 13.908 18.834 12.0719 18.834C11.2656 18.834 10.4673 18.6983 9.70086 18.4269C9.158 18.2432 9.03027 17.5327 9.42943 17.1336C9.64498 16.918 9.95633 16.8302 10.2437 16.926C10.8345 17.1336 11.4492 17.2374 12.0719 17.2374C13.6845 17.2374 15.2891 16.5508 16.4228 15.1617C18.0593 13.1499 18.0593 10.1562 16.4228 8.14442C15.2891 6.74735 13.6845 6.06079 12.0719 6.06079V6.7234C12.0719 7.43391 11.2097 7.78518 10.7147 7.28223L9.2538 5.82129C8.94245 5.50995 8.94245 5.007 9.2538 4.69565L10.7068 3.23472C11.2097 2.73177 12.0719 3.09102 12.0719 3.80153V4.46414ZM3.5139 10.4436L6.42779 7.52177C7.05048 6.8911 8.05637 6.8911 8.68705 7.51379L11.6169 10.4516C12.2396 11.0743 12.2396 12.0882 11.6169 12.7109L8.69503 15.6248C8.07234 16.2475 7.05846 16.2475 6.43577 15.6248L3.5139 12.7029C2.8912 12.0802 2.8912 11.0663 3.5139 10.4436Z',Flip:'M12 5H13V7H12V5ZM8 6C6.89543 6 6 6.89543 6 8V16C6 17.1046 6.89543 18 8 18H11V16H8V8L11 8V6H8ZM17 6C18.1046 6 19 6.89543 19 8V16C19 17.1046 18.1046 18 17 18H14V16H17V8L14 8V6H17ZM13 9H12V11H13V9ZM12 13H13V15H12V13ZM13 17H12V19H13V17Z',Watermark:'M7 8H19V16H7V8ZM5 8C5 6.89543 5.89543 6 7 6H19C20.1046 6 21 6.89543 21 8V16C21 17.1046 20.1046 18 19 18H7C5.89543 18 5 17.1046 5 16V8ZM18 13H13V15H18V13Z',Download:'M11.2408 15.1508C11.4307 15.3724 11.7081 15.5 12 15.5C12.2919 15.5 12.5693 15.3724 12.7593 15.1508L15.7593 11.6508C16.1187 11.2315 16.0701 10.6002 15.6508 10.2407C15.2315 9.88132 14.6002 9.92988 14.2408 10.3492L13 11.7967V6C13 5.44771 12.5523 5 12 5C11.4477 5 11 5.44771 11 6V11.7967L9.75927 10.3492C9.39985 9.92988 8.76855 9.88132 8.34923 10.2407C7.9299 10.6002 7.88134 11.2315 8.24076 11.6508L11.2408 15.1508ZM8 17V14H6V17C6 18.1046 6.89543 19 8 19H16C17.1046 19 18 18.1046 18 17V14H16V17H8Z',Resize:'M11 6C11 5.44772 11.4477 5 12 5H17C17.5523 5 18 5.44772 18 6V11C18 11.5523 17.5523 12 17 12C16.4477 12 16 11.5523 16 11V8.41424L8.41424 16H11C11.5523 16 12 16.4477 12 17C12 17.5523 11.5523 18 11 18L6 18C5.44772 18 5 17.5523 5 17V12C5 11.4477 5.44772 11 6 11C6.55229 11 7 11.4477 7 12L7 14.5858L14.5858 7H12C11.4477 7 11 6.55228 11 6Z'};
function photoIcon(name){return '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="'+photoIcons[name]+'"/></svg>';}
function renderImages(){const host=$('#image-grid');host.replaceChildren();selectedPhotos.clear();$('#photo-count').textContent=images.length+' / 24';images.forEach((url,i)=>{const box=document.createElement('div');box.className='photo'+(i===mainPhotoIndex?' main-photo':'');box.draggable=true;box.ondragstart=e=>e.dataTransfer.setData('application/x-listing-photo',String(i));box.ondragover=e=>e.preventDefault();box.ondrop=e=>{e.preventDefault();const source=e.dataTransfer.getData('application/x-listing-photo');if(source==='')return;const from=Number(source);if(!Number.isInteger(from)||from<0||from>=images.length)return;const order=images.map((_,j)=>j);order.splice(i,0,order.splice(from,1)[0]);mainPhotoIndex=order.indexOf(mainPhotoIndex);images.splice(i,0,images.splice(from,1)[0]);renderImages();markDirty();};const check=document.createElement('input');check.type='checkbox';check.setAttribute('aria-label','Select photo '+(i+1));check.onchange=()=>{check.checked?selectedPhotos.add(i):selectedPhotos.delete(i);updatePhotoSelection();};box.append(check);const img=document.createElement('img');img.src=url;img.alt=i!==mainPhotoIndex?'Listing photo '+(i+1):'Main listing photo';img.referrerPolicy='no-referrer';img.draggable=false;box.append(img);const overlay=document.createElement('div');overlay.className='photo-overlay';const tools=document.createElement('div');tools.className='photo-tools';const add=(name,label,action)=>{const b=document.createElement('button');b.type='button';b.innerHTML=photoIcon(name);b.dataset.tooltip=label;b.setAttribute('aria-label',label+' photo '+(i+1));b.onclick=()=>run(action);tools.append(b);};if(i!==mainPhotoIndex)add('Delete','Delete',()=>{removePhotos([i]);});add('Copy','Copy',()=>{if(images.length>=24)throw Error('Maximum 24 photos.');images.push(url);renderImages();markDirty();});add('Rotate','Rotate',()=>quickPhoto(i,'rotate'));add('Flip','Flip',()=>quickPhoto(i,'flip'));add('Watermark','Apply watermark',()=>openWatermark(i));add('Download','Download',()=>downloadPhoto(url,i));add('Resize','Resize',()=>openResize(i));const edit=document.createElement('button');edit.type='button';edit.className='photo-edit';edit.textContent='Edit';edit.setAttribute('aria-label','Edit photo '+(i+1));edit.onclick=()=>run(()=>openPhoto(i));overlay.append(tools);if(i!==mainPhotoIndex){const setMain=document.createElement('button');setMain.type='button';setMain.className='photo-set-main';setMain.textContent='Set as Main image';setMain.setAttribute('aria-label','Set photo '+(i+1)+' as main image');setMain.onclick=()=>{mainPhotoIndex=i;renderImages();markDirty();};overlay.append(setMain);}overlay.append(edit);box.append(overlay);const main=document.createElement('button');main.type='button';main.className='photo-main';main.textContent='Main image';main.hidden=i!==mainPhotoIndex;main.onclick=()=>{mainPhotoIndex=i;renderImages();markDirty();};box.append(main);host.append(box);});const addTile=document.createElement('button');addTile.type='button';addTile.className='photo add-photo-tile';addTile.innerHTML='<span aria-hidden="true">+</span><span>Add Image</span>';addTile.disabled=images.length>=24;addTile.onclick=()=>$('#add-photo-dialog').showModal();host.append(addTile);updatePhotoSelection();}

const watermarkOriginals=new Map();
let resizeTargets=[],watermarkTargets=[];
const bulkActions=[
 ['Delete','Delete'],['Copy','Copy'],['Rotate','Rotate'],['Flip','Flip'],
 ['Watermark','Apply watermark'],['RemoveWatermark','Remove Watermark'],
 ['Collage','Create Collage'],['Download','Download'],['Resize','Resize']
];
photoIcons.RemoveWatermark='M5.92 4L4.62 5.41 5.45 6.32C4.95 6.68 4.62 7.3 4.62 8V16C4.62 17.1 5.44 18 6.46 18H16.23L18 19.91 19.3 18.5 5.92 4ZM14.39 16H6.46V8H7L12 13.41V15H13.46L14.39 16ZM17.54 8V14.59L19.32 16.52C19.36 16.35 19.38 16.18 19.38 16V8C19.38 6.9 18.56 6 17.54 6H9.61L11.46 8H17.54Z';
photoIcons.Collage='M14 8H19V11H14V8ZM12 8H7V11H12V8ZM7 13V16H12V13H7ZM14 16H19V13H14V16ZM5 8C5 6.9 5.9 6 7 6H19C20.1 6 21 6.9 21 8V16C21 17.1 20.1 18 19 18H7C5.9 18 5 17.1 5 16V8Z';
for(const [name,label] of bulkActions){
 const button=document.createElement('button');button.type='button';button.dataset.action=name;
 button.dataset.tooltip=label;button.setAttribute('aria-label',label+' selected images');
 button.innerHTML=photoIcon(name);
 button.onclick=()=>run(()=>bulkPhotoAction(name,[...selectedPhotos].sort((a,b)=>a-b)));
 $('#bulk-photo-actions').append(button);
}
installImageTooltips($('#photos'));
function updatePhotoSelection(){
 const count=selectedPhotos.size;
 $('#selected-photo-count').textContent=count+' '+(count>1?'Images':'Image')+' Selected:';
 $('#select-all-photos').checked=images.length>0&&count===images.length;
 $('#select-all-photos').indeterminate=count>0&&count<images.length;
 $('#bulk-photo-actions').hidden=count===0;
 for(const [i,box] of [...document.querySelectorAll('#image-grid .photo:not(.add-photo-tile)')].entries())box.classList.toggle('selected',selectedPhotos.has(i));
 for(const button of $('#bulk-photo-actions').children){
  const action=button.dataset.action;
  const disabled=action==='Delete'?![...selectedPhotos].some(i=>i!==mainPhotoIndex):
   action==='Collage'?![3,4].includes(count):
   action==='RemoveWatermark'?![...selectedPhotos].some(i=>watermarkOriginals.has(images[i])):false;
  button.setAttribute('aria-disabled',String(disabled));
  button.dataset.tooltip=action==='Collage'&&disabled?'You must choose 3 or 4 images':bulkActions.find(a=>a[0]===action)[1];
 }
}
$('#select-all-photos').onchange=()=>{
 const checked=$('#select-all-photos').checked;selectedPhotos.clear();
 for(const [i,e] of [...document.querySelectorAll('.photo>input[type=checkbox]')].entries()){e.checked=checked;if(checked)selectedPhotos.add(i);}
 updatePhotoSelection();
};
function removePhotos(indices){const retained=images.map((_,i)=>i).filter(i=>i===mainPhotoIndex||!indices.includes(i));images=retained.map(i=>images[i]);mainPhotoIndex=retained.indexOf(mainPhotoIndex);renderImages();markDirty();}
function selectPhotos(indices){selectedPhotos.clear();for(const [i,e] of [...document.querySelectorAll('.photo>input[type=checkbox]')].entries()){e.checked=indices.includes(i);if(e.checked)selectedPhotos.add(i);}updatePhotoSelection();}
async function bulkPhotoAction(name,indices){
 if(!indices.length)return;
 const button=$('#bulk-photo-actions [data-action="'+name+'"]');
 if(button.getAttribute('aria-disabled')==='true')return;
 if(name==='Copy'){if(images.length+indices.length>24)throw Error('You can add up to 24 images.');const start=images.length;images.push(...indices.map(i=>images[i]));renderImages();selectPhotos([...indices,...indices.map((_,i)=>start+i)]);markDirty();}
 else if(name==='Delete'){removePhotos(indices);}
 else if(name==='Rotate'||name==='Flip'){for(const i of indices)await quickPhoto(i,name.toLowerCase());selectPhotos(indices);}
 else if(name==='Download'){for(const i of indices)await downloadPhoto(images[i],i);}
 else if(name==='Resize')await openResize(indices[0],indices);
 else if(name==='Watermark')openWatermark(indices[0],indices);
 else if(name==='RemoveWatermark'){for(const i of indices)if(watermarkOriginals.has(images[i]))images[i]=watermarkOriginals.get(images[i]);renderImages();markDirty();}
 else if(name==='Collage'){await createPhotoCollage(indices);selectPhotos(indices);}
}
async function createPhotoCollage(indices){
 if(images.length>=24)throw Error('You can add up to 24 images.');
 const sources=await Promise.all(indices.map(async i=>{const image=new Image();image.crossOrigin='anonymous';image.src=images[i];await image.decode();return image;}));
 const canvas=document.createElement('canvas');canvas.width=canvas.height=900;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,900,900);
 sources.forEach((image,i)=>{const width=sources.length===3&&i===2?900:450,height=450,x=i%2*450,y=Math.floor(i/2)*450;ctx.drawImage(image,x,y,width,height);});
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not create collage.')),'image/png'));
 await persistPhotoBlob(blob,images.length);
}
async function downloadPhoto(url,index){const remote=new URL(url);if(remote.origin==='https://glsuoigdjvoojlfyfznq.supabase.co'&&remote.pathname.startsWith('/storage/v1/object/public/listing-images/')){const ext=remote.pathname.match(/\.(png|webp|jpe?g)$/i)?.[1]||'png';remote.searchParams.set('download','listing-photo-'+(index+1)+'.'+ext);const link=document.createElement('a');link.href=remote.href;link.download='listing-photo-'+(index+1)+'.'+ext;document.body.append(link);link.click();link.remove();message('Photo download requested.');return;}const response=await fetch(url);if(!response.ok)throw Error('Photo download failed.');const blob=await response.blob(),objectUrl=URL.createObjectURL(blob);const link=document.createElement('a');link.href=objectUrl;link.download='listing-photo-'+(index+1)+'.'+(blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg');document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),10000);message('Photo download requested.');}
$('#add-image').onclick=()=>run(async()=>{let u;try{u=new URL($('#image-url').value);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{throw Error('Enter a valid HTTPS image URL.');}if(images.length>=24)throw Error('You can add up to 24 images.');const preview=new Image();preview.src=u.href;await preview.decode().catch(()=>{throw Error('This URL did not load an image. Upload the photo or use a direct image URL.');});images.push(u.href);$('#image-url').value='';$('#add-photo-dialog').close();renderImages();markDirty();message('Image added. Save the draft to keep it.');});
$('#upload-images').onchange=()=>run(async()=>{const files=[...$('#upload-images').files];if(images.length+files.length>24)throw Error('You can add up to 24 images.');for(const file of files)if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Use JPEG, PNG or WebP, up to 8 MB per image.');for(const file of files){const path=storeId+'/'+id+'/'+crypto.randomUUID()+'.'+({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type]);const {error}=await client.storage.from('listing-images').upload(path,file,{contentType:file.type,upsert:false});if(error)throw Error(error.message);images.push(client.storage.from('listing-images').getPublicUrl(path).data.publicUrl);renderImages();markDirty();}$('#upload-images').value='';$('#add-photo-dialog').close();message('Photos uploaded. Save the draft to keep their order.');});
$('#preview-description').onclick=()=>{const frame=$('#description-preview');frame.srcdoc=cleanDescription(descriptionEditor.get());frame.hidden=false;};
function addManualVariant(){if(!meta?.variationsSupported)return;const names=[...$('#variant-attributes').selectedOptions].map(o=>o.value);if(!names.length){message('Select variation attributes first.',true);return;}if(variants.length>=10){message('This editor currently supports up to 10 variants per listing.',true);return;}variants.push({aspects:Object.fromEntries(names.map(n=>[n,[]])),price:field('price').value,quantity:'1',source:'',reference:'',image:''});renderVariants();markDirty();return variants.at(-1);}
$('#add-variant').onclick=()=>{if(!meta?.variationsSupported){message('Select a category that supports variations first.',true);return;}if(!$('#variant-attributes').selectedOptions.length){message('Select variation attributes first.',true);return;}$('#variant-error').textContent='';$('#variant-source').showModal();};
$('#variant-attributes').onchange=()=>{const names=[...$('#variant-attributes').selectedOptions].map(o=>o.value);for(const v of variants)v.aspects=Object.fromEntries(names.map(n=>[n,v.aspects[n]||[]]));renderVariants();markDirty();};
function optionText(options){return Object.entries(options||{}).map(([k,v])=>k+': '+v).join(' · ');}
function applyVariantSource(v,p){v.source=p.url;v.image=p.images[0]||'';v.sourceTitle=p.title;v.sourceAsin=p.asin;v.sourceOptions=p.selectedOptions||{};for(const name of Object.keys(v.aspects)){const value=v.sourceOptions[name],a=meta?.aspects.find(a=>a.localizedAspectName===name);if(value&&a&&(a.aspectConstraint?.aspectMode!=='SELECTION_ONLY'||allowedValues(a,{...aspectData(),...v.aspects}).includes(value)))v.aspects[name]=[value];}}
function renderSourceVariant(){const host=$('#source-variant');host.replaceChildren();if(!amazonImport)return;const title=document.createElement('h3');title.textContent='Selected supplier variant';host.append(title);const identity=document.createElement('p');identity.textContent=optionText(amazonImport.selectedOptions)||'Variant options have not been loaded for this saved source.';host.append(identity);
 if (amazonImport.includeVariations !== undefined) {
  const summary = document.createElement('p');
  const count = amazonImport.availableVariants?.length || 0;
  summary.textContent = amazonImport.includeVariations
   ? (count ? count + ' Amazon combinations imported. Choose an eligible eBay category and variation attributes to add them to the listing.' : 'Amazon returned no verified variation combinations.')
   : 'Imported as a single product.';
  host.append(summary);
 }
 const ref=document.createElement('p');ref.className='muted';ref.textContent='Amazon · '+amazonImport.asin+' · '+amazonImport.title;host.append(ref);const actions=document.createElement('div');actions.className='inline';host.append(actions);const refresh=document.createElement('button');refresh.type='button';refresh.className='secondary';refresh.textContent='Refresh source variants';refresh.onclick=()=>run(async()=>{const p=await api('import_amazon',{url:amazonImport.url});amazonImport={...amazonImport,selectedOptions:p.selectedOptions,availableVariants:amazonImport.includeVariations===false?[]:p.availableVariants,image:p.images[0]};renderSourceVariant();markDirty();message('Source variant options refreshed. Listing title, category and photos are unchanged.');});actions.append(refresh);const use=document.createElement('button');use.type='button';use.className='secondary';use.textContent='Use as first variation';use.disabled=!meta?.variationsSupported;use.onclick=()=>{if(variants.some(v=>v.source===amazonImport.url)){message('This source variant is already in the listing.',true);return;}const v=addManualVariant();if(v){applyVariantSource(v,{...amazonImport,images:[amazonImport.image||images[0]||'']});renderVariants();}};actions.append(use);if(amazonImport.availableVariants?.length){const select=document.createElement('select');select.setAttribute('aria-label','Available supplier variants');for(const v of amazonImport.availableVariants)option(select,v.url,optionText(v.options)+' · '+v.asin);select.value=amazonImport.url;const add=document.createElement('button');add.type='button';add.textContent='Add selected source variant';add.disabled=!meta?.variationsSupported;add.onclick=()=>{$('#variant-url').value=select.value;$('#add-variant').click();};actions.append(select,add);}}
function variantIcon(kind){return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="'+(kind==='delete'?'M11 5h2v1h5v2H6V6h5zm-2 12V9H7v8a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9h-2v8z':'m13 7 2-2 4 4-2 2zM6 14l6-6 4 4-6 6H6z')+'"/></svg>';}
function updateVariantSelection(){const checks=[...document.querySelectorAll('.variant-select')],n=checks.filter(e=>e.checked).length;$('#variant-count').textContent=n+' '+(n===1?'Variant':'Variants')+' Selected';$('#variant-select-all').checked=checks.length>0&&n===checks.length;$('#variant-select-all').indeterminate=n>0&&n<checks.length;}
$('#variant-select-all').onchange=e=>{document.querySelectorAll('.variant-select').forEach(c=>c.checked=e.target.checked);updateVariantSelection();};
$('#edit-variant-options').onclick=()=>$('#variant-options-dialog').showModal();
$('#close-variant-options').onclick=()=>$('#variant-options-dialog').close();
function renderVariants(){
 renderSourceVariant();const host=$('#variant-rows');host.replaceChildren();$('#variant-count').textContent='0 Variants Selected';$('#tab-variants').textContent='Variants ('+(variants.length||(amazonImport?1:0))+')';$('#variant-select-all').checked=false;$('#variant-select-all').indeterminate=false;
 variants.forEach((v,i)=>{
 const row=document.createElement('article');row.className='variant';const summary=document.createElement('div');summary.className='variant-summary';
 const check=document.createElement('input');check.type='checkbox';check.className='variant-select';check.setAttribute('aria-label','Select variant '+(i+1));check.onchange=updateVariantSelection;
 const img=document.createElement('img');img.alt='Variant '+(i+1);if(v.image)img.src=v.image;else img.hidden=true;
 const info=document.createElement('div');info.className='variant-info';const title=document.createElement('strong'),identity=document.createElement('span'),stats=document.createElement('span'),stock=document.createElement('span');identity.className='variant-buy-id';stats.className='variant-price';stock.className='variant-stock';stock.title='Listing quantity status; supplier availability is not returned by the importer.';
 const refresh=()=>{title.textContent=Object.entries(v.aspects).map(([k,a])=>k+': '+(a.join(', ')||'Choose')).join(', ')||v.sourceTitle||'Variant '+(i+1);identity.textContent='Buy ID: '+(v.sourceAsin||'—');stats.textContent='Price: '+(v.price?'$'+Number(v.price).toFixed(2):'—');stock.textContent=Number(v.quantity)>0?'IN STOCK':'OUT OF STOCK';stock.classList.toggle('out',Number(v.quantity)<=0);};refresh();
 const metaLine=document.createElement('div');metaLine.className='variant-meta';metaLine.append(stock,identity,stats);info.append(title,metaLine);
 const edit=document.createElement('button');edit.type='button';edit.className='secondary variant-edit';edit.innerHTML=variantIcon('edit')+'<span>Edit</span>';
 const modal=document.createElement('dialog');modal.className='variant-edit-dialog';modal.setAttribute('aria-label','Edit Variant');const heading=document.createElement('h2');heading.textContent='Edit Variant';const close=document.createElement('button');close.type='button';close.className='variant-close secondary';close.textContent='×';close.setAttribute('aria-label','Close variant editor');close.onclick=()=>modal.close();const context=document.createElement('p');context.textContent=v.sourceTitle||title.textContent;modal.append(close,heading,context);edit.onclick=()=>modal.showModal();
 const remove=document.createElement('button');remove.type='button';remove.className='secondary variant-delete';remove.innerHTML=variantIcon('delete');remove.setAttribute('aria-label','Delete variant '+(i+1));remove.title='Delete variant';remove.onclick=()=>{variants.splice(i,1);renderVariants();markDirty();};
 summary.append(check,img,info,remove,edit);row.append(summary,modal);const grid=document.createElement('div');grid.className='grid';modal.append(grid);
 for(const name of Object.keys(v.aspects)){const a=meta?.aspects.find(a=>a.localizedAspectName===name);if(!a)continue;const label=aspectControl({...a,aspectConstraint:{...a.aspectConstraint,itemToAspectCardinality:'SINGLE'}},v.aspects[name],{...aspectData(),...v.aspects});const input=label.querySelector('input,select');delete input.dataset.aspect;input.dataset.variantAspect=name;input.oninput=input.onchange=()=>{v.aspects[name]=input.value?[input.value]:[];refresh();markDirty();};grid.append(label);}for(const [name,text] of [['price','Price (USD)'],['quantity','Quantity'],['reference','Your SKU'],['source','Supplier URL'],['image','Variant image URL']]){const l=document.createElement('label');l.textContent=text;const input=document.createElement('input');input.value=v[name]||'';input.dataset.variantField=name;input.type=['price','quantity'].includes(name)?'number':['image','source'].includes(name)?'url':'text';if(name==='price'){input.step='.01';input.min='0';}if(name==='quantity'){input.min='0';input.step='1';}input.oninput=()=>{v[name]=input.value;if(name==='image'){img.src=input.value;img.hidden=!input.value;}refresh();markDirty();};l.append(input);grid.append(l);}
 const done=document.createElement('button');done.type='button';done.textContent='Done';done.className='variant-done';done.onclick=()=>modal.close();modal.append(done);host.append(row);
 });
 if(!variants.length&&amazonImport){const row=document.createElement('div');row.className='variant source-only';const image=document.createElement('img');image.src=amazonImport.image||images[0]||'';image.alt='Imported source product';const info=document.createElement('div');info.className='variant-info';const label=document.createElement('strong');label.textContent=optionText(amazonImport.selectedOptions)||amazonImport.title;const detail=document.createElement('div');detail.className='variant-meta';detail.textContent='Buy ID: '+amazonImport.asin+' · Price: '+(field('price').value?'$'+field('price').value:'—');const check=document.createElement('input');check.type='checkbox';check.className='variant-select';check.setAttribute('aria-label','Select source variant');check.onchange=updateVariantSelection;const badge=document.createElement('span');badge.className='variant-stock';badge.textContent=Number(field('quantity').value)>0?'IN STOCK':'OUT OF STOCK';badge.title='Listing quantity status; supplier availability is not returned by the importer.';const buy=document.createElement('span');buy.className='variant-buy-id';buy.textContent='Buy ID: '+amazonImport.asin;const price=document.createElement('span');price.className='variant-price';price.textContent='Price: '+(field('price').value?'USD '+field('price').value:'—');detail.replaceChildren(badge,buy,price);const edit=document.createElement('button');edit.type='button';edit.className='secondary variant-edit';edit.innerHTML=variantIcon('edit')+'<span>Edit</span>';const modal=document.createElement('dialog');modal.className='variant-edit-dialog';modal.setAttribute('aria-label','Edit Variant');const heading=document.createElement('h2');heading.textContent='Edit Variant';const context=document.createElement('p');context.textContent=amazonImport.title;const close=document.createElement('button');close.type='button';close.className='variant-close secondary';close.textContent='×';close.setAttribute('aria-label','Close variant editor');close.onclick=()=>modal.close();const grid=document.createElement('div');grid.className='grid';for(const [name,text] of [['price','Price (USD)'],['quantity','Quantity']]){const l=document.createElement('label');l.textContent=text;const input=document.createElement('input');input.type='number';input.min=name==='price'?'0.01':'0';input.step=name==='price'?'.01':'1';input.value=field(name).value;input.oninput=()=>{field(name).value=input.value;markDirty();};l.append(input);grid.append(l);}const idLabel=document.createElement('label');idLabel.textContent='Buy ID';const idInput=document.createElement('input');idInput.value=amazonImport.asin;idInput.readOnly=true;idLabel.append(idInput);grid.append(idLabel);const done=document.createElement('button');done.type='button';done.className='variant-done';done.textContent='Done';done.onclick=()=>{modal.close();renderVariants();};modal.append(close,heading,context,grid,done);edit.onclick=()=>modal.showModal();info.append(label,detail);const remove=document.createElement('button');remove.type='button';remove.className='secondary variant-delete';remove.innerHTML=variantIcon('delete');remove.disabled=true;remove.title='The source product is the only remaining variant.';remove.setAttribute('aria-label','Delete source variant');row.append(check,image,info,remove,edit,modal);host.append(row);}
}

$('#validate').onclick=()=>run(async()=>{await save();message('Checking current eBay category rules…');const r=await api('validate',{id});message(r.message);});
$('#sync-offer').onclick=()=>run(async()=>{await save();message('Saving an unpublished offer to eBay…');const r=await api('sync_offer',{id,revision});state=r.state;message('Saved as an unpublished eBay offer. This is not a Seller Hub draft.');});
$('#publish').onclick=()=>run(async()=>{await save();await api('validate',{id});$('#review-summary').textContent=field('title').value+' · '+(variants.length?variants.length+' variants':'USD '+field('price').value+' · Quantity '+field('quantity').value);$('#publish-review').showModal();});
$('#cancel-publish').onclick=()=>$('#publish-review').close();
$('#confirm-publish').onclick=()=>{if(busy)return;$('#publish-review').close();run(async()=>{message('Publishing to eBay… Do not close this page.');const r=await api('publish',{id,revision});state=r.state;dirty=false;$('#draft-state').textContent='Published';message('Published to eBay. Listing ID: '+r.remote.listingId+(r.remote.promotion?.status==='failed'?'\nListing is live, but promotion failed: '+r.remote.promotion.message:r.remote.promotion?.status==='created'?'\nPromotion created.':''));const a=document.createElement('a');a.href='https://www.ebay.com/itm/'+encodeURIComponent(r.remote.listingId);a.target='_blank';a.rel='noopener';a.textContent=' Open eBay listing';notice.append(a);for(const e of form.elements)e.disabled=true;});};
const draftCards=new Map(),draftReads=createReadCache({ttl:60000});
function draftRead(action,extra={}){return draftReads.read(JSON.stringify([storeId,action,extra]),()=>api(action,extra));}
if(draftView)window.readListingDraft=(source,draftId,action,extra={})=>{const item=draftCards.get(draftId);if(!item||item.frame?.contentWindow!==source||!['bootstrap','get'].includes(action)||action==='get'&&extra.id!==draftId)throw Error('Invalid draft reader');return draftRead(action,extra);};
function updateDraftSelection(){const visible=[...draftCards.values()].filter(i=>!i.card.hidden);const selected=visible.filter(i=>i.check.checked);$('#draft-selected-count').textContent=selected.length+' drafts selected';$('#select-all-drafts').checked=visible.length>0&&selected.length===visible.length;$('#select-all-drafts').indeterminate=selected.length>0&&selected.length<visible.length;$('#expand-selected').disabled=$('#collapse-selected').disabled=!selected.length;}
$('#select-all-drafts').onchange=()=>{for(const i of draftCards.values())if(!i.card.hidden)i.check.checked=$('#select-all-drafts').checked;updateDraftSelection();};
for(const [button,open] of [['expand-selected',true],['collapse-selected',false]])$('#'+button).onclick=()=>{for(const i of draftCards.values())if(i.check.checked&&!i.card.hidden)i.card.open=open;};
function loadDraftPreview(item){
 if(item.previewRequest)return item.previewRequest;
 item.previewRequest=draftRead('get',{id:item.card.dataset.draftId}).then(({data})=>{
  const source=draftUrl(data.source);
  const photo=draftUrl(data.images?.[0]);
  if(photo){item.image.src=photo;item.image.hidden=false;item.placeholder.hidden=true;}
  const supplier=source?detectSupplier(source):null;
  item.supplier.textContent=supplier?[supplier.name,supplier.market==='Not specified by URL'?null:supplier.market].filter(Boolean).join(' · '):'—';
  item.variants.textContent=String(data.variants?.length||1);
  item.note.textContent=data.internal_note||'No internal note';
  item.source.hidden=!source;
  if(source)item.source.href=source;
  item.previewStatus.hidden=true;
 }).catch(()=>{
  item.previewRequest=null;
  item.previewStatus.textContent='Draft details could not load. Reopen this card to retry.';
 });
 return item.previewRequest;
}
function draftUrl(value){
 try{const url=new URL(value);return url.protocol==='https:'?url.href:'';}catch{return '';}
}
function createDraftCard(d,store){
 const card=document.createElement('details');
 card.className='draft-card';
 card.dataset.draftId=d.id;
 card.innerHTML=`<summary><input type="checkbox" class="draft-checkbox"><span class="draft-placeholder" aria-hidden="true">▧</span><img class="draft-thumbnail" alt="" hidden><div class="draft-product"><strong></strong><small></small></div><span class="status"></span><a class="button secondary draft-edit" target="_blank" rel="noopener noreferrer">Click to edit</a><button type="button" class="secondary draft-more" aria-label="More draft options" aria-expanded="false">⋯</button><button type="button" class="draft-publish">Review listing</button>
 <div class="draft-options" hidden><a class="draft-source" target="_blank" rel="noopener noreferrer" hidden>View source product</a><a class="draft-note-link" target="_blank" rel="noopener noreferrer">Add an internal note</a></div></summary>
 <div class="draft-preview"><dl><div><dt>Destination</dt><dd></dd></div><div><dt>Supplier</dt><dd>—</dd></div><div><dt>Variants</dt><dd>—</dd></div><div><dt>Internal note</dt><dd>—</dd></div></dl><p class="draft-preview-status" role="status">Loading draft details…</p><button type="button" class="secondary draft-save" disabled>Save changes</button></div>`;
 const find=s=>card.querySelector(s);
 const [destination,supplier,variants,note]=card.querySelectorAll('dd');
 destination.textContent=store||'eBay';
 const title=find('strong'),status=find('.status'),check=find('.draft-checkbox'),image=find('img'),placeholder=find('.draft-placeholder'),saveButton=find('.draft-save');
 const label=d.title||'Untitled listing';
 title.textContent=label;
 find('small').textContent='Saved '+new Date(d.updated_at).toLocaleString();
 status.textContent=d.state.replaceAll('_',' ');
 check.setAttribute('aria-label','Select '+label);
 check.onchange=updateDraftSelection;
 const editorUrl='create-listing.html?id='+encodeURIComponent(d.id)+'&store='+encodeURIComponent(storeId);
 find('.draft-edit').href=editorUrl;
 find('.draft-note-link').href=editorUrl+'&focus=internal_note';
 const source=find('.draft-source'),options=find('.draft-options'),more=find('.draft-more');
 more.onkeydown=event=>{if(event.key==='Escape'){options.hidden=true;more.setAttribute('aria-expanded','false');}};
 more.onclick=()=>{
  options.hidden=!options.hidden;
  more.setAttribute('aria-expanded',String(!options.hidden));
  if(!options.hidden)loadDraftPreview(item);
 };
 const opening=document.createElement('div');opening.className='draft-opening';opening.setAttribute('aria-label','Preparing draft editor');opening.innerHTML='<div class="draft-opening-tabs">Product　　Description　　Variants　　Images　　Item specifics</div><label>Title<input readonly tabindex="-1"></label><div class="draft-opening-line"></div><div class="draft-opening-line short"></div>';opening.querySelector('input').value=d.title||'';card.append(opening);
 const item={card,opening,title,status,check,image,placeholder,supplier,variants,note,source,options,more,saveButton,previewStatus:find('.draft-preview-status'),search:label.toLowerCase(),frame:null,pendingAction:null};
 function prepareEditor(){
  if(!item.frame){
   editorObserver.unobserve(card);
   item.frame=document.createElement('iframe');
   item.frame.className='draft-inline-editor';
   item.frame.title='Edit draft: '+label;
   item.frame.src=editorUrl+'&embedded=1&accordion=1&v=draft-fast2';
   item.frame.style.visibility='hidden';
   item.frame.loading='eager';
   find('.draft-preview').after(item.frame);
  }
 }
 function openEditor(action){
  card.open=true;prepareEditor();
  if(!action)return;
  if(item.ready)item.frame.contentWindow.postMessage({type:'listing-draft-action',action},location.origin);
  else item.pendingAction=action;
 }
 find('summary').onclick=event=>{
  if(event.target.closest('input,button,a,.draft-product,.status,.draft-options')){
   if(!event.target.closest('a,input'))event.preventDefault();
   event.stopPropagation();
  }
 };
 saveButton.onclick=()=>openEditor('save');
 find('.draft-publish').onclick=()=>openEditor('review');
 item.openEditor=openEditor;item.prepareEditor=prepareEditor;
 card.addEventListener('pointerenter',prepareEditor,{once:true});
 card.addEventListener('focusin',prepareEditor,{once:true});
 card.addEventListener('toggle',()=>{
  if(!card.open)return;
  loadDraftPreview(item);prepareEditor();
 });
 return item;
}
const editorObserver=new IntersectionObserver(entries=>{
 for(const entry of entries){
  const item=draftCards.get(entry.target.dataset.draftId);
  if(entry.isIntersecting&&item&&!item.frame&&[...draftCards.values()].filter(i=>i.frame&&!i.card.open).length<4)item.prepareEditor();
 }
});
const draftThumbnails=new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue;
  draftThumbnails.unobserve(entry.target);
  const item=draftCards.get(entry.target.dataset.draftId);
  if(item)loadDraftPreview(item);
 }
});


function notifyDraftParent(){if(accordion&&window.parent!==window)window.parent.postMessage({type:'listing-draft-updated',id,title:field('title').value,image:images[0]||'',state,dirty,note:field('internal_note').value,ready:editorInitialized&&!busy},location.origin);}
window.addEventListener('message',event=>{if(event.origin!==location.origin)return;if(accordion&&event.source===window.parent&&event.data?.type==='listing-draft-action'){if(event.data.action==='save')$('#save-draft').click();if(event.data.action==='review')$('#publish').click();return;}if(event.data?.type==='listing-draft-load-error'){const item=draftCards.get(event.data.id);if(!item||item.frame?.contentWindow!==event.source)return;item.opening.replaceChildren();const text=document.createElement('p');text.textContent='Draft could not load. '+event.data.message;const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=()=>{draftReads.clear();item.frame.remove();item.frame=null;item.opening.replaceChildren();item.prepareEditor();};item.opening.append(text,retry);return;}if(event.data?.type!=='listing-draft-updated')return;const item=draftCards.get(event.data.id);if(!item||item.frame?.contentWindow!==event.source)return;item.title.textContent=event.data.title||'Untitled listing';item.status.textContent=event.data.dirty?'Unsaved changes':event.data.state;item.search=(event.data.title||'Untitled listing').toLowerCase();item.saveButton.disabled=!event.data.dirty;item.ready=!!event.data.ready;if(item.ready){item.frame.style.visibility='visible';item.card.classList.add('editor-ready');}if(!event.data.dirty)item.note.textContent=event.data.note||'No internal note';if(item.pendingAction&&item.ready){const action=item.pendingAction;item.pendingAction=null;item.frame.contentWindow.postMessage({type:'listing-draft-action',action},location.origin);}if(event.data.image){try{const url=new URL(event.data.image);if(url.protocol==='https:'){item.image.src=url.href;item.image.hidden=false;item.placeholder.hidden=true;}}catch{}}});
document.addEventListener('click',event=>{
 for(const {options,more} of draftCards.values()){
  if(options.hidden||options.contains(event.target)||more.contains(event.target))continue;
  options.hidden=true;
  more.setAttribute('aria-expanded','false');
 }
});
async function showDrafts(){
 const r=await api('list');storeId=r.store_id;const host=$('#draft-rows');
 for(const d of r.drafts){
  if(draftCards.has(d.id))continue;
  const item=createDraftCard(d,r.seller||params.get('destination'));
  draftCards.set(d.id,item);
  host.append(item.card);
  draftThumbnails.observe(item.card);editorObserver.observe(item.card);
 }
 function filter(){const query=$('#draft-search').value.trim().toLowerCase();let matches=0;for(const item of draftCards.values()){item.card.hidden=!item.search.includes(query);if(!item.card.hidden)matches++;}$('#draft-count').textContent=matches+' of '+draftCards.size+' drafts';let empty=$('#draft-empty');if(!empty){empty=document.createElement('p');empty.id='draft-empty';empty.className='draft-empty';host.append(empty);}empty.textContent=draftCards.size?'No drafts match your search.':'No saved drafts yet. Create your first listing to get started.';empty.hidden=matches>0;updateDraftSelection();}
 $('#draft-search').oninput=filter;filter();
}
$('#refresh-drafts').onclick=()=>run(showDrafts);
function policyDefaultsKey(){return 'fulfilment-listing-policies:'+storeId;}
function applyPolicyDefaults(){let saved;try{saved=JSON.parse(localStorage.getItem(policyDefaultsKey())||'null');}catch{}if(!saved){$('#policy-defaults-status').textContent='Choose your policies, then save them as defaults for this browser.';return false;}const names=['shipping','returns','payment'];if(saved.location)names.push('location');if(names.some(n=>![...field(n).options].some(o=>o.value===saved[n]&&o.value))){$('#policy-defaults-status').textContent='A saved policy or location is no longer available. Review and save current defaults.';return false;}for(const n of names)field(n).value=saved[n];$('#policy-defaults-status').textContent='Saved store policies applied from current eBay options.';return true;}
$('#save-policy-defaults').onclick=()=>{const values=Object.fromEntries(['shipping','returns','payment','location'].map(n=>[n,field(n).value]));if(['shipping','returns','payment'].some(n=>!values[n])){message('Choose shipping, return and payment policies first.',true);return;}localStorage.setItem(policyDefaultsKey(),JSON.stringify(values));$('#policy-defaults-status').textContent='Store policy defaults saved in this browser.';};
field('usePolicyDefaults').onchange=()=>{if(field('usePolicyDefaults').checked){if(!applyPolicyDefaults())field('usePolicyDefaults').checked=false;else markDirty();}};

async function init(){
 if(!client)throw Error('Sign-in library could not load. Reload to try again.');
 const {data:{session}}=await client.auth.getSession();if(!session)throw Error('Sign in from the main Sourcefy page, then reopen Create listing.');
 if(draftView){$('#page-title').textContent='Drafts';$('#intro').textContent='Pick up where you left off.';$('#editor-layout').hidden=true;$('#draft-list').hidden=false;$('#new-listing').hidden=false;if(embedded)$('#new-listing').href='create-listing.html?embedded=1&store='+encodeURIComponent(storeId||'');await showDrafts();$('#seller').textContent='Sourcefy workspace';message('Cloud drafts loaded.');return;}
 const [boot,initialDraft]=await Promise.all([api('bootstrap'),params.get('id')?api('get',{id}):null]);storeId=boot.store_id;$('#seller').textContent=boot.seller;$('#import-store').textContent='eBay store: '+boot.seller;
 for(const [name,key] of [['shipping','fulfillmentPolicyId'],['returns','returnPolicyId'],['payment','paymentPolicyId'],['location','merchantLocationKey']]){const select=field(name);select.replaceChildren();option(select,'','Choose…');for(const p of boot[name==='location'?'locations':name]||[])option(select,p[key],p.name||p[key]);}
 if(params.get('id')){$('#editor-layout').hidden=false;const saved=initialDraft;revision=saved.revision;state=saved.state;const d=saved.data;categoryTitle=d.categoryTitle||d.title||'';categoryMode=d.categoryMode||'manual';categorySource=d.categorySource||'';categoryConfirmation=d.categoryConfirmation||'';amazonImport=d.amazonImport||null;omittedAspects=d.omittedAspects||[];if(amazonImport)$('#amazon-origin').textContent='Supplier title: '+amazonImport.title+' · Amazon '+amazonImport.asin;categoryName=d.categoryName||d.category||'';if(d.campaign)option(field('campaign'),d.campaign,'Saved campaign '+d.campaign);if(d.category)option(field('category'),d.category,categoryName);for(const e of form.querySelectorAll('[name]'))if(Object.hasOwn(d,e.name)){if(e.type==='checkbox')e.checked=!!d[e.name];else e.value=d[e.name];}descriptionEditor.set(d.description||'');for(const [url,original] of Object.entries(d.watermarkOriginals||{}))watermarkOriginals.set(url,original);images=d.images||[];mainPhotoIndex=0;if(Array.isArray(d.imageDisplayOrder)&&d.imageDisplayOrder.length===images.length&&JSON.stringify([...d.imageDisplayOrder].sort())===JSON.stringify([...images].sort())){images=[...d.imageDisplayOrder];mainPhotoIndex=Number.isInteger(d.mainPhotoIndex)&&d.mainPhotoIndex>=0&&d.mainPhotoIndex<images.length?d.mainPhotoIndex:0;}variants=d.variants||[];renderImages();renderSourceVariant();if(d.category){await loadMetadata(d);$('#category-path').textContent=categoryName;categoryStatus(categoryMode==='automatic'?automaticCategoryStatus():'Saved category. Editing the title will update the recommendation.');}else renderVariants();$('#draft-state').textContent='Saved · '+new Date(saved.updated_at).toLocaleString();if(state==='published')for(const e of form.elements)e.disabled=true;}
 if(!field('location').value&&field('location').options.length===2)field('location').selectedIndex=1;if(field('usePolicyDefaults').checked)applyPolicyDefaults();
 updateTitleCount();$('#category-query').value=field('title').value.slice(0,80);dirty=false;editorInitialized=true;notifyDraftParent();if(!params.get('id'))$('#single-product').showModal();message(boot.warnings?.length?boot.warnings.join('\n'):'Connected to eBay. Your category is selected automatically from your title.',!!boot.warnings?.length);const currentInput=categoryInput(field('title').value,amazonImport?.title),currentReview=categoryReview(currentInput.query,categoryName);if(params.get('id')&&(currentInput.problem)){clearCategory();categoryStatus(currentInput.problem||currentReview.message,true);}else if((!field('category').value||categoryMode==='automatic'&&categoryTitle!==categoryQuery())&&categoryQuery().length>=3)await resolveAutomaticCategory();
}
const sectionTabs=[...document.querySelectorAll('[role="tab"]')];
function selectSection(panelId,focus=false){const selected=sectionTabs.find(t=>t.getAttribute('aria-controls')===panelId)||sectionTabs[0];for(const tab of sectionTabs){const active=tab===selected;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;document.getElementById(tab.getAttribute('aria-controls')).hidden=!active;}if(focus){selected.focus();selected.scrollIntoView({block:'nearest',inline:'nearest'});}}
for(const [index,tab] of sectionTabs.entries()){tab.onclick=()=>selectSection(tab.getAttribute('aria-controls'));tab.onkeydown=e=>{let next;if(e.key==='ArrowRight')next=(index+1)%sectionTabs.length;else if(e.key==='ArrowLeft')next=(index-1+sectionTabs.length)%sectionTabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=sectionTabs.length-1;else return;e.preventDefault();selectSection(sectionTabs[next].getAttribute('aria-controls'),true);};}
selectSection(location.hash.slice(1));
run(async()=>{try{await init();}catch(error){if(accordion)window.parent.postMessage({type:'listing-draft-load-error',id,message:error.message},location.origin);throw error;}});

$('#load-campaigns').onclick=()=>run(async()=>{const data=await api('campaigns');const select=field('campaign');select.replaceChildren();option(select,'','Choose campaign');for(const c of data.campaigns)option(select,c.campaignId,c.campaignName);message(data.campaigns.length?'Eligible eBay campaigns loaded.':'No running US fixed-rate cost-per-sale campaigns found. Create one on eBay first.');});
$('#create-location').onclick=()=>run(async()=>{const result=await api('create_location',{address:{name:$('#location-name').value,city:$('#location-city').value,stateOrProvince:$('#location-state').value,postalCode:$('#location-zip').value}});option(field('location'),result.merchantLocationKey,result.name);field('location').value=result.merchantLocationKey;markDirty();message('Inventory location saved to eBay.');});

let photoSource=null,photoIndex=-1,rotation=0,flipX=1,flipY=1;
async function openPhoto(index,show=true){if(show){const {openImageEditor}=await import('./listing-photo-editor.mjs?v=variation-import1');return openImageEditor({url:images[index],title:field('title').value,onSave:async blob=>{await persistPhotoBlob(blob,index);message('Edited photo ready. Save the draft to keep the change.');}});}const img=new Image();img.crossOrigin='anonymous';img.src=images[index];await img.decode().catch(()=>{throw Error('This host does not allow image editing. Upload the original photo first.');});if(img.naturalWidth*img.naturalHeight>40000000)throw Error('Resize this photo before editing: maximum 40 megapixels.');photoSource=img;photoIndex=index;rotation=0;flipX=flipY=1;$('#resize-width').value='';$('#resize-height').value='';$('#watermark-text').value='';for(const [k,v] of [['x',0],['y',0],['w',100],['h',100]])$('#crop-'+k).value=v;$('#photo-error').textContent='';drawPhoto();resetPhotoHistory();for(const p of document.querySelectorAll('[data-photo-panel]'))p.hidden=true;for(const b of document.querySelectorAll('[data-photo-tool]'))b.setAttribute('aria-pressed','false');if(show)$('#photo-editor').showModal();}
function drawPhoto(){if(!photoSource)return;const image=photoSource,x=Math.min(99,Math.max(0,Number($('#crop-x').value)||0)),y=Math.min(99,Math.max(0,Number($('#crop-y').value)||0)),w=Math.min(100-x,Math.max(1,Number($('#crop-w').value)||1)),h=Math.min(100-y,Math.max(1,Number($('#crop-h').value)||1));const sw=Math.max(1,Math.round(image.naturalWidth*w/100)),sh=Math.max(1,Math.round(image.naturalHeight*h/100));const canvas=$('#photo-canvas');canvas.width=rotation%180?sh:sw;canvas.height=rotation%180?sw:sh;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotation*Math.PI/180);ctx.scale(flipX,flipY);ctx.drawImage(image,image.naturalWidth*x/100,image.naturalHeight*y/100,sw,sh,-sw/2,-sh/2,sw,sh);ctx.setTransform(1,0,0,1,0,0);const rw=Number($('#resize-width').value),rh=Number($('#resize-height').value);if(rw||rh){const width=Math.round(rw||canvas.width*rh/canvas.height),height=Math.round(rh||canvas.height*rw/canvas.width);if(width<1||height<1||width>8000||height>8000||width*height>40000000){$('#photo-error').textContent='Use dimensions from 1–8000 px, up to 40 megapixels.';return;}const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);canvas.width=width;canvas.height=height;ctx.drawImage(copy,0,0,width,height);}const watermark=$('#watermark-text').value.trim();if(watermark){ctx.font='600 '+Math.max(12,Math.round(canvas.width/25))+'px Arial';ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillStyle='rgba(255,255,255,.8)';ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=2;const pad=Math.max(10,canvas.width*.025);ctx.strokeText(watermark,canvas.width-pad,canvas.height-pad);ctx.fillText(watermark,canvas.width-pad,canvas.height-pad);}$('#photo-error').textContent=canvas.width+' × '+canvas.height+' px';}
for(const id of ['crop-x','crop-y','crop-w','crop-h'])$('#'+id).oninput=drawPhoto;
$('#rotate-photo').onclick=()=>{rotation=(rotation+90)%360;drawPhoto();};
$('#flip-horizontal').onclick=()=>{flipX*=-1;drawPhoto();};$('#flip-vertical').onclick=()=>{flipY*=-1;drawPhoto();};for(const name of ['resize-width','resize-height','watermark-text'])$('#'+name).oninput=drawPhoto;
$('#cancel-photo').onclick=()=>$('#photo-editor').close();$('#reset-photo').onclick=()=>openPhoto(photoIndex).catch(e=>{$('#photo-error').textContent=e.message;});
async function persistPhoto(){if($('#photo-error').textContent.startsWith('Use dimensions'))throw Error($('#photo-error').textContent);const blob=await new Promise((resolve,reject)=>{try{$('#photo-canvas').toBlob(b=>b?resolve(b):reject(Error('Could not encode photo.')),'image/png');}catch(e){reject(e);}});await persistPhotoBlob(blob,photoIndex);}
async function persistPhotoBlob(blob,index){const path=storeId+'/'+id+'/'+crypto.randomUUID()+'.png';const {error}=await client.storage.from('listing-images').upload(path,blob,{contentType:'image/png'});if(error)throw error;images[index]=client.storage.from('listing-images').getPublicUrl(path).data.publicUrl;renderImages();markDirty();}
$('#save-photo').onclick=async()=>{const button=$('#save-photo');button.disabled=true;try{await persistPhoto();$('#photo-editor').close();message('Edited photo ready. Save the draft to keep the change.');}catch(e){$('#photo-error').textContent=e.message;}finally{button.disabled=false;}};
async function quickPhoto(index,action){await openPhoto(index,false);if(action==='rotate')rotation=90;else flipX=-1;drawPhoto();await persistPhoto();message(action==='rotate'?'Photo rotated.':'Photo flipped.');}
async function openResize(index,targets=[index]){resizeTargets=[...targets];selectPhotos([]);await openPhoto(index,false);$('#quick-width').value=photoSource.naturalWidth;$('#quick-height').value=photoSource.naturalHeight;$('#keep-photo-ratio').checked=true;$('#resize-error').textContent='';$('#resize-photo-dialog').showModal();}
for(const key of ['width','height'])$('#quick-'+key).oninput=()=>{if(!$('#keep-photo-ratio').checked)return;const ratio=photoSource.naturalWidth/photoSource.naturalHeight;if(key==='width')$('#quick-height').value=Math.max(1,Math.round(Number($('#quick-width').value)/ratio));else $('#quick-width').value=Math.max(1,Math.round(Number($('#quick-height').value)*ratio));};
$('#cancel-resize').onclick=()=>$('#resize-photo-dialog').close();
$('#apply-resize').onclick=async()=>{const btn=$('#apply-resize');btn.disabled=true;try{const w=Number($('#quick-width').value),h=Number($('#quick-height').value);if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>8000||h>8000||w*h>40000000)throw Error('Use whole dimensions from 1–8000 px, up to 40 megapixels.');for(const i of resizeTargets){await openPhoto(i,false);$('#resize-width').value=w;$('#resize-height').value=h;drawPhoto();await persistPhoto();}$('#resize-photo-dialog').close();message('Photo resized.');}catch(e){$('#resize-error').textContent=e.message;}finally{btn.disabled=false;}};
let watermarkIndex=-1,watermarks=[];
function loadWatermarks(){try{watermarks=JSON.parse(localStorage.getItem('listing-watermarks-'+storeId)||'[]');if(!Array.isArray(watermarks))watermarks=[];}catch{watermarks=[];}}
function renderWatermarks(){const host=$('#watermark-list');host.replaceChildren();$('#watermark-empty').hidden=watermarks.length>0;watermarks.forEach(w=>{const b=document.createElement('button');b.type='button';b.className='watermark-choice';const img=document.createElement('img');img.src=w.url;img.alt=w.name;const name=document.createElement('span');name.textContent=w.name;b.append(img,name);b.onclick=()=>run(async()=>{for(const target of watermarkTargets){const original=watermarkOriginals.get(images[target])||images[target];await openPhoto(target,false);const mark=new Image();mark.crossOrigin='anonymous';mark.src=w.url;await mark.decode();const canvas=$('#photo-canvas'),ctx=canvas.getContext('2d'),pad=Math.round(canvas.width*.025),width=Math.min(canvas.width*.3,mark.naturalWidth),height=width*mark.naturalHeight/mark.naturalWidth;ctx.drawImage(mark,canvas.width-width-pad,canvas.height-height-pad,width,height);await persistPhoto();watermarkOriginals.set(images[target],original);}updatePhotoSelection();$('#watermark-dialog').close();message('Watermark applied. Save the draft to keep it.');});host.append(b);});}
function openWatermark(index,targets=[index]){watermarkIndex=index;watermarkTargets=[...targets];loadWatermarks();$('#watermark-add-form').hidden=true;$('#watermark-picker').hidden=false;$('#watermark-dialog-title').textContent='Select Watermark';renderWatermarks();$('#watermark-dialog').showModal();}
$('#close-watermark').onclick=()=>$('#watermark-dialog').close();$('#new-watermark').onclick=()=>{$('#watermark-picker').hidden=true;$('#watermark-add-form').hidden=false;$('#watermark-dialog-title').textContent='Add Watermark';};$('#back-watermark').onclick=()=>{$('#watermark-add-form').hidden=true;$('#watermark-picker').hidden=false;$('#watermark-dialog-title').textContent='Select Watermark';};
$('#upload-watermark').onclick=async()=>{const btn=$('#upload-watermark');btn.disabled=true;try{const name=$('#watermark-name').value.trim();if(!name)throw Error('Enter a watermark name.');let url=$('#watermark-url').value.trim();const file=$('#watermark-file').files[0];if(file){if(!['image/png','image/jpeg','image/gif'].includes(file.type)||file.size>3*1024*1024)throw Error('Use PNG, JPG or GIF up to 3 MB.');const path=storeId+'/'+id+'/watermark-'+crypto.randomUUID();const {error}=await client.storage.from('listing-images').upload(path,file,{contentType:file.type});if(error)throw error;url=client.storage.from('listing-images').getPublicUrl(path).data.publicUrl;}else{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error('Use an HTTPS image URL.');}const preview=new Image();preview.crossOrigin='anonymous';preview.src=url;await preview.decode().catch(()=>{throw Error('The watermark image cannot be loaded for editing. Upload the file instead.');});watermarks.push({name,url});localStorage.setItem('listing-watermarks-'+storeId,JSON.stringify(watermarks));$('#watermark-error').textContent='';$('#back-watermark').click();renderWatermarks();}catch(e){$('#watermark-error').textContent=e.message;}finally{btn.disabled=false;}};


let pendingAmazon=null;
const variationPreference = $('#import-variations');
const variationPreferenceKey = 'fulfilment.amazon.importVariations.' + (storeId || 'default');
try { variationPreference.checked = localStorage.getItem(variationPreferenceKey) === 'true'; } catch {}
variationPreference.addEventListener('change', () => {
 try { localStorage.setItem(variationPreferenceKey, String(variationPreference.checked)); } catch {}
});
function prepareAmazonImport(product, includeVariations = variationPreference.checked) {
 return {...product, includeVariations, availableVariants: includeVariations ? product.availableVariants || [] : []};
}
function showAmazonPreview(){$('#amazon-preview-title').textContent=pendingAmazon.title;$('#amazon-preview-info').textContent=pendingAmazon.images.length+' photos · '+pendingAmazon.features.length+' feature bullets · '+(pendingAmazon.availableVariants?.length||0)+' Amazon variation combinations. '+pendingAmazon.warnings.join(' ');const preview=$('#amazon-preview-images');preview.replaceChildren();for(const url of pendingAmazon.images.slice(0,5)){const img=document.createElement('img');img.src=url;img.alt='Amazon product preview';preview.append(img);}$('#single-product').close();$('#amazon-review').showModal();message('Amazon product loaded. Review it before adding the draft.');}
$('#saved-amazon-page').onchange=()=>run(async()=>{try{const file=$('#saved-amazon-page').files[0];if(!file)return;if(file.size>6000000)throw Error('Choose an Amazon HTML page smaller than 6 MB.');const source=amazonSource($('#amazon-import-url').value);const content=await file.text();if(!content.includes(source.asin))throw Error('This saved page does not match the product URL.');pendingAmazon=prepareAmazonImport(parseAmazon(content,source));showAmazonPreview();}catch(e){$('#import-error').textContent=e.message;throw e;}finally{$('#saved-amazon-page').value='';}});
$('#import-amazon').onclick=()=>run(async()=>{const source=detectSupplier($('#amazon-import-url').value);if(!source.url)throw Error('Enter a valid HTTPS product URL.');if(!source.automatic){document.body.classList.remove('url-first');$('#editor-layout').hidden=false;field('source').value=source.url;markDirty();$('#single-product').close();selectSection('product');message(source.name+' source link added. Automatic import is not connected for this supplier; complete the product details below.');return;}message('Reading the original Amazon product…');$('#import-error').textContent='Reading Amazon…';try{const includeVariations=variationPreference.checked;pendingAmazon=prepareAmazonImport(await api('import_amazon',{url:$('#amazon-import-url').value}),includeVariations);$('#import-error').textContent='';}catch(e){$('#import-error').textContent=e.message;throw e;}if(!field('title').value&&!images.length&&revision===0){$('#single-product').close();await applyAmazonProduct();}else showAmazonPreview();});
$('#cancel-amazon').onclick=()=>{$('#amazon-review').close();pendingAmazon=null;};
async function applyAmazonProduct(){clearTimeout(categoryTimer);categoryRequests.invalidate();categoryTitle='';categoryMode='automatic';categoryConfirmation='';document.body.classList.remove('url-first');$('#editor-layout').hidden=false;const product=pendingAmazon;field('category').value='';field('condition').replaceChildren(new Option('Choose a category first',''));field('price').value='';field('quantity').value='1';field('offers').checked=false;field('promoted').checked=false;categoryName='';loadedCategory='';meta=null;syncProductBrand();variants=[];renderVariants();$('#aspect-fields').replaceChildren();$('#variant-attributes').replaceChildren();$('#specifics-status').textContent='Choose a category to load its actual required and optional fields.';$('#category-path').textContent='';$('#category-query').value=field('title').value.slice(0,80);field('source').value=product.url;descriptionEditor.set(product.description);images=[...product.images];mainPhotoIndex=0;amazonImport={asin:product.asin,url:product.url,title:product.title,capturedAt:product.capturedAt,selectedOptions:product.selectedOptions,availableVariants:product.availableVariants,includeVariations:product.includeVariations,image:product.images[0]};$('#amazon-origin').textContent='Supplier title: '+product.title+' · Amazon '+product.asin;updateTitleCount();renderImages();renderSourceVariant();markDirty();await save();pendingAmazon=null;message('Amazon photos and description saved as a Sourcefy draft. Enter your own listing title. '+product.warnings.filter(w=>!w.startsWith('Amazon title exceeds')).join(' '));selectSection('product');}
$('#apply-amazon').onclick=()=>{if(!pendingAmazon||busy)return;$('#amazon-review').close();run(applyAmazonProduct);};

function updateSupplier(){const source=detectSupplier($('#amazon-import-url').value);$('#detected-supplier').textContent=source.name;$('#detected-marketplace').textContent=source.market;$('#supplier-support').textContent=!source.url?'':source.automatic?'Product details will be imported before opening the editor.':'Supplier detected. Automatic import is not connected; continue to enter the details manually.';}
$('#amazon-import-url').addEventListener('input',updateSupplier);
$('#close-import').onclick=()=>{if(embedded&&document.body.classList.contains('url-first')){window.parent.location.hash='#workspace/listings/drafts';return;}if(document.body.classList.contains('url-first'))location.href='create-listing.html?view=drafts&v=variation-import1'+(embedded?'&embedded=1':'');else $('#single-product').close();};$('#single-product').addEventListener('cancel',e=>{if(document.body.classList.contains('url-first')){e.preventDefault();$('#close-import').click();}});
$('#open-import')?.addEventListener('click',()=>{$('#import-error').textContent='';updateSupplier();$('#single-product').showModal();});
$('#skip-import').onclick=()=>{document.body.classList.remove('url-first');$('#editor-layout').hidden=false;$('#single-product').close();};
$('#cancel-variant').onclick=()=>$('#variant-source').close();
$('#manual-variant').onclick=()=>{addManualVariant();$('#variant-source').close();};
$('#import-variant').onclick=()=>run(async()=>{try{if(variants.length>=10)throw Error('Maximum 10 variants in this editor.');$('#variant-error').textContent='Reading Amazon…';const product=await api('import_amazon',{url:$('#variant-url').value});const v=addManualVariant();if(!v)throw Error('Choose variation attributes first.');applyVariantSource(v,product);v.price='';renderVariants();$('#variant-source').close();message('Variant source imported. Complete its attributes and selling price.');}catch(e){$('#variant-error').textContent=e.message;throw e;}});
$('#refresh-policies').onclick=()=>run(async()=>{const boot=await api('bootstrap');const lost=[];for(const [name,key] of [['shipping','fulfillmentPolicyId'],['returns','returnPolicyId'],['payment','paymentPolicyId'],['location','merchantLocationKey']]){const select=field(name),previous=select.value;select.replaceChildren();option(select,'','Choose…');for(const p of boot[name==='location'?'locations':name]||[])option(select,p[key],p.name||p[key]);select.value=previous;if(previous&&!select.value)lost.push(name);}if(lost.length)markDirty();message(boot.warnings?.length?boot.warnings.join(' '):'Current eBay policies loaded.'+(lost.length?' Re-select unavailable '+lost.join(', ')+'.':''),!!boot.warnings?.length);});
$('#apply-discount').onclick=()=>{const price=Number(field('price').value),discount=Number($('#offer-discount').value);if(!field('price').value||price<=0||!$('#offer-discount').value||discount<0||discount>=100){message('Enter a positive selling price and a discount from 0 to less than 100%.',true);return;}const minimum=(price*(1-discount/100)).toFixed(2);if(Number(minimum)<=0){message('Calculated minimum offer must be greater than zero.',true);return;}field('minimumOffer').value=minimum;field('offers').checked=true;markDirty();message('Minimum offer set to USD '+minimum+'. Listing price unchanged.');};

const photoHistoryFields=['crop-x','crop-y','crop-w','crop-h','resize-width','resize-height','watermark-text'];let photoHistory=[],photoHistoryIndex=-1;
function photoSettings(){return {rotation,flipX,flipY,values:photoHistoryFields.map(n=>$('#'+n).value)};}
function historyButtons(){$('#undo-photo').disabled=photoHistoryIndex<=0;$('#redo-photo').disabled=photoHistoryIndex>=photoHistory.length-1;}
function resetPhotoHistory(){photoHistory=[photoSettings()];photoHistoryIndex=0;historyButtons();}
function recordPhotoHistory(){const snapshot=photoSettings();if(JSON.stringify(snapshot)===JSON.stringify(photoHistory[photoHistoryIndex]))return;photoHistory=photoHistory.slice(0,photoHistoryIndex+1);photoHistory.push(snapshot);photoHistoryIndex++;historyButtons();}
function restorePhotoHistory(index){const s=photoHistory[index];if(!s)return;photoHistoryIndex=index;rotation=s.rotation;flipX=s.flipX;flipY=s.flipY;s.values.forEach((v,i)=>$('#'+photoHistoryFields[i]).value=v);drawPhoto();historyButtons();}
$('#undo-photo').onclick=()=>restorePhotoHistory(photoHistoryIndex-1);$('#redo-photo').onclick=()=>restorePhotoHistory(photoHistoryIndex+1);
for(const id of photoHistoryFields)$('#'+id).addEventListener('change',recordPhotoHistory);
for(const id of ['rotate-photo','flip-horizontal','flip-vertical'])$('#'+id).addEventListener('click',recordPhotoHistory);
for(const btn of document.querySelectorAll('[data-photo-tool]'))btn.onclick=()=>{const active=btn.getAttribute('aria-pressed')!=='true';for(const p of document.querySelectorAll('[data-photo-panel]'))p.hidden=!active||p.dataset.photoPanel!==btn.dataset.photoTool;for(const b of document.querySelectorAll('[data-photo-tool]'))b.setAttribute('aria-pressed',String(b===btn&&active));};
