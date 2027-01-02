(function(){'use strict';
window.SandboxOffers={mount(container,client,onState){
 const root=container.attachShadow({mode:'open'}),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 root.innerHTML=`<style>:host{display:block;color:#263337;font:14px/1.5 Inter,Arial,sans-serif}[hidden]{display:none!important}*{box-sizing:border-box}h2,p{margin:0}h2{font-size:22px;letter-spacing:-.5px}header{display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #e2e5ed;padding:18px 0}small{color:#657084;display:block;margin-top:5px}button,a{font:inherit;color:inherit;background:white;border:1px solid #dfe4ed;border-radius:8px;padding:10px 16px;cursor:pointer;text-decoration:none}button:hover,a:hover{border-color:#a4b5eb;background:#f6f8fc}button:focus-visible,a:focus-visible{outline:2px solid #304ed7}button:disabled{opacity:.6;cursor:default}.card{display:flex;align-items:center;gap:36px;margin:20px 0;padding:20px;min-width:280px;text-align:left}.card strong{font-size:26px;margin-left:auto}.actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.status{padding:14px 0;font-size:13px;color:#657084}.error{color:#9d3038}iframe{display:block;width:100%;min-height:780px;border:0;border-radius:12px;background:#f6f7fa}#back{margin:16px 0}#empty{padding:24px 0}@media(max-width:600px){header{align-items:start;flex-direction:column}.card{width:100%;min-width:0}}</style>
 <header><div><h2>Sandbox dashboard</h2><small id="seller">eBay Sandbox · Checking seller…</small></div><div class="actions"><button id="refresh">Refresh offers</button><a href="#workspace/sandbox/connection">Connection</a></div></header>
 <p class="status" id="status" role="status"></p><button class="card" id="card" hidden><span><b>Offers from Buyer</b><small>Real eBay Sandbox offers</small></span><strong id="count"></strong><span>›</span></button>
 <p id="empty" hidden>No active buyer offers returned by eBay Sandbox.</p><button id="back" hidden>← Sandbox dashboard</button><div id="desk"></div>`;
 const $=s=>root.querySelector(s);let partial=false,rows=[],selected=null,opened=false,busy=false,sending=false,outcome=null,disposed=false,stamp=0,username='',timer,frame,observer;
 async function call(body){
  const {data,error}=await client.functions.invoke('ebay-sandbox',{body});
  if(error){let detail;try{detail=await error.context.json()}catch{}throw Error(detail?.error||'eBay Sandbox offers could not be loaded.');}
  if(data?.error||data?.environment!=='sandbox')throw Error(data?.error||'Sandbox response was not verified.');return data;
 }
 function show(){
  if(disposed)return;
  onState?.({entries:rows.length&&!rows.some(r=>r.error)?[{key:8,route:'buyer-offers',count:rows.length,partial}]:[],active:opened?8:-1,messageCount:0});
  const display=outcome?[outcome,...rows.filter(r=>r.id!==outcome.id)]:rows;
  $('#card').hidden=opened||!rows.length;$('#empty').hidden=rows.length>0||busy||opened&&!!outcome;$('#count').textContent=rows.length;
  $('#back').hidden=!opened;$('#desk').hidden=!opened||!display.length;
  if(!opened||!display.length)return;
  const row=display.find(r=>r.id===selected)||display[0];selected=row.id;
  const update=()=>frame.contentWindow.showStore?.(display,selected,{store:'sandbox:'+username,environment:'sandbox',readOnly:false,
   select:id=>{outcome=null;selected=id;show();void sync(true)},
   async send(id,decision,counter){
    const r=rows.find(x=>x.id===id);if(!r||r!==row||sending||disposed||r.error||!r.checked)throw Error('Offer changed. Refresh first.');sending=true;
    try{const d=await call({action:'offer_respond',item_id:r.item,offer_id:id,decision,counter,expected_price:Math.round(Number(r.price)*100),quantity:r.qty,confirm:true});if(d.confirmed!==true||d.offer?.id!==id||d.offer.item!==r.item)throw Error('Offer response is not confirmed. Refresh history before retrying.');outcome={...d.offer,offset:SourcefyOfferClock.serverOffset(d.now)};rows=rows.filter(x=>x.id!==id);return d;}
    finally{sending=false}
   },
   done(id,decision,confirmedResponse){if(disposed||outcome?.id!==id)return;outcome.confirmedResponse=confirmedResponse;selected=id;show();$('#status').textContent='eBay Sandbox confirmed '+outcome.status+' · Offer '+id;}
  });
  // A fast detail response can arrive before the iframe finishes loading.
  // Re-read the latest selected row at load instead of closing over its initial shell.
  if(!frame){frame=document.createElement('iframe');frame.title='Real eBay Sandbox buyer offers';frame.src='./offer-desk-v7.html?v=30&live&sandboxApi';frame.onload=()=>{if(disposed)return;show();observer=new ResizeObserver(()=>{frame.style.height=(frame.contentDocument.body.offsetHeight+72)+'px'});observer.observe(frame.contentDocument.body)};$('#desk').append(frame);}else update();
 }
 async function sync(force=false){
  if(busy||sending||disposed||!client||frame?.contentDocument?.querySelector('dialog[open],html[data-editing-costs],html[data-responding]'))return;if(!force&&Date.now()-stamp<60000)return;
  busy=true;$('#refresh').disabled=true;$('#status').classList.remove('error');$('#status').textContent='Checking eBay Sandbox…';
  try{
   const current=opened?(rows.find(r=>r.id===selected)||rows[0])?.item:null;
   const d=await call({action:'offers',...(current?{item_id:current}:{})});if(disposed)return;if(!Array.isArray(d.rows))throw Error('Offer list unavailable');
   const offset=SourcefyOfferClock.serverOffset(d.now);
   partial=!!d.partial;rows=d.rows.map(r=>({...rows.find(old=>old.id===r.id),...r,message:r.message,offset,error:false}));username=d.username;stamp=Date.now();$('#empty').textContent='No active buyer offers returned by eBay Sandbox.';
   if(outcome&&selected===outcome.id){const h=await call({action:'offer_history',item_id:outcome.item,offer_id:outcome.id});if(outcome&&h.offer?.id===outcome.id)outcome={...h.offer,confirmedResponse:outcome.confirmedResponse,offset:SourcefyOfferClock.serverOffset(h.now)};}
   $('#seller').textContent='Connected seller: '+username;
   $('#status').textContent=(d.partial?'First 500 offer groups · ':'')+'Checked '+new Date(d.checked_at).toLocaleTimeString()+' · Updates every 60 seconds while this page is visible.';
  }catch(e){if(!disposed){$('#status').classList.add('error');$('#status').textContent=e.message+(rows.length?' Previous results retained; these may be outdated.':'');for(const r of rows)r.error=true;$('#empty').textContent='Offer count unavailable. Check the Sandbox connection.';}}
  finally{busy=false;if(!disposed){$('#refresh').disabled=false;show();}}
 }
 $('#card').onclick=()=>{selected=rows[0]?.id||null;opened=true;show();void sync(true)};
 $('#back').onclick=()=>{opened=false;outcome=null;show()};$('#refresh').onclick=()=>sync(true);
 const visible=()=>!document.hidden&&!container.hidden&&!container.closest('[data-sandbox-panel]').hidden;
 timer=setInterval(()=>{if(visible())void sync()},15000);
 return {choose(key){if(key===8&&!opened&&rows.length)$('#card').click();else if(key===-1&&opened)$('#back').click()},activate(){if(visible())void sync()},dispose(){disposed=true;clearInterval(timer);observer?.disconnect();frame?.remove();}};
}};
})();
