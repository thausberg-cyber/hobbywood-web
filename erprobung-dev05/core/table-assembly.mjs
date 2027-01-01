import {mesh} from './renderer.mjs';
import {cabinetProjection} from './cabinet-projection.mjs';
import {drawingBlock,technicalLineStyles,extensionLine} from './drawing-lines.mjs';

const round=value=>Number(value.toFixed(5));
const mm=value=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:2,useGrouping:false}).format(value);
const n=round;
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x,y,X,Y,cls='dim')=>'<line x1="'+n(x)+'" y1="'+n(y)+'" x2="'+n(X)+'" y2="'+n(Y)+'" class="'+cls+'"/>';
const text=(x,y,value,cls='',anchor='start')=>'<text x="'+n(x)+'" y="'+n(y)+'" class="'+cls+'" text-anchor="'+anchor+'">'+escape(value)+'</text>';
const number=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()?Number(value.trim().replace(',','.')):NaN;
const tick=(x,y)=>line(x-.8,y+1,x+.8,y-1);
const dimX=(a,b,y,edge,value)=>extensionLine([a,edge],[a,y])+extensionLine([b,edge],[b,y])+line(a,y,b,y)+tick(a,y)+tick(b,y)+text((a+b)/2,y-1.6,mm(value),'measure','middle');
const dimY=(a,b,x,edge,value)=>extensionLine([edge,a],[x,a])+extensionLine([edge,b],[x,b])+line(x,a,x,b)+tick(x,a)+tick(x,b)+
 '<g transform="translate('+n(x-1.5)+' '+n((a+b)/2)+') rotate(-90)">'+text(0,0,mm(value),'measure','middle')+'</g>';

function bounds(points){
 const extents=axis=>{const values=points.map(point=>point[axis]);return [Math.min(...values),Math.max(...values)];};
 const [[left,right],[rear,front],[floor,top]]=[0,1,2].map(extents);
 return {left,right,rear,front,floor,top};
}

export function tableSourceGeometry(parts,isTop){
 const points=mesh({parts}).flatMap(face=>face.vertices);
 if(!points.length)throw Error('Das Projekt hat keine darstellbare Geometrie.');
 const outside=bounds(points);
 const contactZ=isTop?0:outside.top;
 const contact=bounds(points.filter(point=>Math.abs(point[2]-contactZ)<1e-6));
 if([contact.left,contact.right,contact.rear,contact.front].some(value=>!Number.isFinite(value)))
  throw Error('Die Auflagefläche des Projekts konnte nicht abgeleitet werden.');
 return {outside,contact,contactZ};
}

function translated(parts,offset,prefix){
 return parts.map(part=>({...part,id:prefix+part.id,
  origin:part.origin.map((value,index)=>value+offset[index]),
  solid:{...part.solid,...(part.solid.extensions?{extensions:part.solid.extensions.map(extension=>({...extension,
   origin:extension.origin.map((value,index)=>value+offset[index])}))}:{})}
 }));
}

export function groupedTableCuts(top,base){
 const grouped=new Map();
 for(const [group,source] of [['Tischplatte',top],['Untergestell',base]])for(const row of source.cuts){
  const key=JSON.stringify([group,row.name,row.material,row.diameter,row.length,row.width,row.thickness]);
  const existing=grouped.get(key);
  if(existing)existing.quantity+=row.quantity;
  else grouped.set(key,{...row,group});
 }
 return [...grouped.values()];
}

export function tableAssemblyModel(draft){
 const {top,base,placement}=draft;
 if(!top||!base)return {ok:false,issue:'Tischplatte und Untergestell aus „Meine Projekte“ auswählen.'};
 const t=top.geometry,b=base.geometry;
 const gapX=round(t.outside.right-t.outside.left-b.contact.right+b.contact.left);
 const gapY=round(t.outside.front-t.outside.rear-b.contact.front+b.contact.rear);
 if(gapX<0||gapY<0)return {ok:false,issue:'Die Tischplatte muss die Auflage des Untergestells vollständig abdecken.'};
 const centered=placement==='center';
 const left=centered?gapX/2:number(draft.left),front=centered?gapY/2:number(draft.front);
 if(![left,front].every(Number.isFinite)||left<0||front<0||left>gapX||front>gapY)
  return {ok:false,issue:'Überstand links zwischen 0 und '+mm(gapX)+' mm und vorn zwischen 0 und '+mm(gapY)+' mm eingeben.'};
 const right=round(gapX-left),rear=round(gapY-front);
 const dx=b.contact.left-left-t.outside.left,dy=b.contact.rear-rear-t.outside.rear,dz=b.contactZ-t.contactZ;
 const board=translated(top.parts,[dx,dy,dz],'plate-'),stand=translated(base.parts,[0,0,0],'base-');
 const plate={left:t.outside.left+dx,right:t.outside.right+dx,rear:t.outside.rear+dy,front:t.outside.front+dy,
  bottom:b.contactZ,top:t.outside.top+dz};
 const box={left:Math.min(b.outside.left,plate.left),right:Math.max(b.outside.right,plate.right),
  rear:Math.min(b.outside.rear,plate.rear),front:Math.max(b.outside.front,plate.front),
  floor:b.outside.floor,top:plate.top};
 const dimensions=[round(box.right-box.left),round(box.front-box.rear),round(box.top-box.floor)];
 return {ok:true,parts:[...board,...stand],plate,box,dimensions,overhangs:{left,right,front,rear},
  cuts:groupedTableCuts(top,base),width:round(t.outside.right-t.outside.left),depth:round(t.outside.front-t.outside.rear)};
}

export function tableCutSize(row){
 return row.diameter?'Ø '+mm(row.diameter)+' × '+mm(row.length):[row.length,row.width,row.thickness].map(mm).join(' × ');
}

function sheet(title,caption,body){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><style>'+
  technicalLineStyles+' text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{fill:none;stroke:#181818;stroke-width:.2}</style>'+
  '<rect x="7" y="6" width="283" height="198" class="border"/>'+line(7,26,290,26,'border')+
  text(12,14,title,'heading')+text(12,21,caption)+body+'</svg>';
}

export function tableAssemblyPages(result,title){
 const {box,plate,dimensions:[width,depth,height],overhangs:{left,right,front,rear},cuts}=result;
 const den=[1,2,5,10,12.5,16,20,25,50,100,200,500].find(d=>(width+depth)/d<=218&&width/d<=157&&(height+depth)/d<=115&&height/d<=103);
 if(!den)throw Error('Die Gesamtansichten des Tischs passen bei den eingegebenen Maßen nicht auf A4.');
 const s=1/den,caption=' · M 1:'+mm(den);
 const x=25,y=46,bottom=y+height*s,side=x+width*s+22,plan=bottom+25;
 const frontX=u=>x+(u-box.left)*s, sideX=v=>side+(box.front+v)*s;
 const elev=z=>y+(box.top+z)*s,planY=v=>plan+(box.front+v)*s;
 const project=cabinetProjection(result.parts);
 const frontView=drawingBlock('table-front','Vorderansicht',text(x,y-8,'Vorderansicht'+caption,'heading')+
  project('front',(u,z)=>[frontX(u),elev(z)])+dimY(y,bottom,x-9,x,height)+
  dimX(frontX(plate.left),frontX(plate.right),bottom+7,bottom,result.width));
 const sideView=drawingBlock('table-side','Seitenansicht von links',text(side,y-8,'Seitenansicht von links'+caption,'heading')+
  text(side,y-3,'Vorderseite links')+project('left',(v,z)=>[sideX(v),elev(z)])+
  dimX(sideX(-plate.front),sideX(-plate.rear),bottom+7,bottom,result.depth));
 const planView=drawingBlock('table-plan','Draufsicht',text(x,plan-5,'Draufsicht'+caption,'heading')+
  project('top',(u,v)=>[frontX(u),planY(v)]));
 const notesX=x+width*s+15;
 const notes=drawingBlock('table-overhangs','Plattenüberstände',text(notesX,plan-5,'Überstand ab Auflagekante','heading')+
  text(notesX,plan+2,'Links '+mm(left)+' mm · rechts '+mm(right)+' mm')+
  text(notesX,plan+8,'Vorn '+mm(front)+' mm · hinten '+mm(rear)+' mm')+
  text(notesX,plan+20,'Die Befestigung der Tischplatte am Gestell ist offen.'));
 const pages=[sheet(title,'Tisch · Gesamtzeichnung',frontView+sideView+planView+notes)];
 for(let start=0;start<cuts.length;start+=23){
  const rows=cuts.slice(start,start+23).map((part,i)=>{
   const rowY=49+i*6;
   return text(14,rowY,part.group)+text(51,rowY,part.name.slice(0,53))+
    text(155,rowY,part.quantity)+text(171,rowY,tableCutSize(part))+
    text(226,rowY,(part.material||'offen').slice(0,32));
  }).join('');
  pages.push(sheet(title,'Tisch · Zuschnittliste',drawingBlock('table-cuts-'+(start+1),'Zuschnittliste',
   text(14,39,'Herkunft','heading')+text(51,39,'Bauteil','heading')+text(155,39,'Anz.','heading')+
   text(171,39,'Zuschnitt (mm)','heading')+text(226,39,'Werkstoff','heading')+rows)));
 }
 return pages;
}
