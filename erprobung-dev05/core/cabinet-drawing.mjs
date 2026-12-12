import {sockelPages} from './panel-plinth.mjs?v=linienregeln';
import {cabinetDoorSheet} from './cabinet-door-drawing.mjs?v=griffarten';
import {cabinetProjection} from './cabinet-projection.mjs';
import {handleDrills} from './cabinet-handles.mjs?v=griffarten';
import {technicalLineStyles} from './drawing-lines.mjs';

const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const rect=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const text=(x,y,value)=>`<text x="${x}" y="${y}">${escape(value)}</text>`;

export function cabinetDrawingPages(input,result,title,plinth=null){
 const page=result.door?cabinetDoorSheet(input,result.door,title,plinth,result):openCabinetSheet(input,result,title,plinth);
 return plinth?[page,...sockelPages(plinth.model,{title:title+' · Plattensockel',status:'Planungsentwurf',compact:true})]:[page];
}

function openCabinetSheet(input,result,title,plinth){
 const {width,height,depth}=input,totalHeight=plinth?.totalHeight??height;
 const handles=result.handles??[];
 const frontDepth=Math.max(depth,result.drawer?.yFront??0,...handles.flatMap(h=>h.parts.map(p=>p.max[1])));
 const fit=Math.max(width/121,frontDepth/(handles.length?48:45),totalHeight/86);
 const denominator=[1,2,5,10,20,50,100].find(value=>value>=fit)??Math.ceil(fit);
 const s=1/denominator,front=29,side=174,bottom=124;
 const offset=plinth?.origin[2]??0, Z=v=>bottom+(offset+v)*s;
 const top=Z(-height),base=Z(0);
 const drawer=result.drawer,planTop=handles.length?136:137;
 const project=cabinetProjection(result.parts,handleDrills(handles));
 const horizontal=(x,w,y,edge)=>`<g class="dim">${line(x,edge,x,y+2)}${line(x+w*s,edge,x+w*s,y+2)}${line(x,y,x+w*s,y)}<text x="${x+w*s/2}" y="${y-1.6}" text-anchor="middle">${de(w)}</text></g>`;
 const vertical=`<g class="dim">${line(front-12,top,front-2,top)}${line(front-12,base,front-2,base)}${line(front-10,top,front-10,base)}<text transform="translate(${front-12},${(top+base)/2}) rotate(-90)" text-anchor="middle">${de(height)}</text></g>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
 <style>text{font:4px Arial;fill:#222}rect,line{stroke:#222;stroke-width:.35;fill:none}.dim line{stroke-width:.25}${technicalLineStyles}</style>
 ${rect(6,6,285,198)}
 ${text(12,15,title)}${text(12,23,'Korpus'+(drawer?' mit Schubkasten':'')+(plinth?(drawer?' und Plattensockel':' mit Plattensockel'):'')+' · Gesamtzeichnung')}
 ${text(front,35,drawer?'Vorderansicht':'Vorderansicht · offener Korpus')}${text(side,35,'Seitenansicht von links')}${text(front,planTop-4,'Draufsicht')}
 ${project('front',(x,z)=>[front+x*s,Z(z)])}
 ${project('left',(y,z)=>[side+(frontDepth+y)*s,Z(z)])}
 ${project('top',(x,y)=>[front+x*s,planTop+(frontDepth+y)*s])}
 ${horizontal(front,width,189,planTop+frontDepth*s)}${horizontal(side+(frontDepth-depth)*s,depth,bottom+7,base)}${vertical}
 ${text(160,150,'Korpus B × H × T: '+[width,height,depth].map(de).join(' × ')+' mm')}
 ${plinth?text(160,158,'Gesamthöhe mit Sockel '+de(totalHeight)+' mm · Rücksprung '+de(plinth.inset)+' mm'):''}
 ${drawer?text(160,166,'Schubkasten: '+[drawer.width,drawer.depth,drawer.height].map(de).join(' × ')+' mm (B × T × H)'):''}
 ${text(12,196,'Planungsentwurf · Maßstab 1:'+denominator+' · Maße in mm')}
 <line class="hidden-edge" x1="165" y1="196" x2="175" y2="196"/>${text(178,197,'Verdeckte Kanten und Umrisse')}
 </svg>`;
}
