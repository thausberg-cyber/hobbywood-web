import {workshopElement as el} from './workshop-shell.mjs?v=seitenlayout-1';
import {drawingTextField,drawingBlock,technicalLineStyles,arrowTip,interruptedContour} from './core/drawing-lines.mjs?v=einzelne-textfelder';
import {baseDrawing,baseStatusImage,basePreviewBox,mountBaseWorkshop} from './open-base.mjs?v=einzelne-textfelder';
import {cornerOptions,cornerInputLabels,cornerDefaults,zinkenMethods,zinkenMethodOptions,activeCornerFields,wangenDivisionChoices,wangenClassicDivision,wangenCorner,cornerSolidParts,cornerElevations,cornerDetail,wangenAnriss,zinkenOverview} from './wangen-corners.mjs?v=schnittunterbrechung';

export const WANGEN_BASE_KIND='wangen-base-v1';
const name='Wangenuntergestell';
const wangenFields={width:'Außenbreite über Wangen',height:'Gesamthöhe bis Wangenoberkante',depth:'Wangentiefe',wangeThickness:'Wangendicke'};
const stegFields={stegHeight:'Steghöhe',stegThickness:'Stegdicke',stegBottom:'Stegunterkante ab Standfläche',tenonHeight:'Zapfenhöhe',projection:'Zapfenüberstand je Seite'};
const {line,rect,text,dimX,dimY,scale,mm,number}=baseDrawing;
const roundFields={rodDiameter:'Rundstegdurchmesser Ø',rodFront:'Achsabstand ab Vorderkante',rodHeight:'Achshöhe ab Standfläche'};
const rodJoints={through:'Durchgangsbohrung · außen bündig',socket:'Sackloch in beiden Wangen',dowel:'Verdübelung an beiden Enden'};
const socketFields={rodSocketDepth:'Sacklochtiefe je Wange'};
const dowelFields={rodDowelDiameter:'Dübeldurchmesser Ø',rodDowelLength:'Dübellänge',
 rodDowelWangeDepth:'Bohrtiefe in der Wange',rodDowelEndDepth:'Bohrtiefe im Rundsteg'};
const railFields={railHeight:'Nutleistenhöhe',grooveWidth:'Nutbreite',grooveDepth:'Nuttiefe',footLength:'Standfläche je Ende',reliefDepth:'Ausfräsung ab Standfläche'};
const circle=(x,y,r,cls='visible-edge')=>'<circle class="'+cls+'" cx="'+round(x)+'" cy="'+round(y)+'" r="'+round(r)+'"/>';
const axes=(x,y,r)=>line(x-r,y,x+r,y,'axis')+line(x,y-r,x,y+r,'axis');

const round=value=>Number(value.toFixed(5));
const polygon=(points,cls)=>'<polygon class="'+cls+'" points="'+points.map(pair=>pair.map(round).join(',')).join(' ')+'"/>';
const variant=model=>model.p.variant==='keyed';
const style=technicalLineStyles+'.axis,.section-axis{stroke:#181818;stroke-width:.25;stroke-dasharray:5 1 1 1;fill:none}text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.cut{fill:url(#wange-hatch);stroke:#181818;stroke-width:.35}.wood-cross{fill:url(#wange-cross-hatch)}.keil{fill:#cab899;stroke:#181818;stroke-width:.35}.connector{fill:#e2ecf2;stroke:#385c70;stroke-width:.35;stroke-dasharray:1.2 .7}.measure{paint-order:stroke;stroke:white;stroke-width:.55}';
const sheet=(title,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" data-wangen-sheet="">'+
 '<defs><pattern id="wange-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><path d="M0 2.5L2.5 0" stroke="#777" stroke-width=".15"/></pattern><pattern id="wange-cross-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><path d="M0 0L2.5 2.5" stroke="#777" stroke-width=".15"/></pattern></defs>'+
 '<style>'+style+'</style>'+rect(6,6,285,198,'border')+line(6,26,291,26,'border')+text(12,14,title,'heading')+body+'</svg>';

export function wangenBaseNew(){
 return {kind:WANGEN_BASE_KIND,heightBasis:'overall',rodHeightBasis:'standing-surface',variant:'plain',rodJoint:'through',rodWedges:'no',withRails:'no',railMaterial:'',material:'',...cornerDefaults,...Object.fromEntries(
  Object.keys({...wangenFields,...stegFields,...roundFields,...socketFields,...dowelFields,...railFields}).map(key=>[key,''])
 )};
}
function normalizeWangenParams(input){
 const p={...wangenBaseNew(),...input,heightBasis:'overall',rodHeightBasis:'standing-surface'};
 if(p.withRails!=='yes')return p;
 const [height,rail,groove,axis]=[p.height,p.railHeight,p.grooveDepth,p.rodHeight].map(number);
 if(Number.isFinite(rail)&&Number.isFinite(groove)){
  const rise=round(rail-groove);
  if(input?.heightBasis!=='overall'&&Number.isFinite(height))p.height=mm(round(height+rise));
  if(input?.rodHeightBasis!=='standing-surface'&&Number.isFinite(axis))p.rodHeight=mm(round(axis+rise));
 }
 return p;
}

export function wangenBaseModel(input){
 const p=normalizeWangenParams(input),errors=[];
 const keyed=variant({p}),roundRod=p.variant==='round',withRails=p.withRails==='yes';
 const joint=Object.hasOwn(rodJoints,p.rodJoint)?p.rodJoint:'through';
 const socket=roundRod&&joint==='socket',dowel=roundRod&&joint==='dowel';
 const fields={...wangenFields,...(keyed?stegFields:{}),...(roundRod?roundFields:{}),
  ...(socket?socketFields:{}),...(dowel?dowelFields:{}),...(withRails?railFields:{})};
 for(const [key,label] of Object.entries(fields)){
  const value=number(p[key]),limit=key==='height'&&withRails?20000:10000;
  if(!Number.isFinite(value)||value<1||value>limit){
   errors.push(label+' in mm eingeben (1 bis '+mm(limit)+').');
  }else if(Math.abs(Math.round(value*100)-value*100)>1e-6){
   errors.push(label+' mit höchstens zwei Nachkommastellen eingeben.');
  }else p[key]=value;
 }
 if(errors.length)return {ok:false,errors,p};
 const {width:W,depth:D,height:total,wangeThickness:B,stegHeight:A,stegThickness:T,stegBottom:L,tenonHeight:Z,projection:P}=p;
 const rise=withRails?round(p.railHeight-p.grooveDepth):0,H=round(total-rise);
 if(H<1||H>10000)errors.push('Aus Gesamthöhe, Nutleistenhöhe und Nuttiefe muss eine Wangenhöhe zwischen 1 und 10 000 mm entstehen.');
 if(2*B>=W)errors.push('Die Außenbreite muss größer als die Dicke beider Wangen zusammen sein.');
 let corner=null;
 try{corner=wangenCorner({...p,height:H});}catch(error){errors.push(error.message);}
 const clearance=H-(corner?.thickness??0);
 const shoulderLength=round(W-2*B);
 const boreDepth=socket?p.rodSocketDepth:dowel?p.rodDowelWangeDepth:B;
 const rodInset=dowel?0:boreDepth;
 const rod=roundRod?{joint,diameter:p.rodDiameter,front:p.rodFront,height:p.rodHeight,
  length:round(shoulderLength+2*rodInset),start:round(B-rodInset),
  boreDiameter:dowel?p.rodDowelDiameter:p.rodDiameter,boreDepth,wedged:joint==='through'&&p.rodWedges==='yes',
  dowel:dowel?{length:p.rodDowelLength,endDepth:p.rodDowelEndDepth}:null}:null;
 const rail=withRails?{height:p.railHeight,width:B,grooveWidth:p.grooveWidth,grooveDepth:p.grooveDepth,
  foot:p.footLength,relief:p.reliefDepth,rise,length:D,material:p.railMaterial}:null;
 if(rail){
  if(rail.grooveWidth>=B)errors.push('Die Nut muss schmaler als die Wange sein.');
  if(rail.grooveDepth>=clearance)errors.push('Die Feder muss unterhalb der oberen Plattenverbindung enden.');
  if(rail.grooveDepth+rail.relief>=rail.height)errors.push('Zwischen Nutgrund und Ausfräsung muss Holz stehen bleiben.');
  if(2*rail.foot>=D)errors.push('Die beiden Standflächen müssen Platz für die Ausfräsung lassen.');
 }
 if(rod){
  const radius=rod.diameter/2;
  if(joint!=='through'&&boreDepth>=B)errors.push('Die Bohrung in der Wange muss vor der Außenseite enden.');
  if(dowel){
   if(rod.boreDiameter>=rod.diameter)errors.push('Der Dübel muss dünner als der Rundsteg sein.');
   if(2*rod.dowel.endDepth>=shoulderLength)errors.push('Die Dübelbohrungen im Rundsteg dürfen sich nicht treffen.');
   const {length,endDepth}=rod.dowel;
   if(length<=Math.max(boreDepth,endDepth)||length>round(boreDepth+endDepth))
    errors.push('Die Dübellänge muss größer als jede einzelne Bohrtiefe sein und in beide Bohrungen zusammen passen.');
  }
  if(rod.front-radius<=0||rod.front+radius>=D)errors.push('Die Rundstegbohrung muss innerhalb der Wangentiefe liegen.');
  if(rod.height-radius<=(rail?.height??0)||rod.height+radius>=clearance+rise)errors.push('Der Rundsteg muss oberhalb der Nutleisten und unterhalb der oberen Plattenverbindung liegen.');
 }
 if(keyed){
  if(rail&&L<=rail.height)errors.push('Der verkeilte Steg muss oberhalb der Nutleisten liegen.');
  if(T>=D)errors.push('Die Stegdicke muss kleiner als die Wangentiefe sein.');
  if(L+A>clearance+(rail?.rise??0))errors.push(corner?'Der Steg reicht in die obere Platte. Steg tiefer setzen.':'Steghöhe und Abstand zur Standfläche überschreiten die Gestellhöhe.');
  if(Z>=A)errors.push('Die Zapfenhöhe muss kleiner als die Steghöhe sein.');
 }
 // The removable key is centred in the through-tenon. Its inner face bears on the wange.
 const keyThickness=keyed?Math.round(T*50)/100:0;
 const keyBottom=keyed?Math.round(T*25)/100:0;
 const keyTop=keyed?keyBottom+Z/8:0;
 const keyExtension=keyed?Math.min(8,Z/4,keyBottom*4,(clearance+rise-L-(A+Z)/2),L+(A-Z)/2-(rail?.height??0)):0;
 if(keyed&&keyTop>=P)errors.push('Der Zapfenüberstand muss größer als die obere Keilöffnung ('+mm(keyTop)+' mm) sein.');
 if(keyed&&keyExtension<=0)errors.push('Oberhalb und unterhalb des Zapfens muss Platz für den Keil bleiben.');
 if(errors.length)return {ok:false,errors,p};
 const stegLength=keyed?round(W+2*P):0;
 const parts=[{name:'Wange',quantity:2,length:H,width:D,thickness:B}];
 if(corner)parts.push({name:'Obere Platte',quantity:1,length:W,width:D,thickness:corner.thickness});
 if(rod)parts.push({name:'Rundsteg',quantity:1,length:rod.length,diameter:rod.diameter});
 if(rod?.dowel)parts.push({name:'Holzdübel',quantity:2,length:rod.dowel.length,diameter:rod.boreDiameter});
 if(rail)parts.push({name:'Nutleiste'+(rail.material?' · '+rail.material:''),quantity:2,
  length:rail.length,width:rail.width,thickness:rail.height});
 if(keyed)parts.push(
  {name:'Steg mit Zapfen',quantity:1,length:stegLength,width:A,thickness:T},
  {name:'Keil',quantity:2,length:Z+2*keyExtension,width:keyTop+keyExtension/8,thickness:keyThickness}
 );
 return {ok:true,errors,p,parts,corner,shoulderLength,stegLength,keyThickness,keyBottom,keyTop,keyExtension,rod,rail,fields,wangeHeight:H};
}

export function wangenBasePreviewParts(model){
 if(!model.ok)return [];
 const {width:W,depth:D,wangeThickness:B,stegHeight:A,stegThickness:T,stegBottom:L,tenonHeight:Z,projection:P}=model.p;
 const H=model.wangeHeight;
 const slab=basePreviewBox;
 const wood=[209,171,122],steg=[223,188,144],keil=[153,114,70];
 const {rod,rail}=model;
 const bodyHeight=H-(rail?.grooveDepth??0);
 const parts=model.corner?cornerSolidParts({...model.p,height:bodyHeight},model.corner):[
  slab('left',[0,0,0],[B,D,bodyHeight],wood),slab('right',[W-B,0,0],[B,D,bodyHeight],wood)
 ];
 if(rail){
  for(const part of parts)part.origin[2]+=rail.height;
  const {height:h,relief:a,foot:f,grooveWidth:g,grooveDepth:n,rise:r}=rail;
  const cheek=(B-g)/2,railColor=[170,125,81];
  for(const [id,x] of [['left',0],['right',W-B]]){
   const profile=[[0,0],[f,0],[f,a],[D-f,a],[D-f,0],[D,0],[D,h],[0,h]];
   const core=[[0,0],[f,0],[f,a],[D-f,a],[D-f,0],[D,0],[D,r],[0,r]];
   parts.push(slab('tongue-'+id,[x+cheek,0,r],[g,D,n],wood));
   parts.push({id:'rail-'+id,origin:[x,0,0],previewColor:railColor,solid:{axis:'X',uvAxes:['Y','Z'],layers:[
    {low:0,high:cheek,cells:[profile]},{low:cheek,high:cheek+g,cells:[core]},{low:cheek+g,high:B,cells:[profile]}
   ]}});
  }
 }
 if(rod){
  const radius=rod.diameter/2;
  const cells=[Array.from({length:48},(_,index)=>{
   const angle=index*Math.PI/24;
   return [radius*Math.cos(angle),radius*Math.sin(angle)];
  })];
  const through=rod.joint==='through';
  const roundSteg={id:through?'flush-round-rod':'round-rod',origin:[rod.start,rod.front,rod.height],previewColor:steg,
   solid:{axis:'X',uvAxes:['Y','Z'],layers:[{low:0,high:rod.length,cells}]}};
  // At equal depth the renderer keeps the first surface, so give the flush end grain priority.
  if(through)parts.unshift(roundSteg);
  else parts.push(roundSteg);
 }
 if(variant(model)){
  const mid=(D-T)/2, tenonBottom=L+(A-Z)/2;
  const {keyExtension:E,keyThickness:K,keyTop:U,keyBottom:N}=model;
  parts.push(slab('bridge',[B,mid,L],[model.shoulderLength,T,A],steg));
  for(const [x,sign] of [[0,-1],[W,1]]){
   parts.push(slab('tenon-'+sign,[x+(sign<0?-P:0),mid,tenonBottom],[P,T,Z],steg));
   parts.push({id:'key-'+sign,origin:[x,D/2-K/2,tenonBottom],previewColor:keil,
    solid:{axis:'Y',uvAxes:['X','Z'],layers:[{low:0,high:K,
     cells:[[[0,-E],[sign*(N-E/8),-E],[sign*(U+E/8),Z+E],[0,Z+E]]]}]}});
  }
 }
 return parts;
}
export function wangenBaseStatusImage(model){return model.ok?baseStatusImage(wangenBasePreviewParts(model)):'';}

export function wangenBasePages(model,{title=name}={}){
 if(!model.ok)return [];
 const keyed=variant(model),corner=model.corner;
 const {wangeHeight:H,rod,rail}=model;
 const p={...model.p,height:H},total=model.p.height;
 const {width:W,depth:D,wangeThickness:B,stegHeight:A,stegThickness:T,stegBottom:L,tenonHeight:Z,projection:P}=p;
 const {keyThickness:K,keyTop:U,keyBottom:N,keyExtension:E}=model;
 const span=keyed?model.stegLength:W,ext=keyed?P:0;
 const den=scale(Math.max(span/128,total/(rail?65:70),D/59)),s=1/den,caption=' · M 1:'+den;
 const x=27+ext*s,y=44,sideX=167,planY=136;
 const bodyHeight=(H-(rail?.grooveDepth??0))*s;
 const views=corner?cornerElevations(p,corner,{x,y,sideX,planY,s,bottomRebate:rail?.grooveDepth}):{
  front:rect(x,y,B*s,bodyHeight)+rect(x+(W-B)*s,y,B*s,bodyHeight),
  side:rect(sideX,y,D*s,bodyHeight),
  plan:rect(x,planY,B*s,D*s)+rect(x+(W-B)*s,planY,B*s,D*s)
 };
 let frontSteg='',endSteg='',planSteg='',frontRail='',sideRail='';
 const bottom=y+total*s;
 if(rail){
  const shoulder=bottom-rail.height*s,foot=rail.foot*s,relief=rail.relief*s;
  frontRail=[x,x+(W-B)*s].map(at=>rect(at,shoulder,B*s,rail.height*s)).join('');
  sideRail=polygon([[sideX,shoulder],[sideX+D*s,shoulder],[sideX+D*s,bottom],[sideX+D*s-foot,bottom],
   [sideX+D*s-foot,bottom-relief],[sideX+foot,bottom-relief],[sideX+foot,bottom],[sideX,bottom]],'visible-edge');

 }
 if(rod){
  const r=rod.diameter*s/2,axisY=bottom-rod.height*s,face=sideX+rod.front*s,planAxis=planY+rod.front*s;
  const left=x+B*s,right=x+(W-B)*s,boreR=rod.boreDiameter*s/2,bore=rod.boreDepth*s;
  const concealed=(a,b,z,rad)=>line(a,z-rad,b,z-rad,'hidden-edge')+line(a,z+rad,b,z+rad,'hidden-edge');
  const bearings=z=>concealed(left-bore,left,z,boreR)+concealed(right,right+bore,z,boreR)
   +(rod.joint==='through'?'':line(left-bore,z-boreR,left-bore,z+boreR,'hidden-edge')
    +line(right+bore,z-boreR,right+bore,z+boreR,'hidden-edge'))
   +(rod.dowel?concealed(left,left+rod.dowel.endDepth*s,z,boreR)
    +concealed(right-rod.dowel.endDepth*s,right,z,boreR):'');
  frontSteg=rect(left,axisY-r,model.shoulderLength*s,2*r)+bearings(axisY)
   +line(x-2,axisY,x+W*s+2,axisY,'axis');
  endSteg=circle(face,axisY,boreR,rod.joint==='through'?'visible-edge':'hidden-edge')+axes(face,axisY,Math.max(r,boreR)+2)
   +(rod.wedged&&r>=1.5?rodEndWedge(face,axisY,r):'');
  planSteg=(corner?concealed(left,right,planAxis,r):rect(left,planAxis-r,model.shoulderLength*s,2*r))+bearings(planAxis);

 }

 if(keyed){
  const upper=y+(total-L-A)*s,tenon=upper+(A-Z)*s/2,midX=sideX+(D-T)*s/2,midY=planY+(D-T)*s/2;
  frontSteg=rect(x+B*s,upper,model.shoulderLength*s,A*s)+rect(x-P*s,tenon,P*s,Z*s)+rect(x+W*s,tenon,P*s,Z*s)
   +polygon([[x,tenon-E*s],[x-(U+E/8)*s,tenon-E*s],[x-(N-E/8)*s,tenon+(Z+E)*s],[x,tenon+(Z+E)*s]],'keil')
   +polygon([[x+W*s,tenon-E*s],[x+(W+U+E/8)*s,tenon-E*s],[x+(W+N-E/8)*s,tenon+(Z+E)*s],[x+W*s,tenon+(Z+E)*s]],'keil');
  endSteg=rect(midX,tenon,T*s,Z*s)+rect(sideX+(D-K)*s/2,tenon-E*s,K*s,(Z+2*E)*s,'keil')
   +line(midX,upper,midX,upper+A*s,'hidden-edge')+line(midX+T*s,upper,midX+T*s,upper+A*s,'hidden-edge');
  planSteg=(corner?'':rect(x+B*s,midY,model.shoulderLength*s,T*s))+rect(x-P*s,midY,P*s,T*s)+rect(x+W*s,midY,P*s,T*s)
   +rect(x-(U+E/8)*s,planY+(D-K)*s/2,(U+E/8)*s,K*s,'keil')+rect(x+W*s,planY+(D-K)*s/2,(U+E/8)*s,K*s,'keil');
 }
 const front=drawingBlock('front','Vorderansicht',text(x-ext*s,y-8,'Vorderansicht'+caption,'heading')+views.front+frontRail+frontSteg
  +dimY(x-ext*s-8,y,bottom,x,total)+dimX(x,x+W*s,bottom+8,bottom,W));
 const side=drawingBlock('side','Seitenansicht von links',text(sideX,y-8,'Seitenansicht von links'+caption,'heading')+(rod||rail?text(sideX,y-3,'Vorderseite links'):'')+views.side+sideRail+endSteg
  +dimX(sideX,sideX+D*s,bottom+8,bottom,D));
 const concealedRod=rod&&rod.joint!=='through';
 const cutY=planY+(concealedRod?rod.front:D/2)*s;
 const cutEnds=[x-ext*s-4,x+(B+Math.min(85,model.shoulderLength/2))*s];
 const cut=keyed||concealedRod?'<g data-section-source="C-C">'+line(cutEnds[0],cutY,cutEnds[1],cutY,'section-axis')+cutEnds.map(at=>
  line(at,cutY-3,at,cutY,'cutmark')+arrowTip([at,cutY],[at,cutY-3])+text(at-1.6,cutY-3.5,'C','measure','end')).join('')+'</g>':'';
 const top=drawingBlock('plan','Draufsicht',text(x-ext*s,planY-7,'Draufsicht'+caption,'heading')+views.plan+planSteg+cut
  +line(x,planY+D*s,x,planY+D*s+10,'dim')+line(x+B*s,planY+D*s,x+B*s,planY+D*s+10,'dim')
  +line(x,planY+D*s+8,x+B*s+9,planY+D*s+8,'dim')
  +line(x-.9,planY+D*s+8.9,x+.9,planY+D*s+7.1,'dim')
  +line(x+B*s-.9,planY+D*s+8.9,x+B*s+.9,planY+D*s+7.1,'dim')
  +text(x+B*s+2,planY+D*s+6.4,mm(B),'measure'));
 const noteY=rail?141:135;
 const noteText=(rail?text(sideX,135,'Wangenhöhe einschließlich Feder · '+mm(H)+' mm'):'')
  +(keyed?drawingTextField('stretcher','Einbaumaße des Stegs',text(sideX,noteY,'Stegunterkante ab Standfläche · '+mm(L)+' mm')
  +text(sideX,noteY+5,'Gesamtbreite über Zapfen · '+mm(span)+' mm')):'')
  +(corner?text(sideX,keyed?noteY+12:noteY,corner.label):'');
 const notes=noteText?drawingBlock('parts','Konstruktionshinweise',text(sideX,129,'Konstruktionshinweise','heading')+noteText):'';
 const pages=[sheet(title,front+side+top+notes)];
 if(keyed)pages.push(connectionSheet(model,title));
 if(corner){
  const anriss=wangenAnriss(p,corner);
  if(['finger','dovetail'].includes(corner.kind))pages.push(sheet(title,zinkenOverview(p,corner)));
  pages.push(sheet(title,cornerDetail(p,corner)+anriss.inline),...anriss.sheets.map(body=>sheet(title,body)));
 }
 if(rod||rail)pages.push(footworkSheet(model,title));
 return pages;
}

function rodEndWedge(x,y,r){
 return line(x-r*.83,y,x+r*.83,y,'visible-edge')
  +polygon([[x-r*.57,y-r*.19],[x+r*.5,y-r*.08],[x+r*.5,y+r*.08],[x-r*.57,y+r*.19]],'keil');
}

function footworkSheet(model,title){
 const {rod,rail,p,wangeHeight}=model;
 let content='';
 if(rod){
  const compactSection=rod.joint!=='through'&&!!rail;
  const den=scale(Math.max(p.depth/114,p.height/(compactSection?52:101))),s=1/den;
  const x=27,y=49,w=p.depth*s,h=wangeHeight*s,at=x+rod.front*s;
  const floor=y+p.height*s,ah=floor-rod.height*s,r=rod.boreDiameter*s/2;
  const shoulder=y+h-(rail?.grooveDepth??0)*s;
  content+=drawingBlock('round-rod-bore','Bohrbild Rundsteg',text(x,36,(rod.joint==='through'?'Bohrbild beider Wangen':'Bohrbild beider Wangen · Innenseite')+' · M 1:'+den,'heading')
   +rect(x,y,w,shoulder-y)
   +(rail?rect(x,shoulder,w,y+h-shoulder)+line(x-2,floor,x+w+2,floor,'visible-edge'):'')
   +circle(at,ah,r)+axes(at,ah,r+2)
   +line(x,ah,at-r-2,ah,'axis')+line(at,ah+r+2,at,floor,'axis')
   +dimX(x,at,floor+7,floor,rod.front)+dimY(x-8,ah,floor,x,rod.height)
   +text(x,Math.max(compactSection?105:164,floor+16),'2 × Ø '+mm(rod.boreDiameter)+(rod.joint==='through'?' durchgehend · Steg außen bündig':' · Bohrtiefe '+mm(rod.boreDepth)+' mm'))
   +text(x,Math.max(compactSection?111:170,floor+22),'Bohrungsmitte ab Vorderkante und Standfläche.'));
  if(rod.joint!=='through')content+=roundRodSection(model,compactSection?27:165,compactSection);
  if(rod.wedged){
   const ends=[{at:x+11,label:'Links'},{at:x+37,label:'Rechts'}];
   const schematic=ends.map(({at,label})=>circle(at,190,4.6)+rodEndWedge(at,190,4.6)+text(at,199,label,'','middle')).join('');
   content+=drawingBlock('round-rod-wedges','Keile und Keilschlitze',text(x,181,'Rundstegenden · schematisch','heading')
    +schematic+text(x+50,189,'Je ein Keil im Keilschlitz.')+text(x+50,194,'Beide Enden außen bündig.'));
  }
 }
 if(rail){
  const x=rod?163:25,y=56;
  const {height:h,width:b,grooveWidth:g,grooveDepth:n,foot:f,relief:a,length:d}=rail;
  const den=scale(Math.max(b/82,(h+12)/45)),s=1/den;
  const w=b*s,gx=x+(w-g*s)/2,gz=gx+g*s;
  const upper=y-8;
  // The cut crosses the relief, so its lower boundary is the actual milled surface.
  const floor=y+h*s,top=y,grooveFloor=top+n*s;
  const railProfile=polygon([[x,top],[gx,top],[gx,grooveFloor],[gz,grooveFloor],[gz,top],[x+w,top],
   [x+w,floor-a*s],[x,floor-a*s]],'cut');
  const tongue=interruptedContour([[x,upper],[x+w,upper],[x+w,top],[gz,top],[gz,grooveFloor],[gx,grooveFloor],[gx,top],[x,top]],[0],'wood-cross');
  const fden=scale(Math.max(d/(rod?107:210),h/30)),k=1/fden;
  const fy=137,end=x+d*k,fx=x+f*k,ex=end-f*k,base=fy+h*k,relief=base-a*k,mid=(fx+ex)/2;
  const profile=polygon([[x,fy],[end,fy],[end,base],[ex,base],[ex,relief],[fx,relief],[fx,base],[x,base]],'visible-edge');
  const sectionMark='<g data-section-source="B-B">'+line(mid,fy-5,mid,base+4,'section-axis')+arrowTip([mid,fy-5],[mid+3,fy-5])
   +arrowTip([mid,base+4],[mid+3,base+4])+text(mid-2,fy-5,'B','measure','end')+text(mid-2,base+5,'B','measure','end')+'</g>';
  content+=drawingBlock('nut-strip-section','Nut und Feder','<g data-section-detail="B-B">'+text(x,36,'Vertikalschnitt B–B · Nutleiste · M 1:'+den,'heading')
   +railProfile+tongue+dimX(gx,gz,floor+8,grooveFloor,g)+dimY(x-7,top,grooveFloor,x,n)
   +text(x,Math.max(108,floor+14),'Feder mittig an der Wangenunterkante.')+'</g>');
  content+=drawingBlock('nut-strip-relief','Ausfräsung zwischen den Standflächen',text(x,122,'Nutleiste von der Seite · M 1:'+fden,'heading')
   +profile+sectionMark+dimY(x-8,fy,base,x,h)
   +dimX(x,fx,base+11,base,f)+dimX(ex,end,base+11,base,f)+dimX(fx,ex,base+11,relief,d-2*f)
   +line(ex,relief,end+7,relief,'dim')+line(end,base,end+7,base,'dim')
   +dimY(end+7,relief,base,end+7,a));
 }
 return sheet(title,content);
}

function roundRodSection(model,x,compact){
 const {rod,p}=model,B=p.wangeThickness;
 const showEnd=Math.min(model.shoulderLength,Math.max(rod.diameter,rod.dowel?.endDepth??0)+8);
 const den=scale(Math.max((B+showEnd)/102,rod.diameter/(compact?30:48))),s=1/den;
 const y=compact?163:82,w=B*s,joint=x+w,end=joint+showEnd*s,back=joint-rod.boreDepth*s;
 const r=rod.diameter*s/2,b=rod.boreDiameter*s/2,margin=compact?5:8;
 const endBore=joint+(rod.dowel?.endDepth??0)*s;
 const wange=interruptedContour([[x,y-r-margin],[joint,y-r-margin],[joint,y-b],[back,y-b],
  [back,y+b],[joint,y+b],[joint,y+r+margin],[x,y+r+margin]],[0,6],'cut');
 const profile=rod.dowel?[[joint,y-r],[end,y-r],[end,y+r],[joint,y+r],[joint,y+b],
  [endBore,y+b],[endBore,y-b],[joint,y-b]]:[[back,y-r],[end,y-r],[end,y+r],[back,y+r]];
 const rodSection=interruptedContour(profile,showEnd<model.shoulderLength?[1]:[],'wood-cross');
 const play=rod.dowel?(rod.boreDepth+rod.dowel.endDepth-rod.dowel.length)*s/2:0;
 const pin=rod.dowel?rect(back+play,y-b,rod.dowel.length*s,2*b,'keil'):'';
 return drawingBlock('round-rod-joint-section','Anschluss des Rundstegs','<g data-section-detail="C-C">'+text(x,compact?132:36,'Frontalschnitt C–C · '+(rod.dowel?'Verdübelung':'Sackloch')+' · M 1:'+den,'heading')
  +text(x,compact?137:42,'Rundsteg Ø '+mm(rod.diameter)+' · Länge '+mm(rod.length)+' mm')
  +wange+rodSection+pin+line(x-4,y,end+5,y,'axis')
  +dimX(back,joint,y+r+(compact?14:17),y+b,rod.boreDepth)
  +(rod.dowel?dimX(joint,endBore,y-r-(compact?11:15),y-b,rod.dowel.endDepth)
   +text(x,y+r+(compact?21:27),'2 × Holzdübel Ø '+mm(rod.boreDiameter)+' × '+mm(rod.dowel.length)+' mm'):'')
  +(compact?'':text(x,y+r+33,'Anschluss an beiden Enden gleich.'))+'</g>');
}

function connectionSheet(model,title){
 const {wangeThickness:B,stegThickness:T,tenonHeight:Z,projection:P,stegBottom:L,stegHeight:A,depth:D}=model.p;
 const {keyTop:U,keyBottom:N,keyExtension:E,keyThickness:K}=model;
 const den=scale(Math.max((B+P+18)/110,(Z+E+7)/81,T/70)),s=1/den;
 const x=32,y=56,outer=x+B*s,end=outer+P*s,z=y+Z*s,kTop=outer+U*s,kBottom=outer+N*s;
 const bearing=polygon([[outer,y-E*s],[outer+(U+E/8)*s,y-E*s],[outer+(N-E/8)*s,z+E*s],[outer,z+E*s]],'keil');
 const cut=(left,top,right,bottom,breaks)=>interruptedContour([[left,top],[right,top],[right,bottom],[left,bottom]],breaks,'cut');
 const tenon=cut(x-15*s,y,outer,z,[3])+polygon([[kTop,y],[end,y],[end,z],[kBottom,z]],'cut');
 const wange=cut(x,y-(E+7)*s,outer,y,[0])+cut(x,z,outer,z+(E+7)*s,[2]);
 const b=y+(Z+E+7)*s+9;
 const joint=drawingBlock('joint','Schnitt durch den verkeilten Anschluss','<g data-section-detail="C-C">'+text(x-15,37,'Frontalschnitt C–C · Verkeilter Anschluss · M 1:'+den,'heading')
  +wange+tenon+bearing+dimX(x,outer,b,z+(E+7)*s,B)+dimX(outer,end,b+7,z,P)
  +text(x-15,157,'Zapfenüberstand je Seite · '+mm(P)+' mm')+text(x-15,162,'Keilöffnung in Zapfenrichtung · oben '+mm(U)+' / unten '+mm(N)+' mm')
  +text(x-15,167,'Keil · Neigung 1:8, von oben eingesetzt')+text(x-15,172,'Keildicke und Schlitzbreite quer · '+mm(K)+' mm')
  +text(x-15,177,'Keilüberstand über und unter Zapfen · je '+mm(E)+' mm')+'</g>');
 const faceX=178,faceY=56,fx=faceX+T*s,fz=faceY+Z*s;
 const mortise=drawingBlock('mortise','Zapfenloch in der Wange',text(faceX,37,'Zapfenloch in der Wange · M 1:'+den,'heading')
  +interruptedContour([[faceX-7,faceY-7],[fx+7,faceY-7],[fx+7,fz+7],[faceX-7,fz+7]],[0,1,2,3],'cut',
   {holes:[[[faceX,faceY],[fx,faceY],[fx,fz],[faceX,fz]]]})
  +dimX(faceX,fx,fz+15,fz,T)+dimY(faceX-12,faceY,fz,faceX,Z)
  +text(faceX-8,157,'Durchgehend · in der Wangentiefe mittig')
  +text(faceX-8,162,'Randabstand vorn und hinten · je '+mm((D-T)/2)+' mm')
  +text(faceX-8,167,'Lochunterkante ab Standfläche · '+mm(L+(A-Z)/2)+' mm')
  +text(faceX-8,172,'Beide Wangen spiegelbildlich montieren.'));
 return sheet(title,joint+mortise);
}

export function mountWangenBase(root,options){
 return mountBaseWorkshop(root,options,{
  name,initialParams:wangenBaseNew,normalizeParams:normalizeWangenParams,buildModel:wangenBaseModel,buildPages:wangenBasePages,statusImage:wangenBaseStatusImage,
  drawingSignature:model=>{
   const measures=Object.keys(model.fields).map(key=>key==='height'?model.wangeHeight:model.p[key]);
   if(model.rail)measures.push(model.rail.material);
   if(model.rod?.wedged)measures.push('beidseitig-verkeilt');
   if(model.rod&&model.rod.joint!=='through')measures.push(model.rod.joint);
   if(model.rod||model.rail)measures.push(model.p.variant,model.p.withRails);
   if(!model.corner)return JSON.stringify(measures);
   const {kind,inputs,method,direction,division}=model.corner;
   return JSON.stringify([...measures,kind,inputs,...(method?[method]:[]),...(division?[direction]:[]),
    ...(['finger','dovetail'].includes(kind)?['zinken-anriss']:[])]);
  },
  fields:({grid,field,select,setVisibility})=>{
   const steg=el('div',{},[el('h4',{text:'Steg und durchgehende Zapfen'}),grid(stegFields,Object.keys(stegFields)),
    el('p',{class:'hint',text:'Der Steg sitzt mittig zwischen Vorder- und Hinterkante der Wangen. Der Keil wird mit einer Neigung von 1:8 abgeleitet.'})]);
   const wedges=select('rodWedges','Verkeilung des Rundstegs',[['no','Ohne Keile'],['yes','Beidseitig verkeilt']]);
   const socket=grid(socketFields,Object.keys(socketFields)),dowel=grid(dowelFields,Object.keys(dowelFields));
   const rodHint=el('p',{class:'hint'});
   const rod=el('div',{},[el('h4',{text:'Rundsteg'}),grid(roundFields,Object.keys(roundFields)),
    select('rodJoint','Anschluss des Rundstegs',Object.entries(rodJoints)),wedges,socket,dowel,rodHint]);
   const rails=el('div',{},[el('h4',{text:'Zwei Nutleisten an den Wangenunterkanten'}),grid(railFields,Object.keys(railFields)),
    field('railMaterial','Holzart der Nutleisten (optional)',{numeric:false}),
    el('p',{class:'hint',text:'Die Leisten sind seitlich bündig. Ihre mittige Nut nimmt die Feder der Wange auf. Die Ausfräsung liegt zwischen gleich langen Standflächen. Die App zieht die Nutleistenhöhe von der Gesamthöhe ab und rechnet die Nuttiefe zur Wangenhöhe hinzu.'})]);
   const heightHint=el('p',{class:'hint',role:'status'});
   const cornerFields=Object.fromEntries(Object.entries(cornerInputLabels).map(([key,label])=>[key,field(key,label)]));
   const plateHint=el('p',{class:'hint'});
   const method=select('zinkenMethod','Fertigungsart',[['','Bitte wählen'],...Object.entries(zinkenMethods)]);
   const methodInput=method.querySelector('select');
   const methodHint=el('p',{class:'hint',role:'status'});
   const division=select('zinkenDivision','Teilung festlegen',[
    ['manual','Direkte Eingabe'],...Object.entries(wangenDivisionChoices)
   ]);
   const divisionInput=division.querySelector('select');
   setVisibility((p,model)=>{
    steg.hidden=p.variant!=='keyed';
    rod.hidden=p.variant!=='round';
    wedges.hidden=p.rodJoint!=='through';
    socket.hidden=p.rodJoint!=='socket';
    dowel.hidden=p.rodJoint!=='dowel';
    rodHint.textContent=p.rodJoint==='socket'?'Die Steglänge enthält beide Einstecktiefen.':
     p.rodJoint==='dowel'?'Der Rundsteg liegt zwischen den Wangen. Je ein mittiger Holzdübel verbindet jedes Stegende mit der Wange.':
     'Die Steglänge entspricht der Außenbreite über die Wangen. Der Steg schließt an beiden Außenseiten bündig ab.';
    rails.hidden=p.withRails!=='yes';
    heightHint.hidden=!model.ok||!model.rail;
    heightHint.textContent=heightHint.hidden?'':'Wangenhöhe einschließlich Feder · '+mm(model.wangeHeight)+' mm';
    const selected=Object.hasOwn(cornerOptions,p.corner)?cornerOptions[p.corner]:cornerOptions.none;
    const activeFields=activeCornerFields(p),methods=zinkenMethodOptions(p.corner).map(([value])=>value);
    for(const [key,control] of Object.entries(cornerFields))control.hidden=!activeFields.includes(key);
    method.hidden=!methods.length;
    for(const option of methodInput.options)option.hidden=option.disabled=!!option.value&&!methods.includes(option.value);
    methodInput.value=methods.includes(p.zinkenMethod)?p.zinkenMethod:'';
    division.hidden=!methodInput.value;
    for(const option of divisionInput.options){
     const choice=wangenClassicDivision(p,option.value);
     if(Object.hasOwn(wangenDivisionChoices,option.value))option.textContent=wangenDivisionChoices[option.value]+(choice?' ('+choice.count+')':'');
    }
    const choice=wangenClassicDivision(p);
    methodHint.hidden=division.hidden||!choice&&!activeFields.includes('fingerCount');
    methodHint.textContent=choice?
     mm(number(p.depth))+' mm ÷ '+mm(number(p.wangeThickness))+' mm = '+mm(choice.ratio)+' · '+choice.count+' Teilfelder à '+mm(choice.pitch)+' mm':
     'Teilfelder zählen Zinken und Lücken. Das Teilungsmaß ergibt sich aus der Wangentiefe geteilt durch die Anzahl.';
    plateHint.hidden=p.corner==='none';
    plateHint.textContent=selected.mitre?'Platte vorn und hinten bündig. Für 45° erhalten Platte und Wangen dieselbe Dicke.':
     'Platte vorn und hinten bündig. Die Wangen laufen außen bis zur Plattenoberkante.';
   });
   return [select('variant','Ausführung',[['plain','Ohne Steg'],['keyed','Mit verkeiltem Steg'],['round','Mit Rundsteg']]),
    el('h4',{text:'Wangen und Gestellbreite'}),grid(wangenFields,Object.keys(wangenFields)),heightHint,
    el('h4',{text:'Obere Platte und Eckverbindungen'}),
    select('corner','Obere Eckverbindung',Object.entries(cornerOptions).map(([value,{label}])=>[value,label])),
    plateHint,method,division,methodHint,el('div',{class:'kc-project-grid'},Object.values(cornerFields)),steg,rod,
    select('withRails','Wangenunterkanten',[['no','Ohne Nutleisten'],['yes','Mit zwei Nutleisten und Ausfräsung']]),rails];
  },
  materialNote:model=>model.rod?(model.rod.dowel?'Die Zuschnittlänge des Rundstegs entspricht der lichten Weite.':
   model.rod.joint==='socket'?'In der Zuschnittlänge sind beide Einstecktiefen enthalten.':'Rundsteg und Durchgangsbohrungen haben denselben Nenndurchmesser.'):variant(model)?'Die Steglänge enthält beide Zapfen. Keil und Zapfenloch auf Passung abstimmen.':model.corner?'Außenmaße von Wange und Platte, jeweils einschließlich der Eckverbindung.':'Die Höhe reicht bis zur Oberkante der Wangen.'
 });
}
