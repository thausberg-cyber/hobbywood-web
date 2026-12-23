import {technicalLineStyles} from './drawing-lines.mjs';

export const handleTypes=Object.freeze({knob:'Knopfgriff',pull:'Bügelgriff'});
const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function handleSettings(handles,key,front=null){
 const isDoor=key==='door',configured=handles?.[key],legacy=configured===true;
 const base={type:legacy?'pull':'',edge:isDoor?'auto':'left',fromEdge:isDoor?35:null,fromTop:null,
  orientation:isDoor?'vertical':'horizontal',spacing:legacy?handles.spacing??128:128,diameter:legacy?handles.diameter??5:5};
 if(legacy&&isDoor){
  base.fromEdge=handles.doorEdge??35;
  if(front&&Number.isFinite(handles.doorHeight))base.fromTop=front.outer[3]-front.outer[2]-handles.doorHeight;
 }
 const settings=configured&&typeof configured==='object'?{...base,...configured}:base;
 // Older inputs reference the midpoint. Keep the existing bores when changing their datum.
 if(settings.type==='pull'&&settings.reference!=='first'){
  const field=settings.orientation==='vertical'?'fromTop':'fromEdge';
  if(Number.isFinite(settings[field]))settings[field]-=settings.spacing/2;
 }
 const leaf=isDoor&&front?.number?handles?.doorLeaves?.[front.number]:null;
 return {...settings,...leaf,reference:'first'};
}

function gripPrism(id,axis,center,start,end,radius){
 const indices={X:[0,1,2],Y:[1,0,2],Z:[2,0,1]};
 const [a,u,v]=indices[axis],axes=['X','Y','Z'];
 const origin=center.slice(),max=center.slice();
 origin[a]=start;origin[u]-=radius;origin[v]-=radius;
 max[a]=end;max[u]+=radius;max[v]+=radius;
 const circle=Array.from({length:20},(_,i)=>{
  const t=2*Math.PI*i/20;return [radius*(1+Math.cos(t)),radius*(1+Math.sin(t))];
 });
 return {id,name:'Griff',origin,max,size:max.map((x,i)=>x-origin[i]),previewColor:[76,80,83],
  solid:{axis,uvAxes:[axes[u],axes[v]],layers:[{low:0,high:end-start,cells:[circle]}]}};
}

function gripParts(key,front,holes,vertical){
 const y=front.yFront,id='handle-'+key;
 const posts=holes.map(([x,z],i)=>gripPrism(id+'-post-'+i,'Y',[x,y,z],y,y+23,4.5));
 const [x,z]=holes[0];
 if(holes.length===1)return [...posts,gripPrism(id+'-knob','Y',[x,y,z],y+12,y+25,14)];
 const parallel=vertical?'Z':'X',coordinate=vertical?1:0;
 const ends=holes.map(point=>point[coordinate]).sort((a,b)=>a-b);
 return [...posts,gripPrism(id+'-bar',parallel,[x,y+22,z],ends[0]-5,ends[1]+5,5)];
}

export function cabinetHandles(input,door,drawer){
 const doors=Array.isArray(door)?door:door?[door]:[];
 const targets=[...doors.map(leaf=>['door',leaf,leaf.number?'Drehtür '+leaf.number:'Drehtür']),['drawer',drawer,'Frontdoppel']];
 const handles=[];
 for(const [key,front,name] of targets){
  const settings=handleSettings(input.handles,key,front);
  if(!front||!settings.type)continue;
  const {type,diameter,edge,fromEdge,fromTop}=settings;
  const vertical=settings.orientation==='vertical',spacing=type==='pull'?settings.spacing:0;
  if(!Object.hasOwn(handleTypes,type)||!['auto','left','right'].includes(edge)||
    !Number.isFinite(diameter)||diameter<=0||type==='pull'&&(!Number.isFinite(spacing)||spacing<=diameter))
   throw Error('Griffart und Bohrmaße für „'+name+'“ prüfen.');
  const fromRight=edge==='right'||edge==='auto'&&front.settings.hingeSide==='left';
  const [left,right,bottom,top]=front.outer;
  const edgeDistance=fromEdge??(right-left-(vertical?0:spacing))/2;
  const span=vertical?spacing:0,available=top-bottom-span;
  const lowerGrip=key==='door'&&(input.cabinetKind==='hanging'||doors.length>1&&front.number===doors.length);
  const inset=available>=70?35:available/2;
  const automaticTop=key==='door'?(lowerGrip?available-inset:inset):available/2;
  const topDistance=fromTop??automaticTop;
  const x=fromRight?right-edgeDistance:left+edgeDistance,z=top-topDistance;
  const holes=[[x,z]];
  if(type==='pull')holes.push(vertical?[x,z-spacing]:[x+(fromRight?-spacing:spacing),z]);
  const safe=front.settings.layout==='rabbet'?front.inner:front.outer;
  const radius=diameter/2;
  if(holes.some(([x,z])=>!Number.isFinite(x)||!Number.isFinite(z)||
    x-radius<=safe[0]||x+radius>=safe[1]||z-radius<=safe[2]||z+radius>=safe[3]))
   throw Error('Die Griffbohrungen passen bei „'+name+'“ nicht auf die durchgehend dicke Frontfläche.');
  handles.push({key,name,type,label:handleTypes[type],diameter,spacing,holes,vertical,fromRight,front,
   parts:gripParts(front.number?key+'-'+front.number:key,front,holes,vertical)});
 }
 return handles;
}

export function handleDrills(handles){
 return handles.flatMap(h=>h.holes.map(([x,z])=>({
  start:[x,h.front.yFront,z],axis:1,direction:-1,diameter:h.diameter,
  depth:h.key==='door'?h.front.thickness:h.front.frontCut.dimensions[2]
 })));
}

const sheetSizes=[[297,210],[210,297]];
const templateMargin=10;

function templateWindow(points,width,height){
 const limit=[width,height];
 const first=[0,1].map(i=>Math.min(...points.map(p=>p[i])));
 const last=[0,1].map(i=>Math.max(...points.map(p=>p[i])));
 if(last.some((v,i)=>v-first[i]+2*templateMargin>limit[i]&&v+templateMargin>limit[i]))return null;
 const offset=last.map((v,i)=>v+templateMargin<=limit[i]?0:Math.floor(first[i]-templateMargin));
 const size=last.map((v,i)=>v-offset[i]+templateMargin);
 return {offset,size};
}

export function handleDrawing(handles,title){
 return handles.map(h=>{
  const [left,right,,top]=h.front.outer;
  const edge=h.fromRight?'rechte':'linke';
  const points=h.holes.map(([x,z])=>[h.fromRight?right-x:x-left,top-z]);
  const gripCenter=h.key==='drawer'&&h.type==='pull'?(points[0][0]+points[1][0])/2:null;
  const fitPoints=gripCenter===null?points:points.map(([x,z])=>[x-Math.min(points[0][0],points[1][0])+templateMargin,z]);
  const options=sheetSizes.map(([width,height])=>({width,height,window:templateWindow(fitPoints,width-36,height-77)}))
   .filter(o=>o.window).sort((a,b)=>a.window.offset.filter(Boolean).length-b.window.offset.filter(Boolean).length);
  const {width,height,window}=options[0]??{width:297,height:210,window:null};
  const line=(x,y,X,Y,cls='dim')=>`<line class="${cls}" x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`;
  const text=(x,y,value,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(value)}</text>`;
  const edgeText=(distance,side)=>distance?'Hilfslinie · '+de(distance)+' mm ab '+side:side+' anlegen';
  function drawWindow(window,indices,leftX,centered=false){
   const [dx,dz]=window.offset,[w,d]=window.size;
   const y=52,x=h.fromRight?leftX+w:leftX,sign=h.fromRight?-1:1,mid=width/2;
   let ink=centered
    ?line(18,y,width-18,y,'guide')+text(mid,y-1.6,edgeText(dz,'Oberkante'),'middle')
     +line(mid,y,mid,y+4,'guide')+text(mid,y+8,'Griffmitte','middle')
    :line(x,y,x+sign*w,y,'guide')+line(x,y,x,y+d,'guide')
     +text(x+sign*w/2,y-1.6,edgeText(dz,'Oberkante'),'middle')
     +`<g transform="translate(${x-sign*2} ${y+d/2}) rotate(-90)">${text(0,0,dx?edgeText(dx,h.fromRight?'rechter Außenkante':'linker Außenkante'):edge+' Außenkante anlegen','middle')}</g>`;
   for(const i of indices){
    const [ed,td]=points[i],px=centered?mid+sign*(ed-gripCenter):x+sign*(ed-dx),py=y+td-dz;
    const radius=h.diameter/2;
    if(radius<=Math.min(centered?templateMargin:ed-dx,td-dz,templateMargin-1))
     ink+=`<circle class="visible-edge" cx="${px}" cy="${py}" r="${radius}"/>`;
    ink+=line(px-3,py,px+3,py)+line(px,py-3,px,py+3)+text(px-sign*4,py+5,'B'+(i+1),h.fromRight?'start':'end');
   }
   return ink;
  }
  const split=!window;
  const drawing=window?drawWindow(window,points.map((_,i)=>i),18,gripCenter!==null):
   points.map((point,i)=>drawWindow(templateWindow([point],122,height-77),[i],18+i*138)).join('');
  const x1=width-116,x2=width-16,controlY=height-13;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
<style>text{font:3.4px Arial;fill:#181818}.dim{stroke:#181818;stroke-width:.25}.guide{stroke:#181818;stroke-width:.5;fill:none}${technicalLineStyles}</style>
<rect class="visible-edge" x="6" y="6" width="${width-12}" height="${height-12}"/>
${text(12,14,title)}
${text(12,22,h.name+' · '+h.label+' · Bohrschablone M 1:1 · Ø '+de(h.diameter)+' durchgehend')}
<g data-drawing-block="handle" data-drawing-block-label="Griff-Bohrschablone M 1:1">
${text(12,30,'Vorderseite · Bezug zur '+(h.fromRight?'rechten':'linken')+' Außenkante und Oberkante') }
${text(12,38,points.map((p,i)=>'B'+(i+1)+' · '+p.map(de).join(' / ')+' mm').join('     |     ')+(h.type==='pull'?'     |     Lochabstand '+de(h.spacing)+' mm':''))}
${text(12,46,split?'Je Bohrung eine Teilvorlage. Hilfslinien im angegebenen Abstand anzeichnen.':gripCenter!==null?'An Oberkante und markierter Griffmitte ausrichten.':'Anlegelinien an den Frontkanten ausrichten. Hilfslinien im angegebenen Abstand anzeichnen.')}
${drawing}
</g>
${line(6,height-23,width-6,height-23)}
${text(12,height-16,'A4 · Tatsächliche Größe / 100 %')}
${text(12,height-10,gripCenter!==null?'Griffmitte · '+de(gripCenter)+' mm ab gewählter Außenkante':'Kontrollmaß prüfen · Bohrmitte ankörnen')}
${line(x1,controlY,x2,controlY)}${line(x1,controlY-2,x1,controlY+2)}${line(x2,controlY-2,x2,controlY+2)}
${text((x1+x2)/2,controlY-2,'100 mm Kontrollmaß','middle')}
</svg>`;
 });
}
