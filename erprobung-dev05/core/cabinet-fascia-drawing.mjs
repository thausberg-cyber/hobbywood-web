import {requireDenominator} from './drawing-scales.mjs?v=massstabsreihe';
import {drawingBlock,technicalLineStyles,extensionLine} from './drawing-lines.mjs?v=din919-projektregeln';
import {fasciaMounting} from './cabinet-fascia.mjs';
import {decorNames} from './preview-decor.mjs?v=bauhaus-dekore';

const n=v=>Number(v.toFixed(5)),de=v=>v.toLocaleString('de-DE',{maximumFractionDigits:3});
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(x,y,v,cls='',anchor='start')=>`<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}">${esc(v)}</text>`;
const line=(x,y,X,Y,cls='dim')=>`<path class="${cls}" d="M${n(x)},${n(y)} L${n(X)},${n(Y)}"/>`;
const rect=(x,y,w,h,cls='visible-edge')=>`<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/>`;
const tick=(x,y)=>line(x-.9,y+.9,x+.9,y-.9);
function dimH(a,b,y,edge,label){
 const outside=b-a<Math.max(8,label.length*2.3);
 return extensionLine([a,edge],[a,y])+extensionLine([b,edge],[b,y])+tick(a,y)+tick(b,y)+
  line(a-1,y,b+(outside?Math.max(9,label.length*2.3+3):1),y)+
  text(outside?b+2:(a+b)/2,y-1.6,label,'measure',outside?'start':'middle');
}
function dimV(a,b,x,edge,label){
 const outside=b-a<Math.max(8,label.length*2.3),end=outside?b+Math.max(9,label.length*2.3+3):b+1;
 return extensionLine([edge,a],[x,a])+extensionLine([edge,b],[x,b])+tick(x,a)+tick(x,b)+line(x,a-1,x,end)+
  `<g transform="translate(${n(x-1.6)} ${n(outside?b+2:(a+b)/2)}) rotate(-90)">${text(0,0,label,'measure',outside?'end':'middle')}</g>`;
}
const short=(s,max=86)=>Array.from(s).length>max?Array.from(s).slice(0,max-1).join('')+'…':s;

export function fasciaDetailPages(fascias,title,{prefix='cabinet',moduleLabel='',offset=null,groupMinX=0}={}){
 return (fascias?.parts??[]).map(part=>{
  const [w,d,h]=part.size,backset=part.setback;
  const denominator=requireDenominator(Math.max(w/140,h/91,(d+backset)/49));
  const s=1/denominator,x=36,y=42,bottom=y+h*s,width=w*s,ref=208,side=ref+backset*s,thickness=d*s;
  const id=prefix+'-'+part.position;
  const location=offset?'Montage: ab linker Gesamtaußenkante '+de(part.origin[0]+offset[0]-groupMinX)+' mm · Unterkante ab FFB '+de(part.origin[2]+offset[2])+' mm':
   'Montage: '+(part.position==='top'?'auf Korpusoberkante, über vorhandene Seitenblenden durchgehend':part.position==='left'?'an linker Korpusaußenkante, bündig mit Unter- und Oberboden':'an rechter Korpusaußenkante, bündig mit Unter- und Oberboden')+'.';
  const face=text(x,34,'Vorderansicht · M 1:'+denominator,'heading')+rect(x,y,width,h*s)
   +dimH(x,x+width,bottom+8,bottom,de(w))+dimV(y,bottom,x-12,x,de(h));
  const profile=text(ref,34,'Seitenansicht von links · M 1:'+denominator,'heading')
   +(backset?line(ref,y-3,ref,bottom+2,'axis'):'')+rect(side,y,thickness,h*s)
   +dimH(side,side+thickness,bottom+8,bottom,de(d))
   +(backset?dimH(ref,side,bottom+17,bottom,de(backset)):'');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="${esc(part.name)}">
  <style>${technicalLineStyles} text{font:3.3px Arial,sans-serif;fill:#181818}.title{font-weight:bold;font-size:4px}.heading{font-weight:bold}.dim,.border{stroke:#181818;stroke-width:.25;fill:none}.axis{stroke:#181818;stroke-width:.25;stroke-dasharray:6 1 1 1;fill:none}.measure{paint-order:stroke;stroke:white;stroke-width:.6}</style>
  <rect width="297" height="210" fill="white"/>${rect(7,6,283,198,'border')}${line(7,26,290,26,'border')}
  ${text(12,15,short(title,66),'title')}${text(12,22,(moduleLabel?moduleLabel+' · ':'')+part.name+' · Einzelteilzeichnung','heading')}
  ${drawingBlock(id+'-front','Vorderansicht',face)}${drawingBlock(id+'-side','Seitenansicht',profile)}
  ${drawingBlock(id+'-mount','Montageangaben',text(12,164,location)+
   text(12,171,'Rücksprung ab fertiger Front: '+de(backset)+' mm'+(backset?' (Strichpunktlinie = Bezugsfläche).':'.'))+
   text(12,178,'Werkstoff: '+short(part.material,105))+
   text(12,185,'Dekor: '+(decorNames[part.previewDecor]??'Werkstoffdarstellung')+' · Befestigung: '+fasciaMounting[part.mounting])+
   text(12,192,'Befestigungsmittel, Montageuntergrund, Aufmaß und Türöffnungsraum prüfen.'))}
  ${text(12,201,'Maße in mm · Planungsentwurf · A4')}
  </svg>`;
 });
}
