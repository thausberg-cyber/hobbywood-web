import {factors,tooLarge} from './drawing-scales.mjs?v=massstabsreihe';
import {cabinetProjection} from './cabinet-projection.mjs';
import {drawingBlock,technicalLineStyles,interruptedContour,extensionLine,arrowTip,leaderLine,materialDesignation} from './drawing-lines.mjs?v=einzelne-textfelder';

const n=value=>Number(value.toFixed(5));
const mm=value=>n(value).toLocaleString('de-DE',{maximumFractionDigits:2});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const txt=(x,y,value,cls='',anchor='start',placement='')=>`<text ${placement?'data-label-placement="'+placement+'" ':''}x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${escape(value)}</text>`;
const line=(x,y,X,Y,cls='dim')=>`<path class="${cls}" d="M${n(x)},${n(y)} L${n(X)},${n(Y)}"/>`;
const box=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
const polygon=(points,cls)=>`<path class="${cls}" d="M${points.map(point=>point.map(n).join(',')).join(' L')} Z"/>`;
const scaleFor=(width,height,maxWidth,maxHeight)=>
 factors.find(s=>width*s<=maxWidth&&height*s<=maxHeight);
function requiredScale(width,height,maxWidth,maxHeight){
 const scale=scaleFor(width,height,maxWidth,maxHeight);
 if(!scale)throw Error(tooLarge);
 return scale;
}
const scaleLabel=s=>'M 1:'+mm(1/s);
const pinDiameter=6;
const columnWidth=133;
const columnGap=7;
const columnTop=32;
const column=(body,x)=>'<g data-label-area="'+[x-2,30,x+columnWidth+2,194].join(' ')+'" transform="translate('+x+' '+columnTop+')">'+body+'</g>';

function dimX(x,X,y,from,label,{leader=false}={}){
 const ticks=at=>line(at-.8,y+1,at+.8,y-1);
 return extensionLine([x,from],[x,y])+extensionLine([X,from],[X,y])+line(x,y,X,y)+ticks(x)+ticks(X)+
  (leader?line(X,y,X+4,y-2)+txt(X+5,y-2,label,'measure','start','dimension'):txt((x+X)/2,y-1.6,label,'measure','middle','dimension'));
}

function dimY(y,Y,x,from,label,{leader=false}={}){
 const ticks=at=>line(x-.9,at+.9,x+.9,at-.9);
 const middle=(y+Y)/2;
 return extensionLine([from,y],[x,y])+extensionLine([from,Y],[x,Y])+line(x,y,x,Y)+ticks(y)+ticks(Y)+
  (leader?line(x,middle,x+2.5,middle)+txt(x+4,middle+1.1,label,'measure','start','dimension'):
   `<g transform="translate(${n(x-1.5)} ${n(middle)}) rotate(-90)">${txt(0,0,label,'measure','middle','dimension')}</g>`);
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

function plan(shelf,compact,single=false,columnLayout=false,{notchesBelow=false}={}){
 const {length:L,width:D,thickness,material,bearings}=shelf;
 const area=columnLayout?108:single?158:244;
 const s=requiredScale(L,D,area,columnLayout?41:single?49:compact?68:86);
 const w=L*s,d=D*s,x=(columnLayout?15:27)+(area-w)/2,y=columnLayout?20:49,mid=y+d/2;
 let body=columnLayout
  ?txt(0,9,'Draufsicht · '+scaleLabel(s),'heading')+txt(columnWidth,9,mm(thickness)+' mm · '+materialDesignation(material),'','end')
  :txt(12,33,'Draufsicht · '+scaleLabel(s)+' · Maße in mm','heading')+
   txt(285,33,'Dicke '+mm(thickness)+' · '+materialDesignation(material),'','end');
 body+=polygon(shelfOutline(shelf).map(([u,v])=>[x+u*s,y+v*s]),'visible-edge');
 body+=dimX(x,x+w,y-6,y,mm(L))+dimY(y,y+d,x-6,x,mm(D));
 body+=txt(notchesBelow?12:x,y+d+5,'Vorderkante')+txt(x+w,y-8,'Hinterkante','','end');
 body+=line(x-3,mid,x+w+3,mid,'section-axis')+[x-3,x+w+3].map(at=>
  line(at,mid+4,at,mid)+arrowTip([at,mid],[at,mid+4])).join('')+
  txt(x-3,mid-1.6,'C','','end','marker')+txt(x+w+3,mid-1.6,'C','','start','marker');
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
  const edge=notchesBelow?y+d-notch.depth*s:y+notch.depth*s;
  const leaderEnd=notchesBelow?y+d+8:y-1,labelY=notchesBelow?y+d+13:y-2;
  body+=leaderLine([[center,edge],[center,leaderEnd]],'edge')+txt(center,labelY,'N'+(index+1),'measure','middle');
  nextLabel=center+9;
 }
 if(columnLayout)return {body:drawingBlock('shelf-plan','Draufsicht Fachboden',body),bottom:y+d+5};
 return drawingBlock('shelf-plan','Draufsicht Fachboden',body+txt(12,notchesBelow?120:single?107:compact?129:145,'Bezugskante für alle Längenmaße: linkes Brettende. Rücksprung an Vorder- und Hinterkante je 10 mm.'));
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

function section(shelf,bearing,frameNo,index,left,top,compact,columnLayout=false){
 const {railStart,railEnd,railHeight,contact,side}=bearing,rail=railEnd-railStart;
 const s=requiredScale(rail+24,railHeight+shelf.thickness,columnLayout?28:54,columnLayout?30:compact?24:60);
 const x=left+(columnLayout?12:18),w=rail*s,r=railHeight*s,t=shelf.thickness*s,extra=columnLayout?6:12;
 const y=top+(columnLayout?23+t:compact?45:77);
 const a=side==='links'?x+w-contact*s:x-extra;
 const b=side==='rechts'?x+contact*s:x+w+extra;
 const cutLeft=side!=='links',cutRight=side!=='rechts';
 const shelfPts=[[a,y-t],[b,y-t],[b,y],[a,y]];
 let body=txt(left+2,top+5,'Auflager '+(index+1)+(frameNo?' · Leiter '+frameNo:'')+' · '+side,'heading')+
  txt(left+2,top+10,scaleLabel(s));
 body+=box(x,y,w,r,'rung')+interruptedContour(shelfPts,[...(cutLeft?[3]:[]),...(cutRight?[1]:[])],'shelf');
 const contactLeft=side==='links'?a:x,contactRight=side==='rechts'?b:x+w;
 body+=line(contactLeft,y,contactRight,y,'contact');
 body+=dimX(x,x+w,y+r+7,y+r,mm(rail));
 body+=dimY(y,y+r,x-5,x,mm(railHeight));
 body+=dimY(y-t,y,b+8,b,mm(shelf.thickness));
 body+=dimX(contactLeft,contactRight,y-t-6,y,mm(contact),{leader:contact*s<10});
 if(side!=='mittig'){
  const middle=x+w/2;
  body+=line(middle,y-t-6,middle,y+r+1,'axis');
  const end=side==='links'?a:b;
  body+=dimX(Math.min(middle,end),Math.max(middle,end),y-t-13,y-t,
   mm(Math.abs(end-middle)/s),{leader:true});
 }
 if(!columnLayout)body+=txt(left+2,top+(compact?80:155),'Auflagertiefe '+mm(contact)+' mm'+(side==='mittig'?'':' · 2 mm bis Sprossenmitte'));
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
 <g data-label-area="8 7 289 25">${txt(12,15,title,'title')}${txt(12,22,subtitle,'heading')}</g>${line(7,26,290,26)}
 <g data-label-area="8 27 289 194.5">${body}</g>
 <g data-label-area="8 196 289 204">${txt(12,200.5,'Werkzeichnung · Druck 100 % · Maße in mm')}
 <text x="285" y="200.5" text-anchor="end" data-sheet-number="">Blatt ${number} / ${total}</text></g></svg>`;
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

function overview(result,frames,ladderNames,shelfNames,columnLayout=false,labels=true){
 const [width,height,depth]=result.dimensions;
 const stacked=scaleFor(width,height+depth,columnLayout?110:240,columnLayout?122:126);
 const gap=columnLayout?17:20;
 const beside=scaleFor(2*width,Math.max(height,depth),columnLayout?94:260-gap,columnLayout?115:133);
 if(!stacked&&!beside)throw Error(tooLarge);
 const sideBySide=!!beside&&(!stacked||(columnLayout?beside>stacked:beside>=stacked));
 const s=sideBySide?beside:stacked;
 const w=width*s,h=height*s,d=depth*s;
 const x=columnLayout?(columnWidth+5-w*(sideBySide?2:1)-(sideBySide?gap:0))/2:24;
 const frontTop=columnLayout?18:43,bottom=frontTop+h;
 const planX=sideBySide?x+w+gap:x,planY=sideBySide?frontTop:bottom+(columnLayout?12:15);
 const project=cabinetProjection(result.parts);
 let body=txt(columnLayout?0:12,columnLayout?9:34,'Vorderansicht · '+scaleLabel(s),'heading')+
  project('front',(x0,z)=>[x+x0*s,bottom+z*s]);
 body+=dimX(x,x+w,bottom+5,bottom,mm(width))+dimY(frontTop,bottom,x-6,x,mm(height));
 const planView=project('top',(x0,y)=>[planX+x0*s,planY+(depth-y)*s])
  +dimY(planY,planY+d,planX-6,planX,mm(depth))
  +txt(planX+w/2,sideBySide&&!columnLayout?34:planY-4,'Draufsicht · '+scaleLabel(s),'heading','middle');
 const planBlock=drawingBlock('ladder-plan','Draufsicht Leiterregal',planView);
 if(!labels)return drawingBlock('ladder-front','Vorderansicht Leiterregal',body)+planBlock
  +drawingBlock('ladder-position-note','Hinweis zu Einbaumaßen',txt(12,190,'Einbaupositionen und Auflagehöhen stehen auf dem Blatt „Einbaumaße“.'));
 frames.forEach((frame,index)=>{
  const at=x+(frame.x+frame.thickness/2)*s;
  body+=txt(at,bottom-frame.height*s-2,ladderNames[index]+'·'+(index+1),'measure','middle');
 });
 const braced=new Set((result.bracing?.details??[]).map(brace=>frames[brace.left-1].id));
 result.cuts.forEach((shelf,index)=>{
  const part=result.parts.find(part=>part.id==='shelf-'+index);
  const bay=Math.max(0,shelf.bearings.findIndex((bearing,i)=>
   i<shelf.bearings.length-1&&!braced.has(bearing.frameId)));
  const first=shelf.bearings[bay],second=shelf.bearings[bay+1];
  const at=x+(part.origin[0]+(first.railEnd+second.railStart)/2)*s,z=bottom-(shelf.height+shelf.thickness)*s;
  body+=txt(at,z-1.6,shelfNames[index]+'·'+(index+1)+' ('+mm(shelf.height)+')','measure','middle','part');
 });
 return drawingBlock('ladder-front','Vorderansicht Leiterregal',body)+planBlock
  +drawingBlock('ladder-legend','Legende der Einbaupositionen',columnLayout?txt(0,159,'L Leiter · F Fachboden · Klammer = Auflagehöhe'):
   txt(12,190,'L = Leiter · F = Fachboden · Zahl nach dem Punkt = Einbauposition · Klammer = Auflagehöhe in mm'));
}

function overviewPositions(result,frames,ladderNames,shelfNames){
 const frameRows=frames.map((frame,i)=>[ladderNames[i]+'·'+(i+1),mm(frame.x),mm(frame.height)]);
 const shelfRows=result.cuts.map((shelf,i)=>{
  const part=result.parts.find(part=>part.id==='shelf-'+i);
  return [shelfNames[i]+'·'+(i+1),mm(part.origin[0]),mm(part.origin[0]+shelf.length),mm(shelf.height)];
 });
 const pages=[];
 function table(heading,columns,rows){
  for(let start=0;start<rows.length;start+=32){
   const xs=[12,65,123,181];
   let body=txt(12,34,heading,'heading')+
    txt(12,41,'Alle Einbaumaße ab linker Außenkante oder ab Boden.');
   columns.forEach((label,i)=>{body+=txt(xs[i],49,label,'heading');});
   body+=line(12,51,285,51);
   rows.slice(start,start+32).forEach((row,i)=>{
    row.forEach((label,j)=>{body+=txt(xs[j],56+4.2*i,label);});
   });
   pages.push(['Einbaumaße · '+heading,body]);
  }
 }
 table('Leitern',['Kennung','Linke Außenkante','Oberkante'],frameRows);
 table('Fachböden',['Kennung','Linkes Ende','Rechtes Ende','Auflagehöhe'],shelfRows);
 return pages;
}

function frameBoreHeights(frameIndex,details){
 const heights=details.filter(brace=>brace.spreaders).flatMap(({left,right,points})=>{
  if(left===frameIndex+1)return [points[0].z,points[3].z];
  if(right===frameIndex+1)return [points[1].z,points[2].z];
  return [];
 });
 return [...new Set(heights.map(n))].sort((a,b)=>a-b);
}

function ladderDetail(frame,boreHeights,columnLayout=false){
 const post=Boolean(boreHeights.length);
 const s=requiredScale(frame.depth+(columnLayout&&post?frame.thickness:0),frame.height,columnLayout?(post?83:105):113,columnLayout?100:132);
 const x=columnLayout?13:28,bottom=(columnLayout?17:46)+frame.height*s;
 const rear=x+frame.depth*s;
 const postX=Math.max(columnLayout?82:108,rear+(frame.topRecess?27:16));
 const postWidth=frame.thickness*s,dataX=columnLayout?0:199;
 const Z=height=>bottom-height*s;
 const project=cabinetProjection(frame.parts);
 let body=txt(columnLayout?0:12,columnLayout?9:36,'Seitenansicht der Leiter · '+scaleLabel(s),'heading')+
  project('left',(y,z)=>[x+y*s,bottom+z*s]);
 body+=dimX(x,rear,bottom+6,bottom,mm(frame.depth))+
  dimY(Z(frame.height),bottom,x-9,x,mm(frame.height));
 body+=txt(x,bottom+10,'Vorne')+txt(rear,bottom+10,'Hinten','','end');
 if(frame.topRecess)body+=dimY(Z(frame.height),Z(frame.height-frame.topRecess),rear+7,rear,mm(frame.topRecess),{leader:true});
 let rearView='',bores='';
 if(post){
  const center=postX+postWidth/2,r=pinDiameter*s/2;
  rearView=txt(postX,columnLayout?14:36,columnLayout?'Rückansicht Pfosten':'Hinterer Pfosten · Rückansicht','heading')+
   box(postX,Z(frame.height),postWidth,frame.height*s,'visible-edge');
  for(const [index,height] of boreHeights.entries()){
   const y=Z(height),inside=rear-frame.verticalWidth*s;
   body+=`<g data-stiftbohrung="${n(height)}">`+
    line(inside,y-r,rear,y-r,'hidden-edge')+line(inside,y+r,rear,y+r,'hidden-edge')+
    line(inside-1,y,rear+1,y,'axis')+'</g>';
   rearView+=`<circle cx="${n(center)}" cy="${n(y)}" r="${n(r)}" class="visible-edge"/>`+
    line(center-1.6,y,center+1.6,y,'axis')+line(center,y-1.6,center,y+1.6,'axis')+
    txt(postX+postWidth+3,y+1,'H'+(index+1),'measure');
  }
  if(columnLayout){
   const code=boreHeights.map((height,i)=>'H'+(i+1)+' '+mm(height)).join(' · ');
   bores=txt(0,bottom+15,'Stiftbohrungen Ø 6 mm · Planmaß','heading')+
    txt(0,bottom+20,'H ab Pfostenunterkante: '+code);
  }else{
   bores=txt(dataX,44,'Stiftbohrungen · Ø 6 mm (Planmaß)','heading')+
    txt(dataX,50,'Mittig in der Rahmendicke, von hinten')+
    txt(dataX,56,'Achshöhen ab Unterkante Pfosten (mm)');
   for(let i=0;i<boreHeights.length;i+=4){
    bores+=txt(dataX,63+5*Math.floor(i/4),boreHeights.slice(i,i+4)
     .map((height,j)=>'H'+(i+j+1)+' '+mm(height)).join(' · '));
   }
  }
 }
 const views=drawingBlock('ladder-profile','Seitenansicht der Leiter',body)
  +(post?drawingBlock('ladder-rear-post','Hinterer Pfosten · Rückansicht',rearView,'ladder-profile')
   +drawingBlock('ladder-bore-data','Stiftbohrungen · Textfeld',bores,'ladder-profile'):'');
 const data=columnLayout?0:post?dataX:155;
 const infoY=columnLayout?bottom+(post?25:15):post?Math.max(82,68+5*Math.ceil(boreHeights.length/4)):44;
 const info='Rahmendicke '+mm(frame.thickness)+' · Bodenfreiheit '+mm(frame.bottomClearance);
 let notes=txt(data,infoY,info+(columnLayout?' · Rücksprung oben '+mm(frame.topRecess):' mm'));
 if(!columnLayout&&frame.topRecess)notes+=txt(data,infoY+5,'Oberes Querholz '+mm(frame.topRecess)+' mm zurückgesetzt');

 const heights=frame.levels.map(level=>level.height).sort((a,b)=>a-b).map(mm);
 let levels='';
 if(columnLayout){
  levels=txt(data,infoY+5,'Auflagehöhen: '+heights.join(' · '));
 }else{
  levels=txt(data,162,'Auflagehöhen ab Boden (mm)','heading');
  for(let i=0;i<heights.length;i+=7)levels+=txt(data,168+5*Math.floor(i/7),heights.slice(i,i+7).join(' · '));
 }
 return views+drawingBlock('ladder-cut-data','Rahmenmaße · Textfeld',notes)
  +drawingBlock('ladder-levels','Auflagehöhen · Textfeld',levels,'ladder-cut-data');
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

function braceDetail(brace,frames,columnLayout=false){
 const frame=frames[brace.left-1],right=frames[brace.right-1],x0=frame.x;
 const width=right.x+right.thickness-x0,height=Math.max(frame.height,right.height);
 const s=requiredScale(width,height,columnLayout?56:145,columnLayout?80:131);
 const left=columnLayout?8+(56-width*s)/2:28,bottom=columnLayout?93:43+height*s;
 const X=x=>left+(x-x0)*s,Z=z=>bottom-z*s;
 let body=txt(columnLayout?0:12,columnLayout?9:35,(columnLayout?'Rückansicht · ':'Rückseitige Ebene · Leiterfolge wie in der Vorderansicht · ')+scaleLabel(s),'heading');
 for(const post of [frame,right])body+=box(X(post.x),Z(post.height),post.thickness*s,post.height*s,'visible-edge');
 if(brace.spreaders){
  for(const [index,shelf] of brace.spreaders.entries()){
   body+=box(X(brace.start),Z(shelf.top),(brace.end-brace.start)*s,(shelf.top-shelf.height)*s,'visible-edge');
   const label=shelf.name+(index>0&&index<brace.spreaders.length-1?' · mittig':' · Spreizboden');
   // The lower inscription belongs outside the field crossed by the diagonals.
   const labelY=index===0?Z(shelf.height)+5:Z(shelf.top)-2;
   body+=txt((X(brace.start)+X(brace.end))/2,labelY,columnLayout?shelf.name:label,'measure','middle','part');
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
 body+=dimX(X(a.x),X(b.x),bottom+5,Z(a.z),mm(b.x-a.x));
 body+=dimY(Z(d.z),Z(a.z),X(a.x)-7,X(a.x),mm(d.z-a.z));
 const view=drawingBlock('brace-view','Rückansicht der Aussteifung',body);
 body='';
 const data=columnLayout?72:Math.max(120,left+width*s+13),top=columnLayout?17:42;
 body+=txt(data,top,columnLayout?'Anschlusspunkte':brace.spreaders?'Anschlusspunkte · Mitte der Querbolzen':'Anschlusspunkte an der Pfostenrückseite','heading');
 body+=columnLayout?txt(data,top+5,'X ab linker Außenkante · Z ab Boden'):
  txt(data,top+6,'X ab Außenkante der linken Leiter · Z ab Boden (mm)');
 for(const [i,point] of brace.points.entries()){
  body+=txt(data,top+(columnLayout?11:15)+i*(columnLayout?5:6),point.id+' · X '+mm(point.x-x0)+' · Z '+mm(point.z));
 }
 const diagonalY=columnLayout?54:94;
 body+=txt(data,diagonalY,'Achsabstände der Diagonalen','heading');
 for(const [i,diagonal] of brace.diagonals.entries()){
  body+=txt(data,diagonalY+7+i*6,diagonal.from+'–'+diagonal.to+' · '+mm(diagonal.length)+' mm');
 }
 if(brace.spreaders){
  body+=columnLayout?'<g transform="translate(-182 -17)">':'<g transform="translate('+n(data-182)+' 0)">';
  body+=txt(182,columnLayout?121:119,'Knotenschnitt · Durchgangsöffnung','heading');
  const crop=(x,y,bottom,wave)=>interruptedContour([[x,y],[x+13,y],[x+13,bottom],[x,bottom]],[wave],'rung');
  body+='<g data-brace-section="pin">'+
   crop(189,126,135,0)+crop(204,126,135,0)+crop(189,148,159,2)+crop(204,148,159,2)+
   line(189,135,189,148,'visible-edge')+line(217,135,217,148,'visible-edge')+
   box(202.2,124,1.6,37,'pin')+box(199,139,14,4,'eye')+
   line(203,123,203,162,'axis')+line(213,141,249,141,'visible-edge')+'</g>';
  body+=txt(224,130,'Rückseite · Stift mittig im Pfosten');
  body+=txt(224,136,'Ø 6 mm · Planmaß · schematisch');
  body+=txt(224,149,'Öse im freien Stiftabschnitt');
  body+=txt(224,157,'Durchgangsöffnung zum Regalfeld');
  body+=txt(182,168,'Stiftachsen je '+mm(brace.offset)+' mm außerhalb der Spreizböden');
  body+=txt(182,174,'Öffnung nach Ösenmaß · Stift axial sichern');
  body+=columnLayout?'</g>'+txt(data,76,'Spreizböden gegen Anheben sichern.')+
   txt(data,81,'Beschläge und Tragfähigkeit prüfen.'):
   '</g>'+txt(12,190,'Planungsmaße. Spreizböden lösbar gegen Anheben sichern. Beschläge und Tragfähigkeit prüfen.');
 }else{
  body+=txt(columnLayout?0:12,columnLayout?109:190,'Planungsmaße. Befestigung, Beschläge und Tragfähigkeit gesondert festlegen.');
 }
 return view+drawingBlock('brace-details','Anschlussmaße und Knotenschnitt',body);
}

function shelfColumn(shelf){
 const {body,bottom}=plan(shelf,true,true,true);
 const tableY=bottom+8;
 let output=txt(0,tableY,'Ausklinkungen · vorne und hinten je 10 mm Rücksprung','heading');
 if(shelf.notches.length){
  shelf.notches.forEach(({position,length,depth},i)=>{
   output+=txt(0,tableY+5+i*4.5,'N'+(i+1)+' · ab links '+mm(position)+' · Länge '+mm(length)+' · Tiefe '+mm(depth));
  });
 }else output+=txt(0,tableY+5,'Keine Ausklinkungen');
 const sectionY=tableY+Math.max(1,shelf.notches.length)*4.5+7;
 output+=txt(0,sectionY,'Frontalschnitt C–C · Auflager','heading');
 shelf.bearings.forEach((bearing,i)=>{
  output+=section(shelf,bearing,null,i,i*(shelf.bearings.length===3?44:66),sectionY+2,true,true);
 });
 return body+drawingBlock('shelf-sections','Auflagerschnitte und Ausklinkungen',output);
}

export function ladderDrawingPages(result,frames,title,layout){
 const boreHeights=frames.map((_,index)=>frameBoreHeights(index,result.bracing?.details??[]));
 const patterns=new Map(frames.map((frame,index)=>[frame,boreHeights[index]]));
 const ladders=groupByGeometry(frames,frame=>[frame.depth,frame.height,frame.thickness,
  frame.parts.map(part=>part.solid),frame.cuts,patterns.get(frame)]);
 const shelves=groupByGeometry(result.cuts,shelf=>[shelf.length,shelf.width,shelf.thickness,shelf.material,shelf.notches,
  shelf.bearings.map(({frameId,...bearing})=>bearing)]);
 const ladderNames=[],shelfNames=[];
 ladders.forEach((group,i)=>group.positions.forEach(index=>{ladderNames[index]='L'+(i+1);}));
 shelves.forEach((group,i)=>group.positions.forEach(index=>{shelfNames[index]='F'+(i+1);}));
 const sheets=[],shelfFallbacks=new Map();
 let pending=null;
 function flush(){
  if(!pending)return;
  sheets.push([pending[0],pending[1]()]);
  pending=null;
 }
 const inContext=(draw,key)=>()=>'<g data-drawing-context="'+escape(key)+'">'+draw()+'</g>';
 function add(heading,full,compact,key=heading){
  full=inContext(full,key);
  if(compact)compact=inContext(compact,key);
  if(!compact){
   flush();
   sheets.push([heading,full()]);
  }else if(pending){
   const [other,otherFull,first]=pending;
   const divider=12+columnWidth+columnGap/2;
   try{sheets.push([other.split(' · ')[0]+' / '+heading.split(' · ')[0],
    '<g data-arrange-fixed="">'+(other==='Gesamtübersicht'?'':txt(12,32,other,'heading'))+txt(12+columnWidth+columnGap,32,heading,'heading')+
    line(divider,30,divider,191,'border')+'</g>'+
    column(first(),12)+column(compact(),12+columnWidth+columnGap),[[other,otherFull],[heading,full]]]);}
   catch(error){
    if(error.message!==tooLarge)throw error;
    sheets.push([other,otherFull()]);
    pending=[heading,full,compact];
    return;
   }
   pending=null;
  }else pending=[heading,full,compact];
 }
 const overviewFits=result.dimensions[0]<=2200;
 const overviewHeading='Gesamtübersicht';
 add(overviewHeading,()=>overview(result,frames,ladderNames,shelfNames),
  overviewFits?()=>overview(result,frames,ladderNames,shelfNames,true):null);
 for(const [index,{item,positions}] of ladders.entries()){
  const bores=patterns.get(item);
  const fits=item.cuts.length<=4&&bores.length<=2&&item.levels.length<=8;
  add('L'+(index+1)+' · Leiter · '+positions.length+' Stück',()=>ladderDetail(item,bores),
   fits?()=>ladderDetail(item,bores,true):null,'leiter/'+frames[positions[0]].id);
 }
 for(const [index,{item:shelf,positions}] of shelves.entries()){
  const lengths=new Set(shelves.map(({item})=>item.length));
  const size=lengths.size===2?(shelf.length===Math.min(...lengths)?' klein':' groß'):'';
  const heading='F'+(index+1)+' · Fachboden'+size+' · '+positions.length+' Stück';
  if(shelf.bearings.length<=3&&shelf.notches.length<=5){
   const sections=shelf.bearings.map((bearing,i)=>section(shelf,bearing,null,i,12+i*92,111,true)).join('');
   // If the compact drawing is too crowded, preserve every dimension and the
   // model's scale by producing a separate overview and larger bearing cuts.
   shelfFallbacks.set(heading,()=>{
    const context='fachboden/'+positions[0];
    const views=[[heading+' · Draufsicht und Ausklinkungen',inContext(()=>plan(shelf,true,true,false,{notchesBelow:true})+
     drawingBlock('shelf-notches','Ausklinkungen',compactNotchTable(shelf.notches)),context)()]];
    for(let i=0;i<shelf.bearings.length;i+=2){
     const details=shelf.bearings.slice(i,i+2).map((bearing,index)=>drawingBlock('shelf-bearing-'+(i+index),'Auflagerschnitt '+(i+index+1),section(shelf,bearing,null,i+index,12+index*137,34,false))).join('');
     views.push([heading+' · Auflagerschnitte '+(i+1)+'–'+Math.min(i+2,shelf.bearings.length),inContext(()=>details,context)()]);
    }
    return views;
   });
   add(heading,()=>plan(shelf,true,true)+drawingBlock('shelf-sections','Auflagerschnitte und Ausklinkungen',compactNotchTable(shelf.notches)+txt(12,112,'Frontalschnitt C–C · Auflager','heading')+sections),
    shelf.notches.length<=3&&shelf.material.length<=28?()=>shelfColumn(shelf):null,'fachboden/'+positions[0]);
   continue;
  }
  flush();
  const compactPlan=shelf.notches.length>5;
  const firstNotches=notchTable(shelf.notches.slice(0,notchRows),0,compactPlan?136:151);
  sheets.push([heading+' · Draufsicht und Ausklinkungen',plan(shelf,compactPlan)+(firstNotches?drawingBlock('shelf-notches','Ausklinkungen',firstNotches):'')]);
  for(let i=notchRows;i<shelf.notches.length;i+=33){
   sheets.push([heading+' · Ausklinkungen',notchTable(shelf.notches.slice(i,i+33),i,34)]);
  }
  for(let i=0;i<shelf.bearings.length;i+=6){
   let body='';
   const bearings=shelf.bearings.slice(i,i+6);
   for(const [index,bearing] of bearings.entries()){
    const x=12+(index%3)*92,y=27+Math.floor(index/3)*83;
    body+=drawingBlock('shelf-bearing-'+(i+index),'Auflagerschnitt '+(i+index+1),section(shelf,bearing,null,i+index,x,y,bearings.length>3));
   }
   sheets.push([heading+' · Frontalschnitt C–C durch die Sprossenauflagen',body]);
  }
 }
 for(const brace of result.bracing?.details??[]){
  add(brace.name+' · Leiter '+brace.left+'–'+brace.right,()=>braceDetail(brace,frames),
   ()=>braceDetail(brace,frames,true),'zugkreuz/'+brace.left+'/'+brace.right);
 }
 flush();
 if(!layout)return sheets.map(([subtitle,body],index)=>sheet(title,subtitle,body,index+1,sheets.length));
 const pages=[];
 function checked(subtitle,body){
  return layout.fit(sheet(title,subtitle,body,1,1));
 }
 function fullPage(subtitle,body){
  const pdf=checked(subtitle,body);
  if(pdf){pages.push(pdf);return;}
  if(subtitle===overviewHeading){
   const overviewOnly=checked(subtitle,inContext(()=>overview(result,frames,ladderNames,shelfNames,false,false),overviewHeading)());
   if(overviewOnly){
    pages.push(overviewOnly);
    overviewPositions(result,frames,ladderNames,shelfNames).forEach(([heading,table])=>fullPage(heading,table));
    return;
   }
  }
  if(shelfFallbacks.has(subtitle)){shelfFallbacks.get(subtitle)().forEach(([heading,rendered])=>fullPage(heading,rendered));return;}
  pages.push(sheet(title,subtitle,body,1,1));
 }
 for(const [subtitle,body,fallback] of sheets){
  const fitted=checked(subtitle,body);
  if(fitted)pages.push(fitted);
  else if(fallback)fallback.forEach(([heading,render])=>fullPage(heading,render()));
  else fullPage(subtitle,body);
 }
 return pages.map((page,index)=>page.replace(/(data-sheet-number="">)Blatt 1 \/ 1</,
  (_match,start)=>start+'Blatt '+(index+1)+' / '+pages.length+'<'));
}
