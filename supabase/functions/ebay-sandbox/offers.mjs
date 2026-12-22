import {trading,ownItem} from './provider.mjs';
const list=x=>x==null?[]:Array.isArray(x)?x:[x];
const text=x=>String(x?.['#text']??x??'');
function destination(a={}){
 const clean=x=>typeof x==='string'&&!/[*#]/.test(x)?x.trim():'';
 return [clean(a.CityName),clean(a.StateOrProvince),clean(a.PostalCode).match(/^(\d{5})(?:-?\d{4})?$/)?.[1]].filter(Boolean).join(', ');
}
export function mapOffer(b,item){
 return {id:text(b.BestOfferID),item:text(item.ItemID),title:text(item.Title),current:text(item.BuyItNowPrice),
 currency:b.Price?.['@_currencyID']||item.BuyItNowPrice?.['@_currencyID']||text(item.Currency),
 price:text(b.Price),qty:Number(b.Quantity),buyer:text(b.Buyer?.UserID),status:text(b.Status),
 expires:text(b.ExpirationTime),message:text(b.BuyerMessage),destination:destination(b.Buyer?.ShippingAddress),
 sent:b.BestOfferCodeType==='SellerCounterOffer',ad:null};
}
export function sellerOffers(d){
 return list(d.ItemBestOffersArray?.ItemBestOffers).filter(g=>g.Role==='Seller').flatMap(g=>
 list(g.BestOfferArray?.BestOffer).map(b=>mapOffer(b,g.Item||{}))).filter(b=>!b.sent&&['Active','Pending'].includes(b.status));
}
export async function getOffers(token,username,parse,itemId,fetcher=fetch){
 if(itemId!==undefined&&!/^\d{1,30}$/.test(itemId))throw Error('Invalid Sandbox offer item');
 let rows=[],page=1,total=1;
 do{
  const d=await trading('GetBestOffers','<DetailLevel>ReturnAll</DetailLevel><Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>'+page+'</PageNumber></Pagination>',token,parse,fetcher);
  rows.push(...sellerOffers(d));total=Math.max(1,Number(d.PaginationResult?.TotalNumberOfPages)||1);page++;
 }while(page<=total&&page<=5);
 rows=[...new Map(rows.map(r=>[r.id,r])).values()];
 const now=Date.now();
 if(itemId&&rows.some(r=>r.item===itemId)){
  const item=await ownItem(itemId,token,username,parse,fetcher);
  const detail=await trading('GetBestOffers','<DetailLevel>ReturnAll</DetailLevel><ItemID>'+itemId+'</ItemID><BestOfferStatus>All</BestOfferStatus>',token,parse,fetcher);
  const history=list(detail.BestOfferArray?.BestOffer).map(b=>mapOffer(b,item));
  for(const r of rows.filter(r=>r.item===itemId)){
   const current=history.find(h=>h.id===r.id);if(current)Object.assign(r,current);
   r.image=text(list(item.PictureDetails?.PictureURL)[0]||item.PictureDetails?.GalleryURL);
   r.title=text(item.Title);r.current=text(item.SellingStatus?.CurrentPrice||item.BuyItNowPrice);
   r.history=history.filter(h=>h.id!==r.id&&h.buyer===r.buyer);r.checked=now;
  }
 }
 rows.sort((a,b)=>Date.parse(b.expires)-Date.parse(a.expires)||b.id.localeCompare(a.id));
 return {rows:rows.filter(r=>!r.sent&&['Active','Pending'].includes(r.status)),username,now,partial:total>5,checked_at:new Date(now).toISOString()};
}
