export const FRAME_MEMBER_NAMES = Object.freeze({traverse:'Traverse',sprosse:'Sprosse',steg:'Steg'});
export const FRAME_MEMBER_LIMIT = 8;

const number = value => String(value??'').trim() ? Number(String(value).replace(',','.')) : NaN;
const mm = value => value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function memberSpan(params,direction) {
 return direction==='vertical'
  ? number(params.width)-2*number(params.verticalWidth)
  : number(params.height)-2*number(params.horizontalWidth);
}

export function frameMemberAxis(params,member) {
 if(String(member.axis??'').trim())return number(member.axis);
 const fraction=member.axisFraction??0.5;
 return memberSpan(params,member.direction)*fraction;
}

export function addFrameMembers(params,kind,count) {
 const members=Array.isArray(params.members)?params.members:[];
 if(!Object.hasOwn(FRAME_MEMBER_NAMES,kind)||!Number.isInteger(count)||count<1||members.length+count>FRAME_MEMBER_LIMIT)
  throw new Error('Anzahl der Rahmenerweiterungen prüfen.');
 const direction=kind==='sprosse'?'vertical':'horizontal';
 const span=memberSpan(params,direction);
 // Keep existing parts in place. Distribute new axes in the free intervals.
 const occupied=[];
 for(const member of members){
  if(member?.direction!==direction)continue;
  const hasSpan=Number.isFinite(span)&&span>0;
  const automatic=!String(member.axis??'').trim();
  const axis=hasSpan?frameMemberAxis(params,member)/span:automatic?member.axisFraction??0.5:NaN;
  const width=number(member.width);
  const halfWidth=hasSpan&&width>0?width/(2*span):0;
  if(axis>0&&axis<1)occupied.push([Math.max(0,axis-halfWidth),Math.min(1,axis+halfWidth)]);
 }
 occupied.sort((a,b)=>a[0]-b[0]);
 const gaps=[];
 let edge=0;
 for(const [start,end] of occupied){
  if(start>edge)gaps.push({start:edge,end:start,count:0});
  edge=Math.max(end,edge);
 }
 if(edge<1)gaps.push({start:edge,end:1,count:0});
 if(!gaps.length)throw new Error('Für weitere Bauteile ist in dieser Ausrichtung kein Platz.');
 for(let i=0;i<count;i++){
  const gap=gaps.reduce((best,candidate)=>
   (candidate.end-candidate.start)/(candidate.count+2)>(best.end-best.start)/(best.count+2)?candidate:best);
  gap.count++;
 }
 const added=gaps.flatMap(({start,end,count})=>Array.from({length:count},(_,i)=>({
  kind,direction,joint:'butt',axis:'',width:'',thickness:'',axisFraction:start+(end-start)*(i+1)/(count+1)
 })));
 return {...params,members:[...members,...added]};
}

export function frameMemberModel(params,profile,profileInterval) {
 const members=[],pending=[];
 const inputs=params.members||[];
 if(!Array.isArray(inputs))return {members,pending:['Die Liste der Rahmenerweiterungen ist ungültig.']};
 if(inputs.length>FRAME_MEMBER_LIMIT)pending.push('Höchstens '+FRAME_MEMBER_LIMIT+' Rahmenerweiterungen eintragen.');
 const {width:W,height:H,verticalWidth:V,horizontalWidth:B,thickness:D}=params;
 if(![W,H,V,B,D].every(v=>Number.isFinite(v)&&v>0)||W<=2*V||H<=2*B)return {members,pending};
 for(const [index,input] of inputs.slice(0,FRAME_MEMBER_LIMIT).entries()) {
  const name=Object.hasOwn(FRAME_MEMBER_NAMES,input?.kind)?FRAME_MEMBER_NAMES[input.kind]:null;
  const mark='E'+(index+1), label=(name||'Erweiterung')+' '+mark;
  const reject=reason=>pending.push(label+' · '+reason);
  if(!name||!['horizontal','vertical'].includes(input.direction)||input.kind==='traverse'&&input.direction!=='horizontal'){
   reject('Bauteilart und Ausrichtung prüfen.');
   continue;
  }
  const horizontal=input.direction==='horizontal';
  const innerSpan=horizontal?H-2*B:W-2*V;
  const width=number(input.width);
  const thickness=String(input.thickness??'').trim()?number(input.thickness):D;
  const axis=frameMemberAxis(params,input);
  const start=axis-width/2, end=axis+width/2;
  if(!(width>0&&thickness>0&&thickness<=D&&start>0&&end<innerSpan)){
   reject('Breite, Achslage und Dicke prüfen. Das Bauteil muss innerhalb der lichten Öffnung und der Rahmendicke liegen.');
   continue;
  }
  const joint=input.joint||'butt', tenon=joint==='tenon'?number(input.tenonDepth):0;
  if(!['butt','tenon'].includes(joint)||joint==='tenon'&&!(tenon>0&&tenon<(horizontal?V:B))){
   reject('Zapfenlänge je Ende eingeben. Sie muss kleiner als die Breite des aufnehmenden Frieses sein.');
   continue;
  }
  if(tenon&&profile&&profileInterval&&profileInterval[0]<2*thickness/3&&profileInterval[1]>thickness/3){
   reject('Der Zapfen liegt im Bereich von Nut oder Falz. Anschluss ändern.');
   continue;
  }
  const x=horizontal?V:V+start, y=horizontal?B+start:B;
  const length=horizontal?W-2*V:H-2*B;
  const w=horizontal?length:width, h=horizontal?width:length;
  const intersecting=members.filter(m=>x<m.x+m.w&&x+w>m.x&&y<m.y+m.h&&y+h>m.y);
  if(intersecting.some(m=>m.horizontal===horizontal||Math.abs(m.thickness-thickness)>1e-7)){
   reject('Überlagerung prüfen. Sich kreuzende Teile brauchen für die halbseitige Überplattung dieselbe Dicke.');
   continue;
  }
  const member={mark,label,horizontal,axis,x,y,w,h,length,width,thickness,tenon,notches:[]};
  for(const other of intersecting){
   // Waagerechtes Teil bleibt vorne, senkrechtes Teil hinten.
   member.notches.push({start:horizontal?other.x-x:other.y-y,width:other.width,other:other.mark});
   other.notches.push({start:horizontal?y-other.y:x-other.x,width,other:mark});
  }
  members.push(member);
 }
 return {members,pending};
}

export function frameMemberPart(member,material) {
 const {mark,label,length,width,thickness,tenon,notches}=member;
 return {id:mark,name:label,quantity:1,length:length+2*tenon,width,thickness,material,
  note:[tenon?'Schultermaß '+mm(length)+' mm, Zapfen je '+mm(tenon)+' mm.':'Stumpf zwischen den Friesen.',
   notches.length?'Halbseitig überplattet mit '+notches.map(n=>n.other).join(', ')+'.':''].filter(Boolean).join(' ')};
}

export function frameMemberSolids(members,frameThickness) {
 return members.map(m=>{
  const {x,y,w,h,thickness,horizontal,length,notches}=m;
  const top=frameThickness,bottom=top-thickness,mid=top-thickness/2;
  const body=(start,end)=>horizontal?[x+start,y,x+end,y+h]:[x,y+start,x+w,y+end];
  const polygon=([a,b,c,d])=>[[a,b],[c,b],[c,d],[a,d]];
  const ends=notches.slice().sort((a,b)=>a.start-b.start);
  const cut=[];
  let cursor=0;
  for(const notch of ends){
   if(notch.start>cursor)cut.push(polygon(body(cursor,notch.start)));
   cursor=notch.start+notch.width;
  }
  if(cursor<length)cut.push(polygon(body(cursor,length)));
  const full=[polygon(body(0,length))];
  const layers=ends.length
   ? [{low:bottom,high:mid,cells:horizontal?cut:full},{low:mid,high:top,cells:horizontal?full:cut}]
   : [{low:bottom,high:top,cells:full}];
  // The tenons are fully enclosed in the assembled frame, so the preview shows the shoulder.
  return {id:m.mark,origin:[0,0,0],previewColor:[214,177,128],solid:{axis:'Z',uvAxes:['X','Y'],layers}};
 });
}

export function frameMemberSheet(members,{title,status,page,total}) {
 const line=(y,cells)=>cells.map(([x,value])=>`<text x="${x}" y="${y}">${escape(value)}</text>`).join('');
 const rows=members.map((m,i)=>{
  const y=49+i*26;
  const data=line(y,[[12,m.label],[48,(m.horizontal?'von unten ':'von links ')+mm(m.axis)],[105,[m.length+2*m.tenon,m.width,m.thickness].map(mm).join(' × ')],[163,m.tenon?'Zapfen':'stumpf']]);
  const joint=m.tenon?'Schultermaß '+mm(m.length)+' · Zapfen an beiden Enden '+mm(m.tenon)+' lang, '+mm(m.thickness/3)+' dick, mittig und über die volle Bauteilbreite.':'Schultermaß entspricht dem Zuschnitt.';
  const notches=m.notches.slice().sort((a,b)=>a.start-b.start);
  const notes=notches.length?'Überplattung '+(m.horizontal?'von hinten':'von vorne')+' · Tiefe '+mm(m.thickness/2)+' · Bezug ab '+(m.horizontal?'linker':'unterer')+' Schulter.':'';
  const locations=notches.map(n=>n.other+': '+mm(n.start)+' / '+mm(n.width));
  const laps=notes?line(y+10,[[12,notes]])+line(y+15,[[12,'Beginn / Breite: '+locations.slice(0,4).join('  ·  ')]])
   +(locations.length>4?line(y+19,[[12,locations.slice(4).join('  ·  ')]]) : ''):'';
  return data+line(y+5,[[12,joint]])+laps+`<path d="M12 ${y+22}H198"/>`;
 }).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" role="img" aria-label="Rahmenerweiterungen mit Lage und Zuschnittmaßen"><style>text{font:3mm Arial,sans-serif;fill:#25372e}path,rect{fill:none;stroke:#56655c;stroke-width:.2}</style><rect x="7" y="6" width="196" height="285"/>${line(15,[[12,title]])}${line(23,[[12,'Rahmenerweiterungen · Maße in mm']])}${line(31,[[12,'Achslage ab lichter Innenkante. Die Kennzeichen E1, E2 usw. stehen in der Vorderansicht.']])}${line(41,[[12,'Bauteil'],[48,'Achslage'],[105,'Zuschnitt L × B × D'],[163,'Anschluss']])}${rows}${line(282,[[12,status+' · '+page+'/'+total]])}</svg>`;
}
