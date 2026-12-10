import {categoryValidationError} from './category.mjs';
export const conditionNames={'1000':'NEW','1500':'NEW_OTHER','1750':'NEW_WITH_DEFECTS','2000':'CERTIFIED_REFURBISHED','2010':'EXCELLENT_REFURBISHED','2020':'VERY_GOOD_REFURBISHED','2030':'GOOD_REFURBISHED','2500':'SELLER_REFURBISHED','2750':'LIKE_NEW','2990':'PRE_OWNED_EXCELLENT','3000':'USED_EXCELLENT','3010':'PRE_OWNED_FAIR','4000':'USED_VERY_GOOD','5000':'USED_GOOD','6000':'USED_ACCEPTABLE','7000':'FOR_PARTS_OR_NOT_WORKING'};
const vals=v=>Array.isArray(v)?v.map(String).filter(Boolean):v?[String(v)]:[];
export function allowedValues(aspect,aspects){return (aspect.aspectValues||[]).filter(v=>!v.valueConstraints?.length||v.valueConstraints.some(c=>vals(aspects[c.applicableForLocalizedAspectName]).some(x=>c.applicableForLocalizedAspectValues.includes(x)))).map(v=>v.localizedValue);}
export function validateListing(d,meta){
 const errors=[];const categoryError=categoryValidationError(d);if(categoryError)errors.push(categoryError);
 if(d.condition!=='1000')errors.push('Only New products can be listed. Used, refurbished and other conditions are not allowed.');
 if(!d.title?.trim()||d.title.length>80)errors.push('Title must contain 1–80 characters.');
 if(!d.description?.trim())errors.push('Add a description.');
 if(!meta.conditions.some(c=>c.conditionId===d.condition)||!conditionNames[d.condition])errors.push('Select a supported category condition.');
 const selected=meta.conditions.find(c=>c.conditionId===d.condition);
 if(selected?.conditionDescriptors?.length)errors.push('This category requires condition descriptors. Complete this category on eBay until descriptor support is available.');
 if(!Array.isArray(d.images)||!d.images.length||d.images.length>24||d.images.some(u=>{try{return new URL(u).protocol!=='https:';}catch{return true;}}))errors.push('Add 1–24 HTTPS image URLs.');
 for(const name of ['shipping','returns','payment','location'])if(!d[name])errors.push('Select '+name+'.');
 const variants=Array.isArray(d.variants)?d.variants:[];
 if(variants.length===1||variants.length>10)errors.push('Use either no variants or 2–10 variants.');
 if(variants.length&&!meta.variationsSupported)errors.push('eBay does not allow variations in this category.');
 const names=variants.length?Object.keys(variants[0].aspects||{}).sort():[];
 if(variants.length&&!names.length)errors.push('Choose at least one variation attribute.');
 for(const name of names)if(!meta.aspects.some(a=>a.localizedAspectName===name&&a.aspectConstraint?.aspectEnabledForVariations))errors.push(name+' cannot be used as a variation attribute.');
 const signatures=new Set();
 for(const [i,v] of (variants.length?variants:[{}]).entries()){
  const price=v.price??d.price,quantity=v.quantity??d.quantity;
  if(!/^\d+(\.\d{1,2})?$/.test(String(price))||Number(price)<=0)errors.push('Price must be positive, with at most two decimal places (item '+(i+1)+').');
  if(!/^\d+$/.test(String(quantity))||Number(quantity)<1||Number(quantity)>999999)errors.push('Quantity must be a whole number from 1 to 999999.');
  if(variants.length){
   if(JSON.stringify(Object.keys(v.aspects||{}).sort())!==JSON.stringify(names))errors.push('Every variant must use the same attributes.');
   if(names.some(n=>vals(v.aspects?.[n]).length!==1))errors.push('Every variant needs one value per attribute.');
   const signature=JSON.stringify(names.map(n=>v.aspects?.[n]));if(signatures.has(signature))errors.push('Duplicate variant combination.');signatures.add(signature);
  }
  const aspects={...d.aspects,...v.aspects};
  for(const a of meta.aspects){
   const c=a.aspectConstraint||{},values=vals(aspects[a.localizedAspectName]);
   if(c.aspectRequired&&!values.length)errors.push(a.localizedAspectName+' is required.');
   if(c.itemToAspectCardinality==='SINGLE'&&values.length>1)errors.push(a.localizedAspectName+' accepts only one value.');
   if(values.some(x=>x.length>(c.aspectMaxLength||1000)))errors.push(a.localizedAspectName+' is too long.');
   if(c.aspectMode==='SELECTION_ONLY'&&values.some(x=>!allowedValues(a,aspects).includes(x)))errors.push('Choose an allowed '+a.localizedAspectName+' value.');
  }
 }
 if(d.promoted&&(!d.campaign||!/^\d+(\.\d)?$/.test(String(d.adRate))||Number(d.adRate)<2||Number(d.adRate)>100))errors.push('Choose a campaign and an ad rate from 2% to 100%, with at most one decimal place.');
 if(d.offers){for(const key of ['minimumOffer','autoAccept'])if(d[key]&&(!/^\d+(\.\d{1,2})?$/.test(d[key])||Number(d[key])<=0||Number(d[key])>Number(d.price)))errors.push('Offer limits must be positive and no higher than the price.');if(d.minimumOffer&&d.autoAccept&&Number(d.minimumOffer)>Number(d.autoAccept))errors.push('Minimum offer cannot exceed auto accept.');}
 if(['weight','length','width','height'].some(k=>d[k]&&(!Number.isFinite(Number(d[k]))||Number(d[k])<=0)))errors.push('Package measurements must be positive.');
 if(['length','width','height'].some(k=>d[k])&&!['length','width','height'].every(k=>d[k]))errors.push('Enter all three package dimensions.');
 for(const v of variants)if(v.image){try{if(new URL(v.image).protocol!=='https:')errors.push('Variant images must use HTTPS.');}catch{errors.push('Invalid variant image URL.');}}
 if(d.offers&&variants.length)errors.push('Best Offer with variations is not supported by this editor.');
 return [...new Set(errors)];
}
export function buildInventory(d,v={}){
 return {availability:{shipToLocationAvailability:{quantity:Number(v.quantity??d.quantity)}},condition:conditionNames[d.condition],...(d.weight||d.length?{packageWeightAndSize:{...(d.weight?{weight:{value:Number(d.weight),unit:'POUND'}}:{}),...(d.length?{dimensions:{length:Number(d.length),width:Number(d.width),height:Number(d.height),unit:'INCH'}}:{})}}:{}),...(d.conditionDescription?{conditionDescription:d.conditionDescription}:{}),product:{title:d.title,description:d.description,aspects:Object.fromEntries(Object.entries({...d.aspects,...v.aspects}).filter(([,v])=>vals(v).length).map(([k,v])=>[k,vals(v)])),imageUrls:v.image?[v.image]:d.variants?.length?d.images.slice(0,12):d.images}};
}
export function buildOffer(d,v,sku){return {sku,marketplaceId:'EBAY_US',format:'FIXED_PRICE',availableQuantity:Number(v.quantity??d.quantity),categoryId:d.category,merchantLocationKey:d.location,...(!d.variants?.length?{listingDescription:d.description}:{}),listingDuration:'GTC',includeCatalogProductDetails:false,pricingSummary:{price:{currency:'USD',value:String(v.price??d.price)}},listingPolicies:{fulfillmentPolicyId:d.shipping,returnPolicyId:d.returns,paymentPolicyId:d.payment,bestOfferTerms:{bestOfferEnabled:!!d.offers,...(d.offers&&d.minimumOffer?{autoDeclinePrice:{currency:'USD',value:d.minimumOffer}}:{}),...(d.offers&&d.autoAccept?{autoAcceptPrice:{currency:'USD',value:d.autoAccept}}:{})}}};}
export function buildGroup(d,skus){const names=Object.keys(d.variants[0].aspects),aspects={...d.aspects};for(const n of names)delete aspects[n];return {title:d.title,description:d.description,imageUrls:d.images,variantSKUs:skus,aspects,variesBy:{specifications:names.map(name=>({name,values:[...new Set(d.variants.flatMap(v=>vals(v.aspects[name])))]}))}};}
