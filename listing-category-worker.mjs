import {pipeline,env} from './assets/category-model/runtime/transformers.min.js';
env.allowRemoteModels=false;
env.allowLocalModels=true;
env.localModelPath=new URL('./assets/category-model/',import.meta.url).href;
env.backends.onnx.wasm.wasmPaths=new URL('./assets/category-model/runtime/',import.meta.url).href;
env.backends.onnx.wasm.numThreads=1;
env.backends.onnx.wasm.proxy=false;
let extractor;
const vectors=new Map();
const modelText=text=>text.replace(/\bVR\b/gi,'virtual reality').replace(/\bAccs\b/gi,'accessories').replace(/\bignitor(s)?\b/gi,'igniter$1');
let queue=Promise.resolve();
self.onmessage=({data})=>{queue=queue.then(async()=>{
 const {id,query,choices}=data;
 try{
  if(!extractor){self.postMessage({id,progress:'Preparing category matching… First use downloads the model; later uses reuse the browser cache.'});extractor=pipeline('feature-extraction','minilm',{quantized:true}).catch(e=>{extractor=null;throw e;});}
  const model=await extractor;
  self.postMessage({id,progress:'Comparing the title with eBay categories…'});
  const texts=choices.map(c=>modelText(c.name+'. '+c.path.split(' / ').slice(-3).join(' / ')));
  const missing=[...new Set(texts.filter(t=>!vectors.has(t)))];
  for(let i=0;i<missing.length;i+=8){const batch=missing.slice(i,i+8);const output=await model(batch,{pooling:'mean',normalize:true});const rows=output.tolist();batch.forEach((t,j)=>vectors.set(t,rows[j]));}
  const product=query.split(',')[0].split(/\s+for\s+/i)[0].trim();
  const queryVectors=(await model([modelText(query),modelText(product||query)],{pooling:'mean',normalize:true})).tolist();
  const scores=texts.map(t=>{const v=vectors.get(t);return queryVectors.reduce((score,q,j)=>score+(j?0.7:0.3)*v.reduce((sum,value,i)=>sum+value*q[i],0),0);});
  if(vectors.size>1024)vectors.clear();
  self.postMessage({id,scores});
 }catch(error){self.postMessage({id,error:error.message||'Category model unavailable'});}
 });};
