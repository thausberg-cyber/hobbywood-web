import {requireDenominator} from './drawing-scales.mjs?v=massstabsreihe';
import {breakLine,drawingBlock,interruptedContour,technicalLineStyles,leaderLine,drawingTextField} from './drawing-lines.mjs?v=einzelne-textfelder';
import {cabinetProjection} from './cabinet-projection.mjs';
import {zinkenDetail} from './zinken-drawing.mjs?v=massstabsreihe';
import {baseDrawing} from '../open-base.mjs?v=massstabsreihe';
import {drawerCornerOptions} from './drawer-corners.mjs?v=drawer-zinken';
const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const line=(x,y,X,Y,cls='dim')=>`<line class="${cls}" x1="${x}" y1="${y}" x2="${X}" y2="${Y}"/>`;
const text=(x,y,value,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(value)}</text>`;
const box=(x,y,w,h,cls='visible-edge')=>`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const cross=(x,y)=>line(x-2,y,x+2,y)+line(x,y-2,x,y+2);
const tick=(x,y)=>line(x-1,y+1,x+1,y-1);
const dim=(x,X,y,from,label)=>'<g class="dim">'+line(x,from,x,y+2)+line(X,from,X,y+2)+line(x,y,X,y)+tick(x,y)+tick(X,y)+text((x+X)/2,y-2,label,'middle')+'</g>';
const vdim=(x,y,Y,from,label)=>'<g class="dim">'+line(from,y,x+2,y)+line(from,Y,x+2,Y)+line(x,y,x,Y)+tick(x,y)+tick(x,Y)+
 `<g transform="translate(${x-1.6} ${(y+Y)/2}) rotate(-90)">${text(0,0,label,'middle')}</g></g>`;
const page=(title,heading,body,footer)=>`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
<style>text{font:3.4px Arial;fill:#181818}.dim,.axis{stroke:#181818;stroke-width:.25}.axis{stroke-dasharray:6 1 1 1}.metal{fill:#e3e3e3;stroke:#181818;stroke-width:.35}${technicalLineStyles}</style>
${box(6,6,285,198)}${text(12,15,title)}${text(12,23,heading)}${body}${line(6,188,291,188)}${footer}</svg>`;

function drawerAssembly(drawer,title,handle){
 const {width,depth,height,parts,hardware,guide,frontCut,settings}=drawer;
 const drawingParts=[...parts,...(handle?.parts??[])];
 const left=Math.min(...drawingParts.map(p=>p.origin[0])),right=Math.max(...drawingParts.map(p=>p.max[0]));
 const rear=Math.min(...drawingParts.map(p=>p.origin[1])),frontDepth=Math.max(...drawingParts.map(p=>p.max[1]));
 const bottom=Math.min(...drawingParts.map(p=>p.origin[2])),top=Math.max(...drawingParts.map(p=>p.max[2]));
 const drawingDepth=frontDepth-rear,drawingHeight=top-bottom,drawingWidth=right-left;
 const stacked=Math.max(drawingHeight/77,(drawingHeight+drawingDepth)/132,(drawingWidth+drawingDepth)/211,drawingWidth/126);
 const beside=Math.max(drawingHeight/47,drawingDepth/102,(drawingWidth+Math.max(drawingWidth,drawingDepth+10))/240);
 const required=Math.min(stacked,beside);
 const denominator=requireDenominator(Math.max(5,required));
 const planBeside=denominator<stacked;
 const s=1/denominator,x=24,y=38,z=drawn=>y+(top-drawn)*s;
 const p=cabinetProjection(drawingParts);
 const front=face=>x+(face-left)*s;
 const secondX=x+drawingWidth*s+22,sideX=planBeside?x:secondX;
 const sideOffset=planBeside?drawingHeight*s+16:0;
 const planX=planBeside?secondX:x,planTop=planBeside?y:z(bottom)+15;
 const topY=v=>planTop+(frontDepth+v)*s;
 const side=v=>sideX+(frontDepth+v)*s;
 const notes=planBeside?planX:Math.max(155,secondX);
 const noteY=planBeside?planTop+drawingDepth*s+9:128,lineStep=planBeside?6:8;
 const frontView=text(x,y-5,'Vorderansicht')+p('front',(x,z0)=>[front(x),z(-z0)])
  +dim(front(drawer.boxLeft),front(drawer.boxRight),z(bottom)+6,z(drawer.boxBottom),de(width));
 const sideView=text(sideX,y+sideOffset-5,'Seitenansicht von links')+p('left',(y,z0)=>[side(y),z(-z0)+sideOffset])
  +dim(side(-drawer.mountingY),side(-drawer.mountingY+depth),z(bottom)+sideOffset+6,z(drawer.boxBottom)+sideOffset,de(depth))
  +vdim(side(-rear)+10,z(drawer.boxTop)+sideOffset,z(drawer.boxBottom)+sideOffset,side(-drawer.mountingY+depth),de(height));
 const planView=text(planX,planTop-4,'Draufsicht')+p('top',(x,y)=>[planX+(x-left)*s,topY(y)]);
 const details=[
  'Frontdoppel · '+frontCut.dimensions.map(de).join(' × ')+' mm (B × H × D)',
  'Schubkasten · '+[width,depth,height].map(de).join(' × ')+' mm (B × T × H)',
  (hardware?'Seitliche Einbauluft · ':'Abstand zur Korpusseite · ')+de(guide.clearance)+' mm je Seite',
  hardware?'Führung · '+(hardware.nominal??hardware.length)+' mm · Art. '+hardware.id:guide.name,
  'Boden · '+drawer.bottomThickness+' mm · '+(drawer.bottomInset?de(drawer.bottomInset)+' mm zurückgesetzt':'unten bündig eingefälzt'),
  'Bodenfalz · '+drawer.rebate+' × '+drawer.bottomThickness+' mm (B × H)',
  ...(settings.layout==='rabbet'?['Frontdoppel · Falztiefe '+de(settings.rabbetDepth)+' mm']:[])
 ];
 const body=drawingBlock('drawer-front','Vorderansicht Schubkasten',frontView)
  +drawingBlock('drawer-side','Seitenansicht Schubkasten',sideView)+drawingBlock('drawer-plan','Draufsicht Schubkasten',planView)
  +drawingBlock('drawer-notes','Schubkastenmaße und Hinweise',details.slice(0,2).map((label,i)=>text(notes,noteY+i*lineStep,label)).join('')
   +drawingTextField('guide','Schubkastenführung',details.slice(2,4).map((label,i)=>text(notes,noteY+(i+2)*lineStep,label)).join(''))
   +drawingTextField('bottom','Boden und Falz',details.slice(4).map((label,i)=>text(notes,noteY+(i+4)*lineStep,label)).join('')));
 return page(title,'Schubkasten mit Frontdoppel · M 1:'+denominator,body,
  text(12,196,drawer.corner?drawerCornerOptions[drawer.corner.kind]+' · Frontdoppelbefestigung und Passung prüfen.':'Planungsentwurf · Holzverbindungen und Befestigung des Frontdoppels vor Fertigung festlegen.')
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
 const body=drawingBlock('case-bores','Bohrbild Korpusseiten',mountingStrip(caseHoles,67,'Korpusseiten innen · links und rechts spiegelgleich',
  'Bezug vordere Korpuskante · Achse '+de(axisFromTop)+' mm unter Korpusoberkante',false))
  +drawingBlock('drawer-bores','Bohrbild Schubkastenseiten',mountingStrip(hardware.drawerHoles,137,'Schubkastenseiten außen · links und rechts spiegelgleich',
   'Bezug vordere Holzkante der Schubkastenseite · Achse 23 mm über Unterkante',true))
  +text(13,174,'Kreuze · Schraubpunkte nach Hettich MS 10230.02.000 (KA 5632 / '+hardware.length+')')
  +text(13,182,'Holzschrauben Ø 4 × 14 mm · Durchmesser und Tiefe der Vorbohrung nach Werkstoff und Schraube');
 return page(title,'Bohrblatt · Hettich KA 5632 · Art. '+hardware.id+' · M 1:1 mit Unterbrechungen',body,
  text(12,195,'A4 quer · Drucken mit „Tatsächliche Größe“ / 100 %')
  +text(12,201,'Maßzahlen geben die Abstände ab Bezugskante an.')+dim(183,283,199,196,'100 mm Kontrollmaß'));
}

function woodGuideSection(drawer,title){
 const {guide,woodParts,boxBottom,boxTop,opening,height}=drawer;
 const left=woodParts.filter(part=>part.id.endsWith('-left'));
 const side=drawer.parts.find(part=>part.id==='drawer-left');
 const bottom=drawer.parts.find(part=>part.id==='drawer-bottom');
 const actualThickness=opening.left.end-opening.left.start;
 const xCase=66;
 const wall=side.size[0],scale=1/requireDenominator(Math.max((height+30)/134,(actualThickness+guide.clearance+wall)/50));
 const Z=z=>46+(boxTop+15-z)*scale;
 const X=x=>xCase+(x-opening.x0)*scale;
 const x1=X(drawer.boxLeft),x2=X(drawer.boxLeft+wall);
 const caseEdge=X(opening.x0-actualThickness);
 const y0=Z(boxTop+15),y1=Z(boxBottom-15),top=Z(boxTop),low=Z(boxBottom);
 const inset=guide.groove;
 const shape=[[x1,top],[x2,top],[x2,Z(boxBottom+drawer.bottomThickness)],
  [X(drawer.boxLeft+wall-drawer.rebate),Z(boxBottom+drawer.bottomThickness)],[X(drawer.boxLeft+wall-drawer.rebate),low],[x1,low]];
 if(inset){
  const upper=Z(boxBottom+inset.bottom+inset.height),lower=Z(boxBottom+inset.bottom),root=X(drawer.boxLeft+inset.depth);
  shape.push([x1,lower],[root,lower],[root,upper],[x1,upper]);
 }
 let body=`<defs><pattern id="drawer-wood" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 3L3 0" class="dim"/></pattern></defs>
 <style>.drawer-timber{fill:url(#drawer-wood)}</style>`;
 body+=text(15,35,'Linke Seite · rechte Seite spiegelgleich')
  +interruptedContour([[caseEdge,y0],[xCase,y0],[xCase,y1],[caseEdge,y1]],[0,2],'drawer-timber')
  +interruptedContour(shape,[],'drawer-timber')
  +interruptedContour([[X(bottom.origin[0]),Z(bottom.max[2])],[x2+25,Z(bottom.max[2])],[x2+25,low],[X(bottom.origin[0]),low]],[1],'drawer-timber')
  +text(caseEdge-3,y1-9,'Korpusseite','end');
 if(drawer.boards){
  const upper=Z(drawer.boards.upper.origin[2]),lower=Z(drawer.boards.lower.max[2]);
  const right=x2+30;
  body+=interruptedContour([[xCase,y0],[right,y0],[right,upper],[xCase,upper]],[0,1],'drawer-timber')
   +interruptedContour([[xCase,lower],[right,lower],[right,y1],[xCase,y1]],[1,2],'drawer-timber')
   +text(right+4,upper-4,'Fester Boden oben')+text(right+4,lower+5,'Fester Boden unten');
 }
 body+=dim(xCase,x1,drawer.boards?top+12:top-5,top,de(guide.clearance));
 const labelX=149;
 left.forEach((part,index)=>{
  const [width,,h]=part.size,lo=Z(part.origin[2]),hi=Z(part.origin[2]+h),end=X(opening.x0+width);
  const labelY=hi+(lo-hi)/2+(index===2?-2:0);
  const source=xCase+(end-xCase)*0.63;
  body+=interruptedContour([[xCase,hi],[end,hi],[end,lo],[xCase,lo]],[],'drawer-timber')
   +line(source,(hi+lo)/2,labelX-5,labelY)+text(labelX,labelY-1,part.type+' · '+[width,h].map(de).join(' × ')+' mm')
   +text(labelX,labelY+4,'2 Stück · '+de(part.size[1])+' mm lang · '+part.material);
 });
 if(inset){
  const upper=Z(boxBottom+inset.bottom+inset.height),lower=Z(boxBottom+inset.bottom);
  body+=vdim(x2+13,upper,lower,x2,'17')
   +vdim(x2+23,top,upper,x2,'25')
   +text(149,141,'Seitennut je Seite · '+de(inset.depth)+' mm tief')
   +text(149,148,'Höhenspiel in der Nut · 1 mm');
 }else{
  body+=text(149,177,'Spiel unter der Kippleiste · 1 mm')
   +text(149,183,'Spiel an der Streifleiste · 0,5 mm je Seite');
 }
 const titleScale=de(1/scale);
 return page(title,'Führungsquerschnitt · '+guide.name+' · M 1:'+titleScale,drawingBlock('wood-guide','Führungsquerschnitt',body),
  text(12,196,'Planungsentwurf · Maße in mm · Befestigung der Leisten vor Fertigung festlegen.'));
}

function tandemSheet(drawer,title){
 const h=drawer.hardware,t=drawer.parts.find(p=>p.id==='drawer-left').size[0],B=drawer.bottomThickness,I=h.insetBottom;
 const caseT=drawer.opening.left.end-drawer.opening.left.start;
 const x=45,y=104,outer=x+h.clearance,inner=outer+t,upper=Math.min(drawer.height,44),end=inner+38;
 const top=y-upper,z=v=>y-v;
 const A=interruptedContour([[x-caseT,top-5],[x,top-5],[x,y+20],[x-caseT,y+20]],[0,2],'drawer-timber');
 const sideShape=[[outer,top],[inner,top],[inner,z(I+B)],[inner-drawer.rebate,z(I+B)],
  [inner-drawer.rebate,z(I)],[inner,z(I)],[inner,y],[outer,y]];
 const S=interruptedContour(sideShape,drawer.height>upper?[0]:[],'drawer-timber');
 const floor=interruptedContour([[inner-drawer.rebate,z(I+B)],[end,z(I+B)],[end,z(I)],[inner-drawer.rebate,z(I)]],[1],'drawer-timber');
 const section='<defs><pattern id="tandem-timber" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 3L3 0" class="dim"/></pattern></defs>'
  +'<style>.drawer-timber{fill:url(#tandem-timber);stroke:#181818;stroke-width:.35}</style>'
  +A+S+floor+box(x,y,h.railWidth,h.below,'metal')
  +dim(outer,inner,top-8,top,de(t))+dim(x,outer,y+26,y+14,de(h.clearance))
  +vdim(end+11,z(I),y,end,de(I))+vdim(end+11,z(I+B),z(I),end,de(B))
  +leaderLine([[x-caseT/2,top+14],[17,top+5]],'surface')+text(13,top+4,'1')
  +leaderLine([[outer+t/2,top+16],[84,top+8]],'surface')+text(87,top+8,'2')
  +leaderLine([[end-15,z(I+B/2)],[end-6,z(I+B)-11]],'surface')+text(end-3,z(I+B)-12,'3')
  +leaderLine([[x+h.railWidth/2,y+7],[83,y+20]],'surface')+text(86,y+20,'4');
 const info=text(13,36,'Querschnitt links · rechte Seite spiegelgleich · M 1:1')+section
  +text(13,151,'1  Korpusseite  ·  2  Schubkastenseite')
  +text(13,158,'3  Boden  ·  4  Führungsbauraum (schematisch)')
  +text(141,48,'Blum TANDEM 560H · Kupplung')
  +text(141,57,'Nennlänge '+h.nominal+' · Schubkastenlänge '+drawer.depth)
  +text(141,66,'Lichte Schubkastenweite '+de(drawer.width-2*t))
  +text(141,75,'Bodenunterseite '+I+' über Seitenunterkante')
  +text(141,84,'Einbautiefe mindestens '+h.minimumDepth+' mm')
  +text(141,93,'1 Satz Führungen · Art. '+h.id)
  +text(141,102,'Kupplung '+h.coupling+' · links und rechts')
  +text(141,118,'Bearbeitung und Befestigung')
  +text(141,127,'Hinterstück: Führungsaussparungen je 33 mm innen.')
  +text(141,136,'Hakenbohrungen Ø 6 × 10 mm nach Blum.')
  +text(141,145,'Haken / Kupplungen: Bohrlehre T65.1000.02.')
  +text(141,154,'Schienenbefestigung nach Herstellerzeichnung.')
  +text(141,167,'Blum-Katalog 2026 · Seiten 447 und 476.');
 return page(title,'Unterflurführung · '+h.name+' · Einbau und Bearbeitung',drawingBlock('tandem','Unterflurführung · Einbau und Bearbeitung',info),
  text(12,196,'Planungsentwurf · Montage- und Bohrmaße für den Beschlag siehe Blum-Planung.'));
}
// Finished wall projections: the geometry includes the floor rebate and
// guide machining. Individual blank dimensions are carried into the cut list.
function drawerWallSheet(drawer,title){
 const joint=drawer.corner,side=drawer.parts.find(p=>p.id==='drawer-left'),front=drawer.parts.find(p=>p.id==='drawer-front'),rear=drawer.parts.find(p=>p.id==='drawer-back');
 const {dimX,dimY,scale,text:tx,line:ln,rect:bx}=baseDrawing;
 const denominator=scale(Math.max(drawer.width/145,drawer.depth/145,drawer.height/25,1)),s=1/denominator;
 const x=27,edgeX=193,notesX=210;
 const row=(part,y,isSide,label,key)=>{
  const length=part.size[isSide?1:0],h=part.size[2],t=part.size[isSide?0:1],p=cabinetProjection([part]);
  const z=v=>y+(part.max[2]+v)*s;
  const face=p(isSide?'left':'front',(u,v)=>[x+(isSide?part.max[1]+u:u-part.origin[0])*s,z(v)]);
  const narrow=p(isSide?'front':'left',(u,v)=>[edgeX+(isSide?u-part.origin[0]:part.max[1]+u)*s,z(v)]);
  const by=y+h*s,w=length*s;
  const yDim=dimY(x-9,y,by,x,h);
  const tDimY=by+7,tEnd=edgeX+t*s,measure=de(t);
  const tDim=ln(edgeX,by,edgeX,tDimY+2)+ln(tEnd,by,tEnd,tDimY+2)+ln(edgeX,tDimY,tEnd+9,tDimY)
   +ln(edgeX-.85,tDimY+.85,edgeX+.85,tDimY-.85)+ln(tEnd-.85,tDimY+.85,tEnd+.85,tDimY-.85)+tx(tEnd+2,tDimY-1.6,measure,'measure');
  let extra='';
  if(part.id==='drawer-back'&&drawer.bottomInset){
   const notch=t+33;
   extra+=dimX(x,x+notch*s,by+7,by,notch)+dimX(x+w-notch*s,x+w,by+7,by,notch);
  }
  const mainY=by+(extra?15:7);
  const role=joint.kind==='dovetail'?(isSide?'Schwalbenbrett':'Zinkenbrett'):'Fingerzinken';
  const lines=[role,'Bodenfalz '+de(drawer.rebate)+' × '+de(drawer.bottomThickness),
   ...(isSide&&drawer.bottomInset?['Teilungsbeginn: '+de(drawer.bottomInset)+' über UK']:[]),
   ...(part.id==='drawer-back'&&drawer.bottomInset?['Ausklinkung: '+de(t+33)+' × '+de(drawer.bottomInset)]:[]),
   ...(drawer.guide.groove?['Führungsnut siehe Querschnitt']:[])];
  return drawingBlock('drawer-wall-'+key,label,tx(x,y-7,label+' · M 1:'+denominator,'heading')
   +'<g data-drawer-wall="'+key+'">'+face+narrow+'</g>'+yDim+dimX(x,x+w,mainY,by,length)+tDim+extra
   +lines.map((l,i)=>tx(notesX,y+4+i*5,l)).join(''));
 };
 const b=row(front,42,false,'Vorderstück · außen','front')+row(rear,96,false,'Hinterstück · innen','back')
  +row(side,150,true,'Linke Seite · außen (rechts spiegelgleich)','side');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><style>'
  +technicalLineStyles+'text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.measure{paint-order:stroke;stroke:white;stroke-width:.55}</style>'
  +bx(6,6,285,198,'border')+ln(6,26,291,26,'border')+tx(12,14,title,'heading')+tx(12,21,'Schubkasten · Einzelteile nach Bearbeitung · '+drawerCornerOptions[joint.kind])
  +b+tx(12,201,'Maße in mm · Bodenfalz innen · Faser- und Werkstoffbezug gemäß Zuschnittliste.')+'</svg>';
}
function drawerJointSheet(drawer,title){
 const j=drawer.corner,{line:ln,rect:bx,text:tx}=baseDrawing;
 const p={depth:j.span,wangeThickness:j.thickness,pinLength:drawer.width,tailLength:drawer.depth,pinOpposite:true,tailOpposite:true};
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><defs>'
  +'<pattern id="drawer-zinken-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><path d="M0 2.5L2.5 0" stroke="#777" stroke-width=".15"/></pattern></defs><style>'
  +technicalLineStyles+'.axis,.section-axis{stroke:#181818;stroke-width:.25;stroke-dasharray:5 1 1 1;fill:none}text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.cut{fill:url(#drawer-zinken-hatch);stroke:#181818;stroke-width:.35}.measure{paint-order:stroke;stroke:white;stroke-width:.55}</style>'
  +bx(6,6,285,198,'border')+ln(6,26,291,26,'border')+tx(12,14,title,'heading')
  +tx(12,21,'Schubkasten · Zinken vor Bodenfalz / Führungsbearbeitung'+(j.bottomInset?' · Teilung ab '+de(j.bottomInset)+' über Seitenunterkante':''))
  +zinkenDetail(p,j)+'</svg>';
}

export function cabinetDrawerPages(drawer,title,handle){
 return [drawerAssembly(drawer,title,handle),drawer.guide.kind==='underfloor'?tandemSheet(drawer,title):drawer.hardware?drawerBores(drawer,title):woodGuideSection(drawer,title),
  ...(drawer.corner?[drawerWallSheet(drawer,title),drawerJointSheet(drawer,title)]:[])];
}
