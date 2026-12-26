// Orthographic drawings for both open finger and dovetail joints.
// The machining model supplies the complementary outer/inner intervals.
// Face views show one continuous unhatched workpiece, never disconnected
// teeth or a false seam at the root. Hatching is restricted to section A–A.
import {breakLine,drawingBlock,extensionLine,arrowTip,leaderLine} from './drawing-lines.mjs?v=din919-details';
import {baseDrawing} from '../open-base.mjs?v=seitenlayout-1';
const {line,rect,text,mm,scale}=baseDrawing;
const n=v=>Number(v.toFixed(5));
const xy=p=>p.map(n).join(',');
const near=(a,b)=>Math.abs(a-b)<1e-6;
const same=(a,b)=>near(a[0],b[0])&&near(a[1],b[1]);
const path=(points,cls='visible-edge',closed=false)=>'<path class="'+cls+'" d="M '+points.map(xy).join(' L ')+(closed?' Z':'')+'"/>';
const group=(name,body)=>'<g data-zinken-view="'+name+'">'+body+'</g>';
const tick=(x,y)=>line(x-.85,y+.85,x+.85,y-.85);
const xdim=(a,b,y,edge,val)=>{
 const label=mm(val),inside=b-a>=label.length*2.0+2,end=inside?b:b+label.length*2.0+4;
 return extensionLine([a,edge],[a,y])+extensionLine([b,edge],[b,y])+line(a,y,end,y)+tick(a,y)+tick(b,y)
  +text(inside?(a+b)/2:b+2,y-1.6,label,'measure',inside?'middle':'start');
};
const ydim=(x,a,b,edge,val)=>{
 const label=mm(val),inside=b-a>=label.length*2.0+2,start=inside?a:a-label.length*2.0-4;
 return extensionLine([edge,a],[x,a])+extensionLine([edge,b],[x,b])+line(x,start,x,b)+tick(x,a)+tick(x,b)
  +'<g transform="translate('+n(x-1.5)+' '+n(inside?(a+b)/2:a-2)+') rotate(-90)">'+text(0,0,label,'measure',inside?'middle':'start')+'</g>';
};
const mapAt=(x,y,s,rotate=false)=>(u,v)=>rotate?[x+v*s,y+u*s]:[x+u*s,y+v*s];

// For a pin board viewed from its inside, the larger inner intervals
// delimit the silhouette. Narrower, concealed outer flanks are dashed.
// For tails the outline is trapezoidal in the face itself (outer tip,
// inner shoulder). Straight fingers have no redundant hidden lines.
export function toothFacePoints(strips,span,engagement,length,role){
 const ordered=[...strips].sort((a,b)=>a.inner[0]-b.inner[0]);
 const points=[],push=(u,v)=>{const a=[u,v];if(!points.length||!same(a,points.at(-1)))points.push(a);};
 for(const {outer,inner} of ordered){
  const [a,b]=inner,[c,d]=role==='pins'?inner:outer;
  if(!points.length&&!near(a,0))push(0,engagement);
  if(!near(a,0))push(a,engagement);
  push(c,0);push(d,0);
  if(!near(b,span))push(b,engagement);
 }
 if(!points.length||!near(points.at(-1)[0],span))push(span,engagement);
 push(span,length);push(0,length);
 return points;
}
function face(strips,span,engagement,length,role,at,partial,opposite=false){
 const outline=toothFacePoints(strips,span,engagement,length,role);
 const front=outline.slice(0,-2);
 const points=(opposite?[...front,...[...front].reverse().map(([u,v])=>[u,length-v])]:outline).map(p=>at(...p));
 // The last edge of the body is the only interrupted edge. No hatch is
 // included in this orthographic view, and no seam runs under the teeth.
 const endA=points.at(-2),endB=points.at(-1);
 let body=partial?path(points.slice(0,-1))+breakLine(endA,endB)+path([endB,points[0]]):path(points,'visible-edge',true);
 if(role==='pins')for(const {outer,inner} of strips)for(let i=0;i<2;i++){
  if(near(outer[i],inner[i]))continue;
  body+=path([at(outer[i],0),at(outer[i],engagement)],'hidden-edge');
  if(opposite)body+=path([at(outer[i],length),at(outer[i],length-engagement)],'hidden-edge');
 }
 return body;
}
function edge(strips,span,engagement,length,thickness,at,partial,opposite=false){
 const points=[[0,0],[thickness,0],[thickness,length],[0,length]].map(p=>at(...p));
 const owns=near(strips[0].outer[0],0);
 return (partial?path(points.slice(0,-1))+breakLine(points[2],points[3])+path([points[3],points[0]]):path(points,'visible-edge',true))
  +path([at(0,engagement),at(thickness,engagement)],owns?'hidden-edge':'visible-edge')
  +(opposite?path([at(0,length-engagement),at(thickness,length-engagement)],owns?'hidden-edge':'visible-edge'):'');
}
function pinEnd(strips,span,thickness,at){
 let body=path([[0,0],[span,0],[span,thickness],[0,thickness]].map(p=>at(...p)),'visible-edge',true);
 for(const {outer,inner} of strips)for(let i=0;i<2;i++){
  if(near(outer[i],0)&&near(inner[i],0)||near(outer[i],span)&&near(inner[i],span))continue;
  body+=path([at(outer[i],0),at(inner[i],thickness)]);
 }
 return body;
}
function pinSection(strips,thickness,at){
 return strips.map(({outer:[a,b],inner:[c,d]})=>path([[a,0],[b,0],[d,thickness],[c,thickness]].map(p=>at(...p)),'cut',true)).join('');
}
function assembly(spanPin,spanTail,B,C,pins,x,y,s){
 const at=mapAt(x,y,s),h=Math.min(spanPin,C+38/s),w=Math.min(spanTail,B+50/s);
 const outline=[[0,0],[w,0],[w,C],[B,C],[B,h],[0,h]].map(p=>at(...p));
 let body=outline.map((a,i)=>{const b=outline[(i+1)%outline.length];return i===1&&w<spanTail?breakLine(a,b):i===4&&h<spanPin?breakLine(a,b):path([a,b]);}).join('');
 // The actual seam at the reference edge follows its field ownership.
 body+=near(pins[0].outer[0],0)?path([at(B,0),at(B,C)]):path([at(0,C),at(B,C)]);
 return body;
}
function parameters(p,corner){
 const {depth:D,wangeThickness:B}=p,{thickness:C,kind,pins,tails,count}=corner;
 const pinLength=p.pinLength??p.height,tailLength=p.tailLength??p.width;
 if(!(D>0&&B>0&&C>0&&pinLength>=C&&tailLength>=B&&pins.length&&tails.length))throw Error('Zinkenzeichnung: Bauteilmaße fehlen.');
 const names=corner.partNames??{pins:'Wange',tails:'Obere Platte'};
 return {D,B,C,kind,pins,tails,count,pinLength,tailLength,names,pinOpposite:!!p.pinOpposite,tailOpposite:p.tailOpposite!==false};
}

// Full component views arranged as in the carpentry reference: pin board
// standing with its edge/end view, mating board perpendicular, assembled L.
export function zinkenOverview(p,corner){
 const {D,B,C,kind,pins,tails,pinLength,tailLength,names,pinOpposite,tailOpposite}=parameters(p,corner);
 const den=scale(Math.max(D/48,pinLength/76,tailLength/110,B/12,C/7)),s=1/den,caption=' · M 1:'+den;
 const x=27,y=44,w=D*s,h=pinLength*s,e=x+w+20,edgeY=y+h+28;
 const part1=drawingBlock('zinken-overview-pin','Zinkenbrett · Einzelteil',
  text(x,35,'1 · '+names.pins+' · Zinkenbrett'+caption,'heading')
  +group('pin-face-full',face(pins,D,C,pinLength,'pins',mapAt(x,y,s),false,pinOpposite))
  +group('pin-edge-full',edge(pins,D,C,pinLength,B,mapAt(e,y,s),false,pinOpposite))
  +ydim(x-9,y,y+h,x,pinLength)+xdim(x,x+w,y+h+9,y+h,D)
  +xdim(e,e+B*s,y+h+9,y+h,B)
  +text(x,edgeY-6,'Stirnkantenansicht · Außenkante oben')
  +group('pin-end-full',pinEnd(pins,D,B,mapAt(x,edgeY,s)))
  +text(x,edgeY+B*s+8,'Innenfläche in der Brettflächenansicht.')
  +text(x,edgeY+B*s+13,'Weitere Bearbeitungen siehe übrige Werkzeichnung.'))
 const a=165,b=44,tailY=140,tailEnd=tailY+D*s,edgeTailY=tailEnd+6;
 let cornerView=group('assembled-corner',assembly(pinLength,tailLength,B,C,pins,a,b,s));
 // Part labels outside the solid, with surface dots. Keep these out of the
 // projection and leave minor workpieces unnumbered rather than crowding.
 if(pinLength*s>25&&tailLength*s>32&&B*s>=1&&C*s>=1){
  const px=a+B*s/2,py=b+Math.min(pinLength*s-3,24),tx=a+Math.min(tailLength*s-3,36),ty=b+C*s/2;
  cornerView+=leaderLine([[px,py],[a+20,py+5]],'surface')+text(a+22,py+6,'1','measure')
   +leaderLine([[tx,ty],[tx+14,ty+12]],'surface')+text(tx+16,ty+13,'2','measure');
 }
 const assembled=drawingBlock('zinken-overview-assembly','Zusammengefügte Ecke',
  text(a,35,'Zusammengefügte Ecke · Vorderkante'+caption,'heading')+cornerView);
 const tail=drawingBlock('zinken-overview-tail','Gegenstück · Einzelteil',
  text(a,126,'2 · '+names.tails+' · '+(kind==='dovetail'?'Schwalbenbrett':'Fingerzinken')+caption,'heading')
  +group('tail-face-full',face(tails,D,B,tailLength,'tails',mapAt(a,tailY,s,true),false,tailOpposite))
  +ydim(a-9,tailY,tailEnd,a,D)+xdim(a,a+tailLength*s,tailY-7,tailY,tailLength)
  +group('tail-edge-full',edge(tails,D,B,tailLength,C,mapAt(a,edgeTailY,s,true),false,tailOpposite)));
 // Dimensions from the joint to the opposite end are overall component
 // dimensions, not arbitrary detail lengths. Other corners mirror this one.
 return part1+assembled+tail;
}

export function zinkenDetail(p,corner){
 const {D,B,C,kind,pins,tails,count,pinLength,tailLength,names}=parameters(p,corner);
 const {pitch,inputs,method,division}=corner;
 const dovetail=kind==='dovetail',den=scale(Math.max(D/222,B/17,C/17)),s=1/den,w=D*s,x=27;
 const methods={hand:'Von Hand',tableSaw:'Tischkreissäge',router:'Oberfräse'};
 const pinY=44,tailY=94,sectionY=145,e=x+w+12;
 const pinExtent=Math.min(pinLength,C+14/s),tailExtent=Math.min(tailLength,B+14/s);
 const partialPin=pinExtent<pinLength-1e-6,partialTail=tailExtent<tailLength-1e-6;
 const plane=pinY+C*s/2,cutStart=x-3,cutEnd=x+w+3;
 const mark=(v)=>arrowTip([v,plane+2],[v,plane-4])+text(v,plane-5,'A','heading','middle');
 const planeLine='<line data-cut-plane="" class="section-axis" style="stroke:#181818;stroke-width:.25;stroke-dasharray:5 1 1 1" x1="'+n(cutStart)+'" x2="'+n(cutEnd)+'" y1="'+n(plane)+'" y2="'+n(plane)+'"/>';
 const pin=drawingBlock('upper-zinken-pin','Zinkenbrett · Brettflächenansicht',
  text(x,35,'1 · '+names.pins+' · Innenfläche'+ ' · M 1:'+den,'heading')
  +group('pin-face-detail',face(pins,D,C,pinExtent,'pins',mapAt(x,pinY,s),partialPin))
  +group('pin-edge-detail',edge(pins,D,C,pinExtent,B,mapAt(e,pinY,s),partialPin))
  +ydim(x-12,pinY,pinY+C*s,x,C)+planeLine+mark(cutStart)+mark(cutEnd)
  +xdim(e,e+B*s,pinY+pinExtent*s+6,pinY+pinExtent*s,B));
 const tail=drawingBlock('upper-zinken-tail','Gegenstück · Brettflächenansicht',
  text(x,85,'2 · '+names.tails+' · '+(dovetail?'Schwalben':'Fingerzinken')+' · M 1:'+den,'heading')
  +group('tail-face-detail',face(tails,D,B,tailExtent,'tails',mapAt(x,tailY,s),partialTail))
  +group('tail-edge-detail',edge(tails,D,B,tailExtent,C,mapAt(e,tailY,s),partialTail))
  +ydim(x-12,tailY,tailY+B*s,x,B)
  +xdim(e,e+C*s,tailY+tailExtent*s+6,tailY+tailExtent*s,C));
 const sectionEnd=sectionY+B*s,spacing=D/count;
 // Nominal division at the mid-thickness of the inclined flanks. At small
 // scales use a span of several fields, not unreadably small chains.
 const step=Math.min(count,Math.max(1,Math.ceil(14/(spacing*s))));
 const x0=x,x1=x+step*spacing*s;
 const section=drawingBlock('upper-zinken-section','Schnitt A–A · Zinkenteilung',
  text(x,137,'Schnitt A–A · Zinkenbrett · M 1:'+den,'heading')
  +group('pin-section',pinSection(pins,B,mapAt(x,sectionY,s)))
  +line(x-1,sectionY+B*s/2,x+w+1,sectionY+B*s/2,'axis')
  +(step<count?line(x1,sectionY+B*s/2,x1,sectionEnd+7,'dim'):'')
  +text(x+w+5,sectionY-2,'außen')+text(x+w+5,sectionEnd+4,'innen')
  +xdim(x0,x1,sectionEnd+7,sectionEnd,step*spacing)
  +xdim(x,x+w,sectionEnd+16,sectionEnd,D)
  +text(x+Math.max(55,(x1-x)+12),sectionEnd+6,step===1?'Teilungsmaß e':step+' Teilfelder · Teilungsmaß e '+mm(spacing)+' mm'));
 const info=drawingBlock('upper-zinken-spec','Teilung und Neigung',
  text(x,191,(dovetail?tails.length+' Schwalben · ':'')+count+' Teilfelder · e = '+mm(spacing)+' mm'+(dovetail?' · Flankenneigung 1:'+mm(inputs.tailSlope):''),'heading')
  +text(x,198,'Fertigungsart · '+(methods[method]??'offen')+(division?' · '+division.label:'')));
 return pin+tail+section+info;
}
