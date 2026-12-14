import {cabinetProjection} from './cabinet-projection.mjs';
import {cabinetSheetLayout} from './cabinet-sheet-layout.mjs?v=schrankzeile-zeichnung';
import {technicalLineStyles} from './drawing-lines.mjs';

const n=value=>Number(value.toFixed(5));
const mm=value=>value.toLocaleString('de-DE',{maximumFractionDigits:3});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x,y,X,Y,cls='dim')=>`<path class="${cls}" d="M${n(x)},${n(y)} L${n(X)},${n(Y)}"/>`;
const text=(x,y,label,cls='',anchor='start')=>`<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}">${escape(label)}</text>`;

function horizontal(x,end,y,edge,label){
 const tick=at=>line(at-.9,y+.9,at+.9,y-.9);
 const outside=end-x<Math.max(9,label.length*2.2);
 const lineEnd=outside?end+Math.max(10,label.length*2.2+3):end;
 return line(x,edge,x,y+1.6)+line(end,edge,end,y+1.6)+line(x,y,lineEnd,y)+tick(x)+tick(end)+
  (outside?text(end+2,y-1.6,label,'measure'):text((x+end)/2,y-1.6,label,'measure','middle'));
}
function vertical(y,end,x,edge,label){
 const tick=at=>line(x-.9,at+.9,x+.9,at-.9);
 const outside=end-y<Math.max(9,label.length*2.2);
 const lineEnd=outside?end+Math.max(10,label.length*2.2+3):end;
 const labelY=outside?lineEnd-1:(y+end)/2;
 return line(x-1.6,y,edge,y)+line(x-1.6,end,edge,end)+line(x,y,x,lineEnd)+tick(y)+tick(end)+
  `<g transform="translate(${n(x-1.6)} ${n(labelY)}) rotate(-90)">${text(0,0,label,'measure',outside?'start':'middle')}</g>`;
}

export function cabinetAssemblyDrawingPages(result,title){
 const {extentWidth:width,height,extentDepth:depth,minX,maxY,parts}=result;
 const {denominator,scale:s,front,side,top,bottom,planX,planTop:planStart,planBottom,row}=cabinetSheetLayout(width,height,depth,[5,10,12.5,16,20,25,50,100]);
 const planTop=planStart+(row?0:4);
 const hanging=result.modules.map((module,i)=>({module,i:i+1})).filter(({module})=>module.mountingHeight!=null);
 const inlineNotes=hanging.length<=3&&planBottom+(row?0:4)<=163;
 const note=(module,i,y)=>text(12,y,'Korpus '+i+' · OK Korpus ab FFB: '+mm(module.mountingHeight)+' mm');
 const project=cabinetProjection(parts);
 const shortTitle=Array.from(title);
 const printedTitle=shortTitle.length>66?shortTitle.slice(0,65).join('')+'…':title;
 const noteSheets=hanging.length&&!inlineNotes?Math.ceil(hanging.length/26):0;
 const pageCount=1+noteSheets;
 const first=`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Gesamtzeichnung der Schrankzeile">
 <style>
 ${technicalLineStyles}
 text{font:3px Arial,sans-serif;fill:#181818}.title{font-size:4px;font-weight:bold}.heading{font-weight:bold}
 .dim,.border{stroke:#181818;stroke-width:.2;fill:none}.measure{paint-order:stroke;stroke:white;stroke-width:.6}
 </style>
 <rect width="297" height="210" fill="white"/><rect x="7" y="6" width="283" height="198" class="border"/>
 ${line(7,26,290,26,'border')}${line(7,195,290,195,'border')}
 <g data-label-area="8 7 289 25">${text(12,15,printedTitle,'title')}${text(12,22,'Schrankzeile · Gesamtzeichnung','heading')}</g>
 <g data-label-area="8 27 289 194">
 ${text(front,top-4,'Vorderansicht','heading')}
 ${text(side,top-4,'Seitenansicht von links','heading')}
 ${text(planX,planTop-4,'Draufsicht','heading')}
 ${project('front',(x,z)=>[front+(x-minX)*s,bottom+z*s])}
 ${project('left',(y,z)=>[side+(maxY+y)*s,bottom+z*s])}
 ${project('top',(x,y)=>[planX+(x-minX)*s,planTop+(maxY+y)*s])}
 ${horizontal(front,front+width*s,bottom+6,bottom,mm(width))}
 ${vertical(top,bottom,front-8,front,mm(height))}
 ${horizontal(side,side+depth*s,bottom+6,bottom,mm(depth))}
 ${inlineNotes?hanging.map(({module,i},index)=>note(module,i,170+index*5)).join(''):''}
 ${line(12,186,22,186,'hidden-edge')}${text(25,187,'Verdeckte Kanten und Umrisse')}
 </g>
 <g data-label-area="8 196 289 204">
 ${text(12,201,'Planungsentwurf · Maßstab 1:'+denominator+' · Maße in mm')}
 ${text(285,201,'A4 · Blatt 1/'+pageCount,'','end')}
 </g></svg>`;
 if(!noteSheets)return [first];
 const sheets=Array.from({length:noteSheets},(_,sheet)=>`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Montagehöhen der Hängeschränke">
 <style>${technicalLineStyles} text{font:3.5px Arial,sans-serif;fill:#181818}.title{font-size:4px;font-weight:bold}.border{stroke:#181818;stroke-width:.2;fill:none}</style>
 <rect width="297" height="210" fill="white"/><rect x="7" y="6" width="283" height="198" class="border"/>
 ${line(7,26,290,26,'border')}${line(7,195,290,195,'border')}
 <g data-label-area="8 7 289 194">${text(12,15,printedTitle,'title')}${text(12,22,'Montagehöhen · Oberkante Korpus ab fertigem Fußboden','heading')}
 ${hanging.slice(sheet*26,(sheet+1)*26).map(({module,i},index)=>note(module,i,36+index*6)).join('')}</g>
 <g data-label-area="8 196 289 204">${text(12,201,'Planungsentwurf · Maße in mm')}${text(285,201,'A4 · Blatt '+(sheet+2)+'/'+pageCount,'','end')}</g></svg>`);
 return [first,...sheets];
}
