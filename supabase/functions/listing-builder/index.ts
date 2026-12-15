import {withSiteCors, isSiteOrigin} from './site-origin.mjs';
import {flattenCategoryTree,shortlistCategories,searchCategoryLeaves} from './category-candidates.mjs';
let categoryTreeCache:any=null,categoryTreePromise:any=null,treeRef:any=null,treeRefPromise:any=null;
const metadataReads=new Map<string,any>();
import {importAmazon} from './amazon.mjs';
import {validateListing, buildInventory, buildOffer, buildGroup, conditionNames} from './model.mjs';
const base=Deno.env.get('SUPABASE_URL')!;
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const headers={'Access-Control-Allow-Origin':'https://sourcefy.site','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
async function rpc(name:string,body:unknown){
 const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const d=await r.json();if(!r.ok)throw Error(d.message||'Listing storage unavailable');return d;
}
Deno.serve(withSiteCors(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return new Response('Method not allowed',{status:405,headers});
 let identity:any, claimed:any, worker:any;
 try{
  const auth=req.headers.get('authorization')||'';
  const u=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(15000)});
  if(!u.ok)return Response.json({error:'Sign in to your Fulfilment workspace first.'},{status:401,headers});
  const user=await u.json(),body=await req.json();
  identity={actor:user.id,store_id:body.store_id};
  worker=(action:string,extra:any={})=>rpc('listing_builder_worker',{action,payload:{...extra,...identity,...(action==='finish'?{operation_id:claimed?.operation_id}:{})}});
  if(['list','get','save'].includes(body.action)){
   if(body.action==='save'&&(!body.data||typeof body.data!=='object'||Array.isArray(body.data)))throw Error('Invalid draft');
   if(body.action==='save'&&body.data.condition&&body.data.condition!=='1000')throw Error('Only New products are allowed. Confirm New condition before saving.');
   return Response.json(await worker(body.action,{id:body.id,revision:body.revision,data:body.data}),{headers});
  }
  const context=await worker('context');identity.store_id=context.store_id;
  if(body.action==='import_amazon')return Response.json(await importAmazon(body.url),{headers});
  let token=context.tokens.access_token;
  if(Date.parse(context.access_expires_at)<Date.now()+60000){
   const config=await rpc('ebay_connection_worker',{action:'credentials',payload:{}});
   const r=await fetch('https://api.ebay.com/identity/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+btoa(config.ebay_client_id+':'+config.ebay_client_secret),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:context.tokens.refresh_token}),signal:AbortSignal.timeout(15000)});
   const fresh=await r.json();if(!r.ok||!fresh.access_token)throw Error('Reconnect eBay: authorization could not refresh');
   await worker('token',{tokens:fresh});token=fresh.access_token;
  }
  async function ebay(path:string,method='GET',data?:unknown){
   const r=await fetch('https://api.ebay.com'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','Content-Language':'en-US','X-EBAY-C-MARKETPLACE-ID':'EBAY_US'},...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(25000)});
   const d=r.status===204?{}:await r.json().catch(()=>({}));
   if(!r.ok||d.errors?.length){const e:any=new Error((d.errors||[]).map((x:any)=>x.message).join('; ')||'eBay request failed ('+r.status+')');e.status=r.status;throw e;}return d;
  }
  async function defaultTree(){
   if(treeRef?.expires>Date.now())return treeRef.value;
   if(!treeRefPromise)treeRefPromise=ebay('/commerce/taxonomy/v1/get_default_category_tree_id?marketplace_id=EBAY_US').then(value=>{treeRef={value,expires:Date.now()+86400000};return value;}).finally(()=>{treeRefPromise=null;});
   return treeRefPromise;
  }
  async function taxonomyLeaves(){
   if(!categoryTreeCache||categoryTreeCache.expires<Date.now()){
    if(!categoryTreePromise)categoryTreePromise=(async()=>{const ref=await defaultTree();const tree=await ebay('/commerce/taxonomy/v1/category_tree/'+ref.categoryTreeId);const leaves=flattenCategoryTree(tree);if(!leaves.length)throw Error('eBay category tree is empty');categoryTreeCache={leaves,version:tree.categoryTreeVersion,expires:Date.now()+86400000};})().finally(()=>{categoryTreePromise=null;});
    await categoryTreePromise;
   }
   return categoryTreeCache;
  }
  async function metadata(category:string){
   if(!/^\d+$/.test(category))throw Error('Select a valid eBay category');
   const tree=await defaultTree();
   const filter=encodeURIComponent('categoryIds:{'+category+'}');
   const [aspects,conditions,structure]=await Promise.all([
    ebay('/commerce/taxonomy/v1/category_tree/'+tree.categoryTreeId+'/get_item_aspects_for_category?category_id='+category),
    ebay('/sell/metadata/v1/marketplace/EBAY_US/get_item_condition_policies?filter='+filter),
    ebay('/sell/metadata/v1/marketplace/EBAY_US/get_listing_structure_policies?filter='+filter)
   ]);
   return {aspects:aspects.aspects||[],conditions:conditions.itemConditionPolicies?.[0]?.itemConditions||[],variationsSupported:structure.listingStructurePolicies?.[0]?.variationsSupported===true,tree:tree.categoryTreeId,checkedAt:new Date().toISOString()};
  }
  const eligibleCampaign=(c:any)=>c.marketplaceId==='EBAY_US'&&c.campaignStatus==='RUNNING'&&c.fundingStrategy?.fundingModel==='COST_PER_SALE'&&c.fundingStrategy?.adRateStrategy!=='DYNAMIC';
  if(body.action==='campaigns'){
   const data=await ebay('/sell/marketing/v1/ad_campaign?limit=500');
   return Response.json({campaigns:(data.campaigns||[]).filter(eligibleCampaign)},{headers});
  }
  if(body.action==='create_location'){
   const a=body.address||{};
   if(!a.name?.trim()||!a.city?.trim()||!a.stateOrProvince?.trim()||!/^\d{5}(-\d{4})?$/.test(a.postalCode||''))throw Error('Enter location name, city, state and valid US ZIP code');
   const locationKey='fulfilment-'+context.store_id+'-'+a.postalCode;
   await ebay('/sell/inventory/v1/location/'+encodeURIComponent(locationKey),'POST',{name:String(a.name).slice(0,100),merchantLocationStatus:'ENABLED',locationTypes:['WAREHOUSE'],location:{address:{city:a.city,stateOrProvince:a.stateOrProvince,postalCode:a.postalCode,country:'US'}}});
   return Response.json({merchantLocationKey:locationKey,name:a.name},{headers});
  }
  if(body.action==='bootstrap'){
   const result:any={store_id:context.store_id,seller:context.username,nativeDraftSupported:context.scopes.includes('https://api.ebay.com/oauth/api_scope/sell.item.draft'),warnings:[]};
   const specs=[['shipping','/sell/account/v1/fulfillment_policy?marketplace_id=EBAY_US','fulfillmentPolicies'],['payment','/sell/account/v1/payment_policy?marketplace_id=EBAY_US','paymentPolicies'],['returns','/sell/account/v1/return_policy?marketplace_id=EBAY_US','returnPolicies'],['locations','/sell/inventory/v1/location?limit=100','locations']];
   await Promise.all(specs.map(async([name,path,field])=>{try{result[name]=(await ebay(path))[field]||[];}catch(e){result[name]=[];result.warnings.push(name+': '+e.message);}}));
   return Response.json(result,{headers});
  }
  if(body.action==='categories'){
   const q=String(body.query||'').trim();if(q.length<3||q.length>80)throw Error('Enter a title between 3 and 80 characters');
   const tree=await defaultTree();
   return Response.json(await ebay('/commerce/taxonomy/v1/category_tree/'+tree.categoryTreeId+'/get_category_suggestions?q='+encodeURIComponent(q)),{headers});
  }
  if(body.action==='category_candidates'||body.action==='category_search'){
   const q=String(body.query||'').trim();if(q.length>100||(body.action==='category_candidates'&&q.length<3))throw Error('Enter a valid category search');
   const tree=await taxonomyLeaves();
   if(body.action==='category_search'){
    const offset=Number(body.offset||0);if(!Number.isInteger(offset)||offset<0||offset>50000)throw Error('Invalid category page');
    return Response.json({...searchCategoryLeaves(q,tree.leaves,offset),treeVersion:tree.version,marketplace:'EBAY_US'},{headers});
   }
   return Response.json({choices:shortlistCategories(q,tree.leaves),treeVersion:tree.version,marketplace:'EBAY_US'},{headers});
  }
  if(body.action==='metadata'){
   const category=String(body.category),old=metadataReads.get(category);
   if(old?.expires>Date.now())return Response.json(await old.promise,{headers});
   const entry={expires:Date.now()+300000,promise:metadata(category)};metadataReads.set(category,entry);
   if(metadataReads.size>100)metadataReads.delete(metadataReads.keys().next().value);
   try{return Response.json(await entry.promise,{headers});}catch(error){if(metadataReads.get(category)===entry)metadataReads.delete(category);throw error;}
  }
  if(body.action==='native_draft')throw Error('Native eBay Seller Hub drafts require eBay partner access and sell.item.draft authorization. Use Save draft for your Fulfilment cloud draft.');
  if(!['validate','publish','sync_offer'].includes(body.action))throw Error('Unknown listing action');
  const draft=await worker('get',{id:body.id});
  const meta=await metadata(String(draft.data.category));
  const errors=validateListing(draft.data,meta);
  if(errors.length)return Response.json({errors},{status:422,headers});
  if(draft.data.promoted){const campaign=await ebay('/sell/marketing/v1/ad_campaign/'+encodeURIComponent(draft.data.campaign));if(!eligibleCampaign(campaign))throw Error('Choose a running US campaign with a fixed cost-per-sale ad rate');}
  if(body.action==='validate')return Response.json({valid:true,checkedAt:meta.checkedAt,message:'Category and field checks passed. eBay performs final listing validation when publishing.'},{headers});
  claimed=await worker('claim',{id:body.id,revision:body.revision});
  if(claimed.state==='published')return Response.json(claimed,{headers});
  const data=claimed.data, variants=data.variants?.length?data.variants:[{}];
  const prefix='FL'+claimed.id.replaceAll('-','');
  const offers=[],skus=[];
  for(let i=0;i<variants.length;i++){
   const sku=prefix+'-'+i,variant=variants[i];skus.push(sku);
   let existing:any;
   try{existing=(await ebay('/sell/inventory/v1/offer?sku='+encodeURIComponent(sku)+'&marketplace_id=EBAY_US')).offers?.[0];}catch(e){if(e.status!==404)throw e;}
   if(existing?.status==='PUBLISHED'){
    const done=await worker('finish',{id:claimed.id,state:'published',remote:{listingId:existing.listing?.listingId,offerId:existing.offerId}});return Response.json(done,{headers});
   }
   await ebay('/sell/inventory/v1/inventory_item/'+sku,'PUT',buildInventory(data,variant));
   const offer=buildOffer(data,variant,sku);
   if(existing){await ebay('/sell/inventory/v1/offer/'+existing.offerId,'PUT',offer);offers.push(existing.offerId);}
   else offers.push((await ebay('/sell/inventory/v1/offer','POST',offer)).offerId);
  }
  if(variants.length>1)await ebay('/sell/inventory/v1/inventory_item_group/'+prefix,'PUT',buildGroup(data,skus));
  let remote:any={offerIds:offers,skus,kind:'unpublished_offer'};
  if(body.action==='publish'){
   const published=variants.length>1?await ebay('/sell/inventory/v1/offer/publish_by_inventory_item_group','POST',{inventoryItemGroupKey:prefix,marketplaceId:'EBAY_US'}):await ebay('/sell/inventory/v1/offer/'+offers[0]+'/publish','POST');
   remote={...remote,...published,kind:'listing'};
  }
  let saved=await worker('finish',{id:claimed.id,state:body.action==='publish'?'published':'synced',remote});
  if(body.action==='publish'&&data.promoted){
   try{
    const ad=await ebay('/sell/marketing/v1/ad_campaign/'+encodeURIComponent(data.campaign)+'/create_ads_by_inventory_reference','POST',{inventoryReferenceId:variants.length>1?prefix:skus[0],inventoryReferenceType:variants.length>1?'INVENTORY_ITEM_GROUP':'INVENTORY_ITEM',bidPercentage:String(data.adRate)});
    remote={...remote,promotion:{status:'created',result:ad}};
   }catch(e){remote={...remote,promotion:{status:'failed',message:e.message}};}
   saved=await worker('finish',{id:claimed.id,state:'published',remote});
  }
  return Response.json(saved,{headers});
 }catch(e){
  // Keep uncertain publish attempts locked until the lease expires. Retrying reconciles the stable SKU before writing.
  console.error('Listing builder:',e.message);
  return Response.json({error:e.message||'Listing request failed',...(claimed?{retryAfterSeconds:300}:{})},{status:400,headers});
 }
}));
