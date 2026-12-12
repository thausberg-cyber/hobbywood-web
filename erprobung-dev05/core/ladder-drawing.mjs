import {technicalLineStyles,interruptedContour} from './drawing-lines.mjs';

const n=value=>Number(value.toFixed(5));
const mm=value=>n(value).toLocaleString('de-DE',{maximumFractionDigits:5});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const txt=(x,y,value,cls='',anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${escape(value)}</text>`;
const line=(x,y,X,Y,cls='dim')=>`<path class="${cls}" d="M${n(x)},${n(y)} L${n(X)},${n(Y)}"/>`;
const box=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
const polygon=(points,cls)=>`<path class="${cls}" d="M${points.map(point=>point.map(n).join(',')).join(' L')} Z"/>`;
const scaleFor=(width,height,maxWidth,maxHeight)=>[1,.5,.2,.1,.05,.02,.01,.005].find(s=>width*s<=maxWidth&&height*s<=maxHeight)
 ??Math.min(maxWidth/width,maxHeight/height);
const scaleLabel=s=>'M 1:'+mm(1/s);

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

function plan(shelf,compact){
 const {length:L,width:D,thickness,height,material,bearings}=shelf,s=scaleFor(L,D,244,compact?64:82);
 const x=27,y=52,w=L*s,d=D*s,mid=y+d/2;
 let body=txt(12,33,'Draufsicht · '+scaleLabel(s)+' · Maße in mm','heading')+
  txt(285,33,'Dicke '+mm(thickness)+' · Auflagehöhe '+mm(height)+' · '+material,'','end');
 body+=polygon(shelfOutline(shelf).map(([u,v])=>[x+u*s,y+v*s]),'visible-edge');
 body+=dimX(x,x+w,y-8,y,mm(L))+dimY(y,y+d,x-8,x,mm(D));
 body+=txt(x,y+d+7,'Vorderkante')+txt(285,40,'Hinterkante oben','','end');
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
 return body+txt(12,compact?129:145,'Bezugskante für alle Längenmaße: linkes Brettende. Rücksprung an Vorder- und Hinterkante je 10 mm.');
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
 let body=txt(left+2,top+5,'Auflager '+(index+1)+' · Rahmen '+frameNo+' · '+side,'heading')+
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
 body+=txt(left+2,top+(compact?81:155),'Auflagertiefe '+mm(contact)+' mm'+(side==='mittig'?'':' · 2 mm bis Sprossenmitte'));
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
 </style><rect width="297" height="210" fill="white"/>${box(7,6,283,198,'border')}
 ${txt(12,15,title,'title')}${txt(12,22,subtitle,'heading')}${line(7,26,290,26)}
 ${body}${line(7,195,290,195)}${txt(12,200.5,'Werkzeichnung · Druck 100 % · Maße in mm')}
 ${txt(285,200.5,'Blatt '+number+' / '+total,'','end')}</svg>`;
}

export function ladderDrawingPages(result,frames,title){
 const frameNumbers=new Map(frames.map((frame,index)=>[frame.id,index+1]));
 const sheets=[];
 for(const shelf of result.cuts){
  const compactPlan=shelf.notches.length>5;
  const firstNotches=notchTable(shelf.notches.slice(0,notchRows),0,compactPlan?136:151);
  sheets.push([shelf.name+' · Draufsicht und Ausklinkungen',plan(shelf,compactPlan)+firstNotches]);
  for(let i=notchRows;i<shelf.notches.length;i+=33){
   sheets.push([shelf.name+' · Ausklinkungen',notchTable(shelf.notches.slice(i,i+33),i,34)]);
  }
  for(let i=0;i<shelf.bearings.length;i+=6){
   let body='';
   const bearings=shelf.bearings.slice(i,i+6);
   for(const [index,bearing] of bearings.entries()){
    const x=12+(index%3)*92,y=27+Math.floor(index/3)*83;
    body+=section(shelf,bearing,frameNumbers.get(bearing.frameId),i+index,x,y,bearings.length>3);
   }
   sheets.push([shelf.name+' · Schnitt A–A durch die Sprossenauflagen',body]);
  }
 }
 return sheets.map(([subtitle,body],index)=>sheet(title,subtitle,body,index+1,sheets.length));
}
