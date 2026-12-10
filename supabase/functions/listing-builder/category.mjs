// Conservative checks for missing context, not a confidence score or a product classifier.
const words=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
const generic=new Set(['new','brand','product','products','item','items','thing','things','stuff','set','pack','the','a','an','for','with','and','of','sale']);
const ambiguous=new Set(['case','cover','stand','holder','adapter','charger','ring','mouse','apple','pad','board','screen','filter']);
export function categoryInput(title,sourceTitle=''){
 const raw=String(title||'').trim(),source=String(sourceTitle||'').trim(),tokens=words(raw),useful=tokens.filter(w=>!generic.has(w)&&!/^\d+$/.test(w));
 const unusable=tokens.length===1&&/^[b-df-hj-np-tv-z]{7,}$/.test(tokens[0]);
 const unclear=unusable||!useful.length||(tokens.length===1&&ambiguous.has(tokens[0]));
 const sourceUseful=words(source).filter(w=>!generic.has(w)&&!/^\d+$/.test(w));
 if((!raw||unclear)&&sourceUseful.length>=2)return {query:source.slice(0,80),problem:''};
 if(unusable||!useful.length||raw.length<3)return {query:'',problem:'Add the product type to your title so eBay can recommend a category.'};
 return {query:raw.slice(0,80),problem:''};
}
export function categoryReview(query,path){
 const conflict=categoryConflict(query,path);if(conflict)return {message:conflict,blocking:true};
 const tokens=words(query),p=String(path||'');
 if(tokens.length===1&&ambiguous.has(tokens[0]))return {message:'This title can describe different products. Add the product type or confirm that this category matches your item.',blocking:false};
 if(/\b(car|truck|automotive|windshield|windscreen)\b/i.test(query)&&/Heavy Equipment/i.test(p))return {message:'This automotive title was matched to Heavy Equipment. eBay Motors needs its own category tree; do not publish this recommendation.',blocking:true};
 if(/\/(?:\s*)(Men|Women|Boys|Girls)(?:\s*)\//i.test(p)&&!(/\b(men|mens|man|male|women|womens|woman|female|boy|boys|girl|girls|unisex)\b/i.test(query)))return {message:'eBay selected a gender-specific category, but the title does not specify a department. Add it to the title or confirm this category.',blocking:false};
 return {message:'',blocking:false};
}
export const categoryConfirmationKey=d=>JSON.stringify([String(d.title||'').trim(),String(d.category||''),categoryInput(d.title,d.amazonImport?.title).query]);
export function categoryValidationError(d){
 const input=categoryInput(d.title,d.amazonImport?.title);if(input.problem)return input.problem;
 if(!d.category)return 'A matching eBay category is required before publishing.';
 if(d.categoryMode==='automatic'&&d.categoryTitle!==input.query)return 'The title changed after category selection. Refresh the recommendation.';
 const review=categoryReview(input.query,d.categoryName);
 if(review.blocking)return review.message;
 if(review.message&&d.categoryConfirmation!==categoryConfirmationKey(d))return review.message;
 return '';
}

// Observed product-type contradictions. These checks do not certify other matches.
export function categoryConflict(query,path){
 const q=String(query||''),p=String(path||'');
 if(/\b(VR|Quest)\b.*\b(cushion|interface|face pad)\b/i.test(q)&&!(/Virtual Reality|\bVR\b/i.test(p)))return 'This VR accessory needs a Virtual Reality category, not a different kind of cushion.';
 if(/\bair fryer\b/i.test(q)&&!(/Kitchen|Food Service|Appliance|Bakeware|Baking|Cooking/i.test(p)))return 'An air fryer product needs a cooking category.';
 if(/\bair fryer\b.*\b(liner|basket|accessor)/i.test(q)&&/\/\s*[^/]*Fryers$/i.test(p))return 'This is an air fryer accessory, not a complete appliance.';
 if(/\breusable\b/i.test(q)&&/Disposables/i.test(p))return 'A reusable product should not be categorized as disposable.';
 const rules=[
  [/\b(rodent|mouse|mice)\b.*\b(spray|repellent)\b/i,/Ultrasonic|Insect Repellent Sprays|Mechanical Repellents|Bear Repellent/i,'rodent spray'],
  [/\bpH\b.*\b(strips|test)\b/i,/Ornaments|Statues|Drug Testing|Glucose|Diabetes/i,'pH testing'],
  [/\b(chicken|poultry)\b.*\b(water|heater|waterer)\b/i,/Fish & Aquariums|Water Heaters/i,'poultry equipment'],
  [/\bfurnace ignit(?:er|or)\b/i,/(?:^|\/)\s*Central Furnaces$/i,'a furnace replacement part'],
  [/\b(VR|Quest)\b.*\b(cushion|interface|face pad)\b/i,/VR Headsets$/i,'a VR accessory'],
  [/\b(skin|surgical)\b.*\bstaple\b.*\b(remover|removal)\b/i,/Dental Instruments$|Antiseptics|Office Supplies/i,'skin staple removal'],
  [/\b(wheel lock|lug nut)\b.*\b(removal|extractor)\b/i,/Drill Bits$|Grinding Wheels|Cut-Off Wheels/i,'wheel removal tools']
 ];
 for(const [titlePattern,pathPattern,type] of rules)if(titlePattern.test(q)&&pathPattern.test(p))return 'eBay returned a category that conflicts with '+type+'. Add more product detail and retry. A matching category is required before publishing.';
 return '';
}
export function categoryRetryQuery(query,path){
 if(!categoryConflict(query,path))return '';
 const q=String(query),parts=q.split(',').map(s=>s.trim());
 if(/poultry/i.test(q))return parts.find(s=>/poultry/i.test(s))||'';
 if(/skin.*staple/i.test(q)&&/surgical/i.test(q))return 'Surgical Skin Staple Remover';
 if(/wheel lock/i.test(q)&&/lug nut/i.test(q))return 'Wheel Lock Lug Nut Removal Tool';
 return parts[0].split(/\s+for\s+/i)[0].trim();
}
