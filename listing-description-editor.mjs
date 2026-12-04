import DOMPurify from './assets/vendor/dompurify/purify.es.mjs';
export function cleanDescription(html){return DOMPurify.sanitize(html,{USE_PROFILES:{html:true},FORBID_TAGS:['script','style','iframe','object','embed','form','input','button','textarea','select','link','meta'],FORBID_ATTR:['srcset']});}
export function mountDescriptionEditor(textarea){
 const host=document.createElement('div');host.className='description-editor';
 const bar=document.createElement('div');bar.className='description-toolbar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Description formatting');
 const frame=document.createElement('iframe');frame.title='Listing description editor';frame.setAttribute('sandbox','allow-same-origin');
 textarea.before(host);host.append(bar,frame,textarea);textarea.hidden=true;textarea.classList.add('description-source');textarea.setAttribute('aria-label','Description HTML source');
 let ready=false,source=false,range=null,pending=textarea.value;
 const doc=()=>frame.contentDocument;
 const sync=()=>{if(source)textarea.value=cleanDescription(textarea.value);else if(ready)textarea.value=cleanDescription(doc().body.innerHTML);};
 const changed=()=>{sync();textarea.dispatchEvent(new Event('input',{bubbles:true}));};
 const remember=()=>{const sel=doc()?.getSelection();if(sel?.rangeCount)range=sel.getRangeAt(0).cloneRange();};
 const restore=()=>{frame.contentWindow.focus();if(range){const sel=doc().getSelection();sel.removeAllRanges();try{sel.addRange(range);}catch{range=null;}}};
 const command=(name,value)=>{if(!ready||source)return;restore();doc().execCommand(name,false,value);remember();changed();};
 const buttons=[];
 function button(label,glyph,fn){const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.textContent=glyph;b.onmousedown=e=>e.preventDefault();b.onclick=fn;bar.append(b);buttons.push(b);return b;}
 const commands=[['Bold','B','bold'],['Italic','I','italic'],['Underline','U','underline'],['Strikethrough','S̶','strikeThrough'],['Subscript','x₂','subscript'],['Superscript','x²','superscript'],['Remove format','Tx','removeFormat'],['Numbered list','1.','insertOrderedList'],['Bulleted list','•','insertUnorderedList'],['Block quote','❝','formatBlock','blockquote'],['Align left','≡←','justifyLeft'],['Center','≡','justifyCenter'],['Align right','→≡','justifyRight'],['Justify','☰','justifyFull'],['Horizontal line','—','insertHorizontalRule'],['Undo','↶','undo'],['Redo','↷','redo']];
 for(const [label,glyph,cmd,val] of commands)button(label,glyph,()=>command(cmd,val));
 function choice(label,items,cmd){const s=document.createElement('select');s.setAttribute('aria-label',label);s.title=label;s.append(new Option(label,''));for(const [value,name] of items)s.append(new Option(name,value));s.onchange=()=>{command(cmd,s.value);s.value='';};bar.append(s);return s;}
 choice('Font',[['Arial','Arial'],['Verdana','Verdana'],['Georgia','Georgia'],['Times New Roman','Times New Roman'],['Tahoma','Tahoma']],'fontName');
 choice('Size',[['1','10 px'],['2','13 px'],['3','16 px'],['4','18 px'],['5','24 px'],['6','32 px'],['7','48 px']],'fontSize');
 choice('Paragraph',[['p','Paragraph'],['h2','Heading 2'],['h3','Heading 3'],['h4','Heading 4']],'formatBlock');
 for(const [label,cmd] of [['Text color','foreColor'],['Background color','hiliteColor']]){const l=document.createElement('label');l.title=label;const input=document.createElement('input');input.type='color';input.setAttribute('aria-label',label);input.oninput=()=>command(cmd,input.value);l.append(input);bar.append(l);}
 // Native editing commands preserve browser undo/redo and the selected range.
 const dialog=document.createElement('dialog');dialog.className='description-insert-dialog';dialog.innerHTML='<form method="dialog"><h3></h3><label>HTTPS URL<input type="url" required placeholder="https://"></label><p role="alert"></p><div class="inline"><button value="cancel" formnovalidate>Cancel</button><button value="apply">Insert</button></div></form>';host.append(dialog);let insertion='';
 for(const [label,glyph,cmd] of [['Insert link','🔗','createLink'],['Insert image','▧','insertImage']])button(label,glyph,()=>{remember();insertion=cmd;dialog.querySelector('h3').textContent=label;dialog.querySelector('input').value='';dialog.showModal();});
 dialog.querySelector('form').onsubmit=e=>{if(e.submitter?.value==='cancel')return;const value=dialog.querySelector('input').value;let u;try{u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{e.preventDefault();dialog.querySelector('[role=alert]').textContent='Use a valid HTTPS URL.';return;}command(insertion,u.href);};
 button('Remove link','⊘',()=>command('unlink'));
 button('Insert table','▦',()=>command('insertHTML','<table style="width:100%;border-collapse:collapse" border="1"><tbody><tr><td>Label</td><td>Value</td></tr><tr><td>Label</td><td>Value</td></tr></tbody></table><p><br></p>'));
 const sourceButton=button('HTML source','Source',()=>{if(!source)sync();source=!source;textarea.hidden=!source;frame.hidden=source;sourceButton.setAttribute('aria-pressed',String(source));for(const e of bar.querySelectorAll('button,select,input'))if(e!==sourceButton)e.disabled=source;if(!source&&ready){doc().body.innerHTML=cleanDescription(textarea.value);range=null;}else textarea.focus();});sourceButton.setAttribute('aria-pressed','false');
 frame.onload=()=>{ready=true;const d=doc();d.body.innerHTML=cleanDescription(pending);d.body.contentEditable='true';d.body.setAttribute('role','textbox');d.body.setAttribute('aria-label','Listing description');d.body.setAttribute('aria-multiline','true');d.addEventListener('selectionchange',remember);d.body.addEventListener('input',changed);d.body.addEventListener('paste',e=>{e.preventDefault();const h=e.clipboardData.getData('text/html'),t=e.clipboardData.getData('text/plain');if(h)command('insertHTML',cleanDescription(h));else command('insertText',t);});};
 frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{overflow-wrap:anywhere}body{margin:20px;font:14px/1.6 Arial,sans-serif;color:#333;min-height:360px;outline:none}img{max-width:100%;height:auto}table{max-width:100%}.aeb-details>div>div>div{min-width:min(176px,100%)!important;max-width:100%}.aeb-details>div>div>div:first-child{min-width:min(132px,100%)!important}p{margin:0 0 12px}</style></head><body></body></html>';
 return {sync,set(value){pending=value||'';textarea.value=pending;if(ready){doc().body.innerHTML=cleanDescription(pending);range=null;}},get(){sync();return textarea.value;}};
}
