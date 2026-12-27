import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listingRecord,readCatalog,readMissingImages} from './supabase/functions/ebay-sync/catalog.mjs';
const item={ItemID:'237192310679',Title:'Boat Seat Cover',Quantity:'5',SellingStatus:{QuantitySold:'2',CurrentPrice:'30.99'},PictureDetails:{PictureURL:'https://i.ebayimg.com/image.jpg'},ListingDetails:{StartTime:'2026-11-19T12:14:30Z'}};
test('Trading listings normalize supplier-independent prices, photos and stock',()=>{const r=listingRecord(item);assert.equal(r.id,item.ItemID);assert.equal(r.data.listing.items[0].itemTerms.pricingTerms.fixedPrice.original.value,30.99);assert.equal(r.data.listing.listingTerms.totalQuantityAvailable,3);assert.equal(r.data.listing.sellerProduct.images[0].ebayImageUrl,item.PictureDetails.PictureURL);});
const fetcher=async()=>new Response('<xml/>');
const parse=(entries,pages,items=[item])=>()=>({GetMyeBaySellingResponse:{Ack:'Success',ActiveList:{PaginationResult:{TotalNumberOfEntries:String(entries),TotalNumberOfPages:String(pages)},ItemArray:{Item:items}}}});
test('catalog pages stage until complete, then reconcile only validated total',async()=>{const a=await readCatalog({},'token',fetcher,parse(2,2),0);assert.equal(a.done,false);assert.equal(a.cursor.page,2);assert.equal(a.reconcile_active_before,undefined);const b=await readCatalog({cursor:a.cursor},'token',fetcher,parse(2,2),100);assert.equal(b.done,true);assert.equal(b.snapshot.totals.active,2);assert.equal(b.reconcile_active_before,a.cursor.end);});
test('provider failures, missing totals and changing catalog never publish removals',async()=>{await assert.rejects(readCatalog({},'t',fetcher,()=>({GetMyeBaySellingResponse:{Ack:'Failure'}})),/failed/);await assert.rejects(readCatalog({},'t',fetcher,parse(undefined,1)),/Incomplete/);await assert.rejects(readCatalog({cursor:{total:3}},'t',fetcher,parse(2,1)),/count changed/);});
test('image recovery verifies returned item matches requested ID',async()=>{const r=await readMissingImages({image_ids:[item.ItemID]},'t',fetcher,()=>({GetItemResponse:{Ack:'Success',Item:item}}));assert.equal(r[0].id,item.ItemID);assert.deepEqual(await readMissingImages({image_ids:['123']},'t',fetcher,()=>({GetItemResponse:{Ack:'Success',Item:item}})),[]);});

test('variation SKU, options and remaining stock',()=>{
 const v={SKU:'0012',Quantity:'4',SellingStatus:{QuantitySold:'1'},VariationSpecifics:{NameValueList:{Name:'Color',Value:'Blue'}}};
 const r=listingRecord({...item,Variations:{Variation:v}});
 assert.deepEqual(r.data.variants,[{sku:'0012',available:3,specifics:'Color: Blue',price:null}]);
});
test('listing rates distinguish zero from unavailable',async()=>{
 const {default:t}=await import('./ebay-traffic.js');
 const report={header:{metrics:['TRANSACTION','LISTING_VIEWS_TOTAL','LISTING_VIEWS_SOURCE_SEARCH_RESULTS_PAGE','LISTING_IMPRESSION_SEARCH_RESULTS_PAGE'].map(key=>({key}))},metricValues:[1,20,2,100].map(value=>({value}))};
 assert.equal(t.rate(report,true),'2.00%');
 assert.equal(t.rate(report,false),'5.00%');
 report.metricValues[0].value=0;
 assert.equal(t.rate(report,false),'0.00%');
 report.metricValues[1].value=0;
 assert.equal(t.rate(report,false),null);
 assert.equal(t.rate(null,true),null);
});
