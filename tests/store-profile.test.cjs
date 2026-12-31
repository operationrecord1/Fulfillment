const {test}=require('node:test');
const assert=require('node:assert/strict');
const {storeCard,storefront,createSource}=require('../seller-hub.js');
const shop={name:'Ink & Paper',url:'https://www.ebay.com/str/papershop',description:'hidden',opened:'2026-05-01',logo:'https://i.ebayimg.com/icon.jpg'};
const account={seller:'different_username',store:'Workspace'};

test('the live profile has three visible edit controls and directs each view to its actual destination',()=>{
  const html=storeCard(shop,account);
  assert.deepEqual([...html.matchAll(/data-brand="(\w+)"/g)].map(m=>m[1]),['banner','logo','name']);
  assert.match(html,/Ink &amp; Paper/);
  assert.match(html,/src="https:\/\/i\.ebayimg\.com\/icon.jpg"/);
  assert.match(html,/href="#workspace\/listings"/);
  assert.match(html,/href="https:\/\/www.ebay.com\/str\/papershop" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html,/About|Last opened|different_username|2026-05-01|#buyer|Featured listings|data-tab/);
  const override=storeCard(shop,account,{name:'<img src=bad>',banner:'data:image/webp;base64,dGVzdA==',logo:'data:image/svg+xml,<svg>'});
  assert.match(override,/&lt;img src=bad&gt;/);
  assert.match(override,/src="data:image\/webp;base64,dGVzdA=="/);
  assert.doesNotMatch(override,/src=bad>|image\/svg/);
  assert.ok(override.includes(shop.url));
});
test('only marketplace storefront links are allowed, never guess the public URL from the seller name',()=>{
  for(const url of ['https://www.ebay.com/','http://www.ebay.com/str/hello','https://www.ebay.com.evil.test/str/foo','https://www.ebay.com/sh/str/edit','javascript:void(0)',null]){
    assert.equal(storefront(url),'');
  }
  assert.equal(storefront('https://stores.ebay.com/Ink-and-paper'),'https://stores.ebay.com/Ink-and-paper');
  const fallback=storeCard(null,account);
  assert.doesNotMatch(fallback,/href="https:/);
  assert.match(fallback,/href="#workspace\/listings"/);
});
test('profile requests are seller and revision specific, and made on demand',async()=>{
  const calls=[];
  const source=createSource({rpc:async (method,args)=>{
    calls.push({method,args});
    return args.expected_revision==='stale'?{error:{code:'40001'}}:{data:{revision:args.field_name?'r2':'r1'}};
  }},'shop');
  await source.branding('seller',null);
  assert.equal(calls.length,0);
  await Promise.all([source.branding('seller','r1'),source.branding('seller','r1')]);
  assert.equal(calls.length,1);
  assert.equal(await source.saveBranding('seller','name','Shop','r1'),'r2');
  assert.deepEqual(calls[1],{method:'seller_hub_branding',args:{target:'shop',seller:'seller',field_name:'name',field_value:'Shop',expected_revision:'r1'}});
  await source.branding('seller','r2');
  await source.branding('other','r2');
  assert.equal(calls.length,4);
  await assert.rejects(source.saveBranding('seller','logo',null,'stale'),/stale_profile/);
});
test('a crop covers the output without stretching, stays in the source rectangle and supports either orientation',async()=>{
  const {cropRect}=await import('../seller-store-editor.mjs');
  for(const [tw,th] of [[1280,290],[300,300]])for(const [w,h] of [[4032,3024],[300,300],[390,840],[2200,300]])for(const x of [-1,.5,1.1])for(const y of [-1,.5,1.1])for(const z of [.7,1,1.8,3,5]){
    const r=cropRect(w,h,tw,th,x,y,z);
    assert.ok(r.left>=0&&r.top>=0&&r.left+r.width<=w+1e-8&&r.top+r.height<=h+1e-8);
    assert.ok(Math.abs(r.width/r.height-tw/th)<1e-7);
  }
});
