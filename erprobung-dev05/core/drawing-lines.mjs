// SVG coordinates are physical millimetres on the sheet.
export const technicalLineStyles='.visible-edge{stroke:#181818;stroke-width:.5;fill:none}.hidden,.hidden-edge{stroke:#181818;stroke-width:.25;stroke-dasharray:2 1;fill:none}.break{stroke:#181818;stroke-width:.25;fill:none}';
const xy=p=>p.map(value=>Number(value.toFixed(5))).join(',');
export function wavePath(a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
 if(length<.1)return 'M '+xy(a)+' L '+xy(b);
 const cycles=Math.max(1,Math.round(length/7));
 const points=Array.from({length:cycles*12+1},(_,i)=>{
  const t=i/(cycles*12);
  const amplitude=Math.min(.65,length/10)*Math.sin(Math.PI*2*cycles*t);
  return [a[0]+dx*t-dy/length*amplitude,a[1]+dy*t+dx/length*amplitude];
 });
 return 'M '+points.map(xy).join(' L ');
}
export const breakLine=(a,b)=>'<path class="break" d="'+wavePath(a,b)+'"/>';

export function interruptedContour(points,waves,fillClass){
 const edges=points.map((a,i)=>{
  const b=points[(i+1)%points.length];
  return {a,b,wave:waves.includes(i)};
 });
 const fill='M '+xy(points[0])+edges.map(e=>{
  if(!e.wave)return ' L '+xy(e.b);
  const wave=wavePath(e.a,e.b);
  return wave.slice(wave.indexOf(' L '));
 }).join('')+' Z';
 return '<path class="'+fillClass+'" style="stroke:none" d="'+fill+'"/>'
  +edges.map(e=>e.wave?breakLine(e.a,e.b):'<path class="visible-edge" d="M '+xy(e.a)+' L '+xy(e.b)+'"/>').join('');
}

export function drawingBlock(id,label,body){
 return '<g data-drawing-block="'+id+'" data-drawing-block-label="'+label+'">'+body+'</g>';
}
