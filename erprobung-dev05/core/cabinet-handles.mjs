import {technicalLineStyles} from './drawing-lines.mjs';

export const handleDefaults=Object.freeze({spacing:128,diameter:5,doorEdge:35,doorHeight:null});
const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function cabinetHandles(input,door,drawer){
 const settings={...handleDefaults,...input.handles};
 const {diameter,spacing,doorEdge,doorHeight}=settings;
 const targets=[['door',door,'Drehtür'],['drawer',drawer,'Frontdoppel']];
 const handles=[];
 for(const [key,front,name] of targets){
  if(!front||!settings[key])continue;
  if(![diameter,spacing].every(Number.isFinite)||diameter<=0||spacing<=diameter)
   throw Error('Lochabstand und Bohrdurchmesser für die Griffe prüfen.');
  const vertical=key==='door',fromRight=vertical&&front.settings.hingeSide==='left';
  const [left,right,bottom,top]=front.outer;
  const height=top-bottom,centerZ=bottom+(vertical?(doorHeight??height/2):height/2);
  const x=vertical?(fromRight?right-doorEdge:left+doorEdge):(left+right)/2;
  const holes=([-1,1]).map(sign=>vertical?[x,centerZ+sign*spacing/2]:[x+sign*spacing/2,centerZ]);
  const isRabbet=front.settings.layout==='rabbet',safe=isRabbet?front.inner:front.outer;
  const radius=diameter/2;
  if(holes.some(([x,z])=>!Number.isFinite(x)||!Number.isFinite(z)||
    x-radius<=safe[0]||x+radius>=safe[1]||z-radius<=safe[2]||z+radius>=safe[3]))
   throw Error('Die Griffbohrungen passen bei „'+name+'“ nicht auf die durchgehend dicke Frontfläche.');
  handles.push({key,name,diameter,spacing,holes,vertical,fromRight,front});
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
  const [left,right,bottom]=h.front.outer;
  const distances=h.holes.map(([x,z])=>[h.fromRight?right-x:x-left,z-bottom]);
  let body=text(16,y,h.name+' · Vorderseite · Ø '+de(h.diameter)+' durchgehend')
   +text(16,y+9,'Schraubpunkte ab '+(h.fromRight?'rechter':'linker')+' Frontkante / Unterkante')
   +distances.map((p,j)=>text(16,y+17+j*7,'B'+(j+1)+' · '+p.map(de).join(' / ')+' mm')).join('')
   +text(16,y+36,'Lochabstand '+de(h.spacing)+' mm · '+(h.vertical?'senkrecht, B1 unten':'waagerecht'));
  if(h.spacing+h.diameter/2<=136){
   // Waagerecht abgewickelte Bohrschablone. B1 ist bei einem senkrechten Griff unten.
   const x1=149,x2=x1+h.spacing,axis=y+13;
   body+=line(x1-6,axis,x2+6,axis,'axis')+dimension(x1,x2,axis+17,axis,de(h.spacing));
   [x1,x2].forEach((x,j)=>{body+=`<circle class="visible-edge" cx="${x}" cy="${axis}" r="${h.diameter/2}"/>`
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
