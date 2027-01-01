import {mesh} from './renderer.mjs';
import {cabinetProjection} from './cabinet-projection.mjs?v=tisch-unteransicht';
import {drawingBlock,technicalLineStyles,extensionLine,arrowTip} from './drawing-lines.mjs';

const round=value=>Number(value.toFixed(5));
const mm=value=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:2,useGrouping:false}).format(value);
const n=round;
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x,y,X,Y,cls='dim')=>'<line x1="'+n(x)+'" y1="'+n(y)+'" x2="'+n(X)+'" y2="'+n(Y)+'" class="'+cls+'"/>';
const text=(x,y,value,cls='',anchor='start')=>'<text x="'+n(x)+'" y="'+n(y)+'" class="'+cls+'" text-anchor="'+anchor+'">'+escape(value)+'</text>';
const number=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()?Number(value.trim().replace(',','.')):NaN;
export const tableFixingMethods=Object.freeze({
 screws:'Schrauben mit Rund- bzw. Langloch',
 buttons:'Nutklötze',
 hardware:'Tischplattenbeschläge',
 custom:'Eigene Befestigungsart'
});
export const tableFixingTypes=Object.freeze({fixed:'Festpunkt',sliding:'Gleitpunkt'});
export const tableSlideDirections=Object.freeze({x:'Parallel zur Vorderkante',y:'Rechtwinklig zur Vorderkante'});

export function tableFixingPointId(type,index){
 return (type==='sliding'?'G':'F')+(index+1);
}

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

const referenceCache=new WeakMap();

export function tableFixingReferences(base){
 if(!base)return {};
 if(referenceCache.has(base))return referenceCache.get(base);
 const boundsById=new Map(base.parts.map(part=>[part.id,bounds(mesh({parts:[part]}).flatMap(face=>face.vertices))]));
 const result={};
 function add(key,label,short,ids,foot=null){
  const [left,right]=ids.map(id=>boundsById.get(id));
  if(!left||!right||left.right>=right.left)return;
  const front=foot==='front'?Math.min(left.rear,right.rear):Math.min(left.front,right.front);
  const rear=foot==='rear'?Math.max(left.front,right.front):Math.max(left.rear,right.rear);
  const span=foot?
   (foot==='front'?front-base.geometry.contact.rear:base.geometry.contact.front-rear):front-rear;
  if(span<=0)return;
  result[key]={label,short,left:left.right,right:right.left,start:foot==='rear'?rear:front,
   sign:foot==='rear'?1:-1,span};
 }
 add('wanges','Linke und rechte Wange','Wangen',['wange-links','wange-rechts']);
 if(!result.wanges&&boundsById.has('left')&&boundsById.has('right')){
  const plinth=boundsById.has('front')&&boundsById.has('rear');
  add(plinth?'plinth':'wanges',plinth?'Linke und rechte Sockelseite':'Linke und rechte Wange',plinth?'Sockel':'Wangen',['left','right']);
  if(plinth){
   const ref=result.plinth;
   if(ref){
    ref.start=boundsById.get('front').rear;
    ref.span=ref.start-boundsById.get('rear').front;
    if(ref.span<=0)delete result.plinth;
   }
  }
 }
 const round=boundsById.has('round-post-00');
 add('aprons','Linke und rechte Querzarge','Querzargen',round?['short-left','short-right']:['short-0','short-1']);
 const prefix=round?'round-post-':'post-';
 add('feetFront','Vordere Füße links und rechts','Füße vorn',[prefix+'01',prefix+'11'],'front');
 add('feetRear','Hintere Füße links und rechts','Füße hinten',[prefix+'00',prefix+'10'],'rear');
 if(result.feetFront&&result.feetRear){
  const gap=result.feetFront.start-result.feetRear.start;
  if(gap>0)result.feetFront.span=result.feetRear.span=gap;
 }
 referenceCache.set(base,result);
 return result;
}

function plateFixing(input,plate,board,base){
 if(!input?.method||!Array.isArray(input.pairs)&&input.points?.length)return null;
 if(!Object.hasOwn(tableFixingMethods,input.method))throw Error('Befestigungsart auswählen.');
 const detail=String(input.detail??'').trim();
 if(detail.length>100)throw Error('Angabe zur Befestigung auf 100 Zeichen kürzen.');
 if(input.method==='custom'&&!detail)throw Error('Eigene Befestigungsart benennen.');
 if(!input.pairs?.length)throw Error('Mindestens ein Befestigungspaar hinzufügen.');
 const references=tableFixingReferences(base);
 const underside=mesh({parts:board}).filter(face=>face.normal[2]<-.99999&&
  face.vertices.every(vertex=>Math.abs(vertex[2]-plate.bottom)<1e-6));
 const occupied=new Set();
 const points=input.pairs.flatMap(({type,reference,inset,along,direction},index)=>{
  if(!Object.hasOwn(tableFixingTypes,type))throw Error('Festpunkt oder Gleitpunkt auswählen.');
  const id=tableFixingPointId(type,index),A=number(inset),B=number(along);
  const ref=Object.hasOwn(references,reference)?references[reference]:null;
  if(!ref)throw Error(id+': Bezug am Untergestell auswählen.');
  if(![inset,along].every(value=>/^\d+(?:[.,]\d{1,2})?$/.test(String(value).trim())))
   throw Error(id+': Beide Abstände in mm mit höchstens zwei Nachkommastellen eingeben.');
  if(A>=(ref.right-ref.left)/2||B>ref.span)
   throw Error(id+': Das Paar muss im lichten Innenbereich am gewählten Bezug liegen.');
  if(type==='sliding'&&!Object.hasOwn(tableSlideDirections,direction))throw Error(id+': Gleitrichtung auswählen.');
  const v=round(ref.start+ref.sign*B);
  return [round(ref.left+A),round(ref.right-A)].map((u,side)=>{
   if(!underside.some(({vertices})=>{
    const crosses=vertices.map(([a,b],i)=>{
     const [c,d]=vertices[(i+1)%vertices.length];
     return (c-a)*(v-b)-(d-b)*(u-a);
    });
    return crosses.every(cross=>cross>=-1e-6)||crosses.every(cross=>cross<=1e-6);
   }))throw Error(id+': Ein Punkt liegt außerhalb der Plattenunterseite.');
   const key=u+'/'+v;
   if(occupied.has(key))throw Error(id+': An dieser Position ist bereits ein Befestigungspunkt eingetragen.');
   occupied.add(key);
   return {id:id+(side?'R':'L'),pair:id,reference,ref:ref.short,inset:A,along:B,type,u,v,
    direction:type==='sliding'?direction:null};
  });
 });
 return {method:input.method,detail,points};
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
 let fixing;
 try{fixing=plateFixing(draft.fixing,plate,board,base);}
 catch(error){return {ok:false,issue:error.message,fixingIssue:true};}
 const dimensions=[round(box.right-box.left),round(box.front-box.rear),round(box.top-box.floor)];
 return {ok:true,parts:[...board,...stand],fixing,legacyFixing:!fixing&&!!draft.fixing?.method&&!!draft.fixing.points?.length,plate,box,dimensions,overhangs:{left,right,front,rear},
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

const tableScales=[1,2,2.5,5,10,12.5,16,20,25,50,100,200,500];

function fixingPages({plate,box,fixing,width,depth},title,project){
 const den=tableScales.find(d=>(box.right-box.left)/d<=150&&(box.front-box.rear)/d<=119);
 if(!den)throw Error('Die Unteransicht des Tischs passt bei den eingegebenen Maßen nicht auf A4.');
 const X=u=>27+(u-box.left)/den,Y=v=>57+(box.front+v)/den;
 const x=X(plate.left),y=Y(-plate.front),right=X(plate.right),rear=Y(-plate.rear);
 const geometry=project('bottom',(u,v)=>[X(u),Y(v)]);
 const pages=[];
 for(const point of fixing.points){
  // Separate points whose symbols and labels would occupy the same space on paper.
  const page=pages.find(group=>group.length<9&&group.every(other=>
   Math.abs(other.u-point.u)/den>=19||Math.abs(other.v-point.v)/den>=10));
  if(page)page.push(point);
  else pages.push([point]);
 }
 const pointMarker=point=>{
  const px=X(point.u),py=Y(-point.v);
  const sliding=point.type==='sliding';
  let symbol='<circle cx="'+n(px)+'" cy="'+n(py)+'" r="1.25" class="dim" style="fill:white"/>';
  if(sliding){
   const dx=point.direction==='x'?3:0,dy=point.direction==='y'?3:0;
   const a=[px-dx,py-dy],b=[px+dx,py+dy];
   symbol+=line(...a,...b)+arrowTip(a,b,1.3,.45)+arrowTip(b,a,1.3,.45);
  }
  return '<g data-table-fixing-point="'+point.id+'">'+symbol+
   line(px-.45,py-.45,px+.45,py+.45)+line(px-.45,py+.45,px+.45,py-.45)+
   '<g data-label-area="13 49 188 184">'+text(px+4.5,py-1.6,point.id,'','start').replace('<text ','<text data-label-placement="part" ')+'</g></g>';
 };
 return pages.map((points,index)=>{
  const pairs=[...new Map(points.map(point=>[point.pair,point])).values()];
  const rows=pairs.map((point,i)=>{
   const row=69+i*6;
   const direction=point.direction==='x'?'parallel':point.direction==='y'?'rechtwinklig':'–';
   return text(183,row,point.pair)+text(195,row,point.ref)+text(232,row,mm(point.inset),'','end')+
    text(247,row,mm(point.along),'','end')+text(254,row,direction);
  }).join('');
  const method=fixing.method==='custom'?[]:[tableFixingMethods[fixing.method]];
  const detail=fixing.detail.match(/.{1,36}(?:\s|$)|.{1,36}/gu)??[];
  const methodLines=[...method,...detail.map(line=>line.trim())];
  const legend=79+(pairs.length-1)*6;
  const body=text(27,39,'Unteransicht · M 1:'+mm(den),'heading')+
   text(x+9,y-4,'Vorderkante der Tischplatte')+geometry+
   dimX(x,right,rear+8,rear,width)+dimY(y,rear,x-10,x,depth)+points.map(pointMarker).join('')+
   text(183,39,'Spiegelbildliche Befestigungspaare (mm)','heading')+
   text(183,47,'L = links · R = rechts · Maße gelten beidseitig.')+
   text(183,61,'Paar','heading')+text(195,61,'Bezug','heading')+
   text(222,61,'Innen','heading')+text(237,61,'Längs','heading')+
   text(254,55,'Gleitrichtung','heading')+text(254,61,'zur Vorderkante')+rows+
   text(183,legend,'Innen ab Innenfläche in das lichte Feld.')+
   text(183,legend+5,'Längs ab vorderem Ende, bei Füßen ab innerer')+
   text(183,legend+10,'Querfläche in Richtung Tischmitte.')+
   text(183,legend+16,'F = Festpunkt · G = Gleitpunkt · Pfeile: Gleitrichtung')+
   text(183,legend+24,'Befestigungsart','heading')+methodLines.map((line,i)=>text(183,legend+30+i*5,line)).join('')+
   text(183,legend+33+methodLines.length*5,'Symbole zeigen die Montageachsen.')+
   text(183,legend+38+methodLines.length*5,'Beschlagumrisse und Bohrmaße separat festlegen.');
  const caption='Tisch · Befestigung der Tischplatte'+(pages.length>1?' · Feld '+(index+1)+'/'+pages.length:'');
  return sheet(title,caption,drawingBlock('table-fixing-'+(index+1),'Unteransicht · Befestigung'+(index?' '+(index+1):''),body));
 });
}

export function tableAssemblyPages(result,title){
 const {box,plate,fixing,legacyFixing,dimensions:[width,depth,height],overhangs:{left,right,front,rear},cuts}=result;
 const den=tableScales.find(d=>(width+depth)/d<=218&&width/d<=157&&(height+depth)/d<=115&&height/d<=103);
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
  text(notesX,plan+20,fixing?'Befestigungspaare siehe Unteransicht.':legacyFixing?'Alte Befestigungspunkte: Gestellbezug noch offen.':'Die Befestigung der Tischplatte am Gestell ist offen.'));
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
 if(fixing)pages.push(...fixingPages(result,title,project));
 return pages;
}
