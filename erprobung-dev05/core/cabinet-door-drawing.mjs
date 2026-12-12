const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:3});
const escape=value=>String(value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const text=(x,y,value,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${escape(value)}</text>`;
const line=(x,y,a,b,kind='')=>`<line class="${kind}" x1="${x}" y1="${y}" x2="${a}" y2="${b}"/>`;
const rect=(x,y,width,height,kind='')=>`<rect class="${kind}" x="${x}" y="${y}" width="${width}" height="${height}"/>`;
const outline=(points,kind='')=>`<polygon class="${kind}" points="${points.map(p=>p.join(',')).join(' ')}"/>`;
const path=(d,kind)=>`<path class="${kind}" d="${d}"/>`;
const cross=(x,y)=>line(x-3,y,x+3,y,'axis')+line(x,y-3,x,y+3,'axis');
const circle=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}"/>`;
const tick=(x,y)=>line(x-1,y+1,x+1,y-1,'dim');
function dimH(a,b,y,refA,refB,label){
 const left=Math.min(a,b),right=Math.max(a,b);
 return line(a,refA,a,y+2,'dim')+line(b,refB,b,y+2,'dim')+line(left-1,y,right+1,y,'dim')
  +tick(a,y)+tick(b,y)+text((a+b)/2,y-1.6,label,'middle');
}
function dimV(a,b,x,refA,refB,label){
 return line(refA,a,x-2,a,'dim')+line(refB,b,x-2,b,'dim')+line(x,Math.min(a,b)-1,x,Math.max(a,b)+1,'dim')
  +tick(x,a)+tick(x,b)+`<g transform="translate(${x-1.7},${(a+b)/2}) rotate(-90)">${text(0,0,label,'middle')}</g>`;
}
const cutMark=(a,b,y,letter)=>line(a,y,b,y,'cut')
 +path(`M ${a-1.3},${y-3.5} L ${a},${y-1} L ${a+1.3},${y-3.5} M ${b-1.3},${y-3.5} L ${b},${y-1} L ${b+1.3},${y-3.5}`,'dim')
 +text(a,y-5,letter,'middle')+text(b,y-5,letter,'middle');
function zigH(a,b,y){
 const m=(a+b)/2,d=Math.min(2,Math.abs(b-a)/8)*Math.sign(b-a);
 return [[a,y],[m-2*d,y],[m-d,y-1.7],[m,y+1.7],[m+d,y-1.7],[m+2*d,y],[b,y]];
}
const zigV=(x,a,b)=>zigH(a,b,x).map(([v,u])=>[u,v]);
const breakH=(a,b,y)=>path('M '+zigH(a,b,y).map(p=>p.join(',')).join(' L '),'break');

function datumDimension(datum,axis,x,refX,value,omittedAt=null){
 const [a,b]=[datum,axis].sort((a,b)=>a-b);
 const gap=omittedAt!==null&&omittedAt>a+2&&omittedAt<b-2;
 const measuring=gap?line(x,a-1,x,omittedAt-2,'dim')
  +path(`M ${x} ${omittedAt-2} l -1 1 2 1 -2 1 1 1`,'break')
  +line(x,omittedAt+2,x,b+1,'dim'):line(x,a-1,x,b+1,'dim');
 const labelY=gap?(omittedAt+axis)/2:(a+b)/2;
 return '<g class="datum-measure">'+line(refX,datum,x,datum,'dim')+line(refX,axis,x,axis,'dim')
  +measuring+tick(x,datum)+tick(x,axis)
  +`<g transform="translate(${x-1.7},${labelY}) rotate(-90)">${text(0,0,de(value),'middle')}</g></g>`;
}

export function cabinetInteriorParts(result){
 return result.parts.filter(part=>part.id.startsWith('interior-')||part.id.startsWith('shelf-')||['divider','stub'].includes(part.id));
}

function page(title,caption,body,footer){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
 <defs>
 <pattern id="wood" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 3L3 0" class="dim"/></pattern>
 <pattern id="door" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0L3 3" class="dim"/></pattern>
 </defs>
 <style>text{font:3.4px Arial;fill:#181818}line,rect,polygon,path,circle{fill:none;stroke:#181818;stroke-width:.5;stroke-linejoin:round}.compact text{font-size:3px}.dim,.break{stroke-width:.25}.axis,.cut,.hidden{stroke-width:.25;stroke-dasharray:6 1 1 1}.cut{stroke-width:.5}.hidden{stroke-dasharray:2 1;stroke-width:.35}.door,.hardware-cutout{fill:white}.plate-symbol{fill:#ececec;stroke:#888;stroke-width:.2;stroke-dasharray:1.2 .8}.hardware{fill:#e2e2e2;stroke-width:.35}.section-wood{fill:url(#wood)}.section-door{fill:url(#door)}</style>
 ${rect(6,6,285,198)}${text(12,15,title.slice(0,105))}${text(12,23,caption)}
 ${body}${line(6,188,291,188,'dim')}${footer}</svg>`;
}

export function cabinetDoorSheet(input,door,title,plinth=null,result={parts:[]}){
 const [x0,x1,z0,z1]=door.outer;
 const bottom=plinth?.origin[2]??0;
 const depth=Math.max(input.depth,door.yFront);
 const n=[1,2,5,10,20,50,100].find(n=>input.width/n<=121&&(input.height-bottom)/n<=86&&depth/n<=45);
 const s=1/n,X=x=>29+x*s,Y=z=>124+(bottom-z)*s,P=y=>174+(depth-y)*s;
 const caseSide=rect(P(input.depth),Y(input.height),input.depth*s,input.height*s);
 const parts=cabinetInteriorParts(result);
 const frontInterior=(kind)=>parts.map(part=>`<g><title>${escape(part.name)}</title>`
  +rect(X(part.origin[0]),Y(part.max[2]),part.size[0]*s,part.size[2]*s,kind)+'</g>').join('');
 const sideInterior=parts.map(part=>`<g><title>${escape(part.name)}</title>`
  +rect(P(part.max[1]),Y(part.max[2]),part.size[1]*s,part.size[2]*s,'hidden')+'</g>').join('');
 const doorRect=rect(X(x0),Y(z1),door.width*s,door.height*s);
 const visibleInterior=frontInterior('');
 const hiddenInterior=parts.length?`<defs><clipPath id="behind-door">${doorRect}</clipPath></defs>
 <g clip-path="url(#behind-door)">${frontInterior('hidden')}</g>`:'';

 const points=door.tongue?[
  [P(door.yFront),Y(z1)],[P(door.yBack),Y(z1)],[P(door.yBack),Y(door.inner[3])],
  [P(door.tongue[1]),Y(door.inner[3])],[P(door.tongue[1]),Y(door.inner[2])],[P(door.yBack),Y(door.inner[2])],
  [P(door.yBack),Y(z0)],[P(door.yFront),Y(z0)]
 ]:[[P(door.yFront),Y(z1)],[P(door.yBack),Y(z1)],[P(door.yBack),Y(z0)],[P(door.yFront),Y(z0)]];
 const topY=y=>139+(depth-y)*s;
 const topDoor=door.tongue?[
  [X(x0),topY(door.yFront)],[X(x1),topY(door.yFront)],[X(x1),topY(door.yBack)],[X(door.inner[1]),topY(door.yBack)],
  [X(door.inner[1]),topY(door.tongue[1])],[X(door.inner[0]),topY(door.tongue[1])],[X(door.inner[0]),topY(door.yBack)],[X(x0),topY(door.yBack)]
 ]:[[X(x0),topY(door.yFront)],[X(x1),topY(door.yFront)],[X(x1),topY(door.yBack)],[X(x0),topY(door.yBack)]];
 const plinthViews=plinth?rect(X(plinth.origin[0]),Y(0),plinth.model.p.width*s,plinth.model.p.height*s)
  +rect(P(plinth.origin[1]+plinth.model.p.depth),Y(0),plinth.model.p.depth*s,plinth.model.p.height*s):'';
 const b=door.bores;
 const axes=(b.zAxes??[]).map((z,i)=>{
  const left=door.settings.hingeSide==='left',x=X(left?x0:x1),out=left?-1:1;
  return line(x,Y(z),x+out*6,Y(z),'axis')+text(x+out*8,Y(z)+(i===0?4:1),'B'+(i+1),left?'end':'start');
 }).join('');
 const aY=Y(b.zAxes?.[0]??(z0+z1)/2);
 const openingDatum=!b.zAxes?.length?'':(()=>{
  const side=P(0),upper=Y(door.opening.z1),lower=Y(door.opening.z0);
  const upperBand=Y(b.zAxes[0]),lowerBand=Y(b.zAxes.at(-1)),dimX=side+16;
  return line(side-6,upper,side+11,upper,'hidden')+line(side-6,lower,side+11,lower,'hidden')
   +line(side-6,upperBand,side+11,upperBand,'axis')+line(side-6,lowerBand,side+11,lowerBand,'axis')
   +dimV(upper,upperBand,dimX,side+10,side+10,de(b.openingPositions[0].fromUpper))
   +dimV(lowerBand,lower,dimX,side+10,side+10,de(b.openingPositions.at(-1).fromLower))
   +text(dimX+4,upper-1,'Innenkante oben')
   +text(dimX+4,lower+1,'Innenkante unten')
   +text(dimX+4,upperBand+1,'B1')+text(dimX+4,lowerBand+1,'B'+b.zAxes.length);
 })();
 const body=text(29,35,'Vorderansicht')+text(174,35,'Seitenansicht von links')
  +rect(X(0),Y(input.height),input.width*s,input.height*s)
  +rect(X(door.opening.x0),Y(door.opening.z1),(door.opening.x1-door.opening.x0)*s,(door.opening.z1-door.opening.z0)*s,'hidden')
  +visibleInterior+rect(X(x0),Y(z1),door.width*s,door.height*s,'door')+hiddenInterior+axes
  +(b.issue?'':cutMark(X(0)-9,X(input.width)+15,aY,'A'))
  +caseSide+sideInterior+outline(points,'door')+plinthViews+openingDatum
  +dimV(Y(input.height),Y(0),X(0)-17,X(0),X(0),de(input.height))
  +dimH(X(x0),X(x1),Y(bottom)+6,Y(z0),Y(z0),de(door.width))
  +dimV(Y(z1),Y(z0),X(input.width)+23,X(x1),X(x1),de(door.height))
  +text(29,135,'Draufsicht')
  +rect(X(0),topY(input.depth),input.width*s,input.depth*s)+outline(topDoor,'door')
  +dimH(X(0),X(input.width),185,topY(0),topY(0),de(input.width))
  +dimV(topY(input.depth),topY(0),X(input.width)+9,X(input.width),X(input.width),de(input.depth))
  +(b.issue?text(160,142,'Vorgesehenes Topfband: '+door.hinge.id+' · '+door.hinge.angle+'°'):'')
  +text(160,150,'Türblatt B × H × D: '+[door.width,door.height,door.thickness].map(de).join(' × ')+' mm')
  +text(160,158,'Lichte Öffnung: '+[door.opening.x1-door.opening.x0,door.opening.z1-door.opening.z0].map(de).join(' × ')+' mm')
  +text(160,166,door.tongue?'Falztiefe '+de(door.settings.rabbetDepth)+' mm · Falzluft '+de(door.settings.gap)+' mm':'Fuge je Kante '+de(door.settings.gap)+' mm')
  +text(160,174,'Korpus B × H × T: '+[input.width,input.height,input.depth].map(de).join(' × ')+' mm')
  +(plinth?text(160,182,'Gesamthöhe mit Sockel '+de(plinth.totalHeight)+' mm · Rücksprung '+de(plinth.inset)+' mm'):'');
 return page(title,'Korpus mit '+door.name+' · '+door.hand+' · Gesamtzeichnung · M 1:'+n,body,
  text(12,196,b.issue?(b.zAxes?.length?'Bandachsen eingezeichnet · Bohrmaße unter Anbauteile ergänzen.':'Bandpositionen und Bohrmaße unter Anbauteile prüfen.'):'A–A durch Band B1 · Bohrblätter zeigen die Lage aller Bandachsen.')
  +text(12,201,'Maße in mm · Planungsentwurf · Schnittdarstellung an DIN 919-1 orientiert')
  +(parts.length?line(165,196,175,196,'hidden')+text(178,197,'Verdeckte Kanten der Innenaufteilung'):''));
}

function mountedHardwareSection(X,Y,{center,back,depth,face,plateLine,plateDistance}){
 // Closed schematic profile. Mounting face, cup bore and mounting row use project coordinates.
 const profile=(points,kind='hardware')=>outline(points.map(([x,y])=>[X(x),Y(y)]),kind);
 const rim=17.5,depthWall=.8;
 const cup=profile([
  [center-rim-1.6,back+.4],[center-rim-1.6,back+1.6],[center+rim+1.6,back+1.6],[center+rim+1.6,back+.4],
  [center+rim-.2,back+.4],[center+rim-.2,back-depth+.2],[center-rim+.2,back-depth+.2],
  [center-rim+.2,back+.4]
 ],'hardware');
 const recess=profile([
  [center-rim+depthWall+1,back+1.7],[center-rim+depthWall+1,back-depth+1.2],
  [center+rim-depthWall-1,back-depth+1.2],[center+rim-depthWall-1,back+1.7]
 ],'hardware-cutout');
 const blade=face+8.5+plateDistance;
 const plate=profile([[face,plateLine-15],[face,plateLine+15],[blade-2,plateLine+15],
  [blade,plateLine+12],[blade,plateLine-12],[blade-2,plateLine-15]]);
 const arm=profile([[blade-1,plateLine+9],[blade+8,plateLine+9],[blade+10,plateLine+6],
  [blade+10,plateLine-18],[center+4,back+6],[center+4,back-2],[center-3,back-2],
  [center-3,back+5],[blade+1,plateLine-18],[blade+1,plateLine+5]]);
 const pivots=circle(X(center),Y(back+2.5),1.35)+circle(X(blade+4),Y(plateLine-15),1.2);
 return cup+recess+plate+arm+pivots;
}

function printFooter(door){
 return dimH(182,282,199,200,200,'100 mm Kontrollmaß')
  +text(12,196,'A4 quer · Drucken mit „Tatsächliche Größe“ / 100 %')
  +text(12,201,door.bores.calculated?door.hinge.id+' · Schließlage berechnet · Schwenkweg am Falz offen':
   door.hinge.id+' · '+door.hand+' · Maße in mm');
}

export function cabinetDoorHardwareSheet(door,title){
 const cupX=65.5,cupY=79,screwX=cupX-9.5,top=cupY-22.5,bottom=cupY+22.5;
 const plateX=55,plateY=143;
 const X=v=>202+v,Y=v=>55+v;
 const body=text(17,35,'Türseite · Topfbohrung und Schraubpunkte · M 1:1')
  +circle(cupX,cupY,17.5)+cross(cupX,cupY)+cross(screwX,top)+cross(screwX,bottom)
  +dimH(screwX,cupX,49,top,cupY,'9,5')
  +dimV(top,bottom,37,screwX,screwX,'45')
  +dimH(cupX-17.5,cupX+17.5,113,cupY,cupY,'Ø 35')
  +text(17,123,'Topfbohrtiefe '+de(door.hinge.cupDepth)+' mm')
  +text(17,135,'Korpusseite · Schraubpunkte der Montageplatte · M 1:1')
  +cross(plateX,plateY)+cross(plateX,plateY+32)+line(plateX,plateY+3,plateX,plateY+29,'axis')
  +dimV(plateY,plateY+32,37,plateX,plateX,'32')
  +text(73,154,'Lochreihe ab Korpusvorderkante')
  +text(73,160,'nach gewähltem Falzanschlag')
  +text(160,35,'Topfband mit Montageplatte · schematisch')
  +mountedHardwareSection(X,Y,{center:32,back:0,depth:door.hinge.cupDepth,face:2,plateLine:42,plateDistance:0})
  +line(X(35),Y(-7),254,45,'dim')+text(257,45,'Topf')
  +line(X(17),Y(25),248,82,'dim')+text(251,82,'Bandarm')
  +line(X(7),Y(49),244,108,'dim')+text(247,108,'Montageplatte')
  +text(160,134,'Einbaumaße noch offen')
  +text(160,144,'• Topfmitte bezogen auf Band- bzw. Falzkante')
  +text(160,153,'• Lochreihe ab Korpusvorderkante')
  +text(160,162,'• Distanz der Montageplatte');
 return page(title,'Beschlag und Bohrbild · '+door.hinge.id+' · '+door.name,body,
  text(12,196,'Beschlagmaße in mm · Einbaumaße im projektbezogenen Bohrblatt.')
  +text(12,201,door.hinge.name+' · '+door.hinge.angle+'°')
  +dimH(182,282,199,200,200,'100 mm Kontrollmaß'));
}

export function cabinetDoorDrillSheets(input,door,title){
 const b=door.bores;
 if(b.issue)return [];
 const right=door.settings.hingeSide==='right',sign=right?1:-1;
 const edge=right?26:113,tx=v=>edge+sign*v;
 const cupX=tx(b.cupCenter),screwX=tx(b.screw);
 const left=Math.min(edge,tx(Math.min(76,door.width))),rightEdge=Math.max(edge,tx(Math.min(76,door.width)));
 const first=65,last=140,half=26;
 const point=(x,y,pilot)=>cross(x,y)+(pilot?circle(x,y,pilot.diameter/2):'');
 const pilotLabel=pilot=>pilot?'Vorbohrung Ø '+de(pilot.diameter)+' · Tiefe '+de(pilot.depth)+' mm':'Schraubpunkte · Vorbohrung nach Schraube und Werkstoff';
 const strip=(y,top)=>{
  const distance=top?b.fromTop[0]:b.fromBottom.at(-1),dir=top?-1:1;
  const shortened=distance>32;
  const datum=y+dir*Math.min(distance,32),trim=y+dir*half;
  const [a,c]=top?[datum,y+half]:[y-half,datum];
  const drawEdge=top?a:c;
  return line(left,a,left,c)+line(rightEdge,a,rightEdge,c)
   +line(left,drawEdge,rightEdge,drawEdge)+breakH(left,rightEdge,y-dir*half)
   +(shortened?breakH(left,rightEdge,trim):'')
   +circle(cupX,y,17.5)+cross(cupX,y)+point(screwX,y-22.5,b.doorPilot)+point(screwX,y+22.5,b.doorPilot)
   +datumDimension(datum,y,left-12,left,distance,shortened?trim:null)
   +text(left+2,datum+(top?-1:4),top?'Türkante oben':'Türkante unten')
   +text(130,y+1,top?'B1 (oben)':'B'+b.zAxes.length+' (unten)');
 };
 let view=text(135,32,'Türinnenseite · Maß bis Topfmitte ab fertiger Bandkante '+(right?'links':'rechts'))
  +strip(first,true)+strip(last,false)
  +dimH(edge,cupX,29,39,39,de(b.cupCenter))
  +dimH(edge,screwX,99,91,91,de(b.screw))
  +dimV(first-22.5,first+22.5,rightEdge+11,screwX,screwX,'45')
  +cutMark(left-5,rightEdge+7,first,'A');
 if(door.tongue){
  const inset=right?door.outer[1]-door.inner[1]:door.inner[0]-door.outer[0];
  const falz=tx(inset);
  view+=line(falz,39,falz,91,'hidden')+line(falz,114,falz,166,'hidden')
   +text(162,158,'Topfmitte ab Falzkante '+de(b.cupCenter-inset)+' mm');
 }
 const tableX=162;
 const cols=[tableX,tableX+12,tableX+39,tableX+67,tableX+94];
 view+=text(tableX,39,'Bandachsen und Schraubpunkte ab fertiger Türkante')
  +['Band','Topf ab oben','Topf ab unten','Schr. 1 ab oben','Schr. 2 ab oben'].map((v,i)=>text(cols[i],49,v)).join('')
  +line(tableX,52,280,52,'dim');
 b.fromTop.forEach((v,i)=>{
  view+=['B'+(i+1),de(v),de(b.fromBottom[i]),de(v-b.spacing/2),de(v+b.spacing/2)].map((val,j)=>text(cols[j],59+i*6,val)).join('');
 });
 view+=text(tableX,114,'Topfmitte ab Bandkante '+de(b.cupCenter)+' mm')
  +text(tableX,123,'Topf Ø 35 · Bohrtiefe '+de(door.hinge.cupDepth)+' mm · siehe A–A')
  +text(tableX,132,'K / TB = '+de(b.cupCenter-17.5-(b.topfReferenceOffset??0))+' mm ab '+(door.hinge.falzBlum?'Falzkante':'fertiger Bandkante'))
  +text(tableX,141,pilotLabel(b.doorPilot))
  +text(tableX,150,'Achsabstand der Bänder '+de(b.pitch)+' mm')
  +(b.zAxes.length>2?text(tableX,168,'Zwischenbänder nach Maßtabelle anreißen.'):'');
 const drill=page(title,'Bohrblatt 1 · Türinnenseite · M 1:1 (Ausschnitte mit Unterbrechungen)',view,printFooter(door));

 // Section A–A is taken through the upper cup axis, looking down.
 const X=v=>85+(right?-1:1)*v,Y=v=>64+v;
 const core=door.tongue?(right?door.outer[1]-door.inner[1]:door.inner[0]-door.outer[0]):0;
 const stop=Math.min(door.width,b.cupCenter+25);
 const front=input.depth-door.yFront,lip=input.depth-door.yBack,back=door.tongue?input.depth-door.tongue[1]:lip;
 const to=b.cupCenter+17.5,from=b.cupCenter-17.5,depth=door.hinge.cupDepth;
 const coords=[[0,front],...zigV(stop,front,back),[to,back],[to,back-depth],[from,back-depth],[from,back],[core,back],[core,lip],[0,lip]];
 const wall=b.support.end-b.support.start;
 const face=b.endFromEdge;
 const sideStart=Math.min(X(face-wall),X(face));
 const sideEnd=Math.max(X(face-wall),X(face));
 const sideLimit=Math.max(56,b.plateLine+16);
 const side=outline([[sideStart,Y(0)],[sideEnd,Y(0)],...zigH(sideEnd,sideStart,Y(sideLimit))],'section-wood');
 const leaf=outline(coords.map(([x,y])=>[X(x),Y(y)]),'section-door');
 const ax=X(b.cupCenter);
 let section=text(16,35,'Horizontalschnitt A–A · Band B1')
  +side+leaf+mountedHardwareSection(X,Y,{center:b.cupCenter,back,depth,face,plateLine:b.plateLine,plateDistance:b.plateDistance})
  +line(ax,Y(front)-4,ax,Y(back)+5,'axis')
  +dimH(X(from),X(to),Y(front)-7,Y(back-depth),Y(back-depth),'Ø 35')
  +dimV(Y(back-depth),Y(back),Math.max(X(0),X(stop))+10,X(to),X(to),de(depth))
  +dimH(sideStart,sideEnd,Y(sideLimit)+8,Y(sideLimit),Y(sideLimit),de(wall))
  +dimV(Y(0),Y(b.plateLine),sideStart-11,sideStart,sideStart,de(b.plateLine))
  +text(16,158,'Beschlag '+door.hinge.id+' · Platte '+b.plateId)
  +text(16,165,'Topfabstand '+de(b.cupCenter-17.5-(b.topfReferenceOffset??0))+' mm · Türdicke '+de(door.thickness)+' mm')
  +text(16,172,door.tongue?'Falztiefe '+de(door.settings.rabbetDepth)+' mm · Falzluft '+de(door.settings.gap)+' mm':'Fuge '+de(door.settings.gap)+' mm · Türlage zur Korpusfront '+de(Math.abs(lip))+' mm')
  +text(16,179,'Beschlagkontur schematisch · Bohrmaße beziehen sich auf das Werkstück.');
 const frontEdge=243,rowX=frontEdge-b.plateLine;
 const boardX=Math.min(168,rowX-7);
 const sideStrip=(y,i)=>{
  const top=y-23,bottom=y+23;
  return line(boardX,top,boardX,bottom)+line(frontEdge,top,frontEdge,bottom)
   +breakH(boardX,frontEdge,top)+breakH(boardX,frontEdge,bottom)
   +rect(rowX-4,y-20,8,40,'plate-symbol')
   +point(rowX,y-16,b.sidePilot)+point(rowX,y+16,b.sidePilot)+line(rowX-4,y,rowX+4,y,'axis')
   +text(frontEdge-2,y+5,'B'+i,'end');
 };
 const wallX=265,wallEnd=wallX+Math.min(wall,20);
 const crossSection=(y)=>{
  const y0=y-23,y1=y+23;
  const r=(b.sidePilot?.diameter??0)/2,dep=b.sidePilot?.depth??0;
  const wallEdge=wall>20?zigV(wallEnd,y0,y1):[[wallEnd,y0],[wallEnd,y1]];
  const points=[...zigH(wallX,wallEnd,y0).slice(0,-1),...wallEdge,...zigH(wallEnd,wallX,y1).slice(1)];
  for(const z of [y+16,y-16])if(r)points.push([wallX,z+r],[Math.min(wallX+dep,wallEnd),z+r],[Math.min(wallX+dep,wallEnd),z-r],[wallX,z-r]);
  return outline(points,'section-wood')+line(wallX-3,y-16,wallEnd+1,y-16,'axis')+line(wallX-3,y+16,wallEnd+1,y+16,'axis');
 };
 const plateDatum=(y,value,upper)=>{
  const dir=(upper?-1:1)*Math.sign(value||1),distance=Math.abs(value);
  const shortened=distance>26;
  const datum=y+dir*Math.min(distance,26);
  const trim=y+dir*21;
  const labelY=datum-2;
  return line(frontEdge-16,datum,frontEdge+6,datum,'hidden')
   +datumDimension(datum,y,frontEdge+15,frontEdge,value,shortened?trim:null)
   +text(rowX-5,labelY,upper?'Innenkante oben':'Innenkante unten','end');
 };
 const middle=!['left','right'].includes(b.support.id);
 const sideName=middle?'Mittelwand':door.settings.hingeSide==='left'?'Linke Korpusseite':'Rechte Korpusseite';
 section+=text(156,34,sideName+' · von innen')+text(wallX,34,'Schnitt B–B')
  +sideStrip(68,1)+sideStrip(119,b.zAxes.length)+crossSection(68)+crossSection(119)
  +line(rowX,45,rowX,91,'cut')+line(rowX,96,rowX,142,'cut')
  +text(rowX+2,46,'B')+text(rowX+2,144,'B')
  +path(`M ${rowX-5} 49 h 4 l -1.5 -1.2 m 1.5 1.2 l -1.5 1.2 M ${rowX-5} 140 h 4 l -1.5 -1.2 m 1.5 1.2 l -1.5 1.2`,'dim')
  +dimH(rowX,frontEdge,38,44,44,de(b.plateLine))
  +dimV(68-16,68+16,boardX-4,rowX,rowX,'32')
  +line(frontEdge,87,frontEdge-5,94,'dim')+text(frontEdge-7,95,'Vorderkante','end')
  +text(156,29,'Grau: Montageplatte · Kreuze: Schraubpunkte')
  +plateDatum(68,b.openingPositions[0].fromUpper,true)
  +plateDatum(119,b.openingPositions.at(-1).fromLower,false);
 const colsPlate=[155,171,200,231];
 let table=text(155,149,'Bandachsen und Schrauben · Bezug: Innenkanten der Öffnung')
  +['Band','Achse ab oben','Achse ab unten','Schrauben ab oben'].map((v,i)=>text(colsPlate[i],154,v)).join('')
  +line(155,155,289,155,'dim');
 b.openingPositions.forEach((v,i)=>{
  const row=['B'+(i+1),de(v.fromUpper),de(v.fromLower),de(v.upperScrew)+' / '+de(v.lowerScrew)];
  table+=row.map((value,j)=>text(colsPlate[j],159+i*3.8,value)).join('');
 });
 section+='<g class="compact">'+table+'</g>';
 const note=pilotLabel(b.sidePilot);
 section+=text(16,184,b.sidePilot?note:'Schraubpunkte: Vorbohrung nach Schraube und Werkstoff.');
 const mounting=page(title,'Bohrblatt 2 · Schnitte A–A / B–B und Montageplatte · M 1:1',section,printFooter(door));
 return [drill,mounting];
}
