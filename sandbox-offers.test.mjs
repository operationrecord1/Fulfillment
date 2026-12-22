import test from 'node:test';
import assert from 'node:assert/strict';
import {mapOffer,sellerOffers,getOffers} from './supabase/functions/ebay-sandbox/offers.mjs';
const item={ItemID:'123',Title:'Test notebook',BuyItNowPrice:{'#text':'10.00','@_currencyID':'USD'}};
const offer={BestOfferID:'456',Status:'Pending',Price:{'#text':'8.00','@_currencyID':'USD'},Quantity:'1',ExpirationTime:'2026-12-25T00:00:00Z',Buyer:{UserID:'TESTUSER_buyer',ShippingAddress:{CityName:'Austin',StateOrProvince:'TX',PostalCode:'78701-1234'}}};
test('offers preserve identifiers, price currency and only five ZIP digits',()=>{const r=mapOffer(offer,item);assert.equal(r.price,'8.00');assert.equal(r.currency,'USD');assert.equal(r.destination,'Austin, TX, 78701');assert.equal(r.qty,1);assert.equal(r.ad,null);});
test('seller queue excludes buyer-role, declined and seller counteroffers',()=>{
 const groups=['Seller','Buyer'].map(Role=>({Role,Item:item,BestOfferArray:{BestOffer:[offer,{...offer,BestOfferID:'457',Status:'Declined'},{...offer,BestOfferID:'458',BestOfferCodeType:'SellerCounterOffer'}]}}));
 assert.deepEqual(sellerOffers({ItemBestOffersArray:{ItemBestOffers:groups}}).map(x=>x.id),['456']);
});
test('masked address components remain missing',()=>{assert.equal(mapOffer({...offer,Buyer:{ShippingAddress:{CityName:'A***',PostalCode:'787**',StateOrProvince:'TX'}}},item).destination,'TX');});
test('actual API read paginates and is restricted to sandbox endpoint',async()=>{
 let calls=0;const fetcher=async(url,options)=>{assert.equal(new URL(url).hostname,'api.sandbox.ebay.com');assert.match(options.body,new RegExp('<PageNumber>'+ ++calls +'</PageNumber>'));return new Response(JSON.stringify({GetBestOffersResponse:{Ack:'Success',PaginationResult:{TotalNumberOfPages:'2'},ItemBestOffersArray:{ItemBestOffers:{Role:'Seller',Item:item,BestOfferArray:{BestOffer:{...offer,BestOfferID:String(calls)}}}}}}));};
 const d=await getOffers('test-token','TESTUSER_seller',JSON.parse,undefined,fetcher);assert.equal(calls,2);assert.equal(d.rows.length,2);assert.equal(d.partial,false);
});
test('failed upstream response is not interpreted as no offers',async()=>{await assert.rejects(getOffers('test-token','TESTUSER_seller',JSON.parse,undefined,async()=>new Response(JSON.stringify({GetBestOffersResponse:{Ack:'Failure',Errors:{SeverityCode:'Error',ErrorCode:'518',LongMessage:'Usage limit'}}}))),/518/);});
test('detail read rejects a listing owned by another seller',async()=>{
 const fetcher=async(url,o)=>new Response(JSON.stringify(o.headers['X-EBAY-API-CALL-NAME']==='GetItem'?{GetItemResponse:{Ack:'Success',Item:{...item,Seller:{UserID:'TESTUSER_other'}}}}:{GetBestOffersResponse:{Ack:'Success',ItemBestOffersArray:{ItemBestOffers:{Role:'Seller',Item:item,BestOfferArray:{BestOffer:offer}}}}}));
 await assert.rejects(getOffers('test-token','TESTUSER_seller',JSON.parse,'123',fetcher),/seller does not match/);
});
