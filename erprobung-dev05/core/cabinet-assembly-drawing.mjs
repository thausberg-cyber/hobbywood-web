import {denominators} from './drawing-scales.mjs?v=massstabsreihe';
import {cabinetProjection} from './cabinet-projection.mjs';
import {fasciaDetailPages} from './cabinet-fascia-drawing.mjs?v=massstabsreihe';
import {technicalLineStyles,extensionLine} from './drawing-lines.mjs?v=din919-projektregeln';
import {drawingBlock} from './drawing-lines.mjs?v=blattanordnung';

const n=value=>Number(value.toFixed(5));
const mm=value=>value.toLocaleString('de-DE',{maximumFractionDigits:3});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x,y,X,Y,cls='dim')=>`<path class="${cls}" d="M${n(x)},${n(y)} L${n(X)},${n(Y)}"/>`;
const text=(x,y,label,cls='',anchor='start')=>`<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}">${escape(label)}</text>`;

// Pack the three views and the mounting notes on one A4 sheet whenever they
// remain legible. A second sheet is only needed after every free note area is full.
function compactLayout(width,height,depth,noteCount,noteLength){
 const front=29,top=35,noteWidth=noteLength*1.65+3;
 const noteArea=(x,y)=>x+noteWidth<=285&&y<=180
  ?{x,y,capacity:Math.floor((180-y)/5)+1}:null;
 const candidates=[];
 for(const denominator of denominators.filter(value=>value>=5)){
  const scale=1/denominator,w=width*scale,h=height*scale,d=depth*scale,bottom=top+h;
  const side=front+w+24;
  if(side+d<=285&&bottom+8<=190){
   const planTop=bottom+18,planBottom=planTop+d;
   if(planBottom<=181){
    const notes=[noteArea(front+w+14,planTop+3),noteArea(12,planBottom+9)]
     .filter(Boolean).sort((a,b)=>b.capacity-a.capacity)[0]??{x:12,y:0,capacity:0};
    candidates.push({denominator,scale,front,top,bottom,side,planX:front,planTop,planBottom,notes,row:false});
   }
   const planX=side+d+24;
   if(planX+w<=285&&bottom<=177){
    const notes=[noteArea(planX+w+14,top+9),noteArea(12,bottom+12)]
     .filter(Boolean).sort((a,b)=>b.capacity-a.capacity)[0]??{x:12,y:0,capacity:0};
    candidates.push({denominator,scale,front,top,bottom,side,planX,planTop:top,planBottom:top+d,notes,row:true});
   }
  }
 }
 const complete=candidates.filter(candidate=>candidate.notes.capacity>=noteCount);
 const available=complete.length?complete:candidates;
 if(!available.length)throw Error('Die Gesamtansichten passen auch im kleinsten Maßstab nicht auf A4.');
 return available.sort((a,b)=>a.denominator-b.denominator||Number(a.row)-Number(b.row)||b.notes.capacity-a.notes.capacity)[0];
}

function horizontal(x,end,y,edge,label){
 const tick=at=>line(at-.9,y+.9,at+.9,y-.9);
 const outside=end-x<Math.max(9,label.length*2.2);
 const lineEnd=outside?end+Math.max(10,label.length*2.2+3):end;
 return extensionLine([x,edge],[x,y])+extensionLine([end,edge],[end,y])+line(x,y,lineEnd,y)+tick(x)+tick(end)+
  (outside?text(end+2,y-1.6,label,'measure'):text((x+end)/2,y-1.6,label,'measure','middle'));
}
function vertical(y,end,x,edge,label){
 const tick=at=>line(x-.9,at+.9,x+.9,at-.9);
 const outside=end-y<Math.max(9,label.length*2.2);
 const lineEnd=outside?end+Math.max(10,label.length*2.2+3):end;
 const labelY=outside?lineEnd-1:(y+end)/2;
 return extensionLine([edge,y],[x,y])+extensionLine([edge,end],[x,end])+line(x,y,x,lineEnd)+tick(y)+tick(end)+
  `<g transform="translate(${n(x-1.6)} ${n(labelY)}) rotate(-90)">${text(0,0,label,'measure',outside?'start':'middle')}</g>`;
}

export function cabinetAssemblyDrawingPages(result,title,{caption='Schrankzeile · Gesamtzeichnung',prefix='assembly'}={}){
 const {extentWidth:width,height,extentDepth:depth,minX,maxY,parts}=result;
 const hanging=result.modules.map((module,i)=>({module,i:i+1})).filter(({module})=>module.mountingHeight!=null);
 const noteLabel=(module,i)=>'Korpus '+i+' · OK Korpus ab FFB: '+mm(module.mountingHeight)+' mm';
 const maxNoteLength=Math.max(0,...hanging.map(({module,i})=>noteLabel(module,i).length));
 const {denominator,scale:s,front,side,top,bottom,planX,planTop,notes}=compactLayout(width,height,depth,hanging.length,maxNoteLength);
 const firstNotes=hanging.slice(0,notes.capacity),extraNotes=hanging.slice(notes.capacity);
 const note=(module,i,x,y)=>text(x,y,noteLabel(module,i));
 const project=cabinetProjection(parts);
 const shortTitle=Array.from(title);
 const printedTitle=shortTitle.length>66?shortTitle.slice(0,65).join('')+'…':title;
 const noteSheets=Math.ceil(extraNotes.length/26);
 const extraFasciaSheets=result.modules.flatMap((module,i)=>fasciaDetailPages(module.fascias,title,{
  prefix:prefix+'-korpus-'+(module.id??i+1),moduleLabel:'Korpus '+(i+1),offset:[module.x,module.rear,module.base],groupMinX:minX
 }));
 const pageCount=1+noteSheets+extraFasciaSheets.length;
 const first=`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="${escape(caption)}">
 <style>
 ${technicalLineStyles}
 text{font:3px Arial,sans-serif;fill:#181818}.title{font-size:4px;font-weight:bold}.heading{font-weight:bold}
 .dim,.border{stroke:#181818;stroke-width:.2;fill:none}.measure{paint-order:stroke;stroke:white;stroke-width:.6}
 </style>
 <rect width="297" height="210" fill="white"/><rect x="7" y="6" width="283" height="198" class="border"/>
 ${line(7,26,290,26,'border')}
 <g data-label-area="8 7 289 25">${text(12,15,printedTitle,'title')}${text(12,22,caption,'heading')}</g>
 <g data-label-area="8 27 289 194">
 ${drawingBlock(prefix+'-front','Vorderansicht',text(front,top-4,'Vorderansicht · M 1:'+denominator,'heading')
  +project('front',(x,z)=>[front+(x-minX)*s,bottom+z*s])+horizontal(front,front+width*s,bottom+6,bottom,mm(width))
  +vertical(top,bottom,front-8,front,mm(height)))}
 ${drawingBlock(prefix+'-side','Seitenansicht von links',text(side,top-4,'Seitenansicht von links · M 1:'+denominator,'heading')
  +project('left',(y,z)=>[side+(maxY+y)*s,bottom+z*s])+horizontal(side,side+depth*s,bottom+6,bottom,mm(depth)))}
 ${drawingBlock(prefix+'-plan','Draufsicht',text(planX,planTop-4,'Draufsicht · M 1:'+denominator,'heading')
  +project('top',(x,y)=>[planX+(x-minX)*s,planTop+(maxY+y)*s]))}
 ${firstNotes.length?drawingBlock('assembly-heights','Montagehöhen',firstNotes.map(({module,i},index)=>note(module,i,notes.x,notes.y+index*5)).join('')):''}
 <g data-arrange-fixed="">${line(12,186,22,186,'hidden-edge')}${text(25,187,'Verdeckte Kanten und Umrisse')}</g>
 </g>
 <g data-label-area="8 196 289 204">
 ${text(12,201,'Planungsentwurf · Maßstab 1:'+denominator+' · Maße in mm')}
 ${text(285,201,'A4 · Blatt 1/'+pageCount,'','end')}
 </g></svg>`;
 if(!noteSheets)return [first,...extraFasciaSheets];
 const sheets=Array.from({length:noteSheets},(_,sheet)=>`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Montagehöhen der Hängeschränke">
 <style>${technicalLineStyles} text{font:3.5px Arial,sans-serif;fill:#181818}.title{font-size:4px;font-weight:bold}.border{stroke:#181818;stroke-width:.2;fill:none}</style>
 <rect width="297" height="210" fill="white"/><rect x="7" y="6" width="283" height="198" class="border"/>
 ${line(7,26,290,26,'border')}
 <g data-label-area="8 7 289 194">${text(12,15,printedTitle,'title')}${text(12,22,'Montagehöhen · Oberkante Korpus ab fertigem Fußboden','heading')}
 ${drawingBlock('assembly-heights','Montagehöhen',extraNotes.slice(sheet*26,(sheet+1)*26).map(({module,i},index)=>note(module,i,12,36+index*6)).join(''))}</g>
 <g data-label-area="8 196 289 204">${text(12,201,'Planungsentwurf · Maße in mm')}${text(285,201,'A4 · Blatt '+(sheet+2)+'/'+pageCount,'','end')}</g></svg>`);
 return [first,...sheets,...extraFasciaSheets];
}
