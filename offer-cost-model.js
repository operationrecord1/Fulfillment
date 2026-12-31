'use strict';
const CostModel = (() => {
  const money = cents => cents==null?'—':(cents<0?'−':'')+'$'+(Math.abs(cents)/100).toFixed(2);
  const cents = n => Math.round(n*100);
  // Basis points and integer cents keep half-cent ties consistent as values are edited.
  function charge(base, rate, factor=10){
    const scaled=BigInt(base)*BigInt(cents(rate))*BigInt(factor);
    return Number((scaled+50000n)/100000n);
  }
  function quote(price,qty,terms){
    const {cost,fee,ship,extra,ad,plus}=terms;
    const gross=price*qty, base=cost===null?null:cost*qty;
    const added=base===null?null:charge(base,extra);
    const amazon=base===null?null:base+added;
    const fixed=gross<=1000?30:40;
    const ebay=charge(gross,fee,plus?9:10)+fixed;
    const promo=charge(gross,ad??7);
    const total=amazon===null?null:amazon+ebay+promo+ship;
    const profit=total===null?null:gross-total;
    return {gross,added,amazon,fixed,ebay,promo,total,profit};
  }
  function status(result){
    if(result.profit==null)return {key:'unknown',title:'Amazon price missing',amount:'—',margin:'—'};
    const n=result.profit, rate=Math.abs(n*100/result.gross);
    const margin=(n<0?'−':'')+(n!==0&&rate<.05?'<0.1':rate.toFixed(1))+'%';
    return {
      key:n===0?'flat':n<0?'negative':'positive',
      title:n===0?'Break-even':n<0?'Estimated loss':'Estimated profit',
      amount:money(n), margin
    };
  }
  function parse(text,key){
    const value=text.trim().replace(',','.');
    if(!value)return {error:'Enter a value.'};
    if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value))return {error:'Use a nonnegative number with up to two decimals.'};
    const hundredths=cents(Number(value));
    if(!Number.isSafeInteger(hundredths)||hundredths>999999999)return {error:'Enter a smaller value.'};
    if(key==='fee'&&hundredths>10000)return {error:'Enter a fee from 0 to 100%.'};
    return {value:key==='extra'||key==='fee'?hundredths/100:hundredths};
  }
  // The existing per-listing session format stores dollars and percentages.
  // A blank or malformed legacy price should let the seller add a price.
  function fromSaved(saved){
    const value=(name,fallback)=>parse(String(saved?.[name]??''),name).value??fallback;
    return {cost:value('cost',null),extra:value('extra',8),fee:value('fee',13.6),ship:value('ship',0)};
  }
  function toSaved({cost,extra,fee,ship}){
    return {cost:cost==null?null:cost/100,extra,fee,ship:ship/100};
  }
  return {money, quote, status, parse, fromSaved, toSaved};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CostModel;
