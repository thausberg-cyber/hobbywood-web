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
 return {...settings,reference:'first'};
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
 const targets=[['door',door,'Drehtür'],['drawer',drawer,'Frontdoppel']];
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
  const topDistance=fromTop??(top-bottom-(vertical?spacing:0))/2;
  const x=fromRight?right-edgeDistance:left+edgeDistance,z=top-topDistance;
  const holes=[[x,z]];
  if(type==='pull')holes.push(vertical?[x,z-spacing]:[x+(fromRight?-spacing:spacing),z]);
  const safe=front.settings.layout==='rabbet'?front.inner:front.outer;
  const radius=diameter/2;
  if(holes.some(([x,z])=>!Number.isFinite(x)||!Number.isFinite(z)||
    x-radius<=safe[0]||x+radius>=safe[1]||z-radius<=safe[2]||z+radius>=safe[3]))
   throw Error('Die Griffbohrungen passen bei „'+name+'“ nicht auf die durchgehend dicke Frontfläche.');
  handles.push({key,name,type,label:handleTypes[type],diameter,spacing,holes,vertical,fromRight,front,
   parts:gripParts(key,front,holes,vertical)});
 }
 return handles;
}

export function handleDrills(handles){
 return handles.flatMap(h=>h.holes.map(([x,z])=>({
  start:[x,h.front.yFront,z],axis:1,direction:-1,diameter:h.diameter,
  depth:h.key==='door'?h.front.thickness:h.front.frontCut.dimensions[2]
 })));
}

export function handleDrawing(handles,title){
 const line=(x,y,X,Y,cls='dim')=>`<line class="${cls}" x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`;
 const text=(x,y,s,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(s)}</text>`;
 const tick=(x,y)=>line(x-1,y+1,x+1,y-1);
 const dimension=(a,b,y,edge,label)=>line(a,edge,a,y+2)+line(b,edge,b,y+2)+line(a,y,b,y)+tick(a,y)+tick(b,y)+text((a+b)/2,y-2,label,'middle');
 const blocks=handles.map((h,i)=>{
  const y=49+i*66;
  const [left,right,,top]=h.front.outer;
  const distances=h.holes.map(([x,z])=>[h.fromRight?right-x:x-left,top-z]);
  let body=text(16,y,h.name+' · '+h.label+' · Ø '+de(h.diameter)+' durchgehend')
   +text(16,y+9,'Bohrmitten ab '+(h.fromRight?'rechter':'linker')+' Außenkante / Oberkante')
   +distances.map((p,j)=>text(16,y+17+j*7,'B'+(j+1)+' · '+p.map(de).join(' / ')+' mm')).join('');
  if(h.type==='pull')body+=text(16,y+36,'Lochabstand '+de(h.spacing)+' mm · '+(h.vertical?'senkrecht, B1 oben':h.fromRight?'waagerecht, B1 rechts':'waagerecht, B1 links'));
  if(h.spacing+h.diameter/2<=136){
   const x1=149,x2=x1+h.spacing,axis=y+13;
   if(h.type==='pull')body+=line(x1-6,axis,x2+6,axis,'axis')+dimension(x1,x2,axis+17,axis,de(h.spacing));
   const centers=h.type==='knob'?[x1]:!h.vertical&&h.fromRight?[x2,x1]:[x1,x2];
   centers.forEach((x,j)=>{body+=`<circle class="visible-edge" cx="${x}" cy="${axis}" r="${h.diameter/2}"/>`
    +line(x,axis-4,x,axis+4,'axis')+text(x,axis-6,'B'+(j+1),'middle');});
  }else body+=text(151,y+13,'Bohrpunkte nach den Bezugskantenmaßen anreißen.');
  return body;
 }).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
 <style>text{font:3.4px Arial;fill:#181818}.dim,.axis{stroke:#181818;stroke-width:.25}.axis{stroke-dasharray:6 1 1 1}${technicalLineStyles}</style>
 <rect class="visible-edge" x="6" y="6" width="285" height="198"/>
 ${text(12,15,title)}${text(12,23,'Griffbohrungen · Bohrschablonen M 1:1')}${blocks}
 ${line(6,188,291,188)}${text(12,195,'A4 quer · Drucken mit „Tatsächliche Größe“ / 100 %')}
 ${text(12,201,'Schraubenlänge nach Frontdicke und Griffgewinde wählen.')}${dimension(181,281,199,196,'100 mm Kontrollmaß')}
 </svg>`;
}
