import test from 'node:test';
import assert from 'node:assert/strict';
import {flattenCategoryTree,shortlistCategories} from './supabase/functions/listing-builder/category-candidates.mjs';
import {needsCategoryFallback,rankCategoryCandidates,canAutoSelectFallback} from './listing-category-ranker.mjs';
import {latestCategoryRequest} from './listing-category.mjs';
const c=(id,name)=>({id,name,path:'Home / '+name});
const suggestion=c=>({categorySuggestions:[{category:{categoryId:c.id,categoryName:c.name}}]});
test('tree retrieval returns only listing leaves with genuine hierarchical paths',()=>{
 const tree={rootCategoryNode:{category:{categoryId:'0',categoryName:'Root'},childCategoryTreeNodes:[{category:{categoryId:'1',categoryName:'Tools'},childCategoryTreeNodes:[{category:{categoryId:'2',categoryName:'Igniters'},leafCategoryTreeNode:true}]}]}};
 assert.deepEqual(flattenCategoryTree(tree),[{id:'2',name:'Igniters',path:'Tools / Igniters'}]);
});
test('candidate retrieval finds plural product terms without invented IDs',()=>{
 const leaves=[c('1','Furnace Igniters'),c('2','Central Furnaces'),c('3','Face Cushions')];
 assert.equal(shortlistCategories('Hot surface furnace igniter',leaves)[0].id,'1');
 assert.equal(shortlistCategories('zzzzzz',leaves).length,0);
});
test('fallback detects empty, incompatible and unrelated primary results',()=>{
 assert.equal(needsCategoryFallback('Vacuum Sealer',[c('1','Vacuum Sealers')]),false);
 assert.equal(needsCategoryFallback('pH Test Strips',[c('1','Ornaments & Statues')]),true);
 assert.equal(needsCategoryFallback('Laptop power bank',[c('1','Chargers & Cradles')]),true);
 assert.equal(needsCategoryFallback('Stapler',[]),true);
});
test('semantic ranking cannot resurrect a contradicted category or NaN score',()=>{
 const ranked=rankCategoryCandidates('VR Face Cushion',[c('1','PC & Console VR Headsets'),c('2','VR Accessories'),c('3','Other')],[0.99,0.6,NaN]);
 assert.deepEqual(ranked.map(x=>x.id),['2']);
});
test('close scores and ambiguous titles ask for selection, not false certainty',()=>{
 assert.equal(canAutoSelectFallback('Case',[{...c('1','Phone Cases'),similarity:0.9}]),false);
 assert.equal(canAutoSelectFallback('Furnace igniter',[{...c('1','Igniters'),similarity:0.55},{...c('2','Parts'),similarity:0.54}]),false);
 assert.equal(canAutoSelectFallback('Furnace igniter',[{...c('1','Igniters'),similarity:0.7},{...c('2','Parts'),similarity:0.3}]),true);
});
test('automatic fallback obtains metadata only for its final chosen eBay ID',async()=>{
 const seen=[];const r=await latestCategoryRequest().resolve('Furnace igniter',async()=>suggestion(c('1','Central Furnaces')),async id=>{seen.push(id);return {};},async()=>({choices:[c('2','Igniters')],review:false,method:'browser-model'}));
 assert.deepEqual(seen,['2']);assert.equal(r.method,'browser-model');
});
test('review candidates never automatically load metadata or select a category',async()=>{
 const r=await latestCategoryRequest().resolve('Case',async()=>suggestion(c('1','Phone Cases')),()=>{throw Error('Must not load');},async()=>({choices:[c('1','Phone Cases')],review:true,method:'browser-model'}));
 assert.equal(r.review,true);assert.equal(r.metadata,null);
});
test('a late model result cannot overwrite a new title',async()=>{
 const resolver=latestCategoryRequest();let release,started;const waiting=new Promise(r=>started=r);
 const old=resolver.resolve('Old unknown',async()=>({}),async()=>({}),async()=>{started();return new Promise(r=>release=r);});
 await waiting;const current=await resolver.resolve('Stapler',async()=>suggestion(c('1','Staplers')),async()=>({}));
 release({choices:[c('2','Old')],review:false,method:'browser-model'});assert.equal(await old,null);assert.equal(current.choices[0].id,'1');
});

test('VR abbreviation retrieves Virtual Reality categories rather than unrelated cushions',()=>{
 const options=[{id:'vr',name:'Other Virtual Reality Accessories',path:'Consumer Electronics / Virtual Reality / Other Virtual Reality Accessories'},c('foam','Foam Wrap'),c('cushion','Corner & Edge Cushions')];
 assert.equal(shortlistCategories('VR Face Cushion for Meta Quest 2',options)[0].id,'vr');
});
test('equivalent explicit leaf labels can resolve across parallel category branches',()=>{
 assert.equal(canAutoSelectFallback('Hot Surface Furnace Igniter',[{...c('1','Hot Surface Ignitors'),similarity:0.65},{...c('2','Hot Surface Ignitors'),similarity:0.64}]),true);
});

test('a sole context-consistent candidate can resolve after contradiction filtering',()=>{
 assert.equal(canAutoSelectFallback('VR Face Cushion for Meta Quest 2',[{id:'183073',name:'Other Virtual Reality Accs',path:'Consumer Electronics / Virtual Reality / Other Virtual Reality Accs',similarity:0.37}]),true);
 assert.equal(canAutoSelectFallback('Unknown device',[{...c('1','Other Accessories'),similarity:0.37}]),false);
 assert.equal(rankCategoryCandidates('VR Face Cushion',[c('1','Corner & Edge Cushions')],[0.8]).length,0);
 assert.equal(rankCategoryCandidates('Rodent Repellent Spray',[c('1','Bear Repellent Sprays')],[0.8]).length,0);
});

import {resolveCategoryFallback} from './listing-category-fallback.mjs';
test('ambiguous titles preserve eBay suggestions instead of inventing a specific intent',async()=>{
 const r=await resolveCategoryFallback('Case',[c('1','Cases, Covers & Skins')],()=>{throw Error('Should not infer extra context');});assert.equal(r.review,true);assert.equal(r.method,'ebay');assert.equal(r.choices[0].id,'1');
});
test('air fryer liners cannot select garden liners or a complete fryer',()=>{
 assert.ok(categoryConflict('Silicone Air Fryer Basket Liners','Home & Garden / Yard, Garden / Basket & Pot Liners'));
 assert.ok(categoryConflict('Air Fryer Liner','Home / Deep Fryers'));
 assert.equal(categoryConflict('Air Fryer Liners','Home / Kitchen / Baking Cups & Liners'),'');
});

import {categoryConflict} from './supabase/functions/listing-builder/category.mjs';

test('a compatible focused eBay retry is not overwritten by the model',async()=>{
 let n=0;const r=await latestCategoryRequest().resolve('Chicken Water Heater Base, Heated Poultry Waterer Base',async()=>++n===1?suggestion(c('bad','Pet Supplies / Fish & Aquariums / Heaters & Chillers')):suggestion(c('good','Backyard Poultry Supplies')),async()=>({}),()=>{throw Error('Model must not overwrite a recovered retry');});assert.equal(r.choices[0].id,'good');
});
test('known source-specific instruments do not fall into superficial categories',()=>{
 assert.ok(categoryConflict('Sterile Skin Staple Remover Kit','Health / Skin Antiseptics & Sterile Solutions'));
 assert.ok(categoryConflict('Wheel Lock Removal Kit','Tools / Grinding Wheels & Cut-Off Wheels'));
 assert.ok(categoryConflict('Chicken Water Heater Base','Home / Water Heaters / Standard Water Heaters'));
});

import {categoryFallbackDecision} from './listing-category-ranker.mjs';
test('discarded low-score candidates cannot prevent an otherwise valid auto-selection',()=>{
 const result=categoryFallbackDecision('VR Face Cushion',[{id:'183073',name:'Other Virtual Reality Accs',path:'Consumer Electronics / Virtual Reality / Other Virtual Reality Accs'},{id:'parts',name:'Parts',path:'Consumer Electronics / Virtual Reality / Parts'}],[0.37,0.1]);assert.equal(result.choices.length,1);assert.equal(result.review,false);
 assert.ok(categoryConflict('Silicone Air Fryer Liners','Business & Industrial / Cleaning / Trash Bags & Trash Liners'));
});

test('domain guards on an empty path do not skip candidate retrieval',async()=>{
 await assert.rejects(()=>resolveCategoryFallback('VR Face Cushion',[{id:'183073',name:'Other Virtual Reality Accs',path:'Consumer Electronics / Virtual Reality / Other Virtual Reality Accs'}],async()=>{throw Error('candidate retrieval reached');}),/candidate retrieval reached/);
});

test('reusable fryer accessories reject whole gas fryers and disposable packaging',()=>{
 assert.ok(categoryConflict('Silicone Air Fryer Basket Liners Reusable','Business / Commercial Deep Fryers / Gas Fryers'));
 assert.ok(categoryConflict('Silicone Air Fryer Basket Liners Reusable','Food Service / Restaurant Disposables / Food Packaging Wraps & Liners'));
});
