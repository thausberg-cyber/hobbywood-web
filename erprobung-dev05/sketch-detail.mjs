// Find isolated dark ink strokes broad enough to be a filled arrow. This only
// chooses a region to inspect; it does not classify the mark or the joint.
export function sketchInkRegion(rgba,width,height) {
 const dark=new Uint8Array(width*height);
 for(let i=0;i<dark.length;i++){
  const p=i*4;
  dark[i]=rgba[p]*.299+rgba[p+1]*.587+rgba[p+2]*.114<80;
 }
 const ink=new Uint8Array(dark.length);
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const i=y*width+x;
  ink[i]=dark[i]&&dark[i-1]&&dark[i+1]&&dark[i-width]&&dark[i+width]&&
   dark[i-width-1]&&dark[i-width+1]&&dark[i+width-1]&&dark[i+width+1];
 }
 const neighbors=[-width-1,-width,-width+1,-1,1,width-1,width,width+1];
 let best=null;
 for(let i=0;i<ink.length;i++){
  if(!ink[i])continue;
  const pixels=[i];
  ink[i]=0;
  let left=width,top=height,right=0,bottom=0;
  for(let offset=0;offset<pixels.length;offset++){
   const index=pixels[offset],x=index%width,y=Math.floor(index/width);
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   for(const step of neighbors){
    const neighbor=index+step;
    if(!ink[neighbor])continue;
    ink[neighbor]=0;pixels.push(neighbor);
   }
  }
  const w=right-left+1,h=bottom-top+1,area=pixels.length,extent=Math.max(w,h);
  const size=Math.max(width,height),density=area/(w*h);
  const compactMark=extent<=size*.25&&density>=.12;
  const longDiagonalMark=extent<=size*.42&&Math.min(w,h)>=extent*.38&&area>=240&&density>=.022;
  if(w<10||h<8||extent<size*.05||area<70||density>.8||!compactMark&&!longDiagonalMark)continue;
  if(!best||area>best.area)best={left,top,right,bottom,area};
 }
 if(!best)return null;
 const extent=Math.max(best.right-best.left,best.bottom-best.top);
 const padding=Math.min(extent*2.35,Math.max(width,height)*.23);
 const left=Math.max(0,Math.floor(best.left-padding)),top=Math.max(0,Math.floor(best.top-padding));
 const right=Math.min(width,Math.ceil(best.right+padding)),bottom=Math.min(height,Math.ceil(best.bottom+padding));
 return {left,top,right,bottom};
}

export async function enlargeSketchDetail(sketch,signal) {
 const image=new Image();
 image.src=sketch.dataUrl;
 await image.decode();
 if(signal?.aborted)return null;
 const ratio=480/Math.max(image.naturalWidth,image.naturalHeight);
 const sample=document.createElement('canvas');
 sample.width=Math.max(1,Math.round(image.naturalWidth*ratio));
 sample.height=Math.max(1,Math.round(image.naturalHeight*ratio));
 const ctx=sample.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,0,0,sample.width,sample.height);
 const region=sketchInkRegion(ctx.getImageData(0,0,sample.width,sample.height).data,sample.width,sample.height);
 if(!region)return null;
 const sx=region.left*image.naturalWidth/sample.width,sy=region.top*image.naturalHeight/sample.height;
 const sw=(region.right-region.left)*image.naturalWidth/sample.width;
 const sh=(region.bottom-region.top)*image.naturalHeight/sample.height;
 const output=document.createElement('canvas');
 const scale=Math.min(1.7,1500/Math.max(sw,sh));
 output.width=Math.max(1,Math.round(sw*scale));output.height=Math.max(1,Math.round(sh*scale));
 output.getContext('2d').drawImage(image,sx,sy,sw,sh,0,0,output.width,output.height);
 return {...sketch,dataUrl:output.toDataURL('image/jpeg',.94)};
}
