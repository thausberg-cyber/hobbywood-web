import {breakLine,drawingBlock,drawingTextField,interruptedContour} from './core/drawing-lines.mjs?v=einzelne-textfelder';

const fields={
 dowelDiameter:'Dübeldurchmesser (mm)',postEmbed:'Bohrtiefe am Rundpfosten ab Achsmündung (mm)',
 railEmbed:'Bohrtiefe in die Zarge (mm)',dowelRows:'Anzahl Höhenlagen',topInset:'Erste und letzte Achse ab Zargenkante (mm)',
 apronInset:'Zargenrücksprung außen (mm)',tenonThickness:'Zapfendicke (mm)',nutLength:'Nutzapfenlänge (mm)',
 nutHeight:'Nutzapfenhöhe ab Oberkante (mm)',rebate:'Absetzung ab Außenkante (mm)',
 jointWidth:'Breite des inneren Zapfens (mm)',dowelOffset:'Dübelachse ab Außenkante (mm)'
};
export const postCornerFields=fields;
export const postCornerOptions={
 none:{label:'Eckverbindung offenlassen',fields:[]},
 roundDowels:{label:'Rundpfosten · Runddübel auf Lücke',fields:['dowelDiameter','postEmbed','railEmbed','dowelRows','topInset']},
 grooveTenon:{label:'Nutzapfen mit auf Gehrung abgesetzten Zapfen',fields:['apronInset','tenonThickness','nutLength','nutHeight']},
 threeMitres:{label:'Pfosten und Zargen außen auf Gehrung',fields:['rebate','jointWidth']},
 mitredDowels:{label:'Bündige Zargen · Dübel auf Gehrung abgesetzt',fields:['dowelDiameter','dowelOffset','railEmbed','dowelRows','topInset']}
};
export const postCornerDefaults={corner:'none',dowelDiameter:'',postEmbed:'',railEmbed:'',dowelRows:3,topInset:'',
 apronInset:3,tenonThickness:'',nutLength:'',nutHeight:'',rebate:'',jointWidth:'',dowelOffset:''};
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const n=value=>Number(value.toFixed(5));
function decimal(value){return typeof value==='string'&&value.trim()?Number(value.trim().replace(',','.')):typeof value==='number'?value:NaN;}
const pos=(a,b)=>a>b+1e-8;

export function openBaseCorner(p){
 const def=Object.hasOwn(postCornerOptions,p.corner)&&postCornerOptions[p.corner];
 assert(def,'Unbekannte Eckverbindung.');
 if(p.corner==='none')return null;
 const inputs={};
 for(const key of def.fields){
  const value=decimal(p[key]);
  assert(Number.isFinite(value)&&value>=(key==='apronInset'?0:1)&&value<=10000&&Math.abs(value*100-Math.round(value*100))<1e-6,
   fields[key]+' prüfen.');
  inputs[key]=value;
 }
 const B=p.postWidth,T=p.apronThickness,A=p.apronHeight;
 const base={kind:p.corner,label:def.label,inputs};
 if(p.corner!=='roundDowels')assert(B===p.postDepth,'Diese Eckverbindung benötigt quadratische Pfosten.');
 if(p.corner==='grooveTenon'){
  const {apronInset:I,tenonThickness:J,nutLength:L,nutHeight:K}=inputs;
  const axis=I+T/2,shallow=B-axis-J/2,deep=B-axis+J/2;
  assert(I+T<=B&&J<T,'Zarge oder Zapfen passen nicht in die Pfostenbreite.');
  assert(pos(A,K)&&pos(shallow,L),'Der Nutzapfen muss kürzer als der Gehrungszapfen sein und Platz unter sich lassen.');
  return {...base,axis,shallow,deep,blankExtension:deep};
 }
 if(p.corner==='threeMitres'){
  const {rebate:R,jointWidth:J}=inputs;
  assert(T===B&&A===B,'Für die dreiseitige Gehrung benötigen Pfosten und beide Zargen denselben quadratischen Querschnitt.');
  assert(pos(B,R*2+J),'Für die innere Zapfenzone muss neben den Absetzungen Restholz bleiben.');
  return {...base,blankExtension:B};
 }
 const {dowelDiameter:d,topInset:E,dowelRows:N,railEmbed}=inputs;
 const round=p.corner==='roundDowels';
 assert(T>d,'Der Dübeldurchmesser muss kleiner als die Zargendicke sein.');
 assert(Number.isInteger(N)&&N>=(round?3:2)&&N<=12,'Anzahl der Höhenlagen: '+(round?'3':'2')+' bis 12.');
 assert(E>d/2&&A-2*E>0,'An Ober- und Unterkante muss Restholz neben der Bohrung bleiben.');
 const pitch=(A-2*E)/(N-1);
 const radialStart=Math.max(0,B/2-(inputs.postEmbed??0));
 const crossHeight=2*Math.sqrt(Math.max(0,(d/2)**2-radialStart**2));
 assert(round?pos(2*pitch,d)&&pos(pitch,crossHeight):pos(pitch,d),'Die Bohrungen müssen in der Höhe genügend Abstand haben.');
 const levels=Array.from({length:N},(_,i)=>E+pitch*i);
 assert(pos(Math.min(p.width-2*B,p.depth-2*B),2*railEmbed),'Die Bohrungen von beiden Zargenenden dürfen sich nicht treffen.');
 if(round){
  const r=B/2,relief=r-Math.sqrt(r*r-T*T/4);
  assert(T<B&&inputs.postEmbed<=r+Math.sqrt(r*r-d*d/4),'Zarge oder Pfostenbohrung passt nicht zum Rundpfosten.');
  return {...base,levels,pitch,relief,blankExtension:relief};
 }
 const offset=inputs.dowelOffset;
 assert(offset>d/2&&T-offset>d/2&&B-offset>d/2,'Dübelachse liegt für den Durchmesser zu nah an einer Kante.');
 return {...base,levels,pitch,postEmbed:B-offset,blankExtension:0};
}

export function roundPostsPlan(p,{x,y,s,stroke='visible-edge'}){
 const {width:W,depth:D,postWidth:B,apronThickness:T}=p,r=B/2;
 const corners=[[r,r],[W-r,r],[W-r,D-r],[r,D-r]];
 const point=(u,v)=>[n(x+u*s),n(y+v*s)].join(' ');
 const cyl=corners.map(([u,v])=>'<circle class="'+stroke+'" cx="'+n(x+u*s)+'" cy="'+n(y+v*s)+'" r="'+n(r*s)+'"/>').join('');
 const a=Math.sqrt(r*r-T*T/4),R=n(r*s),arc=' A'+R+' '+R+' 0 0 ';
 const face=(mid,from,to,perpendicular)=>{
  const at=(u,v)=>perpendicular?point(v,u):point(u,v),sweep=perpendicular?1:0;
  return '<path class="'+stroke+'" d="M'+at(from+a,mid-T/2)+' L'+at(to-a,mid-T/2)+arc+sweep+' '+at(to-a,mid+T/2)+
   ' L'+at(from+a,mid+T/2)+arc+sweep+' '+at(from+a,mid-T/2)+' Z"/>';
 };
 return cyl+face(r,r,W-r,false)+face(D-r,r,W-r,false)+face(r,r,D-r,true)+face(W-r,r,D-r,true);
}

export function postCornerDetail(p,c,draw){
 const {line,rect,text,dimX,dimY,scale,mm}=draw;
 const {postWidth:B,apronHeight:H,apronThickness:T}=p;
 const fmt=v=>mm(v)+' mm',heading=c.label,round=c.kind==='roundDowels',dowels=Boolean(c.levels);
 const railReach=Math.max(22,(c.inputs.railEmbed??0)+8);
 const den=scale(Math.max((B+railReach)/100,H/62,B/60)),s=1/den;
 const ox=34,oy=53,side=162,b=B*s,h=H*s,t=T*s,reach=railReach*s;
 const lx=ox+b,leg=lx+reach;
 const poly=(points,cls)=>'<polygon class="'+cls+'" points="'+points.map(pair=>pair.map(n).join(',')).join(' ')+'"/>';
 const bore=(x,y,r)=>'<circle class="hidden-edge" cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'"/>';
 const ref=round?B/2:c.kind==='grooveTenon'?c.axis:c.kind==='mitredDowels'?c.inputs.dowelOffset:c.inputs.rebate+c.inputs.jointWidth/2;
 let front='',plan='',data=[];
 if(dowels){
  const diameter=c.inputs.dowelDiameter*s,rr=diameter/2,entry=side+b,ax=side+ref*s,Y=oy+ref*s;
  const inPost=(round?c.inputs.postEmbed:c.postEmbed)*s,inRail=c.inputs.railEmbed*s;
  front=c.levels.map((z,i)=>{
   const y=oy+z*s,by=round&&i%2===1;
   return (by?bore(ox+b/2,y,rr):rect(lx-inPost,y-rr,inPost+inRail,diameter,'hidden-edge'))+
    (!round?bore(lx-inPost,y,rr):'')+text(ox-6,y+0.9,String(i+1),'measure','end');
  }).join('');
  if(round){
   plan='<circle class="cut" cx="'+n(side+b/2)+'" cy="'+n(oy+b/2)+'" r="'+n(b/2)+'"/>'+
    rect(entry-inPost,Y-rr,inPost+inRail,diameter,'hidden-edge')+
    rect(ax-rr,oy+b-inPost,diameter,inPost+inRail,'hidden-edge');
  }else{
   plan=rect(side,oy,b,b,'cut')+
    poly([[ax-rr,Y-rr],[entry+inRail,Y-rr],[entry+inRail,Y+rr],[ax+rr,Y+rr]],'hidden-edge')+
    poly([[ax-rr,Y-rr],[ax+rr,Y+rr],[ax+rr,oy+b+inRail],[ax-rr,oy+b+inRail]],'hidden-edge');
  }
  plan+=line(entry-inPost-2,Y,entry+inRail+4,Y,'hidden-edge')+line(ax,oy+b-inPost-2,ax,oy+b+inRail+4,'hidden-edge');
  data=[
   'Dübel Ø '+fmt(c.inputs.dowelDiameter)+' · Bohrtiefe Zarge '+fmt(c.inputs.railEmbed),
   round?'Bohrtiefe Pfosten ab Achsmündung · '+fmt(c.inputs.postEmbed):'Achse ab Pfostenaußenkante · '+fmt(ref),
   round?'Zargenanschluss radial, mit gerundetem Stirnende.':'Dübelenden treffen sich auf einer 45°-Gehrung.',
   round?'Gerundete Stirn: Übermaß je Ende · '+fmt(c.relief):'Nennmaß bis Treffpunkt im Pfosten · '+fmt(c.postEmbed)
  ];
 }else if(c.kind==='grooveTenon'){
  const {nutHeight,nutLength,tenonThickness,apronInset}=c.inputs;
  const z=nutHeight*s,m=nutLength*s;
  front=poly([[lx,oy],[lx-m,oy],[lx-m,oy+z],[lx-c.deep*s,oy+z],[lx-c.deep*s,oy+h],[lx,oy+h]],'hidden-edge');
  const a=oy+(ref-tenonThickness/2)*s,e=a+tenonThickness*s;
  plan=rect(side,oy,b,b,'cut')+
   poly([[side+b,a],[side+(ref-tenonThickness/2)*s,a],[side+(ref+tenonThickness/2)*s,e],[side+b,e]],'hidden-edge')+
   poly([[side+(ref-tenonThickness/2)*s,a],[side+(ref+tenonThickness/2)*s,e],[side+(ref+tenonThickness/2)*s,oy+b],[side+(ref-tenonThickness/2)*s,oy+b]],'hidden-edge')+
   dimY(side+b+18,a,e,side+b,tenonThickness)+dimX(side+b-m,side+b,oy-5,oy,nutLength);
  data=['Nutzapfen oben · '+fmt(nutHeight)+' Höhe × '+fmt(nutLength)+' Länge',
   'Zapfendicke · '+fmt(tenonThickness)+' · Zargenrücksprung außen '+fmt(apronInset),
   'Zapfenlängen an kurzer und langer Flanke · '+fmt(c.shallow)+' / '+fmt(c.deep),
   'Unterer Zapfen je Zarge · auf 45° abgesetzt.'];
 }else{
  const {rebate:R,jointWidth:J}=c.inputs;
  const a=R*s,j=J*s;
  front=line(ox,oy,lx,oy+b,'visible-edge')+rect(ox+a,oy+a,j,b-a,'hidden-edge');
  plan=rect(side,oy,b,b,'cut')+line(side,oy,side+b,oy+b,'visible-edge')+
   poly([[side+a,oy+a],[side+a+j,oy+a+j],[side+b,oy+a+j],[side+b,oy+a]],'hidden-edge')+
   poly([[side+a,oy+a],[side+a+j,oy+a+j],[side+a+j,oy+b],[side+a,oy+b]],'hidden-edge')+
   dimX(side,side+a,oy-5,oy,R)+dimX(side+a,side+a+j,oy-11,oy+a,J);
  data=['Dreiseitige Gehrung · 45° · Querschnitt '+fmt(B)+' × '+fmt(B),
   'Absetzung · '+fmt(R)+' · innere Zapfenzone · '+fmt(J),
   'Gestrichelt: Lage der inneren Bearbeitung.',
   'Zapfenprofil und Absetzflächen an einem Musterstück abgleichen.'];
 }
 const offset=c.kind==='grooveTenon'?c.inputs.apronInset:round?(B-T)/2:0;
 const sectionRect=(x,y,w,h,breaks,fillClass='')=>
  interruptedContour([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],breaks,fillClass);
 const a=offset*s,right=side+b+reach,bottom=oy+b+reach;
 const planAprons=round?
  line(side+b-2,oy+a,right,oy+a,'visible-edge')+line(side+b-2,oy+a+t,right,oy+a+t,'visible-edge')+
  breakLine([right,oy+a],[right,oy+a+t])+
  line(side+a,oy+b-2,side+a,bottom,'visible-edge')+line(side+a+t,oy+b-2,side+a+t,bottom,'visible-edge')+
  breakLine([side+a,bottom],[side+a+t,bottom]):
  sectionRect(side+b,oy+a,reach,t,[1])+sectionRect(side+a,oy+b,t,reach,[2]);
 const layerText=dowels?c.levels.map((z,i)=>text(side+Math.floor(i/6)*56,145+(i%6)*5,
  (i+1)+' · '+fmt(z)+(round?(i%2?' · quer':' · längs'):' · beide Zargen'))).join(''):'';
 return drawingBlock('post-connection-front','Frontalschnitt der Pfostenecke',
  text(ox,36,'Frontalschnitt C–C · '+heading,'heading')+text(ox,42,'M 1:'+den,'heading')+
  sectionRect(ox,oy,b,Math.max(h,b)+11,[2],'cut')+sectionRect(lx,oy,leg-lx,h,[1])+front+dimY(leg+8,oy,oy+h,leg,H)+
  drawingTextField('joint-notes','Angaben zum Pfostenanschluss',data.map((content,i)=>text(ox,148+i*6,content)).join('')))+
  drawingBlock('post-connection-plan','Horizontalschnitt der Pfostenecke',
   text(side,36,'Horizontalschnitt A–A · M 1:'+den,'heading')+planAprons+plan+
   (round?text(side,132,'Querbohrung aus der Nachbarebene projiziert.'):'')+
   (dowels?dimX(side,side+b,oy-7,oy,B)+drawingTextField('dowel-heights','Tabelle der Dübelachsen',text(side,139,'Dübelachsen ab Oberkante · mm','heading')+layerText):
    text(side,148,'Pfostenquerschnitt · '+fmt(B)+' × '+fmt(B))+text(side,153,'Längs- und Querzarge greifen in denselben Pfosten.'))+
   drawingTextField('mirrored','Spiegelbildliche Ausführung',text(side,182,'Ausführung an allen vier Pfosten spiegelbildlich.')));
}

export function roundPostSolids(p){
 const {width:W,depth:D,height:H,postWidth:B,apronThickness:T,apronHeight:A}=p,r=B/2,angle=Math.asin(T/B);
 const solid=(id,vertices,low,color)=>({id,origin:[0,0,0],previewColor:color,
  solid:{axis:'Z',uvAxes:['X','Y'],layers:[{low,high:H,cells:[vertices]}]}});
 const posts=[r,W-r].flatMap((x,i)=>[r,D-r].map((y,j)=>solid('round-post-'+i+j,
  Array.from({length:64},(_,k)=>{
   const a=k*Math.PI/32;
   return [x+r*Math.cos(a),y+r*Math.sin(a)];
  }),0,[204,164,111])));
 function apron(id,mid,start,end,swap){
  const point=(u,v)=>swap?[v,u]:[u,v];
  const arc=(from,to,centre,sign)=>Array.from({length:17},(_,i)=>{
   const a=from+(to-from)*i/16;
   return point(centre+sign*r*Math.cos(a),mid+r*Math.sin(a));
  });
  const vertices=[...arc(angle,-angle,start,1),...arc(-angle,angle,end,-1)];
  return solid(id,vertices,H-A,[218,183,135]);
 }
 return [...posts,apron('long-front',r,r,W-r,false),apron('long-back',D-r,r,W-r,false),
  apron('short-left',r,r,D-r,true),apron('short-right',W-r,r,D-r,true)];
}
