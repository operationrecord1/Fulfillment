import {DOMParser} from './vendor/linkedom-0.18.12.mjs';
import {buildDescriptionHTML} from './description-template.mjs?v=description3';

// Source allowlist and product policies ported from Commerce Automation (57).
const excluded='script,style,noscript,template,button,input,select,textarea,form,.a-expander-header,[data-action="a-expander-toggle"],#product-details-jumplink,#seeMoreDetailsLink,#productDetails_feedback_sections,#detailBullets_averageCustomerReviews,#acrCustomerReviewLink,#averageCustomerReviews,[id^="pqv"],.recommendation,.a-carousel-card,[data-component-type="s-search-result"],[data-feature-name*="sponsored" i],[data-feature-name*="recommend" i],#sp_detail,#similarities_feature_div,#sims-fbt,#purchase-sims-feature,[data-amazon-template],[data-template-id],[data-clone]';
const overview='#productOverview_feature_div tr,#topHighlight [data-csa-c-slot-id="product-overview-classic"] tr,#productFactsDesktopExpander .product-facts-detail';
const details='#productDetails_feature_div table.prodDetTable tr,#productDetails_techSpec_section_1 tr,#productDetails_detailBullets_sections1 tr,#detailBullets_feature_div li > .a-list-item';
const features='#feature-bullets,#featurebullets_feature_div,#productFactsDesktopExpander .product-facts-title + ul';
const normalize=s=>String(s||'').replace(/[\u200e\u200f\u202a-\u202e]/g,'').replace(/\u00a0/g,' ').replace(/[ \t\r\f\v]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const key=s=>normalize(s).replace(/\s+/g,' ');
function owner(node){return node.closest('[data-csa-c-asin]')?.getAttribute('data-csa-c-asin')?.trim().toUpperCase();}
function read(node,asin){
 if(node.nodeType===3)return node.textContent||'';
 if(node.nodeType!==1||node.matches(excluded))return '';
 const id=owner(node);if(id&&/^[A-Z0-9]{10}$/.test(id)&&id!==asin)return '';
 if(node.tagName==='BR')return '\n';
 if(node.classList.contains('a-truncate')){const full=node.querySelector('.a-truncate-full');if(full)return read(full,asin);}
 const text=[...node.childNodes].map(n=>read(n,asin)).join('');
 return /^(P|DIV|LI|H[1-6]|SECTION|UL|OL)$/.test(node.tagName)?'\n'+text+'\n':text;
}
function pair(row,asin){
 const cells=[...row.children].filter(e=>/^(TH|TD)$/.test(e.tagName));
 const labelNode=cells[0]||row.querySelector('.a-col-left,.a-text-bold');if(!labelNode)return null;
 const label=normalize(read(labelNode,asin)).replace(/[:\s]+$/g,'');
 const valueNode=cells[1]||row.querySelector('.a-col-right');
 let value;if(valueNode)value=normalize(read(valueNode.querySelector('.a-truncate-full')||valueNode,asin));
 else{const copy=row.cloneNode(true);copy.querySelector('.a-text-bold')?.remove();value=normalize(read(copy,asin)).replace(/^[:\s]+/,'');}
 return label&&value?{label,value}:null;
}
export function collectAmazonDescription(html,{asin,title}){
 const doc=new DOMParser().parseFromString(html,'text/html');
 const root=doc.querySelector('#dp,#dp-container,#ppd')||doc;
 const warnings=[],seen=new Set();
 const current=n=>!n.closest(excluded)&&root.contains(n)&&(!owner(n)||!/^[A-Z0-9]{10}$/.test(owner(n))||owner(n)===asin);
 const select=selector=>[...root.querySelectorAll(selector)].filter(current);
 const text=n=>normalize(read(n,asin));
 const breadcrumbs=select('#wayfinding-breadcrumbs_feature_div a').map(text);
 const selectedFormats=select('#Unified-Buybox-Container .format [aria-checked="true"],#Unified-Buybox-Container .format [aria-current="page"],#Unified-Buybox-Container .format.a-button-selected,#tmmSwatches .selected').map(text);
 const isBook=select('#bookDescription_feature_div,#Books-Buybox,#kindleALCAccordion_desktop_price_content,[id^="rpi-attribute-book_details-"]').length>0||breadcrumbs.some(t=>/^(Books|Kindle Store)$/i.test(t))||selectedFormats.some(t=>/Kindle|Paperback|Hardcover|Spiral-bound|Board book|Audiobook|Audible/i.test(t));
 const overviewPairs=select(overview).map(n=>pair(n,asin)).filter(Boolean);
 const mediaFormat=/DVD|Blu-ray|VHS|HD DVD|NTSC|PAL|Audio CD|4K UHD/i;
 const isMedia=!isBook&&(breadcrumbs.some(t=>/^(Movies & TV|DVD|Blu-ray|VHS|Movies)$/i.test(t))||select('#bylineInfo,#MediaMatrix .a-button-selected,#tmmSwatches .selected').some(n=>(n.id!=='bylineInfo'||/Format\s*:/i.test(text(n)))&&mediaFormat.test(text(n)))||overviewPairs.some(p=>/^(Genre|Contributor|Runtime)$/i.test(p.label)||(/^Format$/i.test(p.label)&&mediaFormat.test(p.value))));
 const kind=isBook?'BOOK':isMedia?'MEDIA':'STANDARD';
 const bullets=[],contentBlocks=[],attributes=[],evidence=[];
 const sources=isMedia?'#productDescription':features+',#productDescription';
 let conflict=false;
 for(const node of [...root.querySelectorAll(sources+','+overview+','+details)]){
  if(node.closest(excluded))continue;
  if([node,...node.querySelectorAll('[data-csa-c-asin]')].some(n=>owner(n)&&/^[A-Z0-9]{10}$/.test(owner(n))&&owner(n)!==asin))conflict=true;
 }
 if(!isBook){
  for(const box of select(sources)){
   const narrative=box.id==='productDescription';
   const candidates=narrative?[box]:[...box.querySelectorAll('li')].filter(n=>!n.parentElement?.closest('li'));
   for(const node of candidates){if(!current(node))continue;const value=text(node),k=key(value);if(!k||seen.has(k))continue;seen.add(k);evidence.push({source:box.id||'product-facts',kind:narrative?'LONG_DESCRIPTION':'FEATURE_LINES'});if(narrative){const headings=new Set([...box.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(text));for(const paragraph of value.split(/\n{2,}/).filter(Boolean))contentBlocks.push({type:headings.has(paragraph)?'heading':'paragraph',text:paragraph});}else if(!/^(show more|see more product details)$/i.test(value))bullets.push(value);}
  }
  const rowSeen=new Set();
  for(const row of select(isMedia?overview:overview+','+details)){
   if([...row.querySelectorAll('[data-csa-c-asin]')].some(n=>!current(n)))continue;
   const p=pair(row,asin);if(!p)continue;const k=key(p.label)+'\0'+key(p.value);if(rowSeen.has(k))continue;rowSeen.add(k);attributes.push(p);
  }
 }
 // Never turn a loading/conflicting source into a fabricated title fallback.
 const pending=select(sources+','+overview+','+details).some(n=>n.getAttribute('aria-busy')==='true'||n.querySelector('[aria-busy="true"],.a-spinner-wrapper'));
 let fallback=isBook||(!bullets.length&&!contentBlocks.length&&(isMedia||!attributes.length));
 if(fallback&&(pending||conflict)){fallback=false;warnings.push('Description sources are loading or belong to another variant. Review the source and retry; no title fallback was inserted.');}
 if(conflict)warnings.push('Conflicting variant description content was excluded.');
 const standaloneText=fallback?title:'';
 const data={attributes,bullets,contentBlocks,standaloneText,heading:'About This Item'};
 const description=buildDescriptionHTML(data);
 return {description,features:bullets,descriptionData:data,descriptionKind:kind,descriptionSource:fallback?'TITLE_FALLBACK':'AMAZON_CONTENT',descriptionEvidence:evidence,descriptionImageCount:0,warnings};
}
