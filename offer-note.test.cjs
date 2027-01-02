'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('./offer-response-model.js');
const html=fs.readFileSync(__dirname+'/offer-desk-v7.html','utf8');
const body=html.slice(html.indexOf('let expandedNote='),html.indexOf('function render(){'));
const render=Function('ResponseModel','document','$','buyers','idx',body+'\nreturn renderBuyerNote;');
const fixture=()=>{
 const element=tag=>({tag,children:[],attrs:{},append(child){this.children.push(child)},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]}});
 const parent=element('div');
 return {parent,show:render(M,{createElement:element},()=>parent,[{}],0)};
};
test('missing, seller, invalid and other offer notes do not reserve a row',()=>{
 for(const raw of [{},{message:undefined},{message:null},{message:'   \r\n\u200b'},{message:'&#xA;'},{message:3},{message:{}},{sent:true,message:'Seller reply'},{error:true,message:'Old data'},{buyerCheckoutNotes:'Order',history:[{message:'Previous'}]}]){
   const f=fixture();f.show({raw,message:'Unrelated'});
   assert.equal(f.parent.children.length,0);
 }
});
test('real and Sandbox note sources decode once, safely, for the selected offer',()=>{
 const f=fixture();f.show({raw:{message:'  &lt;b&gt;A&amp;B&#39;s &#x1F600; &amp;amp;  '}});
 const note=f.parent.children[0];
 assert.equal(note.children[0].textContent,"<b>A&B's \u{1f600} &amp;");
 assert.equal(note.children[0].innerHTML,undefined);
 assert.equal(M.buyerNote({raw:{message:{'#text':'Hello'}}}),'Hello');
 assert.equal(M.buyerNote({message:'A &amp; B'}),'A &amp; B');
});
test('long notes can be expanded and collapsed',()=>{
 const f=fixture(),text='hello\n'.repeat(5)+'world';f.show({raw:{message:text}});
 const [body,button]=f.parent.children[0].children;
 assert.equal(button.attrs['aria-expanded'],'false');assert.ok(!body.textContent.includes('world'));
 button.onclick();assert.equal(body.textContent,text);assert.equal(button.attrs['aria-expanded'],'true');
 button.onclick();assert.equal(button.attrs['aria-expanded'],'false');
});
test('expanded state follows only the same buyer offer and note across a refresh',()=>{
 const f=fixture(),text='long note '.repeat(35);
 const show=id=>{f.show({raw:{id,item:'11',message:text}});return f.parent.children.at(-1).children[1]};
 show('45').onclick();
 assert.equal(show('45').attrs['aria-expanded'],'true');
 assert.equal(show('46').attrs['aria-expanded'],'false');
 assert.equal(show('45').attrs['aria-expanded'],'false');
});
test('a revised offer never inherits a previous buyer note in preview',()=>{
 const b={status:M.states[1],events:[[M.labels[1],4950]],price:4600,qty:1,message:'First'};
 M.apply(b,M.reply(b,'revise',300));assert.equal(M.buyerNote(b),'');
 assert.match(html,/With buyer note<\/option><option>Without buyer note/);
 assert.ok(!html.includes('Would you consider this price?'));
});
test('one offer desk renders both connections and discards notes dropped on refresh',()=>{
 const scripts=['commerce-dashboard.js','sandbox-offers.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8'));
 for(const src of scripts)assert.match(src,/offer-desk-v7\.html\?v=30&/);
 assert.match(scripts[0],/row\.message=update\.message/);assert.match(scripts[1],/message:r\.message/);
 assert.match(html,/renderBuyerNote\(b\);/);
});
