import {rankCategoryCandidates,canAutoSelectFallback} from './listing-category-ranker.mjs?v=category-local4';
import {categoryConflict,categoryReview} from './supabase/functions/listing-builder/category.mjs?v=category-local4';
let worker,next=0;
const pending=new Map();
function dispose(message){worker?.terminate();worker=null;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error(message));}pending.clear();}
function compare(query,choices,progress){
 if(!worker){worker=new Worker(new URL('./listing-category-worker.mjs?v=category-local4',import.meta.url),{type:'module'});worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;if(data.progress){p.progress(data.progress);return;}clearTimeout(p.timer);pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.scores);};worker.onerror=()=>dispose('Category matching could not start. Retry or choose a suggested category.');}
 return new Promise((resolve,reject)=>{const id=++next;const timer=setTimeout(()=>dispose('Category matching took too long. Retry or choose a suggested category.'),90000);pending.set(id,{resolve,reject,progress,timer});worker.postMessage({id,query,choices});});
}
export async function resolveCategoryFallback(query,original,fetchCandidates,progress=()=>{}){
 if(categoryReview(query,'').message&&original.length)return {choices:original.filter(c=>!categoryConflict(query,c.path)).slice(0,3),review:true,method:'ebay'};
 progress('Checking additional eBay categories…');
 const response=await fetchCandidates(query),unique=new Map();
 for(const c of [...original,...(response.choices||[])])if(c?.id&&c.path&&!categoryConflict(query,c.path))unique.set(c.id,c);
 const choices=[...unique.values()].slice(0,48);
 if(!choices.length)return {choices:[],review:true,method:'fallback'};
 try{const scores=await compare(query,choices,progress);const ranked=rankCategoryCandidates(query,choices,scores);if(new URLSearchParams(location.search).has('category_debug'))console.info('Category diagnostics '+JSON.stringify({query,ranked}));return {choices:ranked.filter(c=>c.similarity>=Math.max(0.25,(ranked[0]?.similarity||0)-0.12)),review:!canAutoSelectFallback(query,ranked),method:'browser-model'};}
 catch(error){return {choices:choices.slice(0,3),review:true,method:'fallback',warning:error.message};}
}
