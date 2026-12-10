// Retrieval only: every returned ID/path comes from the current eBay tree.
const stop=new Set('a an the and or for with in of to by on new pack set kit piece pc pcs inch oz lb ft ml fl black white replacement compatible'.split(' '));
export function categoryWords(text){return [...new Set(String(text||'').toLowerCase().replace(/\bvr\b/g,'virtual reality').replace(/\bigniter(s)?\b/g,'ignitor$1').replace(/[^a-z0-9]+/g,' ').split(/\s+/).filter(w=>w.length>1&&!stop.has(w)&&!/^\d/.test(w)).map(w=>w.length>4?w.replace(/ies$/,'y').replace(/s$/,''):w))];}
export function flattenCategoryTree(tree){
 const leaves=[];
 function walk(node,parents=[]){if(!node?.category)return;const {categoryId:id,categoryName:name}=node.category,path=[...parents,name];if(node.leafCategoryTreeNode)leaves.push({id:String(id),name,path:path.join(' / ')});else for(const child of node.childCategoryTreeNodes||[])walk(child,path);}
 const root=tree.rootCategoryNode;if(root?.childCategoryTreeNodes)for(const node of root.childCategoryTreeNodes)walk(node);else walk(root);
 return leaves;
}
export function shortlistCategories(query,leaves,limit=36){
 const terms=categoryWords(query),head=categoryWords(String(query).split(',')[0].split(/\s+for\s+/i)[0]);
 const frequency=new Map();const indexed=leaves.map(c=>{const tokens=categoryWords(c.path);for(const t of tokens)frequency.set(t,(frequency.get(t)||0)+1);return {c,tokens,leaf:categoryWords(c.name)};});
 return indexed.map(({c,tokens,leaf})=>{let score=0;for(const t of terms)if(tokens.includes(t)){const weight=Math.log(1+leaves.length/(frequency.get(t)||1));score+=weight*(leaf.includes(t)?2:0.4)*(head.includes(t)?1.5:1);}return {...c,retrievalScore:score};}).filter(c=>c.retrievalScore>0).sort((a,b)=>b.retrievalScore-a.retrievalScore).slice(0,limit);
}
