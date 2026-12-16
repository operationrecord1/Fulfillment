import {withSiteCors} from '../listing-builder/site-origin.mjs';
import {collectResearch,researchProduct,sourceInput} from './product.mjs';
const base=Deno.env.get('SUPABASE_URL')!;
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const headers={'Access-Control-Allow-Origin':'https://sourcefy.site','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
Deno.serve(withSiteCors(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return new Response('Method not allowed',{status:405,headers});
 try {
  const auth=req.headers.get('Authorization')||'';
  const userResponse=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(12000)});
  if(!userResponse.ok)return Response.json({error:'Sign in to your workspace first.'},{status:401,headers});
  const user=await userResponse.json();
  const raw=await req.text();if(raw.length>6500000)throw Error('Request is too large.');
  const body=JSON.parse(raw);
  async function worker(action:string,extra:Record<string,unknown>={}){
   const r=await fetch(base+'/rest/v1/rpc/research_products_worker',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({action,payload:{...extra,actor:user.id,store_id:body.store_id}}),signal:AbortSignal.timeout(15000)});
   const d=await r.json();if(!r.ok)throw Error(d.message||'Research storage unavailable');return d;
  }
  if(body.action==='list')return Response.json(await worker('list',{offset:body.offset,query:body.query}),{headers});
  if(body.action==='get')return Response.json(await worker('get',{id:body.id}),{headers});
  if(!['import','import_html'].includes(body.action))throw Error('Unsupported research action');
  await worker('context');
  let data;
  if(body.action==='import_html'){
   if(typeof body.html!=='string'||body.html.length>6000000)throw Error('Choose an Amazon HTML page smaller than 6 MB.');
   data={...researchProduct(body.html,sourceInput(body.url)),sourceMethod:'saved-amazon-page'};
  }else data=await collectResearch(body.url);
  return Response.json(await worker('save',{data}),{headers});
 }catch(error){return Response.json({error:error.message||'Research request failed.'},{status:400,headers});}
}));
