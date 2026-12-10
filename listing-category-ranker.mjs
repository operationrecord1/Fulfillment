import {categoryWords} from './supabase/functions/listing-builder/category-candidates.mjs?v=category-picker4';
import {categoryConflict,categoryReview} from './supabase/functions/listing-builder/category.mjs?v=category-picker4';
export function needsCategoryFallback(query,choices){
 const first=choices[0];if(!first)return true;
 if(categoryReview(query,first.path).message)return true;
 const head=categoryWords(query.split(',')[0].split(/\s+for\s+/i)[0]);
 const path=categoryWords(first.path);
 return /\bOther\b/i.test(first.name)||!head.some(w=>path.includes(w));
}
export function rankCategoryCandidates(query,choices,scores){
 return choices.map((c,i)=>({...c,similarity:Number(scores[i])})).filter(c=>Number.isFinite(c.similarity)&&!categoryConflict(query,c.path)).sort((a,b)=>b.similarity-a.similarity);
}
export function canAutoSelectFallback(query,ranked){
 const first=ranked[0];if(!first||categoryReview(query,first.path).message)return false;
 // Similarity is not probability. Conservative initial gate, evaluated in live tests.
 const sameLeaf=ranked[1]&&categoryWords(first.name).join(' ')===categoryWords(ranked[1].name).join(' ');
 const terms=categoryWords(first.name),title=categoryWords(query);
 const explicitLeaf=terms.length>=2&&terms.every(t=>title.includes(t));
 const shared=categoryWords(first.path).filter(t=>title.includes(t));
 if(ranked.length===1&&first.similarity>=0.35&&shared.length>=2)return true;
 return first.similarity>=0.42&&(!ranked[1]||first.similarity-ranked[1].similarity>=0.035||(sameLeaf&&explicitLeaf));
}

export function categoryFallbackDecision(query,choices,scores){
 const ranked=rankCategoryCandidates(query,choices,scores);
 const relevant=ranked.filter(c=>c.similarity>=Math.max(0.25,(ranked[0]?.similarity||0)-0.12));
 return {choices:relevant,review:!canAutoSelectFallback(query,relevant)};
}
