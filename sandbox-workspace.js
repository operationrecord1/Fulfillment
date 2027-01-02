(function(){'use strict';const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));window.SandboxWorkspace={mount({container,client,onExit,initialTab='dashboard'}){let disposed=false;container.className='sandbox-workspace';container.innerHTML='<div class="sandbox-inner"><header hidden></header><section class="sandbox-card"><h2>eBay Sandbox connection</h2><span class="sandbox-state">Setup required</span><p>The website is not connected to a Sandbox seller yet. Real eBay Sandbox orders, tracking submissions and messages are unavailable until authorization is completed.</p><a href="https://developer.ebay.com/my/auth/?env=sandbox&index=0" target="_blank" rel="noopener noreferrer">Open Sandbox setup</a><p class="sandbox-small">Separate Sandbox keys, seller and buyer accounts, token storage and test data are required. Production credentials are never used by this test workspace.</p></section><section class="sandbox-card"><h2>Tracking workflow tests</h2><p>Simulated API responses run through the same tracking rules used by Orders. These tests do not contact eBay or modify an order.</p><div class="sandbox-form"><label>Scenario<select class="sandbox-scenario" aria-label="Test scenario"></select></label><button class="sandbox-run" type="button" disabled>Run test</button><button class="sandbox-all" type="button" disabled>Run all scenarios</button></div><p class="sandbox-description"></p><div class="sandbox-result" role="status">Loading test scenarios…</div><details class="sandbox-log"><summary>Test activity</summary><pre></pre></details></section><section class="sandbox-card"><h2>Customer message preview</h2><p>Use sample buyer data to check your template. No customer receives a message.</p><label>Message template<textarea class="sandbox-template" rows="4" placeholder="Hi {{buyer_name}}, your order {{order_id}}…"></textarea></label><div class="sandbox-preview" aria-label="Sample message preview">Your preview will appear here.</div><p class="sandbox-small">Sample data only. Sending and delivery-trigger automation still require a separate integration test.</p></section></div>';const $=s=>container.querySelector(s);
 const inner=$('.sandbox-inner'),cards=Array.from(inner.querySelectorAll('.sandbox-card'));const connection=cards[0];connection.dataset.sandboxPanel='connection';cards[1].dataset.sandboxPanel='tests';cards[2].dataset.sandboxPanel='tests';
 const nav=document.createElement('nav');nav.className='sandbox-tabs';nav.setAttribute('aria-label','Sandbox pages');nav.innerHTML=['dashboard','overview','orders','listings','research','messages','seller-hub','settings','tests','connection'].map(id=>'<a href="#workspace/sandbox/'+id+'" data-sandbox-tab="'+id+'">'+({dashboard:'Dashboard',overview:'Overview',research:'Research',messages:'Messages','seller-hub':'Seller Hub',settings:'Settings',orders:'Orders',listings:'Listings',tests:'Workflow Tests',connection:'Connection'}[id])+'</a>').join('');inner.querySelector('header').after(nav);
 for(const kind of ['orders','listings']){const panel=document.createElement('section');panel.className='sandbox-card sandbox-commerce';panel.dataset.sandboxPanel=kind;const names=kind==='orders'?['Product','Quantity','Order ID','Price','Profit','Order Status','Date','Platform','Item ID','Customer Name','Address','Tracking']:['Product','Item ID','Listing Status','Listed Date','Quantity','Buying Price','Selling Price','Expected Profit','Total Sold','Total Views','Total Impressions'];panel.innerHTML='<div class="sandbox-section-heading"><h2>Sandbox '+(kind==='orders'?'Orders':'Listings')+'</h2><span class="sandbox-state">Not connected</span></div><p>Only data from the authorized eBay Sandbox seller will appear here.</p><div class="sandbox-table-wrap"><table class="ebay-table"><thead><tr>'+names.map(n=>'<th scope="col">'+n+'</th>').join('')+'</tr></thead><tbody><tr><td colspan="'+names.length+'"><div class="sandbox-empty"><strong>Connect a Sandbox seller to load '+kind+'</strong><p>No Sandbox records have been loaded. Production '+kind+' are not copied here.</p><button type="button" data-open-connection>Set up connection</button></div></td></tr></tbody></table></div><p class="sandbox-small">'+(kind==='orders'?'Order edits, status sync and tracking submission will use isolated test data. Financial values stay unavailable until their API source is verified.':'Listing counts and updates must be confirmed against the Sandbox API. An empty connection is not a confirmed count of zero.')+'</p>';inner.insertBefore(panel,connection);panel.querySelector('[data-open-connection]').onclick=()=>select('connection');}
 const fixtures=window.SandboxFixtures.create();let sharedPage=null;const preview=document.createElement('section');preview.className='sandbox-shared-preview';preview.hidden=true;const previewFrame=document.createElement('iframe');previewFrame.title='Sandbox page preview';previewFrame.setAttribute('sandbox','allow-scripts allow-same-origin allow-modals allow-downloads');preview.append(previewFrame);const sharedSurface=document.createElement('div');sharedSurface.className='sandbox-shared-surface';preview.append(sharedSurface);nav.after(preview);
 const dashboard=document.createElement('section');dashboard.dataset.sandboxPanel='dashboard';nav.after(dashboard);dashboard.innerHTML='<label class="sandbox-small">Data source <select aria-label="Sandbox dashboard data source"><option value="demo">Demo simulation</option><option value="real">eBay Sandbox</option></select></label>';const actual=document.createElement('div'),demo=document.createElement('div');dashboard.append(actual,demo);actual.hidden=true;let liveOffers=null,disposeDemo=null;
 const root=container.closest('.om'),source=dashboard.querySelector('select');
 const initialChild=location.hash.split('/')[3];
 const tools=document.createElement('div');tools.className='ws-tools';
 tools.innerHTML='<label><span>Sandbox demo</span><select aria-label="Sandbox sidebar updates"><option value="daily">Daily tasks</option><option value="cases">Buyer cases</option><option value="all">All updates</option><option value="none">No updates</option><option value="real" hidden>eBay Sandbox</option></select></label>';
 const scenario=tools.querySelector('select');
 const exit=()=>onExit?.();
 const side=window.WorkspaceSidebar?.enterSandbox(root,{
  client:fixtures.client,exit,
  select:id=>{select(id);if(id==='dashboard')chooseTask(-1)},
  onTask:key=>{select('dashboard');chooseTask(key)}
 });
 let demoState,offerState,selectedScenario='daily';
 function chooseTask(key){
  if(source.value==='real')liveOffers?.choose(key);else disposeDemo?.choose(key);
 }
 function displayTasks(){
  const state=source.value==='real'?offerState:demoState;
  if(source.value==='demo'&&location.hash.startsWith('#workspace/sandbox/dashboard')){
    const route=state?.active===2?'/returns':state?.active===11?'/due-returns':'';
    const next='#workspace/sandbox/dashboard'+route;
    if(location.hash!==next)history.replaceState(history.state,'',next);
  }
  side?.update(state||{entries:[],active:-1,messageCount:0});
 }
 function mountDemo(){
  if(disposeDemo)return;
  disposeDemo=window.CommerceDashboard.mount(demo,true,null,null,info=>{demoState=info;displayTasks()});
  const demoStyle=document.createElement('style');
  demoStyle.textContent='.head>div:first-child{display:none}.head{justify-content:flex-end}';
  demo.shadowRoot.append(demoStyle);
  demo.shadowRoot.querySelector('#reset').addEventListener('click',()=>{
   selectedScenario='all';scenario.value='all';side?.expand();
  });
 }
 function mountDashboard(){
  mountDemo();
  if(!liveOffers)liveOffers=window.SandboxOffers.mount(actual,client,info=>{offerState=info;displayTasks()});
 }
 function switchSource(){
  const real=source.value==='real';
  actual.hidden=!real;demo.hidden=real;
  tools.querySelector('span').textContent=real?'Data source':'Sandbox demo';
  scenario.value=real?'real':selectedScenario;
  displayTasks();
  if(real)liveOffers?.activate();
 }
 source.onchange=switchSource;
 if(side){
  root.querySelector('.om-head').append(tools);
  mountDemo();
  disposeDemo.scenario(selectedScenario);
  scenario.onchange=()=>{
   if(scenario.value==='real')return;
   selectedScenario=scenario.value;
   source.value='demo';switchSource();disposeDemo.scenario(selectedScenario);side.expand();container.scrollTop=0;
  };
 }
const hubPanel=document.createElement('section');
 hubPanel.dataset.sandboxPanel='seller-hub';
 hubPanel.className='seller-hub sandbox-hub';
 hubPanel.hidden=true;
 nav.after(hubPanel);
 let hub=null,live=null;
 const hubLink=nav.querySelector('[data-sandbox-tab="seller-hub"]');
 function revealHub(){
   if(disposed||hubPanel.hidden||nav.scrollWidth<=nav.clientWidth)return;
   const tab=hubLink.getBoundingClientRect(),rail=nav.getBoundingClientRect();
   if(tab.left<rail.left||tab.right>rail.right)
     nav.scrollLeft+=tab.left-rail.left-(rail.width-tab.width)/2;
 }
 const tabObserver=new ResizeObserver(revealHub);
 tabObserver.observe(nav);
 function select(id,child='store'){
   if(!Array.from(nav.querySelectorAll('a')).some(a=>a.dataset.sandboxTab===id))id='dashboard';
   hub?.dispose();hub=null;hubPanel.replaceChildren();
   if(id==='dashboard')mountDashboard();
   if(id!=='seller-hub'&&!live)live=window.SandboxLive.mount({container,client});
   const shared=['overview','orders','listings','research','messages','settings'].includes(id);inner.querySelectorAll('[data-sandbox-panel]').forEach(el=>el.hidden=shared||el.dataset.sandboxPanel!==id);preview.hidden=!shared;sharedPage?.dispose?.();sharedPage=null;sharedSurface.replaceChildren();const direct=['orders','listings'].includes(id);previewFrame.hidden=direct;sharedSurface.hidden=!direct;if(direct){previewFrame.removeAttribute('src');const page=document.createElement('section');sharedSurface.append(page);sharedPage=window.EbayWorkspace.mount({container:page,client:fixtures.client,storeId:'sandbox-preview',view:id,workspace:fixtures.read(),readWorkspace:async()=>fixtures.read(),navigate:href=>{const kind=href.split('/')[1];if(['orders','listings'].includes(kind))select(kind);},onExpenses:()=>{}});}else if(shared){const hash='#workspace'+(id==='overview'?'':'/'+id);previewFrame.src='./sandbox-preview.html?embed=1&v=2'+hash;previewFrame.title='Sandbox '+id+' — shared live design';}else previewFrame.removeAttribute('src');nav.querySelectorAll('a').forEach(a=>{if(a.dataset.sandboxTab===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
   if(id==='seller-hub'){
     const tab=['store','subscriptions','reports','payments','transactions','holds'].includes(child)?child:'store';
     const base='#workspace/sandbox/seller-hub';
     const navigateWorkspace=hash=>{
       if(hash===base||hash.startsWith(base+'/'))history.replaceState(history.state,'',hash);
     };
     navigateWorkspace(base+(tab==='store'?'':'/'+tab));
     hub=window.SellerHub.mountSandbox({page:hubPanel,tab,navigateWorkspace});
     revealHub();
   }else history.replaceState(history.state,'','#workspace/sandbox/'+id);
   if(id==='dashboard'&&source.value==='real')liveOffers.activate();
   if(id==='dashboard'&&['returns','return-requests','due-returns'].includes(child))chooseTask(child==='due-returns'?11:2);
   side?.activate(id);container.scrollTop=0;
 }
 sharedSurface.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const href=a.getAttribute('href')||'';if(href==='#connect-ebay'){e.preventDefault();e.stopPropagation();select('connection');return;}if(href.startsWith('#workspace')){e.preventDefault();e.stopPropagation();if(href==='#workspace/orders'||href==='#workspace/listings'){select(href.split('/')[1]);return;}sharedPage?.dispose?.();sharedPage=null;sharedSurface.replaceChildren();sharedSurface.hidden=true;previewFrame.hidden=false;previewFrame.src='./sandbox-preview.html?embed=1&v=2'+href;}},true);
 nav.onclick=e=>{const a=e.target.closest('[data-sandbox-tab]');if(!a||e.ctrlKey||e.metaKey)return;e.preventDefault();select(a.dataset.sandboxTab);if(a.dataset.sandboxTab==='dashboard')chooseTask(-1);};select(initialTab,initialChild);const sample={id:'TEST-ORDER-001',data:{buyer:{username:'TESTUSER_buyer'},fulfillmentStartInstructions:[{shippingStep:{shipTo:{fullName:'Sample Buyer'}}}],lineItems:[{title:'Sample product'}]}};$('.sandbox-template').oninput=e=>{$('.sandbox-preview').textContent=window.OrderActions.preview(e.target.value,sample)||'Your preview will appear here.';};import('./sandbox-scenarios.mjs').then(module=>{if(disposed)return;$('.sandbox-scenario').innerHTML=module.scenarios.map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join('');const describe=()=>{$('.sandbox-description').textContent=module.scenarios.find(s=>s[0]===$('.sandbox-scenario').value)[2];};$('.sandbox-scenario').onchange=describe;describe();$('.sandbox-result').textContent='Ready. Simulation mode — no eBay requests.';$('.sandbox-run').disabled=$('.sandbox-all').disabled=false;async function run(all){$('.sandbox-run').disabled=$('.sandbox-all').disabled=true;$('.sandbox-result').textContent='Running simulated checks…';let results=[];try{for(const scenario of module.scenarios.filter(s=>all||s[0]===$('.sandbox-scenario').value)){const r=await module.runScenario(scenario[0]);results.push({name:scenario[1],...r});}if(disposed)return;$('.sandbox-result').textContent=results.map(r=>(r.passed?'PASS':'FAIL')+' — '+r.name+': '+r.message).join('\n');$('.sandbox-log pre').textContent=results.map(r=>r.name+'\n'+r.events.join('\n')).join('\n\n');}catch(e){if(!disposed)$('.sandbox-result').textContent='Test failed: '+e.message;}finally{if(!disposed)$('.sandbox-run').disabled=$('.sandbox-all').disabled=false;}}$('.sandbox-run').onclick=()=>run(false);$('.sandbox-all').onclick=()=>run(true);}).catch(()=>{if(!disposed)$('.sandbox-result').textContent='Test module could not load. Reload to retry.';});return {dispose(){disposed=true;tabObserver.disconnect();tools.remove();side?.dispose();hub?.dispose();sharedPage?.dispose?.();disposeDemo?.();liveOffers?.dispose();live?.dispose();container.remove();}};}};})();
