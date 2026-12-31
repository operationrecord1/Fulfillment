'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {quote,status,parse,fromSaved,toSaved} = require('./offer-cost-model.js');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const terms = {cost:2999,fee:13.6,extra:8,ship:0,ad:0,plus:false};
const estimate = (changes={},price=4600,count=1) => quote(price,count,{...terms,...changes});

test('Offer summary and editor use the same profit, total, loss and break-even values',()=>{
  assert.deepEqual(estimate(),{gross:4600,amazon:3239,added:240,fixed:40,ebay:666,promo:0,total:3905,profit:695});
  assert.deepEqual(status(estimate()),{key:'positive',title:'Estimated profit',amount:'$6.95',margin:'15.1%'});
  assert.deepEqual(status(estimate({cost:3999})),{key:'negative',title:'Estimated loss',amount:'−$3.85',margin:'−8.4%'});
  assert.deepEqual(status(estimate({cost:3643})),{key:'flat',title:'Break-even',amount:'$0.00',margin:'0.0%'});
  assert.equal(status(estimate({cost:null})).key,'unknown');
  assert.equal(estimate({cost:null}).total,null);
  assert.equal(status({profit:-1,gross:9999}).margin,'−<0.1%');
});

test('Charge Amazon per item, shipping and the fixed fee once per order',()=>{
  assert.equal(estimate({},4550,2).profit,1344);
  assert.equal(estimate({ship:100},4550,2).profit,1244);
  assert.equal(estimate({extra:5,cost:250}).added,13);
  assert.equal(estimate({},1000).fixed,30);
  assert.equal(estimate({},1001).fixed,40);
  assert.equal(estimate({ad:5}).promo,230);
  assert.equal(estimate({ad:null}).promo,322);
  assert.equal(estimate({plus:true}).ebay,603);
  assert.equal(estimate({fee:12,cost:3000,extra:5,ship:200}).profit,658);
});

test('Money and percentage inputs preserve zero, guard decimals and reject invalid estimates',()=>{
  assert.equal(parse('36,43','cost').value,3643);
  assert.equal(parse('1.2','ship').value,120);
  assert.equal(parse('.5','extra').value,.5);
  assert.equal(parse('0','fee').value,0);
  assert.equal(parse('100','fee').value,100);
  for(const value of ['', '100.01', 'NaN', '1E5','-1','20%', '50..5','0.025'])assert.ok(parse(value,'fee').error);
});

test('Listings keep the previous dollar-based session format without carrying buyer data or promotions',()=>{
  const saved={cost:29.99,extra:8,fee:13.6,ship:1.25};
  assert.deepEqual(toSaved({...terms,ship:125}),saved);
  assert.deepEqual(fromSaved(saved),{cost:2999,extra:8,fee:13.6,ship:125});
  assert.deepEqual(fromSaved({cost:0,fee:0,ship:0,extra:0}),{cost:0,fee:0,ship:0,extra:0});
  for(const data of [undefined,{}, {cost:'',fee:'oops',ship:'NaN',extra:-1}])
    assert.deepEqual(fromSaved(data),{cost:null,fee:13.6,extra:8,ship:0});
});

test('Demo, eBay Sandbox and live desk use one editor and preserve their separate store keys',()=>{
  const html=read('offer-desk-v7.html'),editor=read('offer-costs.js');
  for(const src of ['commerce-dashboard.js','sandbox-offers.js']){
    assert.match(read(src),/offer-desk-v7\.html\?v=\d+&/);
    assert.match(read(src),/data-editing-costs/);
  }
  for(const asset of ['offer-cost-model.js','offer-costs.js','offer-costs.css'])assert.ok(html.includes(asset+'?v='));
  assert.equal(html.match(/<dialog id="cost-editor"/g).length,1);
  assert.match(html,/CostEditor\.summary\(q\)/);
  assert.match(html,/CostModel\.quote\(p,q,costValues\(\)\)/);
  assert.match(html,/storeKey='offer-v3:'\+api\.store\+':'\+item/);
  assert.match(html,/if\(live&&CostEditor\.opened\)/);
  assert.doesNotMatch(html,/Edit Cost Estimate|Save Estimate/);
  assert.doesNotMatch(editor,/\b(?:fetch|XMLHttpRequest|sendBeacon|sessionStorage|localStorage)\b|\.send\(/);
  assert.match(editor,/if\(save&&session\.save/);
});

test('The approved amount colors, focus fill, dialog corners and motion preferences remain in place',()=>{
  const css=read('offer-costs.css');
  for(const token of ['--ce-tone:#087448','--ce-tone:#bc3642','--ce-tone:#485462','--ce-focus-fill:#f4f5f6','border-radius:4px','prefers-reduced-motion:reduce'])
    assert.ok(css.includes(token),token);
  assert.match(css,/\.ce-control:focus-within\s*\{[^}]*box-shadow:none/);
  assert.match(css,/\.ce-card \.ce-label\s*\{[^}]*font-weight:620/);
  assert.match(css,/#cost-editor #ce-save\s*\{[^}]*background:#242c36/);
});
