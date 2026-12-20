import test from 'node:test';
import assert from 'node:assert/strict';
import {analyseBackground,tonePhoto} from './research-background-worker.mjs';
test('uniform wash preserves fine white and grey detail and alpha without patch boundaries',()=>{
 const source=new Uint8ClampedArray([255,255,255,255,245,245,245,255,90,95,100,255,255,255,255,120]);
 const {pixels}=tonePhoto(source,'#dfe8ef');
 for(let c=0;c<3;c++){assert.ok(pixels[c]>pixels[4+c]);assert.ok(pixels[4+c]>pixels[8+c]);assert.equal(pixels[c],pixels[12+c]);assert.ok(pixels[c]>=240);}
 assert.equal(pixels[15],120);assert.equal(source[0],255);
});
test('thin pin pixels never enter the connected-white background mask',()=>{const p=new Uint8ClampedArray(40*40*4).fill(255);for(let y=4;y<36;y++){const i=(y*40+20)*4;p[i]=80;p[i+1]=85;p[i+2]=90;}const r=analyseBackground(p,40,40);assert.equal(r.mode,'soft');for(let y=4;y<36;y++)assert.equal(r.mask[y*40+20],0);assert.equal(r.mask[0],1);});
test('lifestyle background is preserved',()=>{const p=new Uint8ClampedArray(30*30*4).fill(130);assert.equal(analyseBackground(p,30,30).mode,'original');});
test('enclosed white product pixels are not part of background',()=>{const p=new Uint8ClampedArray(40*40*4).fill(255);for(let y=8;y<32;y++)for(let x=8;x<32;x++)if(x===8||x===31||y===8||y===31){const i=(y*40+x)*4;p[i]=p[i+1]=p[i+2]=50;}const r=analyseBackground(p,40,40);assert.equal(r.mode,'soft');assert.equal(r.mask[20*40+20],0);});
