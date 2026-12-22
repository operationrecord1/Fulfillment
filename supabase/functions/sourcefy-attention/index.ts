import { XMLParser } from "npm:fast-xml-parser@5";
import {withSiteCors, isSiteOrigin} from './site-origin.mjs';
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
async function trading(call:string){
const res=await fetch("https://api.ebay.com/ws/api.dll",{method:"POST",headers:{"X-EBAY-API-IAF-TOKEN":token,"X-EBAY-API-CALL-NAME":call,"X-EBAY-API-SITEID":"0","X-EBAY-API-COMPATIBILITY-LEVEL":"1489","Content-Type":"text/xml"},body:'<?xml version="1.0" encoding="utf-8"?><'+call+'Request xmlns="urn:ebay:apis:eBLBaseComponents"><Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>1</PageNumber></Pagination></'+call+'Request>',signal:AbortSignal.timeout(12000)});
let d=new XMLParser({parseTagValue:false,processEntities:false}).parse(await res.text())[call+'Response'];
if(!res.ok||!['Success','Warning'].includes(d?.Ack))throw Error("Trading "+(list(d?.Errors)[0]?.ErrorCode||res.status));
return d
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
let d=await trading('GetBestOffers');
out[k]=list(d.ItemBestOffersArray?.ItemBestOffers).flatMap(x=>list(x.BestOfferArray?.BestOffer).filter(b=>['Active','Pending'].includes(b.Status)).map(b=>({id:b.BestOfferID,item:x.ItemID,title:x.Title,status:b.Status,price:b.Price,buyer:b.Buyer?.UserID})))
}
if(k===10){
let d=await trading('GetItemsAwaitingFeedback');
if(Number(d.ItemsAwaitingFeedback?.PaginationResult?.TotalNumberOfPages)>1)partial.push(k);
out[k]=list(d.ItemsAwaitingFeedback?.TransactionArray?.Transaction).filter(x=>x.Item?.Seller?.UserID===context.username||x.Buyer?.UserID&&x.Buyer.UserID!==context.username).map(x=>({id:x.OrderLineItemID||x.TransactionID,item:x.Item?.ItemID,title:x.Item?.Title,status:'Awaiting feedback'}))
}
}catch(e){console.warn("Task",k,e.status||(/^Trading \d+$/.test(e.message)?e.message:e.name));failed.push(k)}
}
await Promise.all([5,6,7,8,9,10].map(load));
return Response.json({out,failed,partial},{headers})
}catch{return Response.json({error:'Store connection unavailable'},{headers,status:502})}
}));