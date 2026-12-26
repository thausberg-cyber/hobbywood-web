import './drawing-standard.js?v=din919-details';
const {technicalLineStyles,wavePath,breakLine,extensionLine,arrowTip,leaderLine,materialDesignation}=globalThis.Dev05DrawingStandard;
export {technicalLineStyles,wavePath,breakLine,extensionLine,arrowTip,leaderLine,materialDesignation};
const xy=p=>p.map(value=>Number(value.toFixed(5))).join(',');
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
