import test from 'node:test';
import assert from 'node:assert/strict';
import {collectAmazonDescription} from './supabase/functions/listing-builder/amazon-description.mjs';
const source={asin:'B000000001',title:'Verified current title'};
const collect=h=>collectAmazonDescription('<div id="dp">'+h+'</div>',source);
const row=(l,v)=>'<tr><th>'+l+'</th><td>'+v+'</td></tr>';
test('standard description uses approved sources and deduplicates nested bullets',()=>{
 const p=collect('<div id="featurebullets_feature_div"><div id="feature-bullets"><ul><li>Exact feature</li><li>Exact feature</li></ul></div></div><div id="productDescription"><p>Original narrative.</p><script>bad()</script></div><div id="aplus_feature_div">Other product price $100</div>');
 assert.deepEqual(p.features,['Exact feature']);assert.match(p.description,/Original narrative/);assert.doesNotMatch(p.description,/Other product|bad\(/);assert.equal(p.descriptionSource,'AMAZON_CONTENT');
});
test('details-only keeps rows without inserting title; restricted fields are omitted',()=>{
 const p=collect('<div id="productOverview_feature_div"><table>'+row('Material','Wood')+row('Brand','Brand value')+row('Warranty','Lifetime')+'</table></div>');
 assert.match(p.description,/Material/);assert.doesNotMatch(p.description,/Verified current title|Brand value|Lifetime/);assert.equal(p.descriptionSource,'AMAZON_CONTENT');
});
test('book always uses verified title with no prose or metadata',()=>{
 const p=collect('<div id="bookDescription_feature_div">Book prose</div><div id="productDescription">More prose</div><div id="productOverview_feature_div"><table>'+row('Pages','900')+'</table></div>');
 assert.equal(p.descriptionKind,'BOOK');assert.match(p.description,/Verified current title/);assert.doesNotMatch(p.description,/Book prose|More prose|Pages|900/);assert.equal(p.descriptionSource,'TITLE_FALLBACK');
});
test('media uses narrative and all overview rows, never lower product details',()=>{
 const p=collect('<div id="bylineInfo">Format: Blu-ray</div><div id="productDescription">Movie narrative</div><div id="feature-bullets"><li>Not media narrative</li></div><div id="productOverview_feature_div"><table>'+row('Genre','Drama')+row('Format','Blu-ray')+row('Number Of Discs','14')+'</table></div><table id="productDetails_detailBullets_sections1">'+row('Dimensions','Not permitted')+'</table>');
 assert.equal(p.descriptionKind,'MEDIA');assert.match(p.description,/Movie narrative/);assert.match(p.description,/Number Of Discs/);assert.match(p.description,/>14</);assert.doesNotMatch(p.description,/Not media narrative|Not permitted/);
});
test('media absent narrative falls back to title even with overview',()=>{
 const p=collect('<div id="bylineInfo">Format: DVD</div><div id="productOverview_feature_div"><table>'+row('Number Of Discs','10')+'</table></div>');assert.match(p.description,/Verified current title/);assert.match(p.description,/>10</);assert.equal(p.descriptionSource,'TITLE_FALLBACK');
});
test('normal missing description and details falls back to title',()=>{const p=collect('');assert.equal(p.descriptionSource,'TITLE_FALLBACK');assert.match(p.description,/Verified current title/);});
test('full collapsed text is kept; recommendations and templates are ignored',()=>{
 const p=collect('<div id="feature-bullets"><ul><li><span class="a-truncate"><span class="a-truncate-cut">Short...</span><span class="a-truncate-full" style="display:none">Full original feature</span></span></li><li class="recommendation">Wrong recommendation</li><li data-clone>Clone text</li></ul></div>');assert.deepEqual(p.features,['Full original feature']);
});
test('conflicting or pending data does not silently become title fallback',()=>{
 for(const html of ['<div id="productDescription" data-csa-c-asin="B000000002">Wrong variant</div>','<div id="productDescription" aria-busy="true"></div>']){const p=collect(html);assert.equal(p.description,'');assert.notEqual(p.descriptionSource,'TITLE_FALLBACK');assert.ok(p.warnings.length);}
});
test('grocery format remains standard and title keywords do not classify media',()=>{const p=collect('<div id="productOverview_feature_div"><table>'+row('Format','Powder')+row('Item Weight','1 pound')+'</table></div>');assert.equal(p.descriptionKind,'STANDARD');assert.match(p.description,/1 pound/);});
test('contact information and unsafe supplier markup never become description HTML',()=>{const p=collect('<div id="feature-bullets"><li>Visit www.example.com</li><li>Material: Cotton</li><li><img src=x onerror=alert(1)>Safe text</li></div>');assert.doesNotMatch(p.description,/example.com|onerror|<img/);assert.match(p.description,/Safe text/);});

test('ordinary media prose containing at is not mistaken for an email address',()=>{const p=collect('<div id="bylineInfo">Format: Blu-ray</div><div id="productDescription"><p>Friends find themselves at an awkward time.</p><h3>Review</h3><p>Original narrative.</p></div>');assert.match(p.description,/Friends find themselves at an awkward time/);});

test('narrative headings and paragraphs retain their separate structure',()=>{const p=collect('<div id="productDescription"><h3>Product Description</h3><p>First paragraph.</p><h3>Review</h3><p>Second paragraph.</p></div>');assert.deepEqual(p.descriptionData.contentBlocks.map(b=>b.type),['heading','paragraph','heading','paragraph']);assert.match(p.description,/<h2[^>]*>Review<\/h2>/);});
