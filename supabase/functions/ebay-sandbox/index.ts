import {withSiteCors, isSiteOrigin} from './site-origin.mjs';
import {categoryOptions,fixture,fixtureLookup} from './fixtures.mjs';
import {XMLParser,XMLValidator} from 'npm:fast-xml-parser@5.12.1';
import {messagePayload,orders,listings,jsonRequest,trading,ownItem,listingChange,checkTracking,sendTracking,validateTracking,SandboxError,TrackingError,xmlEscape} from './provider.mjs';
import {newState,hashState} from '../ebay-connect/oauth.mjs';
import {getOffers,offerDetails,validateResponse,verifyReceipt,confirmedStatus} from './offers.mjs';
const backend=Deno.env.get('SUPABASE_URL')!;
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const origin='https://sourcefy.site';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
const scopes=['','/sell.inventory','/sell.fulfillment','/commerce.identity.readonly','/commerce.message','/sell.listing','/sell.order.read','/sell.cancellation.read','/sell.return.read','/sell.refund.read','/commerce.usernote'].map(s=>'https://api.ebay.com/oauth/api_scope'+s);
const parser=new XMLParser({ignoreAttributes:false,parseTagValue:false,processEntities:false});
const parse=(text:string)=>{if(XMLValidator.validate(text)!==true)throw Error('Invalid XML');return parser.parse(text);};
async function rpc(actor:string,action:string,payload:any={}){const r=await fetch(backend+'/rest/v1/rpc/ebay_sandbox_worker',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({action,payload:{...payload,actor}}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Sandbox storage or permission check failed');return r.json();}
async function seller(token:string){const d=await trading('GetUser','',token,parse);const name=d.User?.UserID;if(typeof name!=='string'||!name.toUpperCase().startsWith('TESTUSER_'))throw Error('Verified Sandbox test seller required');return name;}
async function oauth(config:any,values:any){
 if(!config.client_id?.includes('-SBX-')||!config.client_secret||!config.runame)throw Error('Sandbox OAuth keys are not configured');
 const r=await fetch('https://api.sandbox.ebay.com/identity/v1/oauth2/token',{method:'POST',redirect:'error',headers:{Authorization:'Basic '+btoa(config.client_id+':'+config.client_secret),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(values),signal:AbortSignal.timeout(20000)});
 const d=await r.json().catch(()=>null);if(!r.ok||!d?.access_token||!Number.isFinite(d.expires_in))throw Error('Sandbox authorization expired, declined, or unavailable. Reconnect.');return {...d,expires_at:Date.now()+d.expires_in*1000};
}
Deno.serve(withSiteCors(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 let actor='',action='',attempt='',kind='',target='',sent=false,accepted=false;
 const response=(data:any,status=200)=>Response.json({...data,environment:'sandbox'},{status,headers});
 try{
  const url=new URL(req.url);
  if(req.method==='GET'&&url.pathname.endsWith('/callback')){
   const state=url.searchParams.get('state');if(!state||!/^[a-f0-9]{64}$/.test(state))throw Error('Invalid Sandbox authorization state');
   const saved=await rpc('','consume',{hash:await hashState(state)});actor=saved.actor;
   if(url.searchParams.has('error')||!url.searchParams.get('code'))throw Error('Sandbox authorization cancelled');
   const config=await rpc(actor,'credentials');const tokens=await oauth(config,{grant_type:'authorization_code',code:url.searchParams.get('code'),redirect_uri:config.runame});
   const username=await seller(tokens.access_token);await rpc(actor,'connect',{username,tokens});
   await rpc(actor,'event',{name:'oauth',outcome:'confirmed',detail:'Refreshable Sandbox connection verified for '+username});
   return new Response(null,{status:303,headers:{...headers,Location:origin+'/#workspace/sandbox/connection'}});
  }
  if(req.method!=='POST')return response({error:'Method not allowed'},405);
  if(req.headers.get('origin')&&!isSiteOrigin(req.headers.get('origin')))return response({error:'Origin not allowed'},403);
  const userResponse=await fetch(backend+'/auth/v1/user',{headers:{apikey:key,Authorization:req.headers.get('authorization')||''},signal:AbortSignal.timeout(10000)});
  if(!userResponse.ok)return response({error:'Sign in required'},401);actor=(await userResponse.json()).id;
  const raw=await req.text();if(raw.length>30000)throw Error('Request too large');const body=JSON.parse(raw);action=body.action;
  const status=await rpc(actor,'status');
  if(action==='status'){let mode='disconnected';if(status.connected){const c=await rpc(actor,'token');mode=c.tokens.refresh_token?'refreshable':'temporary';}return response({...status,mode,callback_url:backend+'/functions/v1/ebay-sandbox/callback'});}
  if(action==='events')return response({events:await rpc(actor,'events')});
  if(action==='configure'){
   const c=body.config;if(typeof c?.client_id!=='string'||!c.client_id.includes('-SBX-')||typeof c.client_secret!=='string'||!c.client_secret.trim()||typeof c.runame!=='string'||!c.runame.trim())throw Error('Enter Sandbox Client ID, Client Secret and RuName');
   if(status.configured)throw Error('OAuth settings already configured; use the saved keyset.');
   await rpc(actor,'configure',{config:{client_id:c.client_id.trim(),client_secret:c.client_secret.trim(),runame:c.runame.trim()}});return response({configured:true});
  }
  if(action==='connect_start'){
   const c=await rpc(actor,'credentials');if(!c.client_id||!c.runame)throw Error('Configure the Sandbox keyset first');
   const state=newState();await rpc(actor,'begin',{hash:await hashState(state)});
   const u=new URL('https://auth.sandbox.ebay.com/oauth2/authorize');u.search=new URLSearchParams({client_id:c.client_id,redirect_uri:c.runame,response_type:'code',scope:scopes.join(' '),state}).toString();return response({url:u.href});
  }
  if(action==='connect'){
   if(typeof body.token!=='string'||body.token.length<30||body.token.length>20000)throw Error('Enter the generated Sandbox user token');
   const username=await seller(body.token.trim());await rpc(actor,'connect',{username,tokens:{access_token:body.token.trim()}});await rpc(actor,'event',{name:action,outcome:'confirmed',detail:'Temporary Sandbox token verified for '+username});return response({connected:true,username,mode:'temporary'});
  }
  const ctx=await rpc(actor,'token');let token=ctx.tokens.access_token;
  const refresh=async()=>{if(!ctx.tokens.refresh_token)throw Error('Temporary Sandbox token expired. Reconnect with a new token or configure OAuth.');const c=await rpc(actor,'credentials');const fresh=await oauth(c,{grant_type:'refresh_token',refresh_token:ctx.tokens.refresh_token,scope:scopes.join(' ')});ctx.tokens={...ctx.tokens,...fresh};token=fresh.access_token;await rpc(actor,'connect',{username:ctx.username,tokens:ctx.tokens});};
  if(ctx.tokens.expires_at&&ctx.tokens.expires_at<Date.now()+60000)await refresh();
  const read=async(fn:any)=>{try{return await fn();}catch(e){if(e.status===401){await refresh();return fn();}throw e;}};
  let result:any;
  if(action==='refresh_verify'){await refresh();const verified=await seller(token);if(verified.toLowerCase()!==ctx.username.toLowerCase())throw Error('Refreshed token identity mismatch');result={verified:true,username:verified,message:'Token refresh and Sandbox seller identity verified'};}
  else if(action==='fixture_categories'){const config=await rpc(actor,'credentials');const app=await oauth(config,{grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'});result={categories:await categoryOptions(app.access_token)};}
  else if(['fixture_verify','fixture_create'].includes(action)){
   const uuid=(await hashState(actor+':creston-fixture-v1:'+body.slot)).slice(0,32).toUpperCase();const shipping=await read(()=>trading('GeteBayDetails','<DetailName>ShippingServiceDetails</DetailName>',token,parse));const services=[].concat(shipping.ShippingServiceDetails||[]);const selected=services.find((s:any)=>s.ShippingService==='USPSPriority'&&s.ValidForSellingFlow==='true');if(!selected)throw Error('Sandbox did not confirm USPSPriority as a supported shipping service');const f=fixture(body.slot,body.category,uuid,selected.ShippingService);kind='fixture';target=f.sku;
   let existing:any=null;
   try{existing=(await read(()=>trading('GetItem',fixtureLookup(f.sku),token,parse))).Item;}catch(e){if(!String(e.message).includes('21916270'))throw e;}
   if(existing){if(String(existing.Seller?.UserID).toLowerCase()!==ctx.username.toLowerCase()||existing.SKU!==f.sku)throw Error('Fixture ownership mismatch');const old=await rpc(actor,'action',{kind,target});if(old.state==='unknown')await rpc(actor,'finish',{kind,target,attempt:old.attempt,state:'confirmed'});result={existing:true,item:existing,message:'Existing Sandbox fixture found; no duplicate created'};}
   else{
    const checked=await read(()=>trading('VerifyAddFixedPriceItem',f.xml,token,parse));
    if(action==='fixture_verify')result={verified:true,title:f.title,sku:f.sku,warnings:checked.Errors||[],message:'eBay validated this test listing. It has not been published.'};
    else{const claim=await rpc(actor,'claim',{kind,target,requested:{category:body.category,slot:body.slot,sku:f.sku}});if(!claim.claimed)throw Error('Previous fixture creation needs reconciliation; duplicate blocked');attempt=claim.attempt;sent=true;
     const created=await trading('AddFixedPriceItem',f.xml,token,parse);accepted=true;
     if(!/^\d+$/.test(String(created.ItemID)))throw new SandboxError('Listing accepted but ID unavailable',0,true);
     const item=await ownItem(String(created.ItemID),token,ctx.username,parse);if(item.SKU!==f.sku)throw new SandboxError('Fixture read-back mismatch',0,true);
     await rpc(actor,'finish',{kind,target,attempt,state:'confirmed'});result={item,confirmed:true,message:'Test listing created and verified on eBay Sandbox'};
    }
   }
  }
  else if(['test_orders','test_paid'].includes(action)){
   const getTestOrders=()=>trading('GetOrders','<NumberOfDays>30</NumberOfDays><OrderRole>Seller</OrderRole><OrderStatus>All</OrderStatus><Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>1</PageNumber></Pagination><DetailLevel>ReturnAll</DetailLevel>',token,parse);
   const rawOrders=await read(getTestOrders);const candidates=[].concat(rawOrders.OrderArray?.Order||[]).filter((o:any)=>String(o.BuyerUserID).toUpperCase().startsWith('TESTUSER_')&&[].concat(o.TransactionArray?.Transaction||[]).length===1&&String([].concat(o.TransactionArray?.Transaction||[])[0]?.Item?.SKU).startsWith('CRESTON-SANDBOX-'));
   if(action==='test_orders')result={orders:candidates.map((o:any)=>({order_id:o.OrderID,buyer:o.BuyerUserID,status:o.OrderStatus,paid_time:o.PaidTime||null,item:[].concat(o.TransactionArray.Transaction)[0].Item.ItemID})),message:'Trading API test orders; payment marking simulates receipt, not a card settlement'};
   else{
    const selected=candidates.find((o:any)=>o.OrderID===body.order_id);if(!selected)throw Error('Owned single-item Sandbox fixture order required');const itemId=String([].concat(selected.TransactionArray.Transaction)[0].Item.ItemID);await ownItem(itemId,token,ctx.username,parse);
    if(selected.PaidTime)result={already_paid:true,message:'Test order already marked paid'};
    else{kind='test_paid';target=selected.OrderID;const claim=await rpc(actor,'claim',{kind,target,requested:{item_id:itemId}});if(!claim.claimed)throw Error('Previous payment-state request must be checked before retry');attempt=claim.attempt;sent=true;
     await trading('CompleteSale','<OrderID>'+xmlEscape(target)+'</OrderID><Paid>true</Paid>',token,parse);accepted=true;await rpc(actor,'finish',{kind,target,attempt,state:'confirmed'});result={accepted:true,message:'eBay accepted the test Paid marker. Refresh Orders to verify visibility. This is not a card-payment test.'};
    }
   }
  }
  else if(action==='offer_respond'||action==='offer_history'){
   if(!/^\d{1,30}$/.test(body.item_id||'')||!/^\d{1,30}$/.test(body.offer_id||''))throw Error('Valid Sandbox item and offer required');
   const details=await read(()=>offerDetails(token,ctx.username,parse,body.item_id));
   const offer=details.find((r:any)=>r.id===body.offer_id);if(!offer)throw Error('Offer not found for this Sandbox seller');
   kind='offer';target=ctx.username+':'+body.item_id+':'+body.offer_id;
   if(action==='offer_history'){
    const previous=await rpc(actor,'action',{kind,target});
    if(previous.state==='unknown'&&confirmedStatus(previous.requested?.decision,offer.status))await rpc(actor,'finish',{kind,target,attempt:previous.attempt,state:'confirmed'});
    result={offer,now:Date.now(),checked_at:new Date().toISOString()};
   }else{
    const xml=validateResponse(body,offer);
    const claim=await rpc(actor,'claim',{kind,target,requested:{decision:body.decision,counter:body.counter,price:offer.price,quantity:offer.qty}});
    if(!claim.claimed)throw Error('A response was already submitted or is awaiting verification. Refresh the offer history before trying again.');
    attempt=claim.attempt;
    const latest=(await offerDetails(token,ctx.username,parse,body.item_id)).find((r:any)=>r.id===body.offer_id);
    validateResponse(body,latest);sent=true;
    const receipt=await trading('RespondToBestOffer',xml,token,parse);accepted=true;verifyReceipt(receipt);
    const after=(await offerDetails(token,ctx.username,parse,body.item_id)).find((r:any)=>r.id===body.offer_id);
    if(!after||!confirmedStatus(body.decision,after.status))throw new SandboxError('eBay accepted the request; status verification is pending. Refresh history without sending again.',0,true);
    await rpc(actor,'finish',{kind,target,attempt,state:'confirmed'});
    result={confirmed:true,decision:body.decision,offer:after,now:Date.now(),checked_at:new Date().toISOString(),message:'eBay Sandbox confirmed '+after.status};
   }
  }
  else if(action==='offers')result=await read(()=>getOffers(token,ctx.username,parse,body.item_id));
  else if(action==='orders')result=await read(()=>orders(token,body.offset??0));
  else if(action==='listings')result=await read(()=>listings(token,body.page??1,parse));
  else if(['tracking_check','tracking_submit'].includes(action)){
   target=body.order_id;if(typeof target!=='string'||!target||target.length>100)throw Error('Invalid order ID');kind='tracking';
   let live=await read(()=>checkTracking(target,token));const previous=await rpc(actor,'action',{kind,target});
   if(previous.state==='unknown'&&live.shipments.some((x:any)=>x.tracking===previous.requested?.tracking&&x.carrier.toLowerCase()===previous.requested?.carrier?.toLowerCase()))await rpc(actor,'finish',{kind,target,attempt:previous.attempt,state:'confirmed'});
   if(action==='tracking_check'){
    const evidence=await read(()=>trading('GetOrders','<OrderIDArray><OrderID>'+xmlEscape(target)+'</OrderID></OrderIDArray><DetailLevel>ReturnAll</DetailLevel>',token,parse));
    const tradingOrder=[].concat(evidence.OrderArray?.Order||[]).find((o:any)=>o.OrderID===target);
    result={...live,order:undefined,trading_evidence:tradingOrder?{order_id:tradingOrder.OrderID,status:tradingOrder.OrderStatus,shipped_time:tradingOrder.ShippedTime||null,shipping_details:tradingOrder.ShippingDetails||null,transactions:[].concat(tradingOrder.TransactionArray?.Transaction||[]).map((t:any)=>({item_id:t.Item?.ItemID,shipping_details:t.ShippingDetails||null,shipped_time:t.ShippedTime||null}))}:null,blocked:live.blocked||['unknown','confirmed'].includes(previous.state),reason:live.reason||(['unknown','confirmed'].includes(previous.state)?'Previous submission is recorded; additional tracking is blocked.':'')};
   }
   else{
    if(live.blocked)throw Error(live.reason);const values=validateTracking(body.tracking,body.carrier);const claim=await rpc(actor,'claim',{kind,target,requested:values});if(!claim.claimed)throw Error('Existing or uncertain tracking submission blocks another send');attempt=claim.attempt;
    // Claim persists unknown BEFORE the only external POST. A crash cannot cause a blind retry.
    live=await checkTracking(target,token);if(live.blocked){await rpc(actor,'finish',{kind,target,attempt,state:'rejected'});throw Error(live.reason);}
    sent=true;await sendTracking(target,live.order,values.tracking,values.carrier,token);accepted=true;
    const verified=await checkTracking(target,token);if(!verified.shipments.some((x:any)=>x.tracking===values.tracking&&x.carrier.toLowerCase()===values.carrier.toLowerCase()))throw new SandboxError('Accepted by eBay; read-back confirmation pending',0,true);
    await rpc(actor,'finish',{kind,target,attempt,state:'confirmed'});result={...verified,order:undefined,blocked:true,reason:'Tracking confirmed on eBay Sandbox'};
   }
  }else if(['listing_read','listing_update'].includes(action)){
   target=String(body.item_id||'');kind='listing';const item=await read(()=>ownItem(target,token,ctx.username,parse));
   if(action==='listing_read'){
    const previous=await rpc(actor,'action',{kind,target});let confirmed=false;
    if(previous.state==='unknown'&&Number(item.SellingStatus?.CurrentPrice?.['#text'])===Number(previous.requested?.price)&&Number(item.Quantity)-Number(item.SellingStatus?.QuantitySold||0)===previous.requested?.quantity){await rpc(actor,'finish',{kind,target,attempt:previous.attempt,state:'confirmed'});confirmed=true;}
    result={item,confirmed,checked_at:new Date().toISOString()};
   }
   else{
    if(item.ListingType!=='FixedPriceItem'||item.SellingStatus?.ListingStatus!=='Active'||item.Variations)throw Error('Only active single-variation fixed-price listings are supported for this test');
    const values=listingChange(body.price,body.quantity);const currency=item.SellingStatus?.CurrentPrice?.['@_currencyID'];if(!currency)throw Error('Listing currency is unavailable');
    const claim=await rpc(actor,'claim',{kind,target,requested:values});if(!claim.claimed)throw Error('An uncertain listing update needs verification before another update');attempt=claim.attempt;sent=true;
    await trading('ReviseInventoryStatus','<InventoryStatus><ItemID>'+target+'</ItemID><StartPrice currencyID="'+xmlEscape(currency)+'">'+values.price+'</StartPrice><Quantity>'+values.quantity+'</Quantity></InventoryStatus>',token,parse);accepted=true;
    const verified=await ownItem(target,token,ctx.username,parse);const available=Number(verified.Quantity)-Number(verified.SellingStatus?.QuantitySold||0);
    if(Number(verified.SellingStatus?.CurrentPrice?.['#text'])!==Number(values.price)||available!==values.quantity)throw new SandboxError('Listing update accepted; read-back differs or is pending',0,true);
    await rpc(actor,'finish',{kind,target,attempt,state:'confirmed'});result={item:verified,confirmed:true,checked_at:new Date().toISOString()};
   }
  }else if(action==='message_check'){
   const id=body.order_id;if(typeof id!=='string'||!id||id.length>100)throw Error('Invalid order ID');
   const order=await read(()=>jsonRequest('/sell/fulfillment/v1/order/'+encodeURIComponent(id),token));if(order.orderId!==id)throw Error('Order identity mismatch');const payload=messagePayload(order,body.message);
   const q=new URLSearchParams({conversation_type:'FROM_MEMBERS',other_party_username:payload.otherPartyUsername,reference_type:'LISTING',reference_id:payload.reference.referenceId,limit:'50'});
   const list=await read(()=>jsonRequest('/commerce/message/v1/conversation?'+q,token));
   if(!Array.isArray(list.conversations))throw Error('Conversation response is invalid');
   const match=list.conversations.find((c:any)=>c.referenceId===payload.reference.referenceId&&c.latestMessage?.messageBody===payload.messageText&&String(c.latestMessage?.recipientUsername||c.latestMessage?.recipientUserName).toLowerCase()===payload.otherPartyUsername.toLowerCase()&&String(c.latestMessage?.senderUsername||c.latestMessage?.senderUserName).toLowerCase()===ctx.username.toLowerCase());
   kind='message';target=id+':'+await hashState(payload.messageText);const previous=await rpc(actor,'action',{kind,target});
   if(match&&previous.state==='unknown')await rpc(actor,'finish',{kind,target,attempt:previous.attempt,state:'confirmed'});
   result={confirmed:!!match,conversations:list.conversations,message:match?'Matching message verified in eBay conversation; buyer read status: '+String(match.latestMessage.readStatus):'No matching message returned yet. Do not resend an uncertain submission.'};
  }else if(action==='message_send'){
   const id=body.order_id;if(typeof id!=='string'||!id||id.length>100)throw Error('Invalid order ID');
   const order=await read(()=>jsonRequest('/sell/fulfillment/v1/order/'+encodeURIComponent(id),token));
   if(order.orderId!==id)throw Error('Order identity mismatch');const payload=messagePayload(order,body.message);
   kind='message';target=id+':'+await hashState(payload.messageText);const claim=await rpc(actor,'claim',{kind,target,requested:{order_id:id}});
   if(!claim.claimed)throw Error('This message was already submitted or its outcome is unknown. Duplicate blocked.');attempt=claim.attempt;sent=true;
   const receipt=await jsonRequest('/commerce/message/v1/send_message',token,{method:'POST',body:payload});accepted=true;
   if(!receipt.messageId||receipt.messageBody!==payload.messageText||String(receipt.recipientUserName||receipt.recipientUsername).toLowerCase()!==payload.otherPartyUsername.toLowerCase())throw new SandboxError('Message accepted but response identity is unverified. Do not resend.',0,true);
   await rpc(actor,'finish',{kind,target,attempt,state:'confirmed'});result={accepted:true,recipient:payload.otherPartyUsername,message_id:receipt.messageId,message:'eBay Sandbox accepted message '+receipt.messageId+'. Buyer inbox receipt remains a separate check.'};
  }else throw Error('Unsupported Sandbox action');
  await rpc(actor,'event',{name:action,outcome:'confirmed',detail:target||result.message||(Array.isArray(result.rows)?('API response verified; '+result.rows.length+' records on this page'+(result.total===null?'; total unavailable':'')):'API response verified')});
  return response(result);
 }catch(e){
  const uncertain=sent&&(accepted||!(e instanceof SandboxError||e instanceof TrackingError)||e.uncertain||!e.status);
  if(attempt&&!uncertain)try{await rpc(actor,'finish',{kind,target,attempt,state:'rejected'});}catch{}
  // Never log request bodies, authorization codes, tokens or credentials.
  const detail=String(e.message||'Sandbox operation failed').slice(0,600);
  if(actor&&action)try{await rpc(actor,'event',{name:action,outcome:uncertain?'unknown':'error',detail});}catch{}
  return response({error:detail,state:uncertain?'unknown':'error',blocked:true},400);
 }
}));
