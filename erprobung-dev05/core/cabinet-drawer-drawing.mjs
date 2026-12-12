import {breakLine,technicalLineStyles} from './drawing-lines.mjs';
import {cabinetProjection} from './cabinet-projection.mjs';
const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const line=(x,y,X,Y,cls='dim')=>`<line class="${cls}" x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`;
const text=(x,y,value,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(value)}</text>`;
const box=(x,y,w,h,cls='visible-edge')=>`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const cross=(x,y)=>line(x-2,y,x+2,y)+line(x,y-2,x,y+2);
const tick=(x,y)=>line(x-1,y+1,x+1,y-1);
const dim=(x,X,y,from,label)=>line(x,from,x,y+2)+line(X,from,X,y+2)+line(x,y,X,y)+tick(x,y)+tick(X,y)+text((x+X)/2,y-2,label,'middle');
const vdim=(x,y,Y,from,label)=>line(from,y,x+2,y)+line(from,Y,x+2,Y)+line(x,y,x,Y)+tick(x,y)+tick(x,Y)+
 `<g transform="translate(${x-1.6} ${(y+Y)/2}) rotate(-90)">${text(0,0,label,'middle')}</g>`;
const page=(title,heading,body,footer)=>`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
<style>text{font:3.4px Arial;fill:#181818}.dim,.axis{stroke:#181818;stroke-width:.25}.axis{stroke-dasharray:6 1 1 1}.metal{fill:#e3e3e3;stroke:#181818;stroke-width:.35}${technicalLineStyles}</style>
${box(6,6,285,198)}${text(12,15,title)}${text(12,23,heading)}${body}${line(6,188,291,188)}${footer}</svg>`;

function drawerAssembly(drawer,title){
 const {width,depth,height,parts,hardware,frontCut,settings}=drawer;
 const [,,faceBottom,faceTop]=drawer.outer;
 const bottom=Math.min(faceBottom,drawer.boxBottom),top=Math.max(faceTop,drawer.boxTop);
 const drawingDepth=depth+drawer.yFront-drawer.mountingY;
 const scale=Math.max((top-bottom)/40,drawingDepth/84);
 const denominator=[5,10,20,50,100].find(n=>n>=scale)??Math.ceil(scale);
 const s=1/denominator,x=25,y=46,z=drawn=>y+(top-drawn)*s;
 const p=cabinetProjection(parts);
 const front=face=>x+(face-drawer.boxLeft)*s;
 const topY=v=>103+(drawer.yFront+v)*s;
 const side=v=>164+(drawer.yFront+v)*s;
 let body=text(25,40,'Vorderansicht')+text(164,40,'Seitenansicht von links')
  +p('front',(x,z0)=>[front(x),z(-z0)])+p('left',(y,z0)=>[side(y),z(-z0)])
  +text(25,102,'Draufsicht')+p('top',(x,y)=>[front(x),topY(y)])
  +dim(front(drawer.boxLeft),front(drawer.boxRight),z(bottom)+9,z(drawer.boxBottom),de(width))
  +dim(side(-drawer.mountingY),side(-drawer.mountingY+depth),z(bottom)+9,z(drawer.boxBottom),de(depth))
  +vdim(255,z(drawer.boxTop),z(drawer.boxBottom),side(-drawer.mountingY+depth),de(height));
 body+=text(143,123,'Frontdoppel · '+frontCut.dimensions.map(de).join(' × ')+' mm (B × H × D)')
  +text(143,131,'Schubkasten · '+[width,depth,height].map(de).join(' × ')+' mm (B × T × H)')
  +text(143,139,'Seitliche Einbauluft · '+de(hardware.clearance)+' mm je Seite')
  +text(143,147,'Führung · '+hardware.length+' mm · Hettich Art. '+hardware.id)
  +text(143,155,'Boden · '+drawer.bottomThickness+' mm · unten bündig eingefälzt')
  +text(143,163,'Bodenfalz · '+drawer.rebate+' × '+drawer.bottomThickness+' mm (B × H)')
  +(settings.layout==='rabbet'?text(143,171,'Frontdoppel · Falztiefe '+de(settings.rabbetDepth)+' mm'): '');
 return page(title,'Schubkasten mit Frontdoppel · M 1:'+denominator,body,
  text(12,196,'Planungsentwurf · Holzverbindungen und Befestigung des Frontdoppels vor Fertigung festlegen.')
  +line(205,196,215,196,'hidden-edge')+text(218,197,'Verdeckte Kanten'));
}

function mountingStrip(points,y,label,datum,withBottom){
 const groups=[];
 for(const point of points){
  if(!groups.length||point-groups.at(-1).at(-1)>65)groups.push([]);
  groups.at(-1).push(point);
 }
 let out=text(13,y-36,label)+text(13,y-29,datum);
 const axis=withBottom?y+23:y+18;
 let next=23;
 groups.forEach((group,i)=>{
  const left=next;
  const start=i===0?0:group[0]-10;
  const end=group.at(-1)+10;
  // A deep inset uses a broken dimension line between the leading edge and the first station.
  const shortened=i===0&&group[0]>61;
  const offset=shortened?group[0]-49:0;
  const right=left+end-start-offset;
  const top=points=>breakLine([left,points],[right,points]);
  out+=top(y-17)+(withBottom?line(left,axis,right,axis,'visible-edge'):top(axis))
   +(i===0?line(left,y-17,left,axis,'visible-edge'):breakLine([left,y-17],[left,axis]))
   +breakLine([right,y-17],[right,axis])+line(left,y,right,y,'axis');
  group.forEach((point,j)=>{
   const x=left+point-start-offset;
   out+=cross(x,y)+text(x,y-7,de(point),'middle');
   if(i===0&&j===0){
    if(shortened){
     const center=(left+x)/2;
     out+=line(left,y,x,y,'axis')+breakLine([center,y-16],[center,axis])
      +line(left,y,left,y+14)+line(x,y,x,y+14)+line(left,y+13,center-3,y+13)
      +breakLine([center-3,y+13],[center+3,y+13])+line(center+3,y+13,x,y+13)
      +tick(left,y+13)+tick(x,y+13)+text(center,y+10,de(point),'middle');
    }else out+=dim(left,x,y+13,y,de(point));
   }
   if(j>0)out+=dim(left+group[j-1]-start-offset,x,y+13,y,de(point-group[j-1]));
  });
  if(withBottom&&i===groups.length-1)out+=vdim(right+8,y,axis,right,'23');
  next=right+19;
 });
 return out;
}

function drawerBores(drawer,title){
 const {hardware,caseHoles,axisFromTop}=drawer;
 const body=mountingStrip(caseHoles,67,'Korpusseiten innen · links und rechts spiegelgleich',
  'Bezug vordere Korpuskante · Achse '+de(axisFromTop)+' mm unter Korpusoberkante',false)
  +mountingStrip(hardware.drawerHoles,137,'Schubkastenseiten außen · links und rechts spiegelgleich',
   'Bezug vordere Holzkante der Schubkastenseite · Achse 23 mm über Unterkante',true)
  +text(13,174,'Kreuze · Schraubpunkte nach Hettich MS 10230.02.000 (KA 5632 / '+hardware.length+')')
  +text(13,182,'Holzschrauben Ø 4 × 14 mm · Durchmesser und Tiefe der Vorbohrung nach Werkstoff und Schraube');
 return page(title,'Bohrblatt · Hettich KA 5632 · Art. '+hardware.id+' · M 1:1 mit Unterbrechungen',body,
  text(12,195,'A4 quer · Drucken mit „Tatsächliche Größe“ / 100 %')
  +text(12,201,'Maßzahlen geben die Abstände ab Bezugskante an.')+dim(183,283,199,196,'100 mm Kontrollmaß'));
}

export function cabinetDrawerPages(drawer,title){
 return [drawerAssembly(drawer,title),drawerBores(drawer,title)];
}
