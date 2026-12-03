import {allowedValues,conditionNames} from './supabase/functions/listing-builder/model.mjs';
const $=s=>document.querySelector(s),form=$('#editor'),notice=$('#notice');
const params=new URLSearchParams(location.search),draftView=params.get('view')==='drafts';
let id=params.get('id')||crypto.randomUUID(),revision=0,storeId=params.get('store')||undefined,images=[],variants=[],meta=null,metadataSerial=0,dirty=false,busy=false,state='draft',categoryName='';
const storage={getItem:k=>sessionStorage.getItem(k)||localStorage.getItem(k),setItem:(k,v)=>{const keep=localStorage.getItem('fulfillment-remember')==='true';(keep?sessionStorage:localStorage).removeItem(k);(keep?localStorage:sessionStorage).setItem(k,v);},removeItem:k=>{sessionStorage.removeItem(k);localStorage.removeItem(k);}};
const client=window.supabase?.createClient('https://glsuoigdjvoojlfyfznq.supabase.co','sb_publishable_FQ-ki5qoIMTizJProupoBw_tJH6apH5',{auth:{storage,persistSession:true}});
const field=n=>form.elements.namedItem(n);
function message(text,error=false){notice.textContent=text;notice.classList.toggle('error',error);}
async function api(action,extra={}){
 if(!client)throw Error('The sign-in library could not load. Reload this page.');
 const {data,error}=await client.functions.invoke('listing-builder',{body:{action,store_id:storeId,...extra}});
 if(error){let detail;try{detail=await error.context.json();}catch{}throw Error(detail?.errors?.join('\n')||detail?.error||error.message);}
 if(data?.error)throw Error(data.error);if(data?.errors?.length)throw Error(data.errors.join('\n'));return data;
}
function option(select,value,label){const o=new Option(label,value);select.append(o);return o;}
function aspectData(){const data={};for(const e of form.querySelectorAll('[data-aspect]')){const v=e.multiple?[...e.selectedOptions].map(o=>o.value):e.value.trim();if(v.length)data[e.dataset.aspect]=Array.isArray(v)?v:[v];}return data;}
function collect(){const d={};for(const e of form.querySelectorAll('[name]'))d[e.name]=e.type==='checkbox'?e.checked:e.value;return {...d,categoryName,images:[...images],variants:structuredClone(variants),aspects:aspectData()};}
function markDirty(){dirty=true;$('#draft-state').textContent='Unsaved changes';}
form.addEventListener('input',markDirty);form.addEventListener('change',markDirty);form.addEventListener('submit',e=>e.preventDefault());
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
async function run(fn){if(busy)return;busy=true;for(const b of document.querySelectorAll('.actions button'))b.disabled=true;try{await fn();}catch(e){message(e.message,true);}finally{busy=false;for(const b of document.querySelectorAll('.actions button'))b.disabled=state==='published';}}
async function save(){const d=await api('save',{id,revision,data:collect()});revision=d.revision;state=d.state;dirty=false;history.replaceState(null,'','?id='+id+(storeId?'&store='+encodeURIComponent(storeId):''));$('#draft-state').textContent='Saved to cloud · '+new Date(d.updated_at).toLocaleTimeString();return d;}
function updateTitleCount(){$('#title-count').textContent=field('title').value.length+' / 80';}
field('title').addEventListener('input',updateTitleCount);
$('#save-draft').onclick=()=>run(async()=>{await save();message('Draft saved in Fulfilment. You can reopen it from Drafts.');});
$('#find-category').onclick=()=>run(async()=>{message('Finding categories on eBay…');const result=await api('categories',{query:field('title').value});const select=field('category');select.replaceChildren();option(select,'','Choose an eBay category');for(const c of result.categorySuggestions||[]){const path=[...(c.categoryTreeNodeAncestors||[]).map(a=>a.categoryName),c.category.categoryName].filter(Boolean).join(' / ');option(select,c.category.categoryId,path);}if(!result.categorySuggestions?.length)message('eBay returned no categories. Try a more specific title.');else message('Choose the matching category. These suggestions came from eBay.');});
function aspectControl(a,values,all){
 const c=a.aspectConstraint||{},label=document.createElement('label');label.textContent=a.localizedAspectName+(c.aspectRequired?' *':'');
 const options=allowedValues(a,all);let input;
 if(c.aspectMode==='SELECTION_ONLY'||c.itemToAspectCardinality==='MULTI'){
  input=document.createElement('select');if(c.itemToAspectCardinality==='MULTI'){input.multiple=true;input.size=4;}else option(input,'','Choose…');
  for(const v of options){const o=option(input,v,v);o.selected=(values||[]).includes(v);}
 }else{
  input=document.createElement('input');input.value=values?.[0]||'';input.maxLength=c.aspectMaxLength||1000;
  if(options.length){const list=document.createElement('datalist');list.id='aspect-options-'+crypto.randomUUID();for(const v of options)option(list,v,v);input.setAttribute('list',list.id);label.append(list);}
 }
 input.dataset.aspect=a.localizedAspectName;input.required=!!c.aspectRequired;label.append(input);return label;
}
function renderAspects(values={}){
 const host=$('#aspect-fields');host.replaceChildren();
 for(const group of ['Required','Recommended','Additional']){
  const aspects=meta.aspects.filter(a=>{const c=a.aspectConstraint||{};return group===(c.aspectRequired?'Required':c.aspectUsage==='RECOMMENDED'?'Recommended':'Additional');});
  if(!aspects.length)continue;const heading=document.createElement('h3');heading.textContent=group+' ('+aspects.length+')';host.append(heading);const grid=document.createElement('div');grid.className='grid';host.append(grid);for(const a of aspects)grid.append(aspectControl(a,values[a.localizedAspectName],values));
 }
 host.onchange=()=>{const values=aspectData();for(const e of host.querySelectorAll('select[data-aspect]')){const a=meta.aspects.find(a=>a.localizedAspectName===e.dataset.aspect);if(!a?.aspectValues?.some(v=>v.valueConstraints?.length))continue;const current=values[e.dataset.aspect]||[];e.replaceChildren();if(!e.multiple)option(e,'','Choose…');for(const v of allowedValues(a,values)){const o=option(e,v,v);o.selected=current.includes(v);}}};
}
async function loadMetadata(saved){
 const category=field('category').value;if(!category)return;const serial=++metadataSerial;meta=null;
 $('#specifics-status').textContent='Loading current category requirements from eBay…';$('#aspect-fields').replaceChildren();$('#add-variant').disabled=true;
 const result=await api('metadata',{category});if(serial!==metadataSerial||category!==field('category').value)return;meta=result;
 renderAspects(saved?.aspects||{});field('condition').replaceChildren();option(field('condition'),'','Choose condition');for(const c of meta.conditions){if(conditionNames[c.conditionId])option(field('condition'),c.conditionId,c.conditionDescription);}
 if(saved?.condition)field('condition').value=saved.condition;
 $('#specifics-status').textContent='Live eBay category rules · Checked '+new Date(meta.checkedAt).toLocaleTimeString()+'. Required fields have an asterisk.';
 $('#variant-help').textContent=meta.variationsSupported?'This eBay category supports variations. Choose attributes, then add 2–10 combinations.':'eBay does not support variations in this category.';
 const attrs=$('#variant-attributes');attrs.replaceChildren();for(const a of meta.aspects.filter(a=>a.aspectConstraint?.aspectEnabledForVariations)){const o=option(attrs,a.localizedAspectName,a.localizedAspectName);o.selected=Object.keys(variants[0]?.aspects||{}).includes(a.localizedAspectName);}
 $('#add-variant').disabled=!meta.variationsSupported;renderVariants();
}
field('category').onchange=()=>run(async()=>{categoryName=field('category').selectedOptions[0]?.textContent||'';$('#category-path').textContent=categoryName;variants=[];await loadMetadata();message('Category requirements updated. Choose a condition and complete the item specifics.');});
$('#refresh-specifics').onclick=()=>run(async()=>{await loadMetadata(collect());message('Item specifics refreshed from eBay.');});
function renderImages(){const host=$('#image-grid');host.replaceChildren();$('#photo-count').textContent=images.length+' / 24';images.forEach((url,i)=>{const box=document.createElement('div');box.className='photo';const img=document.createElement('img');img.src=url;img.alt=i?'Listing photo '+(i+1):'Main listing photo';img.referrerPolicy='no-referrer';box.append(img);for(const [text,action] of [['Move first',()=>{images.unshift(images.splice(i,1)[0]);}],['Remove',()=>images.splice(i,1)]]){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=text;b.onclick=()=>{action();renderImages();markDirty();};box.append(b);}host.append(box);});}
$('#add-image').onclick=()=>{try{const u=new URL($('#image-url').value);if(u.protocol!=='https:')throw Error();if(images.length>=24)throw Error('You can add up to 24 images.');images.push(u.href);$('#image-url').value='';renderImages();markDirty();}catch(e){message(e.message==='You can add up to 24 images.'?e.message:'Enter a valid HTTPS image URL.',true);}};
$('#upload-images').onchange=()=>run(async()=>{const files=[...$('#upload-images').files];if(images.length+files.length>24)throw Error('You can add up to 24 images.');for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Use JPEG, PNG or WebP, up to 8 MB per image.');const path=storeId+'/'+id+'/'+crypto.randomUUID()+'.'+({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type]);const {error}=await client.storage.from('listing-images').upload(path,file,{contentType:file.type,upsert:false});if(error)throw Error(error.message);images.push(client.storage.from('listing-images').getPublicUrl(path).data.publicUrl);renderImages();markDirty();}$('#upload-images').value='';message('Photos uploaded. Save the draft to keep their order.');});
$('#preview-description').onclick=()=>{const frame=$('#description-preview');frame.srcdoc=field('description').value;frame.hidden=false;};
$('#add-variant').onclick=()=>{if(!meta?.variationsSupported)return;const names=[...$('#variant-attributes').selectedOptions].map(o=>o.value);if(!names.length){message('Select variation attributes first.',true);return;}if(variants.length>=10){message('This editor currently supports up to 10 variants per listing.',true);return;}variants.push({aspects:Object.fromEntries(names.map(n=>[n,[]])),price:field('price').value,quantity:'1',source:'',reference:'',image:''});renderVariants();markDirty();};
$('#variant-attributes').onchange=()=>{const names=[...$('#variant-attributes').selectedOptions].map(o=>o.value);for(const v of variants)v.aspects=Object.fromEntries(names.map(n=>[n,v.aspects[n]||[]]));renderVariants();markDirty();};
function renderVariants(){const host=$('#variant-rows');host.replaceChildren();variants.forEach((v,i)=>{const row=document.createElement('div');row.className='variant';const title=document.createElement('h3');title.textContent='Variant '+(i+1);row.append(title);const grid=document.createElement('div');grid.className='grid';row.append(grid);for(const name of Object.keys(v.aspects)){const a=meta?.aspects.find(a=>a.localizedAspectName===name);if(!a)continue;const label=aspectControl({...a,aspectConstraint:{...a.aspectConstraint,itemToAspectCardinality:'SINGLE'}},v.aspects[name],{...aspectData(),...v.aspects});const input=label.querySelector('input,select');delete input.dataset.aspect;input.onchange=()=>{v.aspects[name]=input.value?[input.value]:[];markDirty();};grid.append(label);}for(const [name,text] of [['price','Price (USD)'],['quantity','Quantity'],['reference','Your SKU'],['source','Supplier URL'],['image','Variant image URL']]){const l=document.createElement('label');l.textContent=text;const input=document.createElement('input');input.value=v[name]||'';input.type=['price','quantity'].includes(name)?'number':['image','source'].includes(name)?'url':'text';if(name==='price')input.step='.01';input.oninput=()=>{v[name]=input.value;markDirty();};l.append(input);grid.append(l);}const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Remove variant';b.onclick=()=>{variants.splice(i,1);renderVariants();markDirty();};row.append(b);host.append(row);});}
$('#validate').onclick=()=>run(async()=>{await save();message('Checking current eBay category rules…');const r=await api('validate',{id});message(r.message);});
$('#sync-offer').onclick=()=>run(async()=>{await save();message('Saving an unpublished offer to eBay…');const r=await api('sync_offer',{id,revision});state=r.state;message('Saved as an unpublished eBay offer. This is not a Seller Hub draft.');});
$('#publish').onclick=()=>run(async()=>{await save();await api('validate',{id});$('#review-summary').textContent=field('title').value+' · '+(variants.length?variants.length+' variants':'USD '+field('price').value+' · Quantity '+field('quantity').value);$('#publish-review').showModal();});
$('#cancel-publish').onclick=()=>$('#publish-review').close();
$('#confirm-publish').onclick=()=>{if(busy)return;$('#publish-review').close();run(async()=>{message('Publishing to eBay… Do not close this page.');const r=await api('publish',{id,revision});state=r.state;dirty=false;$('#draft-state').textContent='Published';message('Published to eBay. Listing ID: '+r.remote.listingId);const a=document.createElement('a');a.href='https://www.ebay.com/itm/'+encodeURIComponent(r.remote.listingId);a.target='_blank';a.rel='noopener';a.textContent=' Open eBay listing';notice.append(a);for(const e of form.elements)e.disabled=true;});};
async function showDrafts(){const r=await api('list');storeId=r.store_id;const host=$('#draft-rows');host.replaceChildren();if(!r.drafts.length){host.textContent='No saved drafts yet. Create your first listing to get started.';return;}for(const d of r.drafts){const row=document.createElement('div');row.className='draft-row';const title=document.createElement('strong');title.textContent=d.title||'Untitled listing';const status=document.createElement('span');status.className='status';status.textContent=d.state;const time=document.createElement('time');time.textContent=new Date(d.updated_at).toLocaleString();const a=document.createElement('a');a.href='create-listing.html?id='+d.id+'&store='+storeId;a.textContent=d.state==='published'?'View':'Edit';row.append(title,status,time,a);host.append(row);}}
$('#refresh-drafts').onclick=()=>run(showDrafts);
async function init(){
 if(!client)throw Error('Sign-in library could not load. Reload to try again.');
 const {data:{session}}=await client.auth.getSession();if(!session)throw Error('Sign in from the main Fulfilment page, then reopen Create listing.');
 if(draftView){$('#page-title').textContent='Drafts';$('#intro').textContent='Pick up where you left off.';$('#editor-layout').hidden=true;$('#draft-list').hidden=false;$('#new-listing').hidden=false;await showDrafts();$('#seller').textContent='Fulfilment workspace';message('Cloud drafts loaded.');return;}
 const boot=await api('bootstrap');storeId=boot.store_id;$('#seller').textContent=boot.seller;
 for(const [name,key] of [['shipping','fulfillmentPolicyId'],['returns','returnPolicyId'],['payment','paymentPolicyId'],['location','merchantLocationKey']]){const select=field(name);select.replaceChildren();option(select,'','Choose…');for(const p of boot[name==='location'?'locations':name]||[])option(select,p[key],p.name||p[key]);}
 if(params.get('id')){const saved=await api('get',{id});revision=saved.revision;state=saved.state;const d=saved.data;categoryName=d.categoryName||d.category||'';if(d.category)option(field('category'),d.category,categoryName);for(const e of form.querySelectorAll('[name]'))if(Object.hasOwn(d,e.name)){if(e.type==='checkbox')e.checked=!!d[e.name];else e.value=d[e.name];}images=d.images||[];variants=d.variants||[];renderImages();if(d.category)await loadMetadata(d);$('#draft-state').textContent='Saved · '+new Date(saved.updated_at).toLocaleString();if(state==='published')for(const e of form.elements)e.disabled=true;}
 updateTitleCount();dirty=false;message(boot.warnings?.length?boot.warnings.join('\n'):'Connected to eBay. Start with a title and find the matching category.',!!boot.warnings?.length);
}
run(init);
