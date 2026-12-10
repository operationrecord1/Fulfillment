import {needsCategoryFallback} from './listing-category-ranker.mjs?v=category-picker2';
import {categoryConflict,categoryRetryQuery} from './supabase/functions/listing-builder/category.mjs?v=category-picker2';
// Keep eBay's relevance order; never invent category IDs or confidence scores.
export function categoryChoices(response){return (response.categorySuggestions||[]).filter(x=>x.category?.categoryId&&x.category?.categoryName).map(x=>({id:String(x.category.categoryId),name:x.category.categoryName,path:[...(x.categoryTreeNodeAncestors||[]).slice().sort((a,b)=>a.categoryTreeNodeLevel-b.categoryTreeNodeLevel).map(a=>a.categoryName),x.category.categoryName].filter(Boolean).join(' / ')}));}
export function latestCategoryRequest(){let serial=0;return {invalidate(){serial++;},async resolve(query,fetchSuggestions,fetchMetadata,resolveFallback,onSelected){const ticket=++serial;try{let choices=categoryChoices(await fetchSuggestions(query));if(ticket!==serial)return null;
 const retry=categoryRetryQuery(query,choices[0]?.path);
 if(retry&&retry!==query){choices=categoryChoices(await fetchSuggestions(retry));if(ticket!==serial)return null;}
 let method='ebay';
 const recoveredByRetry=!!retry&&retry!==query&&choices.length&&!categoryConflict(query,choices[0].path);
 if(resolveFallback&&!recoveredByRetry&&needsCategoryFallback(query,choices)){
  const fallback=await resolveFallback(query,choices);if(ticket!==serial)return null;
  choices=fallback.choices;method=fallback.method;
  if(fallback.review)return {query,...fallback,metadata:null};
 }
 if(choices.length&&categoryConflict(query,choices[0].path))return {query,choices,metadata:null};
 if(!choices.length)return {query,choices,metadata:null};onSelected?.({query,choices,method});const metadata=await fetchMetadata(choices[0].id);return ticket===serial?{query,choices,metadata,method}:null;}catch(error){if(ticket!==serial)return null;throw error;}}};}

export async function retryCategoryRead(read,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 try{return await read();}catch(error){
  if(!([429,500,502,503,504].includes(error.status)||/network|failed to fetch|timeout|timed out|failed to send/i.test(error.message)))throw error;
  await wait(500);return read();
 }
}
