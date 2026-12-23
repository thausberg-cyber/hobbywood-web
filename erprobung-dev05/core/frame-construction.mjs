import {frameMemberModel, frameMemberPart, frameMemberSheets, frameMemberPieces} from './frame-members.mjs?v=leiter-oberboden';
import {frameShelfModel, frameShelfPart, frameShelfSheet, frameShelfLapSheet, FRAME_SHELF_SLIDING_LABEL} from './frame-shelf.mjs?v=masszahlen';
import {frameFillingFieldsModel, frameFieldParts, frameFieldsSheet} from './frame-fields.mjs';

// Frame construction rules and drawing geometry carried over from the frame workbench.


function frameConnectorData(m){
 if(!m.ok||!m.def||!m.def.connector&&!m.def.loose)return null;
 const {p,d,def}=m,type=def.loose?'loose-tenon':def.connector,F=def.mitre?Math.hypot(p.verticalWidth,p.horizontalWidth):d.joiningWidth;
 const axes=def.loose?[F/2]:type==='biscuit'?[p.biscuitCenter]:(d.faceAxes||d.axes),rows=def.loose?[p.thickness/2]:d.rows;
 const item=type==='dowel'?{diameter:p.connectorDiameter,length:p.connectorLength}:type==='angle'?{diameter:p.connectorDiameter,legHorizontal:p.angleLegHorizontal,legVertical:p.angleLegVertical,radius:p.angleRadius}:type==='biscuit'?{length:BISCUIT_PROFILES[p.biscuitSize].length,width:BISCUIT_PROFILES[p.biscuitSize].width,thickness:BISCUIT_PROFILES[p.biscuitSize].thickness}:{side:d.looseSide,hypotenuse:2*p.looseDepth,thickness:p.thickness/3};
 return {type,F,D:p.thickness,axes:[...axes],rows:[...rows],item,depth:type==='dowel'?d.boreDepth:type==='biscuit'?p.biscuitDepth:type==='loose-tenon'?p.looseDepth:null,insertion:type==='dowel'?p.connectorLength/2:type==='biscuit'?item.width/2:type==='loose-tenon'?p.looseDepth:null,air:type==='dowel'||type==='angle'?p.glueAir:type==='biscuit'?p.biscuitDepth-item.width/2:0,count:type==='loose-tenon'?1:axes.length*rows.length};
}

function frameSectionConnectorDimensions(m,which,{ax,ay,bx,by,q,ext,layout:L}){
 const data=frameConnectorData(m);if(!data)return '';
 const {p,def,d}=m,{type,item,D,rows}=data,B=p.horizontalWidth,V=p.verticalWidth;
 const n=v=>Number(v.toFixed(4)),f=ff,e=fe;
 const line=(x,y,X,Y)=>`<path d="M${n(x)},${n(y)} L${n(X)},${n(Y)}" class="dim"/>`;
 const text=(x,y,s,anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="measure" text-anchor="${anchor}">${e(s)}</text>`;
 const mark=(x,y)=>line(x-1,y-1,x+1,y+1);
 const dh=(x,X,y,o,label,outside=false)=>`<g data-connector-dimension="${e(label)}">${line(x,o,x,y+1)}${line(X,o,X,y+1)}${line(outside?x-label.length*1.5-2:x,y,X,y)}${mark(x,y)}${mark(X,y)}${text(outside?x-2:(x+X)/2,y-1.5,label,outside?'end':'middle')}</g>`;
 const dv=(y,Y,x,o,label)=>`<g data-connector-dimension="${e(label)}">${line(o,y,x+1,y)}${line(o,Y,x+1,Y)}${line(x,y,x,Y)}${mark(x,y)}${mark(x,Y)}<text transform="translate(${n(x-1.5)} ${n((y+Y)/2)}) rotate(-90)" class="measure" text-anchor="middle">${e(label)}</text></g>`;
 let a=`<g data-section-connector-dimensions="${which}" data-connector-type="${type}">`;
 // Locate all rows through D, with a grouped pitch if there are many.
 const groups=rows.length>1?[[0,rows[0],f(rows[0])],[rows[0],rows.at(-1),(rows.length-1>1?(rows.length-1)+' × ':'')+f(rows[1]-rows[0])]]:[[0,rows[0],f(rows[0])]];
 for(const [lo,hi,label]of groups)a+=which===1?dh(ax+lo*q,ax+hi*q,ay+B*q+ext+7,ay+B*q+ext,label):dv(by+lo*q,by+hi*q,bx+V*q+5,bx+V*q,label);
 // Position along the rail, measured in the actual section projection.
 const axes=type==='loose-tenon'?[Math.hypot(V,B)/2]:type==='biscuit'?[p.biscuitCenter]:d.axes;
 const positions=axes.map(v=>def.mitre?v/Math.SQRT2:v);
 const seesAxes=def.mitre||which===1&&p.through==='vertical'||which===2&&p.through==='horizontal';
 const staggerDowelDimensions=type==='dowel'&&L.id!=='tall';
 if(seesAxes){
  const chain=[[0,positions[0],(staggerDowelDimensions?'':'a = ')+f(positions[0])]];
  if(positions.length>1)chain.push([positions[0],positions.at(-1),(positions.length>2?(positions.length-1)+' × ':'')+f(positions[1]-positions[0])]);
  for(const [index,[lo,hi,label]]of chain.entries()){
   const stagger=staggerDowelDimensions?index*5:0;
   const outside=!!stagger&&(hi-lo)*q<label.length*1.6;
   a+=which===1?dv(ay+lo*q,ay+hi*q,ax-5-stagger,ax,label):dh(bx+(V-hi)*q,bx+(V-lo)*q,by+D*q+7+stagger,by+D*q,label,outside);
  }
 }
 const center=seesAxes?positions[0]:which===1?B:V;
 const thickness=type==='biscuit'?4:type==='loose-tenon'?item.thickness:item.diameter;
 const row=rows[0],lo=row-thickness/2,hi=row+thickness/2;
 const label=type==='dowel'||type==='angle'?'Ø '+f(thickness):'t = '+f(thickness);
 if(which===1||!staggerDowelDimensions)
  a+=which===1?dh(ax+lo*q,ax+hi*q,ay+center*q+5,ay+center*q,label):dv(by+lo*q,by+hi*q,bx+(V-center)*q+6,bx+(V-center)*q,label);
 // The straight legs are parallel to these two views: true leg dimensions.
 if(type==='angle'){
  const length=which===1?item.legVertical:item.legHorizontal;
  a+=which===1?dv(ay+center*q,ay+(center+length)*q,ax-11,ax,'S = '+f(length)):dh(bx+(V-center-length)*q,bx+(V-center)*q,by+D*q+11,by+D*q,'S = '+f(length));
 }
 // A leader points into the existing projected connector contour. All oblique
 // connector / tool sizes are explicit true-size callouts at that same cut.
 const compactDowel=L.id==='compact'&&type==='dowel';
 const wideDowelSection=L.id==='wide'&&type==='dowel'&&which===2;
 const nearDowelCallout=compactDowel||wideDowelSection;
 const notes=type==='dowel'?(which===1?['Dübel Ø '+f(item.diameter)+' × '+f(item.length),data.count+' je Ecke']:['Bohrtiefe '+f(data.depth)+' je Teil','Einstecktiefe '+f(data.insertion)+' · Luft '+f(data.air)]):type==='biscuit'?(which===1?['Lamelle '+p.biscuitSize+': '+f(item.length)+' × '+f(item.width)+' × 4']:['Fräsung '+f(p.biscuitSlotLength)+' × 4','Tiefe '+f(data.depth)+' · Einsteckung '+f(data.insertion),'Luft '+f(data.air)+' je Teil']):type==='loose-tenon'?(which===1?['Falscher Zapfen: t = '+f(item.thickness),'Katheten '+f(item.side)+' / '+f(item.side),'Hypotenuse '+f(item.hypotenuse)]:['Einstecktiefe '+f(data.depth)+' je Teil','rechtwinklig zur Gehrung']):(which===1?['Winkeldübel Ø '+f(item.diameter),'Achsradius R '+f(item.radius)]:['Bohrtiefe S + '+f(p.glueAir),'Luft '+f(p.glueAir)+' je Ende']);
 const noteX=ax+D*q+7;
 const box=nearDowelCallout?(which===1?{x:noteX,y:ay+8,w:286-noteX}:{x:bx-ext,y:by+D*q+24,w:286-bx+ext}):
  L.id==='tall'?(which===1?{x:157,y:ay+B*q+ext+23,w:45}:{x:110,y:L.data.y+frameWrappedRows(frameSheetRows(p,def,d),L.data.w).length*L.data.step+6,w:87}):L.id==='wide'?(which===1?{x:254,y:72,w:32}:{x:254,y:112,w:32}):(which===1?{x:184,y:88,w:101}:{x:185,y:171,w:100});
 const wrapped=frameWrappedRows(compactDowel&&which===1?[notes.join(' · ')]:notes,box.w);
 const ruleLength=nearDowelCallout?Math.min(box.w,Math.max(...wrapped.map(note=>note.length))*1.12):box.w;
 const px=which===1?ax+row*q:bx+(V-center)*q,py=which===1?ay+center*q:by+row*q;
 const noteBaseline=box.y-(nearDowelCallout?3.5:2);
 let leader;
 if(which===1){
  const outside=ax+D*q+2;
  leader=line(px,py,outside,py)+line(outside,py,outside,noteBaseline);
  if(compactDowel)leader+=line(outside,noteBaseline,box.x-2,noteBaseline);
 }else if(nearDowelCallout){
  // Keep the leader outside the dimension chain under the second section.
  const outside=box.x-2;
  leader=line(px,py,outside,py)+line(outside,py,outside,noteBaseline);
 }else leader=line(px,py,px,by+D*q+2)+line(px,by+D*q+2,box.x-2,noteBaseline);
 a+=`<g data-connector-size-callout="${type}" data-true-size="true">`+leader+line(box.x-2,noteBaseline,box.x+ruleLength,noteBaseline);
 wrapped.forEach((note,i)=>{a+=`<text x="${n(box.x)}" y="${n(box.y+i*3.2)}" class="connector-note">${e(note)}</text>`;});
 return a+'</g></g>';
}

const uniq=a=>[...new Set(a.filter(Number.isFinite).map(v=>Number(v.toFixed(9))))].sort((a,b)=>a-b);

function frameProfileInterval(m){const {p,d}=m;if(!d.profile)return null;const r=d.profile;return p.profileFace==='front'?[r.offset,r.offset+r.width]:[p.thickness-r.offset-r.width,p.thickness-r.offset];}

function frameCornerMaterial(m,x,y,z){
 const {p,def,d}=m,V=p.verticalWidth,B=p.horizontalWidth,D=p.thickness;
 if(x<0||y<0||z<0||z>D)return null;
 const swapped=p.through==='horizontal',r=swapped?y:x,t=swapped?x:y,R=swapped?B:V,J=swapped?V:B;
 const receiver=swapped?'horizontal':'vertical',joining=swapped?'vertical':'horizontal';
 const interval=frameProfileInterval(m),profile=interval&&z>interval[0]&&z<interval[1],depth=d.profile?.depth||0;
 if(r>=R&&t>=J)return null;
 if(profile&&p.joint==='lap'&&r>=R-depth&&t>=J-depth)return null;
 if(profile&&p.joint!=='lap'){
  if(r<R&&t<J){
   if(t>=J-depth)return r<R-depth?receiver:null;
   const main=p.joint.startsWith('tenon')&&z>D/3&&z<2*D/3;
   return main||r>=R-depth?joining:receiver;
  }
  if(r<R)return r<R-depth?receiver:null;
  return t<J-depth?joining:null;
 }
 if(r>=R)return joining;if(t>=J)return receiver;
 if(p.joint==='lap')return z<D/2?'horizontal':'vertical';
 if(p.joint.startsWith('tenon'))return z>D/3&&z<2*D/3?joining:receiver;
 return receiver;
}

function frameMaterial(m,x,y,z){
 const {p}=m,W=p.width,H=p.height,V=p.verticalWidth,B=p.horizontalWidth;
 if(x<0||x>W||y<0||y>H||z<0||z>p.thickness)return null;
 const localX=Math.min(x,W-x),lower=H-(p.bottomClearance||0),upper=p.topRecess||0;
 if(y>lower||y<upper)return localX<V?'vertical':null;
 const localY=Math.min(y-upper,lower-y);
 return frameCornerMaterial(m,localX,localY,z);
}

function frameGeometry(m,clip={}){
 if(m.def.mitre)throw Error('Die rechtwinklige Profilgeometrie ist nicht für Gehrungen bestimmt.');
 const {p,d}=m,W=p.width,H=p.height,V=p.verticalWidth,B=p.horizontalWidth,D=p.thickness,dep=d.profile?.depth||0;
 const lower=H-(p.bottomClearance||0),upper=p.topRecess||0;
 const xs=uniq([0,V-dep,V,W-V,W-V+dep,W,...(clip.xMax!==undefined?[clip.xMax]:[])]),ys=uniq([0,upper,upper+B-dep,upper+B,lower-B,lower-B+dep,lower,H,...(clip.yMin!==undefined?[clip.yMin]:[])]),zs=uniq([0,D,...(m.def.division?Array.from({length:m.def.division-1},(_,i)=>D*(i+1)/m.def.division):[]),...(frameProfileInterval(m)||[])]);
 const nx=xs.length-1,ny=ys.length-1,nz=zs.length-1,cells=new Map(),at=(i,j,k)=>cells.get(i+','+j+','+k)||null;
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){const mat=frameMaterial(m,(xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2,(zs[k]+zs[k+1])/2);if(mat&&(clip.xMax===undefined||(xs[i]+xs[i+1])/2<clip.xMax)&&(clip.yMin===undefined||(ys[j]+ys[j+1])/2>clip.yMin))cells.set(i+','+j+','+k,mat);}
 const groups=new Map(),pointKey=p=>p.map(v=>Number(v.toFixed(8))).join(','),edgeKey=(a,b)=>[pointKey(a),pointKey(b)].sort().join('|');
 function face(axis,plane,a,b,pts){if(a===b)return;const key=[axis,plane,[a||'void',b||'void'].sort().join(':')].join('|');if(!groups.has(key))groups.set(key,new Map());const edges=groups.get(key);for(let i=0;i<4;i++){const p=pts[i],q=pts[(i+1)%4],id=edgeKey(p,q);if(edges.has(id))edges.delete(id);else edges.set(id,{p,q});}}
 for(let i=0;i<=nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)face('x',xs[i],at(i-1,j,k),at(i,j,k),[[xs[i],ys[j],zs[k]],[xs[i],ys[j+1],zs[k]],[xs[i],ys[j+1],zs[k+1]],[xs[i],ys[j],zs[k+1]]]);
 for(let j=0;j<=ny;j++)for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)face('y',ys[j],at(i,j-1,k),at(i,j,k),[[xs[i],ys[j],zs[k]],[xs[i+1],ys[j],zs[k]],[xs[i+1],ys[j],zs[k+1]],[xs[i],ys[j],zs[k+1]]]);
 for(let k=0;k<=nz;k++)for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)face('z',zs[k],at(i,j,k-1),at(i,j,k),[[xs[i],ys[j],zs[k]],[xs[i+1],ys[j],zs[k]],[xs[i+1],ys[j+1],zs[k]],[xs[i],ys[j+1],zs[k]]]);
 const edges=new Map();for(const group of groups.values())for(const edge of group.values())edges.set(edgeKey(edge.p,edge.q),edge);
 return {xs,ys,zs,nx,ny,nz,at,edges:[...edges.values()]};
}

function frameProjectedEdges(m,view,clip={}){
 const g=frameGeometry(m,clip),{p}=m,eps=Math.min(p.thickness,p.verticalWidth,p.horizontalWidth)*1e-5;
 const index=(a,v)=>{if(v<a[0]||v>a.at(-1))return -1;for(let i=0;i<a.length-1;i++)if(v>=a[i]&&v<a[i+1])return i;return -1;};
 const projection=P=>view==='front'?[P[0],P[1],P[2]]:view==='side'?[P[2],P[1],P[0]]:[P[0],P[2],P[1]];
 function first(u,v){
  if(view==='front'){const i=index(g.xs,u),j=index(g.ys,v);if(i<0||j<0)return Infinity;for(let k=0;k<g.nz;k++)if(g.at(i,j,k))return g.zs[k];return Infinity;}
  if(view==='side'){const k=index(g.zs,u),j=index(g.ys,v);if(k<0||j<0)return -Infinity;for(let i=g.nx-1;i>=0;i--)if(g.at(i,j,k))return g.xs[i+1];return -Infinity;}
  const i=index(g.xs,u),k=index(g.zs,v);if(i<0||k<0)return Infinity;for(let j=0;j<g.ny;j++)if(g.at(i,j,k))return g.ys[j];return Infinity;
 }
 const out=new Map();for(const edge of g.edges){const A=projection(edge.p),B=projection(edge.q);if(Math.hypot(A[0]-B[0],A[1]-B[1])<eps)continue;const mid=[(A[0]+B[0])/2,(A[1]+B[1])/2],horizontal=Math.abs(A[1]-B[1])<eps,depth=A[2];let visible=false;
  for(const sign of [-1,1]){const front=first(mid[0]+(horizontal?0:sign*eps),mid[1]+(horizontal?sign*eps:0));if(view==='side'?front<=depth+eps:front>=depth-eps)visible=true;}
  const points=[A.slice(0,2),B.slice(0,2)],key=points.map(v=>v.map(x=>Number(x.toFixed(8))).join(',')).sort().join('|'),old=out.get(key);if(!old||visible)out.set(key,{a:points[0],b:points[1],visible});
 }
 return [...out.values()];
}

const hwNumber=v=>typeof v==='number'&&Number.isFinite(v);

const hwString=(v,max=2000)=>typeof v==='string'&&v.length<=max;

function hwFramePart(p){
 if(fnum(p.bottomClearance)>0||fnum(p.topRecess)>0)throw Error('Beschlagbohrungen sind für Rahmen mit zurückgesetzten Querhölzern noch nicht hinterlegt.');
 const {width:W,height:H,thickness:D,verticalWidth:V,horizontalWidth:B}=p;
 if(![W,H,D,V,B].every(v=>hwNumber(v)&&v>0)||W<=2*V||H<=2*B)throw Error('Rahmengrundmaße zuerst vollständig eingeben.');
 const voids=[{x:V,y:B,width:W-2*V,height:H-2*B,z:0,depth:D}];
 if(p.filling){const f=p.filling,F=Number(f.rebateWidth),web=Number(f.frontWeb);if(!hwNumber(F)||!hwNumber(web)||F<=0||F>=Math.min(V,B)||web<=0||web>=D)throw Error('Füllungsquerschnitt zuerst prüfen.');voids.push({x:V-F,y:B-F,width:W-2*(V-F),height:H-2*(B-F),z:web,depth:D-web});}
 return {id:'frame-front',label:'Rahmentür',width:W,height:H,thickness:D,voids,keepouts:[{x:0,y:0,width:V,height:B},{x:W-V,y:0,width:V,height:B},{x:0,y:H-B,width:V,height:B},{x:W-V,y:H-B,width:V,height:B}]};
}

function hwContext(project){
 const p=project.woodDrawingDraft||project.woodDrawing?.params||{};
 if(p.kind!=='frame-construction-v1')throw Error('Den ersten Beschlagtest bitte in einer Rahmen-Konstruktion bearbeiten.');
 const numeric={...p};for(const k of ['width','height','thickness','verticalWidth','horizontalWidth'])numeric[k]=typeof p[k]==='number'?p[k]:typeof p[k]==='string'&&p[k].trim()?Number(p[k].replace(',','.')):NaN;
 if(p.filling)numeric.filling=Object.fromEntries(Object.entries(p.filling).map(([k,v])=>[k,k==='kind'?v:typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v.replace(',','.')):null]));
 const part=hwFramePart(numeric);
 return {protocol:1,projectId:String(project.id),revision:project.hardware?.revision||0,title:String(project.title||'Rahmen'),material:String(p.material||''),parts:[part],parameters:{width:part.width,height:part.height,thickness:part.thickness,verticalWidth:numeric.verticalWidth,horizontalWidth:numeric.horizontalWidth,joint:p.joint||'',filling:numeric.filling||null},decisions:String(project.knowledge||'').slice(-16000),purchaseChoices:[...(project.purchasedParts||[]).filter(p=>p.source!=='hardware-research').map(p=>({id:'p:'+p.id,label:String(p.item||''),quantity:String(p.quantity||'')})),...(project.hardwareParentPurchases||[])],existingOperations:project.hardware?.applied?.flatMap(v=>v.operations)||[]};
}

function hwGeometryKey(context){return JSON.stringify({parts:context.parts,parameters:context.parameters,material:context.material});}

const hwRectOverlap=(a,b)=>a.x<b.x+b.width-1e-6&&a.x+a.width>b.x+1e-6&&a.y<b.y+b.height-1e-6&&a.y+a.height>b.y+1e-6;

function hwFootprint(o){return o.type==='bore'?{x:o.x-o.diameter/2,y:o.y-o.diameter/2,width:o.diameter,height:o.diameter}:{x:o.x,y:o.y,width:o.width,height:o.height};}

function hwHitsRect(o,r){if(o.type!=='bore')return hwRectOverlap(hwFootprint(o),r);const x=Math.max(r.x,Math.min(o.x,r.x+r.width)),y=Math.max(r.y,Math.min(o.y,r.y+r.height));return (o.x-x)**2+(o.y-y)**2<(o.diameter/2)**2-1e-6;}

function hwOperationCheck(o,part){
 const issues=[];if(!o||!['bore','pocket','slot','cutout'].includes(o.type)||!['front','back'].includes(o.face)||o.partId!==part.id)return ['Bearbeitungsart, Fläche oder Bauteil nicht unterstützt.'];
 const nums=['x','y','depth',...(o.type==='bore'?['diameter']:['width','height'])];
 if(nums.some(k=>!hwNumber(o[k]))||o.x<0||o.y<0||o.depth<=0||o.depth>part.thickness||o.type==='bore'&&o.diameter<=0||o.type!=='bore'&&(o.width<=0||o.height<=0))return ['Bearbeitungsmaße unvollständig oder außerhalb der Materialdicke.'];
 if(o.type==='cutout'&&o.depth!==part.thickness)issues.push('Ein Durchbruch muss die volle Bauteildicke durchdringen.');
 if(o.type==='slot'&&o.shape!=='rectangular')issues.push('Nur ausdrücklich rechteckige Nuten sind bisher unterstützt.');
 const r=hwFootprint(o);if(r.x<0||r.y<0||r.x+r.width>part.width||r.y+r.height>part.height)issues.push('Bearbeitung überschreitet die Bauteilkante.');
 const z=o.face==='back'?part.thickness-o.depth:0;
 for(const v of part.voids||[])if(z<v.z+v.depth-1e-6&&z+o.depth>v.z+1e-6&&hwHitsRect(o,v))issues.push('Bearbeitung überschneidet Rahmenöffnung oder Falz.');
 for(const area of part.keepouts||[])if(hwHitsRect(o,area))issues.push('Bearbeitung liegt im freizuhaltenden Bereich einer Rahmenecke.');
 return issues;
}

function hwOperationsCheck(ops,context){
 if(!Array.isArray(ops)||ops.length>20)return ['Ungültige Anzahl von Bearbeitungen.'];
 const issues=[];const ids=new Set();for(const o of ops){if(!hwString(o.id,80)||!o.id||ids.has(o.id))issues.push('Bearbeitungskennungen müssen eindeutig sein.');ids.add(o.id);const p=context.parts.find(p=>p.id===o.partId);issues.push(...(p?hwOperationCheck(o,p):['Zielbauteil fehlt.']));}
 for(let i=0;i<ops.length;i++)for(let j=i+1;j<ops.length;j++){const a=ops[i],b=ops[j];if(a.partId!==b.partId)continue;const p=context.parts.find(p=>p.id===a.partId);if(!p)continue;
  if(!['x','y','depth'].every(k=>hwNumber(a[k])&&hwNumber(b[k])))continue;
  const az=a.face==='back'?p.thickness-a.depth:0,bz=b.face==='back'?p.thickness-b.depth:0;
  if(az>=bz+b.depth-1e-6||bz>=az+a.depth-1e-6)continue;
  const hit=a.type==='bore'&&b.type==='bore'?(a.x-b.x)**2+(a.y-b.y)**2<((a.diameter+b.diameter)/2)**2-1e-6:a.type==='bore'?hwHitsRect(a,hwFootprint(b)):b.type==='bore'?hwHitsRect(b,hwFootprint(a)):hwRectOverlap(hwFootprint(a),hwFootprint(b));
  if(hit)issues.push('Bearbeitungen '+a.id+' / '+b.id+' überschneiden sich.');
 }
 return [...new Set(issues)];
}

function hwMachiningCheck(p){
 if(!p.hardwareMachining)return [];
 try{const c=hwContext({id:'geometry',title:'geometry',woodDrawingDraft:p});if(p.hardwareMachining.geometryKey!==hwGeometryKey(c))return ['Übernommene Beschlagbearbeitungen passen nicht mehr zum Rahmenstand. Erneut prüfen.'];return hwOperationsCheck(p.hardwareMachining.operations,c);}catch(e){return [e.message];}
}

function hwMachiningSvg(part,ops,{title='Beschlagbearbeitungen',status='Bestätigter Beschlagvorschlag',pageLabel='1/1'}={}){
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),n=v=>Number(v.toFixed(3));
 const s=[1,.5,.2,.1,.05,.02,.01,.005].find(s=>part.width*s<=90&&part.height*s<=215)||.005;
 const x=24,y=40,w=part.width*s,h=part.height*s;
 const tx=(x,y,t,size=2.6)=>'<text x="'+n(x)+'" y="'+n(y)+'" font-size="'+size+'">'+esc(t)+'</text>';
 let a='<rect x="7" y="6" width="196" height="285" fill="white" stroke="#25372e" stroke-width=".2"/>'+tx(12,15,'look, talk ’n build · '+String(title).slice(0,65),3.5)+tx(12,23,String(status).slice(0,100),2.5);
 a+='<rect x="'+x+'" y="'+y+'" width="'+n(w)+'" height="'+n(h)+'" fill="#eee3d0" stroke="#25372e" stroke-width=".3"/>';
 for(const v of part.voids||[])a+='<rect x="'+n(x+v.x*s)+'" y="'+n(y+h-(v.y+v.height)*s)+'" width="'+n(v.width*s)+'" height="'+n(v.height*s)+'" fill="'+(v.z===0?'white':'none')+'" stroke="#758078" stroke-width=".15" '+(v.z>0?'stroke-dasharray="1 1"':'')+'/>';
 ops.forEach((o,i)=>{const xx=x+o.x*s,yy=y+h-o.y*s,attrs=' fill="none" stroke="#155f8e" stroke-width=".22"'+(o.face==='back'?' stroke-dasharray="1 .5"':'');
  a+=o.type==='bore'?'<circle cx="'+n(xx)+'" cy="'+n(yy)+'" r="'+n(o.diameter*s/2)+'"'+attrs+'/>':'<rect x="'+n(xx)+'" y="'+n(yy-o.height*s)+'" width="'+n(o.width*s)+'" height="'+n(o.height*s)+'"'+attrs+'/>';
  a+=tx(xx+2,yy-1,String(i+1),2.4);
 });
 a+='<path d="M'+(x-7)+','+y+' V'+n(y+h)+' M'+x+','+n(y+h+7)+' H'+n(x+w)+'" fill="none" stroke="#758078" stroke-width=".15"/>';
 a+=tx(x,n(y+h+12),part.width+' mm')+'<text transform="translate('+(x-10)+' '+n(y+h/2)+') rotate(-90)" font-size="2.6">'+esc(part.height)+' mm</text>';
 a+=tx(118,40,'Bearbeitungsmaße in mm',3)+tx(118,46,'Nr. · Typ / Seite · x / y · Größe · Tiefe',2.2);
 ops.forEach((o,i)=>{
  const size=o.type==='bore'?'Ø '+n(o.diameter):n(o.width)+' × '+n(o.height);const yy=54+i*9;
  a+=tx(118,yy,(i+1)+'. '+({bore:'Bohrung',pocket:'Tasche',slot:'Nut',cutout:'Durchbruch'}[o.type])+' '+(o.face==='back'?'hinten':'vorn'),2.4);
  a+=tx(118,yy+3.6,'x '+n(o.x)+' / y '+n(o.y)+' · '+size+' · t '+n(o.depth),2.2);
 });
 a+=tx(12,268,'Ursprung: unten links, Blick von vorn. x nach rechts; y nach oben.',2.5)+tx(12,273,'Hintere Bearbeitungen gestrichelt; keine gespiegelte Rückseitenansicht.',2.5)+tx(12,278,'Rechteck: x/y = untere linke Ecke. Bohrung: x/y = Mittelpunkt.',2.4)+tx(12,285,'Maßstab 1:'+n(1/s)+' · Druck 100 % · Materialdicke '+part.thickness+' mm',2.4)+tx(192,285,pageLabel,2.4);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" role="img" aria-label="Beschlagbearbeitungen mit Bezugskanten"><style>text{font-family:Arial;fill:#25372e}</style>'+a+'</svg>';
}

const FRAME_FILLING_FIELDS=[['frontWeb','Vorderer Holzsteg'],['frontPadding','Einlage vor dem Spiegel'],['mirrorThickness','Spiegeldicke'],['backPadding','Einlage hinter dem Spiegel'],['rebateWidth','Falzbreite ab lichter Rahmenkante'],['sideClearance','Randspiel je Spiegelkante'],['beadInnerThickness','Glasleistendicke im inneren Bereich'],['beadWidth','Gesamte Glasleistenbreite'],['beadOuterWidth','Äußere Befestigungsauflage der Glasleiste: Breite']];

const fnum=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v.replace(',','.')):NaN;

function frameBeadType(input){return input?.kind==='mirror-stepped-v1'?'rebated':input?.beadType||'plain';}

function frameFillingType(input){return input?.kind==='mirror-stepped-v1'?'mirror':input?.fillingType||'panel';}

function frameFillingFields(input){
 const plain=frameBeadType(input)==='plain',mirror=frameFillingType(input)==='mirror';
 return FRAME_FILLING_FIELDS.filter(([k])=>!plain||k!=='beadOuterWidth').map(([k,label])=>[k,({beadWidth:plain?'Leistenbreite':'Gesamte Leistenbreite',beadInnerThickness:plain?'Leistendicke':'Leistendicke im Falz',mirrorThickness:mirror?'Spiegeldicke':'Füllungsdicke',frontPadding:mirror?'Einlage vor dem Spiegel':'Einlage vor der Füllung',backPadding:mirror?'Einlage hinter dem Spiegel':'Einlage hinter der Füllung'})[k]||label]);
}

function frameFillingNew(frame){
 const D=fnum(frame?.thickness),ratio=frame?.joint==='tenon_rebate1'?1/3:2/3;
 const memberWidths=(Array.isArray(frame?.members)?frame.members:[]).map(m=>fnum(m?.width)).filter(w=>w>0);
 const maxRebate=Math.floor(Math.min(...memberWidths)/3*10)/10;
 return {kind:'frame-retained-v1',fillingType:'panel',beadType:'plain',panelMaterial:'',frontWeb:Number.isFinite(D)?(ratio===1/3?D*2/3:D/3):'',rebateWidth:Number.isFinite(D)?Math.min(D*2/3,maxRebate||Infinity):'',frontPadding:0,backPadding:0,sideClearance:'',mirrorThickness:'',beadWidth:'',beadInnerThickness:''};
}

function frameFillingSelect(input,field,value){
 const result={...input,kind:'frame-retained-v1',beadType:frameBeadType(input),fillingType:frameFillingType(input),[field]:value};
 return result;
}

function frameFillingSignature(input){if(!input)return null;const values=[input.kind,...FRAME_FILLING_FIELDS.map(([k])=>Number.isFinite(fnum(input[k]))?fnum(input[k]):String(input[k]??''))];if(input.kind==='frame-retained-v1')values.push(frameBeadType(input),frameFillingType(input),input.panelMaterial??'');return JSON.stringify(values);}

function frameFillingModel(frame){
 const raw=frame?.filling,errors=[],p={kind:raw?.kind};
 if(!raw)return {ok:true,enabled:false,errors};
 const legacy=raw.kind==='mirror-stepped-v1',beadType=frameBeadType(raw),fillingType=frameFillingType(raw),plain=beadType==='plain';
 if(!legacy&&raw.kind!=='frame-retained-v1')errors.push('Unbekannte Füllungskonstruktion.');
 if(!['plain','rebated'].includes(beadType))errors.push('Leistenform einfach oder überfälzt wählen.');
 if(!['mirror','glass','panel'].includes(fillingType))errors.push('Füllung auswählen.');
 if(!legacy){p.beadType=beadType;p.fillingType=fillingType;p.panelMaterial=String(raw.panelMaterial??'');if(p.panelMaterial.length>150)errors.push('Materialbezeichnung zu lang.');}
 const allowed=new Set(['kind',...FRAME_FILLING_FIELDS.map(([k])=>k),...(!legacy?['beadType','fillingType','panelMaterial']:[])]);
 if(Object.keys(raw).some(k=>!allowed.has(k)))errors.push('Unbekannte Füllungsangabe.');
 for(const [k,label]of FRAME_FILLING_FIELDS){
  if(plain&&k==='beadOuterWidth'){if(raw[k]!==undefined){p[k]=raw[k]===''?'':fnum(raw[k]);if(p[k]!==''&&(!Number.isFinite(p[k])||p[k]<0||p[k]>1000))errors.push(label+': gültiges Maß eingeben.');}continue;}
  p[k]=fnum(raw[k]);if(!Number.isFinite(p[k])||p[k]<0||p[k]>1000||!['frontPadding','backPadding','sideClearance'].includes(k)&&p[k]===0)errors.push(label+': gültiges Maß eingeben.');
 }
 const D=fnum(frame.thickness),V=fnum(frame.verticalWidth),B=fnum(frame.horizontalWidth),W=fnum(frame.width),H=fnum(frame.height);
 if([D,V,B,W,H].some(v=>!Number.isFinite(v)||v<=0))errors.push('Zuerst die fünf Rahmengrundmaße eingeben.');
 if(errors.length)return {ok:false,enabled:true,errors,p};
 const rebateDepth=D-p.frontWeb,mirrorFront=p.frontWeb+p.frontPadding,mirrorBack=mirrorFront+p.mirrorThickness,beadFront=mirrorBack+p.backPadding,beadBack=beadFront+p.beadInnerThickness,rearProjection=beadBack-D;
 const beadOuter=plain?p.rebateWidth:p.rebateWidth+p.beadOuterWidth,beadStart=beadOuter-p.beadWidth,mirrorEdge=p.rebateWidth-p.sideClearance,overlap=mirrorEdge-beadStart;
 const openingWidth=W-2*V,openingHeight=H-2*B,mirrorWidth=openingWidth+2*mirrorEdge,mirrorHeight=openingHeight+2*mirrorEdge;
 if(rebateDepth<=0)errors.push('Der Holzsteg muss kleiner als die Rahmendicke sein.');
 if(beadFront>=D)errors.push('Füllung und Einlagen lassen im Falz keinen Platz für die Halteleiste.');
 if(!plain&&rearProjection<=0)errors.push('Für die überfälzte Leiste muss eine positive Dicke auf der Rahmenrückseite bleiben.');
 if(p.rebateWidth>=Math.min(V,B)||beadOuter>=Math.min(V,B))errors.push('Falz oder äußere Befestigungsauflage überschreitet die Rahmenholzbreite.');
 if(plain&&p.beadWidth>p.rebateWidth)errors.push('Die einfache Leiste ist breiter als der Falz. Bitte die Leistenbreite passend eingeben.');
 if(mirrorEdge<=0||overlap<=0)errors.push('Füllungsauflage und Überdeckung durch die Halteleiste müssen positiv sein.');
 if(beadStart<0)errors.push('Die Halteleiste würde in die lichte Rahmenöffnung ragen.');
 if(overlap>mirrorEdge)errors.push('Die Leistenüberdeckung überschreitet den Füllungseinstand.');
 if(openingWidth<=0||openingHeight<=0||mirrorWidth<=0||mirrorHeight<=0)errors.push('Die Füllung benötigt eine positive lichte Rahmenöffnung.');
 const fillingLabel=({mirror:'Spiegel',glass:'Glasfüllung',panel:'Füllung'})[fillingType];
 return {ok:!errors.length,enabled:true,errors,p,beadType,fillingType,fillingLabel,beadOuter,thickness:D,railWidth:V,frameWidth:W,frameHeight:H,verticalWidth:V,horizontalWidth:B,joint:frame.joint,through:frame.through,beadJoint:'mitre',rebateDepth,mirrorFront,mirrorBack,beadFront,beadBack,rearProjection,beadStart,mirrorEdge,overlap,openingWidth,openingHeight,mirrorWidth,mirrorHeight};
}

function frameFillingAssembly(m){
 if(!m?.ok||!m.enabled)return null;
 const p=m.p,W=m.frameWidth,H=m.frameHeight,V=m.verticalWidth,B=m.horizontalWidth;
 const out=m.beadOuter,ox=V-out,oy=B-out,ix=V-m.beadStart,iy=B-m.beadStart;
 const beads=[
  {id:'top',points:[[ox,oy],[W-ox,oy],[W-ix,iy],[ix,iy]]},
  {id:'right',points:[[W-ox,oy],[W-ox,H-oy],[W-ix,H-iy],[W-ix,iy]]},
  {id:'bottom',points:[[W-ox,H-oy],[ox,H-oy],[ix,H-iy],[W-ix,H-iy]]},
  {id:'left',points:[[ox,H-oy],[ox,oy],[ix,iy],[ix,H-iy]]}
 ];
 const beadSection=m.beadType==='plain'?[[m.beadStart,m.beadFront],[out,m.beadFront],[out,m.beadBack],[m.beadStart,m.beadBack]]:[[m.beadStart,m.beadFront],[p.rebateWidth,m.beadFront],[p.rebateWidth,m.thickness],[out,m.thickness],[out,m.beadBack],[m.beadStart,m.beadBack]];
 return {mirror:{x:V-m.mirrorEdge,y:B-m.mirrorEdge,width:m.mirrorWidth,height:m.mirrorHeight,z0:m.mirrorFront,z1:m.mirrorBack},beads,beadSection,outerInset:{x:ox,y:oy},innerInset:{x:ix,y:iy},outerWidth:W-2*ox,outerHeight:H-2*oy};
}

function frameGeometryVersion(params){return (params?.joint==='biscuit'?3:FRAME_JOINTS[params?.joint]?.connector==='dowel'?6:0)+(params?.filling?.kind==='frame-retained-v1'?5:params?.filling?4:3);}

function frameFillingSectionDrawing(m,which,{ax,ay,bx,by,q,ext}){
 const f=m.d.filling;if(!f?.ok||!f.enabled)return '';
 const assembly=frameFillingAssembly(f),p=f.p,B=m.p.horizontalWidth,n=v=>Number(v.toFixed(4));
 const project=([u,z])=>which===1?[ax+z*q,ay+(B-u)*q]:[bx+u*q,by+z*q];
 const path=(points,cls,id)=>'<path data-filling-part="'+id+'" d="M'+points.map(pt=>project(pt).map(n).join(',')).join(' L')+' Z" class="'+cls+'"/>';
 const box=(u0,u1,z0,z1,cls,id)=>path([[u0,z0],[u1,z0],[u1,z1],[u0,z1]],cls,id);
 let svg='<g data-filling-section="'+which+'-'+which+'" data-bead-profile="'+f.beadType+'" data-glass-thickness="'+n(p.mirrorThickness)+'" data-bead-width="'+n(p.beadWidth)+'" data-bead-thickness="'+n(p.beadInnerThickness)+'" data-rear-projection="'+n(f.rearProjection)+'">';
 if(p.frontPadding>0)svg+=box(0,f.mirrorEdge,p.frontWeb,f.mirrorFront,'filling-padding','front-padding');
 svg+=box(-ext,f.mirrorEdge,f.mirrorFront,f.mirrorBack,f.fillingType==='panel'?'filling-panel':'filling-glass','mirror');
 if(p.backPadding>0)svg+=box(f.beadStart,f.mirrorEdge,f.mirrorBack,f.beadFront,'filling-padding','back-padding');
 svg+=path(assembly.beadSection,'filling-bead-mask','bead-mask')+path(assembly.beadSection,'filling-bead','bead');
 const rear=m.p.thickness;
 if(f.beadFront<rear-1e-7&&f.beadBack>rear+1e-7){
  const u1=f.beadType==='plain'?f.beadOuter:p.rebateWidth;
  if(u1>f.beadStart){
   const A=project([f.beadStart,rear]),C=project([u1,rear]);
   svg+='<path data-frame-edge-behind-bead="true" class="hidden" d="M'+A.map(n).join(',')+'L'+C.map(n).join(',')+'"/>';
  }
 }
 return svg+'</g>';
}

const FRAME_KIND='frame-construction-v1';

const FRAME_JOINTS={
 lap:{number:'1',name:'Halbseitige Überplattung',division:2},
 lap_mitre:{number:'2',name:'Überplattung, einseitig auf Gehrung',division:2,mitre:true},
 tenon:{number:'3',name:'Schlitz und Zapfen',division:3},
 tenon_mitre:{number:'4',name:'Schlitz und Zapfen, beidseitig auf Gehrung',division:3,mitre:true},
 loose_tenon:{number:'5',name:'Gehrung mit falschem Zapfen',division:3,mitre:true,loose:true},
 biscuit:{number:'6',name:'Gehrung mit Flachdübeln',mitre:true,connector:'biscuit'},
 dowel_mitre:{number:'7',name:'Gehrung mit geraden Rundholzdübeln',mitre:true,connector:'dowel'},
 dowel_groove:{number:'8a',name:'Innennut und Nutzapfen mit Rundholzdübeln',groove:true,connector:'dowel',butt:true},
 tenon_groove:{number:'8b',name:'Innennut und Nutzapfen mit Schlitz und Zapfen',division:3,groove:true},
 tenon_rebate1:{number:'9',name:'Schlitz und Zapfen, ⅓ gefalzt',division:3,rebate:1/3},
 tenon_rebate2:{number:'10',name:'Schlitz und Zapfen, ⅔ gefalzt',division:3,rebate:2/3},
 dowel_butt:{number:'E1',name:'Stumpfe Ecke mit Rundholzdübeln',connector:'dowel',butt:true},
 angle_dowel:{number:'E2',name:'Gehrung mit Winkeldübeln',mitre:true,connector:'angle'}
};

const FCON_FIELDS=[['width','Außenbreite'],['height','Außenhöhe'],['verticalWidth','Breite der aufrechten Hölzer'],['horizontalWidth','Breite der waagerechten Hölzer'],['bottomClearance','Bodenfreiheit unter dem unteren Querholz'],['topRecess','Rücksprung des oberen Querholzes'],['thickness','Gemeinsame Rahmendicke D'],['grooveWidth','Nutbreite'],['grooveDepth','Nuttiefe'],['grooveOffset','Nut: Abstand ab Vorderfläche'],['looseDepth','Falscher Zapfen: Einstecktiefe rechtwinklig zur Gehrung je Teil'],['connectorDiameter','Rundholzdübel: Durchmesser'],['connectorLength','Rundholzdübel: Gesamtlänge'],['angleLegHorizontal','Winkeldübel: waagerechter Schenkel ab Achsschnittpunkt'],['angleLegVertical','Winkeldübel: aufrechter Schenkel ab Achsschnittpunkt'],['angleRadius','Winkeldübel: Biegeradius der Achse'],['connectorCount','Dübel je Ecke in der Rahmenebene'],['connectorFirst','Erste Dübelachse ab äußerem Fugenende'],['connectorSpacing','Dübelachsabstand entlang der Fuge'],['connectorRows','Reihen über die Rahmendicke'],['connectorFaceMargin','Erste Reihe: Achse ab Vorderfläche'],['connectorRowSpacing','Reihenachsabstand über D'],['glueAir','Bohrgrund: Luft je Dübelende'],['biscuitSize','Flachdübelgröße'],['biscuitDepth','Frästiefe je Gehrungsfläche'],['biscuitSlotLength','Tatsächliche Fräslänge auf der Gehrungsfläche'],['biscuitCenter','Fräsmitte ab äußerem Fugenende'],['biscuitRows','Flachdübel übereinander je Ecke'],['biscuitFirst','Erste Fräsachse ab Vorderfläche'],['biscuitSpacing','Fräsachsabstand über D']];

const FRAME_TEXT_FIELDS=['joint','material','through','mitreFace','profileFace','viewScale','connectorPlacement','biscuitPlacement'];

function frameNeedsThrough(joint){return !!FRAME_JOINTS[joint]&&!['loose_tenon','biscuit','dowel_mitre','angle_dowel'].includes(joint);}

function isFrameConstruction(p){return p?.kind===FRAME_KIND;}

function frameNew(){return {kind:FRAME_KIND,ruleVersion:1,joint:'lap',width:'',height:'',verticalWidth:'',horizontalWidth:'',thickness:'',material:'',through:'vertical',mitreFace:'front',profileFace:'back',viewScale:'auto',connectorPlacement:'centered',biscuitPlacement:'centered'};}

function frameSample(joint='lap'){return {...frameNew(),joint,width:600,height:800,verticalWidth:60,horizontalWidth:60,thickness:30,material:'Buche',grooveWidth:8,grooveDepth:8,grooveOffset:11,looseDepth:12,connectorDiameter:8,connectorLength:30,angleLegHorizontal:25,angleLegVertical:25,angleRadius:6,connectorCount:2,connectorFirst:joint==='dowel_mitre'?26:20,connectorSpacing:joint==='dowel_mitre'?26:25,connectorRows:1,connectorFaceMargin:15,connectorRowSpacing:12,glueAir:2,biscuitSize:'0',biscuitCenter:42,biscuitRows:1,biscuitFirst:15,biscuitSpacing:10};}

const fn=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v.replace(',','.')):NaN;

const ff=v=>Number.isFinite(v)?Number(v.toFixed(2)).toLocaleString('de-DE'):'offen';

const fe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function framePlacementMode(input,type='dowel'){
 const key=type==='biscuit'?'biscuitPlacement':'connectorPlacement',rows=fn(input?.[type==='biscuit'?'biscuitRows':'connectorRows']),first=fn(input?.[type==='biscuit'?'biscuitFirst':'connectorFaceMargin']);
 if(input?.[key])return input[key];
 return rows===1&&(!Number.isFinite(first)||Math.abs(first-15)<1e-8||Math.abs(first-fn(input?.thickness)/2)<1e-8)?'centered':'manual';
}

function frameBiscuitProfile(size){return Object.hasOwn(BISCUIT_PROFILES,String(size))?BISCUIT_PROFILES[String(size)]:null;}

function frameBiscuitParams(input){const p={...input};if(p.joint==='biscuit'){const profile=frameBiscuitProfile(p.biscuitSize);p.biscuitDepth=profile?.cutDepth??'';p.biscuitSlotLength=profile?.slotLength??'';}return p;}

const FRAME_ROUND_GLUE_AIR=2;

const FRAME_ROUND_SIZES=Object.freeze([[4,20],[5,25],[6,20],[6,30],[8,30],[8,40],[10,40],[10,50],[12,50],[12,60]]);

function frameRoundSizeChoice(p){
 if(p.connectorSizeMode==='custom')return 'custom';
 const d=fn(p.connectorDiameter),l=fn(p.connectorLength);
 return FRAME_ROUND_SIZES.some(([a,b])=>a===d&&b===l)?d+'x'+l:Number.isFinite(d)||Number.isFinite(l)?'custom':'';
}

function frameDerivedParams(input){const p=frameBiscuitParams(input);for(const key of ['bottomClearance','topRecess'])if(String(p[key]??'').trim()==='')p[key]=0;if(FRAME_JOINTS[p.joint]?.connector==='dowel')p.glueAir=FRAME_ROUND_GLUE_AIR;return p;}

function frameSignature(input){const p=frameDerivedParams(input||{});return JSON.stringify([FRAME_KIND,...FRAME_TEXT_FIELDS.map(k=>p[k]??''),...FCON_FIELDS.map(([k])=>Number.isFinite(fn(p[k]))?fn(p[k]):String(p[k]??'')),frameFillingSignature(p.filling),p.hardwareMachining||null,p.members||[],p.memberCrossing||null,...(p.shelf==null?[]:[p.shelf])]);}

function frameSheetRows(p,def,d){
 const f=ff,W=p.width,H=p.height,V=p.verticalWidth,B=p.horizontalWidth,D=p.thickness;
 const rows=['Außen '+f(W)+' × '+f(H)+' mm','Aufrecht B = '+f(V)+' · waagerecht B = '+f(B),'D = '+f(D)+' mm · '+p.material];
 if(p.topRecess)rows.push('Oberes Querholz '+f(p.topRecess)+' mm unter Pfostenoberkante');
 if(p.bottomClearance)rows.push('Bodenfreiheit '+f(p.bottomClearance)+' mm · Unterkante Querholz');
 if(def?.division)rows.push('Dickenteilung D/'+def.division+' = '+f(D/def.division)+' mm');
 if(p.joint.startsWith('tenon'))rows.push('Zapfenlänge '+f(d.receivingWidth)+' · Breite '+f(d.joiningWidth)+' mm');
 if(d.profile)rows.push(d.profile.type==='groove'?'Nut '+f(d.profile.width)+' × '+f(d.profile.depth)+' · Abstand '+f(p.grooveOffset)+' ab '+(p.profileFace==='front'?'vorn':'hinten'):'Falz a = '+f(d.profile.depth)+' · b = '+f(d.profile.width));
 if(d.filling?.ok&&d.filling.enabled){const g=d.filling;rows.push(d.splitFilling?(d.fillingFields.length?d.fillingFields.length+' Füllungsfelder · siehe Blatt Füllungsfelder':'Füllungsfelder · Maße prüfen'):g.fillingLabel+' '+f(g.mirrorWidth)+' × '+f(g.mirrorHeight)+' × '+f(g.p.mirrorThickness),(g.beadType==='plain'?'Leiste einfach ':'Leiste überfälzt ')+f(g.p.beadWidth)+' × '+f(g.p.beadInnerThickness)+' · 45°',g.beadType==='rebated'?'Auflage '+f(g.p.beadOuterWidth)+' × '+f(g.rearProjection):g.rearProjection>0?'Leiste hinten +'+f(g.rearProjection):g.rearProjection<0?'Leiste hinten zurück '+f(-g.rearProjection):'Leiste hinten bündig');}
 return rows;
}

function frameWrappedRows(rows,width){
 const max=Math.max(8,Math.floor(width/1.12)),out=[];
 for(const row of rows){let line='';for(let word of row.split(/\s+/)){
  if(line&&line.length+word.length+1>max){out.push(line);line='';}
  while(word.length>max){if(line){out.push(line);line='';}out.push(word.slice(0,max));word=word.slice(max);}
  line+=(line?' ':'')+word;
 }if(line)out.push(line);}
 return out;
}

function frameDrawingLayout(p,def,d){
 const W=p.width,H=p.height,D=Math.max(p.thickness,d.filling?.beadBack||0),V=p.verticalWidth,B=p.horizontalWidth;
 if(![W,H,D,V,B].every(Number.isFinite))return null;
 const scales=p.viewScale==='auto'?[1,.5,.2,.1,.05,.02,.01]:[1/Number(p.viewScale)],rows=frameSheetRows(p,def,d);
 for(const s of scales){
  // Prefer the established landscape arrangement at equal overview scale.
  if((W+D)*s+13<=134&&(H+D)*s+20<=145&&frameWrappedRows(rows,115).length*4.4<=45){
   const dowels=def?.connector==='dowel'&&!d.filling?.ok;
   const beside=dowels&&(W+D)*s<=75&&D>30&&D<=50&&Math.max(V,B)<=48;
   return {id:'compact',width:297,height:210,scale:s,x:24,y:44,sideGap:13,topGap:13,
    ax:beside?125:155,ay:dowels?70:94,bx:beside?227:204,by:beside?90:121,ext:16,detailLimits:[30,61,61],
    data:beside?{x:24,y:44+(H+D)*s+25,w:83,h:45,step:4.4}:{x:171,y:36,w:115,h:45,step:4.4},
    legend:{x:217,y:165},inset:{x:230,y:88,titleX:220,titleY:82,w:50,h:18},footer:194};
  }
  // Stacked details free the left two thirds of a landscape sheet.
  if((W+D)*s+10<=178&&(H+D)*s+14<=146){
   const inner={x:20+V*s+5,y:44+B*s+15,w:(W-2*V)*s-10,h:(H-2*B)*s-20,step:3.6};
   const below={x:20,y:44+(H+D)*s+21,w:177,h:190-(44+(H+D)*s+21),step:3.6};
   const data=[below,inner].find(box=>box.w>=35&&box.h>=frameWrappedRows(rows,box.w).length*box.step+2);
   if(data)return {id:'wide',width:297,height:210,scale:s,x:20,y:44,sideGap:10,topGap:9,ax:217,ay:44,bx:212,by:def?.connector==='dowel'?134:142,ext:10,detailLimits:[30,61,61],data,legend:{x:254,y:94},inset:{x:255,y:58,titleX:254,titleY:52,w:27,h:18},footer:194};
  }
  // A tall frame keeps its orientation. One detail is beside it, one below.
  if((W+D)*s+10<=141&&(H+D)*s+14<=184){
   const data={x:110,y:242,w:87,h:def?.connector||def?.loose?20:36,step:3.6};
   if(frameWrappedRows(rows,data.w).length*data.step<=data.h)return {id:'tall',width:210,height:297,scale:s,x:20,y:48,sideGap:10,topGap:9,ax:170,ay:74,bx:32,by:def?.connector||def?.loose?235:239,ext:16,detailLimits:[30,80,61],data,legend:{x:170,y:206},inset:{x:174,y:185,titleX:168,titleY:182,w:26,h:18},footer:282};
  }
 }
 return null;
}

function buildFrameConstruction(input){
 const p={kind:FRAME_KIND,ruleVersion:1},errors=[],pending=[],warnings=[],parts=[],purchased=[];
 for(const k of FRAME_TEXT_FIELDS)p[k]=String(input?.[k]??'');
 for(const[k]of FCON_FIELDS)p[k]=input?.[k]===undefined?'':input[k];
 p.biscuitSize=String(input?.biscuitSize??'');
 if(input?.hardwareMachining)p.hardwareMachining=JSON.parse(JSON.stringify(input.hardwareMachining));
 if(input?.filling)p.filling=JSON.parse(JSON.stringify(input.filling));
 if(input?.members!==undefined)p.members=input.members;
 if(input?.memberCrossing)p.memberCrossing=input.memberCrossing;
 if(input?.shelf!=null)p.shelf=input.shelf;
 p.connectorPlacement=framePlacementMode(input);p.biscuitPlacement=framePlacementMode(input,'biscuit');
 for(const k of ['connectorPlacement','biscuitPlacement'])if(!['centered','manual'].includes(p[k]))errors.push('Unbekannte Lage der Verbinder.');
 const def=FRAME_JOINTS[p.joint];
 if(!def)errors.push('Bitte eine bekannte Rahmenverbindung wählen.');
 if(input?.ruleVersion!==undefined&&input.ruleVersion!==1)errors.push('Unbekannte Version der Rahmenregeln.');
 if(frameNeedsThrough(p.joint)&&!['vertical','horizontal'].includes(p.through))errors.push('Durchgehende / geschlitzte Rahmenhölzer wählen.');
 if(!['front','back'].includes(p.mitreFace)||!['front','back'].includes(p.profileFace))errors.push('Vorder- oder Rückseite wählen.');
 if(!['auto','1','2','5','10','20','50','100'].includes(p.viewScale))errors.push('Ungültiger Maßstab.');
 const num=(key,{zero=false,integer=false}={})=>{const n=fn(p[key]),label=FCON_FIELDS.find(f=>f[0]===key)?.[1]||key;p[key]=n;if(!Number.isFinite(n)||n<(zero?0:0.000001)||n>10000||integer&&!Number.isInteger(n))errors.push(label+': '+(integer?'ganze Zahl':'Maß')+(zero?' ab 0':' größer 0')+' eingeben.');return n;};
 for(const k of ['width','height','verticalWidth','horizontalWidth','thickness'])num(k);
 const {width:W,height:H,verticalWidth:V,horizontalWidth:B,thickness:D}=p;
 p.bottomClearance=String(p.bottomClearance).trim()===''?0:num('bottomClearance',{zero:true});
 p.topRecess=String(p.topRecess).trim()===''?0:num('topRecess',{zero:true});
 const clearance=p.bottomClearance+p.topRecess;
 if(W<=2*V||H<=2*B+clearance)errors.push('Außenmaße und Rücksprünge der Querhölzer müssen eine positive lichte Rahmenöffnung ergeben.');
 if(clearance>0&&(!['lap','tenon','dowel_butt'].includes(p.joint)||p.filling||p.hardwareMachining?.operations?.length||
   p.joint!=='lap'&&p.through!=='vertical')){
  errors.push('Zurückgesetzte Querhölzer sind bei offenen Rahmen mit Überplattung, Schlitz und Zapfen oder stumpfer Runddübelverbindung und durchgehenden Pfosten möglich. Beschlagbohrungen entfernen, falls vorhanden.');
 }
 if(!p.material.trim())pending.push('Holzart / Material festlegen.');
 if(p.material.length>300)errors.push('Materialbezeichnung zu lang.');
 if(def?.mitre&&Math.abs(V-B)>1e-7)pending.push('Gehrungsverbindungen mit unterschiedlichen Rahmenholzbreiten sind in diesem ersten Stand noch nicht geometrisch freigegeben.');
 const throughVertical=p.through==='vertical',receiving=throughVertical?V:B,joining=throughVertical?B:V;
 const d={division:def?.division||null,layer:def?.division?D/def.division:null,openingWidth:W-2*V,openingHeight:H-2*B-clearance,receivingWidth:receiving,joiningWidth:joining};
 const profileErrorStart=errors.length;
 if(def?.groove){num('grooveWidth');num('grooveDepth');num('grooveOffset',{zero:true});if(p.grooveOffset+p.grooveWidth>=D||p.grooveOffset<=0)errors.push('Die Nut muss zwischen zwei verbleibenden Rahmenflächen liegen.');if(p.grooveDepth>=Math.min(V,B))errors.push('Die Nuttiefe lässt keine äußere Rahmenkante übrig.');d.profile={type:'groove',width:p.grooveWidth,depth:p.grooveDepth,offset:p.grooveOffset};}
 if(def?.groove)d.profileErrors=errors.slice(profileErrorStart);
 if(def?.rebate)d.profile={type:'rebate',width:D*def.rebate,depth:D*2/3,offset:0};
 if(p.filling){
  const filling=frameFillingModel(p);d.filling=filling;
  errors.push(...filling.errors);
  if(!['lap','tenon','tenon_rebate1','tenon_rebate2','biscuit','loose_tenon','dowel_mitre','angle_dowel'].includes(p.joint))errors.push('Der Spiegelaufbau ist für diese Rahmeneckverbindung noch nicht ausgearbeitet. Schlitz und Zapfen sowie vollständige Gehrungsecken werden unterstützt. Die Glasleisten erhalten unabhängig davon 45°-Gehrungen.');
  if(filling.ok){p.filling=filling.p;p.profileFace='back';d.profile={type:'rebate',width:filling.rebateDepth,depth:p.filling.rebateWidth,offset:0};pending.push('Verklotzung sowie Befestigung, Beschläge und mögliche Überschneidungen von Falz und Eckverbindern prüfen.');}
 }
 if(d.profile&&d.profile.depth>=Math.min(V,B))errors.push('Falztiefe muss kleiner als beide Rahmenholzbreiten sein.');
 if(def?.loose){num('looseDepth');d.looseSide=p.looseDepth*Math.SQRT2;if(d.looseSide>=Math.min(V,B))errors.push('Dreieckiger falscher Zapfen: Einstecktiefe ist für diese Rahmenbreite zu groß.');parts.push({id:'loose',name:'Falscher Zapfen · dreieckig',quantity:4,length:d.looseSide,width:d.looseSide,thickness:D/3,material:p.material,note:'Rechtwinklig-gleichschenkliges Dreieck; Rohquadrat. Hypotenuse auf Gehrung, Fasern quer zur Fuge. Einstecktiefe '+ff(p.looseDepth)+' mm je Teil.'});}
 if(['dowel','angle'].includes(def?.connector)){
  const connectorErrorStart=errors.length;
  if(p.connectorPlacement==='centered')p.connectorFaceMargin=(D-(fn(p.connectorRows)-1)*(fn(p.connectorRows)>1?fn(p.connectorRowSpacing):0))/2;
  if(def.connector==='dowel'){p.glueAir=FRAME_ROUND_GLUE_AIR;p.connectorSizeMode=frameRoundSizeChoice(input)==='custom'?'custom':'';}
  for(const k of ['connectorDiameter',...(def.connector==='angle'?['glueAir']:['connectorLength']),'connectorFirst'])num(k,{zero:k==='glueAir'});
  for(const k of ['connectorCount','connectorRows'])num(k,{integer:true});
  num('connectorFaceMargin');if(p.connectorCount>1)num('connectorSpacing');if(p.connectorRows>1)num('connectorRowSpacing');
  if(p.connectorCount>12||p.connectorRows>8)errors.push('Maximal 12 Dübelachsen und 8 Reihen je Ecke.');
  const radius=p.connectorDiameter/2,depth=p.connectorLength/2+p.glueAir;d.boreDepth=depth;d.insertion=p.connectorLength/2;
  if(p.connectorDiameter>D/2)errors.push('Dübeldurchmesser darf höchstens die halbe Rahmendicke betragen.');
  d.axes=Array.from({length:Math.min(12,Math.max(0,p.connectorCount||0))},(_,i)=>p.connectorFirst+i*(p.connectorCount>1?p.connectorSpacing:0));
  d.rows=Array.from({length:Math.min(8,Math.max(0,p.connectorRows||0))},(_,i)=>p.connectorFaceMargin+i*(p.connectorRows>1?p.connectorRowSpacing:0));
  if(d.rows.some(z=>z-radius<=0||z+radius>=D))errors.push('Dübelbohrungen würden an einer Rahmenfläche austreten.');
  if(p.connectorCount>1&&p.connectorSpacing<=p.connectorDiameter||p.connectorRows>1&&p.connectorRowSpacing<=p.connectorDiameter)errors.push('Dübelbohrungen überschneiden oder berühren sich.');
  if(def.connector==='angle'){
   for(const key of ['angleLegHorizontal','angleLegVertical','angleRadius'])num(key);
   if(p.angleRadius<=radius)errors.push('Der Biegeradius muss größer als der halbe Dübeldurchmesser sein.');
   if(Math.min(p.angleLegHorizontal,p.angleLegVertical)<=p.angleRadius+radius)errors.push('Schenkellängen müssen Biegeradius und Dübeldicke aufnehmen.');
   if(p.connectorCount>1&&p.connectorSpacing/Math.SQRT2<=p.connectorDiameter)errors.push('Winkeldübelachsen liegen zu eng beieinander.');
   for(const a of d.axes){const q=a/Math.SQRT2;if(q-radius<=0||q+p.angleRadius+radius>=Math.min(V,B)||q+p.angleLegHorizontal+p.glueAir>=W/2||q+p.angleLegVertical+p.glueAir>=H/2)errors.push('Winkeldübel passt mit diesen Schenkeln und Achslagen nicht verdeckt in die Ecke.');}
   d.faceAxes=d.axes.map(a=>a+(Math.SQRT2-1)*p.angleRadius);d.boreDepth=null;d.insertion=null;
  }else if(def.mitre){
   if(Math.abs(V-B)<=1e-7){
    const seamLength=V*Math.SQRT2;
    // In a 45° corner, a bore can extend into the length of a rail.
    // The opening starts at the end of the seam, not at either rail-width coordinate alone.
    if(d.axes.some(axis=>axis<=depth+radius))
     errors.push('Die Bohrtiefe reicht an eine Außenkante. Dübel kürzen oder Achse nach innen versetzen.');
    if(d.axes.some(axis=>axis+radius>=seamLength))
     errors.push('Eine Dübelbohrung erreicht das innere Gehrungsende beziehungsweise die lichte Rahmenöffnung.');
    if(d.axes.some(axis=>(axis+depth+radius)/Math.SQRT2>=Math.min(W,H)/2))
     errors.push('Die Dübelbohrungen gegenüberliegender Rahmenecken berühren oder überschneiden sich längs eines Frieses.');
   }else{
    // Ungleiche Friesbreiten sind für die maßabhängige Gehrung noch nicht freigegeben.
    const span=(depth+radius)/Math.SQRT2,L=Math.hypot(V,B);
    if(d.axes.some(axis=>axis-radius<=0||axis+radius>=L||axis/Math.SQRT2-span<=0||
     axis/Math.SQRT2+span>=Math.min(V,B)))errors.push('Dübelachse / Bohrtiefe passt nicht verdeckt in die Gehrung.');
   }
  }
  else {if(depth>=receiving)errors.push('Bohrtiefe würde durch das aufnehmende Rahmenholz austreten.');if(d.axes.some(a=>a-radius<=0||a+radius>=joining))errors.push('Dübelachsen liegen zu nah an Außen- oder Innenkante.');if(def.groove&&d.axes.some(a=>a+radius>joining-p.grooveDepth)&&d.rows.some(z=>{const offset=p.profileFace==='front'?p.grooveOffset:D-p.grooveOffset-p.grooveWidth;return z+radius>offset&&z-radius<offset+p.grooveWidth;}))errors.push('Dübelbohrung überschneidet die Innennut.');}
  if(def.connector==='dowel')d.connectorErrors=errors.slice(connectorErrorStart);
  purchased.push({item:def.connector==='angle'?'Winkeldübel 90°':'Rundholzdübel',quantity:4*p.connectorCount*p.connectorRows,spec:def.connector==='angle'?'Ø '+ff(p.connectorDiameter)+' · Schenkel '+ff(p.angleLegHorizontal)+' / '+ff(p.angleLegVertical)+' · Achsradius '+ff(p.angleRadius)+' mm':'Ø '+ff(p.connectorDiameter)+' × '+ff(p.connectorLength)+' mm; Bohrung Ø '+ff(p.connectorDiameter)+' × '+ff(d.boreDepth)+' mm je Teil'});
 }
 if(def?.connector==='biscuit'){
  if(p.biscuitPlacement==='centered')p.biscuitFirst=(D-(fn(p.biscuitRows)-1)*(fn(p.biscuitRows)>1?fn(p.biscuitSpacing):0))/2;
  const profile=frameBiscuitProfile(p.biscuitSize);
  p.biscuitDepth=profile?.cutDepth??'';p.biscuitSlotLength=profile?.slotLength??'';
  for(const k of ['biscuitCenter','biscuitFirst'])num(k);num('biscuitRows',{integer:true});if(p.biscuitRows>1)num('biscuitSpacing');
  if(!profile)errors.push('Flachdübelgröße 0, 10 oder 20 wählen.');
  if(p.biscuitRows>8)errors.push('Maximal 8 Flachdübel übereinander.');
  d.rows=Array.from({length:Math.min(8,Math.max(0,p.biscuitRows||0))},(_,i)=>p.biscuitFirst+i*(p.biscuitRows>1?p.biscuitSpacing:0));
  if(d.rows.some(z=>z-2<=0||z+2>=D)||p.biscuitRows>1&&p.biscuitSpacing<=4)errors.push('4-mm-Fräsungen treten aus oder überschneiden sich.');
  const L=Math.hypot(V,B),half=p.biscuitSlotLength/2,min=p.biscuitCenter-half,max=p.biscuitCenter+half;
  if(profile){
   // For the 45° joint, project the circular cutter segment on both rail axes.
   // Its farthest projection occurs at u = min(half chord, R/sqrt(2)).
   const R=profile.cutterDiameter/2,u=Math.min(half,R/Math.SQRT2),normal=Math.sqrt(R*R-u*u)-(R-profile.cutDepth),span=(u+normal)/Math.SQRT2,q=p.biscuitCenter/Math.SQRT2;
   if(min<=0||max>=L||q-span<=0||q+span>=Math.min(V,B))errors.push('Die Fräsung einschließlich Frästiefe passt nicht verdeckt in die Gehrung.');
   warnings.push('Automatisch aus Lamello-Profil Größe '+p.biscuitSize+': Frästiefe '+ff(profile.cutDepth)+' mm je Teil, Fräslänge '+ff(profile.slotLength)+' mm, Nutbreite 4 mm (Ø100-mm-Fräser). Andere Werkzeuge nach Herstellerangaben und Probefräsung prüfen.');
   purchased.push({item:'Flachdübel Größe '+p.biscuitSize,quantity:4*p.biscuitRows,spec:ff(profile.length)+' × '+ff(profile.width)+' × 4 mm; Fräsung '+ff(profile.slotLength)+' × 4 mm, '+ff(profile.cutDepth)+' mm tief je Teil'});
  }
 }
 if(def?.pending)pending.push('Winkeldübel: Herstellergeometrie und Abmessungen fehlen. Katalogeintrag vorhanden; keine Fertigungszeichnung.');
 if(def){
  const butt=def.butt,extension=def.groove?p.grooveDepth:0;
  const vLength=butt&&!throughVertical?H-2*B+2*extension:H;
  const hLength=butt&&throughVertical?W-2*V+2*extension:W;
  parts.unshift({id:'vertical',name:'Aufrechtes Rahmenholz',quantity:2,length:vLength,width:V,thickness:D,material:p.material,note:'Längsfaser; '+(butt&&!throughVertical?'Schultermaß '+ff(H-2*B)+' mm; Nutzapfen im Zuschnitt enthalten.':'Außenlänge einschließlich Eckverbindung.')},{id:'horizontal',name:'Waagerechtes Rahmenholz',quantity:2,length:hLength,width:B,thickness:D,material:p.material,note:'Längsfaser; '+(butt&&throughVertical?'Schultermaß '+ff(W-2*V)+' mm; '+(extension?'Nutzapfen im Zuschnitt enthalten.':'stumpfer Anschluss.'):'Außenlänge einschließlich Eckverbindung.')});
 }
 errors.push(...hwMachiningCheck(p));
 const extensions=frameMemberModel(p,d.profile,frameProfileInterval({p,d}),frameBiscuitProfile);
 d.members=extensions.members;
 d.memberBores=extensions.bores;
 d.memberCrossing=extensions.validCrossing;
 purchased.push(...extensions.purchased);
 const splitRequested=Array.isArray(p.members)&&p.members.length>0;
 d.splitFilling=!!(d.filling?.ok&&splitRequested);
 d.fillingFields=[];
 if(d.splitFilling&&!extensions.pending.length){
  const divided=frameFillingFieldsModel(p,d.members,d.filling);
  d.fillingFields=divided.fields;
  pending.push(...divided.errors);
 }
 const layout=frameDrawingLayout(p,def,d),scale=layout?.scale;
 if(!layout)errors.push('Gesamtansicht passt mit diesem Maßstab und den Schnittdetails nicht auf A4.');
 const notes=frameRuleNotes(p,def,d);
 d.shelf=frameShelfModel(p.shelf,p);
 if(d.shelf){
  const lap=d.shelf.lap;
  if(lap){
   const profile=frameProfileInterval({p,d});
   if(profile&&profile[0]<lap.insertion)
    d.shelf.errors.push('Einschub-Überplattung überschneidet sich mit der Nut oder dem Falz in den aufrechten Friesen.');
   if(d.filling?.ok)
    d.shelf.errors.push('Einschub-Überplattung: Die Ablage reicht bis zur Rahmenrückseite und trifft auf die Füllung.');
   if(d.members.some(member=>member.y<d.shelf.top&&member.y+member.h>lap.bottom))
    d.shelf.errors.push('Einschub-Überplattung: Die Ablage trifft auf eine Rahmenerweiterung. Bitte die Ablagehöhe oder Erweiterung ändern.');
   if(p.hardwareMachining?.operations?.length)
    pending.push('Abstand der Einschub-Überplattung zu vorhandenen Beschlagbearbeitungen vor der Fertigung prüfen.');
  }
  errors.push(...d.shelf.errors);
  if(!d.shelf.errors.length){
   parts.push(frameShelfPart(d.shelf));
   notes.push('Ablagebrett: Oberkante '+ff(d.shelf.top)+' mm ab Rahmenunterkante, Überstand je Seite '+ff(d.shelf.overhang)+' mm. '+
    (lap?'Von vorne zur Wand hin einschieben. Ausnehmung im Fries über die volle Brettdicke. Beide Ausklinkungen vor der Montage trocken einpassen.':'Hinterkante an der Rahmenvorderfläche.'));
   if(lap)notes.push('Anschluss Ablagebrett: '+FRAME_SHELF_SLIDING_LABEL+'.');
   notes.push('Befestigung Ablagebrett: '+(d.shelf.fixing||'offen'));
   notes.push('Wandbefestigung Rahmen: '+(d.shelf.wallFixing||'offen'));
  }
 }
 if(d.filling?.ok&&d.filling.enabled&&!d.splitFilling){
  const f=d.filling,a=frameFillingAssembly(f),beadLabel=f.fillingType==='panel'?'Halteleiste':'Glasleiste',note='Beide Enden 45° auf Gehrung; Länge an der langen Außenkante. '+(f.beadType==='plain'?'Einfacher Rechteckquerschnitt '+ff(f.p.beadWidth)+' × '+ff(f.p.beadInnerThickness)+' mm.':'Überfälzt: innere Dicke '+ff(f.p.beadInnerThickness)+' mm, äußere Auflage '+ff(f.p.beadOuterWidth)+' mm breit × '+ff(f.rearProjection)+' mm dick.')+' Entwurfsmaß.';
  parts.push({id:'bead-horizontal',name:beadLabel+' waagerecht · auf Gehrung',quantity:2,length:a.outerWidth,width:f.p.beadWidth,thickness:f.p.beadInnerThickness,material:p.material,note},{id:'bead-vertical',name:beadLabel+' aufrecht · auf Gehrung',quantity:2,length:a.outerHeight,width:f.p.beadWidth,thickness:f.p.beadInnerThickness,material:p.material,note},{id:'mirror',name:(f.fillingType==='mirror'?'Spiegelglas':f.fillingLabel)+' · Entwurfsmaß',quantity:1,length:f.mirrorHeight,width:f.mirrorWidth,thickness:f.p.mirrorThickness,material:f.fillingType==='panel'?(f.p.panelMaterial.trim()||'Material offen'):f.fillingType==='glass'?'Glas':'Spiegelglas',note:'Mit eingegebenem Randspiel; vor Zuschnitt oder Bestellung am fertigen Rahmen prüfen.'});
 }
 if(d.filling?.ok&&!d.splitFilling){const f=d.filling;if(f.fillingType==='panel'&&!f.p.panelMaterial.trim())pending.push('Material der Füllung festlegen.');notes.push('Rückseitiger Falz '+ff(f.rebateDepth)+' mm tief × '+ff(f.p.rebateWidth)+' mm breit. '+f.fillingLabel+': Rücksprung '+ff(f.mirrorFront)+' mm. Halteleisten '+(f.beadType==='plain'?'einfach, rechteckig':'überfälzt')+'; '+(f.rearProjection<0?'hinten '+ff(-f.rearProjection)+' mm zurückliegend':f.rearProjection===0?'hinten bündig':ff(f.rearProjection)+' mm hinterer Überstand')+'. Rechnerisches Füllungsmaß '+ff(f.mirrorWidth)+' × '+ff(f.mirrorHeight)+' mm; vor Zuschnitt prüfen. Vier Halteleisten, an beiden Enden 45° auf Gehrung; die Rahmeneckverbindung bleibt erhalten. Auflage und Befestigung offen.');}
 if(d.splitFilling){
  const f=d.filling;
  if(f.fillingType==='panel'&&!f.p.panelMaterial.trim())pending.push('Material der Füllung festlegen.');
  if(d.fillingFields.length){
   parts.push(...frameFieldParts(d.fillingFields,f,p.material));
   notes.push('Jedes Feld erhält eine eigene Füllung und vier Halteleisten. Falze rückseitig umlaufend je Feld anzeichnen. Falzenden an den Kreuzungen und Anschlüssen aufeinander abstimmen. Befestigung prüfen und die fertigen Falzmaße vor dem Zuschnitt nachmessen.');
  }
 }
 parts.push(...d.members.flatMap(frameMemberPieces).map(member=>frameMemberPart(member,p.material)));
 pending.push(...extensions.pending);
 if(d.members.length)notes.push('Erweiterungen nach Kennzeichnung und Achsmaß auf Blatt „Rahmenerweiterungen“ einpassen. Kreuzungen und Friesanschlüsse zunächst trocken zusammenstecken.');
 return {kind:FRAME_KIND,p,def,d,scale,layout,parts,purchased,notes,errors:[...new Set(errors)],pending:[...new Set(pending)],warnings,ok:!errors.length,confirmable:!errors.length&&!pending.length};
}

function frameRuleNotes(p,def=FRAME_JOINTS[p.joint],d={}){
 if(!def)return [];
 const notes=['90°-Rahmenecken; aufrechte und waagerechte Hölzer jeweils paarweise gleich. Längsfaser in jedem Rahmenholz.'];
 if(def.division)notes.push('Dickenteilung '+(def.division===2?'D/2 = '+ff(p.thickness/2):'D/3 = '+ff(p.thickness/3))+' mm.');
 if(p.topRecess>0)notes.push('Oberkante des oberen Querholzes '+ff(p.topRecess)+' mm unter Pfostenoberkante.');
 if(p.bottomClearance>0)notes.push('Aufrechte Hölzer laufen bis zum Boden. Unterkante des unteren Querholzes '+ff(p.bottomClearance)+' mm ab Unterkante der aufrechten Hölzer.');
 if(p.joint==='lap')notes.push('Gegenläufige Ausarbeitung; Überplattungslänge entspricht jeweils der Breite des Gegenstücks.');
 if(p.joint==='lap_mitre')notes.push('Gehrung auf der '+(p.mitreFace==='front'?'Vorder':'Rück')+'seite; andere Dickenhälfte rechtwinklig überplattet.');
 if(p.joint==='tenon_mitre')notes.push('Beide äußeren Drittel auf Gehrung; mittleres Drittel gerader Schlitz und Zapfen.');
 if(p.joint.startsWith('tenon'))notes.push('Durchgehendes / geschlitztes Teil: '+(p.through==='vertical'?'aufrechte':'waagerechte')+' Hölzer. Zapfenlänge bis äußere Rahmenkante.');
 if(def.groove)notes.push('Innennut '+ff(p.grooveWidth)+' breit × '+ff(p.grooveDepth)+' tief; Abstand '+ff(p.grooveOffset)+' ab '+(p.profileFace==='front'?'Vorder':'Rück')+'fläche. Nutzapfen passend zur Nut; am Rahmenholz angearbeitet.');
 if(def.rebate&&!d.filling?.enabled)notes.push('Falztiefe a = 2D/3 = '+ff(p.thickness*2/3)+'; Falzhöhe b = '+(def.rebate===1/3?'D/3':'2D/3')+' = '+ff(p.thickness*def.rebate)+' mm. Brüstungen folgen dem Falz.');
 if(d.filling?.ok&&p.joint.startsWith('tenon'))notes.push('Der Füllungsquerschnitt bestimmt den rückseitigen Falz statt der Standardproportionen. Die Brüstungen von Schlitz und Zapfen folgen diesem Falz; Dickenteilung D/3 bleibt erhalten.');
 if(def.loose)notes.push('Dreieckiger falscher Zapfen, D/3 dick; Einstecktiefe je Teil '+ff(p.looseDepth)+' mm, quer zur Gehrungsfuge gemessen.');
 if(def.connector==='dowel')notes.push('Automatisch aus dem Runddübel Ø '+ff(p.connectorDiameter)+' × '+ff(p.connectorLength)+' mm: gleiche Einstecktiefe je Teil '+ff(p.connectorLength/2)+' mm; Bohrtiefe '+ff(d.boreDepth)+' mm einschließlich '+ff(p.glueAir)+' mm Bohrgrundzugabe je Teil. Achsen ab äußerem Fugenende: '+(d.axes||[]).map(ff).join(' / ')+' mm.');
 if(def.connector==='angle')notes.push('Winkeldübel 90°: Schenkel ab theoretischem Achsschnittpunkt '+ff(p.angleLegHorizontal)+' / '+ff(p.angleLegVertical)+' mm; Achsradius '+ff(p.angleRadius)+' mm. Tatsächliche Verbindergeometrie eingeben.');
 if(def.connector==='biscuit'&&frameBiscuitProfile(p.biscuitSize))notes.push('Flachdübel Größe '+p.biscuitSize+' (Lamello): Frästiefe und Fräslänge automatisch aus Profil, je Gehrungsfläche '+ff(p.biscuitDepth)+' mm tief, '+ff(p.biscuitSlotLength)+' mm lang und 4 mm breit. Keine manuelle Eingabe dieser Werkzeugmaße.');
 if(d.rows)notes.push('Verbinderachsen ab Vorderfläche: '+d.rows.map(ff).join(' / ')+' mm.');
 return notes;
}

function framePlan(m){return {title:'Rahmen · '+m.def?.name,summary:m.notes.join(' '),materials:m.purchased,cutlist:m.parts.map(p=>({part:p.name,qty:p.quantity,length_mm:p.length,width_mm:p.width,thickness_mm:p.thickness,material:p.material,direction_basis:p.id==='mirror'?(m.d.filling?.fillingType==='panel'?'unknown':'neutral'):p.id==='loose'?'unknown':'fiber',note:p.note})),steps:['Rahmenhölzer auf eingegebene Maße zuschneiden und Bezugsflächen kennzeichnen.',...m.notes,'Verbindungen zunächst trocken zusammenstecken und Rahmen auf Rechtwinkligkeit prüfen. Erst nach fachlicher Prüfung verleimen.'],open_points:[...m.errors,...m.pending]};}

function frameConstructionPages(m,{title='Rahmenkonstruktion',status='Konstruktionsentwurf',extraSheets=0,cornerOnSeparateSheet=false}={}){
 if(!m.ok)return [];
 const {p,def,d}=m,{width:W,height:H,verticalWidth:V,horizontalWidth:B,thickness:D}=p,s=m.scale;
 const n=v=>Number(v.toFixed(4)),e=fe,f=ff,L=m.layout||frameDrawingLayout(p,def,d);
 const mitreBores=p.joint==='dowel_mitre', showStockSections=!mitreBores||!!d.filling?.ok;
 const isInsert=!!def.connector||!!def.loose,physicalEdges=!def.mitre,faceLength=def.mitre?Math.hypot(V,B):d.joiningWidth;
 const line=(x,y,X,Y,cls='')=>`<path d="M${n(x)},${n(y)} L${n(X)},${n(Y)}" class="${cls}"/>`;
 const rect=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
 const text=(x,y,t,cls='small',anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${e(t)}</text>`;
 const dh=(x,X,y,o,label)=>line(x,o,x,y+1,'dim')+line(X,o,X,y+1,'dim')+line(x,y,X,y,'dim')+line(x-1,y-1,x+1,y+1,'dim')+line(X-1,y-1,X+1,y+1,'dim')+text((x+X)/2,y-1.5,label,'measure','middle');
 const dv=(y,Y,x,o,label)=>line(o,y,x+1,y,'dim')+line(o,Y,x+1,Y,'dim')+line(x,y,x,Y,'dim')+line(x-1,y-1,x+1,y+1,'dim')+line(x-1,Y-1,x+1,Y+1,'dim')+`<text transform="translate(${n(x-1.5)} ${n((y+Y)/2)}) rotate(-90)" class="measure" text-anchor="middle">${e(label)}</text>`;
 const anglePath=(pivot,R,diam,A,B)=>{const r=diam/2,O=R+r,I=R-r,c=pivot+R;return `M${n(pivot+A)},${n(pivot-r)} L${n(c)},${n(pivot-r)} A${n(O)},${n(O)} 0 0 0 ${n(pivot-r)},${n(c)} L${n(pivot-r)},${n(pivot+B)} L${n(pivot+r)},${n(pivot+B)} L${n(pivot+r)},${n(c)} A${n(I)},${n(I)} 0 0 1 ${n(c)},${n(pivot+r)} L${n(pivot+A)},${n(pivot+r)} Z`;};
 const arrow=(x,y,dx,dy)=>line(x-dx*4,y-dy*4,x,y,'cutmark')+`<path d="M${n(x)},${n(y)} L${n(x-dx*2-dy*.6)},${n(y-dy*2+dx*.6)} L${n(x-dx*2+dy*.6)},${n(y-dy*2-dx*.6)} Z" class="arrow"/>`;
 const waveH=(x,y,w)=>`<path d="M${n(x-1)},${n(y)} C${n(x+w*.15)},${n(y+1.1)} ${n(x+w*.22)},${n(y-1.1)} ${n(x+w*.35)},${n(y)} S${n(x+w*.62)},${n(y-.8)} ${n(x+w*.75)},${n(y)} S${n(x+w*.92)},${n(y-.7)} ${n(x+w+1)},${n(y)}" class="break"/>`;
 const waveV=(x,y,h)=>`<path d="M${n(x)},${n(y-1)} C${n(x-1)},${n(y+h*.15)} ${n(x+1)},${n(y+h*.22)} ${n(x)},${n(y+h*.35)} S${n(x+.8)},${n(y+h*.62)} ${n(x)},${n(y+h*.75)} S${n(x+.7)},${n(y+h*.92)} ${n(x)},${n(y+h+1)}" class="break"/>`;
 // Ownership in the joint for a section through the overlap. Profiles remain reviewable.
 function owner(x,y,z){
  let mode=def.mitre?'mitre':p.through==='vertical'?'vertical':'horizontal';
  if(p.joint==='lap')mode=z<D/2?'horizontal':'vertical';
  if(p.joint==='lap_mitre'){const front=p.mitreFace==='front';mode=(front?z<D/2:z>D/2)?'mitre':p.through==='vertical'?'vertical':'horizontal';}
  if(p.joint.startsWith('tenon'))mode=z>D/3&&z<2*D/3?(p.through==='vertical'?'horizontal':'vertical'):p.joint==='tenon_mitre'?'mitre':p.through==='vertical'?'vertical':'horizontal';
  return mode==='mitre'?(y/B<x/V?'horizontal':'vertical'):mode;
 }
 const drawingBlock=(id,label,contents)=>`<g data-arrange-id="${id}" data-arrange-label="${e(label)}">${contents}</g>`;
 const {x,y}=L,w=W*s,h=H*s,t=D*s,v=V*s,b=B*s,feet=p.bottomClearance*s,head=p.topRecess*s,upperY=y+head,lowerY=y+h-feet;
 const opening=rect(x+v,upperY+b,w-2*v,h-2*b-feet-head,d.filling?.ok&&!d.splitFilling?'mirror-face':'white');
 let a=feet||head?'<g data-bottom-clearance="'+n(p.bottomClearance)+'" data-top-recess="'+n(p.topRecess)+'">'+
  '<path class="wood" d="M'+[x,y].map(n)+' H'+n(x+v)+(head?' V'+n(upperY)+' H'+n(x+w-v)+' V'+n(y):'')+
  ' H'+n(x+w)+' V'+n(y+h)+(feet?' H'+n(x+w-v)+' V'+n(lowerY)+' H'+n(x+v)+' V'+n(y+h):'')+
  ' H'+n(x)+' Z"/>'+opening+'</g>':
  rect(x,y,w,h,'wood')+opening;
 for(const [cx,cy,sx,sy]of [[x,upperY,1,1],[x+w,upperY,-1,1],[x,lowerY,1,-1],[x+w,lowerY,-1,-1]]){
  const front=owner(V/2,B/2,.00001),mitre=def.mitre&&!(p.joint==='lap_mitre'&&p.mitreFace==='back');
  if(!physicalEdges)a+=mitre?line(cx,cy,cx+sx*v,cy+sy*b):front==='vertical'?line(cx+sx*v,cy,cx+sx*v,cy+sy*b):line(cx,cy+sy*b,cx+sx*v,cy+sy*b);
 }
 for(const [cx,cy,sx,sy]of [[x,upperY,1,1],[x+w,upperY,-1,1],[x,lowerY,1,-1],[x+w,lowerY,-1,-1]]){
  let body='';
  if(!physicalEdges&&def.division&&!def.loose){
   if(p.joint==='lap')body+=line(V,0,V,B,'hidden');
   else if(p.joint==='lap_mitre')body+=p.mitreFace==='front'?(p.through==='vertical'?line(V,0,V,B,'hidden'):line(0,B,V,B,'hidden')):line(0,0,V,B,'hidden');
   else body+=p.through==='vertical'?line(0,B,V,B,'hidden'):line(V,0,V,B,'hidden');
  }
  if(def.connector==='dowel')for(const axis of d.axes){
   const len=p.connectorLength,radius=p.connectorDiameter/2,depth=d.boreDepth;
   if(def.mitre){const u=axis/Math.SQRT2;body+=`<g data-hidden-connector="dowel" transform="translate(${n(u)} ${n(u)}) rotate(-45)">${rect(-depth,-radius,2*depth,2*radius,'hidden')}${line(-len/2,0,len/2,0,'axis')}</g>`;}
   else if(p.through==='vertical')body+=`<g data-hidden-connector="dowel">${rect(V-depth,axis-radius,2*depth,2*radius,'hidden')}</g>`;
   else body+=`<g data-hidden-connector="dowel">${rect(axis-radius,B-depth,2*radius,2*depth,'hidden')}</g>`;
  }
  if(def.connector==='angle')for(const axis of d.axes)body+=`<path data-hidden-connector="angle" d="${anglePath(axis/Math.SQRT2,p.angleRadius,p.connectorDiameter,p.angleLegHorizontal,p.angleLegVertical)}" class="hidden"/>`;
  if(def.connector==='biscuit'){
   const u=p.biscuitCenter/Math.SQRT2,{length,width:height}=BISCUIT_PROFILES[p.biscuitSize],half=p.biscuitSlotLength/2,R=(half*half+p.biscuitDepth**2)/(2*p.biscuitDepth);
   body+=`<g data-hidden-connector="biscuit" transform="translate(${n(u)} ${n(u)}) rotate(45)"><path d="M${n(-half)},0 A${n(R)},${n(R)} 0 0 1 ${n(half)},0 A${n(R)},${n(R)} 0 0 1 ${n(-half)},0" class="hidden"/><ellipse cx="0" cy="0" rx="${length/2}" ry="${height/2}" class="hidden"/></g>`;
  }
  if(def.loose){const mid=faceLength/2,dep=p.looseDepth;const pp=[[mid-dep/2,0],[mid+dep/2,dep],[mid+dep/2,-dep]].map(([u,v])=>[n((u+v)/Math.SQRT2),n((u-v)/Math.SQRT2)]);body+=`<path data-hidden-connector="loose-tenon" d="M${pp.map(p=>p.join(',')).join(' L')} Z" class="hidden"/>`;}
  a+=`<g data-corner-edges="true" class="plan-edges" transform="translate(${n(cx)} ${n(cy)}) scale(${sx*s} ${sy*s})" style="stroke-width:${n(.16/s)}">${body}</g>`;
 }
 if(!physicalEdges&&d.profile){const depth=d.profile.depth*s;a+=rect(x+v-depth,y+b-depth,w-2*v+2*depth,h-2*b+2*depth,'hidden');}
 a+=dh(x,x+w,y-9,y,f(W))+dv(y,y+h,x-9,x,f(H));
 if(feet)a+=dv(lowerY,y+h,x-5,x,f(p.bottomClearance));
 if(head)a+=dv(y,upperY,x-5,x,f(p.topRecess));
 if(v>=4)a+=dh(x,x+v,y-4,y,f(V));if(b>=4)a+=dv(upperY,upperY+b,x-5,x,f(B));
 const viewTitle=(x,y,name)=>text(x,y,name+' · M 1:'+f(1/s),'view-title');
 const viewTitleY=y-14;
 a+=viewTitle(x,viewTitleY,'Vorderansicht');
 const sideX=x+w+L.sideGap,belowY=y+h+L.topGap;
 let side=rect(sideX,y,t,h,'white'),top=rect(x,belowY,w,t,'white');
 // Exposed end-grain seams follow the actual member at the outside face.
 // A full mitre has no arbitrary D/3 seams on either outer longitudinal face.
 if(!physicalEdges){
  const divisions=def.division&&!def.loose?def.division:1;
  for(let j=0;j<divisions;j++){
   const z0=D*j/divisions,z1=D*(j+1)/divisions,z=(z0+z1)/2;
   const sideMember=owner(.000001,B/2,z),topMember=owner(V/2,.000001,z);
   for(const yy of [y,y+h-b]){
    if(sideMember==='horizontal')side+=`<g data-endgrain-seam="side">`+rect(sideX+z0*s,yy,(z1-z0)*s,b,'hatched')+rect(sideX+z0*s,yy,(z1-z0)*s,b)+'</g>';
    else side+=`<g data-joint-return="side">`+line(sideX+z0*s,yy===y?y+b:y+h-b,sideX+z1*s,yy===y?y+b:y+h-b,'hidden')+'</g>';
   }
   for(const xx of [x,x+w-v]){
    if(topMember==='vertical')top+=`<g data-endgrain-seam="top">`+rect(xx,belowY+z0*s,v,(z1-z0)*s,'hatched')+rect(xx,belowY+z0*s,v,(z1-z0)*s)+'</g>';
    else top+=`<g data-joint-return="top">`+line(xx===x?x+v:x+w-v,belowY+z0*s,xx===x?x+v:x+w-v,belowY+z1*s,'hidden')+'</g>';
   }
  }
 }
 // Hidden connector outlines in the aligned side and top projections.
 if(def.connector==='dowel')for(const row of d.rows)for(const axis of d.axes){
  const r=p.connectorDiameter/2,mitre=!!def.mitre,cY=mitre?axis/Math.SQRT2:p.through==='horizontal'?B:axis,cX=mitre?axis/Math.SQRT2:p.through==='vertical'?V:axis,span=mitre?d.boreDepth/Math.SQRT2:d.boreDepth,cap=mitre?r/Math.SQRT2:r;
  for(const flip of [false,true]){
   const cy=flip?lowerY-cY*s:upperY+cY*s,z=sideX+row*s,lo=cy-span*s,hi=cy+span*s;
   if(mitre||p.through==='horizontal')side+=`<g data-hidden-projection="side-dowel"><ellipse cx="${n(z)}" cy="${n(lo)}" rx="${n(r*s)}" ry="${n(cap*s)}" class="hidden"/><ellipse cx="${n(z)}" cy="${n(hi)}" rx="${n(r*s)}" ry="${n(cap*s)}" class="hidden"/>${line(z-r*s,lo,z-r*s,hi,'hidden')}${line(z+r*s,lo,z+r*s,hi,'hidden')}</g>`;
   else side+=`<g data-hidden-projection="side-dowel"><circle cx="${n(z)}" cy="${n(cy)}" r="${n(r*s)}" class="hidden"/></g>`;
   const cx=flip?x+w-cX*s:x+cX*s,zz=belowY+row*s;
   if(mitre||p.through==='vertical')top+=`<g data-hidden-projection="top-dowel"><ellipse cx="${n(cx-span*s)}" cy="${n(zz)}" rx="${n(cap*s)}" ry="${n(r*s)}" class="hidden"/><ellipse cx="${n(cx+span*s)}" cy="${n(zz)}" rx="${n(cap*s)}" ry="${n(r*s)}" class="hidden"/>${line(cx-span*s,zz-r*s,cx+span*s,zz-r*s,'hidden')}${line(cx-span*s,zz+r*s,cx+span*s,zz+r*s,'hidden')}</g>`;
   else top+=`<g data-hidden-projection="top-dowel"><circle cx="${n(cx)}" cy="${n(zz)}" r="${n(r*s)}" class="hidden"/></g>`;
  }
 }
 if(def.connector==='angle')for(const row of d.rows)for(const axis of d.axes)for(const flip of [false,true]){
  const a0=axis/Math.SQRT2,r0=p.connectorDiameter/2,Lv=p.angleLegVertical,Lh=p.angleLegHorizontal;
  const pathSide=`M${n(row-r0)},${n(a0)} L${n(row-r0)},${n(a0+Lv)} L${n(row+r0)},${n(a0+Lv)} L${n(row+r0)},${n(a0)} A${n(r0)},${n(r0)} 0 0 0 ${n(row-r0)},${n(a0)}`;
  const pathTop=`M${n(a0)},${n(row-r0)} L${n(a0+Lh)},${n(row-r0)} L${n(a0+Lh)},${n(row+r0)} L${n(a0)},${n(row+r0)} A${n(r0)},${n(r0)} 0 0 1 ${n(a0)},${n(row-r0)}`;
  side+=`<g class="plan-edges" data-hidden-projection="side-angle" transform="translate(${n(sideX)} ${n(flip?y+h:y)}) scale(${s} ${flip?-s:s})"><path d="${pathSide}" class="hidden"/></g>`;
  top+=`<g class="plan-edges" data-hidden-projection="top-angle" transform="translate(${n(flip?x+w:x)} ${n(belowY)}) scale(${flip?-s:s} ${s})"><path d="${pathTop}" class="hidden"/></g>`;
 }
 if(def.connector==='biscuit'||def.loose){
  let min,max,zStart,zWidth,rows;
  if(def.connector==='biscuit'){
   const {length:len,width:hei}=BISCUIT_PROFILES[p.biscuitSize],half=p.biscuitSlotLength/2,R=(half*half+p.biscuitDepth**2)/(2*p.biscuitDepth);let extent=0;
   for(let j=0;j<=200;j++){const u=-half+j*half/100,normal=Math.sqrt(Math.max(0,R*R-u*u))-(R-p.biscuitDepth);extent=Math.max(extent,Math.abs((u+normal)/Math.SQRT2),Math.abs((u-normal)/Math.SQRT2));}
   min=p.biscuitCenter/Math.SQRT2-extent;max=p.biscuitCenter/Math.SQRT2+extent;zWidth=4;rows=d.rows;
  }else{const mid=faceLength/2,dep=p.looseDepth,coords=[[mid-dep/2,0],[mid+dep/2,dep],[mid+dep/2,-dep]].map(([u,v])=>(u+v)/Math.SQRT2);min=Math.min(...coords);max=Math.max(...coords);zWidth=D/3;rows=[D/2];}
  for(const row of rows)for(const flip of [false,true]){
   const yy=flip?y+h-max*s:y+min*s,xx=flip?x+w-max*s:x+min*s;
   side+=`<g data-hidden-projection="side-${def.connector||'loose-tenon'}">${rect(sideX+(row-zWidth/2)*s,yy,zWidth*s,(max-min)*s,'hidden')}</g>`;
   top+=`<g data-hidden-projection="top-${def.connector||'loose-tenon'}">${rect(xx,belowY+(row-zWidth/2)*s,(max-min)*s,zWidth*s,'hidden')}</g>`;
  }
 }
 if(physicalEdges){
  for(const view of ['front','side','top'])for(const edge of frameProjectedEdges(m,view)){
   const project=pt=>view==='front'?[x+pt[0]*s,y+pt[1]*s]:view==='side'?[sideX+pt[0]*s,y+pt[1]*s]:[x+pt[0]*s,belowY+pt[1]*s];
   const A=project(edge.a),B=project(edge.b);const drawing=`<g data-edge-view="${view}" data-edge-visibility="${edge.visible?'visible':'hidden'}">`+line(...A,...B,edge.visible?'visible-edge':'hidden')+'</g>';
   if(view==='front')a+=drawing;
   else if(view==='side')side+=drawing;
   else top+=drawing;
  }
 }
 // Front: the bead ring is behind the front web, so its true outlines and
 // four mitres are hidden. Side/top: only the rear overhang is exposed.
 if(d.filling?.ok&&d.filling.enabled&&!d.splitFilling){
  const f=d.filling,assembly=frameFillingAssembly(f);
  a+='<g data-filling-view="front">';
  for(const bead of assembly.beads)a+=`<path data-work-bead="${bead.id}" data-bead-joint="45" d="M${bead.points.map(([u,z])=>n(x+u*s)+','+n(y+z*s)).join(' L')} Z" class="hidden"/>`;
  a+=text(x+w/2,y+h/2,f.fillingLabel+' '+ff(f.p.mirrorThickness)+' mm','small','middle')+text(x+w/2,y+h/2+5,'Halteleisten rückseitig · 45°','tiny','middle')+'</g>';
  const mx=f.mirrorFront,mt=f.p.mirrorThickness,gy=B-f.mirrorEdge,gx=V-f.mirrorEdge,ry=B-f.p.rebateWidth,rx=V-f.p.rebateWidth;
  side+='<g data-filling-view="side">'+rect(sideX+mx*s,y+gy*s,mt*s,(H-2*gy)*s,'hidden');
  side+=rect(sideX+f.beadFront*s,y+ry*s,(Math.min(D,f.beadBack)-f.beadFront)*s,(H-2*ry)*s,'hidden');
  if(f.rearProjection>0)side+=rect(sideX+D*s,y+assembly.outerInset.y*s,f.rearProjection*s,assembly.outerHeight*s,'bead-projection');side+='</g>';
  top+='<g data-filling-view="top">'+rect(x+gx*s,belowY+mx*s,(W-2*gx)*s,mt*s,'hidden');
  top+=rect(x+rx*s,belowY+f.beadFront*s,(W-2*rx)*s,(Math.min(D,f.beadBack)-f.beadFront)*s,'hidden');
  if(f.rearProjection>0)top+=rect(x+assembly.outerInset.x*s,belowY+D*s,assembly.outerWidth*s,f.rearProjection*s,'bead-projection');top+='</g>';
 }
 const fields=d.fillingFields||[];
 for(const field of fields){
  const left=x+field.x*s,top=y+(H-field.y-field.height)*s,wide=field.width*s,high=field.height*s;
  const cls={panel:'filling-panel',glass:'filling-glass',mirror:'mirror-face'}[d.filling.fillingType];
  a+=`<g data-filling-field="${field.mark}">`+rect(left,top,wide,high,cls)+text(left+wide/2,top+high/2,field.mark,'measure','middle')+'</g>';
 }
 if(fields.length){
  const f=d.filling,panelDepth=f.p.mirrorThickness*s,inset=f.mirrorEdge*s,offset=f.mirrorFront*s;
  for(const field of fields.filter(field=>field.x===fields[0].x))
   side+=rect(sideX+offset,y+(H-field.y-field.height)*s-inset,panelDepth,field.cutHeight*s,'hidden');
  for(const field of fields.filter(field=>field.y===fields[0].y))
   top+=rect(x+field.x*s-inset,belowY+offset,field.cutWidth*s,panelDepth,'hidden');
 }
 const members=d.members||[];
 const pieces=members.flatMap(frameMemberPieces);
 for(const m of [...pieces].sort((a,b)=>Number(a.horizontal)-Number(b.horizontal))){
  const left=x+m.x*s,top=y+(H-m.y-m.h)*s,wide=m.w*s,high=m.h*s;
  a+=`<g data-frame-member="${m.mark}">`+rect(left,top,wide,high,'wood');
  if(m.tenon){
   const depth=m.tenon*s;
   if(m.outerStart)a+=m.horizontal?rect(left-depth,top,depth,high,'hidden'):rect(left,top+high,wide,depth,'hidden');
   if(m.outerEnd)a+=m.horizontal?rect(left+wide,top,depth,high,'hidden'):rect(left,top-depth,wide,depth,'hidden');
  }
  a+='</g>';
 }
 for(const {horizontal,face,center,connector} of d.memberBores||[]){
  const depth=connector.depth*s,slot=connector.slot*s;
  a+=horizontal?rect(x+face*s-depth,y+(H-center)*s-slot/2,2*depth,slot,'hidden'):
   rect(x+center*s-slot/2,y+(H-face)*s-depth,slot,2*depth,'hidden');
 }
 for(const m of pieces){
  const firstNotch=Math.min(m.length,...m.notches.map(notch=>notch.start));
  const position=(firstNotch>0?firstNotch:m.length)/2;
  const u=m.x+(m.horizontal?position:m.w/2), z=m.y+(m.horizontal?m.h/2:position);
  a+=text(x+u*s,y+(H-z)*s,m.mark,'measure','middle');
 }
 // Model depth is measured from the front. Draw it from right to left on the sheet.
 const sideGeometry=`<g transform="translate(${n(2*sideX+t)} 0) scale(-1 1)">${side}</g>`;
 side=viewTitle(sideX,viewTitleY,'Ansicht von rechts')+text(sideX,viewTitleY+6,'Vorderseite rechts','small')+sideGeometry;
 top+=viewTitle(x,belowY-4,'Draufsicht');
 const data=frameSheetRows(p,def,d),box=L.data,wrapped=frameWrappedRows(L.id==='compact'&&def.connector==='dowel'?[mitreBores?'D = '+f(D)+' mm · '+p.material:'Werkstoff · '+p.material,...data.slice(3)]:data,box.w);
 let notes='';
 let dataY=box.y;for(const row of wrapped){notes+=text(box.x,dataY,row,'tiny');dataY+=box.step;}
 const [limitD,maxB,maxV]=L.detailLimits,maxD=d.filling?.ok?Math.min(limitD,L.width-7-L.ax-6):limitD,q=[1,.5,.2,.1,.05,.02,.01].find(q=>Math.max(D,d.filling?.beadBack||0)*q<=maxD&&V*q<=maxV&&B*q<=maxB)||.005;
 const {ax,ay,bx,by,ext}=L,Z=D*q,Y=B*q,X=V*q;
 const boreLeft=sideX+t+27,boreTop=L.data.x>=sideX+t?96:y+21;
 const inlineBores=mitreBores&&!showStockSections&&boreLeft+faceLength+30<=L.width-12&&boreTop+D+26<=L.footer-3;
 const separateBores=mitreBores&&!inlineBores;

 function mitreBoreDrawing(left,top,scale){
  const right=left+faceLength*scale,bottom=top+D*scale;
  const centers=d.axes.map(axis=>left+axis*scale);
  const rows=d.rows.map(row=>top+row*scale);
  const radius=p.connectorDiameter*scale/2;
  const tick=(x,y)=>line(x-.85,y-.85,x+.85,y+.85,'dim');
  const horizontal=(points,y,label)=>{
   const first=points[0],last=points.at(-1),fits=last-first>=label.length*1.65;
   return points.map(x=>line(x,top,x,y-1.6,'dim')+tick(x,y)).join('')+
    line(first,y,fits?last:last+label.length*1.65+3,y,'dim')+
    text(fits?(first+last)/2:last+2,y-1.7,label,'measure',fits?'middle':'start');
  };
  const vertical=(points,x,label)=>{
   const first=points[0],last=points.at(-1),fits=last-first>=label.length*1.65;
   return points.map(y=>line(left,y,x-1.6,y,'dim')+tick(x,y)).join('')+
    line(x,first,x,fits?last:last+label.length*1.65+3,'dim')+
    `<text class="measure" transform="translate(${n(x-1.7)} ${n(fits?(first+last)/2:last+2)}) rotate(-90)" text-anchor="${fits?'middle':'end'}">${e(label)}</text>`;
  };
  let drawing=`<g data-mitre-bore-pattern="true" data-detail-scale="${n(scale)}">`;
  drawing+=text(left,top-34,'Bohrbild · Gehrungsfläche','bold');
  drawing+=text(left,top-29,'M 1:'+f(1/scale)+' · je Gehrungsfläche','tiny');
  drawing+=line(left,bottom,left,bottom+2,'dim')+text(left,bottom+5,'Außenkante','tiny');
  drawing+=text(right+2,top+1,'Vorderfläche','tiny');
  drawing+=text(right+2,bottom+1,'Rückfläche','tiny');
  const profile=frameProfileInterval(m);
  if(profile){
   const notchX=right-d.profile.depth*Math.SQRT2*scale;
   const notchStart=top+profile[0]*scale;
   const outline=[[left,top],[right,top],[right,notchStart],[notchX,notchStart],[notchX,bottom],[left,bottom]];
   drawing+=`<path d="M${outline.map(point=>point.map(n).join(',')).join(' L')} Z" class="wood"/>`;
  }else drawing+=rect(left,top,right-left,bottom-top,'wood');
  const firstOffset=f(d.axes[0]);
  drawing+=horizontal([left,centers[0]],top-8,firstOffset);
  if(centers.length>1)drawing+=horizontal(centers,centers[0]-left>=firstOffset.length*1.65?top-8:top-18,(centers.length>2?(centers.length-1)+' × ':'')+f(p.connectorSpacing));
  drawing+=vertical([top,rows[0]],left-8,f(d.rows[0]));
  if(rows.length>1)drawing+=vertical(rows,left-16,(rows.length>2?(rows.length-1)+' × ':'')+f(p.connectorRowSpacing));
  for(const y of rows){
   drawing+=line(left,y,right,y,'axis');
   for(const x of centers){
    drawing+=`<circle data-mitre-bore="true" cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" class="white"/>`;
    drawing+=line(x-radius-1,y,x+radius+1,y,'axis')+line(x,y-radius-1,x,y+radius+1,'axis');
   }
  }
  drawing+=text(left,bottom+11,(centers.length*rows.length)+' × Ø '+f(p.connectorDiameter)+' · Bohrtiefe '+f(d.boreDepth)+' mm','small');
  drawing+=text(left,bottom+16,'Rechtwinklig zur Gehrungsfläche bohren','tiny');
  return drawingBlock('mitre-bores','Bohrbild · Gehrungsfläche',drawing+'</g>');
 }

 // The axes in the model are measured along the actual mitre, from the outside corner.
 const seamX=V/faceLength,seamY=B/faceLength;
 const cornerRadius=p.connectorDiameter/2;
 const lastAxis=d.axes?.at(-1)??0;
 const clearance=Math.max(7,cornerRadius*2);
 const cornerWidth=Math.max(V,lastAxis*seamX+d.boreDepth*seamY+cornerRadius*seamX)+clearance;
 const cornerHeight=Math.max(B,lastAxis*seamY+d.boreDepth*seamX+cornerRadius*seamY)+clearance;
 const detailScales=[1,.5,.2,.1,.05,.02,.01,.005,.002,.001];
 function cornerPlacement(areas,scales=detailScales){
  for(const scale of scales)for(const {left,top,right,bottom} of areas){
   if(Math.max(42,cornerWidth*scale+3)<=right-left&&cornerHeight*scale+9<=bottom-top)return {left,top,scale};
  }
  return null;
 }

 function mitreCornerDrawing({left,top,scale}){
  const x=u=>left+u*scale,y=v=>top+v*scale;
  const right=x(cornerWidth),bottom=y(cornerHeight),innerX=x(V),innerY=y(B);
  const piece=(points,fill)=>`<path d="M${points.map(([u,v])=>n(u)+','+n(v)).join(' L')} Z" style="fill:${fill};stroke:none"/>`;
  let corner=text(left,top-12,'Rahmenecke · Gehrung','bold')+text(left,top-7,'M 1:'+f(1/scale),'tiny');
  corner+=piece([[left,top],[right,top],[right,innerY],[innerX,innerY]],'#eee2cc');
  corner+=piece([[left,top],[innerX,innerY],[innerX,bottom],[left,bottom]],'#f3eee3');
  corner+=line(left,top,right,top)+line(innerX,innerY,right,innerY)+waveV(right,top,innerY-top);
  corner+=line(left,top,left,bottom)+line(innerX,innerY,innerX,bottom)+waveH(left,bottom,innerX-left);
  corner+=line(left,top,innerX,innerY)+line(left,top,left,top-3,'dim')+line(left,top-3,left+3,top-3,'dim');
  corner+=text(left+4,top-2.3,'Außenkante','tiny');
  for(const axis of d.axes){
   const depth=d.boreDepth*scale,r=cornerRadius*scale,insertion=d.insertion*scale;
   corner+=`<g data-mitre-corner-dowel="true" data-mitre-axis="${n(axis)}" transform="matrix(${n(seamY)} ${n(-seamX)} ${n(seamX)} ${n(seamY)} ${n(x(axis*seamX))} ${n(y(axis*seamY))})">`;
   corner+=rect(-depth,-r,2*depth,2*r,'hidden');
   corner+=`<rect x="${n(-insertion)}" y="${n(-r)}" width="${n(2*insertion)}" height="${n(2*r)}" style="fill:#c89e6f"/>`;
   corner+=line(-depth-1,0,depth+1,0,'axis')+line(0,-r,0,r)+'</g>';
  }
  corner+=text(left,bottom+6,'Aufrechter Fries','tiny');
  return drawingBlock('mitre-corner','Rahmenecke · Gehrung',`<g data-mitre-corner="true" data-detail-scale="${n(scale)}">${corner}</g>`);
 }

 const separateBoreScale=[1,.5,.2,.1,.05,.02,.01,.005].find(value=>faceLength*value<=210&&D*value<=103)||.002;
 const inlineCorner=inlineBores&&!cornerOnSeparateSheet?cornerPlacement([
  {left:boreLeft+faceLength+23,top:boreTop,right:L.width-11,bottom:L.footer-3},
  {left:boreLeft,top:boreTop+D+38,right:L.width-11,bottom:L.footer-3}
 ],[1,.5,.2]):null;
 const cornerBesideBores=separateBores&&!cornerOnSeparateSheet?cornerPlacement([
  {left:68+faceLength*separateBoreScale,top:69,right:286,bottom:191},
  {left:45,top:107+D*separateBoreScale,right:286,bottom:191}
 ],[1,.5,.2]):null;
 const separateCorner=mitreBores&&!inlineCorner&&!cornerBesideBores;
 let detailDefs='';
 let details=inlineBores?mitreBoreDrawing(boreLeft,boreTop,1):'';
 if(inlineCorner)details+=mitreCornerDrawing(inlineCorner);
 if(showStockSections){
  // Schema 3: cuts in clear stock, looking toward the neighbouring corner.
  // Offsets position the plane only; they are deliberately not workpiece dimensions.
  const gapX=Math.min(40,(W-2*V)/4),gapY=Math.min(40,d.openingHeight/4);
  let cutX=V+gapX,cutY=B+p.bottomClearance+gapY;
  if(def.connector==='angle'){
   const far=Math.max(...d.axes)/Math.SQRT2;
   cutX=Math.max(cutX,Math.min(W/2,(far+p.angleLegHorizontal+p.glueAir+W/2)/2));
   cutY=Math.max(cutY,Math.min(H/2,(far+p.angleLegVertical+p.glueAir+H/2)/2));
  }
  a+=`<g data-cut-source="1-1" data-cut-x="${n(cutX)}" data-clear-stock="true">`+line(x+cutX*s,upperY-2,x+cutX*s,upperY+b+2,'section-axis')+arrow(x+cutX*s,upperY-1,-1,0)+arrow(x+cutX*s,upperY+b+1,-1,0)+text(x+cutX*s+2,upperY+b+6,'1–1','bold')+'</g>';
  a+=`<g data-cut-source="2-2" data-cut-y="${n(H-cutY)}" data-clear-stock="true">`+line(x+w-v-3,y+h-cutY*s,x+w+3,y+h-cutY*s,'section-axis')+arrow(x+w-v-2,y+h-cutY*s,0,1)+arrow(x+w+2,y+h-cutY*s,0,1)+text(L.id==='compact'?x+w+6:x+w-v-10,y+h-cutY*s+1,'2–2','bold')+'</g>';
  const ellipse=(cx,cy,rx,ry,cls='hidden')=>`<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" class="${cls}"/>`;
  const poly=(pts,cls)=>`<path d="M${pts.map(pt=>pt.map(n).join(',')).join(' L')} Z" class="${cls}"/>`;
  const interval=frameProfileInterval(m);
  function cutProfile(which){
   const total=which===1?B:V,dep=d.profile?.depth||0;
   if(!interval)return rect(which===1?ax:bx,which===1?ay:by,which===1?Z:X,which===1?Y:Z,'hatched');
   const [z0,z1]=interval;
   const points=which===1?[[0,0],[D,0],[D,total],[z1,total],[z1,total-dep],[z0,total-dep],[z0,total],[0,total]]:[[0,0],[total,0],[total,D],[0,D],[0,z1],[dep,z1],[dep,z0],[0,z0]];
   return poly(points.map(([u,v])=>[which===1?ax+u*q:bx+u*q,which===1?ay+v*q:by+v*q]),'hatched');
  }
  const sections=[null,'',''];
  for(const which of [1,2]){
   const cx=which===1?ax:bx-ext,cy=which===1?ay:by,cw=which===1?Z:X+ext,ch=which===1?Y+ext:Z;
   detailDefs+=`<clipPath id="frame-clear-${which}"><rect x="${cx-.15}" y="${cy-.15}" width="${cw+.3}" height="${ch+.3}"/></clipPath>`;
   sections[which]+=text(which===1?ax:bx,which===1?ay-8:by-8,'Schnitt '+which+'–'+which,'bold')+text(which===1?ax:bx,which===1?ay-3:by-3,'M 1:'+f(1/q)+(L.id==='tall'&&which===1?' · Querschnitt':' · freier Rahmenquerschnitt'),'tiny');
   sections[which]+=`<g data-cut-detail="${which}-${which}" data-clear-stock="true">`+cutProfile(which);
   sections[which]+=`<g clip-path="url(#frame-clear-${which})">`;
   if(physicalEdges){
    const edges=frameProjectedEdges(m,which===1?'side':'top',which===1?{xMax:cutX}:{yMin:H-cutY});
    for(const edge of edges){const project=pt=>which===1?[ax+pt[0]*q,ay+(pt[1]-p.topRecess)*q]:[bx+(pt[0]-W+V)*q,by+pt[1]*q];sections[which]+=`<g data-detail-edge="${which}" data-edge-visibility="${edge.visible?'visible':'hidden'}">`+line(...project(edge.a),...project(edge.b),edge.visible?'visible-edge':'hidden')+'</g>';}
   }else{
    if(which===1)sections[which]+=rect(ax,ay,Z,Y,'visible-edge')+line(ax,ay+Y,ax,ay+Y+ext)+line(ax+Z,ay+Y,ax+Z,ay+Y+ext);
    else sections[which]+=rect(bx,by,X,Z,'visible-edge')+line(bx-ext,by,bx,by)+line(bx-ext,by+Z,bx,by+Z);
    if(def.division&&!def.loose)for(let j=1;j<def.division;j++)sections[which]+=which===1?line(ax+D*j/def.division*q,ay,ax+D*j/def.division*q,ay+Y,'hidden'):line(bx,by+D*j/def.division*q,bx+X,by+D*j/def.division*q,'hidden');
   }
   // Projection of a circular cylinder: circle only when the axis is normal to view.
   function cylinder(center,row,half,normal,radius){
    const span=half*Math.sqrt(1-normal*normal),cap=radius*Math.abs(normal);
    if(which===1){const xx=ax+row*q,yy=ay+center*q;if(span<1e-8)return ellipse(xx,yy,radius*q,radius*q);return ellipse(xx,yy-span*q,radius*q,cap*q)+ellipse(xx,yy+span*q,radius*q,cap*q)+line(xx-radius*q,yy-span*q,xx-radius*q,yy+span*q,'hidden')+line(xx+radius*q,yy-span*q,xx+radius*q,yy+span*q,'hidden');}
    const xx=bx+(V-center)*q,yy=by+row*q;if(span<1e-8)return ellipse(xx,yy,radius*q,radius*q);return ellipse(xx-span*q,yy,cap*q,radius*q)+ellipse(xx+span*q,yy,cap*q,radius*q)+line(xx-span*q,yy-radius*q,xx+span*q,yy-radius*q,'hidden')+line(xx-span*q,yy+radius*q,xx+span*q,yy+radius*q,'hidden');
   }
   if(def.connector==='dowel'){
    sections[which]+='<g data-connector="dowel" data-projection="hidden-cylinder">';
    for(const row of d.rows){
     if(def.mitre)for(const axis of d.axes)sections[which]+=cylinder(axis/Math.SQRT2,row,d.boreDepth,1/Math.SQRT2,p.connectorDiameter/2);
     else if(which===1&&p.through==='vertical'||which===2&&p.through==='horizontal')for(const axis of d.axes)sections[which]+=cylinder(axis,row,0,1,p.connectorDiameter/2);
     else sections[which]+=cylinder(which===1?B:V,row,d.boreDepth,0,p.connectorDiameter/2);
    }sections[which]+='</g>';
   }
   if(def.connector==='angle'){
    sections[which]+='<g data-connector="angle" data-projection="hidden-cylinder">';
    for(const row of d.rows)for(const axis of d.axes){const c=axis/Math.SQRT2,r=p.connectorDiameter/2,L=which===1?p.angleLegVertical:p.angleLegHorizontal;
     if(which===1){const xx=ax+row*q,yy=ay+c*q;sections[which]+=ellipse(xx,yy,r*q,r*q)+line(xx-r*q,yy,xx-r*q,yy+L*q,'hidden')+line(xx+r*q,yy,xx+r*q,yy+L*q,'hidden')+line(xx-r*q,yy+L*q,xx+r*q,yy+L*q,'hidden');}
     else{const xx=bx+(V-c)*q,yy=by+row*q;sections[which]+=ellipse(xx,yy,r*q,r*q)+line(xx,yy-r*q,xx-L*q,yy-r*q,'hidden')+line(xx,yy+r*q,xx-L*q,yy+r*q,'hidden')+line(xx-L*q,yy-r*q,xx-L*q,yy+r*q,'hidden');}
    }sections[which]+='</g>';
   }
   if(def.loose||def.connector==='biscuit'){
    let lo,hi,thick,rows;
    if(def.loose){const mid=faceLength/2,dep=p.looseDepth,cs=[mid-dep/2,mid+dep/2+dep,mid+dep/2-dep].map(v=>v/Math.SQRT2);lo=Math.min(...cs);hi=Math.max(...cs);thick=D/3;rows=[D/2];}
    else{const h=p.biscuitSlotLength/2,R=(h*h+p.biscuitDepth**2)/(2*p.biscuitDepth);let span=0;for(let j=0;j<=400;j++){const u=-h+2*h*j/400,norm=Math.sqrt(Math.max(0,R*R-u*u))-(R-p.biscuitDepth);span=Math.max(span,Math.abs((u+norm)/Math.SQRT2),Math.abs((u-norm)/Math.SQRT2));}lo=p.biscuitCenter/Math.SQRT2-span;hi=p.biscuitCenter/Math.SQRT2+span;thick=4;rows=d.rows;}
    sections[which]+=`<g data-connector="${def.loose?'loose-tenon':'biscuit'}" data-projection="hidden">`;
    for(const row of rows)sections[which]+=which===1?rect(ax+(row-thick/2)*q,ay+lo*q,thick*q,(hi-lo)*q,'hidden'):rect(bx+(V-hi)*q,by+(row-thick/2)*q,(hi-lo)*q,thick*q,'hidden');
    sections[which]+='</g>';
   }
   sections[which]+='</g>'+frameFillingSectionDrawing(m,which,{ax,ay,bx,by,q,ext})+(which===1?waveH(ax,ay+Y+ext,Z):waveV(bx-ext,by,Z));
   sections[which]+=frameSectionConnectorDimensions(m,which,{ax,ay,bx,by,q,ext,layout:L});
   sections[which]+='</g>';
  }
  // Dimension the actual section and the joint partition; never dimension cut placement.
  const widthDimensionGap=def.connector==='dowel'&&L.id!=='tall'?19:isInsert?15:7;
  sections[1]+=dv(ay,ay+Y,ax-(isInsert?17:5),ax,'B = '+f(B));
  sections[2]+=dh(bx,bx+X,by+Z+widthDimensionGap,by+Z,'B = '+f(V));
  const division=def.division&&!def.loose;
  if(division){
   const label=f(D/def.division),group=Z/def.division<Math.max(5,label.length*1.5);
   if(group){
    sections[1]+='<g data-grouped-division="true">'+dh(ax,ax+Z,ay+Y+ext+7,ay+Y+ext+2,def.division+' × '+label);
    sections[2]+='<g data-grouped-division="true">'+dv(by,by+Z,bx+X+5,bx+X,def.division+' × '+label);
    for(let j=1;j<def.division;j++){
     sections[1]+=line(ax+Z*j/def.division,ay+Y+ext+5,ax+Z*j/def.division,ay+Y+ext+9,'dim');
     sections[2]+=line(bx+X+3,by+Z*j/def.division,bx+X+7,by+Z*j/def.division,'dim');
    }
    sections[1]+='</g>';
    sections[2]+='</g>';
   }else for(let j=0;j<def.division;j++){
    sections[1]+=dh(ax+Z*j/def.division,ax+Z*(j+1)/def.division,ay+Y+ext+7,ay+Y+ext+2,label);
    sections[2]+=dv(by+Z*j/def.division,by+Z*(j+1)/def.division,bx+X+5,bx+X,label);
   }
  }
  sections[1]+=dh(ax,ax+Z,ay+Y+ext+(division||isInsert?15:7),ay+Y+ext+2,'D = '+f(D));
  sections[2]+=dv(by,by+Z,bx+X+(division?11:isInsert?13:5),bx+X,'D = '+f(D));
  if(d.profile){const [z0,z1]=interval,dd=d.profile.depth;
   sections[2]+=dh(bx,bx+dd*q,by+Z+11,by+Z,'a = '+f(dd))+dv(by+z0*q,by+z1*q,L.id==='compact'?289:bx+X+16,bx+X,(def.groove?'Nut ':'b = ')+f(z1-z0));
  }
  if(d.filling?.ok&&d.filling.enabled){
   const g=d.filling,out=g.beadOuter,dimensionBottom=L.id==='wide'?L.by-12:L.footer-5;
   sections[1]+='<g data-filling-dimensions="true">';
   sections[1]+=dv(ay+(B-out)*q,ay+(B-g.beadStart)*q,ax+g.beadBack*q+6,ax+g.beadBack*q,ff(g.p.beadWidth));
   if(ay+Y+ext+23<=dimensionBottom)sections[1]+=dh(ax+g.beadFront*q,ax+g.beadBack*q,ay+Y+ext+23,ay+(B-g.beadStart)*q,ff(g.p.beadInnerThickness));
   if(ay+Y+ext+31<=dimensionBottom)sections[1]+=dh(ax+g.mirrorFront*q,ax+g.mirrorBack*q,ay+Y+ext+31,ay+Y+ext,'Füllung '+ff(g.p.mirrorThickness));
   if(g.rearProjection>0&&ay+Y+ext+39<=dimensionBottom)sections[1]+=dh(ax+D*q,ax+g.beadBack*q,ay+Y+ext+39,ay+(B-g.beadStart)*q,ff(g.rearProjection));
   sections[1]+='</g>';
  }
  details+=drawingBlock('section-1','Schnitt 1–1',sections[1])+drawingBlock('section-2','Schnitt 2–2',sections[2]);
  const lx=L.legend.x,ly=L.legend.y,short=L.id!=='compact';
  if(!isInsert)notes+=rect(lx,ly,4,3,'hatched')+text(lx+7,ly+2.5,short?'Schnittfläche':'Tatsächlich geschnittenes Holz','tiny')+line(lx,ly+8,lx+4,ly+8)+text(lx+7,ly+9,short?'Sichtbare Kante':'Sichtbare Kante hinter dem Schnitt','tiny')+line(lx,ly+16,lx+4,ly+16,'hidden')+text(lx+7,ly+17,short?'Verdeckte Kante':'Verdeckte Verbindungskante','tiny');
  if(!short&&!isInsert)notes+=text(lx,ly+23,'Rückliegende Hölzer: ohne Schraffur, gewellter Abbruch.','tiny');
  if(d.filling?.ok)notes+=rect(lx,ly+25,4,3,'filling-bead')+text(lx+7,ly+27.5,'Halteleiste','tiny');

 }
 const drawingSheet=({width,height,footer,layout,description,defs,body,foot,page,subtitle='Nr. '+def.number+' · '+def.name})=>`<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" role="img" data-frame-schema="${frameGeometryVersion(p)}" data-frame-layout="${layout}" data-arrange-area="8 27 ${width-8} ${footer-1}" aria-label="${description}"><defs><pattern id="frame-hatch" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M-1,1 L1,-1 M0,2 L2,0 M1,3 L3,1" class="hatchline"/></pattern><pattern id="frame-bead-hatch" width="1.8" height="1.8" patternUnits="userSpaceOnUse"><path d="M-1,.8 L.8,2.6 M0,0 L1.8,1.8 M1,-.8 L2.6,.8" class="hatchline"/></pattern>${defs}</defs><style>text{font-family:Arial,sans-serif;fill:#25372e}text.small{font-size:2.65px}.view-title{font-size:3px}.tiny{font-size:2.3px}.bold{font-size:3.15px;font-weight:bold}.title{font-size:4px;font-weight:bold}path,rect,circle,ellipse{stroke:#25372e;stroke-width:.22;fill:none}.wood{fill:#f3eee3}.white{fill:white}.hatched{fill:url(#frame-hatch)}.hatchline{stroke:#5e6b63;stroke-width:.12}.dim{stroke:#5e6b63;stroke-width:.13}.connector-note{font-size:2.25px;paint-order:stroke;stroke:white;stroke-width:.7px}.measure{font-size:2.5px;paint-order:stroke;stroke:white;stroke-width:.5px}.plan-edges .hidden{stroke-width:${n(.12/s)};stroke-dasharray:${n(1.3/s)} ${n(1/s)}}.plan-edges .axis{stroke-width:${n(.1/s)};stroke-dasharray:${n(3/s)} ${n(1/s)}}.axis{stroke-dasharray:4 1 .5 1;stroke-width:.12}.visible-edge{stroke-width:.22}.hidden{stroke-dasharray:1.3 1;stroke-width:.12}.section-axis{stroke-dasharray:3 1 .5 1}.cutmark{stroke-width:.35}.arrow{fill:#25372e;stroke:none}.break{stroke-width:.2}.connector{fill:#eef0e9;stroke-width:.18}.mirror-face{fill:#f9fcfd}.filling-glass{fill:#e1edf0;stroke-width:.25}.filling-panel{fill:#eadcc0;stroke-width:.25}.filling-padding{fill:#c5ccc7;stroke-width:.13}.filling-bead-mask{fill:white;stroke:none}.filling-bead{fill:url(#frame-bead-hatch);stroke-width:.3}.bead-projection{fill:#f3eee3;stroke-width:.22}</style><rect width="${width}" height="${height}" style="fill:white;stroke:none"/>${rect(7,6,width-14,height-12)}${text(12,14,'look, talk ’n build · '+title,'title')}${text(12,21,subtitle)}${line(7,26,width-7,26)}${body}${line(7,footer,width-7,footer)}${text(12,footer+6,foot,'tiny')}${text(width-9,footer+6,status+' · '+page,'tiny','end')}</svg>`;
 const machining=p.hardwareMachining?.operations?.length;
 const basePages=1+extraSheets+Number(separateCorner)+Number(separateBores)+Number(!!machining)+Number(!!fields.length)+Number(!!d.shelf)+Number(!!d.shelf?.lap);
 const memberPages=frameMemberSheets(members,{title,status,page:2+Number(separateBores)+Number(!!machining),total:basePages+1,crossing:d.memberCrossing});
 const total=basePages+memberPages.length;
 const pages=[drawingSheet({...L,layout:L.id,description:showStockSections?'Rahmenzeichnung mit Schnitten im freien Rahmenholz':'Rahmenzeichnung · Übersichtsansichten',defs:detailDefs,
  body:drawingBlock('front','Vorderansicht',a)+drawingBlock('side','Ansicht von rechts',side)+drawingBlock('top','Draufsicht',top)+notes+details+(d.profile?text(L.id==='tall'?110:12,L.footer-2,'Nut/Falz: Brüstungen fachlich prüfen','tiny'):''),
  foot:'mm · Druck 100 %',
  page:'1/'+total})];
 if(separateBores){
  pages.push(drawingSheet({width:297,height:210,footer:194,layout:'mitre-bore',description:'Bohrbild · Gehrungsfläche',defs:'',
   body:mitreBoreDrawing(45,69,separateBoreScale)+(cornerBesideBores?mitreCornerDrawing(cornerBesideBores):''),foot:'mm · Druck 100 %',page:'2/'+total}));
 }
 if(machining)pages.push(hwMachiningSvg(hwFramePart(p),p.hardwareMachining.operations,{title,status,pageLabel:pages.length+1+'/'+total}));
 pages.push(...memberPages);
 if(fields.length)pages.push(frameFieldsSheet(fields,d.filling,{title,status,page:pages.length+1,total}));
 if(d.shelf)pages.push(frameShelfSheet(p,d.shelf,{title,status,page:pages.length+1,total,filled:!!d.filling?.enabled}));
 if(d.shelf?.lap)pages.push(frameShelfLapSheet(p,d.shelf,{title,status,page:pages.length+1,total}));
 if(separateCorner)pages.push(drawingSheet({
  width:297,height:210,footer:194,layout:'mitre-corner',description:'Rahmenecke · Gehrung',defs:'',
  body:mitreCornerDrawing(cornerPlacement([{left:32,top:54,right:286,bottom:191}])),
  foot:'mm · Druck 100 %',page:(pages.length+1)+'/'+total
 }));
 for(let i=0;i<extraSheets;i++)pages.push(drawingSheet({
  width:L.width,height:L.height,footer:L.footer,layout:'extra',description:'Ergänzungsblatt zur Rahmenzeichnung',
  subtitle:'Ergänzungsblatt',defs:'',body:'',foot:'mm · Druck 100 %',page:(pages.length+1)+'/'+total
 }));
 return pages;
}

const BISCUIT_PROFILES=Object.freeze(Object.fromEntries([
 ['0',47,15,8,9],['10',53,19,10,11],['20',56,23,12.3,13]
].map(([size,length,width,cutDepth,minFaceThickness])=>[size,Object.freeze({length,width,thickness:4,cutDepth,minFaceThickness,cutterDiameter:100,slotLength:2*Math.sqrt(100*cutDepth-cutDepth*cutDepth)})])));

const FRAME_MEMBER_TERMS=[
 {name:'Steg',match:/\b(?:(?:längs|quer|mittel)steg|steg)(?:e|en)?\b/i,
  description:'Inneres Rahmenteil, das zwei andere Rahmenteile verbindet. Es kann längs oder quer liegen und den Rahmen unterteilen oder aussteifen.'},
 {name:'Sprosse',match:/\bsprossen?\b/i,
  description:'Schmales inneres Rahmenteil, das die lichte Öffnung in Felder gliedert, etwa für Glas oder Füllungen.'},
 {name:'Traverse',match:/\btraversen?\b/i,
  description:'Waagerechtes Verbindungsteil zwischen aufrechten Hölzern. Im Regal kann eine Traverse beispielsweise als Auflager dienen.'}
];

function frameMemberAnswer(question,params){
 if(!isFrameConstruction(params)||!/^(?:was (?:ist|sind|bedeutet|bedeuten|versteht)|wie unterscheid|wodurch unterscheid|worin (?:liegt|besteht)|wofür (?:ist|sind|dient|dienen))/i.test(question.trim()))return null;
 const terms=FRAME_MEMBER_TERMS.filter(term=>term.match.test(question));
 return terms.length?terms.map(term=>term.name+' — '+term.description).join('\n'):null;
}

const key=s=>String(s||'').toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9ß]+/g,' ').trim();

const number=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v.replace(',','.')):NaN;

const format=v=>Number(v.toFixed(3)).toLocaleString('de-DE');

const FRAME_MOUNTING_QUESTION='Soll der fertige Rahmen an die Wand gehängt, aufgestellt oder in ein Möbel eingebaut werden?';

const FRAME_DRAWING_ACTION='Bitte ergänze oder prüfe die Füllung und Halteleisten unter „Werkzeichnung“.';

const FRAME_DIMENSION_ACTION='Bitte ergänze oder prüfe die Rahmenangaben unter „Werkzeichnung“.';

const WORKSHOP_DRAWING_ACTION='Bitte ergänze die Maße und Ausführung unter „Werkzeichnung“.';

function frameTalkFacts(params){
 if(params?.kind!==FRAME_KIND)return null;
 const model=buildFrameConstruction(params),f=model.d.filling,raw=params.filling;
 const fields=raw?frameFillingFields(raw):[];
 const missing=fields.filter(([k])=>!Number.isFinite(number(raw[k]))).map(([k])=>k);
 const known=!!raw&&['mirror-stepped-v1','frame-retained-v1'].includes(raw.kind);
 const type=known?frameFillingType(raw):null,shape=known?frameBeadType(raw):null;
 const lines=[];
 if(known){
  lines.push('Füllung: '+({mirror:'Spiegelglas',glass:'Glasscheibe',panel:'Platte / andere Füllung'}[type]||'noch zu wählen')+'.');
  if(['plain','rebated'].includes(shape))lines.push('Halteleisten: '+(shape==='plain'?'einfach, rechteckig':'überfälzt')+'.');
  if(Number.isFinite(number(raw.mirrorThickness)))lines.push('Füllungsdicke: '+format(number(raw.mirrorThickness))+' mm.');
  if(Number.isFinite(number(raw.beadWidth))&&Number.isFinite(number(raw.beadInnerThickness)))lines.push('Leistenbreite × Dicke: '+format(number(raw.beadWidth))+' × '+format(number(raw.beadInnerThickness))+' mm.');
  if(f?.ok)lines.push('Falz von hinten: '+format(f.rebateDepth)+' mm tief × '+format(f.p.rebateWidth)+' mm breit.','Rücksprung der Füllungsvorderfläche: '+format(f.mirrorFront)+' mm.');
 }
 return {model,filling:f,known,type,shape,missing,lines};
}

function frameTalkQuestionTopic(question,params){
 const q=key(question);
 if(FRAME_JOINTS[params?.joint]?.connector==='dowel'&&/^(?:welch|wie|was|gib|bitte|nenne)/.test(q)&&!/empfehl|geeignet|belast|hersteller/.test(q)&&/bohrtiefe|tief.*bohr|bohr.*tief|einsteck(?:tiefe|lange)|leimluft|leimzugabe|bohrgrund|tiefenspiel|bohrdurchmesser/.test(q)&&! /nagel|schraub|winkeldubel/.test(q))return 'frame-round-machining';
 if(question===FRAME_DRAWING_ACTION)return 'filling-action';
 if(question===FRAME_DIMENSION_ACTION)return 'frame-action';
 if(question===WORKSHOP_DRAWING_ACTION)return 'filling-action';
 if(question===FRAME_MOUNTING_QUESTION)return 'placement';
 if(/befestigung und beschlage des fertigen rahmens/.test(q)||/^(?:befestigung|aufhangung) (?:des|vom) (?:fertigen )?rahmens$/.test(q))return 'mounting';
 if(/objekt|rahmen|spiegel/.test(q)&&/steht|stehen|aufgestellt/.test(q)&&/hangt|hangen|gehangt|liegt|liegen/.test(q))return 'placement';
 if(/^(?:wozu|wofur)/.test(q)&&/objekt|rahmen|projekt|spiegel/.test(q))return 'purpose';
 if(/fullung(?:skonstruktion|sangabe)/.test(q)&&/werkzeichnung|hinterlegt|ausgewahlt/.test(q))return 'filling-meta';
 if(/unbekannte fullungs(?:konstruktion|angabe)/.test(q))return 'filling-meta';
 if(/(?:spiegelfalz|glasleisten|halteleisten).*werkzeichnung.*(?:nicht unterstutzt|noch nicht)/.test(q))return 'old-support';
 if(/(?:welche|welcher|was fur).*fullung(?: |$)/.test(q)&&!/befestig|auflage|spiel|material|holzart|dick|maß|mass/.test(q))return 'filling-type';
 if(/(?:leiste|glasstab)/.test(q)&&/einfach|uberfalzt|abgesetzt|rechteck|leistenform/.test(q)&&!/befestig|nagel|schraub|lange|zuschnitt|gehrung/.test(q))return 'bead-type';
 if(/spiegel|fullung|glasscheibe/.test(q)&&/rucksprung|zuruckliegen|zuruckliegen|zuruck liegen/.test(q)&&!/ringsum|fugenbild|turabmessung/.test(q))return 'mirrorRecess';
 const dimensions=[['mirrorThickness',/spiegeldicke|glasdicke|fullungsdicke|wie dick.*(?:spiegel|fullung|glasscheibe)/],['beadWidth',/leistenbreite|breite.*(?:glasleist|halteleist)/],['beadInnerThickness',/leistendicke|dicke.*(?:glasleist|halteleist)/],['rebateDepth',/falztiefe/],['rebateWidth',/falzbreite/],['frontWeb',/vordere[rn]? holzsteg/],['frontPadding',/einlagendicke vor|dick.*einlage vor/],['backPadding',/einlagendicke hinter|dick.*einlage hinter/],['sideClearance',/randspiel|seitliches spiel|spiel.*je kante/],['frame-width',/außenbreite|aussenbreite|breit.*(?:rahmen|außenmaß|aussenmaß)/],['frame-height',/außenhohe|aussenhohe|hoch.*rahmen|hohe.*rahmen/],['frame-thickness',/rahmendicke|dicke.*rahmenholz/]];
 for(const [field,re]of dimensions)if(re.test(q)&&/^(?:welch|wie |maß|mass|angabe)/.test(q)&&!/befestig|nagel|schraub|trag|last/.test(q))return field;
 if(/^(?:welch|was fur)/.test(q)&&/material.*fullung|holzart.*fullung/.test(q))return 'panelMaterial';
 if(/^(?:welch|was fur)/.test(q)&&/holzart|material.*rahmen/.test(q)&&!/fullung/.test(q))return 'frame-material';
 if(/^(?:welch|wie)/.test(q)&&/rahmeneckverbindung|rahmenecken verbinden/.test(q))return 'frame-joint';
 if(/^(?:welch|wie)/.test(q)&&/durchgehend|geschlitzt/.test(q)&&/rahmenholz|holzer/.test(q))return 'frame:through';
 if(/^(?:welch|wie)/.test(q)&&/maßstab|massstab/.test(q))return 'frame:viewScale';
 if(/^(?:welch|wie|was|gib|bitte|nenne)/.test(q)&&!/empfehl|geeignet|belast|hersteller/.test(q)){
  const depth=/fras(?:tiefe|en.*tief)|tief.*fras/.test(q),length=/fras(?:lange|en.*lang)|lang.*fras/.test(q);
  if(depth&&length)return 'frame-biscuit-machining';
  if(depth)return 'frame:biscuitDepth';
  if(length)return 'frame:biscuitSlotLength';
 }
 if(/^(?:welch|wie)/.test(q)&&!/empfehl|geeignet|belast|hersteller/.test(q))for(const [field,label]of FCON_FIELDS){
  if(q.includes(key(label)))return 'frame:'+field;
 }
 return null;
}

function frameTalkValue(topic,params,facts=frameTalkFacts(params)){
 if(!facts)return null;
 const raw=params.filling||{},p=facts.model.p;
 const positive=v=>Number.isFinite(number(v))&&number(v)>0;
 const zeroAllowed=v=>Number.isFinite(number(v))&&number(v)>=0&&number(v)<=1000;
 if(topic==='frame-material')return p.material?.trim()&&!/noch offen|festlegen|unbekannt/i.test(p.material)?p.material:null;
 if(topic==='frame-joint')return facts.model.def?.name||null;
 if(topic==='frame-round-machining')return facts.model.def?.connector==='dowel'&&positive(p.connectorDiameter)&&positive(p.connectorLength)?'Bohrer Ø '+ff(p.connectorDiameter)+' mm, Einstecktiefe '+ff(facts.model.d.insertion)+' mm je Teil, Bohrtiefe '+ff(facts.model.d.boreDepth)+' mm je Teil (2 mm Zugabe)':null;
 if(topic==='frame-biscuit-machining')return facts.model.def?.connector==='biscuit'&&frameBiscuitProfile(p.biscuitSize)?'Frästiefe '+ff(p.biscuitDepth)+' mm je Teil, Fräslänge '+ff(p.biscuitSlotLength)+' mm, Nutbreite 4 mm':null;
 if(topic?.startsWith('frame:')){
  const field=topic.slice(6),def=facts.model.def||{};
  if(field==='through')return frameNeedsThrough(p.joint)?({vertical:'aufrechte Rahmenhölzer',horizontal:'waagerechte Rahmenhölzer'})[p.through]||null:null;
  if(field==='viewScale')return Number.isFinite(facts.model.scale)?'1:'+format(1/facts.model.scale):null;
  const active=new Set(['width','height','verticalWidth','horizontalWidth','thickness']);
  if(def.groove)for(const f of ['grooveWidth','grooveDepth','grooveOffset'])active.add(f);
  if(def.loose)active.add('looseDepth');
  if(['dowel','angle'].includes(def.connector))for(const f of ['connectorDiameter',...(def.connector==='angle'?['angleLegHorizontal','angleLegVertical','angleRadius']:['connectorLength']),'connectorCount','connectorFirst','connectorRows','connectorFaceMargin','glueAir',...(number(p.connectorCount)>1?['connectorSpacing']:[]),...(number(p.connectorRows)>1?['connectorRowSpacing']:[])])active.add(f);
  if(def.connector==='biscuit')for(const f of ['biscuitSize','biscuitDepth','biscuitSlotLength','biscuitCenter','biscuitRows','biscuitFirst',...(number(p.biscuitRows)>1?['biscuitSpacing']:[])])active.add(f);
  if(!active.has(field))return null;
  if(field==='biscuitSize')return ['0','10','20'].includes(String(p[field]))?'Größe '+p[field]:null;
  return Number.isFinite(number(p[field]))&&number(p[field])>=(field==='glueAir'?0:0.000001)&&number(p[field])<=10000?format(number(p[field]))+(field.includes('Count')||field.includes('Rows')?' Stück':' mm'):null;
 }
 const base={'frame-width':'width','frame-height':'height','frame-thickness':'thickness'}[topic];
 if(base)return positive(p[base])&&number(p[base])<=10000?format(number(p[base]))+' mm':null;
 if(!facts.known){
  if(topic==='rebateDepth'&&facts.model.d.profile?.type==='rebate')return format(facts.model.d.profile.width)+' mm';
  if(topic==='rebateWidth'&&facts.model.d.profile?.type==='rebate')return format(facts.model.d.profile.depth)+' mm';
  return null;
 }
 const D=number(p.thickness),web=number(raw.frontWeb),padding=number(raw.frontPadding);
 if(topic==='panelMaterial')return facts.type==='panel'&&String(raw.panelMaterial||'').trim()?String(raw.panelMaterial).trim():null;
 if(topic==='rebateDepth')return positive(D)&&positive(web)&&web<D?format(D-web)+' mm':null;
 if(topic==='mirrorRecess')return positive(web)&&zeroAllowed(raw.frontPadding)&&positive(raw.mirrorThickness)&&web+padding+number(raw.mirrorThickness)<D?format(web+padding)+' mm':null;
 if(['frontPadding','backPadding','sideClearance'].includes(topic))return zeroAllowed(raw[topic])?format(number(raw[topic]))+' mm':null;
 if(topic==='beadWidth'&&facts.shape==='plain'&&number(raw.beadWidth)>number(raw.rebateWidth))return null;
 if(topic==='rebateWidth'&&number(raw.rebateWidth)>=Math.min(number(p.verticalWidth),number(p.horizontalWidth)))return null;
 if(positive(raw[topic])&&number(raw[topic])<=1000)return format(number(raw[topic]))+' mm';
 return null;
}

function frameTalkKnownAnswer(text,params){
 // A pure question about an entered value is not a request to change it.
 if(/ändern|ändere|ersetze|statt|korrigiere|vorschlag|empfiehl|besser|passt|geeignet/i.test(text||''))return null;
 const question=String(text||'').replace(/^Ich möchte diesen vorgemerkten Punkt erneut besprechen:\s*/i,'');
 if(/\d|Deine Antwort:/i.test(question)||(question.match(/\?/g)||[]).length>1||!(/[?]/.test(question)||/^(?:wie |welch)/i.test(question)))return null;
 const memberAnswer=frameMemberAnswer(question,params);if(memberAnswer)return memberAnswer;
 const topic=frameTalkQuestionTopic(question,params),value=frameTalkValue(topic,params);
 if(value===null)return null;
 const labels={mirrorRecess:'Die Vorderfläche der Füllung liegt laut deinen Eingaben '+value+' hinter der Rahmenvorderfläche.',rebateDepth:'Die Falztiefe von hinten beträgt laut deinen Eingaben '+value+'.',rebateWidth:'Die eingetragene Falzbreite beträgt '+value+'.',mirrorThickness:'Die eingetragene Füllungsdicke beträgt '+value+'.',beadWidth:'Die eingetragene Leistenbreite beträgt '+value+'.',beadInnerThickness:'Die eingetragene Leistendicke beträgt '+value+'.','frame-width':'Die eingetragene Außenbreite des Rahmens beträgt '+value+'.','frame-height':'Die eingetragene Außenhöhe des Rahmens beträgt '+value+'.','frame-thickness':'Die eingetragene Rahmendicke beträgt '+value+'.','frame-material':'Als Rahmenmaterial ist '+value+' eingetragen.','frame-joint':'Als Rahmeneckverbindung ist '+value+' eingetragen.',frontWeb:'Der vordere Holzsteg ist mit '+value+' eingetragen.',frontPadding:'Die Einlage vor der Füllung ist mit '+value+' eingetragen.',backPadding:'Die Einlage hinter der Füllung ist mit '+value+' eingetragen.',sideClearance:'Das Randspiel je Füllungskante ist mit '+value+' eingetragen.'};
 if(topic==='frame-round-machining')return 'Automatisch aus dem gewählten Runddübel: '+value+'.';
 if(topic==='frame-biscuit-machining')return 'Automatisch aus der Flachdübelgröße: '+value+'.';
 if(topic?.startsWith('frame:')){const field=topic.slice(6),label=FCON_FIELDS.find(([k])=>k===field)?.[1]||({through:'Durchgehende / geschlitzte Rahmenhölzer',viewScale:'Maßstab der Gesamtansicht'})[field];return label?label+': '+value+'.':null;}
 return labels[topic]||(topic==='panelMaterial'?'Als Füllungsmaterial ist '+value+' eingetragen.':null);
}

export { FRAME_JOINTS, FCON_FIELDS, FRAME_ROUND_SIZES, frameRoundSizeChoice, frameNeedsThrough, framePlacementMode, frameNew, frameSample, frameGeometry, frameConstructionPages, buildFrameConstruction, framePlan, frameDerivedParams, frameSignature, frameGeometryVersion, frameTalkKnownAnswer, FRAME_MEMBER_TERMS, frameFillingNew, frameFillingFields, frameFillingType, frameBeadType, frameFillingSelect };
