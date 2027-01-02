import {cabinetSheetLayout} from './cabinet-sheet-layout.mjs?v=massstabsreihe';
import {cabinetAssemblyDrawingPages} from './cabinet-assembly-drawing.mjs?v=massstabsreihe';
import {fasciaDetailPages} from './cabinet-fascia-drawing.mjs?v=massstabsreihe';
import {sockelPages} from './panel-plinth.mjs?v=massstabsreihe';
import {cabinetDoorSheet,mountedDoorDrills} from './cabinet-door-drawing.mjs?v=massstabsreihe';
import {cabinetProjection} from './cabinet-projection.mjs';
import {handleDrills} from './cabinet-handles.mjs?v=bohrmitte';
import {drawingBlock,technicalLineStyles,extensionLine,drawingTextField} from './drawing-lines.mjs?v=einzelne-textfelder';

const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const rect=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const text=(x,y,value)=>`<text x="${x}" y="${y}">${escape(value)}</text>`;

export function cabinetDrawingPages(input,result,title,plinth=null){
 const hasFascias=!!result.fascias?.parts.length;
 // Keep the existing detailed case/door reference drawing (hinge and drilling
 // datums are measured on the structural case); never crop or overlay it with
 // wider fascias. A separate complete overview precedes it.
 const bodyResult=hasFascias?{...result,withoutFascias:true,parts:result.parts.filter(p=>!p.id.startsWith('fascia-'))}:result;
 const bodyTitle=title;
 const page=result.door&&(result.doors?.length??1)===1?cabinetDoorSheet(input,result.door,bodyTitle,plinth,bodyResult):openCabinetSheet(input,bodyResult,bodyTitle,plinth);
 const pages=plinth?[page,...sockelPages(plinth.model,{title:title+' · Plattensockel',status:'Planungsentwurf',compact:true})]:[page];
 if(!hasFascias)return pages;
 const shift=-(plinth?.origin[2]??0),offset=point=>[point[0],point[1],point[2]+shift];
 const parts=result.parts.map(p=>({...p,origin:offset(p.origin),...(p.max?{max:offset(p.max)}:{}),
  ...(p.solid?.extensions?.length?{solid:{...p.solid,extensions:p.solid.extensions.map(e=>({...e,origin:offset(e.origin)}))}}:{})}));
 const bounded=parts.filter(p=>p.max);
 const minX=Math.min(0,...bounded.map(p=>p.origin[0])),maxX=Math.max(input.width,...bounded.map(p=>p.max[0]));
 const minY=Math.min(0,...bounded.map(p=>p.origin[1])),maxY=Math.max(input.depth,...bounded.map(p=>p.max[1]));
 const height=Math.max(input.height+shift,...bounded.map(p=>p.max[2]));
 const overview=cabinetAssemblyDrawingPages({parts,modules:[],minX,maxY,extentWidth:maxX-minX,extentDepth:maxY-minY,height},
  title,{caption:'Korpus · Gesamtzeichnung mit Blenden',prefix:'fascia-overview'});
 return [...overview,...pages,...fasciaDetailPages(result.fascias,title)];
}

function openCabinetSheet(input,result,title,plinth){
 const {width,height,depth}=input,worktop=result.worktop;
 const totalHeight=(plinth?.totalHeight??height)+(worktop?.thickness??0);
 const left=worktop?.part.origin[0]??0,rear=worktop?.part.origin[1]??0;
 const handles=result.handles??[];
 const doors=result.doors??[];
 const frontDepth=Math.max(depth,...doors.map(door=>door.yFront),worktop?.part.max[1]??0,result.drawer?.yFront??0,...handles.flatMap(h=>h.parts.map(p=>p.max[1])));
 const {denominator,scale:s,front,side,top,bottom,planX,planTop,planBottom,notes}=cabinetSheetLayout(worktop?.width??width,totalHeight,frontDepth-rear);
 const offset=plinth?.origin[2]??0, Z=v=>bottom+(offset+v)*s;
 const base=Z(0),caseTop=Z(-height),caseX=front-left*s;
 const drawer=result.drawer;
 const project=cabinetProjection(result.parts,[...doors.flatMap(door=>mountedDoorDrills(input,door)),...handleDrills(handles)]);
 const tick=(x,y)=>line(x-1,y+1,x+1,y-1);
 const horizontal=(x,w,y,edge)=>`<g class="dim">${extensionLine([x,edge],[x,y])}${extensionLine([x+w*s,edge],[x+w*s,y])}${line(x,y,x+w*s,y)}${tick(x,y)}${tick(x+w*s,y)}<text x="${x+w*s/2}" y="${y-1.6}" text-anchor="middle">${de(w)}</text></g>`;
 const vertical=`<g class="dim">${line(front-12,caseTop,caseX-2,caseTop)}${line(front-12,base,caseX-2,base)}${line(front-10,caseTop,front-10,base)}${tick(front-10,caseTop)}${tick(front-10,base)}<text transform="translate(${front-12},${(caseTop+base)/2}) rotate(-90)" text-anchor="middle">${de(height)}</text></g>`;
 const viewScale=' · M 1:'+denominator;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
 <style>text{font:3.2px Arial;fill:#222}rect,line{stroke:#222;stroke-width:.35;fill:none}.dim line{stroke-width:.25}${technicalLineStyles}</style>
 ${rect(6,6,285,198)}
 ${text(12,15,title)}${text(12,23,'Korpus'+(doors.length>1?' mit '+doors.length+' Drehtüren übereinander':'')+(drawer?' mit Schubkasten':'')+(plinth?(drawer?' und Plattensockel':' mit Plattensockel'):'')+(result.withoutFascias?' · Korpusmaße ohne Blenden':' · Gesamtzeichnung'))}
 ${drawingBlock('front','Vorderansicht',text(front,top-5,'Vorderansicht'+viewScale)
  +project('front',(x,z)=>[caseX+x*s,Z(z)])
  +doors.map(door=>text(caseX+(door.outer[0]+door.outer[1])*s/2-2,Z(-(door.outer[2]+door.outer[3])/2)+1.4,'T'+door.number)).join('')+vertical)}
 ${drawingBlock('side','Seitenansicht von links',text(side,top-5,'Ansicht von links'+viewScale)
  +project('left',(y,z)=>[side+(frontDepth+y)*s,Z(z)])+horizontal(side+(frontDepth-depth)*s,depth,bottom+7,base))}
 ${drawingBlock('plan','Draufsicht',text(planX,planTop-3,'Draufsicht'+viewScale)
  +project('top',(x,y)=>[planX+(x-left)*s,planTop+(frontDepth+y)*s])+horizontal(planX-left*s,width,planBottom+7,planBottom))}
  <g data-drawing-block="notes" data-drawing-block-label="Korpusmaße">${worktop?drawingTextField('worktop','Arbeitsplatte',text(notes,139,'Arbeitsplatte: '+[worktop.width,worktop.depth,worktop.thickness].map(de).join(' × ')+' mm (B × T × D)')):''}
 ${text(notes,148,'Korpus B × H × T: '+[width,height,depth].map(de).join(' × ')+' mm')}
 ${plinth?drawingTextField('plinth','Sockel und Gesamthöhe',text(notes,156,(worktop?'Gesamthöhe mit Sockel und Arbeitsplatte ':'Gesamthöhe mit Sockel ')+de(totalHeight)+' mm · Rücksprung '+de(plinth.inset)+' mm')):''}
 ${drawer?drawingTextField('drawer','Schubkasten',text(notes,164,'Schubkasten: '+[drawer.width,drawer.depth,drawer.height].map(de).join(' × ')+' mm (B × T × H)')):''}
 ${doors.length===2?drawingTextField('doors','Türblätter und Fugen',text(notes,172,'T1 unten · Türblatthöhe '+de(doors[0].height)+' mm')+text(notes,180,'T2 oben · Türblatthöhe '+de(doors[1].height)+' mm · Fuge '+de(doors[1].outer[2]-doors[0].outer[3])+' mm')):''}</g>
 ${text(12,196,'Planungsentwurf · Maßstab 1:'+denominator+' · Maße in mm')}
 <line class="hidden-edge" x1="165" y1="196" x2="175" y2="196"/>${text(178,197,'Verdeckte Kanten und Umrisse')}
 </svg>`;
}
