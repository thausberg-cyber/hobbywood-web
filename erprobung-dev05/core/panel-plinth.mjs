import {requireDenominator} from './drawing-scales.mjs?v=massstabsreihe';
import {flatDowelMitreAxis} from './mitre-joints.mjs?v=innendrittel';
import {cabinetProjection} from './cabinet-projection.mjs';
import {interruptedContour,technicalLineStyles,extensionLine,drawingTextField} from './drawing-lines.mjs?v=einzelne-textfelder';
import {drawingBlock} from './drawing-lines.mjs?v=schnittunterbrechung';

// Plattensockel zum Aufstecken nach der Vorlage aus dev66.24.
const BISCUIT_PROFILES=Object.freeze(Object.fromEntries([
 ['0',47,15,8,9],['10',53,19,10,11],['20',56,23,12.3,13]
].map(([size,length,width,cutDepth,minFaceThickness])=>[size,Object.freeze({length,width,thickness:4,cutDepth,minFaceThickness,cutterDiameter:100,slotLength:2*Math.sqrt(100*cutDepth-cutDepth*cutDepth)})])));
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const SOCKEL_KIND='panel-plinth-v1';
export const SOCKEL_FIELDS={width:'Sockelbreite',depth:'Sockeltiefe',height:'Sockelhöhe',thickness:'Plattendicke',rearInset:'Rücksprung hinteres Sockelstück',blockWidth:'Klotzbreite',blockDepth:'Klotztiefe',blockHeight:'Klotzhöhe',blockChamfer:'Einführfase 45°',clearance:'Passungsspiel je Anlagefläche',frontCount:'Dübel je vorderer Ecke',rearCount:'Dübel je hinterer Ecke',frontMargin:'Äußere Dübelachse ab Kante vorne',rearMargin:'Äußere Dübelachse ab Kante hinten',frontDiameter:'Runddübel Ø vorne',frontLength:'Runddübel Länge vorne',rearDiameter:'Runddübel Ø hinten',rearLength:'Runddübel Länge hinten',rearFace:'Einstecktiefe in Seitenfläche hinten'};
export function sockelNew(){return {kind:SOCKEL_KIND,width:'',height:'',depth:'',thickness:'',material:'',rearInset:'',blockWidth:'',blockDepth:'',blockHeight:'',blockChamfer:'',clearance:'',blockMaterial:'',frontJoint:'biscuit',rearJoint:'biscuit',frontCount:'',rearCount:'',frontMargin:'',rearMargin:'',frontDiameter:'',frontLength:'',rearDiameter:'',rearLength:'',rearFace:'',frontSize:'',rearSize:''};}
export function sockelModel(input){
 const p={...sockelNew(),...input},errors=[],warnings=[],parts=[],purchased=[],joints={};
 const number=(k,zero=false)=>{const v=p[k];const n=v===''||v===null||v===undefined?NaN:Number(String(v).replace(',','.'));if(!Number.isFinite(n)||n>10000||n<(zero?0:0.000001))errors.push(SOCKEL_FIELDS[k]+': gültiges Maß eingeben.');else p[k]=n;return n;};
 const [W,T,H,D,R,B,L,K,F,C]=['width','depth','height','thickness','rearInset','blockWidth','blockDepth','blockHeight','blockChamfer','clearance'].map(k=>number(k,['rearInset','clearance'].includes(k)));
 if(typeof p.material!=='string'||typeof p.blockMaterial!=='string'||!p.material.trim()||!p.blockMaterial.trim())errors.push('Plattenmaterial und Holzart der Klötze angeben.');
 if(W<=2*D||T<=2*D+R)errors.push('Sockelinnenraum zu klein.');
 if(K>H||F>=K||2*F>=Math.min(B,L))errors.push('Klotz oder Fase passt nicht: Fase kleiner als Klotzhöhe und halber Grundquerschnitt.');
 if(2*(B+C)>W-2*D||2*(L+C)>T-2*D-R)errors.push('Positionierungsklötze überlappen oder passen nicht in den Sockel.');
 if(W>=1000&&3*B+2*C>W-2*D)errors.push('Mittlerer Klotz überschneidet Eckklötze.');
 for(const key of ['front','rear']){
  const type=p[key+'Joint'],count=number(key+'Count'),label=key==='front'?'Vorne':'Hinten';
  if(!Number.isInteger(count)||count>100)errors.push(label+': ganze Dübelanzahl 1–100 eingeben.');
  let dia,depthA,depthB,vertical,part,slot;
  if(type==='round'){
   dia=number(key+'Diameter');const len=number(key+'Length');
   if(dia>D/2)errors.push(label+': Dübel-Ø höchstens halbe Plattendicke.');
   if(count<2)errors.push(label+': mindestens zwei Rundholzdübel je Ecke.');
   if(key==='front'){depthA=depthB=len/2+2;if(depthA+dia/2>D/Math.SQRT2)errors.push('Vorne: Gehrungsbohrung würde die Plattenfläche durchbrechen. Kürzere oder kleinere Dübel wählen.');}
   else{const face=number('rearFace');depthA=face+2;depthB=len-face+2;if(face>=len||depthA>2*D/3||dia>=D)errors.push('Hinten: Flächenbohrung einschließlich 2 mm Luft maximal 2/3 Plattendicke, Einstecktiefe kleiner als Dübellänge.');}
   vertical=dia;part='Ø '+dia+' × '+len+' mm';
  }else if(type==='biscuit'){
   p[key+'Size']=String(p[key+'Size']??'');const profile=Object.hasOwn(BISCUIT_PROFILES,p[key+'Size'])?BISCUIT_PROFILES[p[key+'Size']]:null;
   if(!profile){errors.push(label+': Flachdübelgröße wählen.');continue;}
   dia=profile.thickness;depthA=depthB=profile.cutDepth;vertical=profile.slotLength;slot=profile;
   const axis=flatDowelMitreAxis(D);
   const clearOutside=axis-(depthA+dia/2)/Math.SQRT2,clearInside=D-axis-dia/2/Math.SQRT2;
   if(D<profile.minFaceThickness||key==='front'&&Math.min(clearOutside,clearInside)<=0||key==='rear'&&depthA>D-2)
    errors.push(label+': Flachdübel / Fräsung passt nicht in die Plattendicke.');
   part='Größe '+p[key+'Size']+' · '+profile.length+' × '+profile.width+' × 4 mm';
  }else{errors.push(label+': Verbindung auswählen.');continue;}
  const margin=count===1?H/2:number(key+'Margin'),spacing=count>1?(H-2*margin)/(count-1):0;
  if(margin<vertical/2+2||margin>H/2)errors.push(label+': Dübel-/Fräsrand zu klein oder Achsabstand größer als halbe Sockelhöhe.');
  if(key==='rear'&&2*depthB>=W-2*D)errors.push('Hinten: Bohrungen bzw. Fräsungen der beiden Seiten überschneiden sich.');
  if(H<2*margin||count>1&&spacing<vertical+2||type==='round'&&spacing>120)errors.push(label+': Verbinder passen nicht in die Sockelhöhe (Runddübel max. 120 mm Achsabstand).');
  const positions=Number.isInteger(count)&&count>=1&&count<=100?Array.from({length:count},(_,i)=>count===1?H/2:margin+i*spacing):[];
  const axis=key==='front'&&type==='biscuit'?flatDowelMitreAxis(D):D/2;
  joints[key]={type,count,dia,depthA,depthB,vertical,positions,part,slot,margin,spacing,axis};
  if(Number.isInteger(count)&&count>0&&count<=100)purchased.push({item:type==='round'?'Rundholzdübel':'Flachdübel',quantity:2*count+' Stück',spec:part,scope:label});
 }
 if(errors.length)return {kind:SOCKEL_KIND,p,ok:false,confirmable:false,errors,warnings};
 const add=(name,quantity,length,width,thickness,material,note)=>parts.push({name,quantity,length,width,thickness,material,note});
 add('Vordere Sockelblende',1,W,H,D,p.material,'Beide Enden 45° Gehrung; Außenmaß lange Spitze.');
 add('Seitliches Sockelstück',2,T,H,D,p.material,'Vorne 45° Gehrung; hinten gerade. Außenmaß lange Spitze.');
 add('Hinteres Sockelstück',1,W-2*D,H,D,p.material,'Stumpf zwischen den Seiten; Rücksprung '+R+' mm.');
 add('Positionierungsklotz',W>=1000?5:4,B,L,K,p.blockMaterial,'Unter Korpusboden leimen, untere Umfangskante '+F+' mm × 45° fasen.');
 const blocks=[[D+C,D+C],[W-D-C-B,D+C],[D+C,T-R-D-C-L],[W-D-C-B,T-R-D-C-L]];if(W>=1000)blocks.push([(W-B)/2,D+C]);
 const grouped=[];for(const a of purchased){const old=grouped.find(b=>b.item===a.item&&b.spec===a.spec);if(old)old.quantity=(parseInt(old.quantity)+parseInt(a.quantity))+' Stück';else grouped.push({...a});}
 return {kind:SOCKEL_KIND,p,ok:true,confirmable:true,errors,warnings,parts,purchased:grouped,joints,blocks,notes:['Vorne Gehrung, hinten stumpf und zurückgesetzt. Keine Querstege.','Sockel lose aufsteckbar; Klötze ausschließlich unter dem Korpusboden verleimen. '+blocks.length+' Klötze, Passungsspiel '+C+' mm.','Ab 1000 mm Sockelbreite zusätzlicher mittlerer Klotz hinter der Vorderblende.','Passung am Original prüfen; kein Leim zwischen Sockel und Korpus.']};
}
export function sockelPlan(m){
 const rows=m.parts.map(v=>({part:v.name,qty:v.quantity,length_mm:v.length,width_mm:v.width,thickness_mm:v.thickness,material:v.material,direction_basis:v.name==='Positionierungsklotz'?'fiber':'unknown',note:v.note}));
 const materials=[];for(const r of rows){const k=r.material+' · '+r.thickness_mm+' mm';let a=materials.find(x=>x.item===k);if(!a){a={item:k,area:0,spec:'Nettomaße, ohne Verschnitt'};materials.push(a);}a.area+=r.qty*r.length_mm*r.width_mm/1e6;}
 return {title:'Sockel aus Plattenmaterial',summary:m.notes.join(' '),construction:m.notes.join(' '),cutlist:rows,materials:materials.map(a=>({item:a.item,quantity:a.area.toLocaleString('de-DE',{maximumFractionDigits:4})+' m²',spec:a.spec})),steps:['Sockelteile nach Stückliste zuschneiden. Gehrungen vorne herstellen.','Dübelpositionen von der Oberkante anreißen, Bohrungen bzw. Fräsungen an Probestücken prüfen. Sockel trocken zusammenstecken, Rechtwinkligkeit prüfen und verleimen.','Klötze zuschneiden, an der unteren Umfangskante fasen. Im Sockel mit vorgesehenem Spiel positionieren und Lage unter dem Korpusboden übertragen.','Nur die Klötze am Korpusboden verleimen. Nach Aushärtung den Sockel lose aufstecken.'],open_points:[],safety_notes:['Standfestigkeit des gesamten Möbels und die Passung vor Verwendung prüfen.']};
}
export function sockelPages(m,{title='Sockel aus Plattenmaterial',status='Entwurf',compact=false}={}){
 if(!m.ok)return [];const {width:W,depth:T,height:H,thickness:D,rearInset:R,blockWidth:B,blockDepth:L,blockHeight:K,blockChamfer:F}=m.p;
 const n=v=>+v.toFixed(3),fmt=v=>String(n(v)).replace('.',','),t=(x,y,s,cls='')=>'<text x="'+n(x)+'" y="'+n(y)+'" class="'+cls+'">'+esc(s)+'</text>',line=(x,y,X,Y,cls='')=>'<path d="M'+n(x)+','+n(y)+' L'+n(X)+','+n(Y)+'" class="'+cls+'"/>',poly=(a,cls='')=>'<polygon points="'+a.map(v=>v.map(n).join(',')).join(' ')+'" class="'+cls+'"/>',rect=(x,y,w,h,cls='')=>'<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" class="'+cls+'"/>',dim=(x,y,X,Y,label,ref)=>'<g class="dim">'+(ref===undefined?'':x===X?extensionLine([ref,y],[x,y])+extensionLine([ref,Y],[x,Y]):extensionLine([x,ref],[x,y])+extensionLine([X,ref],[X,y]))+line(x,y,X,Y,'dim')+line(x-1,y+1,x+1,y-1,'dim')+line(X-1,Y+1,X+1,Y-1,'dim')+(x===X?'<text class="measure" x="'+n(x-1.5)+'" y="'+n((y+Y)/2)+'" text-anchor="middle" transform="rotate(-90 '+n(x-1.5)+' '+n((y+Y)/2)+')">'+esc(label)+'</text>':t((x+X)/2,(y+Y)/2-1.5,label,'center'))+'</g>' ;
 const sheet=(body,k,caption)=>'<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><defs><pattern id="ph" patternUnits="userSpaceOnUse" width="3" height="3"><path d="M0 3L3 0" stroke="#888" stroke-width=".18"/></pattern></defs><style>text{font:3px Arial;fill:#161616}.heading{font:bold 4px Arial}.center{text-anchor:middle}path,rect,polygon{stroke:#222;stroke-width:.35;fill:none}.cut{fill:url(#ph)}.dim{stroke-width:.2}.connector{stroke-width:.28;fill:white;stroke-dasharray:1,0.6}'+technicalLineStyles+'</style><rect width="297" height="210" style="fill:white;stroke:none"/><rect x="6" y="6" width="285" height="198"/>'+t(11,14,title.slice(0,85),'heading')+t(11,20,caption+' · '+status.slice(0,85))+body+t(11,200,compact?'Sockeldetail · Maße in mm · Druck 100 %':'Alle Maße in mm · Blatt '+k+' / 2 · Druck 100 %')+'</svg>';
 // DIN-style front, left side on right, plan below; front of plan at bottom.
 const scale=v=>1/requireDenominator(1/v);const s=scale((compact?Math.min(1,100/(W+T),47/T,26/H):Math.min(1,174/W,72/T,40/H,85/T))),x=compact?16:22,y=34,X=v=>x+v*s,Y=v=>y+v*s,py=y+H*s+27,planY=v=>py+(T-v)*s;
 const project=cabinetProjection(plinthPreviewParts(m));
 const front=t(x,y-4,'Vorderansicht · M 1:'+fmt(1/s))+project('front',(u,z)=>[X(u),Y(H+z)])
  +dim(x,y+H*s+6,X(W),y+H*s+6,fmt(W),Y(H))+dim(x-5,y,x-5,Y(H),fmt(H),x);
 const sideX=compact?X(W)+12:210;
 const side=t(sideX,y-4,'Seitenansicht von links · M 1:'+fmt(1/s))+project('left',(u,z)=>[sideX+(T+u)*s,Y(H+z)])
  +dim(sideX,y+H*s+6,sideX+T*s,y+H*s+6,fmt(T),Y(H));
 const plan=t(x,py-5,'Draufsicht · M 1:'+fmt(1/s)+' · Steckklötze')+project('plinthTop',(u,v)=>[X(u),py+v*s])
  +dim(X(0),planY(0)+5,X(W),planY(0)+5,fmt(W),planY(0))+dim(X(W)+6,planY(T),X(W)+6,planY(0),fmt(T),X(W))
  +t(X(0)-5,planY(0)-3,'A')+t(X(0)-5,planY(T-R)+3,'B');
 const noteX=compact?x:210,noteY=compact?planY(0)+18:py+5;
 const notes=t(noteX,noteY,'Plattendicke: '+fmt(D))+t(noteX,noteY+6,'Rücksprung hinten: '+fmt(R))+t(noteX,noteY+12,'Klötze: '+m.blocks.length+' Stück')
  +drawingTextField('section-legends','Legende der Eckdetails',t(noteX,noteY+18,'A = vordere Gehrung · B = hintere Ecke'));
 const a=drawingBlock('plinth-front','Vorderansicht Sockel',front)
  +drawingBlock('plinth-side','Seitenansicht Sockel',side)
  +drawingBlock('plinth-plan','Draufsicht Sockel',plan)
  +drawingBlock('plinth-notes','Hinweise zum Sockel',notes)
  +t(11,compact?185:190,'Sockelansichten M 1:'+fmt(1/s)+(compact?'':' · Details A und B'));

 // Enlarged local cuts; common scale limited to fit all geometry.
 const span=Math.max(D*3,R+2*D,D+B+m.p.clearance,L,K, m.joints.rear.depthB+D+2,1),ds=scale(Math.min(1,(compact?47:65)/span)),u=compact?152:22,v=compact?38:39;
 const detail=(key,x,y)=>{const j=m.joints[key],q=(a,b)=>[x+a*ds,y+b*ds],pp=(points,cls,waves=[])=>waves.length?interruptedContour(points.map(z=>q(...z)),waves,cls):poly(points.map(z=>q(...z)),cls),d=D,run=Math.max(3*d,key==='rear'?Math.max(d+j.depthB+2,R+2*d):0),front=key==='front';let z=t(x,y-5,front?'A · Gehrung vorne':'B · Stumpfer Anschluss hinten');
 if(front){z+=pp([[0,0],[run,0],[run,d],[d,d]],'cut',[1])+pp([[0,0],[d,d],[d,run],[0,run]],'cut',[2]);const cx=j.axis,cy=j.axis,h=j.dia/2,da=j.depthA,db=j.depthB,r=Math.SQRT1_2;z+=pp([[-da,-h],[-da,h],[db,h],[db,-h]].map(([i,k])=>[cx+(i+k)*r,cy+(-i+k)*r]),'connector');
  if(j.type==='biscuit'){
   const [ix,iy]=q(d,d),[ax,ay]=q(cx,cy),off=3/Math.SQRT2;
   z+=line(ix,iy,ix-off,iy+off,'dim')+line(ax,ay,ax-off,ay+off,'dim')
    +line(ax-off,ay+off,ix-off,iy+off,'dim')+line(ax-1,ay,ax+1,ay,'axis')+line(ax,ay-1,ax,ay+1,'axis');
   z+=t(x,y+run*ds+31,'Achse '+fmt((d-cx)*Math.SQRT2)+' ab Innenspitze (⅓)');
  }
 }
 else{z+=pp([[0,0],[d,0],[d,run],[0,run]],'cut',[2])+pp([[d,R],[run,R],[run,R+d],[d,R+d]],'cut',[1])+pp([[d-j.depthA,R+.5*d-j.dia/2],[d+j.depthB,R+.5*d-j.dia/2],[d+j.depthB,R+.5*d+j.dia/2],[d-j.depthA,R+.5*d+j.dia/2]],'connector');}
 z+=t(x,y+run*ds+6,j.part)+t(x,y+run*ds+11,'Je Ecke: '+j.count+' Stück')+t(x,y+run*ds+16,'Bohr-/Frästiefe: '+fmt(j.depthA)+' / '+fmt(j.depthB)) +t(x,y+run*ds+21,'1. Achse ab OK: '+fmt(j.margin))+t(x,y+run*ds+26,j.count>1?'Achsabstand: '+fmt(j.spacing)+' · symmetrisch':'Mittig über Sockelhöhe');return z;};
 let b=drawingBlock('plinth-section-a','Sockeldetail A · Gehrung',detail('front',u,v))
  +drawingBlock('plinth-section-b','Sockeldetail B · Hintere Ecke',detail('rear',compact?223:112,v));
 const bx=compact?152:209,by=compact?131:39,cs=compact?scale(Math.min(ds,20/K)):ds;const block=t(bx,by-12,'C · Steckklotz · Teilschnitt')+line(bx-6,by,bx+65,by)+t(bx,by-5,'Korpusboden (Unterseite)')+interruptedContour([[bx,by],[bx+D*cs,by],[bx+D*cs,by+Math.max(K*cs+8,12)],[bx,by+Math.max(K*cs+8,12)]],[2],'cut')+poly([[bx+(D+m.p.clearance)*cs,by],[bx+(D+m.p.clearance+B)*cs,by],[bx+(D+m.p.clearance+B)*cs,by+(K-F)*cs],[bx+(D+m.p.clearance+B-F)*cs,by+K*cs],[bx+(D+m.p.clearance+F)*cs,by+K*cs],[bx+(D+m.p.clearance)*cs,by+(K-F)*cs]],'cut')+t(bx,by+K*cs+15,fmt(B)+' × '+fmt(L)+' × '+fmt(K))+t(bx,by+K*cs+20,'Fase '+fmt(F)+' × 45° · Spiel '+fmt(m.p.clearance));
 const notesX=compact?152:11,notesY=compact?174:146;
 b+=drawingBlock('plinth-section-c','Sockeldetail C · Steckklotz',block)+drawingBlock('plinth-detail-notes','Hinweise zu Sockeldetails',t(notesX,notesY,'Gestrichelt: Bohr- oder Fräshülle.')
  +t(notesX,notesY+6,'Flachdübel längs in Sockelhöhe.')
  +drawingTextField('blocks-mount','Montage der Positionierungsklötze',t(notesX,notesY+12,'Klötze unter dem Korpusboden verleimen. Sockel bleibt abnehmbar.'))
  +t(notesX,notesY+18,'Eckdetails M 1:'+fmt(1/ds)+' · Steckklotz M 1:'+fmt(1/cs)+'.'));
 return compact?[sheet(a+'<g data-arrange-fixed="">'+line(143,25,143,194,'dim')+'</g>'+b,1,'Ansichten, Eckdetails und Steckklötze')]:[sheet(a,1,'Gesamtansichten'),sheet(b,2,'Eckdetails und Steckklotz')];
}

export function plinthPreviewParts(model){
 if(!model.ok)return [];
 const {width:W,depth:T,height:H,thickness:D,rearInset:R,blockWidth:B,blockDepth:L,blockHeight:K}=model.p;
 const rectangle=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 const part=(id,points,low,high,previewColor)=>({
  id,origin:[0,0,0],previewColor,solid:{axis:'Z',uvAxes:['X','Y'],layers:[
   {low,high,cells:[points.map(([x,y])=>[x,T-y])]}
  ]}
 });
 return [
  part('front',[[0,0],[W,0],[W-D,D],[D,D]],0,H,[214,175,124]),
  part('left',[[0,0],[D,D],[D,T],[0,T]],0,H,[197,160,113]),
  part('right',[[W,0],[W,T],[W-D,T],[W-D,D]],0,H,[197,160,113]),
  part('rear',rectangle(D,T-R-D,W-2*D,D),0,H,[214,175,124]),
  ...model.blocks.map(([x,y],i)=>part('block-'+i,rectangle(x,y,B,L),H-K,H,[162,128,88]))
 ];
}
