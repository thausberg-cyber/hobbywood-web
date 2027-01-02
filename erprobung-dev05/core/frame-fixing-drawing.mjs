import {requireDenominator} from './drawing-scales.mjs?v=massstabsreihe';
export const frameHangerCatalog='https://www.haefele.de/de/produkt/aufhaenger-zum-einbohren-schluesselloch-form/P-00900425/';

// Dimensions from the current Häfele article data. Coordinates on the frame
// are calculated separately and are not manufacturer's assembly dimensions.
export const frameHangers=[
 {supplier:'Häfele',product:'290.51.720',diameter:20,inside:16,depth:10,lip:2,slot:9,web:'Vollsteg'},
 {supplier:'Häfele',product:'290.51.730',diameter:30,inside:27,depth:9.5,lip:2.5,slot:10,web:'Teilsteg'}
];

const dec=value=>Number(String(value).replace(',','.'));
const fmt=value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const n=value=>Number(value.toFixed(5));
const esc=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function frameFixings(model, purchases=[], selectedProduct,position=null) {
 const {p,d}=model;
 const available=frameHangers.filter(hanger=>purchases.some(part=>
  part.supplier?.trim().toLowerCase()===hanger.supplier.toLowerCase()&&part.product?.trim()===hanger.product));
 const selected=available.find(hanger=>hanger.product===selectedProduct);
 const chosen=selected?[selected]:available;
 let hanger=null,hangerNote='';
 if(chosen.length>1)hangerNote='Mehrere Aufhänger im Projekt. Übernimm den gewünschten Artikel erneut im Werkstatt-Talk.';
 if(chosen.length===1){
  const part=chosen[0], radius=part.diameter/2;
  const minTop=Math.ceil(p.topRecess+p.horizontalWidth+p.connectorLength+d.boreDepth+radius+2);
  const freeEnd=p.height-(d.shelf?.top??(p.bottomClearance+p.horizontalWidth));
  const freeBack=p.joint==='dowel_mitre'&&!d.profile&&!d.members?.length&&!p.hardwareMachining?.operations?.length;
  const maxTop=Math.floor((freeEnd-radius)*100-1)/100;
  const minEdge=Math.ceil((radius+.01)*100)/100;
  const maxEdge=Math.floor((p.verticalWidth-radius)*100-1)/100;
  if(freeBack&&minEdge<=maxEdge&&p.thickness>part.depth&&minTop<=maxTop){
   const proposal={fromEdge:p.verticalWidth/2,fromTop:minTop};
   const limits={minEdge,maxEdge,minTop,maxTop};
   const coordinates=position??proposal;
   const valid=validFrameHangerPosition(coordinates,limits);
   hanger={...part,...coordinates,limits,proposal,placed:valid,manual:position!==null};
   if(!valid)hangerNote='Gespeicherte Aufhängerposition liegt außerhalb des freien Frieszugs. Position ändern oder Vorschlag wiederherstellen.';
  }else hangerNote='Aufhänger gewählt. Die Lage der Bohrungen muss für diese Rahmengeometrie geprüft werden.';
 }
 const shelf=d.shelf, text=shelf?.fixing??'';
 const size=/(\d+(?:[,.]\d+)?)\s*[x×]\s*(\d+(?:[,.]\d+)?)\s*mm\b/i.exec(text);
 const specified=/von\s+hinten/i.test(text)&&/mittig/i.test(text)&&
  /\bje\s+(?:ein\w*|1)\s+schraube|\b(?:ein\w*|1)\s+schraube\s+pro/i.test(text)&&
  /rahmenfries|pfosten|aufrechte/i.test(text);
 let screw=null,screwNote='';
 if(specified&&size&&shelf?.lap) {
  const diameter=dec(size[1]),length=dec(size[2]),wood=p.thickness-shelf.lap.insertion;
  if(diameter>0&&diameter<Math.min(p.verticalWidth,shelf.thickness)&&length>wood&&length<p.thickness+shelf.depth){
   screw={diameter,length,wood,fromTop:p.height-shelf.top+shelf.thickness/2};
  }else screwNote='Ablageschraube prüfen. Die angegebenen Maße passen nicht zum Schnitt durch Fries und Ablage.';
 }
 return {hanger,hangerNote,screw,screwNote};
}

export function validFrameHangerPosition(position,limits) {
 const {fromEdge,fromTop}=position;
 return Number.isFinite(fromEdge)&&fromEdge>=limits.minEdge&&fromEdge<=limits.maxEdge&&
  Number.isFinite(fromTop)&&fromTop>=limits.minTop&&fromTop<=limits.maxTop;
}

const line=(x,y,X,Y,cls='')=>`<line x1="${n(x)}" y1="${n(y)}" x2="${n(X)}" y2="${n(Y)}" class="${cls}"/>`;
const rect=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
const circle=(x,y,r,cls='')=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" class="${cls}"/>`;
const label=(x,y,value,cls='',anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${esc(value)}</text>`;
const path=(d,cls='')=>`<path d="${d}" class="${cls}"/>`;
const group=(id,name,body)=>`<g data-arrange-id="${id}" data-arrange-label="${name}">${body}</g>`;
const tick=(x,y)=>line(x-.7,y+.7,x+.7,y-.7,'dim');
function hdim(x,X,y,from,value){
 return line(x,from,x,y,'dim')+line(X,from,X,y,'dim')+line(x,y,X,y,'dim')+tick(x,y)+tick(X,y)+
  label((x+X)/2,y-1.6,value,'dimtext','middle');
}
function vdim(x,y,Y,first,last,value){
 return line(x,y,first,y,'dim')+line(x,Y,last,Y,'dim')+line(x,y,x,Y,'dim')+tick(x,y)+tick(x,Y)+
  `<g transform="translate(${n(x-1.6)} ${n((y+Y)/2)}) rotate(-90)">${label(0,0,value,'dimtext','middle')}</g>`;
}
const cross=(x,y,r)=>line(x-r,y,x+r,y,'axis')+line(x,y-r,x,y+r,'axis');

export function frameFixingSheet(frame,shelf,{hanger,screw}) {
 if(!hanger&&!screw)return null;
 const scale=requireDenominator(Math.max(frame.width/101,frame.height/108));
 const x=42,y=59,W=frame.width/scale,H=frame.height/scale,V=frame.verticalWidth/scale,B=frame.horizontalWidth/scale;
 const top=y+frame.topRecess/scale,bottom=y+H-frame.bottomClearance/scale;
 const screwAxes=[x+V/2,x+W-V/2];
 const x1=x+V,x2=x+W-V,x3=x+W,y3=y+H,y1=top+B,y2=bottom-B;
 const outline=path(`M${n(x)} ${n(y)}H${n(x1)}V${n(top)}H${n(x2)}V${n(y)}H${n(x3)}V${n(y3)}H${n(x2)}V${n(bottom)}H${n(x1)}V${n(y3)}H${n(x)}Z M${n(x1)} ${n(y1)}H${n(x2)}V${n(y2)}H${n(x1)}Z`,'wood');
 let rear=label(12,34,'Rückansicht · M 1:'+scale,'heading')+outline;
 if(frame.joint==='dowel_mitre'){
  rear+=line(x,y,x1,y1)+line(x3,y,x2,y1)+line(x,y3,x1,y2)+line(x3,y3,x2,y2);
 }
 let levelX=30;
 if(hanger?.placed){
  const edge=hanger.fromEdge/scale,axes=[x+edge,x+W-edge];
  const at=y+hanger.fromTop/scale,r=hanger.diameter/(2*scale);
  rear+=axes.map(u=>circle(u,at,r,'fit')+cross(u,at,r+1.5)).join('');
  rear+=hdim(axes[0],axes[1],43,at-r-1.5,fmt(frame.width-2*hanger.fromEdge));
  rear+=vdim(levelX,y,at,x,axes[0]-r-1.5,fmt(hanger.fromTop));
  levelX=21;
 }
 if(screw){
  const at=y+screw.fromTop/scale,underside=y+(frame.height-shelf.top+shelf.thickness)/scale;
  const overhang=shelf.overhang/scale,boardTop=y+(frame.height-shelf.top)/scale;
  const rearBoard=[[x-overhang,x],[x+V,x+W-V],[x+W,x+W+overhang]];
  rear+=rearBoard.filter(([a,b])=>b>a).map(([a,b])=>rect(a,boardTop,b-a,underside-boardTop,'board')).join('');
  rear+=screwAxes.map(u=>circle(u,at,Math.max(1,screw.diameter/(2*scale)))+cross(u,at,2.6)).join('');
  rear+=vdim(levelX,y,at,x,screwAxes[0]-2.6,fmt(screw.fromTop));
 }
 if(hanger?.placed){
  rear+=label(12,177,'Aufhängerachsen je '+fmt(hanger.fromEdge)+' ab äußerer Längskante');
  rear+=label(12,183,hanger.manual?'Aufhängerposition manuell festgelegt.':'Aufhängerposition vorgeschlagen. Wandbefestigung und Last prüfen.');
 }else if(hanger)rear+=label(12,177,'Aufhängerposition offen. Freie Lage vor dem Bohren festlegen.');
 if(screw)rear+=label(12,189,'Ablageschrauben mittig im Fries · je '+fmt(frame.verticalWidth/2)+' ab Außenkante');
 const right=164;
 let details='';
 if(hanger){
  const {diameter,inside,depth,lip,slot,web}=hanger;
  const r=diameter/2,cx=191,cy=65,a=228,b=50;
  details+=group('frame-hanger-bore','Einbohr-Aufhänger',label(right,34,'Einbohr-Aufhänger · M 1:1','heading')+
   label(right,41,hanger.supplier+' '+hanger.product+' · '+web)+
   circle(cx,cy,r,'fit')+circle(cx,cy,inside/2,'hidden')+cross(cx,cy,r+2)+
   hdim(cx-r,cx+r,85,cy,'Ø '+fmt(diameter))+
   rect(a,b,depth+10,diameter+8,'fries-cut')+rect(a,b+4,depth,diameter,'cutout')+
   rect(a,b+4,lip,diameter,'fit')+
   hdim(a,a+depth,b+diameter+14,b+diameter+5,fmt(depth))+
   path('M264 59h4v6a4 4 0 1 1-4 0z','slot-symbol')+
   label(266,77,'Symbol','','middle')+
   label(right,101,'Innen-Ø '+fmt(inside)+' · Materialdicke '+fmt(lip)+' · Schlüssellochbreite '+fmt(slot))+
   label(right,107,'Beschlag im Prinzip dargestellt. Maßgeblich ist das Herstellerdatenblatt.'));
 }
 if(screw){
  const Y=hanger?123:40;
  const top=shelf.thickness+10, extent=frame.thickness+shelf.depth;
  const m=requireDenominator(Math.max(extent/110,top/44));
  const h=shelf.thickness/m,wood=screw.wood/m,end=extent/m, L=screw.length/m,r=screw.diameter/(2*m);
  const a=166,b=Y+13,z=b+h/2;
  details+=group('frame-shelf-screws','Ablageverschraubung',label(right,Y,'Ablageverschraubung · Schnitt durch Schraubenachse · M 1:'+m,'heading')+
   label(right,Y+6,'Je Fries 1 × '+fmt(screw.diameter)+' × '+fmt(screw.length)+' · von hinten')+
   path(`M${n(a)} ${n(b-4)}H${n(a+frame.thickness/m)}V${n(b)}H${n(a+wood)}V${n(b+h)}H${n(a+frame.thickness/m)}V${n(b+h+4)}H${n(a)}Z`,'fries-cut')+
   rect(a+wood,b,end-wood,h,'shelf-cut')+
   path(`M${n(a)} ${n(z-r)}H${n(a+L-r)}L${n(a+L)} ${n(z)}L${n(a+L-r)} ${n(z+r)}H${n(a)}Z`,'screw')+
   line(a-2,z,a+L+2,z,'axis')+
   hdim(a,a+L,b+h+7,b+h,fmt(screw.length))+
   label(right,b+h+14,'Schraube schematisch · Kopfform und Vorbohrung nach Schraube.'));
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Rahmenbefestigung" data-frame-layout="fixings" data-arrange-area="8 27 289 194">
 <defs>
 <pattern id="fixing-fries" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 3L3 0M2 4L4 2" class="cut-line"/></pattern>
 <pattern id="fixing-shelf" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M-1 2L1 4M0 0L3 3M2 -1L4 1" class="cut-line"/></pattern>
 </defs>
 <style>text{font:2.6px Arial,sans-serif;fill:#25372e}.heading{font-weight:bold;font-size:2.9px}
 line,rect,circle,path{stroke:#25372e;stroke-width:.2;fill:none}.wood{fill:#f4efe4;fill-rule:evenodd}.board{fill:#eadcc0}
 .fries-cut{fill:url(#fixing-fries)}.shelf-cut{fill:url(#fixing-shelf)}.cut-line{stroke-width:.12}.slot-symbol{stroke-width:.28}
 .fit{fill:#eef0e9}.screw{fill:#d8dfdf}.cutout{fill:white}.dim,.axis,.hidden{stroke-width:.12}
 .axis{stroke-dasharray:3 1 .5 1}.hidden{stroke-dasharray:1.6 1}.dimtext{paint-order:stroke;stroke:white;stroke-width:.35}</style>
 <rect width="297" height="210" style="fill:white;stroke:none"/>${rect(7,6,283,198)}${line(7,26,290,26)}
 ${group('frame-fixing-rear','Rückansicht der Befestigungen',rear)}${details}</svg>`;
}
