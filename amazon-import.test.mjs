import test from 'node:test';
import assert from 'node:assert/strict';
import {amazonSource,parseAmazon} from './supabase/functions/listing-builder/amazon.mjs';
const source=amazonSource('https://www.amazon.com/example/dp/B08BXGZ1Q4/?th=1&ref=test');
test('source accepts product URLs and rejects external or credentialed destinations',()=>{
 assert.equal(source.url,'https://www.amazon.com/dp/B08BXGZ1Q4');
 for(const url of ['https://amazon.com.evil.test/dp/B08BXGZ1Q4','https://user@amazon.com/dp/B08BXGZ1Q4','http://amazon.com/dp/B08BXGZ1Q4','https://amazon.com/'])assert.throws(()=>amazonSource(url));
});
test('imports exact product text and selected gallery without executing markup',()=>{
 const html=`<span id="productTitle">Original &amp; exact title</span><input id="ASIN" value="B08BXGZ1Q4"><div id="feature-bullets"><ul><li>Feature one</li></ul></div><div id="productDescription"><p>Original description</p><script>alert(1)</script></div><div id="aplus_feature_div"><div><img src="https://m.media-amazon.com/images/I/desc.jpg"></div></div><script>'colorImages': { 'initial': A.$.parseJSON('[{"hiRes":"https://m.media-amazon.com/images/I/main.jpg"}]')}</script>`;
 const result=parseAmazon(html,source);assert.equal(result.title,'Original & exact title');assert.equal(result.images.length,1);assert.equal(result.descriptionImageCount,1);assert.match(result.description,/Original description/);assert.doesNotMatch(result.description,/<script|alert\(/);assert.throws(()=>parseAmazon(html.replace('value="B08BXGZ1Q4"','value="B000000000"'),source));
});
test('blocked pages never become invented product information',()=>{assert.throws(()=>parseAmazon('<title>Robot Check</title>',source),/No product data/);assert.throws(()=>parseAmazon('<span id="productTitle">Title</span>',source),/photos were unavailable/);});
