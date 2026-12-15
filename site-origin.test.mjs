import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withSiteCors, isSiteOrigin} from './supabase/functions/ebay-connect/site-origin.mjs';
test('migration permits only exact owned origins', async () => {
  const wrapped=withSiteCors(async()=>new Response('unchanged',{status:401,headers:{'Access-Control-Allow-Origin':'https://sourcefy.site','Cache-Control':'no-store'}}));
  for(const origin of ['https://sourcefy.site','https://www.sourcefy.site','https://fulfilment.site','https://www.fulfilment.site']){
    const response=await wrapped(new Request('https://backend.example/',{headers:{Origin:origin}}));
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
    assert.equal(response.headers.get('Vary'),'Origin');
    assert.equal(response.status,401);assert.equal(await response.text(),'unchanged');
  }
  for(const origin of ['https://sourcefy.site.attacker.example','null','http://sourcefy.site']){
    assert.equal(isSiteOrigin(origin),false);
    const response=await wrapped(new Request('https://backend.example/',{headers:{Origin:origin}}));
    assert.notEqual(response.headers.get('Access-Control-Allow-Origin'),origin);
  }
});
test('migration preserves redirects and concurrent request isolation',async()=>{
  const wrapped=withSiteCors(async()=>new Response(null,{status:303,headers:{Location:'https://sourcefy.site/#connect-ebay','Access-Control-Allow-Origin':'https://sourcefy.site',Vary:'Accept-Encoding'}}));
  const origins=['https://sourcefy.site','https://fulfilment.site'];
  const responses=await Promise.all(origins.map(origin=>wrapped(new Request('https://backend.example/',{headers:{Origin:origin}}))));
  responses.forEach((response,i)=>{assert.equal(response.headers.get('Access-Control-Allow-Origin'),origins[i]);assert.equal(response.status,303);assert.equal(response.headers.get('Location'),'https://sourcefy.site/#connect-ebay');assert.equal(response.headers.get('Vary'),'Accept-Encoding, Origin');});
});
test('every migrated function uses the identical origin policy',async()=>{
  const expected=await readFile(new URL('./supabase/functions/ebay-connect/site-origin.mjs',import.meta.url),'utf8');
  for(const name of ['ebay-messages','ebay-product','ebay-tracking','ebay-sandbox','listing-builder','sheets-oauth','fulfillment-access'])assert.equal(await readFile(new URL('./supabase/functions/'+name+'/site-origin.mjs',import.meta.url),'utf8'),expected);
});
