// Per-editor, bounded read cache. Errors are never retained; force bypasses cached reads.
export function createReadCache({ttl=600000,limit=100,now=Date.now}={}){
 const entries=new Map();
 return {clear(){entries.clear();},async read(key,load,{force=false}={}){
  const old=entries.get(key);if(!force&&old&&old.expires>now())return old.promise;
  const entry={expires:now()+ttl,promise:null};
  entry.promise=Promise.resolve().then(load).catch(error=>{if(entries.get(key)===entry)entries.delete(key);throw error;});
  entries.delete(key);entries.set(key,entry);while(entries.size>limit)entries.delete(entries.keys().next().value);
  return entry.promise;
 }};
}
