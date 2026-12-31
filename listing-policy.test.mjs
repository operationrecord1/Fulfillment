import {test} from 'node:test';
import assert from 'node:assert/strict';
import {itemPolicy,sellingHold,checkPolicy} from './supabase/functions/ebay-sync/policy.mjs';
import {readCatalog} from './supabase/functions/ebay-sync/catalog.mjs';

const held={ItemID:'200',Title:'Product',SellingStatus:{ListingStatus:'Active',ListingOnHold:'true'}};
const active={...held,SellingStatus:{ListingStatus:'Active'}};
const response=(item=active,Ack='Success')=>({Ack,Item:item});
test('only explicit policy signals qualify, never low stock or generic eBay errors',()=>{
 assert.equal(sellingHold({...active,QuantityAvailable:0,HideFromSearch:'true',ReasonHideFromSearch:'OutOfStock'}),false);
 assert.equal(sellingHold({...active,Title:'200'}),true);
 assert.equal(sellingHold(held),true);
 assert.equal(itemPolicy('200',response(held)),'get_item');
 assert.equal(itemPolicy('200',{Ack:'Failure',Errors:{ErrorCode:'21920397'}}),'get_item');
 assert.equal(itemPolicy('200',{Ack:'Failure',Errors:{ErrorCode:'17'}}),'unknown');
 assert.equal(itemPolicy('200',response({...held,ItemID:'201'})),'unknown');
 assert.equal(itemPolicy('200',response({...active,Title:''})),'unknown');
 assert.equal(itemPolicy('200',response({...active,HideFromSearch:'true'})),'unknown');
 assert.equal(itemPolicy('200',response(active,'Warning')),'unknown');
 assert.equal(itemPolicy('200',response({...active,SellingStatus:{ListingStatus:'Ended'}})),'unknown');
 assert.equal(itemPolicy('200',response(active)),'active');
 assert.equal(itemPolicy('200',response({...active,SellingStatus:{ListingStatus:'Active',ListingOnHold:false}})),'explicit_clear');
});
test('three checks per page, no more than twelve per scan, cursor keeps evidence until final page', async()=>{
 const calls=[];
 const fetcher=async(url,{headers,body})=>{
   assert.equal(url,'https://api.ebay.com/ws/api.dll');
   const name=headers['X-EBAY-API-CALL-NAME'];
   calls.push(name);
   let data;
   if(name==='GetMyeBaySelling'){
    const p=body.match(/<PageNumber>(\d+)</)[1];
    data={ActiveList:{PaginationResult:{TotalNumberOfEntries:5,TotalNumberOfPages:5},ItemArray:{Item:{ItemID:p,Title:p==='5'?'5':'Product '+p}}}};
   }else if(name==='GetSellerEvents'){
    data={ItemArray:{Item:[{ItemID:'4',Title:'*****************'},{ItemID:'42',Title:'A title'}]}};
   }else{
    assert.equal(name,'GetItem');
    const id=body.match(/<ItemID>(\d+)</)[1];
    if(id==='3')throw Error('Timeout');
    data={Item:{...id==='1'?held:active,ItemID:id}};
   }
   return new Response(JSON.stringify({[name+'Response']:{Ack:'Success',...data}}));
 };
 let job={policy_checks:['invalid',...Array.from({length:15},(_,i)=>String(i+1))]};
 for(let p=1;p<=5;p++){
   const result=await readCatalog(job,'test',fetcher,JSON.parse);
   if(p<5){
     assert.equal(result.policy_probes,undefined);
     assert.equal(result.cursor.policy.remaining,12-3*p);
     job={cursor:result.cursor};
   }else{
     assert.deepEqual(result.cursor,{});
     assert.equal(result.records[0].data.policySignal,'selling_feed');
     assert.equal(result.policy_probes['1'],'get_item');
     assert.equal(result.policy_probes['2'],'active');
     assert.equal(result.policy_probes['3'],'unknown');
     assert.equal(result.policy_probes['4'],'seller_events');
     assert.equal(result.policy_probes['42'],undefined);
   }
 }
 assert.equal(calls.filter(x=>x==='GetItem').length,12);
 assert.equal(calls.filter(x=>x==='GetSellerEvents').length,1);
});
test('provider interruption cannot turn a saved violation into clear evidence',async()=>{
 const r=await checkPolicy({policy_checks:['100']},[active],new Date().toISOString(),'test',async()=>{throw Error('Offline')},JSON.parse);
 assert.deepEqual(r.probes,{'100':'unknown'});
});
