import {cabinetProjection} from './cabinet-projection.mjs';
import {technicalLineStyles,interruptedContour} from './drawing-lines.mjs';

const n=value=>Number(value.toFixed(5));
const mm=value=>n(value).toLocaleString('de-DE',{maximumFractionDigits:5});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const txt=(x,y,value,cls='',anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${escape(value)}</text>`;
const line=(x,y,X,Y,cls='dim')=>`<path class="${cls}" d="M${n(x)},${n(y)} L${n(X)},${n(Y)}"/>`;
const box=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
const polygon=(points,cls)=>`<path class="${cls}" d="M${points.map(point=>point.map(n).join(',')).join(' L')} Z"/>`;
const scaleFor=(width,height,maxWidth,maxHeight)=>[1,.5,.4,.25,.2,.125,.1,1/12.5,.05,1/25,.02,.01,.005].find(s=>width*s<=maxWidth&&height*s<=maxHeight)
 ??Math.min(maxWidth/width,maxHeight/height);
const scaleLabel=s=>'M 1:'+mm(1/s);
const pinDiameter=6;

function dimX(x,X,y,from,label,{leader=false}={}){
 const ticks=at=>line(at-.8,y+1,at+.8,y-1);
 return line(x,from,x,y+1.6)+line(X,from,X,y+1.6)+line(x,y,X,y)+ticks(x)+ticks(X)+
  (leader?line(X,y,X+4,y-2)+txt(X+5,y-2,label,'measure'):txt((x+X)/2,y-1.6,label,'measure','middle'));
}

function dimY(y,Y,x,from,label){
 const ticks=at=>line(x-.9,at+.9,x+.9,at-.9);
 return line(from,y,x+1.6,y)+line(from,Y,x+1.6,Y)+line(x,y,x,Y)+ticks(y)+ticks(Y)+
  `<g transform="translate(${n(x-1.5)} ${n((y+Y)/2)}) rotate(-90)">${txt(0,0,label,'measure','middle')}</g>`;
}

function shelfOutline(shelf){
 const {length:L,width:D,notches}=shelf;
 // The two long edges are cut at the same stations in the model.
 const edge=[];
 let end=0,previousDepth=0;
 for(const {position:x,length,depth} of notches){
  if(x-end>1e-7)edge.push([end,previousDepth],[end,0],[x,0]);
  else if(edge.length)edge.push([x,previousDepth]);
  edge.push([x,depth]);
  end=x+length;
  previousDepth=depth;
 }
 edge.push([end,previousDepth]);
 if(L-end>1e-7)edge.push([end,0],[L,0]);
 return [...edge,...edge.slice().reverse().map(([x,y])=>[x,D-y])];
}

function plan(shelf,compact,single=false){
 const {length:L,width:D,thickness,material,bearings}=shelf,s=scaleFor(L,D,single?158:244,single?49:compact?68:86);
 const w=L*s,d=D*s,x=27+((single?158:244)-w)/2,y=49,mid=y+d/2;
 let body=txt(12,33,'Draufsicht · '+scaleLabel(s)+' · Maße in mm','heading')+
  txt(285,33,'Dicke '+mm(thickness)+' · '+material,'','end');
 body+=polygon(shelfOutline(shelf).map(([u,v])=>[x+u*s,y+v*s]),'visible-edge');
 body+=dimX(x,x+w,y-8,y,mm(L))+dimY(y,y+d,x-8,x,mm(D));
 body+=txt(x,y+d+7,'Vorderkante')+txt(x+w,y-10,'Hinterkante','','end');
 body+=line(x-3,mid,x+w+3,mid,'axis')+txt(x-4,mid+1,'A','','end')+txt(x+w+4,mid+1,'A');
 for(const bearing of bearings){
  for(const z of [bearing.railStart,bearing.railEnd]){
   const u=x+z*s;
   body+=line(u,y,u,y+d,'hidden-edge');
  }
 }
 let nextLabel=x;
 for(const [index,notch] of shelf.notches.entries()){
  const center=x+(notch.position+notch.length/2)*s;
  if(center<nextLabel)continue;
  const edge=y+notch.depth*s;
  body+=line(center,edge,center,y-1)+txt(center,y-2,'N'+(index+1),'measure','middle');
  nextLabel=center+9;
 }
 return body+txt(12,single?107:compact?129:145,'Bezugskante für alle Längenmaße: linkes Brettende. Rücksprung an Vorder- und Hinterkante je 10 mm.');
}

const notchRows=9;

function notchTable(notches,start,y){
 let body=txt(12,y,'Ausklinkungen · Maße in mm','heading');
 if(!notches.length)return body+txt(12,y+7,'Für diesen Fachboden sind keine Ausklinkungen erforderlich.');
 body+=txt(12,y+6,'Jede Position gilt für die Ausklinkung vorne und hinten.');
 const cols=[12,33,110,180,238];
 ['Nr.','Beginn ab links','Ende ab links','Länge','Tiefe'].forEach((label,i)=>body+=txt(cols[i],y+12,label,'heading'));
 body+=line(12,y+14,285,y+14);
 notches.forEach(({position,length,depth},i)=>{
  const rowY=y+19+i*4.25;
  ['N'+(start+i+1),mm(position),mm(position+length),mm(length),mm(depth)].forEach((value,k)=>body+=txt(cols[k],rowY,value));
 });
 return body;
}

function section(shelf,bearing,frameNo,index,left,top,compact){
 const {railStart,railEnd,railHeight,contact,side}=bearing,rail=railEnd-railStart;
 const s=scaleFor(rail+24,railHeight+shelf.thickness,54,compact?24:60);
 const x=left+18,y=top+(compact?49:82),w=rail*s,r=railHeight*s,t=shelf.thickness*s,extra=12;
 const a=side==='links'?x+w-contact*s:x-extra;
 const b=side==='rechts'?x+contact*s:x+w+extra;
 const cutLeft=side!=='links',cutRight=side!=='rechts';
 const shelfPts=[[a,y-t],[b,y-t],[b,y],[a,y]];
 let body=txt(left+2,top+5,'Auflager '+(index+1)+(frameNo?' · Leiter '+frameNo:'')+' · '+side,'heading')+
  txt(left+2,top+10,scaleLabel(s));
 body+=box(x,y,w,r,'rung')+interruptedContour(shelfPts,[...(cutLeft?[3]:[]),...(cutRight?[1]:[])],'shelf');
 const contactLeft=side==='links'?a:x,contactRight=side==='rechts'?b:x+w;
 body+=line(contactLeft,y,contactRight,y,'contact');
 body+=dimX(x,x+w,y+r+6,y+r,mm(rail));
 body+=dimY(y,y+r,x-5,x,mm(railHeight));
 body+=dimY(y-t,y,b+5,b,mm(shelf.thickness));
 body+=dimX(contactLeft,contactRight,y-t-7,y,mm(contact),{leader:contact*s<6});
 if(side!=='mittig'){
  const middle=x+w/2;
  body+=line(middle,y-t-5,middle,y+r+1,'axis');
  const end=side==='links'?a:b;
  body+=dimX(Math.min(middle,end),Math.max(middle,end),y-t-14,y-t,
   mm(Math.abs(end-middle)/s),{leader:true});
 }
 body+=txt(left+2,top+(compact?80:155),'Auflagertiefe '+mm(contact)+' mm'+(side==='mittig'?'':' · 2 mm bis Sprossenmitte'));
 return body;
}

function sheet(title,subtitle,body,number,total){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="${escape(subtitle)}">
 <defs>
 <pattern id="ladder-rung" width="2.8" height="2.8" patternUnits="userSpaceOnUse"><path d="M-1,1 L1,-1 M0,2.8 L2.8,0 M1.8,3.8 L3.8,1.8" class="hatch"/></pattern>
 <pattern id="ladder-shelf" width="3.6" height="3.6" patternUnits="userSpaceOnUse"><path d="M-1,2.6 L1,4.6 M0,0 L3.6,3.6 M2.6,-1 L4.6,1" class="hatch"/></pattern>
 </defs><style>
 ${technicalLineStyles}
 text{font:2.65px Arial,sans-serif;fill:#181818}.title{font-size:4px;font-weight:bold}.heading{font-weight:bold;font-size:3px}
 .measure{paint-order:stroke;stroke:white;stroke-width:.7}.dim,.axis,.hatch{stroke:#181818;stroke-width:.17;fill:none}
 .axis{stroke-dasharray:3 1 .5 1}.contact{stroke:#181818;stroke-width:.6}.border{fill:none;stroke:#181818;stroke-width:.22}
 .rung{fill:url(#ladder-rung);stroke:#181818;stroke-width:.5}.shelf{fill:url(#ladder-shelf)}
 .pin{fill:#ccc;stroke:#181818;stroke-width:.22}.eye{fill:white;stroke:#181818;stroke-width:.35}
 </style><rect width="297" height="210" fill="white"/>${box(7,6,283,198,'border')}
 ${txt(12,15,title,'title')}${txt(12,22,subtitle,'heading')}${line(7,26,290,26)}
 ${body}${line(7,195,290,195)}${txt(12,200.5,'Werkzeichnung · Druck 100 % · Maße in mm')}
 ${txt(285,200.5,'Blatt '+number+' / '+total,'','end')}</svg>`;
}

function groupByGeometry(items,key){
 const groups=new Map();
 items.forEach((item,index)=>{
  const geometry=JSON.stringify(key(item),(_,value)=>typeof value==='number'?n(value):value);
  if(!groups.has(geometry))groups.set(geometry,{item,positions:[]});
  groups.get(geometry).positions.push(index);
 });
 return [...groups.values()];
}

function overview(result,frames,ladderNames,shelfNames){
 const [width,height,depth]=result.dimensions;
 const stacked=scaleFor(width,height+depth,240,126);
 const beside=scaleFor(2*width,height>depth?height:depth,212,133);
 const sideBySide=beside>stacked,s=sideBySide?beside:stacked;
 const w=width*s,h=height*s,d=depth*s,gap=34;
 const x=(297-w*(sideBySide?2:1)-(sideBySide?gap:0))/2;
 const frontTop=49,bottom=frontTop+h;
 const planX=sideBySide?x+w+gap:x,planY=sideBySide?frontTop:bottom+17;
 const project=cabinetProjection(result.parts);
 let body=txt(12,34,'Vorderansicht und Draufsicht · '+scaleLabel(s),'heading')+
  project('front',(x0,z)=>[x+x0*s,bottom+z*s])+project('top',(x0,y)=>[planX+x0*s,planY+(depth-y)*s]);
 body+=dimX(x,x+w,bottom+8,bottom,mm(width))+dimY(frontTop,bottom,x-9,x,mm(height));
 body+=dimY(planY,planY+d,planX-9,planX,mm(depth));
 if(sideBySide)body+=txt(planX+w/2,planY+d+6,'Draufsicht','','middle');
 frames.forEach((frame,index)=>{
  const at=x+(frame.x+frame.thickness/2)*s;
  body+=txt(at,bottom-frame.height*s-2,ladderNames[index]+'·'+(index+1),'measure','middle');
 });
 result.cuts.forEach((shelf,index)=>{
  const part=result.parts.find(part=>part.id==='shelf-'+index);
  const [first,second]=shelf.bearings;
  const at=x+(part.origin[0]+(first.railEnd+second.railStart)/2)*s,z=bottom-(shelf.height+shelf.thickness)*s;
  body+=txt(at,z-1.6,shelfNames[index]+'·'+(index+1)+' ('+mm(shelf.height)+')','measure','middle');
 });
 return body+txt(12,190,'L = Leiter · F = Fachboden · Zahl nach dem Punkt = Einbauposition · Klammer = Auflagehöhe in mm');
}

function frameBoreHeights(frameIndex,details){
 const heights=details.filter(brace=>brace.spreaders).flatMap(({left,right,points})=>{
  if(left===frameIndex+1)return [points[0].z,points[3].z];
  if(right===frameIndex+1)return [points[1].z,points[2].z];
  return [];
 });
 return [...new Set(heights.map(n))].sort((a,b)=>a-b);
}

function ladderDetail(frame,boreHeights){
 const s=scaleFor(frame.depth,frame.height,113,132),x=28,bottom=46+frame.height*s;
 const rear=x+frame.depth*s,postX=Math.max(108,rear+16),postWidth=frame.thickness*s,dataX=199;
 const Z=height=>bottom-height*s;
 const project=cabinetProjection(frame.parts);
 let body=txt(12,36,'Seitenansicht der Leiter · '+scaleLabel(s),'heading')+
  project('left',(y,z)=>[x+y*s,bottom+z*s]);
 body+=dimX(x,rear,bottom+9,bottom,mm(frame.depth))+
  dimY(Z(frame.height),bottom,x-9,x,mm(frame.height));
 body+=txt(x,bottom+15,'Vorne')+txt(rear,bottom+15,'Hinten','','end');
 if(frame.topRecess)body+=dimY(Z(frame.height),Z(frame.height-frame.topRecess),rear+7,rear,mm(frame.topRecess));
 if(boreHeights.length){
  const center=postX+postWidth/2,r=pinDiameter*s/2;
  body+=txt(postX,36,'Hinterer Pfosten · Rückansicht','heading')+
   box(postX,Z(frame.height),postWidth,frame.height*s,'visible-edge');
  for(const [index,height] of boreHeights.entries()){
   const y=Z(height),inside=rear-frame.verticalWidth*s;
   body+=`<g data-stiftbohrung="${n(height)}">`+
    line(inside,y-r,rear,y-r,'hidden-edge')+line(inside,y+r,rear,y+r,'hidden-edge')+
    line(inside-1,y,rear+1,y,'axis')+
    `<circle cx="${n(center)}" cy="${n(y)}" r="${n(r)}" class="visible-edge"/>`+
    line(center-1.6,y,center+1.6,y,'axis')+line(center,y-1.6,center,y+1.6,'axis')+
    txt(postX+postWidth+3,y+1,'H'+(index+1),'measure')+'</g>';
  }
  body+=txt(dataX,44,'Stiftbohrungen · Ø 6 mm (Planmaß)','heading')+
   txt(dataX,50,'Mittig in der Rahmendicke, von hinten')+
   txt(dataX,56,'Achshöhen ab Unterkante Pfosten (mm)');
  for(let i=0;i<boreHeights.length;i+=4){
   body+=txt(dataX,63+5*Math.floor(i/4),boreHeights.slice(i,i+4)
    .map((height,j)=>'H'+(i+j+1)+' '+mm(height)).join(' · '));
  }
 }
 const data=boreHeights.length?dataX:155,infoY=boreHeights.length?Math.max(82,68+5*Math.ceil(boreHeights.length/4)):44;
 body+=txt(data,infoY,'Rahmendicke '+mm(frame.thickness)+' mm · Bodenfreiheit '+mm(frame.bottomClearance)+' mm');
 if(frame.topRecess)body+=txt(data,infoY+5,'Oberes Querholz '+mm(frame.topRecess)+' mm zurückgesetzt');
 body+=txt(data,infoY+13,'Zuschnitt L × B × D (mm)','heading');
 for(const [i,cut] of frame.cuts.entries()){
  body+=txt(data,infoY+20+5*i,cut.quantity+' × '+cut.name+' · '+[cut.length,cut.width,cut.thickness].map(mm).join(' × '));
 }
 body+=txt(data,162,'Auflagehöhen ab Boden (mm)','heading');
 const heights=frame.levels.map(level=>level.height).sort((a,b)=>a-b).map(mm);
 for(let i=0;i<heights.length;i+=7)body+=txt(data,168+5*Math.floor(i/7),heights.slice(i,i+7).join(' · '));
 return body;
}

function compactNotchTable(notches){
 let body=txt(202,48,'Ausklinkungen vorne und hinten','heading');
 if(!notches.length)return body+txt(202,54,'Keine Ausklinkungen');
 body+=txt(202,54,'Nr. · Beginn ab links · Länge · Tiefe');
 notches.forEach(({position,length,depth},i)=>{
  body+=txt(202,61+i*5,'N'+(i+1)+' · '+[position,length,depth].map(mm).join(' · '));
 });
 return body;
}

function braceDetail(brace,frames){
 const frame=frames[brace.left-1],right=frames[brace.right-1],x0=frame.x;
 const width=right.x+right.thickness-x0,height=Math.max(frame.height,right.height);
 const s=scaleFor(width,height,145,131),left=28+(145-width*s)/2,bottom=176;
 const X=x=>left+(x-x0)*s,Z=z=>bottom-z*s;
 let body=txt(12,35,'Rückseitige Ebene · Leiterfolge wie in der Vorderansicht · '+scaleLabel(s),'heading');
 for(const post of [frame,right])body+=box(X(post.x),Z(post.height),post.thickness*s,post.height*s,'visible-edge');
 if(brace.spreaders){
  for(const [index,shelf] of brace.spreaders.entries()){
   body+=box(X(brace.start),Z(shelf.top),(brace.end-brace.start)*s,(shelf.top-shelf.height)*s,'visible-edge');
   body+=txt((X(brace.start)+X(brace.end))/2,Z(shelf.top)-2,shelf.name+(index>0&&index<brace.spreaders.length-1?' · mittig':' · Spreizboden'),'measure','middle');
  }
 }else for(const z of brace.rim)body+=box(X(brace.start),Z(z+brace.cut.width),brace.cut.length*s,brace.cut.width*s,'visible-edge');
 const [a,b,c,d]=brace.points;
 body+=line(X(a.x),Z(a.z),X(c.x),Z(c.z),'visible-edge')+
  line(X(b.x),Z(b.z),X(d.x),Z(d.z),'visible-edge');
 for(const point of brace.points){
  body+=`<circle cx="${n(X(point.x))}" cy="${n(Z(point.z))}" r="0.8" class="visible-edge"/>`;
  body+=txt(X(point.x)+(point===a||point===d?-3:3),Z(point.z)-1.5,point.id,'measure',
   point===a||point===d?'end':'start');
 }
 body+=dimX(X(a.x),X(b.x),bottom+10,Z(a.z),mm(b.x-a.x));
 body+=dimY(Z(d.z),Z(a.z),X(a.x)-11,X(a.x),mm(d.z-a.z));
 body+=txt(182,46,brace.spreaders?'Anschlusspunkte · Mitte der Querbolzen':'Anschlusspunkte an der Pfostenrückseite','heading');
 body+=txt(182,52,'X ab Außenkante der linken Leiter · Z ab Boden (mm)');
 for(const [i,point] of brace.points.entries()){
  body+=txt(182,61+i*6,point.id+' · X '+mm(point.x-x0)+' · Z '+mm(point.z));
 }
 body+=txt(182,94,'Achsabstände der Diagonalen','heading');
 for(const [i,diagonal] of brace.diagonals.entries()){
  body+=txt(182,101+i*6,diagonal.from+'–'+diagonal.to+' · '+mm(diagonal.length)+' mm');
 }
 if(brace.spreaders){
  body+=txt(182,119,'Knotenschnitt · Durchgangsöffnung','heading');
  body+='<g data-brace-section="pin">'+
   box(189,126,13,9,'rung')+box(204,126,13,9,'rung')+
   polygon([[189,135],[195,135],[195,148],[202,148],[202,159],[189,159]],'rung')+
   box(204,148,13,11,'rung')+
   line(202,126,202,135,'visible-edge')+line(204,126,204,135,'visible-edge')+
   line(202,148,202,159,'visible-edge')+line(204,148,204,159,'visible-edge')+
   box(202.2,124,1.6,37,'pin')+box(199,139,14,4,'eye')+
   line(203,123,203,162,'axis')+line(213,141,249,141,'visible-edge')+'</g>';
  body+=txt(224,130,'Rückseite · Stift mittig im Pfosten');
  body+=txt(224,136,'Ø 6 mm · Planmaß · schematisch');
  body+=txt(224,149,'Öse im freien Stiftabschnitt');
  body+=txt(224,157,'Durchgangsöffnung zum Regalfeld');
  body+=txt(182,168,'Stiftachsen je '+mm(brace.offset)+' mm außerhalb der Spreizböden');
  body+=txt(182,174,'Öffnung nach Ösenmaß · Stift axial sichern');
  body+=txt(12,188,'Planungsmaße. Spreizböden lösbar gegen Anheben sichern. Beschläge und Tragfähigkeit prüfen.');
 }else{
  body+=txt(182,124,'Zwei Riegel · L × H × T (mm)','heading');
  body+=txt(182,131,[brace.cut.length,brace.cut.width,brace.cut.thickness].map(mm).join(' × '));
  body+=txt(12,189,'Planungsmaße. Befestigung, Beschläge und Tragfähigkeit gesondert festlegen.');
 }
 return body;
}

export function ladderDrawingPages(result,frames,title){
 const boreHeights=frames.map((_,index)=>frameBoreHeights(index,result.bracing?.details??[]));
 const patterns=new Map(frames.map((frame,index)=>[frame,boreHeights[index]]));
 const ladders=groupByGeometry(frames,frame=>[frame.depth,frame.height,frame.thickness,
  frame.parts.map(part=>part.solid),frame.cuts,patterns.get(frame)]);
 const shelves=groupByGeometry(result.cuts,shelf=>[shelf.length,shelf.width,shelf.thickness,shelf.material,shelf.notches,
  shelf.bearings.map(({frameId,...bearing})=>bearing)]);
 const ladderNames=[],shelfNames=[];
 ladders.forEach((group,i)=>group.positions.forEach(index=>{ladderNames[index]='L'+(i+1);}));
 shelves.forEach((group,i)=>group.positions.forEach(index=>{shelfNames[index]='F'+(i+1);}));
 const sheets=[['Gesamtübersicht',overview(result,frames,ladderNames,shelfNames)]];
 for(const [index,{item,positions}] of ladders.entries()){
  sheets.push(['L'+(index+1)+' · Leiter · '+positions.length+' Stück',ladderDetail(item,patterns.get(item))]);
 }
 for(const [index,{item:shelf,positions}] of shelves.entries()){
  const lengths=new Set(shelves.map(({item})=>item.length));
  const size=lengths.size===2?(shelf.length===Math.min(...lengths)?' klein':' groß'):'';
  const heading='F'+(index+1)+' · Fachboden'+size+' · '+positions.length+' Stück';
  if(shelf.bearings.length<=3&&shelf.notches.length<=5){
   const sections=shelf.bearings.map((bearing,i)=>section(shelf,bearing,null,i,12+i*92,111,true)).join('');
   sheets.push([heading,plan(shelf,true,true)+compactNotchTable(shelf.notches)+txt(12,112,'Schnitt A–A · Auflager','heading')+sections]);
   continue;
  }
  const compactPlan=shelf.notches.length>5;
  const firstNotches=notchTable(shelf.notches.slice(0,notchRows),0,compactPlan?136:151);
  sheets.push([heading+' · Draufsicht und Ausklinkungen',plan(shelf,compactPlan)+firstNotches]);
  for(let i=notchRows;i<shelf.notches.length;i+=33){
   sheets.push([heading+' · Ausklinkungen',notchTable(shelf.notches.slice(i,i+33),i,34)]);
  }
  for(let i=0;i<shelf.bearings.length;i+=6){
   let body='';
   const bearings=shelf.bearings.slice(i,i+6);
   for(const [index,bearing] of bearings.entries()){
    const x=12+(index%3)*92,y=27+Math.floor(index/3)*83;
    body+=section(shelf,bearing,null,i+index,x,y,bearings.length>3);
   }
   sheets.push([heading+' · Schnitt A–A durch die Sprossenauflagen',body]);
  }
 }
 for(const brace of result.bracing?.details??[]){
  sheets.push([brace.name+' · Leiter '+brace.left+'–'+brace.right,braceDetail(brace,frames)]);
 }
 return sheets.map(([subtitle,body],index)=>sheet(title,subtitle,body,index+1,sheets.length));
}
