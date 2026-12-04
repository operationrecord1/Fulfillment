const decode=s=>String(s||'').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const c=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return c<=0x10ffff?String.fromCodePoint(c):'';}).replace(/&(amp|quot|apos|lt|gt|nbsp);/g,(_,n)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '}[n]));
const plain=s=>decode(s.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function amazonSource(value){
 const u=new URL(String(value));
 if(u.protocol!=='https:'||!['amazon.com','www.amazon.com','smile.amazon.com'].includes(u.hostname)||u.username||u.password||u.port)throw Error('Use an Amazon.com HTTPS product URL.');
 const asin=u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([a-z0-9]{10})(?:\/|$)/i)?.[1]?.toUpperCase();
 if(!asin)throw Error('The Amazon URL must contain a product ASIN.');
 return {asin,url:'https://www.amazon.com/dp/'+asin};
}
function element(html,id){
 const re=new RegExp('<([a-z][a-z0-9]*)\\b[^>]*\\bid=["\']'+id+'["\'][^>]*>','i'),m=re.exec(html);if(!m)return '';
 const tag=m[1],start=m.index+m[0].length,tokens=new RegExp('<\\/?'+tag+'\\b[^>]*>','gi');tokens.lastIndex=start;let depth=1,t;
 while((t=tokens.exec(html))){depth+=t[0][1]==='/'?-1:1;if(!depth)return html.slice(start,t.index);}return '';
}
function imageUrl(raw){try{const u=new URL(decode(raw));return u.protocol==='https:'&&['m.media-amazon.com','images-na.ssl-images-amazon.com'].includes(u.hostname)?u.href:null;}catch{return null;}}

// Read JSON values only; supplier scripts are never evaluated.
function jsonProperty(html,key){
 const marker=new RegExp('"'+key+'"\\s*:\\s*').exec(html);if(!marker)return null;
 const start=marker.index+marker[0].length,opening=html[start];if(!['{','['].includes(opening))return null;
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<html.length;i++){const c=html[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}if(c==='"'){quoted=true;continue;}if(c==='{'||c==='[')depth++;if(c==='}'||c===']'){depth--;if(!depth){try{return JSON.parse(html.slice(start,i+1));}catch{return null;}}}}
 return null;
}
export function amazonVariations(html,asin){
 const dimensions=jsonProperty(html,'dimensions'),labels=jsonProperty(html,'variationDisplayLabels')||{},data=jsonProperty(html,'dimensionValuesDisplayData');
 if(!Array.isArray(dimensions)||!data||typeof data!=='object')return {selectedOptions:{},availableVariants:[]};
 const availableVariants=Object.entries(data).filter(([id,v])=>/^[A-Z0-9]{10}$/.test(id)&&Array.isArray(v)&&v.length===dimensions.length&&v.every(x=>typeof x==='string')).map(([id,values])=>({asin:id,url:'https://www.amazon.com/dp/'+id,options:Object.fromEntries(dimensions.map((key,i)=>[labels[key]||key,values[i]]))}));
 return {selectedOptions:availableVariants.find(v=>v.asin===asin)?.options||{},availableVariants};
}

export function parseAmazon(html,source){
 const title=plain(element(html,'productTitle'));if(!title)throw Error('Amazon did not return a readable product page. No product data was imported. You can retry or import a saved Amazon product page.');
 const pageAsin=html.match(/<input\b[^>]*\bid=["']ASIN["'][^>]*\bvalue=["']([^"']+)/i)?.[1];if(pageAsin&&pageAsin.toUpperCase()!==source.asin)throw Error('Amazon returned a different variant. Open the exact variant URL and retry.');
 let images=[];
 const gallery=html.match(/'colorImages'\s*:\s*\{\s*'initial'\s*:\s*A\.\$\.parseJSON\('((?:\\.|[^'\\])*)'\)/);
 if(gallery){try{images=JSON.parse(gallery[1].replace(/\\'/g,"'")).map(x=>imageUrl(x.hiRes||x.large)).filter(Boolean);}catch{}}
 if(!images.length){const raw=html.match(/['"]colorImages['"]\s*:\s*\{\s*['"]initial['"]\s*:\s*(\[[\s\S]*?\])\s*[,}]/);if(raw){try{images=JSON.parse(raw[1]).map(x=>imageUrl(x.hiRes||x.large)).filter(Boolean);}catch{}}}
 if(!images.length){const img=html.match(/<img\b[^>]*\bid=["']landingImage["'][^>]*>/i)?.[0]||'';const raw=img.match(/data-old-hires=["']([^"']+)/)?.[1]||img.match(/\bsrc=["']([^"']+)/)?.[1];const url=imageUrl(raw);if(url)images=[url];}
 const features=[...element(html,'feature-bullets').matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m=>plain(m[1])).filter(x=>x&&!/see more product details/i.test(x));
 const descriptionText=plain(element(html,'productDescription'));
 const aplus=element(html,'aplus_feature_div');
 const descriptionImages=[...aplus.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m=>imageUrl(m[1])).filter(Boolean);
 const description=(features.length?'<ul>'+features.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul>':'')+(descriptionText?'<p>'+escape(descriptionText)+'</p>':'')+[...new Set(descriptionImages)].slice(0,20).map(url=>'<p><img src="'+escape(url)+'" alt="Product description" style="max-width:100%;height:auto"></p>').join('');
 if(!images.length)throw Error('Amazon product photos were unavailable. Nothing was imported.');
 return {...source,...amazonVariations(html,source.asin),title,description,features,images:[...new Set(images)].slice(0,24),descriptionImageCount:new Set(descriptionImages).size,capturedAt:new Date().toISOString(),warnings:[...(title.length>80?['Amazon title exceeds eBay’s 80-character limit. The original title is preserved; shorten it before publishing.']:[]),...(!description?['Amazon did not provide a readable description. Add it before publishing.']:[])]};
}
export async function importAmazon(value,{fetcher=fetch,pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){const source=amazonSource(value);let r;for(let attempt=0;attempt<2;attempt++){try{r=await fetcher(source.url,{redirect:'error',headers:{'Accept-Language':'en-US,en;q=0.9'},signal:AbortSignal.timeout(12000)});}catch(e){if(attempt===0){await pause(500);continue;}throw Error('Amazon could not be reached. Your existing listing is unchanged. Try the saved-page import.');}if(attempt===0&&[429,500,502,503,504].includes(r.status)){await r.body?.cancel();await pause(750);continue;}break;}if(!r.ok)throw Error('Amazon could not be read ('+r.status+'). No product data was imported.');const reader=r.body.getReader();let size=0,chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>6000000){await reader.cancel();throw Error('Amazon response was too large.');}chunks.push(value);}const all=new Uint8Array(size);let p=0;for(const c of chunks){all.set(c,p);p+=c.length;}return parseAmazon(new TextDecoder().decode(all),source);}
