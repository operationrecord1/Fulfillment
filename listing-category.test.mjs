import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryChoices,latestCategoryRequest} from './listing-category.mjs';
const suggestion=(id,name=id)=>({category:{categoryId:id,categoryName:name}});
const response=(id)=>({categorySuggestions:[suggestion(id)]});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
test('preserves eBay relevance order and sorts ancestor paths without mutation',()=>{
 const first=suggestion('2','Kettlebells');first.categoryTreeNodeAncestors=[{categoryTreeNodeLevel:2,categoryName:'Strength Training'},{categoryTreeNodeLevel:1,categoryName:'Sporting Goods'}];
 const r={categorySuggestions:[first,suggestion('1','Dumbbells')]};
 assert.deepEqual(categoryChoices(r).map(c=>c.id),['2','1']);
 assert.equal(categoryChoices(r)[0].path,'Sporting Goods / Strength Training / Kettlebells');
 assert.equal(first.categoryTreeNodeAncestors[0].categoryTreeNodeLevel,2);
});
test('no suggestions does not fabricate category or fetch metadata',async()=>{
 const r=await latestCategoryRequest().resolve('unknown',async()=>({}),()=>{throw Error('Must not run');});
 assert.deepEqual(r.choices,[]);assert.equal(r.metadata,null);
});
test('older title response cannot replace newer title category',async()=>{
 const c=latestCategoryRequest(),old=deferred();
 const a=c.resolve('old',()=>old.promise,async()=>({}));
 const b=await c.resolve('new',async()=>response('new'),async()=>({current:true}));
 old.resolve(response('old'));assert.equal(await a,null);assert.equal(b.choices[0].id,'new');
});
test('manual category invalidates metadata already in flight',async()=>{
 const c=latestCategoryRequest(),metadata=deferred(),started=deferred();
 const a=c.resolve('title',async()=>response('id'),()=>{started.resolve();return metadata.promise;});
 await started.promise;c.invalidate();metadata.resolve({});assert.equal(await a,null);
});
test('API errors propagate without fabricated category',async()=>{
 await assert.rejects(latestCategoryRequest().resolve('title',async()=>{throw Error('Unavailable');},async()=>({})),/Unavailable/);
});

import {categoryInput,categoryReview,categoryConfirmationKey,categoryValidationError} from './supabase/functions/listing-builder/category.mjs';
import {retryCategoryRead} from './listing-category.mjs';
test('specific single-word titles remain automatic; empty marketing text is rejected',()=>{
 for(const title of ['Whisk','Colander','Stapler','Binoculars','Ukulele','Easel','Hammock','Doormat'])assert.equal(categoryInput(title).query,title);
 for(const title of ['','New product','Brand new item','!!!'])assert.ok(categoryInput(title).problem);
});
test('known supplier context resolves a vague short title without invented words',()=>{
 assert.equal(categoryInput('Case','Hard Eyeglasses Case Protective Storage').query,'Hard Eyeglasses Case Protective Storage');
 assert.equal(categoryInput('Queen comforter set','Hard Eyeglasses Case').query,'Queen comforter set');
});
test('ambiguous recommendations require confirmation bound to title and category',()=>{
 const d={title:'Case',category:'20349',categoryName:'Cell Phones & Accessories / Cases, Covers & Skins'};
 assert.ok(categoryValidationError(d));
 d.categoryConfirmation=categoryConfirmationKey(d);assert.equal(categoryValidationError(d),'');
 d.title='Ring';assert.ok(categoryValidationError(d));
 d.title='Case';d.category='2';assert.ok(categoryValidationError(d));
});
test('automotive/heavy-equipment mismatch cannot be confirmed past the guard',()=>{
 const d={title:'Car windshield wiper blades',category:'259689',categoryName:'Business & Industrial / Heavy Equipment / Windshield Wiper Arms & Blades'};
 d.categoryConfirmation=categoryConfirmationKey(d);assert.match(categoryValidationError(d),/Motors/);
});
test('gender-specific branch needs department context or review',()=>{
 assert.ok(categoryReview('Warm knit winter gloves',"Clothing / Women / Women's Accessories / Gloves").message);
 assert.equal(categoryReview('Womens warm knit winter gloves',"Clothing / Women / Women's Accessories / Gloves").message,'');
});
test('title changes cannot publish with an old automatically selected category',()=>{
 assert.match(categoryValidationError({title:'Stapler',category:'123',categoryMode:'automatic',categoryTitle:'Whisk'}),/title changed/i);
});
test('transient reads retry once; auth failures do not retry',async()=>{
 let calls=0;
 assert.equal(await retryCategoryRead(async()=>{if(++calls===1)throw Object.assign(Error('Unavailable'),{status:503});return 'ok';},async()=>{}),'ok');
 assert.equal(calls,2);calls=0;
 await assert.rejects(retryCategoryRead(async()=>{calls++;throw Object.assign(Error('Unauthorized'),{status:401});},async()=>{}));
 assert.equal(calls,1);
});
test('superseded errors are ignored rather than overwriting a newer success',async()=>{
 const c=latestCategoryRequest(),old=deferred();
 const pending=c.resolve('old',()=>old.promise,async()=>({}));
 await c.resolve('new',async()=>response('new'),async()=>({}));
 old.reject(Error('Network failed'));assert.equal(await pending,null);
});

test('unusable letter-only input cannot accept unrelated live inventory suggestions',()=>{
 assert.ok(categoryInput('zxqvplmnzzqq').problem);
 assert.equal(categoryInput('zxqvplmnzzqq','Logitech Wireless Computer Mouse').query,'Logitech Wireless Computer Mouse');
 assert.equal(categoryInput('USB-C Hub').query,'USB-C Hub');
});

import {categoryConflict} from './supabase/functions/listing-builder/category.mjs';
test('observed product-purpose contradictions block even confirmed categories',()=>{
 for(const [title,path] of [
 ['Rodent Repellent Spray','Garden / Ultrasonic Pest Repellers'],
 ['Rodent Repellent Spray','Garden / Insect Repellent Sprays'],
 ['pH Test Strips for Saliva and Urine','Health / Drug Testing'],
 ['pH Test Strips for Saliva and Urine','Health / Diabetes Care / Glucose Test Strips'],
 ['Chicken Water Heater Base','Pet Supplies / Fish & Aquariums / Heaters & Chillers'],
 ['Hot Surface Furnace Igniter','Home / Central Furnaces'],
 ['VR Face Cushion for Meta Quest 2','Virtual Reality / PC & Console VR Headsets'],
 ['Sterile Skin Staple Remover Kit','Medical / Dental Instruments'],
 ['Wheel Lock Removal Kit, Lug Nut Extractor Set','Tools / Drill Bits']]){
  const d={title,category:'real-ebay-id',categoryName:path};d.categoryConfirmation=categoryConfirmationKey(d);
  assert.ok(categoryConflict(title,path),title);assert.ok(categoryValidationError(d),title);
 }
});
test('focused retry uses real eBay response and only loads final metadata',async()=>{
 const queries=[],metadata=[];
 const r=await latestCategoryRequest().resolve('110V Chicken Water Heater Base, Heated Poultry Waterer Base, 38W',async q=>{queries.push(q);return queries.length===1?response('wrong'):response('right');},async id=>{metadata.push(id);return {};});
 // Generic responses have no detected conflict and retain eBay ordering.
 assert.equal(queries.length,1);assert.equal(r.choices[0].id,'wrong');
 const actual=await latestCategoryRequest().resolve('Chicken Water Heater Base, Heated Poultry Waterer Base',async q=>{
  queries.push(q);return {categorySuggestions:[suggestion(q==='Heated Poultry Waterer Base'?'177801':'177799',q==='Heated Poultry Waterer Base'?'Backyard Poultry Supplies':'Pet Supplies / Fish & Aquariums / Heaters & Chillers')]};
 },async id=>{metadata.push(id);return {};});
 assert.equal(actual.choices[0].id,'177801');assert.equal(metadata.at(-1),'177801');assert.ok(!metadata.includes('177799'));
});
test('unresolved contradiction never loads incompatible metadata and does not retry forever',async()=>{
 let calls=0;const r=await latestCategoryRequest().resolve('VR Face Cushion for Meta Quest 2, Facial Interface',async()=>{calls++;return {categorySuggestions:[suggestion('183068','PC & Console VR Headsets')]};},()=>{throw Error('Must not load');});
 assert.equal(calls,2);assert.equal(r.metadata,null);assert.ok(categoryReview(r.query,r.choices[0].path).blocking);
});
test('specific correct matches are not flagged just because they are accessories',()=>{
 assert.equal(categoryConflict('VR Face Cushion','Virtual Reality / Parts & Accessories'),'');
 assert.equal(categoryConflict('Hot Surface Furnace Igniter','HVAC / HVAC & Refrigeration Igniters'),'');
 assert.equal(categoryConflict('Surgical Skin Staple Remover','Medical / Other Medical, Lab & Dental Supplies'),'');
});
