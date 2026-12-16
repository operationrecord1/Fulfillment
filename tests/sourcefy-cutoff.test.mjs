import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const slugs=['ebay-connect','ebay-messages','ebay-product','ebay-tracking','listing-builder','sheets-oauth','ebay-sandbox','fulfillment-access'];
for(const slug of slugs) test(slug+' only accepts current browser origins',async()=>{
 const {isSiteOrigin,withSiteCors}=await import('../supabase/functions/'+slug+'/site-origin.mjs');
 let calls=0;
 const handler=withSiteCors(async()=>{calls++;return new Response('ok',{headers:{'Access-Control-Allow-Origin':'https://sourcefy.site'}})});
 for(const origin of ['https://fulfilment.site','https://www.fulfilment.site','https://sourcefy.site.evil.example','null']){
  assert.equal(isSiteOrigin(origin),false);
  const r=await handler(new Request('https://example.test',{headers:{Origin:origin}}));
  assert.equal(r.status,403);assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
 }
 assert.equal(calls,0);
 for(const origin of ['https://sourcefy.site','https://www.sourcefy.site']){
  const r=await handler(new Request('https://example.test',{headers:{Origin:origin}}));
  assert.equal(r.status,200);assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);
 }
 assert.equal((await handler(new Request('https://example.test'))).status,200);
 assert.equal(calls,3);
});
test('public contacts and email fallbacks have no legacy domain',()=>{
 for(const file of ['index.html','supabase/functions/fulfillment-access/index.ts','supabase/functions/due-refund-mail/index.ts']) assert.doesNotMatch(readFileSync(new URL('../'+file,import.meta.url),'utf8'),/fulfilment\.site/i);
});
