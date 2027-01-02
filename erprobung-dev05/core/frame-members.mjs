import {requireDenominator} from './drawing-scales.mjs?v=massstabsreihe';
export const FRAME_MEMBER_NAMES = Object.freeze({traverse:'Traverse',sprosse:'Sprosse',steg:'Steg'});
export const FRAME_MEMBER_LIMIT = 8;

const number = value => String(value??'').trim() ? Number(String(value).replace(',','.')) : NaN;
const mm = value => value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function memberSpan(params,direction) {
 return direction==='vertical'
  ? number(params.width)-2*number(params.verticalWidth)
  : number(params.height)-2*number(params.horizontalWidth)-(number(params.bottomClearance)||0)-(number(params.topRecess)||0);
}

function fixedAxis(params,member) {
 if(String(member.axis??'').trim())return number(member.axis);
 return memberSpan(params,member.direction)*(member.axisFraction??0.5);
}

export function frameMemberAxes(params) {
 const members=Array.isArray(params.members)?params.members:[];
 const axes=members.map(member=>!member?NaN:fixedAxis(params,member));
 for(const direction of ['horizontal','vertical']){
  const span=memberSpan(params,direction);
  if(!(span>0))continue;
  const fixed=[],automatic=[];
  members.forEach((member,index)=>{
   if(member?.direction!==direction)return;
   const width=number(member.width)>0?number(member.width):0;
   if(member.autoSpace&&!String(member.axis??'').trim())automatic.push({index,width});
   else if(axes[index]>0&&axes[index]<span)fixed.push([axes[index]-width/2,axes[index]+width/2]);
  });
  fixed.sort((a,b)=>a[0]-b[0]);
  const gaps=[];
  let edge=0;
  for(const [start,end] of fixed){
   if(start>edge)gaps.push({start,end:start,items:[],used:0});
   edge=Math.max(end,edge);
  }
  if(span>edge)gaps.push({start:edge,end:span,items:[],used:0});
  for(const item of automatic){
   const score=gap=>(gap.end-gap.start-gap.used-item.width)/(gap.items.length+2);
   const gap=gaps.reduce((best,candidate)=>!best||score(candidate)>score(best)?candidate:best,null);
   if(!gap||score(gap)<=0){axes[item.index]=NaN;continue;}
   gap.items.push(item);
   gap.used+=item.width;
  }
  for(const gap of gaps){
   const clear=(gap.end-gap.start-gap.used)/(gap.items.length+1);
   let start=gap.start+clear;
   for(const {index,width} of gap.items){
    axes[index]=start+width/2;
    start+=width+clear;
   }
  }
 }
 return axes;
}

const jointFields={butt:[],tenon:['tenonDepth'],dowel:['dowelDiameter','dowelLength'],biscuit:['biscuitSize']};

export function sharedFrameMemberJoint(members){
 if(!members.length)return {joint:'butt'};
 const joint=members[0]?.joint??'butt',keys=jointFields[joint]??[];
 if(!members.every(m=>(m?.joint??'butt')===joint&&keys.every(key=>
  String(m?.[key]??'')===String(members[0]?.[key]??'')
 )))return null;
 return {joint,...Object.fromEntries(keys.map(key=>[key,members[0]?.[key]??'']))};
}

export function addFrameMembers(params,kind,count) {
 const members=Array.isArray(params.members)?params.members:[];
 if(!Object.hasOwn(FRAME_MEMBER_NAMES,kind)||!Number.isInteger(count)||count<1||members.length+count>FRAME_MEMBER_LIMIT)
  throw new Error('Anzahl der Rahmenerweiterungen prüfen.');
 const same=members.filter(member=>member?.kind===kind);
 const shared=key=>same.length&&same.every(m=>String(m[key]??'')===String(same[0][key]??''))?same[0][key]??'':'';
 const direction=kind==='sprosse'?'vertical':'horizontal';
 const connection=sharedFrameMemberJoint(members)??{joint:'butt'};
 const added=Array.from({length:count},()=>({
  kind,direction,axis:'',width:shared('width'),thickness:shared('thickness'),autoSpace:true,
  ...connection
 }));
 return {...params,members:[...members,...added]};
}

function roundDowel(input) {
 const diameter=number(input.dowelDiameter),length=number(input.dowelLength);
 return {diameter,length,depth:length>0?length/2+2:NaN,slot:diameter,height:diameter,
  item:'Rundholzdübel',spec:'Ø '+mm(diameter)+' × '+mm(length)+' mm'};
}

function connectorFits(connector,width,thickness,receiving,profileInterval) {
 const {height,slot,depth}=connector;
 const center=thickness/2;
 return height>0&&height<thickness&&slot>0&&slot<width&&depth>0&&depth<receiving
  &&!(profileInterval&&profileInterval[0]<center+height/2&&profileInterval[1]>center-height/2);
}

export function frameMemberModel(params,profile,profileInterval,biscuitProfile=()=>null) {
 const members=[],pending=[],bores=[],purchased=[];
 const axes=frameMemberAxes(params);
 const crossing=params.memberCrossing||{};
 const splitCrossings=['horizontal','vertical'].includes(crossing.through);
 const crossDowel=roundDowel(crossing);
 const inputs=params.members||[];
 if(!Array.isArray(inputs))return {members,bores,purchased,pending:['Die Liste der Rahmenerweiterungen ist ungültig.']};
 if(inputs.length>FRAME_MEMBER_LIMIT)pending.push('Höchstens '+FRAME_MEMBER_LIMIT+' Rahmenerweiterungen eintragen.');
 const {width:W,verticalWidth:V,horizontalWidth:B,thickness:D}=params;
 const opening=memberSpan(params,'horizontal'),lower=B+(number(params.bottomClearance)||0);
 if(![W,V,B,D].every(v=>Number.isFinite(v)&&v>0)||W<=2*V||!(opening>0))return {members,bores,purchased,pending};
 for(const [index,input] of inputs.slice(0,FRAME_MEMBER_LIMIT).entries()) {
  const name=Object.hasOwn(FRAME_MEMBER_NAMES,input?.kind)?FRAME_MEMBER_NAMES[input.kind]:null;
  const mark='E'+(index+1), label=(name||'Erweiterung')+' '+mark;
  const reject=reason=>pending.push(label+' · '+reason);
  if(!name||!['horizontal','vertical'].includes(input.direction)||input.kind==='traverse'&&input.direction!=='horizontal'){
   reject('Bauteilart und Ausrichtung prüfen.');
   continue;
  }
  const horizontal=input.direction==='horizontal';
  const innerSpan=horizontal?opening:W-2*V;
  const width=number(input.width);
  const thickness=String(input.thickness??'').trim()?number(input.thickness):D;
  const axis=axes[index];
  const start=axis-width/2, end=axis+width/2;
  if(!(width>0&&thickness>0&&thickness<=D&&start>0&&end<innerSpan)){
   reject('Breite, Achslage und Dicke prüfen. Das Bauteil muss innerhalb der lichten Öffnung und der Rahmendicke liegen.');
   continue;
  }
  const joint=input.joint||'butt', tenon=joint==='tenon'?number(input.tenonDepth):0;
  if(!['butt','tenon','dowel','biscuit'].includes(joint)||joint==='tenon'&&!(tenon>0&&tenon<(horizontal?V:B))){
   reject('Zapfenlänge je Ende eingeben. Sie muss kleiner als die Breite des aufnehmenden Frieses sein.');
   continue;
  }
  if(tenon&&profile&&profileInterval&&profileInterval[0]<2*thickness/3&&profileInterval[1]>thickness/3){
   reject('Der Zapfen liegt im Bereich von Nut oder Falz. Anschluss ändern.');
   continue;
  }
  const connector=joint==='dowel'?roundDowel(input):joint==='biscuit'?(()=>{
   const p=biscuitProfile(input.biscuitSize);
   return p&&{item:'Flachdübel Größe '+input.biscuitSize,spec:mm(p.length)+' × '+mm(p.width)+' × 4 mm',
    depth:p.cutDepth,slot:p.slotLength,height:p.thickness};
  })():null;
  if((joint==='dowel'||joint==='biscuit')&&(!connector||!connectorFits(connector,width,thickness,horizontal?V:B,profileInterval))){
   reject('Verbinder prüfen. Die Bearbeitung muss in Holzbreite, Dicke und Anschlusstiefe passen und Profilen ausweichen.');
   continue;
  }
  const x=horizontal?V:V+start, y=horizontal?lower+start:lower;
  const length=horizontal?W-2*V:opening;
  if(connector&&2*connector.depth>=length){
   reject('Die gegenüberliegenden Bearbeitungen passen nicht in das Bauteil.');
   continue;
  }
  const w=horizontal?length:width, h=horizontal?width:length;
  const intersecting=members.filter(m=>x<m.x+m.w&&x+w>m.x&&y<m.y+m.h&&y+h>m.y);
  if(intersecting.some(m=>m.horizontal===horizontal||!splitCrossings&&Math.abs(m.thickness-thickness)>1e-7)){
   reject('Überlagerung prüfen. Sich kreuzende Teile brauchen für die halbseitige Überplattung dieselbe Dicke.');
   continue;
  }
  const member={mark,label,horizontal,axis,x,y,w,h,length,width,thickness,tenon,joint,connector,notches:[],splits:[]};
  if(connector){
   purchased.push({...connector,quantity:2});
   const center=horizontal?y+h/2:x+w/2;
   for(const face of horizontal?[x,x+w]:[y,y+h])bores.push({horizontal,face,center,connector});
  }
  for(const other of intersecting){
   if(splitCrossings){
    const through=member.horizontal===(crossing.through==='horizontal')?member:other;
    const divided=through===member?other:member;
    const start=divided.horizontal?through.x-divided.x:through.y-divided.y;
    divided.splits.push({start,width:through.width,other:through.mark});
    const depthCenter=Math.min(divided.thickness,through.thickness)/2;
    if(!connectorFits(crossDowel,divided.width,depthCenter*2,through.width/2,profileInterval)){
     pending.push(divided.label+' / '+through.label+' · Bohrungen passen nicht. Durchmesser, Länge und Falz prüfen.');
     continue;
    }
    const center=divided.horizontal?divided.y+divided.h/2:divided.x+divided.w/2;
    const face=divided.horizontal?through.x:through.y;
    for(const offset of [0,through.width])bores.push({horizontal:divided.horizontal,face:face+offset,center,connector:crossDowel});
    purchased.push({...crossDowel,quantity:2});
    continue;
   }
   // Waagerechtes Teil bleibt vorne, senkrechtes Teil hinten.
   member.notches.push({start:horizontal?other.x-x:other.y-y,width:other.width,other:other.mark});
   other.notches.push({start:horizontal?y-other.y:x-other.x,width,other:mark});
  }
  members.push(member);
 }
 for(const m of members){
  if(!m.splits.length)continue;
  for(const piece of frameMemberPieces(m)){
   const innerEnds=Number(!piece.outerStart)+Number(!piece.outerEnd);
   const required=innerEnds*crossDowel.depth+(2-innerEnds)*(m.connector?.depth||0);
   if(piece.length<=required)pending.push(piece.label+' · Das Teilstück ist für die gegenüberliegenden Bohrungen zu kurz.');
  }
 }
 const grouped=new Map();
 for(const item of purchased){
  const key=item.item+item.spec;
  const previous=grouped.get(key);
  grouped.set(key,{...item,quantity:item.quantity+(previous?.quantity||0)});
 }
 return {members,bores,purchased:[...grouped.values()],pending,validCrossing:splitCrossings&&!pending.length?crossing:null};
}

export function frameMemberPieces(member) {
 if(!member.splits?.length)return [{...member,outerStart:true,outerEnd:true}];
 const ranges=[];
 let start=0;
 for(const split of [...member.splits].sort((a,b)=>a.start-b.start)){
  ranges.push([start,split.start]);
  start=split.start+split.width;
 }
 ranges.push([start,member.length]);
 return ranges.map(([start,end],i)=>{
  const length=end-start,mark=member.mark+String.fromCharCode(97+i);
  return {...member,mark,label:member.label+String.fromCharCode(97+i),length,
   x:member.x+(member.horizontal?start:0),y:member.y+(member.horizontal?0:start),
   w:member.horizontal?length:member.w,h:member.horizontal?member.h:length,
   outerStart:i===0,outerEnd:i===ranges.length-1};
 });
}

export function frameMemberPart(member,material) {
 const {mark,label,length,width,thickness,tenon,notches,outerStart,outerEnd}=member;
 const ends=Number(outerStart!==false)+Number(outerEnd!==false);
 return {id:mark,name:label,quantity:1,length:length+ends*tenon,width,thickness,material,
  note:[tenon&&ends?'Schultermaß '+mm(length)+' mm, '+ends+' × Zapfen je '+mm(tenon)+' mm.':
   member.connector&&ends?'Friesanschluss: '+member.connector.item+'.':'Stumpfer Anschluss.',
   ends<2?'Runddübel an der Kreuzung.':'',
   notches.length?'Halbseitig überplattet mit '+notches.map(n=>n.other).join(', ')+'.':''].filter(Boolean).join(' ')};
}

export function frameMemberSolids(members,frameThickness) {
 return members.flatMap(frameMemberPieces).map(m=>{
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

export function frameMemberSheets(members,{title,page,total,crossing}) {
 const groups=new Map();
 for(const piece of members.flatMap(frameMemberPieces)){
  const notches=piece.notches.map(({start,width})=>[start,width]).sort((a,b)=>a[0]-b[0]);
  const joint=piece.outerStart||piece.outerEnd?[piece.joint,piece.tenon,piece.connector]:null;
  const key=JSON.stringify([piece.length,piece.width,piece.thickness,piece.outerStart,piece.outerEnd,joint,
   notches.length?piece.horizontal:null,notches]);
  if(!groups.has(key))groups.set(key,{piece,notches,marks:[]});
  groups.get(key).marks.push(piece.mark);
 }
 const rows=[...groups.values()],perPage=4,pages=Math.ceil(rows.length/perPage);
 const line=(y,cells)=>cells.map(([x,value])=>`<text x="${x}" y="${y}">${escape(value)}</text>`).join('');
 const chunks=values=>Array.from({length:Math.ceil(values.length/7)},(_,i)=>values.slice(i*7,i*7+7));
 return Array.from({length:pages},(_,i)=>{
  let body=rows.slice(i*perPage,i*perPage+perPage).map(({piece:m,notches,marks},index)=>{
   const y=77+index*43,stock=frameMemberPart(m);
   const sets=chunks(marks);
   const data=line(y,[[12,marks[0]],
    [118,'Gilt für '+sets[0].join(', ') ]])+sets.slice(1).map((set,i)=>line(y+4+i*4,[[118,set.join(', ') ]])).join('');
   const $=value=>Number(value.toFixed(3));
   const denominator=requireDenominator(Math.max(stock.length/92,m.width/6));
   const scale=1/denominator;
   const x=12,y0=y+8,w=m.length*scale,h=m.width*scale,t=m.tenon*scale;
   const start=m.outerStart?t:0,end=m.outerEnd?t:0;
   const X=x+start,Y=y0+h;
   let diagram=`<path data-representative="${marks[0]}" d="M${$(X)},${y0} H${$(X+w)}`+
    (end?` v${$(h/3)} h${$(end)} v${$(h/3)} h${$(-end)} v${$(h/3)}`:` V${$(Y)}`)+
    ` H${$(X)}`+(start?` v${$(-h/3)} h${$(-start)} v${$(-h/3)} h${$(start)} v${$(-h/3)}`:'')+' Z"/>';
   for(const [start,width] of notches)diagram+=`<rect x="${$(X+start*scale)}" y="${y0}" width="${$(width*scale)}" height="${$(h)}" stroke-dasharray="1 1"/>`;
   const ends=[m.outerStart,m.outerEnd].map(outer=>outer?(m.tenon?'Zapfen':m.connector?m.connector.item:'stumpf'):'Runddübel an Kreuzung');
   const connection=(ends[0]===ends[1]?'Beide Enden: '+ends[0]:'Anfang: '+ends[0]+' · Ende: '+ends[1])+
    (m.tenon&&(m.outerStart||m.outerEnd)?' · Zapfen '+mm(m.tenon)+' lang, '+mm(m.thickness/3)+' dick, mittig.':'');
   const drill=m.connector&&(m.outerStart||m.outerEnd)?line(y+24,[[12,m.connector.spec+' · Bearbeitungstiefe '+mm(m.connector.depth)+' mm je Teil, mittig.']]):'';
   const lap=notches.length?line(y+29,[[12,'Überplattung '+(m.horizontal?'von hinten':'von vorne')+' · Tiefe '+mm(m.thickness/2)+' · Beginn / Breite ab Anfang:']])+
    line(y+34,[[12,notches.map(([start,width])=>mm(start)+' / '+mm(width)).join('  ·  ')] ]):'';
   const measures=line(y+4,[[12,'Länge '+mm(stock.length)+' mm · Querschnitt '+mm(m.width)+' × '+mm(m.thickness)+' mm · M 1:'+denominator]]);
   return data+diagram+measures+line(y+19,[[12,connection]])+drill+lap+`<path d="M12 ${y+37}H198"/>`;
  }).join('');
  if(crossing?.through&&members.some(m=>m.splits.length))body+=line(267,[[12,'Kreuzung: '+(crossing.through==='horizontal'?'waagerecht':'senkrecht')+' durchlaufend · je Stoß 1 Runddübel Ø '+mm(number(crossing.dowelDiameter))+' × '+mm(number(crossing.dowelLength))+' mm']])+
   line(273,[[12,'Bohrung mittig in der Überdeckung · Tiefe je Teil '+mm(roundDowel(crossing).depth)+' mm.']]);
  const axes=members.map(member=>member.mark+' '+mm(member.axis)+(member.horizontal?' (u)':' (l)'));
  const axisRows=[axes.slice(0,4),axes.slice(4)].filter(values=>values.length).map((values,index)=>line(47+index*5,[[12,values.join(' · ')]] )).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" role="img" aria-label="Rahmenerweiterungen mit Lage und gemeinsamen Bauteildetails"><style>text{font:2.7px Arial,sans-serif;fill:#25372e}path,rect{fill:none;stroke:#56655c;stroke-width:.2}</style><rect x="7" y="6" width="196" height="285"/>${line(15,[[12,title]])}<text x="198" y="15" text-anchor="end">${page+i}/${total+pages-1}</text>${line(36,[[12,'Achslage ab lichter Innenkante · u = unten, l = links · Kennzeichen in der Vorderansicht']])}${axisRows}${line(67,[[12,'Stellvertreter'],[118,'Zugehörige Teile']])}${body}</svg>`;
 });
}
