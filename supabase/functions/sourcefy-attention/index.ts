import { XMLParser } from "npm:fast-xml-parser@5";
import {withSiteCors, isSiteOrigin} from './site-origin.mjs';
import {listingFacts} from './offer-listing.mjs';
const base = Deno.env.get("SUPABASE_URL")!;
const key =
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  "";
const headers = {
  "Access-Control-Allow-Origin": "https://sourcefy.site",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Cache-Control": "no-store",
};
async function rpc(name: string, body: unknown) {
  const r = await fetch(base + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.message || "Listing storage unavailable");
  return d;
}
Deno.serve(withSiteCors(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST")
    return new Response("Method not allowed", { status: 405, headers });

  try {
    const auth = req.headers.get("authorization") || "";
    const u = await fetch(base + "/auth/v1/user", {
      headers: { apikey: key, Authorization: auth },
      signal: AbortSignal.timeout(15000),
    });
    if (!u.ok)
      return Response.json(
        { error: "Sign in to your Fulfilment workspace first." },
        { status: 401, headers },
      );
    const user = await u.json(),
      body = await req.json();
    const identity = { actor: user.id, store_id: body.store_id };
    const worker = (action: string, extra: Record<string, unknown> = {}) =>
      rpc("listing_builder_worker", {
        action,
        payload: { ...extra, ...identity },
      });
    const context = await worker("context");
    identity.store_id = context.store_id;
    let token = context.tokens.access_token;
    if (Date.parse(context.access_expires_at) < Date.now() + 60000) {
      const config = await rpc("ebay_connection_worker", {
        action: "credentials",
        payload: {},
      });
      const r = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            btoa(config.ebay_client_id + ":" + config.ebay_client_secret),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: context.tokens.refresh_token,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const fresh = await r.json();
      if (!r.ok || !fresh.access_token)
        throw Error("Reconnect eBay: authorization could not refresh");
      await worker("token", { tokens: fresh });
      token = fresh.access_token;
    }
    async function ebay(path: string, method = "GET", data?: unknown) {
      const r = await fetch((path.startsWith("/sell/fulfillment/")?"https://apiz.ebay.com":"https://api.ebay.com") + path, {
        method,
        headers: {
          Authorization: (path.startsWith("/post-order/")?"IAF ":"Bearer ") + token,
          "Content-Type": "application/json",
          "Content-Language": "en-US",
          "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
        },
        ...(data ? { body: JSON.stringify(data) } : {}),
        signal: AbortSignal.timeout(25000),
      });
      const d = r.status === 204 ? {} : await r.json().catch(() => ({}));
      if (!r.ok || d.errors?.length) {
        const e: any = new Error(
          (d.errors || []).map((x: any) => x.message).join("; ") ||
            "eBay request failed (" + r.status + ")",
        );
        e.status = r.status;
        throw e;
      }
      return d;
    }

const list=(v:any)=>Array.isArray(v)?v:v?[v]:[];
async function trading(call:string,fields=""){
const res=await fetch("https://api.ebay.com/ws/api.dll",{method:"POST",headers:{"X-EBAY-API-IAF-TOKEN":token,"X-EBAY-API-CALL-NAME":call,"X-EBAY-API-SITEID":"0","X-EBAY-API-COMPATIBILITY-LEVEL":"1489","Content-Type":"text/xml"},body:'<?xml version="1.0" encoding="utf-8"?><'+call+'Request xmlns="urn:ebay:apis:eBLBaseComponents">'+fields+(['RespondToBestOffer','GetItem'].includes(call)?'':'<Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>1</PageNumber></Pagination>')+'</'+call+'Request>',signal:AbortSignal.timeout(12000)});
const xml=await res.text();
const parsed=new XMLParser({parseTagValue:false,processEntities:false,ignoreAttributes:call!=='GetBestOffers'}).parse(xml);
let d=parsed[call+'Response'];
if(call==='GetBestOffers'&&d){
for(const group of [...list(d.ItemBestOffersArray?.ItemBestOffers),d]){
const item=group.Item;
if(item?.BuyItNowPrice&&typeof item.BuyItNowPrice==='object'){
item.Currency=item.BuyItNowPrice['@_currencyID']||item.Currency;
item.BuyItNowPrice=item.BuyItNowPrice['#text'];
}
for(const offer of list(group.BestOfferArray?.BestOffer)){
if(typeof offer.Price==='object'&&offer.Price){
offer.currency=offer.Price['@_currencyID'];
offer.Price=offer.Price['#text'];
}
}
}
}
if(!res.ok||!['Success','Warning'].includes(d?.Ack))throw Error("Trading "+(list(d?.Errors)[0]?.ErrorCode||res.status));
return d
}
async function promotion(item:string){
 const path='/sell/marketing/v1/ad_campaign';
 const page=await ebay(path+'?limit=500');
 if(!Array.isArray(page.campaigns)||page.next||+page.total>page.campaigns.length)return null;
 const campaigns=page.campaigns.filter((c:any)=>c.marketplaceId==='EBAY_US'&&c.campaignStatus==='RUNNING'&&c.fundingStrategy?.fundingModel==='COST_PER_SALE');
 if(campaigns.length>10)return null;
 const rates=(await Promise.all(campaigns.map(async(c:any)=>{
 const a=await ebay(path+'/'+encodeURIComponent(c.campaignId)+'/ad?listing_ids='+item);
 if(a.next||(!a.ads&&a.total!==0))return [null];
 return (a.ads||[]).filter((x:any)=>String(x.listingId)===item&&(!x.adStatus||x.adStatus==='ACTIVE')).map((x:any)=>Number(x.bidPercentage)>0&&Number(x.bidPercentage)<=100?Number(x.bidPercentage):null)
 }))).flat();
 return rates.length===1?rates[0]:rates.length?null:0;
}
if(body.decision){
 const {decision,offerItem,offerId,price,quantity,counter}=body;
 const fail=(error:string)=>Response.json({error},{headers});
 if(!['Accept','Decline','Counter'].includes(decision)||body.confirm!==true||![offerItem,offerId].every(x=>typeof x==='string'&&/^\d+$/.test(x)))return fail('Invalid response');
 const roles=await fetch(base+'/rest/v1/profiles?select=role,store_id,is_active&user_id=eq.'+encodeURIComponent(user.id)+'&is_active=eq.true',{headers:{apikey:key,Authorization:'Bearer '+key}});
 if(!roles.ok)return fail('Unable to verify store access. Please try again.');
 const profile=(await roles.json())[0];
 if(!profile?.is_active||!(profile.role==='admin'||(profile.role==='staff'&&profile.store_id===identity.store_id)))return fail('Active access to this store is required to respond.');
 const current=await trading('GetBestOffers','<DetailLevel>ReturnAll</DetailLevel>');
 const group=list(current.ItemBestOffersArray?.ItemBestOffers).find(x=>x.Item?.ItemID===offerItem&&x.Role!=='Buyer');
 const b=list(group?.BestOfferArray?.BestOffer).find(x=>x.BestOfferID===offerId);
 if(!b||!['Pending','Active'].includes(b.Status)||b.BestOfferCodeType==='SellerCounterOffer'||!(Date.parse(b.ExpirationTime)>Date.now())||+b.Price!==price||+b.Quantity!==quantity||quantity!==1||(b.currency||group.Item.Currency)!=='USD')return fail('Offer changed or unsupported. Review on eBay.');
 if(decision==='Counter'&&(!Number.isSafeInteger(counter)||counter<=Math.round(price*100)||!(counter<Math.round(+group.Item.BuyItNowPrice*100))))return fail('Invalid counter price');
 const extra=decision==='Counter'?'<CounterOfferPrice currencyID="USD">'+(counter/100).toFixed(2)+'</CounterOfferPrice><CounterOfferQuantity>1</CounterOfferQuantity>':'';
 const result=await trading('RespondToBestOffer','<Action>'+decision+'</Action><BestOfferID>'+offerId+'</BestOfferID>'+extra+'<ItemID>'+offerItem+'</ItemID>');
 if(list(result.RespondToBestOffer?.BestOffer)[0]?.CallStatus!=='Success')return fail('Response not confirmed. Check eBay before retrying.');
 return Response.json({confirmed:true,now:Date.now()},{headers})
}
let partial:number[]=[];let out:any={},failed:number[]=[];
async function load(k:number){
try{
if(k===7){
let d=await ebay('/commerce/message/v1/conversation?conversation_type=FROM_MEMBERS&conversation_status=UNREAD&limit=25');
if(d.next)partial.push(k);out[k]=list(d.conversations).filter(x=>Number(x.unreadCount)>0).map(x=>({id:x.conversationId,title:x.latestMessage?.subject||'Buyer conversation',buyer:x.latestMessage?.senderUsername,status:x.unreadCount+' unread'}))
}
if(k===9){
let ids:any[]=[];
for(let offset=0;offset<500;offset+=200){
let d=await ebay('/sell/negotiation/v1/find_eligible_items?limit=200&offset='+offset);
ids.push(...list(d.eligibleItems).map(x=>x.listingId));if(!d.next)break;if(offset===400)partial.push(k)
}
out[k]=[...new Set(ids)].map(id=>({id,item:id,status:'Eligible to send offer'}))
}
if(k===6){
let d=await ebay('/sell/fulfillment/v1/payment_dispute_summary?limit=100');
out[k]=list(d.paymentDisputeSummaries).filter(x=>['OPEN','ACTION_NEEDED','RESPOND_BY'].includes(x.paymentDisputeStatus)).map(x=>({id:x.paymentDisputeId,order:x.orderId,status:x.paymentDisputeReason,title:'Payment dispute'}))
}
if(k===5){
let d=await ebay('/post-order/v2/inquiry/search?limit=100&inquiry_creation_date_range_from='+encodeURIComponent(new Date(Date.now()-89*86400000).toISOString()));
out[k]=list(d.members).filter(x=>/^(OPEN|WAITING_|IN_PROGRESS)/.test(x.inquiryStatusEnum)).map(x=>({id:x.inquiryId,item:x.itemId,order:x.orderId,status:x.inquiryStatusEnum,buyer:x.buyer,respond:x.respondByDate?.value}))
}
if(k===8){
const detail='<DetailLevel>ReturnAll</DetailLevel>';
const d=await trading('GetBestOffers',detail);
if(+d.PaginationResult?.TotalNumberOfPages>1)partial.push(k);
const addresses=new Map<string,any>();
const destination=(a:any,prior:any={},verified:any={})=>{
 const field=(value:any)=>typeof value==='string'&&!/[*#]/.test(value)?value.trim():'';
 const postal=(value:any)=>field(value).match(/^([0-9]{5})(?:-?[0-9]{4})?$/)?.[1];
 const state=field(a?.StateOrProvince)||field(prior?.StateOrProvince);
 const city=field(a?.CityName)||field(prior?.CityName);
 const zip=postal(a?.PostalCode)||postal(prior?.PostalCode);
 const ok=verified&&(!state||state===verified.state_code)&&(!city||city===verified.city)&&(!zip||zip===verified.zip);
 return [city||(ok&&verified.city),state||(ok&&verified.state_code),zip||(ok&&verified.zip)].filter(Boolean).join(', ');
};
const mapOffer=(b:any)=>({destination:destination(b.Buyer?.ShippingAddress),currency:b.currency,id:b.BestOfferID,status:b.Status,price:b.Price,buyer:b.Buyer?.UserID,qty:b.Quantity,expires:b.ExpirationTime,sent:b.BestOfferCodeType==='SellerCounterOffer',message:b.BuyerMessage});
const groups=list(d.ItemBestOffersArray?.ItemBestOffers);
for(const group of groups)for(const b of list(group.BestOfferArray?.BestOffer))addresses.set(b.BestOfferID,b.Buyer?.ShippingAddress);
out[k]=groups.filter(x=>x.Role!=="Buyer").flatMap(x=>list(x.BestOfferArray?.BestOffer).map(mapOffer).filter(b=>!b.sent&&['Active','Pending'].includes(b.status)).map(b=>({...b,item:x.Item?.ItemID,title:x.Item?.Title,current:x.Item?.BuyItNowPrice,currency:b.currency||x.Item?.Currency})));
const missing=out[k].filter((o:any)=>o.destination.split(', ').length<3).map((o:any)=>o.id);
const locations:any[]=missing.length?await rpc('verified_offer_locations',{target:identity.store_id,items:missing}).catch(()=>[]):[];
const verifiedFor=(o:any)=>locations.find(v=>v.item_id===o.item&&v.offer_id===o.id);
for(const o of out[k])o.destination=destination(addresses.get(o.id),{},verifiedFor(o));
if(body.offerItem&&/^\d+$/.test(body.offerItem)&&out[k].some((o:any)=>o.item===body.offerItem)){
const [rate,listing]=await Promise.all([
 promotion(body.offerItem).catch(()=>null),
 trading('GetItem','<ItemID>'+body.offerItem+'</ItemID>'+
  ['TopRatedListing','ListingDetails.StartTime','Quantity','SellingStatus.QuantitySold']
    .map(field=>'<OutputSelector>Item.'+field+'</OutputSelector>').join('')).catch(()=>null)
]);
const h=await trading('GetBestOffers',detail+'<ItemID>'+body.offerItem+'</ItemID><BestOfferStatus>All</BestOfferStatus>');
const facts=listingFacts(listing?.Item);
for(const o of out[k])if(o.item===body.offerItem){
Object.assign(o,facts);
o.ad=rate;
o.topRatedPlus=listing?.Item?.TopRatedListing==='true';
const match=list(h.BestOfferArray?.BestOffer).find(b=>b.BestOfferID===o.id);
o.destination=destination(match?.Buyer?.ShippingAddress,addresses.get(o.id),verifiedFor(o));
o.history=list(h.BestOfferArray?.BestOffer).map(mapOffer).filter(b=>b.id!==o.id&&o.buyer&&b.buyer===o.buyer);
o.current=h.Item?.BuyItNowPrice||o.current;
}
}
}
if(k===10){
let d=await trading('GetItemsAwaitingFeedback');
if(Number(d.ItemsAwaitingFeedback?.PaginationResult?.TotalNumberOfPages)>1)partial.push(k);
out[k]=list(d.ItemsAwaitingFeedback?.TransactionArray?.Transaction).filter(x=>x.Item?.Seller?.UserID===context.username||x.Buyer?.UserID&&x.Buyer.UserID!==context.username).map(x=>({id:x.OrderLineItemID||x.TransactionID,item:x.Item?.ItemID,title:x.Item?.Title,status:'Awaiting feedback'}))
}
}catch(e){console.warn("Task",k,e.status||(/^Trading \d+$/.test(e.message)?e.message:e.name));failed.push(k)}
}
if(body.offersOnly===true)await load(8);else await Promise.all([5,6,7,8,9,10].map(load));
return Response.json({out,failed,partial,now:Date.now()},{headers})
}catch{return Response.json({error:'Store connection unavailable'},{headers,status:502})}
}));
