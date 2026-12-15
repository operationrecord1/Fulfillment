const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('Unchanged order title layout does not rewrite words on sidebar resize',()=>{
 const source=fs.readFileSync(__dirname+'/ebay-workspace.js','utf8');
 let writes=0,width=100,font='13px Arial';
 const word=(right)=>{let hidden=false;return {textContent:'word',get hidden(){return hidden},set hidden(value){writes++;hidden=value},getBoundingClientRect(){return {right,bottom:20}}};};
 const words=[word(40),word(80),word(120)],dots=word(90);
 const title={dataset:{fullTitle:'word word word'},getBoundingClientRect(){return {width,height:20,right:width,bottom:20}},querySelector(){return dots},querySelectorAll(selector){return selector==='[hidden]'?[...words,dots].filter(w=>w.hidden):words}};
 const context={view:'orders',disposed:false,mobileOrderTitles:{matches:false},desktopOrderTitles:{matches:true},titlesFitted:false,titleFitCache:new WeakMap(),container:{querySelectorAll:()=>[title]},getComputedStyle:()=>({font,letterSpacing:'normal',lineHeight:'20px'})};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf(' function fitOrderTitles(){'),source.indexOf(' const badgeBounds='))+';this.fit=fitOrderTitles;',context);
 context.fit();assert.equal(words[2].hidden,true);assert.equal(dots.hidden,false);
 writes=0;context.fit();assert.equal(writes,0,'sidebar-only movement must not mutate title words');
 width=140;context.fit();assert.equal(words[2].hidden,false);assert.equal(dots.hidden,true);
 writes=0;font='14px Arial';context.fit();assert.ok(writes>0,'font change must refit');
 writes=0;title.dataset.fullTitle='updated product';context.fit();assert.ok(writes>0,'title change must refit');
});
