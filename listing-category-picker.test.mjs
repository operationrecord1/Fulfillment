import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryPopupPlacement,categoryDisplayPath} from './listing-category-picker.mjs';
import {createReadCache} from './listing-category-cache.mjs';
import {searchCategoryLeaves} from './supabase/functions/listing-builder/category-candidates.mjs';
import {latestCategoryRequest} from './listing-category.mjs';
test('popup flips above a near-bottom field and stays inside a narrow viewport',()=>{
 const p=categoryPopupPlacement({left:18,width:900,top:500,bottom:542},390,600);assert.equal(p.side,'up');assert.ok(p.left+p.width<=382);assert.ok(p.top>=0);assert.ok(p.top+p.height<500);
 const down=categoryPopupPlacement({left:20,width:300,top:70,bottom:112},400,800);assert.equal(down.side,'down');assert.equal(down.top,117);
});
test('breadcrumb display changes only hierarchy delimiters, not slash-containing labels',()=>{assert.equal(categoryDisplayPath('Computers/Tablets / Accessories / Docking Stations'),'Computers/Tablets › Accessories › Docking Stations');});
test('read cache coalesces calls, expires and force retry bypasses it',async()=>{
 let time=0,calls=0;const cache=createReadCache({ttl:10,now:()=>time});const read=()=>++calls;
 assert.deepEqual(await Promise.all([cache.read('a',read),cache.read('a',read)]),[1,1]);time=11;assert.equal(await cache.read('a',read),2);assert.equal(await cache.read('a',read,{force:true}),3);
});
test('read cache rejects without poisoning retries and evicts old entries',async()=>{
 const cache=createReadCache({limit:1});await assert.rejects(cache.read('a',()=>{throw Error('offline');}));assert.equal(await cache.read('a',()=>1),1);await cache.read('b',()=>2);assert.equal(await cache.read('a',()=>3),3);
});
const leaves=[{id:'1',name:'Comforters & Sets',path:'Home & Garden / Bedding / Comforters & Sets'},{id:'2',name:'Cabinet Knobs',path:'Home & Garden / Hardware / Cabinet Knobs'},{id:'3',name:'Laptop Docking Stations',path:'Computers/Tablets / Accessories / Laptop Docking Stations'}];
test('category search matches ancestors and partial leaf labels with real leaf IDs only',()=>{
 assert.deepEqual(searchCategoryLeaves('home and garden',leaves).choices.map(c=>c.id),['1','2']);assert.equal(searchCategoryLeaves('dock',leaves).choices[0].id,'3');assert.equal(searchCategoryLeaves('2',leaves).choices[0].id,'2');assert.equal(searchCategoryLeaves('nonexistentword',leaves).total,0);
});
test('category browsing paginates without losing the remaining leaves',()=>{const first=searchCategoryLeaves('',leaves,0,2);assert.equal(first.choices.length,2);assert.equal(first.nextOffset,2);const second=searchCategoryLeaves('',leaves,2,2);assert.equal(second.choices.length,1);assert.equal(second.nextOffset,null);});
test('selected category can display before slow metadata finishes',async()=>{
 let release,shown;const result=latestCategoryRequest().resolve('Comforter',async()=>({categorySuggestions:[{category:{categoryId:'1',categoryName:'Comforters'}}]}),()=>new Promise(r=>release=r),undefined,r=>shown=r.choices[0].id);
 await new Promise(r=>setTimeout(r,0));assert.equal(shown,'1');release({aspects:[]});assert.equal((await result).metadata.aspects.length,0);
});
test('a superseded recommendation never shows its early selection',async()=>{
 const resolver=latestCategoryRequest();let release,shown=false;const result=resolver.resolve('old',()=>new Promise(r=>release=r),async()=>({}),undefined,()=>shown=true);resolver.invalidate();release({categorySuggestions:[{category:{categoryId:'1',categoryName:'Old'}}]});assert.equal(await result,null);assert.equal(shown,false);
});
