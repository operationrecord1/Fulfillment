'use strict';
// UI prices are integer cents. A local decision is never proof of an eBay response.
const ResponseModel=(()=>{
  const costs=typeof module!=='undefined'&&module.exports?require('./offer-cost-model.js'):CostModel;
  const usd=costs.money;
  const names=['accept','counter','decline'];
  const labels=['You accepted the offer','You sent a counteroffer','You declined the offer'];
  const states=['Awaiting payment','Waiting for Buyer','Declined'];
  const pending='Needs Response';
  const open=(b,now)=>Boolean(b&&b.status===pending&&Number.isFinite(b.end)&&now<b.end);

  // Both eBay bridges provide the current BestOffer.BuyerMessage with
  // XML entity processing disabled. Never inherit notes from other rows.
  function buyerNote(b){
    const row=b?.raw??b;
    if(!row||row.sent||row.error)return '';
    let note=row.message;
    if(b.raw&&typeof note==='object')note=note?.['#text'];
    if(typeof note!=='string')return '';
    if(b.raw){
      const map={amp:'&',lt:'<',gt:'>',apos:"'",quot:'"'};
      note=note.replace(/&(amp|lt|gt|apos|quot|#(?:x[\da-fA-F]+|\d+));/g,(match,key)=>{
        if(map[key])return map[key];
        const n=key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
        return n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):match;
      });
    }
    note=note.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
    return /[^\s\p{Cf}]/u.test(note)?note:'';
  }
  function range(b,list){
    const min=b.price+1,max=Number.isSafeInteger(list)?list-1:0;
    return {min,max,possible:min<=max};
  }
  function parse(input,b,list){
    const {min,max,possible}=range(b,list);
    const text=String(input??'').trim().replace(',','.');
    if(!possible)return {error:'There is no price between this offer and Buy It Now.'};
    if(!text)return {error:'Enter a counteroffer per item.'};
    const parts=text.match(/^(\d{1,9})(?:\.(\d{0,2}))?$/);
    if(!parts)return {error:'Use a price with up to two decimal places.'};
    const value=Number(parts[1])*100+Number((parts[2]||'').padEnd(2,'0'));
    if(value<min)return {error:'Offer at least '+usd(min)+' per item.'};
    if(value>max)return {error:'Keep the counteroffer at or below '+usd(max)+' per item.'};
    return {value};
  }
  function presets(b,list){
    const {min,max,possible}=range(b,list);
    if(!possible)return [];
    // Offer round, editable amounts around the midpoint of the negotiation range.
    const step=list-b.price>=1000?100:list-b.price>=100?25:list-b.price>=25?5:1;
    const values=[.25,.5,.75].map(part=>{
      const v=Math.round((b.price+(list-b.price)*part)/step)*step;
      return Math.max(min,Math.min(max,v));
    });
    return [...new Set(values)];
  }
  function quote(price,b,terms){
    const q=costs.quote(price,b.qty,terms);
    return {...q,...costs.status(q)};
  }
  // The receipt and edit-cost preview must refer to the price being negotiated.
  // Leave the buyer's original figure intact for comparisons and a new response.
  function summary(b){
    const [action,price]=b.events[0];
    if(!price||b.raw&&b.status===pending)return b;
    if(![labels[1],'Buyer accepted your counteroffer','Buyer declined your counter'].includes(action))return b;
    const accepted=action==='Buyer accepted your counteroffer';
    return {...b,price,negotiated:accepted?'Agreed price':'Your counteroffer',
      perItem:accepted?'Agreed per item':'Counter per item',
      totalLabel:accepted?'Agreed total':'Counter total'};
  }
  function decide(b,type,input,list,now){
    if(!open(b,now))return {error:'This offer is no longer open.'};
    if(!names.includes(type))return {error:'Choose a response.'};
    const i=names.indexOf(type);
    const price=type==='counter'?parse(input,b,list):{value:b.price};
    if(price.error)return price;
    return {status:states[i],event:[labels[i],price.value,now,b.qty]};
  }
  function reply(b,action,now){
    if(b.raw||b.status!==states[1]||b.events[0]?.[0]!==labels[1])return null;
    const counter=b.events[0][1];
    if(action==='accept')return {status:states[0],event:['Buyer accepted your counteroffer',counter,now,b.qty]};
    if(action==='decline')return {status:'Buyer declined',event:['Buyer declined your counter',counter,now,b.qty]};
    if(action!=='revise'||counter-b.price<2)return null;
    const price=Math.floor((b.price+counter)/2);
    return {price,status:pending,end:now+86400000,event:['Buyer made an offer',price,now,b.qty]};
  }
  function apply(b,update){
    if(b.raw||!update?.event)return false;
    b.status=update.status;
    if(update.event[0]==='Buyer made an offer')b.message=update.message??'';
    if(update.price!=null)b.price=update.price;
    if(update.end!=null)b.end=update.end;
    b.events.unshift(update.event);
    return true;
  }

  function eligibility(b,api) {
    if(!b.raw)return '';
    const x=b.raw;
    if(api?.readOnly||typeof api?.send!=='function')return 'Read-only access.';
    if(x.error)return 'Unable to verify this offer.';
    if(!x.checked)return 'Checking this offer…';
    if(x.sent||!['Active','Pending'].includes(x.status))return 'This offer has changed.';
    if(x.currency!=='USD'||+x.qty!==1)return 'Review this offer on eBay.';
    if(+x.qty!==b.qty||Math.round(+x.price*100)!==b.price)return 'Offer changed. Refresh and review again.';
    return '';
  }

  // eBay can return a status on a buyer offer and a separate seller counter.
  // Match the buyer and item before ordering the decimal identifiers. Never
  // infer a submission time by subtracting a fixed duration from expiration.
  function timeline(row,now){
    const unique=new Map([[String(row.id),row]]);
    for(const h of Array.isArray(row.history)?row.history:[]){
      if(!h||!row.buyer||h.buyer!==row.buyer||h.item&&String(h.item)!==String(row.item))continue;
      if(!/^\d+$/.test(h.id)||unique.has(String(h.id)))continue;
      unique.set(String(h.id),h);
    }
    const ordered=[...unique.values()].sort((a,b)=>String(b.id).length-String(a.id).length||String(b.id).localeCompare(String(a.id)));
    const events=[];
    for(const [i,h] of ordered.entries()){
      const cents=Math.round(+h.price*100);
      const price=cents>0&&Number.isSafeInteger(cents)?cents:null;
      const qty=+h.qty>0&&Number.isSafeInteger(+h.qty)?+h.qty:null;
      const meta={id:String(h.id),currency:h.currency||row.currency};
      const receipt=h===row?row.confirmedResponse:null;
      const at=receipt?.at||null;
      const add=(label,amount=price,when=at)=>events.push([label,amount,when,qty,meta]);
      const previous=ordered[i-1],next=ordered[i+1];
      if(['Accepted','SellerAccept','PendingBuyerPayment'].includes(h.status)){
        add(h.sent?'Buyer accepted your counteroffer':labels[0]);
      }else if(h.status==='Declined'){
        add(h.sent?'Buyer declined your counter':labels[2]);
      }else if(h.status==='Countered'&&!h.sent&&!previous?.sent){
        // The counter price is not the amount on the original buyer offer.
        add(labels[1],receipt?.counter??null);
      }else if(h.status==='Expired'||(h===row&&['Active','Pending'].includes(h.status)&&Date.parse(h.expires)<=now)){
        add(h.sent?'Counteroffer expired':'Offer expired',price,Date.parse(h.expires)||null);
      }else if(h.status==='Retracted')add('Offer retracted');
      else if(h.status==='AdminEnded')add('Offer ended by eBay');
      const time=h.sent&&next?.confirmedResponse?.decision==='Counter'?next.confirmedResponse.at:null;
      add(h.sent?labels[1]:'Buyer made an offer',price,time);
    }
    return events;
  }
  return {names,labels,states,pending,open,buyerNote,range,parse,presets,quote,summary,decide,reply,apply,eligibility,timeline};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ResponseModel;
