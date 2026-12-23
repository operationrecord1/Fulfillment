(async function(){'use strict';
// This document never receives a real Supabase client or credentials.
const source=await (await fetch('./index.html',{cache:'no-cache'})).text(),doc=new DOMParser().parseFromString(source,'text/html');
for(const e of doc.querySelectorAll('link[rel=stylesheet],style'))document.head.append(e.cloneNode());
for(const e of doc.querySelectorAll('script[src]')){const src=e.getAttribute('src');if(/^https?:/.test(src)||src.startsWith('public-site'))continue;await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Could not load '+src));document.head.append(s)});}
document.body.classList.add('order-workspace');const embedded=new URLSearchParams(location.search).has('embed');const style=document.createElement('style');style.textContent='.om>.workspace-sidebar,.om .om-head,.om-profile,.workspace-primary-nav{display:none!important}.om{--workspace-sidebar-width:0px!important;--sidebar-width:0px!important;padding-left:0!important}.om .ebay-workspace,.om .workspace-utility,.om .om-main,.om .om-settings-page{margin:0!important;inset:0!important;padding-top:20px!important;height:100vh!important}.om .commerce-dashboard{padding-top:20px!important}.om{grid-template-columns:1fr!important}.om.workspace-shell .ebay-workspace,.om.workspace-shell .workspace-utility,.om.workspace-shell .om-main,.om.workspace-shell .om-settings-page{left:0!important;width:100%!important;max-width:none!important}.om.workspace-shell .sandbox-workspace{left:0!important}.sandbox-preview-note{position:fixed;bottom:8px;right:16px;z-index:10000;background:#fff4d7;padding:6px 10px;font:12px Arial;border-radius:4px}';if(embedded)document.head.append(style);
const {client}=window.SandboxFixtures.create();
// Same Dashboard renderer, forced to fixtures; never instantiate its production data path.
const original=window.CommerceDashboard.mount;window.CommerceDashboard.mount=(host)=>original(host,true);

await window.FulfillmentDashboard.mount({client,profile:{role:'staff',store_id:'sandbox-preview'},user:{id:'sandbox-preview',email:'preview@example.invalid'},logout:async()=>{}});
document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&/^https?:/.test(a.href)&&!a.href.startsWith(location.origin)){e.preventDefault();}},true);
})().catch(e=>{document.getElementById('info-article').textContent='Sandbox preview could not load: '+e.message;console.error(e)});
