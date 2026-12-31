(function(root){
  'use strict';
  const model=typeof module!=='undefined'&&module.exports?require('./store-plans.js'):root.StorePlans;
  const usd=cents=>({currency:'USD',value:(cents/100).toFixed(2)});
  const date=(day,delta)=>new Date(Date.parse(day)+delta*86400000).toISOString().slice(0,10);
  const amount=(i)=>usd(1200+(i%40)*115);
  const dateRange=range=>Array.from({length:Math.round((Date.parse(range.to)-Date.parse(range.from))/86400000)+1},(_,i)=>date(range.to,-i));
  const titles=['Linen cushion cover','Stoneware mug','Desk organizer','Maple shelf','Cotton throw','Garden planter'];
  const listingCount=4320;
  // This adapter has no backend client, live cache, login or network capability.
  function create(storage,now){
    const simulation=model.simulation(storage,now);
    const read=simulation.read;
    const inventory=async()=>({store:'Sandbox Store',seller:'sandbox.seller',connected:true,
      goal:read().goal,active_fixed_us:listingCount,counts:{ACTIVE:listingCount,SCHEDULED:12,ENDED:21},sync:{}});
    const subscription=async()=>{
      const {active}=read();
      return {subscribed:!!active,plan:active?{level:active.id,unit:'MONTH',duration:active.term==='annual'?12:1}:null};
    };
    const store=async()=>({...await subscription(),store:{name:'Sandbox Store'},
      categories:read().active?['Home & garden','Kitchen','Office','Outdoor living'].map(name=>({name,children:[]})):[]});
    const traffic=async range=>({rows:dateRange(range).map((d,i)=>({date:d,views:325+(i*79)%195,impressions:4200+(i*337)%3500,transactions:5+i%9}))});
    function rowsFor(kind,range){
      const day=read().day;
      if(kind==='listings')return Array.from({length:listingCount},(_,i)=>({
        id:'TEST-'+(i+10100),name:titles[i%titles.length]+' · '+(i+1),sku:'SKU-'+(i+200),available:3+i%12,sold:i%15,amount:amount(i)
      }));
      if(kind==='orders')return dateRange(range).flatMap((d,i)=>Array.from({length:2},(_,n)=>({
        id:'ORDER-'+(1020+2*i+n),date:d,items:n+1,payment:'Paid',state:i?'Fulfilled':'Pending',amount:amount(i+n)
      })));
      if(kind==='payouts')return dateRange(range).filter((_,i)=>i%3===0).map((d,i)=>({
        id:'PAYOUT-'+(800-i),date:d,count:7+i%9,status:['INITIATED','RETRYABLE_FAILED','REVERSED'][i]||'SUCCEEDED',
        note:i===1?'Waiting for a retry':i===2?'Transfer returned':'',amount:usd(23680-i*219)
      }));
      const holds=[0,1].map(i=>({id:'HOLD-'+(100+i),date:date(day,-i),order:'ORDER-'+(1020+i),payout:'',
        status:'FUNDS_ON_HOLD',note:i?'Delivery confirmation pending':'Processing a new sale',amount:amount(i),entry:'CREDIT',type:'SALE'}));
      if(kind==='holds')return holds;
      if(kind!=='transactions')throw new Error('Unsupported sandbox report');
      const charges=read().ledger.filter(row=>row.day>=range.from&&row.day<=range.to).map((row,i)=>({
        id:'BILL-'+(i+1),type:row.label,date:row.day,entry:row.amount<0?'CREDIT':'DEBIT',status:'COMPLETED',amount:usd(Math.abs(row.amount))
      }));
      return [...charges,...holds,...dateRange(range).slice(2).map((d,i)=>({id:'SALE-'+(300+i),date:d,order:'ORDER-'+(1024+i),
        type:'SALE',status:i===0?'FUNDS_AVAILABLE':'PAYOUT',payout:i===0?'':'PAYOUT-'+(800-Math.floor(i/3)),entry:'CREDIT',amount:amount(i+2)}))]
        .sort((a,b)=>b.date.localeCompare(a.date));
    }
    const selectRows=(kind,range,query)=>rowsFor(kind,range).filter(r=>!query||[r.name,r.id,r.sku,r.order,r.payout,r.status,r.type]
      .some(v=>String(v||'').toLowerCase().includes(query.toLowerCase())));
    return {simulation,store,subscription,overview:inventory,traffic,
      async saveGoal(_seller,goal){simulation.send({type:'goal',value:goal});return {goal};},
      async funds(){
        const paid=read().ledger.filter(x=>x.day.slice(0,7)===read().day.slice(0,7)).reduce((sum,x)=>sum+x.amount,0);
        const available=543100-paid;
        return {total:usd(available+32000+2515),available:usd(available),held:usd(2515),processing:usd(32000)};
      },
      async records(kind,range,_progress,_current,query='',n=1){
        if(kind==='traffic')return traffic(range);
        const rows=selectRows(kind,range,query);
        if(kind==='payouts')return {rows};
        return {rows:rows.slice((n-1)*25,n*25),total:rows.length};
      },
      async exportAll(kind,range,_progress,current,query=''){
        if(!current())throw new Error('cancelled');
        return {rows:selectRows(kind,range,query)};
      },
      invalidate(){},refresh(){},close(){}
    };
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={create};
  else root.SandboxSellerHub={create};
})(typeof window==='undefined'?globalThis:window);
