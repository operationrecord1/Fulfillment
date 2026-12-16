import {parseHTML} from '../listing-builder/vendor/linkedom-0.18.12.mjs';
import {amazonSource,parseAmazon} from '../listing-builder/amazon.mjs';

export function sourceInput(value) {
 const text=String(value||'').trim();
 return amazonSource(/^[a-z0-9]{10}$/i.test(text)?'https://www.amazon.com/dp/'+text:text);
}
const clean=value=>String(value||'').replace(/\s+/g,' ').trim();
export function researchProduct(html,source) {
 const p=parseAmazon(html,source), {document}=parseHTML(html);
 const text=selector=>clean(document.querySelector(selector)?.textContent);
 const offer=text('#desktop_qualifiedBuyBox')||text('#rightCol');
 const priceText=text('#corePriceDisplay_desktop_feature_div .a-price .a-offscreen')||text('#corePrice_feature_div .a-price .a-offscreen')||text('#apex_offerDisplay_desktop .a-price .a-offscreen');
 const priceMatch=priceText.match(/^\$\s*([\d,]+(?:\.\d{1,2})?)/);
 const price=priceMatch?Number(priceMatch[1].replaceAll(',','')):null;
 const ratingMatch=text('#averageCustomerReviews').match(/([0-5](?:\.\d+)?)\s*out of 5/);
 const countMatch=text('#acrCustomerReviewLink').match(/([\d,]+)\s*(?:ratings?|reviews?)/i);
 const monthly=text('#social-proofing-faceout-title-tk_bought');
 const returnsText=text('#returnsInfoFeature_feature_div')||text('#free-returns-policy-celWidget');
 const primeText=text('#price-shipping-message')+' '+text('#mir-layout-DELIVERY_BLOCK');
 const prime=/Prime members|with\s+Amazon Prime|with\s+Prime/i.test(primeText)?true:/not eligible for prime|non-prime/i.test(primeText)?false:null;
 const returnable=/non.?returnable|not eligible for return|cannot be returned/i.test(returnsText)?false:/free returns|refund\/replacement|returnable|eligible for return|returns within/i.test(returnsText)?true:null;
 const availability=text('#availability');
 const inStock=/out of stock|currently unavailable/i.test(availability)?false:/in stock|only \d+ left/i.test(availability)?true:null;
 const variants=p.availableVariants.map(v=>({...v,price:v.asin===p.asin?price:null,inStock:v.asin===p.asin?inStock:null,image:v.asin===p.asin?p.images[0]:null}));
 // An absent variation map is not evidence that a supplier has no other variants.
 const variantCount=variants.length||null;
 const descriptionDoc=parseHTML(p.description||'').document;
 const description=clean(descriptionDoc.body?.textContent||descriptionDoc.textContent).slice(0,20000);
 const features=[...document.querySelectorAll('#feature-bullets li')].map(x=>clean(x.textContent)).filter(Boolean).slice(0,20);
 return {supplier:'Amazon',asin:p.asin,url:p.url,title:p.title,image:p.images[0],price,currency:'USD',prime,rating:ratingMatch?Number(ratingMatch[1]):null,ratingCount:countMatch?Number(countMatch[1].replaceAll(',','')):null,monthlyBought:/bought.*past month/i.test(monthly)?monthly:null,returnable,returnsText:returnsText||null,inStock,availability:availability||null,variantCount,selectedOptions:p.selectedOptions,variants,description,features,capturedAt:p.capturedAt,sourceMethod:'amazon-page',marketplace:'Amazon US'};
}
export async function collectResearch(value,{fetcher=fetch}={}) {
 const source=sourceInput(value);
 const response=await fetcher(source.url,{redirect:'error',headers:{'Accept-Language':'en-US,en;q=0.9'},signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('Amazon could not be read ('+response.status+'). No research data was changed.');
 const reader=response.body.getReader();let size=0;const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>6000000){await reader.cancel();throw Error('Product page is too large.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 return researchProduct(new TextDecoder().decode(bytes),source);
}
