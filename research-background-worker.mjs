// Conservative, edge-connected backdrop tinting. Never generates or removes product parts.
export function analyseBackground(pixels,width,height){
 const n=width*height,mask=new Uint8Array(n),queue=new Int32Array(n);let head=0,tail=0,border=0,whiteBorder=0;
 const white=i=>{const p=i*4,r=pixels[p],g=pixels[p+1],b=pixels[p+2];return pixels[p+3]<10||(Math.min(r,g,b)>=244&&Math.max(r,g,b)-Math.min(r,g,b)<10);};
 const pass=i=>{const p=i*4,r=pixels[p],g=pixels[p+1],b=pixels[p+2];return pixels[p+3]<10||(Math.min(r,g,b)>=225&&Math.max(r,g,b)-Math.min(r,g,b)<14);};
 const add=i=>{if(!mask[i]&&pass(i)){mask[i]=1;queue[tail++]=i;}};
 for(let x=0;x<width;x++){for(const i of [x,(height-1)*width+x]){border++;if(white(i))whiteBorder++;add(i);}}
 for(let y=1;y<height-1;y++){for(const i of [y*width,y*width+width-1]){border++;if(white(i))whiteBorder++;add(i);}}
 if(whiteBorder/border<.82)return {mode:'original',color:'#f1f3f5',mask:null};
 while(head<tail){const i=queue[head++],x=i%width,y=Math.floor(i/width);if(x)add(i-1);if(x<width-1)add(i+1);if(y)add(i-width);if(y<height-1)add(i+width);}
 if(tail/n<.12||tail/n>.998)return {mode:'original',color:'#edf1f5',mask:null};
 // Dominant chromatic foreground, excluding the connected background and near-white pixels.
 const bins=Array.from({length:12},()=>({n:0,r:0,g:0,b:0}));let dark=0,fg=0;
 for(let i=0;i<n;i+=3){if(mask[i])continue;const p=i*4,r=pixels[p]/255,g=pixels[p+1]/255,b=pixels[p+2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;if(max>.94&&delta<.08)continue;fg++;if(max<.35)dark++;if(delta<.12)continue;let h=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;h=(h*60+360)%360;const bin=bins[Math.floor(h/30)];bin.n++;bin.r+=r;bin.g+=g;bin.b+=b;}
 const dominant=bins.reduce((a,b)=>b.n>a.n?b:a),palette=['#f1e3dd','#eee5d4','#ecebd8','#e4ebdb','#dce9e0','#dbe9e7','#dfeaf0','#e0e6f0','#e7e3ef','#ece0eb','#efe0e7','#f0e1df'];
 const index=bins.indexOf(dominant),color=dominant.n>fg*.08?palette[index]:(dark>fg*.5?'#e6e9ed':'#dfe8ef');
 return {mode:'soft',color,mask};
}

// A uniform, very light photographic wash preserves every contour, including
// enclosed whites and fine translucent objects. No segmentation or pixel removal.
export function tonePhoto(source,color){
 const rgb=color.match(/[a-f\d]{2}/gi).map(v=>parseInt(v,16));
 const tint=rgb.map(v=>Math.round(255-(255-v)*.45));
 const pixels=new Uint8ClampedArray(source);
 for(let p=0;p<pixels.length;p+=4)for(let c=0;c<3;c++)pixels[p+c]=Math.round(source[p+c]*tint[c]/255);
 return {pixels,color:'#'+tint.map(v=>v.toString(16).padStart(2,'0')).join('')};
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=async({data:{id,url}})=>{
 try{
  const parsed=new URL(url);if(parsed.protocol!=='https:'||!['m.media-amazon.com','images-na.ssl-images-amazon.com'].includes(parsed.hostname))throw Error('Unsupported image');
  const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Image unavailable');
  const bitmap=await createImageBitmap(await response.blob());const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height)),width=Math.round(bitmap.width*scale),height=Math.round(bitmap.height*scale),canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,width,height);bitmap.close();
  const image=ctx.getImageData(0,0,width,height),result=analyseBackground(image.data,width,height);
  if(!result.mask){self.postMessage({id,mode:result.mode,color:result.color});return;}
  const toned=tonePhoto(image.data,result.color);image.data.set(toned.pixels);result.color=toned.color;
  ctx.putImageData(image,0,0);const blob=await canvas.convertToBlob({type:'image/png'});self.postMessage({id,mode:result.mode,color:result.color,blob});
 }catch{self.postMessage({id,mode:'original',color:'#f1f3f5'});}
};
