import {interruptedContour,technicalLineStyles} from './drawing-lines.mjs';

const number = value=>String(value??'').trim()===''?NaN:Number(String(value).replace(',','.'));
const format = value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape = value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const validDimension = (value,min)=>Number.isFinite(value)&&value>=min&&value<=10000;

// All drawing coordinates are in millimetres. Keep short dimensions outside
// their witness lines when there is too little space for the dimension text.
function horizontalMeasure(from,to,label,side='right'){
 const width=label.length*2.15;
 if(to-from>=width+1)return {x:(from+to)/2,anchor:'middle',start:from,end:to};
 if(side==='left'||to+width+3>288)return {x:from-2,anchor:'end',start:from-width-3,end:to};
 return {x:to+2,anchor:'start',start:from,end:to+width+3};
}

export const FRAME_SHELF_FIXING_QUESTIONS={
 fixing:'Wie möchtest du das Ablagebrett befestigen?',
 wallFixing:'Wie möchtest du den Rahmen an der Wand befestigen?'
};
export const FRAME_SHELF_SLIDING_LAP = 'sliding-lap';
export const FRAME_SHELF_LAP_VERSION = 2;
export const FRAME_SHELF_SLIDING_LABEL = 'Halbseitige Einschub-Überplattung';

export function frameShelfModel(raw, frame) {
 if (raw==null) return null;
 const suppliedThickness=String(raw.thickness??'').trim();
 const shelf={
  top:number(raw.top),overhang:number(raw.overhang),depth:number(raw.depth),
  thickness:suppliedThickness?number(suppliedThickness):frame.thickness,
  material:String(raw.material??'').trim()||String(frame.material??'').trim(),
  fixing:String(raw.fixing??'').trim(),wallFixing:String(raw.wallFixing??'').trim()
 };
 const errors=[];
 for (const [key,label,min] of [
  ['top','Oberkante ab Rahmenunterkante',.001],['overhang','Seitlicher Überstand je Seite',0],
  ['depth','Tiefe ab Rahmenvorderfläche',.001],['thickness','Brettdicke',.001]
 ]) {
  if (!validDimension(shelf[key],min))
   errors.push('Ablagebrett · '+label+': Maß in mm '+(min?'größer 0':'ab 0')+' eingeben.');
 }
 const validTop=validDimension(shelf.top,.001),validThickness=validDimension(shelf.thickness,.001);
 if (validTop&&(shelf.top>frame.height||validThickness&&shelf.top<shelf.thickness))
  errors.push('Ablagebrett muss mit seiner gesamten Dicke zwischen Rahmenunterkante und Rahmenoberkante liegen.');
 if (shelf.material.length>300) errors.push('Ablagebrett · Werkstoffbezeichnung zu lang.');
 if(shelf.fixing.length>240||shelf.wallFixing.length>240)errors.push('Ablagebrett · Befestigung mit höchstens 240 Zeichen je Angabe beschreiben.');
 if(raw.connection===FRAME_SHELF_SLIDING_LAP){
  const insertion=frame.thickness/2, bottom=shelf.top-shelf.thickness;
  const lower=frame.bottomClearance+frame.horizontalWidth, upper=frame.height-frame.topRecess-frame.horizontalWidth;
  if([bottom,lower,upper,shelf.top].every(Number.isFinite)&&(bottom<=lower||shelf.top>=upper))
   errors.push('Einschub-Überplattung: Das Ablagebrett muss vollständig zwischen den Querfriesen liegen.');
  shelf.lap={insertion,bottom,slotTop:shelf.top,friesWidth:frame.verticalWidth,frameWidth:frame.width};
  shelf.stockDepth=shelf.depth+frame.thickness;
 }
 return {...shelf,width:frame.width+2*shelf.overhang,errors};
}

export function frameShelfPart(shelf) {
 return {id:'frame-shelf',name:'Ablagebrett',quantity:1,length:shelf.width,width:shelf.stockDepth??shelf.depth,
  thickness:shelf.thickness,material:shelf.material,note:'Überstand je Seite '+format(shelf.overhang)+' mm.'+
   (shelf.lap?' Zwei rückseitige Ausklinkungen, siehe Schnitt E–E.':'')};
}

export function frameShelfSolid(shelf, frameDepth) {
 const rect=(x,z,X,Z)=>[[x,z],[X,z],[X,Z],[x,Z]];
 const lap=shelf.lap;
 const layers=[{low:0,high:shelf.thickness,cells:[rect(0,0,shelf.width,shelf.depth)]}];
 if(lap){
  const left=shelf.overhang, right=left+lap.frameWidth, v=lap.friesWidth, a=lap.insertion;
  const rearSpans=[[0,left],[left+v,right-v],[right,shelf.width]].filter(([x,X])=>X>x);
  layers[0].cells=[rect(0,-a,shelf.width,shelf.depth),...rearSpans.map(([x,X])=>rect(x,-frameDepth,X,-a))];
 }
 return {
  id:'frame-shelf',origin:[-shelf.overhang,shelf.top-shelf.thickness,frameDepth],previewColor:[204,164,110],
  solid:{axis:'Y',uvAxes:['X','Z'],layers}
 };
}

// Clip the front layers at the shoulders, leaving the corner joints intact.
export function frameShelfCutFries(parts, lap, frameDepth) {
 const clip=(poly,y,keepBelow)=>poly.flatMap((a,k)=>{
  const b=poly[(k+1)%poly.length];
  const inside=p=>keepBelow?p[1]<=y:p[1]>=y;
  if(inside(a)===inside(b))return inside(a)?[a]:[];
  const cross=[a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]),y];
  return inside(a)?[a,cross]:[cross];
 });
 const hasArea=poly=>poly.length>=3&&Math.abs(poly.reduce((sum,[x,y],i)=>{
  const [X,Y]=poly[(i+1)%poly.length];return sum+x*Y-X*y;
 },0))>1e-8;
 const shoulder=frameDepth-lap.insertion;
 for(const part of parts.slice(0,2)){
  part.solid.layers=part.solid.layers.flatMap(layer=>{
   if(layer.high<=shoulder)return [layer];
   const cells=layer.cells.flatMap(poly=>[clip(poly,lap.bottom,true),clip(poly,lap.slotTop,false)]).filter(hasArea);
   return [
    ...(layer.low<shoulder?[{...layer,high:shoulder}]:[]),
    ...(cells.length?[{low:Math.max(layer.low,shoulder),high:layer.high,cells}]:[])
   ];
  });
 }
}

export function frameShelfSheet(frame,shelf,{title,status,page,total,filled=false}) {
 const wrap=value=>{
  const rows=[];
  let line='';
  for(const word of value.split(/\s+/).flatMap(word=>word.match(/.{1,96}/gu)||[])){
   if(line&&line.length+word.length+1>96){rows.push(line);line='';}
   line+=(line?' ':'')+word;
  }
  if(line)rows.push(line);
  return rows;
 };
 const material=shelf.material.length>72?shelf.material.slice(0,69)+'…':shelf.material;
 const specs=[
  ['Ablagebrett · '+format(shelf.width)+' × '+format(shelf.stockDepth??shelf.depth)+' × '+format(shelf.thickness)+' mm · '+material,''],
  ['Oberkante ab Rahmenunterkante '+format(shelf.top)+' mm · Überstand links und rechts je '+format(shelf.overhang)+' mm.',''],
  ...(shelf.lap?[['Anschluss Ablagebrett: '+FRAME_SHELF_SLIDING_LABEL+' · Schnitt E–E','small']]:[]),
  ...(!shelf.lap||shelf.fixing?[['Befestigung Ablagebrett: '+(shelf.fixing||'offen'),'small']]:[]),
  ['Wandbefestigung Rahmen: '+(shelf.wallFixing||'offen'),'small']
 ];
 const rows=specs.flatMap(([value,style])=>wrap(value).map(text=>({text,style})));
 const notesTop=188-(rows.length-1)*5.5;
 const scale=[1,2,2.5,5,10,15,20,25,30,40,50,100,200,500].find(
  denominator=>shelf.width/denominator<=104&&frame.height/denominator<=Math.min(94,notesTop-69)&&
   (frame.thickness+shelf.depth)/denominator<=86
 );
 const s=1/scale;
 const x=38,y=50,bottom=y+frame.height*s,top=bottom-shelf.top*s;
 const frameLeft=x+shelf.overhang*s,frameWidth=frame.width*s;
 const v=frame.verticalWidth*s,b=frame.horizontalWidth*s;
 const upper=y+(frame.topRecess||0)*s,lower=bottom-(frame.bottomClearance||0)*s;
 const side=183,front=side+frame.thickness*s,thickness=shelf.thickness*s;
 const rear=shelf.lap?side:front;
 const seam=side+(frame.thickness-(shelf.lap?.insertion??0))*s;
 const n=v=>Number(v.toFixed(5));
 const rect=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
 const line=(x,y,X,Y,cls='')=>`<path d="M${n(x)} ${n(y)}L${n(X)} ${n(Y)}" class="${cls}"/>`;
 const text=(x,y,value,cls='',anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${escape(value)}</text>`;
 const dh=(from,to,measureY,referenceY,label)=>{
  const placement=horizontalMeasure(from,to,label);
  return line(from,referenceY,from,measureY+1,'dim')+line(to,referenceY,to,measureY+1,'dim')+
   line(placement.start,measureY,placement.end,measureY,'dim')+line(from-1,measureY-1,from+1,measureY+1,'dim')+
   line(to-1,measureY-1,to+1,measureY+1,'dim')+text(placement.x,measureY-1.6,label,'measure',placement.anchor);
 };
 const dv=(from,to,measureX,referenceX,label)=>
  line(referenceX,from,measureX-1,from,'dim')+line(referenceX,to,measureX-1,to,'dim')+
  line(measureX,from,measureX,to,'dim')+line(measureX-1,from-1,measureX+1,from+1,'dim')+
  line(measureX-1,to-1,measureX+1,to+1,'dim')+
  `<text class="measure" text-anchor="middle" transform="translate(${n(measureX-1.5)} ${n((from+to)/2)}) rotate(-90)">${escape(label)}</text>`;
 const insideLeft=frameLeft+v,insideRight=frameLeft+frameWidth-v;
 const insideTop=upper+b,insideBottom=lower-b;
 const opening=`M${n(insideLeft)} ${n(insideTop)}H${n(insideRight)}V${n(insideBottom)}H${n(insideLeft)}Z`;
 const frameOutline=`<path class="wood" fill-rule="evenodd" d="M${n(frameLeft)} ${n(y)}H${n(frameLeft+v)}V${n(upper)}
  H${n(frameLeft+frameWidth-v)}V${n(y)}H${n(frameLeft+frameWidth)}V${n(bottom)}H${n(frameLeft+frameWidth-v)}
  V${n(lower)}H${n(frameLeft+v)}V${n(bottom)}H${n(frameLeft)}Z ${filled?'':opening}"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Rahmen mit Ablagebrett" data-frame-shelf="true" data-arrange-area="8 27 289 191">
 <style>text{font-family:Arial,sans-serif;font-size:3px;fill:#25372e}.title{font-size:4px;font-weight:bold}.small{font-size:2.6px}
 rect,path{fill:none;stroke:#25372e;stroke-width:.22}.wood{fill:#f4efe4}.shelf{fill:#eadcc0}
 .dim{stroke:#5e6b63;stroke-width:.13}.measure{font-size:2.65px;paint-order:stroke;stroke:white;stroke-width:.5px}
 .cut{stroke-width:.35;stroke-dasharray:3 1 .5 1}.hidden{stroke-width:.14;stroke-dasharray:1.6 1}</style>
 <rect width="297" height="210" style="fill:white;stroke:none"/>${rect(7,6,283,198)}
 ${text(12,14,'look, talk ’n build · '+title,'title')}${text(12,21,'Anbauteil · Ablagebrett')}${line(7,26,290,26)}
 <g data-arrange-id="shelf-front" data-arrange-label="Vorderansicht">
 ${text(x,36,'Vorderansicht · M 1:'+format(scale))}
 ${frameOutline}${filled?rect(insideLeft,insideTop,insideRight-insideLeft,insideBottom-insideTop):''}
 ${rect(x,top,shelf.width*s,thickness,'shelf')}
 ${shelf.lap?line(frameLeft+v/2,top-5,frameLeft+v/2,top+thickness+6,'cut')+
  text(frameLeft+v/2,top-7,'E','measure','middle')+text(frameLeft+v/2,top+thickness+10,'E','measure','middle'):''}
 ${dv(top,bottom,26,x,format(shelf.top))}
 ${dh(x,x+shelf.width*s,bottom+12,bottom,format(shelf.width))}
 </g><g data-arrange-id="shelf-side" data-arrange-label="Ansicht von rechts">
 ${text(side,36,'Ansicht von rechts · M 1:'+format(scale))+text(side,42,'Vorderseite rechts','small')}
 ${rect(side,y,frame.thickness*s,frame.height*s,'wood')}${rect(rear,top,(shelf.stockDepth??shelf.depth)*s,thickness,'shelf')}
 ${shelf.lap?line(seam,top,seam,top+thickness,'hidden')+line(front,top,front,top+thickness,'hidden'):''}
 ${dh(front,front+shelf.depth*s,bottom+12,bottom,format(shelf.depth))}
 </g>
 <g data-arrange-id="shelf-notes" data-arrange-label="Hinweise zum Ablagebrett">
 ${rows.map((row,index)=>text(12,notesTop+index*5.5,row.text,row.style)).join('')}
 </g>
 ${line(7,192,290,192)}${text(12,198,'Maße in mm · Druck 100 %','small')}
 ${text(284,198,status+' · '+page+'/'+total,'small','end')}</svg>`;
}

function shelfLapProfiles(depth,thickness,insertion,length,margin){
 const shoulder=depth-insertion,top=thickness+margin,bottom=-margin;
 return {
  stile:[[0,bottom],[depth,bottom],[depth,0],[shoulder,0],[shoulder,thickness],[depth,thickness],[depth,top],[0,top]],
  board:[[shoulder,0],[depth+length,0],[depth+length,thickness],[shoulder,thickness]]
 };
}

export function frameShelfLapPreview(depth,thickness){
 const insertion=depth/2,margin=Math.max(depth,thickness)*.45,length=Math.max(depth,thickness)*.8;
 const {stile,board}=shelfLapProfiles(depth,thickness,insertion,length,margin);
 const scale=Math.min(108/(depth+length),52/(thickness+2*margin));
 const points=profile=>profile.map(([z,y])=>[27+z*scale,15+(thickness+margin-y)*scale].join(',')).join(' ');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160" viewBox="0 0 165 88" role="img" aria-label="Schnittvorschau der Einschub-Überplattung">'+
  '<rect width="165" height="88" fill="#faf8f3"/><g stroke="#25372e" stroke-width=".55">'+
  '<polygon fill="#ead9b9" points="'+points(stile)+'"/><polygon fill="#d1a96b" points="'+points(board)+'"/></g>'+
  '<g font-family="sans-serif" font-size="5" fill="#25372e"><text x="10" y="9">Rahmenfries · '+format(depth)+' mm</text>'+
  '<text x="105" y="9">Ablage · '+format(thickness)+' mm</text>'+
  '<text x="10" y="80">Einschubtiefe '+format(insertion)+' mm · Ausnehmung '+format(thickness)+' mm hoch</text></g></svg>';
}

export function frameShelfLapDetail(params,{title}) {
 const D=number(params.thickness),T=number(params.shelf?.thickness);
 if(params.shelf?.connection!==FRAME_SHELF_SLIDING_LAP||!validDimension(D,.001)||!validDimension(T,.001))return '';
 const a=D/2,margin=Math.max(D,T)*.65,length=Math.max(D,T);
 const scale=[2,1,.5,.4,.2,.1,.05,.025,.01,.005,.002,.001].find(k=>(D+length)*k<=145&&(T+2*margin)*k<=98);
 const x=z=>65+z*scale,y=h=>47+(T+margin-h)*scale;
 const {stile,board}=shelfLapProfiles(D,T,a,length,margin);
 const outline=(points,waves,fill)=>interruptedContour(points.map(([z,h])=>[x(z),y(h)]),waves,fill);
 const line=(x,y,X,Y)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`;
 const text=(x,y,value,cls='')=>`<text x="${x}" y="${y}" class="${cls}">${escape(value)}</text>`;
 const dim=(start,end,level,originA,originB,label,side)=>{
  const placement=horizontalMeasure(start,end,label,side);
  return line(start,originA,start,level+2)+line(end,originB,end,level+2)+line(placement.start,level,placement.end,level)+
   line(start-1,level+1,start+1,level-1)+line(end-1,level+1,end+1,level-1)+
   `<text x="${placement.x}" y="${level-2}" class="measure" text-anchor="${placement.anchor}">${escape(label)}</text>`;
 };
 const bottom=y(-margin),upper=y(T),lower=y(0),shoulder=x(a),front=x(D),measureX=46;
 const scaleText=scale>1?format(scale)+':1':'1:'+format(1/scale);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Anschlussdetail · Schnitt E–E">'+
  '<defs><pattern id="fries" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 3L3 0M2 4L4 2" stroke="#181818" stroke-width=".15"/></pattern>'+
  '<pattern id="ablage" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M-1 3L3 -1M0 4L4 0M3 5L5 3" stroke="#181818" stroke-width=".15"/></pattern>'+
  '<marker id="richtung" markerWidth="5" markerHeight="5" refX="5" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#225f7a"/></marker></defs>'+
  '<style>'+technicalLineStyles+'text{font:3.2px Arial,sans-serif;fill:#181818}.title{font:bold 4.3px Arial,sans-serif}.measure{paint-order:stroke;stroke:white;stroke-width:.7}.fries{fill:url(#fries)}.ablage{fill:url(#ablage)}line{fill:none;stroke:#181818;stroke-width:.2}.arrow{stroke:#225f7a;stroke-width:.6;marker-end:url(#richtung)}</style>'+
  '<rect width="297" height="210" fill="white"/><rect x="7" y="6" width="283" height="198" fill="none" stroke="#181818" stroke-width=".25"/>'+
  text(12,15,'look, talk ’n build · '+title,'title')+text(12,23,FRAME_SHELF_SLIDING_LABEL)+line(7,28,290,28)+
  text(12,38,'Schnitt E–E · mittig durch den Rahmenfries','title')+
  outline(stile,[0,6],'fries')+outline(board,[1],'ablage')+
  dim(x(0),shoulder,bottom+8,bottom,lower,format(D-a))+
  dim(shoulder,front,bottom+18,lower,bottom,format(a))+
  dim(x(0),front,bottom+30,bottom,bottom,format(D))+
  line(measureX,upper,x(0),upper)+line(measureX,lower,x(0),lower)+line(measureX,upper,measureX,lower)+
  line(measureX-1,upper+1,measureX+1,upper-1)+line(measureX-1,lower+1,measureX+1,lower-1)+
  text(measureX-10,(upper+lower)/2+1,format(T))+
  text(front+7,upper-17,'Einschub von vorne zur Wand')+
  `<line class="arrow" x1="${front+26}" y1="${upper-10}" x2="${front+5}" y2="${upper-10}"/>`+
  line(7,186,290,186)+text(12,193,'Anschlussdetail · Gesamtmaße des Rahmens und der Ablage offen')+
  text(12,199,'Maße in mm · Schnitt '+scaleText+' · Druck 100 %')+'</svg>';
}

export function frameShelfLapSheet(frame,shelf,{title,status,page,total}) {
 const {insertion:a,friesWidth:v}=shelf.lap;
 const D=frame.thickness, T=shelf.thickness, shoulder=D-a;
 const length=Math.min(shelf.depth,Math.max(D,T)*1.25);
 const stump=Math.max(T*.8,D*.7), top=T+stump, bottom=-stump;
 const scale=[2,1,.5,.4,.2,.1,.05,.025,.01,.005,.002,.001].find(
  k=>(D+length)*k<=105&&(top-bottom)*k<=93);
 const n=value=>Number(value.toFixed(5));
 const pts=points=>points.map(point=>point.map(n).join(',')).join(' ');
 const poly=(points,cls)=>'<polygon points="'+pts(points)+'" class="'+cls+'"/>';
 const line=(x,y,X,Y,cls='')=>'<line x1="'+n(x)+'" y1="'+n(y)+'" x2="'+n(X)+'" y2="'+n(Y)+'" class="'+cls+'"/>';
 const text=(x,y,value,cls='',anchor='start')=>'<text x="'+n(x)+'" y="'+n(y)+'" class="'+cls+'" text-anchor="'+anchor+'">'+escape(value)+'</text>';
 // Profile coordinates [depth from the wall side, height from the shelf underside].
 const {stile,board}=shelfLapProfiles(D,T,a,length,stump);
 const sx=z=>171+z*scale, sy=y=>48+(top-y)*scale;
 const sectionPoint=([z,y])=>[sx(z),sy(y)];
 const dimX=(a,b,y,oa,ob,label,side)=>{
  const placement=horizontalMeasure(a,b,label,side);
  return line(a,oa,a,y+1,'dim')+line(b,ob,b,y+1,'dim')+line(placement.start,y,placement.end,y,'dim')+
   line(a-1,y+1,a+1,y-1,'dim')+line(b-1,y+1,b+1,y-1,'dim')+text(placement.x,y-2,label,'measure',placement.anchor);
 };
 const dimY=(a,b,x,o,label,right=false)=>
  line(o,a,x+(right?1:-1),a,'dim')+line(o,b,x+(right?1:-1),b,'dim')+line(x,a,x,b,'dim')+
  line(x-1,a+1,x+1,a-1,'dim')+line(x-1,b+1,x+1,b-1,'dim')+
  text(x+(right?2:-2),(a+b)/2+1,label,'measure',right?'start':'end');
 const separator=sy(bottom)+8;
 const endX=sx(D+length);
 const brokenBoard=length<shelf.depth
  ?poly([[endX-.9,sy(0)+1],[endX+.6,sy(0)+1],[endX+1.6,sy(T)-1],[endX+.1,sy(T)-1]],'break-mask')+
   line(endX-.9,sy(0)+1,endX+.1,sy(T)-1,'dim')
  :'';
 const overhang=Math.min(shelf.overhang,Math.max(D,v));
 // Keep the two outlines visually separated along the actual insertion axis.
 const gap=D+(v+overhang)/.6+Math.max(D,T)*.45;
 const inward=Math.min((frame.width-2*v)/2,Math.max(D,v)*1.15);
 const outline=[
  ...(overhang>0?[[-overhang,0],[0,0]]:[]),
  [0,shoulder],[v,shoulder],[v,0],[v+inward,0],[v+inward,D+length],[-overhang,D+length]
 ];
 const project=(x,z,y)=>[x+.6*z,-y-.4*x+.39*z];
 const projected=[...stile.flatMap(([z,y])=>[project(0,z,y),project(v,z,y)]),
  ...outline.flatMap(([x,z])=>[project(x,z+gap,0),project(x,z+gap,T)])];
 const bounds=[0,1].map(axis=>[Math.min(...projected.map(v=>v[axis])),Math.max(...projected.map(v=>v[axis]))]);
 const isoScale=Math.min(122/(bounds[0][1]-bounds[0][0]),98/(bounds[1][1]-bounds[1][0]));
 const iso=(x,z,y)=>project(x,z,y).map((value,axis)=>[14,44][axis]+(value-bounds[axis][0])*isoScale);
 const stileFace=stile.flatMap((p,i)=>{
  const q=stile[(i+1)%stile.length];
  if(q[1]<=p[1]&&q[0]>=p[0])return [];
  const at=(x,[z,y])=>iso(x,z,y);
  return poly([at(0,p),at(0,q),at(v,q),at(v,p)],'stile '+(q[1]>p[1]?'front':'top'));
 }).join('')+poly(stile.map(([z,y])=>iso(0,z,y)),'stile');
 const boardAt=([x,z],y)=>iso(x,z+gap,y);
 const boardFaces=outline.flatMap((p,i)=>{
  const q=outline[(i+1)%outline.length];
  if(q[0]>=p[0]&&q[1]>=p[1])return [];
  return poly([boardAt(p,0),boardAt(q,0),boardAt(q,T),boardAt(p,T)],'board '+(q[0]<p[0]?'front':''));
 }).join('')+poly(outline.map(p=>boardAt(p,T)),'board top');
 const from=iso(0,shoulder+gap,T/2),to=iso(0,D,T/2);
 const arrow='<line x1="'+n(from[0])+'" y1="'+n(from[1])+'" x2="'+n(to[0])+'" y2="'+n(to[1])+'" class="arrow" marker-end="url(#insertion-arrow)"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Einschub-Überplattung mit Explosionsansicht und Schnitt E–E" data-frame-shelf-lap="true" data-arrange-area="8 27 289 171">'+
 '<defs><marker id="insertion-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#225f7a"/></marker>'+
 '<pattern id="stile-hatch" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#f3ead6"/><path d="M-1 1L1 -1M0 3L3 0M2 4L4 2" stroke="#725632" stroke-width=".15"/></pattern>'+
 '<pattern id="board-hatch" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#f0dcc1"/><path d="M-1 3L1 5M0 0L4 4M3 -1L5 1" stroke="#725632" stroke-width=".15"/></pattern></defs>'+
 '<style>text{font:3px Arial,sans-serif;fill:#25372e}.title{font:bold 4px Arial,sans-serif}.small,.measure{font-size:2.6px}.measure{paint-order:stroke;stroke:white;stroke-width:.7}.frame,polygon,line{stroke:#25372e;stroke-width:.23}.dim{stroke-width:.15}.arrow{stroke:#225f7a;stroke-width:.68}.stile{fill:#e2c99e}.board{fill:#efdabc}.stile.front{fill:#cdb07f}.board.front{fill:#d7b584}.stile.top{fill:#efdfbf}.board.top{fill:#f4e3c8}.cut-stile{fill:url(#stile-hatch)}.cut-board{fill:url(#board-hatch)}.break-mask{fill:white;stroke:none}</style>'+
 '<rect width="297" height="210" fill="white"/><rect x="7" y="6" width="283" height="198" class="frame" fill="none"/>'+
 text(12,14,'look, talk ’n build · '+title,'title')+text(12,21,FRAME_SHELF_SLIDING_LABEL)+line(7,26,290,26)+
 '<g data-view="exploded" data-arrange-id="shelf-exploded" data-arrange-label="Explosionsansicht">'+
 text(13,36,'Explosionsansicht · Anschluss eines Rahmenfrieses','title')+stileFace+boardFaces+arrow+
 text(14,150,'Rahmenfries zur Wand')+text(82,150,'Ablage · Vorderseite')+
 text(14,158,'Einschub von vorne zur Wand hin.','small')+'</g>'+
 '<g data-view="section" data-arrange-id="shelf-section" data-arrange-label="Schnitt E–E">'+
 text(156,36,'Schnitt E–E · mittig durch den Rahmenfries','title')+
 text(156,42,'M '+(scale>1?format(scale)+':1':'1:'+format(1/scale)),'small')+poly(stile.map(sectionPoint),'cut-stile')+poly(board.map(sectionPoint),'cut-board')+brokenBoard+
 dimX(sx(0),sx(D),separator+12,sy(bottom),sy(bottom),format(D))+
 dimX(sx(0),sx(shoulder),separator,sy(bottom),sy(0),format(D-a),'left')+
 dimX(sx(shoulder),sx(D),separator,sy(0),sy(0),format(a))+
 dimY(sy(T),sy(0),sx(0)-7,sx(0),format(T))+
 dimY(sy(T),sy(0),endX+5,endX,format(T),true)+'</g>'+
 text(14,175,'Fries links und rechts: Ausnehmung von vorne bis zur halben Rahmendicke, über die volle Brettdicke.')+
 text(14,182,'Ablage: zwei durchgehende Ausklinkungen an der Hinterkante, je '+format(v)+' mm breit und '+format(a)+' mm tief; Beginn je '+format(shelf.overhang)+' mm von außen.')+
 text(14,188,'Ablagenhinterkante außerhalb der Ausklinkungen bündig mit der Rahmenrückseite. Maße in mm.')+
 line(7,192,290,192)+text(12,198,'Maße in mm · Druck 100 %','small')+
 text(284,198,status+' · '+page+'/'+total,'small','end')+'</svg>';
}
