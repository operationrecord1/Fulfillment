const {test}=require('node:test');
const assert=require('node:assert/strict');
const {storeCard,storefront,createSource}=require('../seller-hub.js');
const shop={name:'Ink & Paper',url:'https://www.ebay.com/str/papershop',description:'hidden',opened:'2026-05-01',logo:'https://i.ebayimg.com/icon.jpg'};
const account={seller:'different_username',store:'Workspace'};

test('the live profile has three visible edit controls and directs each view to its actual destination',()=>{
  const html=storeCard(shop,account);
  assert.deepEqual([...html.matchAll(/data-brand="(\w+)"/g)].map(m=>m[1]).sort(),['banner','logo','name']);
  assert.match(html,/Ink &amp; Paper/);
  assert.match(html,/src="https:\/\/i\.ebayimg\.com\/icon.jpg"/);
  assert.match(html,/href="#workspace\/listings"/);
  assert.match(html,/href="https:\/\/www.ebay.com\/str\/papershop" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html,/About|Last opened|different_username|2026-05-01|#buyer|Featured listings|data-tab/);
  const custom={name:'<img src=bad>',banner:'data:image/webp;base64,dGVzdA==',logo:'data:image/svg+xml,<svg>'};
  const real=storeCard(shop,account,custom);
  assert.match(real,/Ink &amp; Paper/);
  assert.match(real,/Show saved/);
  assert.doesNotMatch(real,/src=bad|data:image|store-cover\.webp/);
  const override=storeCard(shop,account,custom,true,true);
  assert.match(override,/&lt;img src=bad&gt;/);
  assert.match(override,/src="data:image\/webp;base64,dGVzdA=="/);
  assert.doesNotMatch(override,/src=bad>|image\/svg/);
  assert.ok(override.includes(shop.url));
  assert.match(override,/Show eBay/);
});
test('the real card uses the connected eBay banner, never a draft, workspace alias or stock picture',()=>{
  const image='https://i.ebayimg.com/images/g/example/s-l1600.webp';
  const brand={ebay_banner:image,revision:'r1'};
  const html=storeCard(shop,account,brand);
  assert.ok(html.includes(image)&&html.includes(shop.logo));
  assert.doesNotMatch(html,/Show saved|Show eBay|store-cover|Workspace/);
  const next=storeCard({...shop,name:'Renamed',banner:'https://i.ebayimg.com/new.jpg'},account,brand);
  assert.ok(next.includes('Renamed')&&next.includes('https://i.ebayimg.com/new.jpg')&&!next.includes(image));
  const noImage=storeCard(null,account,{ebay_banner:'https://i.ebayimg.com.evil.test/external.jpg'});
  assert.doesNotMatch(noImage,/Workspace|different_username|sh-cover|store-cover|<img/);
  assert.match(noImage,/Change banner/);
});
test('a committed Sourcefy edit survives rerender and the connected eBay image remains available',()=>{
  const logo='data:image/webp;base64,dGVzdA==';
  const synced={logo,revision:'saved'};
  assert.ok(storeCard(shop,account,synced).includes(logo));
  assert.ok(storeCard(shop,account,synced,true,false).includes(shop.logo));
  assert.doesNotMatch(storeCard(shop,account,synced),/draft/i);
});
test('the banner editor accepts only direct eBay image URLs, without tracking, scripts, credentials or redirects',async()=>{
  const {ebayBannerLink}=await import('../seller-store-editor.mjs');
  const url='https://i.ebayimg.com/images/g/a8-_Yt~v/s-l1600.webp';
  assert.equal(ebayBannerLink(' '+url+' '),url);
  for(const bad of [url.replace('https:','http:'),url.replace('i.','user@i.'),url.replace('.com/','.com.evil.test/'),
    url.replace('.webp','.svg'),url+'?redirect',url+'#token','javascript:alert(1)',null])
    assert.equal(ebayBannerLink(bad),'');
});
test('only marketplace storefront links are allowed, never guess the public URL from the seller name',()=>{
  for(const url of ['https://www.ebay.com/','http://www.ebay.com/str/hello','https://www.ebay.com.evil.test/str/foo','https://www.ebay.com/sh/str/edit','javascript:void(0)',null]){
    assert.equal(storefront(url),'');
  }
  assert.equal(storefront('https://stores.ebay.com/Ink-and-paper'),'https://stores.ebay.com/Ink-and-paper');
  assert.equal(storefront('https://www.ebay.com/str/papershop?tracking=123#home'),shop.url);
  assert.equal(storefront('https://links.ebay.com/str/shop'),'');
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
