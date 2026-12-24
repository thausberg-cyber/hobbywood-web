import {zinkenTeilung,oddZinkenCount} from './core/zinken-teilung.mjs?v=ungerade-teilung';
import {mitreJoint} from './core/mitre-joints.mjs';
import {dovetailRoles} from './core/dovetail-roles.mjs';
import {drawingBlock} from './core/drawing-lines.mjs?v=blattanordnung';
import {baseDrawing} from './open-base.mjs?v=wangen-und-fuesse';

const {line,rect,text,dimX,dimY,scale,mm,number}=baseDrawing;
const labels={
 plateThickness:'Plattendicke',fingerWidth:'Nutfräserbreite e',fingerCount:'Anzahl gleich breiter Teilfelder',tailCount:'Anzahl Schwalben',tailSlope:'Flankenneigung 1 : n',
 connectorCount:'Verbinder pro Ecke',connectorWidth:'Verbinder- und Werkzeugbreite',
 dowelDiameter:'Bohrdurchmesser',embed:'Bearbeitungstiefe im Schenkel',web:'Erforderliches Restholz',
 margin:'Randabstand der Bearbeitung',radius:'Radius des Scheibenfräsers'
};
export const cornerOptions={
 none:{label:'Ohne obere Platte',fields:[]},
 dovetail:{label:'Offene Schwalbenschwanzzinken',fields:['plateThickness','tailCount','tailSlope']},
 finger:{label:'Offene Fingerzinken',fields:['plateThickness']},
 dowel:{label:'Gehrung mit Kunststoff-Gehrungsdübeln',mitre:'G-04',fields:['dowelDiameter','embed','web','connectorCount','margin']},
 spline:{label:'Gehrung mit durchlaufender Sperrholzfeder',mitre:'G-03',fields:['connectorWidth','embed','web']},
 stopped:{label:'Gehrung mit abgesetzter Sperrholzfeder',mitre:'G-03',fields:['connectorWidth','embed','web','margin']},
 form:{label:'Gehrung mit eingesetzten Formfedern',mitre:'G-02',fields:['connectorWidth','embed','web','connectorCount','margin','radius']},
 plywoodAngle:{label:'Gehrung mit Sperrholz-Winkelfeder',mitre:'G-05',fields:['connectorWidth','embed','web']},
 plasticAngle:{label:'Gehrung mit Kunststoff-Winkelfeder',mitre:'G-06',fields:['connectorWidth','embed','web']}
};
export const zinkenMethods={hand:'Von Hand',tableSaw:'Tischkreissäge',router:'Oberfräse'};
export function zinkenMethodOptions(corner){
 if(corner!=='finger'&&corner!=='dovetail')return [];
 return Object.entries(zinkenMethods).filter(([method])=>method!=='tableSaw'||corner==='finger');
}
export const wangenDivisionChoices={lower:'Nächstkleinere ungerade Teilzahl',upper:'Nächstgrößere ungerade Teilzahl'};
export function wangenClassicDivision(p,direction=p.zinkenDivision){
 if(!Object.hasOwn(wangenDivisionChoices,direction))return null;
 const depth=number(p.depth),thickness=number(p.wangeThickness);
 if(!(depth>0&&thickness>0))return null;
 const ratio=depth/thickness,count=oddZinkenCount(ratio,direction);
 return {ratio,count,pitch:depth/count,label:wangenDivisionChoices[direction]};
}
export function activeCornerFields(p){
 const keys=Object.hasOwn(cornerOptions,p.corner)?cornerOptions[p.corner].fields:[];
 if(Object.hasOwn(wangenDivisionChoices,p.zinkenDivision))return keys.filter(key=>key!=='tailCount');
 if(p.corner!=='finger')return keys;
 if(p.zinkenMethod==='router')return [...keys,'fingerWidth'];
 if(p.zinkenMethod==='hand'||p.zinkenMethod==='tableSaw')return [...keys,'fingerCount'];
 return keys;
}
const countLimits={tailCount:39,connectorCount:16,fingerCount:79};
export const cornerInputLabels=Object.fromEntries(Object.entries(labels).map(([key,label])=>[
 key,label+(Object.hasOwn(countLimits,key)||key==='tailSlope'?'':' (mm)')
]));
export const cornerDefaults={corner:'none',zinkenMethod:'',zinkenDivision:'manual',plateThickness:'',fingerWidth:'',fingerCount:'',tailCount:3,tailSlope:7,
 connectorCount:3,connectorWidth:'',dowelDiameter:'',embed:'',web:3,margin:20,radius:''};
const n=value=>Number(value.toFixed(5));
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const polygon=(points,cls)=>'<polygon class="'+cls+'" points="'+points.map(pair=>pair.map(n).join(',')).join(' ')+'"/>';
const size=value=>mm(value)+' mm';

export function wangenCorner(p){
 const config=Object.hasOwn(cornerOptions,p.corner)&&cornerOptions[p.corner];
 assert(config,'Unbekannte Eckverbindung.');
 if(p.corner==='none')return null;
 const inputs={};
 const methods=zinkenMethodOptions(p.corner);
 if(methods.length)assert(methods.some(([method])=>method===p.zinkenMethod),'Bitte die Fertigungsart der Zinken wählen.');
 for(const key of activeCornerFields(p)){
  const value=number(p[key]),isCount=Object.hasOwn(countLimits,key);
  const limit=countLimits[key]??10000;
  if(key==='fingerCount')assert(Number.isInteger(value)&&value>=3&&value<=limit&&value%2===1,
   'Eine ungerade Anzahl gleich breiter Teilfelder von 3 bis 79 eingeben.');
  assert(Number.isFinite(value)&&value>=1&&value<=limit&&(isCount?Number.isInteger(value):Math.abs(value*100-Math.round(value*100))<1e-6),
   labels[key]+(isCount?' als ganze Zahl von 1 bis '+limit:' in mm mit höchstens zwei Nachkommastellen')+' eingeben.');
  inputs[key]=value;
 }
 const B=p.wangeThickness,D=p.depth;
 const thickness=config.mitre?B:inputs.plateThickness;
 assert(thickness<p.height,'Die Plattendicke muss kleiner als die Wangenhöhe sein.');
 if(config.mitre){
  const {margin=0,embed,web,radius}=inputs,toolWidth=inputs.dowelDiameter??inputs.connectorWidth;
  assert(!radius||embed<=radius,'Nuttiefe darf den Scheibenfräserradius nicht überschreiten.');
  const chord=radius?2*Math.sqrt(embed*(2*radius-embed)):null;
  const geometry=mitreJoint({type:config.mitre,thickness:B,depth:D,toolWidth,embedA:embed,
   minimumWeb:web,toolLength:chord??toolWidth,count:inputs.connectorCount,margin,cutterRadius:radius??null});
  assert(Math.max(...geometry.crossSections.a.map(([x])=>x))<p.width/2,'Bearbeitungen von beiden Ecken treffen sich in der oberen Platte.');
  assert(Math.max(...geometry.crossSections.b.map(([,z])=>z))<p.height,'Bearbeitung passt nicht in die Wangenhöhe.');
  return {kind:p.corner,label:config.label,thickness,inputs,geometry};
 }
 const skew=p.corner==='dovetail';
 const direction=p.zinkenDivision??'manual';
 assert(direction==='manual'||Object.hasOwn(wangenDivisionChoices,direction),'Bitte die Zinkenteilung wählen.');
 const division=wangenClassicDivision(p,direction);
 const router=p.zinkenMethod==='router';
 const count=division?.count??(skew?2*inputs.tailCount+1:router?Math.round(D/inputs.fingerWidth):inputs.fingerCount);
 if(!division&&!skew&&router)assert(count>=3&&count<=79&&count%2===1&&Math.abs(D-count*inputs.fingerWidth)<1e-6,
  'Die Wangentiefe muss in eine ungerade Anzahl (3 bis 79) von Teilfeldern in Fräserbreite e aufgehen. Fräserbreite oder Wangentiefe anpassen.');
 const pitch=D/count;
 const shift=skew?B/(2*inputs.tailSlope):0;
 assert(pitch>2*shift,'Schwalben oder Zinken werden an der schmalen Flanke zu schmal.');
 const strips=zinkenTeilung(D,count,skew?shift:null);
 const roles=skew?dovetailRoles({kind:'uFrame'}):{tails:'boards',pins:'sides'};
 return {kind:p.corner,label:config.label,thickness,inputs,count,pitch,roles,method:p.zinkenMethod,division,direction,
  pins:strips.filter((_,i)=>i%2===0),tails:strips.filter((_,i)=>i%2===1)};
}

export function cornerSolidParts(p,corner){
 const {width:W,depth:D,height:H,wangeThickness:B}=p,C=corner.thickness;
 const wood=[209,171,122],plate=[223,188,144];
 const solid=(id,axis,uvAxes,layers,previewColor)=>({id,origin:[0,0,0],solid:{axis,uvAxes,layers},previewColor});
 const layer=(low,high,cells)=>({low,high,cells});
 if(corner.geometry){
  const extrusion=(id,cells,color)=>solid(id,'Y',['X','Z'],[layer(0,D,[cells])],color);
  return [
   extrusion('wange-links',[[0,0],[B,0],[B,H-B],[0,H]],wood),
   extrusion('wange-rechts',[[W-B,0],[W,0],[W,H],[W-B,H-B]],wood),
   extrusion('obere-platte',[[0,H],[B,H-B],[W-B,H-B],[W,H]],plate)
  ];
 }
 const r=(x,X)=>[[x,0],[X,0],[X,D],[x,D]];
 const strip=({outer:[a,b],inner:[c,d]})=>[[0,a],[B,c],[B,d],[0,b]];
 const at=(strips,right)=>strips.map(edge=>strip(edge).map(([x,y])=>[right?W-x:x,y]));
 const stile=(right)=>solid(right?'wange-rechts':'wange-links','Z',['X','Y'],[
  layer(0,H-C,[right?r(W-B,W):r(0,B)]),layer(H-C,H,at(corner.pins,right))
 ],wood);
 return [stile(false),stile(true),solid('obere-platte','Z',['X','Y'],[layer(H-C,H,[r(B,W-B),...at(corner.tails,false),...at(corner.tails,true)])],plate)];
}

export function cornerElevations(p,corner,{x,y,sideX,planY,s}){
 const {width:W,depth:D,height:H,wangeThickness:B}=p,C=corner.thickness;
 const w=W*s,d=D*s,h=H*s,b=B*s,c=C*s;
 const frame=polygon([[x,y],[x+w,y],[x+w,y+h],[x+w-b,y+h],[x+w-b,y+c],[x+b,y+c],[x+b,y+h],[x,y+h]],'visible-edge');
 const front=frame+(corner.geometry?line(x,y,x+b,y+c,'visible-edge')+line(x+w,y,x+w-b,y+c,'visible-edge'):
  line(x+b,y,x+b,y+c,'visible-edge')+line(x+w-b,y,x+w-b,y+c,'visible-edge'));
 const side=rect(sideX,y,d,h)+(corner.tails?.map(({outer:[a,z]})=>
  line(sideX+a*s,y,sideX+a*s,y+c,'visible-edge')+line(sideX+z*s,y,sideX+z*s,y+c,'visible-edge')+
  line(sideX+a*s,y+c,sideX+z*s,y+c,'visible-edge')
 ).join('')??'');
 const plan=rect(x,planY,w,d)+(corner.pins?.map(({outer:[a,z],inner:[l,r]})=>
  polygon([[x,planY+a*s],[x+b,planY+l*s],[x+b,planY+r*s],[x,planY+z*s]],'visible-edge')+
  polygon([[x+w,planY+a*s],[x+w-b,planY+l*s],[x+w-b,planY+r*s],[x+w,planY+z*s]],'visible-edge')
 ).join('')??'');
 return {front,side,plan};
}

export function cornerDetail(p,corner){
 return corner.geometry?mitreDetail(p,corner):zinkenDetail(p,corner);
}

function mitreDetail(p,corner){
 const {geometry:g,inputs,kind,label}=corner,{width:W,depth:D,wangeThickness:B}=p;
 const leg=B+Math.min(16,(W-2*B)/3,p.height-B);
 const den=scale(leg/68),s=1/den,ox=32,oy=53;
 const map=points=>points.map(([x,y])=>[ox+x*s,oy+y*s]);
 const wx=ox+B*s,wy=oy+B*s;
 const section=drawingBlock('upper-mitre-section','Schnitt durch die obere Gehrung',text(24,36,'Schnitt durch die obere Gehrung · M 1:'+den,'heading')+
  polygon(map([[0,0],[leg,0],[leg,B],[B,B]]),'cut')+polygon(map([[0,0],[B,B],[B,leg],[0,leg]]),'cut')+
  polygon(map(g.crossSections.a),'connector')+polygon(map(g.crossSections.b),'connector')+
  line(ox,oy,wx,wy,'visible-edge')+dimX(ox,wx,oy-7,oy,B)+dimY(ox-10,oy,wy,ox,B)+
  text(24,132,label,'heading')+text(24,138,'Gehrung 45° · Achse ab Außenspitze auf der Fuge · '+size(g.axisFromOuterTip))+
  text(24,144,(kind==='dowel'?'Bohrung Ø ':'Nutbreite ')+size(g.toolWidth)+' · Bearbeitungstiefe je Schenkel '+size(g.embedA))+
  text(24,150,'Restholz je Schenkel · '+size(Math.min(g.webA,g.webB)))+
  (inputs.radius?text(24,156,'Scheibenfräserradius · '+size(inputs.radius)):'')+
  text(24,166,kind==='dowel'||kind.endsWith('Angle')?'Profil und Bearbeitung nach Hersteller- bzw. Werkstattmaß.':'Maße für Nennpassung und Bearbeitungsraum.'));
 const u=162,v=58,faceDen=scale(Math.max(D/116,B*Math.SQRT2/24)),f=1/faceDen,w=D*f,h=B*Math.SQRT2*f;
 const centre=v+g.axisFromOuterTip*f;
 const spans=g.spans.map(([a,b],i)=>{
  const left=u+a*f,length=(b-a)*f,band=Math.min(h,g.toolWidth*f*(kind==='dowel'?Math.SQRT2:1)),top=centre-band/2;
  const symbol=kind==='dowel'?'<ellipse class="connector" cx="'+n(left+length/2)+'" cy="'+n(centre)+'" rx="'+n(length/2)+'" ry="'+n(band/2)+'"/>':
   '<rect class="connector" x="'+n(left)+'" y="'+n(top)+'" width="'+n(length)+'" height="'+n(band)+'" rx="'+n(['form','stopped'].includes(kind)?Math.min(length/2,band/2):0)+'"/>';
  return symbol+(g.spans.length>1?text(left+length/2,v-2,String(i+1),'measure','middle'):'');
 }).join('');
 const rowsPerColumn=Math.ceil(g.spans.length/2);
 const rows=g.spans.length>1?g.spans.map(([a,b],i)=>text(u+Math.floor(i/rowsPerColumn)*55,111+(i%rowsPerColumn)*5,
  (i+1)+' · '+size((a+b)/2))).join(''):'';
 const [first,last]=g.spans[0];
 const face=drawingBlock('upper-mitre-face','Bearbeitung entlang der Gehrung',text(u,36,'Gehrungsfläche · M 1:'+faceDen,'heading')+
  rect(u,v,w,h)+line(u,centre,u+w,centre,'hidden-edge')+spans+dimX(u,u+w,v+h+9,v+h,D)+text(u,v+h+16,'Vorderkante links')+
  text(u,103,g.spans.length>1?'Verbinderachsen ab Vorderkante':kind==='dowel'||kind==='form'?'Verbinderachse ab Vorderkante · '+size((first+last)/2):
   'Nut ab Vorderkante '+size(first)+' · Länge '+size(last-first),'heading')+
  rows+(g.spans.length>1?text(u,157,'Bearbeitungslänge je Position · '+size(last-first)):'')+
  text(u,176,'Linke und rechte Ecke spiegelbildlich.'));
 return section+face;
}

function zinkenDetailScale(p,corner){
 return scale(Math.max(p.depth/243,p.wangeThickness/20,corner.thickness/20));
}

export function wangenAnriss(p,corner){
 if(!['finger','dovetail'].includes(corner.kind))return {inline:'',sheets:[]};
 const dovetail=corner.kind==='dovetail';
 const fields=[
  ...corner.pins.map(field=>({...field,wange:'Zinken',platte:'Lücke'})),
  ...corner.tails.map(field=>({...field,wange:'Lücke',platte:dovetail?'Schwalbe':'Zinken'}))
 ].sort((a,b)=>a.outer[0]-b.outer[0]);
 const rows=fields.map((field,i)=>({...field,number:i+1}));
 const reference=(x,y)=>
  text(x,y,'Anrissmaße ab Vorderkante','heading')+
  text(x,y+6,'Vorderkante = 0 mm · In den Ansichten links.')+
  text(x,y+12,'Alle Maße einzeln ab dieser Kante antragen (mm).');
 const note=(x,y)=>dovetail?
  text(x,y,'Grund = Wangeninnenseite (Plattenschulter).')+
  text(x,y+5,'Außenkante und Grund markieren die Flanken.'):
  text(x,y,'Dieselben Grenzen gelten für beide Bauteile.');
 const table=(items,x,headingY,index)=>{
  const y=headingY+21,noteY=y+14+(items.length-1)*4.8;
  const at=dovetail?[0,11,30,68,85,110,127]:[0,12,42,82,110];
  const heads=dovetail?['Feld','Wange','Platte','Außen von','bis','Grund von','bis']:['Feld','Wange','Platte','von','bis'];
  const header=heads.map((title,i)=>text(x+at[i],y,title,'heading',i<3?'start':'end')).join('');
  const body=items.map(({number,wange,platte,outer,inner},i)=>{
   const rowY=y+6+i*4.8,values=[number,wange,platte,...outer.map(mm),...(dovetail?inner.map(mm):[])];
   return values.map((value,j)=>text(x+at[j],rowY,String(value),'',j<3?'start':'end')).join('')+
    line(x,rowY+1.6,x+at.at(-1),rowY+1.6);
  }).join('');
  return drawingBlock('upper-zinken-anriss-table-'+index,'Anrissmaße · Felder '+items[0].number+'–'+items.at(-1).number,
   reference(x,headingY)+header+line(x,y+2,x+at.at(-1),y+2)+body+note(x,noteY));
 };
 if(rows.length<=18&&p.depth/zinkenDetailScale(p,corner)<=105){
  return {inline:table(rows,143,37,1),sheets:[]};
 }
 const sheets=[];
 for(let start=0;start<rows.length;start+=52){
  const first=rows.slice(start,start+26),second=rows.slice(start+26,start+52),index=start/26+1;
  sheets.push(table(first,15,35,index)+(second.length?table(second,155,35,index+1):''));
 }
 return {inline:'',sheets};
}

export function zinkenDetail(p,corner){
 const {depth:D,wangeThickness:B}=p,{thickness:C,pitch,count,pins,tails,inputs,kind,method,division}=corner;
 const shown=corner.captions??{
  tails:kind==='dovetail'?'Obere Platte · Schwalben':'Obere Platte · Fingerzinken',
  pins:kind==='dovetail'?'Wange · aufrecht durchlaufende Zinken':'Wange · Gegenform',
  end:'Stirnansicht der Wange',tailNote:'Ansicht auf die Plattenfläche · Eingriff in die Wange über '+size(B),
  pinNote:'Außenansicht · Eingriff in die Platte über '+size(C),extra:'Wange beginnt und endet mit einem Zinken.'
 };
 const den=zinkenDetailScale(p,corner),s=1/den,x=28;
 const renderStrips=(strips,y,projection,flank)=>strips.map(({outer:[a,b],inner:[c,d]})=>
  polygon([[x+a*s,y],[x+b*s,y],[x+(flank?d:b)*s,y+projection],[x+(flank?c:a)*s,y+projection]],'cut')).join('');
 const plateY=47,sideY=94,endY=146,tailDepth=B*s,pinDepth=C*s,w=D*s;
 const plate=drawingBlock('upper-zinken-plate','Obere Platte · Zinkenteilung',
  text(x,36,shown.tails+' · M 1:'+den,'heading')+
  (corner.captions?'':text(x,42,'Vorderkante · Bezug 0'))+
  rect(x,plateY+tailDepth,w,7,'cut')+renderStrips(tails,plateY,tailDepth,true)+dimY(x-8,plateY,plateY+tailDepth,x,B)+
  text(x,plateY+tailDepth+13,shown.tailNote));
 const side=drawingBlock('upper-zinken-side','Wange · Zinkenteilung',
  text(x,84,shown.pins+' · M 1:'+den,'heading')+
  rect(x,sideY+pinDepth,w,7,'cut')+renderStrips(pins,sideY,pinDepth,false)+dimY(x-8,sideY,sideY+pinDepth,x,C)+
  text(x,sideY+pinDepth+13,shown.pinNote));
 const end=drawingBlock('upper-zinken-end','Stirnansicht der Wange',text(x,138,shown.end+' · außen oben · M 1:'+den,'heading')+
  renderStrips(pins,endY,tailDepth,true)+dimX(x,x+w,endY+tailDepth+8,endY+tailDepth,D));
 const info=drawingBlock('upper-zinken-spec','Teilung und Neigung',text(x,182,kind==='dovetail'?
  tails.length+' Schwalben · '+count+' Teilfelder · Teilungsmaß '+size(pitch)+' · Flankenneigung 1:'+mm(inputs.tailSlope):
  count+' Teilfelder · Teilungsmaß e '+size(pitch)+(method==='router'&&!division?' · Nutfräserbreite':'')+' · Wangentiefe '+size(D),'heading')+
  text(x,189,'Fertigungsart · '+(zinkenMethods[method]??'offen')+(division?' · '+division.label:shown.extra?' · '+shown.extra:''))+
  (kind==='dovetail'?text(x,195,'Schwalben an der Außenkante '+size(tails[0].outer[1]-tails[0].outer[0])+
   ' · am Grund '+size(tails[0].inner[1]-tails[0].inner[0])):''));
 return plate+side+end+info;
}
