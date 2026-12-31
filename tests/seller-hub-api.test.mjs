import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler } from '../supabase/functions/ebay-seller-hub/handler.mjs';
import { readHub, readInput } from '../supabase/functions/ebay-seller-hub/provider.mjs';

const store_id = '00000000-0000-4000-8000-000000000001';
const today = new Date().toISOString().slice(0, 10);
const input = action => ({ action, store_id, from: today, to: today });
const dollars = value => ({ value, currency: 'USD' });
const auth = { Authorization: 'Bearer test-session', Origin: 'https://sourcefy.site' };
const request = (body, headers = auth, method = 'POST') => new Request('https://example.org', {
  method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined
});

test('requests validate action, store and report window before doing work', () => {
  const now = Date.parse('2026-04-15');
  const base = { action: 'traffic', store_id, from: '2026-01-01', to: '2026-03-31' };
  assert.equal(readInput(base,now).offset,0);
  for (const invalid of [{action:'transfer'}, {store_id:1}, {to:'2026-04-01'}, {from:'2026-02-30'},
    {offset:-1}, {offset:1}, {offset:1000000}, {to:'2099-01-01'}, {from:'2026-03-31',to:'2026-03-30'}]) {
    assert.throws(() => readInput({ ...base, ...invalid }, now), /invalid/);
  }
  assert.deepEqual(readInput({...input('funds'),actor:'untrusted',url:'https://example.com'}),{action:'funds',store_id});
});

test('only owned origins, authenticated active store membership, and read actions pass', async () => {
  let calls = 0;
  const endpoint = makeHandler('https://db.test','key', async (url, options) => {
    calls++;
    if (url.endsWith('/user')) return Response.json({id:'signed-in-user'});
    const args = JSON.parse(options.body);
    assert.equal(args.action, 'context');
    assert.deepEqual(args.payload,{actor:'signed-in-user',store_id});
    return Response.json({message:'internal details'}, { status: 400 });
  });
  const r = await endpoint(request(null,auth,'OPTIONS'));
  assert.equal(r.headers.get('Access-Control-Allow-Origin'),auth.Origin);
  assert.equal((await endpoint(request(input('store'),{...auth,Origin:'https://unrelated.invalid'}))).status,403);
  assert.equal((await endpoint(request(input('store'),{}))).status,401);
  assert.equal((await endpoint(request(input('store'),auth,'GET'))).status,405);
  assert.equal((await endpoint(request(input('publish')))).status,400);
  assert.equal(calls,0);
  const denied = await endpoint(request({...input('store'),actor:'somebody-else'}));
  assert.equal(denied.status,403);
  assert.deepEqual(await denied.json(),{error:'store_unavailable'});
  assert.equal(calls,2);
});

test('a billing check is a single bounded eBay read with only explicit Store charges and credits returned',async()=>{
  const date=new Date(Date.now()-86400000).toISOString().slice(0,10);
  for(const bad of ['1900-01-01','2099-01-01','not a date',null])assert.throws(()=>readInput({...input('billing'),date:bad}),/invalid_range/);
  const query=readInput({...input('billing'),date,offset:1000,link:'https://other.invalid/'});
  assert.deepEqual(query,{action:'billing',store_id,date});
  let calls=0;
  const line={amount:dollars('59.95'),bookingEntry:'DEBIT',billingTransactionDate:date+'T11:20:00.000Z',
    billingTransactionId:'private',feeType:'StoreSubscriptionFee',listingId:'private',promotionalOffers:['private']};
  const result=await readHub(query,'token',async(url,init)=>{
    calls++;
    assert.equal(init.method,'GET');
    const u=new URL(url);
    assert.equal(u.origin+u.pathname,'https://api.ebay.com/sell/finances/v1/billing_activity');
    assert.equal(u.searchParams.get('limit'),'200');
    assert.equal(u.searchParams.get('filter'),'transactionDate:['+date+'T00:00:00.000Z..'+date+'T23:59:59.999Z]');
    return Response.json({billingActivities:[line,{...line,bookingEntry:'CREDIT',feeType:'STORE_SUBSCRIPTION_EARLY_TERMINATION_FEE'},
      {...line,feeType:'OTHER_FEES'},{...line,feeType:'AdFee'},{...line,amount:{}},{...line,bookingEntry:'OTHER'}],next:'private'});
  });
  assert.equal(calls,1);
  assert.equal(result.partial,true);
  assert.deepEqual(result.rows.map(x=>x.kind),['EBAY_STORE_SUBSCRIPTION_FEE','STORE_SUBSCRIPTION_EARLY_TERMINATION_FEE']);
  assert.equal(result.rows[1].entry,'CREDIT');
  assert.doesNotMatch(JSON.stringify(result),/private|listingId|token/);
  await assert.rejects(readHub(query,'token',async()=>Response.json({})),/invalid_response/);
});

test('billing uses eBay Store wording in both directions and rejects unrelated fees and incomplete lines', async () => {
  const date=new Date(Date.now()-86400000).toISOString().slice(0,10);
  const query=readInput({...input('billing'),date});
  const check=payload=>readHub(query,'token',async()=>Response.json(payload));
  const line={amount:dollars('59.95'),bookingEntry:'DEBIT',billingTransactionDate:date+'T11:20:00.000Z'};
  const lines=[
    {feeType:'SubscriptionStore'},
    {feeTypeDescription:'Subscription fee for Premium Store'},
    {feeTypeDescription:'eBay Stores - Premium Subscription'},
    {feeTypeDescription:'Premium Store - Billed at yearly rate'},
    {feeTypeDescription:'Ad for Premium Store'},
    {feeTypeDescription:'Subscription fee'},
    {feeType:'SubscriptionStore',billingTransactionDate:'invalid'}
  ].map(data=>({...line,...data}));
  const result=await check({billingActivities:lines});
  assert.equal(result.rows.length,4);
  assert.ok(result.rows.every(row=>row.kind==='EBAY_STORE_SUBSCRIPTION_FEE'));
  assert.deepEqual(await check({count:0}),{rows:[],partial:false});
});

test('provider only sees eBay token and returned data excludes bank, buyer and token details', async () => {
  const endpoint = makeHandler('https://db.test','key',async(url,options) => {
    if (url.endsWith('/user')) {
      assert.equal(options.headers.Authorization,auth.Authorization);
      return Response.json({id:'user'});
    }
    if (url.endsWith('listing_builder_worker')) return Response.json({
      store_id, tokens:{access_token:'secret-token'},access_expires_at:new Date(Date.now()+900000).toISOString()
    });
    assert.equal(options.method,'GET');
    assert.equal(options.headers.Authorization,'Bearer secret-token');
    assert.equal(options.headers['X-EBAY-C-MARKETPLACE-ID'],'EBAY_US');
    assert.match(url,/^https:\/\/apiz\.ebay\.com\/sell\/finances\/v1\/transaction\?/);
    return Response.json({total:1,transactions:[{transactionId:'tx-2',buyer:{username:'buyer'},
      bankReference:'private',amount:dollars('12.99'),bookingEntry:'DEBIT',transactionType:'REFUND'}]});
  });
  const r = await endpoint(request(input('transactions')));
  assert.equal(r.status,200);
  assert.match(r.headers.get('cache-control'),/no-store/);
  const data = await r.json();
  assert.doesNotMatch(JSON.stringify(data),/private|buyer|secret-token/);
  assert.equal(data.rows[0].amount.value,'12.99');
  assert.equal(data.rows[0].entry,'DEBIT');
  assert.equal(data.next,null);
});

test('store handles nested categories and filters logo and storefront hosts', async () => {
  const data = await readHub(input('store'),'t', async url => Response.json(url.endsWith('/categories') ?
    {storeCategories:[{categoryId:3,categoryName:'Home',childrenCategories:[{categoryName:'Tools'}]}]} :
    {name:'Test shop',url:'http://www.ebay.com/str/test?x=1',logo:{url:'https://ebayimg.com.example.org/1'}}));
  assert.equal(data.store.url,'https://www.ebay.com/str/test');
  assert.equal(data.store.logo,'');
  assert.equal(data.categories[0].children[0].name,'Tools');
  const missing = await readHub(input('store'),'t',async () => Response.json({errors:[{errorId:225002}]},{status:400}));
  assert.equal(missing.subscribed,false);
  const partial = await readHub(input('store'),'t',async url => url.endsWith('categories') ?
    new Response('',{status:502}) : Response.json({name:'shop'}));
  assert.equal(partial.categories,null);
  assert.equal(partial.store.name,'shop');
});

test('US Store subscription reads only level and term and cannot modify billing',async()=>{
  const fromEbay=async(url,init)=>{
    assert.equal(init.method,'GET');
    if(url.endsWith('/store/categories'))return Response.json({storeCategories:[]});
    if(url.endsWith('/store'))return Response.json({name:'Test shop'});
    assert.equal(url,'https://api.ebay.com/sell/account/v1/subscription');
    return Response.json({subscriptions:[
      {subscriptionType:'STORE_PLAN',marketplaceId:'EBAY_GB',subscriptionLevel:'Basic'},
      {subscriptionType:'STORE_PLAN',marketplaceId:'EBAY_US',subscriptionLevel:'PREMIUM',subscriptionId:'private',term:{unit:'MONTH',value:12}}
    ]});
  };
  const data=await readHub(input('store'),'token',fromEbay);
  assert.deepEqual(data.plan,{level:'PREMIUM',unit:'MONTH',duration:12});
  assert.doesNotMatch(JSON.stringify(data),/private/);
  assert.throws(()=>readInput(input('changeSubscription')),/invalid_request/);
});

test('a plan check only reads the US subscription and never treats missing data as a confirmed level',async()=>{
  const calls=[];
  const subscription=readInput({action:'subscription',store_id});
  const result=await readHub(subscription,'token',async(url,init)=>{
    calls.push([url,init.method]);
    return Response.json({subscriptions:[{subscriptionType:'STORE_PLAN',marketplaceId:'EBAY_US',subscriptionLevel:'BASIC',term:{unit:'MONTH',value:1},subscriptionId:'secret'}]});
  });
  assert.deepEqual(calls,[['https://api.ebay.com/sell/account/v1/subscription','GET']]);
  assert.deepEqual(result,{subscribed:true,plan:{level:'BASIC',unit:'MONTH',duration:1}});
  assert.equal((await readHub(subscription,'token',async()=>Response.json({subscriptions:[]}))).subscribed,false);
  await assert.rejects(readHub(subscription,'token',async()=>Response.json({})),/invalid_response/);
  await assert.rejects(readHub(subscription,'token',async()=>new Response('{}',{status:403})),/ebay_access/);
  const profile=readInput({action:'profile',store_id});
  const urls=[];
  await readHub(profile,'token',async url=>{urls.push(url);return Response.json({name:'Demo',storeCategories:[]});});
  assert.equal(urls.length,2);assert.ok(urls.every(url=>url.includes('/stores/')));
  for(const action of ['cancel','subscribe','switch','payment'])assert.throws(()=>readInput(input(action)),/invalid_request/);
});

test('held funds are queried independently of payout dates and never include other statuses',async()=>{
  const parsed=readInput({...input('holds'),offset:100,filter:'ignored'});
  const data=await readHub(parsed,'token',async url=>{
    const u=new URL(url);
    assert.equal(u.pathname,'/sell/finances/v1/transaction');
    assert.equal(u.searchParams.get('filter'),'transactionStatus:{FUNDS_ON_HOLD}');
    assert.equal(u.searchParams.get('offset'),'100');
    return Response.json({total:101,transactions:[{transactionStatus:'FUNDS_ON_HOLD',orderId:'test',transactionId:'held',transactionMemo:'Waiting for delivery'}]});
  });
  assert.equal(data.rows[0].order,'test');
  assert.equal(data.rows[0].payout,'');
  assert.equal(data.rows[0].note,'Waiting for delivery');
  await assert.rejects(readHub(parsed,'token',async()=>Response.json({transactions:[{transactionStatus:'PAYOUT'}]})),/invalid_response/);
  assert.throws(()=>readInput({...input('holds'),offset:1}),/invalid_range/);
});

test('traffic maps eBay metric keys and keeps zero distinct from unavailable', async () => {
  const data=await readHub(input('traffic'),'t',async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('dimension'),'DAY');
    assert.match(params.get('filter'),/marketplace_ids:\{EBAY_US\},date_range:\[\d{8}\.\.\d{8}\]/);
    return Response.json({header:{metrics:[{key:'TRANSACTION'},{key:'TOTAL_IMPRESSION_TOTAL'},{key:'LISTING_VIEWS_TOTAL'}]},
      records:[{dimensionValues:[{value:'20260312'}],metricValues:[{value:0},{value:81},{value:6,applicable:false}]}]});
  });
  assert.deepEqual(data.rows,[{date:'2026-03-12',impressions:81,views:null,transactions:0}]);
});

test('funds, payout privacy, multi-page results and no activity responses', async () => {
  const sums = await readHub(input('funds'),'t',async () => Response.json({availableFunds:dollars('0'),totalFunds:dollars('10.25')}));
  assert.deepEqual(sums,{available:dollars('0'),total:dollars('10.25'),processing:null,held:null});
  const page = await readHub({...input('payouts'),offset:100},'t',async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('offset'),'100');
    assert.match(params.get('filter'),/^payoutDate:/);
    return Response.json({total:201,payouts:Array.from({length:100},(_,i) => ({
      payoutId:i,payoutStatusDescription:'Waiting to retry',bankReference:'bank',payoutInstrument:{account:'private'},transactionCount:3,amount:dollars('14.50')
    }))});
  });
  assert.equal(page.next,200);
  assert.equal(page.rows[0].note,'Waiting to retry');
  assert.doesNotMatch(JSON.stringify(page),/bank|private/);
  const empty = await readHub(input('transactions'),'t',async () => new Response(null,{status:204}));
  assert.deepEqual(empty,{rows:[],total:0,next:null});
  await assert.rejects(readHub(input('transactions'),'t',async () => Response.json({total:100,transactions:[]})),/incomplete_page/);
});

test('a refreshed token is stored under the verified identity and is never in the response',async()=>{
  const writes=[];
  const endpoint=makeHandler('https://db.test','key',async(url,options)=>{
    if (url.endsWith('/user')) return Response.json({id:'actor'});
    if (url.endsWith('ebay_connection_worker')) return Response.json({ebay_client_id:'id',ebay_client_secret:'secret'});
    if (url.endsWith('listing_builder_worker')) {
      const p=JSON.parse(options.body);
      if(p.action==='token'){writes.push(p.payload);return Response.json({})}
      return Response.json({store_id,tokens:{access_token:'old',refresh_token:'refresh'},access_expires_at:'2000-01-01'});
    }
    if(url.endsWith('/oauth2/token')) return Response.json({access_token:'renewed',expires_in:7200});
    assert.equal(options.headers.Authorization,'Bearer renewed');
    return Response.json({totalFunds:dollars('2.00')});
  });
  const result=await endpoint(request(input('funds')));
  assert.equal(result.status,200);
  assert.deepEqual(writes,[{actor:'actor',store_id,tokens:{access_token:'renewed',expires_in:7200}}]);
  assert.doesNotMatch(await result.text(),/renewed|secret|refresh/);
});
