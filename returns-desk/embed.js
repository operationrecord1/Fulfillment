'use strict';
// Embed a single desk in the dashboard's shadow root. Data is passed in memory
// after the same-origin page loads, never in query parameters or postMessage.
window.SourcefyReturnDesk=(()=>{
  const frames=new WeakMap();
  function release(root){
    const old=frames.get(root);
    if(!old)return;
    old.disconnect();
    frames.delete(root);
    delete root.host.dataset.returnPage;
  }
  function mount(root,options){
    const {mode,key,name,report,back,initial}=options;
    const section=key===11?'due':'returns';
    root.querySelector('.split').hidden=true;
    const instance=mode+'-'+key;
    const current=frames.get(root);
    if(current?.instance===instance){current.show(options);return}
    release(root);
    root.host.dataset.returnPage='true';
    const frame=document.createElement('iframe');
    frame.id='returnDesk';
    frame.title=(mode==='sandbox'?'Sandbox · ':'')+name;
    frame.style.cssText='display:block;width:100%;height:600px;min-width:0;border:0;background:white';
    const scroller=root.host.closest('.sandbox-workspace')||root.host;
    const lifetime=new AbortController();
    let resize,layout,job=0,ready=false,payload=options;
    const show=next=>{
      payload=next;
      if(ready&&mode==='live')frame.contentWindow.showReturns?.(payload);
    };
    function fit(){
      job=0;
      if(!frame.isConnected||!frame.clientWidth)return;
      const doc=frame.contentDocument,body=doc?.body;
      if(!body||!body.offsetHeight)return;
      const height=Math.ceil(body.getBoundingClientRect().height);
      if(frame.style.height!==height+'px')frame.style.height=height+'px';
      // Keep the sheet centered in the visible part of a long, scrolling page.
      const rect=frame.getBoundingClientRect();
      const bounds=scroller.getBoundingClientRect();
      const bar=root.host.closest('.om')?.querySelector('.om-head')?.getBoundingClientRect();
      const top=Math.max(0,Math.ceil(Math.max(bounds.top,bar?.bottom||0)-rect.top));
      const bottom=Math.max(0,Math.ceil(rect.bottom-Math.min(innerHeight,bounds.bottom)));
      const vars=doc.documentElement.style;
      vars.setProperty('--clip-top',top+'px');
      vars.setProperty('--clip-bottom',bottom+'px');
      vars.setProperty('--visible-space',Math.max(170,height-top-bottom-26)+'px');
    }
    function schedule(){if(!job)job=requestAnimationFrame(fit)}
    const disconnect=()=>{
      lifetime.abort();
      cancelAnimationFrame(job);
      resize?.disconnect();layout?.disconnect();
      frame.remove();
    };
    frames.set(root,{instance,show,disconnect});
    frame.returnToTop=()=>{scroller.scrollTop=0;schedule()};
    frame.backToDashboard=back;
    if(mode==='sandbox')frame.reportReturns=(count,group,active)=>{
      if(!lifetime.signal.aborted&&frame.isConnected)report?.(count,group,active);
    };
    frame.addEventListener('load',()=>{
      if(!frame.isConnected||!frame.contentDocument?.body)return;
      ready=true;show(payload);
      resize=new ResizeObserver(schedule);
      resize.observe(frame.contentDocument.body);
      resize.observe(scroller);
      layout=new MutationObserver(schedule);
      const sheet=frame.contentDocument.querySelector('#sheet');
      if(sheet)layout.observe(sheet,{attributes:true,attributeFilter:['open']});
      for(const [node,event] of [[scroller,'scroll'],[window,'resize'],[window,'scroll']])
        node.addEventListener(event,schedule,{signal:lifetime.signal,passive:true});
      fit();
    },{once:true,signal:lifetime.signal});
    const params=new URLSearchParams({v:'3.2',section});
    if(mode==='sandbox'){
      params.set('queue',initial.group);
      if(initial.active)params.set('case',initial.active);
    }
    frame.src='./returns-desk/'+(mode==='live'?'live':'index')+'.html?'+params;
    const split=root.querySelector('.split');
    split.hidden=true;
    split.after(frame);
  }
  return {mount,release};
})();
