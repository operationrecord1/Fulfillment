(function(root){'use strict';
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n/100);
const num=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n);

const definitions=[['count','Total Orders','eBay orders · selected period'],['revenue','Gross Revenue','Recorded earnings'],['cost','Product Cost','Recorded purchases'],['gross','Gross Profit','Before expenses & tax'],['net','Net Profit','After expenses & tax'],['tax','Tax','Calculated liability'],['expense','Expense','Recorded expenses'],['avgOrder','Average Order Value','Net eBay earnings per order'],['avgProfit','Average Profit per Order','Gross profit per order'],['margin','Average Profit Margin','Recorded order groups'],['avgDaily','Average Daily Orders','Pacific calendar days · including zero-order days']];
// Aggregate all period orders on the server; only expenses/settings come from Dashboard.
function summarize(data,year,month,metrics){
 if(!metrics||metrics.year!==year||metrics.month!==month)return null;
 const days=metrics.days||[],expenses=(data.expenses||[]).filter(e=>Number(e.date?.slice(0,4))===year&&(!month||Number(e.date.slice(5,7))===month));
 const sum=k=>days.reduce((n,d)=>n+Number(d[k]||0),0),rate=Number(data.options?.tax_percentage??15),taxRate=Number.isFinite(rate)?Math.max(0,rate):15;
 const expense=expenses.reduce((n,e)=>n+root.OrderCore.cents(e.amount),0),gross=sum('gross'),count=sum('count'),revenue=sum('revenue'),marginCount=sum('margin_count');
 const tax=Math.round(Math.max(0,gross-expense)*taxRate/100);
 const a={count,revenue,processedRevenue:sum('processed_revenue'),unprocessedRevenue:sum('unprocessed_revenue'),baseCost:sum('cost'),cost:sum('cost')+sum('shipping')+sum('additional'),shipping:sum('shipping'),additional:sum('additional'),gross,expense,tax,net:gross-expense-tax,margin:marginCount?sum('margin_sum')/marginCount:0,marginCount,avgOrder:count?Math.round(revenue/count):0,avgProfit:count?Math.round(gross/count):0,pendingEarnings:sum('pending_earnings'),pendingCost:sum('pending_cost'),profitCount:sum('profit_count'),grossCostCount:sum('gross_cost_count'),grossPendingCost:sum('gross_pending_cost'),sizes:['Small','Medium','Large'].map((name,index)=>{const s=(metrics.sizes||[]).find(x=>x.index===index);return {name,count:Number(s?.count||0),profit:Number(s?.profit||0)};})};
 if(!month)a.taxableAmount=Math.max(0,gross-expense);
 const points=Array.from({length:month?new Date(Date.UTC(year,month,0)).getUTCDate():12},(_,i)=>{
 const selected=days.filter(d=>month?Number(d.metric_date.slice(8,10))===i+1:Number(d.metric_date.slice(5,7))===i+1),profit=selected.reduce((n,d)=>n+Number(d.gross||0),0),orders=selected.reduce((n,d)=>n+Number(d.count||0),0);
 const cost=month?0:expenses.filter(e=>Number(e.date.slice(5,7))===i+1).reduce((n,e)=>n+root.OrderCore.cents(e.amount),0);
 return {index:i,label:month?String(i+1):months[i].slice(0,3),full:month?(i+1)+' '+months[month-1]+' '+year:months[i]+' '+year,value:month?profit:profit-cost-Math.round(Math.max(0,profit-cost)*taxRate/100),count:orders};
 });
 return {a,points,expenses,taxRate};
}

function orderCountRows({a,points},year,month){
 if(month)return [['Orders',num(a.count)],['Period',months[month-1]+' '+year]];
 return points.filter(p=>p.count>0).map(p=>[p.full,num(p.count)]).concat([['Total Orders',num(a.count)]]);
}

function financialDetailRows(key,{a},year,month){
 const periodLabel=month?months[month-1]+' '+year:'Report of '+year;
 if(key==='revenue')return [['Period',periodLabel],['Processed Order Earnings',money(a.processedRevenue)],['Unprocessed Order Earnings',money(a.unprocessedRevenue)],['Orders Awaiting Earnings',num(a.pendingEarnings)],['Total Gross Revenue',money(a.revenue)]];
 if(key==='cost')return [['Period',periodLabel],['Buying Price',money(a.baseCost)],['Shipping Cost',money(a.shipping)],['Additional Cost',money(a.additional)],['Total Buying Cost',money(a.cost)],['Orders Awaiting Buying Price',num(a.pendingCost)]];
 if(key==='gross')return [['Period',periodLabel],['Orders with Buying Price',num(a.grossCostCount)],['Orders Awaiting Buying Price',num(a.grossPendingCost)],['Total Gross Profit',money(a.gross)]];
 return null;
}

function mount(host,{initial,read,onPeriod,onExpenses}){const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'}).formatToParts(new Date()),currentYear=Number(today.find(p=>p.type==='year').value);let year=currentYear,month=Number(today.find(p=>p.type==='month').value),disposed=false,request=0,busy=false,signature='',imported=null;const cache=new Map();if(initial)cache.set(initial.year,initial);
 const periodKey='fulfillment-orders-period';try{const saved=JSON.parse(root.localStorage.getItem(periodKey)||'null');if(saved&&Number.isInteger(saved.year)&&saved.year>=2000&&saved.year<=currentYear&&Number.isInteger(saved.month)&&saved.month>=0&&saved.month<=12){year=saved.year;month=saved.month;}}catch{}
 host.dataset.loading='true';host.setAttribute('aria-busy','true');
 host.innerHTML='<div class="orders-overview-head"><div><span>PERFORMANCE OVERVIEW</span><h2>Your month, at a glance.</h2></div><p class="orders-period-caption"></p></div><div class="orders-kpi-scroll" tabindex="0" role="region" aria-label="Order metrics"><div class="overview-kpis om-kpis"><article class="om-period-card om-kpi" data-kpi="period" data-metric="period"></article>'+definitions.map(([k,title,note])=>'<article class="overview-kpi om-kpi" data-kpi="'+k+'" data-metric="'+k+'"><div class="om-kpi-title"><button type="button" class="om-kpi-icon" aria-label="Show '+title+' details" aria-haspopup="dialog" aria-expanded="false">'+root.DashboardKpiIcon(k)+'</button><span>'+title+'</span></div><strong>—</strong><small hidden>'+note+'</small></article>').join('')+'</div></div><div class="orders-chart-scroll" tabindex="0" role="region" aria-label="Order charts"><div class="overview-charts om-charts"><section class="om-panel"><h2>Order Size Distribution</h2><p>Small &lt; $12 · Medium $12–$30 · Large ≥ $30</p><div class="om-chart orders-size-chart"></div><div class="om-performance-legend overview-size-legend"></div></section><section class="om-panel"><h2>Profit &amp; Loss Breakdown</h2><p class="orders-profit-caption"></p><div class="om-chart orders-profit-chart"></div><div class="om-performance-legend overview-profit-legend"></div></section><section class="om-panel overview-trend"><h2>Daily Profit Analysis</h2><p class="overview-trend-caption"></p><div class="om-chart-scroll overview-trend-chart" tabindex="0" aria-label="Profit and loss chart"></div></section></div></div><p class="orders-data-basis">Total orders and size distribution use eBay orders in Pacific time (PST/PDT). Size uses the eBay order total. Average order value uses net eBay order earnings. Average daily orders includes all elapsed Pacific calendar days. Financial cards use saved order earnings and costs; expenses and tax use Dashboard settings.</p><p class="orders-overview-notice" role="status"></p>';
 const $=s=>host.querySelector(s);
 const period=$('[data-metric="period"]');period.innerHTML='<button type="button" class="orders-period-trigger" aria-label="Choose order period" aria-haspopup="dialog" aria-expanded="false"><span></span><svg class="orders-period-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg></button><div class="orders-period-popup" role="dialog" aria-label="Choose order period" hidden><div class="orders-picker-head"><span class="orders-picker-year-label">Year</span><button type="button" class="orders-picker-year" aria-expanded="false"></button></div><div class="orders-picker-body"><div class="orders-picker-months">'+months.map((m,i)=>'<button type="button" data-month="'+(i+1)+'">'+m+'</button>').join('')+'</div><div class="orders-picker-years" aria-label="Choose year" hidden></div></div><button type="button" class="orders-picker-full">View full year</button></div>';
 const trigger=$('.orders-period-trigger'),popup=$('.orders-period-popup'),yearButton=$('.orders-picker-year'),yearList=$('.orders-picker-years'),monthList=$('.orders-picker-months');
 const insights=root.DashboardInsights.bind(host.closest('.om')?.parentElement||host,{bounds:$('.orders-kpi-scroll'),scroller:host.closest('.commerce-orders')});
 if(onExpenses){const expenseButton=document.createElement('button');expenseButton.type='button';expenseButton.className='orders-add-expense';expenseButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add Expense';expenseButton.onclick=async()=>{expenseButton.disabled=true;try{await onExpenses({year,month},refresh);}catch{$('.orders-overview-notice').textContent='Could not open expenses. Please try again.';}finally{expenseButton.disabled=false;}};$('[data-metric=expense]').append(expenseButton);}
 let dailyPoints=[],dailyYearly=false,dailyKey='';
 function drawDaily(){const el=$('.overview-trend-chart');if(disposed||!el.clientWidth)return;const width=el.clientWidth,key=JSON.stringify([width,dailyYearly,dailyPoints]);if(key===dailyKey)return;dailyKey=key;const insideAmounts=!dailyYearly&&dailyPoints.some(p=>Math.abs(p.value)>=100000);const layout=root.OrderCharts.profitLayout(dailyPoints,width,{horizontalLoss:dailyYearly,yearly:dailyYearly,compactScroll:root.innerWidth<1400});el.innerHTML=uniqueChart(root.OrderCharts.profitChart(dailyPoints,dailyYearly,width,{layout,insideAmounts,showAmounts:true}).replace(/Gross profit:/g,dailyYearly?'Net profit:':'Gross profit:').replace('Monthly gross profit and loss','Monthly net profit and loss'));el.querySelector('svg').style.minWidth=width+'px';el.dataset.scrollable=String(width>el.clientWidth);}
 function uniqueChart(html){return html.replace(/id="([^"]+)"/g,'id="orders-$1"').replace(/url\(#([^)]*)\)/g,'url(#orders-$1)');}
 function fitTitles(){for(const el of host.querySelectorAll('.om-kpi-title>span')){el.style.fontSize='13px';if(el.scrollWidth>el.clientWidth)el.style.fontSize=Math.max(10,13*el.clientWidth/el.scrollWidth)+'px';}}
 const chartResize=new ResizeObserver(()=>{drawDaily();fitTitles();});chartResize.observe($('.overview-charts'));chartResize.observe($('.overview-kpis'));
 function metricDetails(key,summary){
  if(!summary)return '<p>Loading selected period…</p>';
  const {a,expenses,taxRate}=summary;
  const items=financialDetailRows(key,summary,year,month)||{count:orderCountRows(summary,year,month),margin:[['Orders with Calculated Margin',num(a.marginCount)],['Average Profit Margin',num(a.margin)+'%']],avgDaily:[['Orders',num(a.count)],['Elapsed Calendar Days',num(imported.elapsedDays)],['Average Daily Orders',num(imported.averageDaily)]]}[key];
  return items?'<dl class="om-detail-pairs">'+items.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>':root.DashboardInsights.details(key,a,[],expenses,false,taxRate);
 }
 function showMetricDetails(key,title,summary,update=false){
  const card=$('[data-metric="'+key+'"]'),button=card.querySelector('button'),options=key==='revenue'||key==='cost'||key==='gross'?{compactRows:true}:undefined;
  insights[update?'update':'open'](button,title,key==='count'&&month===0?null:card.querySelector('strong').textContent,metricDetails(key,summary),options);
 }
 function refreshFinancialDetails(summary){for(const [key,title] of definitions)if(key==='revenue'||key==='cost'||key==='gross')showMetricDetails(key,title,summary,true);}
 for(const [key,title] of definitions){const card=$('[data-metric="'+key+'"]'),button=card.querySelector('button');button.onclick=()=>{const data=cache.get(year),summary=data&&summarize(data,year,month,imported?.metrics);showMetricDetails(key,title,summary);};}

 popup.setAttribute("popover","manual");popup.style.margin="0";
 let choosingYear=false;
 function syncPicker(){trigger.querySelector('span').textContent=month?months[month-1]+' '+year:'Report of '+year;yearButton.innerHTML='<span>'+year+'</span><svg class="orders-period-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg>'; monthList.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.month)===month));$('.orders-picker-full').setAttribute('aria-pressed',month===0);$('.orders-overview-head h2').textContent=month?'Your month, at a glance.':'Your year, at a glance.';}
 function showMonths(){choosingYear=false;yearList.hidden=true;monthList.hidden=false;yearButton.setAttribute('aria-expanded','false');}
 function closePicker(focus=false){if(popup.matches(":popover-open"))popup.hidePopover();popup.hidden=true;trigger.setAttribute('aria-expanded','false');showMonths();if(focus)trigger.focus();}
 function positionPicker(){const r=trigger.getBoundingClientRect(),height=Math.min(300,root.innerHeight-24),width=Math.min(288,root.innerWidth-24);popup.style.width=width+'px';popup.style.height=height+'px';popup.style.left=Math.max(12,Math.min(r.left+(r.width-width)/2,root.innerWidth-width-12))+'px';popup.style.top=Math.max(12,r.bottom+height+8<=root.innerHeight?r.bottom+8:r.top-height-8)+'px';}
 trigger.onclick=()=>{if(!popup.hidden){closePicker();return}showMonths();syncPicker();popup.hidden=false;popup.showPopover();trigger.setAttribute('aria-expanded','true');positionPicker();yearButton.focus();};
 yearButton.onclick=()=>{if(choosingYear){showMonths();return}choosingYear=true;monthList.hidden=true;yearList.hidden=false;yearButton.setAttribute('aria-expanded','true');yearList.innerHTML=Array.from({length:Math.max(currentYear,year)-2000+1},(_,i)=>Math.max(currentYear,year)-i).map(y=>'<button type="button" data-year="'+y+'" aria-pressed="'+(y===year)+'">'+y+'</button>').join('');const selected=yearList.querySelector('[aria-pressed="true"]');yearList.scrollTop=Math.max(0,selected.offsetTop-yearList.offsetTop-50);selected.focus({preventScroll:true});};
 popup.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.month){month=Number(b.dataset.month);closePicker(true);change()}else if(b.dataset.year){year=Number(b.dataset.year);showMonths();syncPicker();yearButton.focus();change()}else if(b.matches('.orders-picker-full')){month=0;closePicker(true);change()}else if(b.matches('.orders-picker-close'))closePicker(true);};
 function outside(e){if(!popup.hidden&&!popup.contains(e.target)&&!trigger.contains(e.target))closePicker();}
 function keyboard(e){if(popup.hidden)return;if(e.key==='Escape'){e.preventDefault();if(choosingYear){showMonths();yearButton.focus()}else closePicker(true)}if(e.key==='Tab'){const controls=[...popup.querySelectorAll('button')].filter(b=>b.getClientRects().length),first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}
 function reposition(e){if(!popup.hidden&&!popup.contains(e.target))positionPicker();}
 document.addEventListener('pointerdown',outside);popup.addEventListener('keydown',keyboard);root.addEventListener('resize',reposition);document.addEventListener('scroll',reposition,true);
 // Embedded order previews don't own the surrounding workspace header.
 const page=host.closest('.workspace-shell > .commerce-orders');
 const header=page?.parentElement.querySelector(':scope > .om-head');
 let summaryToggle;
 if(header){
  host.id='orders-summary';
  summaryToggle=document.createElement('button');
  summaryToggle.type='button';
  summaryToggle.className='orders-summary-toggle';
  summaryToggle.setAttribute('aria-controls',host.id);
  summaryToggle.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v15a2 2 0 0 0 2 2h16M9 16v-5m5 5V4m5 12V8"/></svg><span></span>';
  const label=summaryToggle.querySelector('span');
  function updateSummaryToggle(){
   const text=host.hidden?'Show Summary':'Hide Summary';
   label.textContent=text;
   summaryToggle.title=text;
   summaryToggle.setAttribute('aria-label',text);
   summaryToggle.setAttribute('aria-expanded',String(!host.hidden));
  }
  summaryToggle.onclick=()=>{
   const top=host.hidden?0:Math.max(0,page.scrollTop-host.offsetHeight);
   closePicker();
   insights.close();
   host.hidden=!host.hidden;
   page.scrollTop=top;
   updateSummaryToggle();
  };
  updateSummaryToggle();
  header.insertBefore(summaryToggle,header.querySelector('.om-report-nav'));
 }
 function paint(){syncPicker();const data=cache.get(year);const loading=!data||!imported?.metrics||imported.metrics.year!==year||imported.metrics.month!==month;host.dataset.loading=String(loading);host.setAttribute('aria-busy',String(loading));const caption=month?months[month-1]+' '+year:'Report of '+year;$('.orders-period-caption').textContent=caption;paintImported();if(loading){signature='';host.querySelectorAll('.overview-kpi:not([data-metric="count"]):not([data-metric="avgDaily"]) strong').forEach(el=>el.textContent='—');for(const selector of ['.orders-size-chart','.orders-profit-chart','.overview-trend-chart'])$(selector).textContent='Loading selected year…';refreshFinancialDetails(null);return;}
 const summary=summarize(data,year,month,imported.metrics),{a,points}=summary;$('.orders-overview-notice').textContent=a.count>a.profitCount?(a.count-a.profitCount)+' orders are awaiting earnings or buying price. Their profit is not included yet.':'';const key=JSON.stringify([year,month,a,points,imported]);if(key===signature)return;signature=key;
 for(const [k] of definitions){if(['count','avgDaily'].includes(k))continue;const el=$('[data-metric="'+k+'"] strong');el.textContent=k==='margin'?num(a[k])+'%':k==='count'?num(a[k]):k==='avgDaily'?num(root.DashboardSession.averageDaily(a[k])):money(a[k]);el.classList.toggle('negative',a[k]<0);}
 const distribution=imported?{...a,count:imported.count,sizes:a.sizes.map((g,i)=>({...g,count:imported.sizes[i]||0}))}:null;
 $('.orders-size-chart').innerHTML=distribution?uniqueChart(root.OrderCharts.roundChart(distribution,true)):'Loading eBay order distribution…';
 $('.overview-size-legend').innerHTML=distribution?root.DashboardInsights.progress(distribution,false):'';
 $('.orders-profit-chart').innerHTML=uniqueChart(root.OrderCharts.roundChart(a,false));
 $('.overview-profit-legend').innerHTML=root.DashboardInsights.progress(a,true);
 $('.orders-profit-caption').textContent='Gross Profit: '+money(a.gross);
 $('.orders-profit-caption').classList.toggle('negative',a.gross<0);
 dailyPoints=points;dailyYearly=!month;
 $('.overview-trend h2').textContent=month?'Daily Profit Analysis':'Yearly Profit Analysis';
 $('.overview-trend-caption').textContent=month?'All Calendar Days · '+caption:'January–December '+year+' · Monthly Net Profit';
 drawDaily();fitTitles();refreshFinancialDetails(summary);
 }
 function paintImported(){
 $('[data-metric="count"] strong').textContent=imported?num(imported.count):'—';
 $('[data-metric="avgDaily"] strong').textContent=imported?num(imported.averageDaily):'—';
 $('[data-metric="avgDaily"] small').textContent=imported?imported.elapsedDays+' Pacific calendar days · includes zero-order days':'Pacific calendar days · includes zero-order days';
 }
 async function refresh(){if(disposed||busy)return;busy=true;const ticket=++request,requestedYear=year;try{const data=await read(requestedYear);if(disposed||ticket!==request)return;cache.set(requestedYear,data);$('.orders-overview-notice').textContent='';paint();}catch{if(!disposed&&ticket===request)$('.orders-overview-notice').textContent='Could not refresh performance. Showing the last available records.';}finally{busy=false;if(!disposed&&requestedYear!==year)refresh();}}
 function change(){try{root.localStorage.setItem(periodKey,JSON.stringify({year,month}));}catch{}insights.close();dailyKey='';imported=null;signature='';paint();onPeriod();refresh();}
 paint();if(!cache.has(year))refresh();return {setImported(value){imported=value;paint();},period:()=>({year,month}),refresh,dispose(){disposed=true;request++;summaryToggle?.remove();chartResize.disconnect();insights.destroy();document.removeEventListener('pointerdown',outside);root.removeEventListener('resize',reposition);document.removeEventListener('scroll',reposition,true);closePicker();}};
}
root.OrdersOverview={mount,summarize};if(typeof module!=='undefined')module.exports={summarize,orderCountRows,financialDetailRows};
})(typeof window==='undefined'?globalThis:window);
