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
