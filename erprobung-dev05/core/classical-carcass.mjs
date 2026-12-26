import {zinkenTeilung,oddZinkenCount} from './zinken-teilung.mjs';
import {dovetailRoles} from './dovetail-roles.mjs?v=formschluss';
import {evaluateModel,apply} from './kernel.mjs?v=linienregeln';
// Parametric classical cabinet shell. Top and bottom arrangement independent of internal layout.
export const carcassLayouts=Object.freeze({
 'KO-01':{top:'between',bottom:'between',name:'Durchgehende Seiten'},
 'KO-02':{top:'overlay',bottom:'between',name:'Oberboden aufliegend'},
 'KO-03':{top:'overlay',bottom:'overlay',name:'Durchgehende Böden'},
 'KO-04':{top:'mitre',bottom:'mitre',name:'Gehrung umlaufend'},
 'KO-07':{top:'between',bottom:'overlay',name:'Unterboden unterliegend'}
});
const R=ref=>({ref}),E=(op,a,b)=>({op,args:[a,b]}),A=(a,b)=>E('+',a,b),S=(a,b)=>E('-',a,b),M=(a,b)=>E('*',a,b),D=(a,b)=>E('/',a,b);
const W=R('width'),H=R('height'),Z=R('depth'),T=R('thickness'),IW=R('innerWidth'),IH=R('innerHeight');
const check=(v,m)=>{if(!v)throw Error(m)};
const arithmetic={add:A,sub:S,mul:M,div:D};
export function classicalCarcass(input){
 const {layout='KO-01',width,height,depth,thickness,material,materialKind='panel',corner=layout==='KO-04'?'Gehrung':'Flachdübel',divider='none',shelfCount=0,stubHeight,stubDepth,stubMount='top',backMode='none',backThickness=6,backMaterial='Sperrholz',backGrooveDepth=8,backGrooveWidth=6.5,backRearLip=13.5,backFitClearance=0.5,dowelDiameter=6,dowelLength=30,dowelCount=3,dowelMargin=20,biscuitSpec=null,mitreSpec=null,cornerRebateDepth=null,fingerCount=null,fingerStart='sides',dovetailCount=null,dovetailSlope=7,dovetailRound='nearest',cabinetKind='standing',dovetailTailRole,interior=null}=input||{};
 const l=carcassLayouts[layout];check(l,'Unbekannte Korpusvariante.');
 check([width,height,depth,thickness].every(x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=5000),'Positive Korpusmaße in mm erforderlich.');
 check(typeof material==='string'&&material.trim()&&['wood','technicalWood','panel'].includes(materialKind),'Material festlegen.');
 check(['Flachdübel','Runddübel','stumpf','Gehrung','Falz','Fingerzinken','Schwalbenschwanzzinken'].includes(corner)&&(layout==='KO-04')===(corner==='Gehrung'),'Eckverbindung passt nicht zur Bauteilanordnung.');
 check(['none','full','stub'].includes(divider)&&Number.isInteger(shelfCount)&&shelfCount>=0&&shelfCount<=12,'Innenaufteilung ungültig.');
 check(divider!=='stub'||(Number.isFinite(stubHeight)&&stubHeight>0&&Number.isFinite(stubDepth)&&stubDepth>0&&stubMount==='top'),'Stummelseite benötigt Höhe und Tiefe; Befestigung am Oberboden.');
 check(divider!=='stub'||shelfCount===0,'Fachböden mit Stummelseite benötigen eine separate Höhenzuordnung.');
 check(['none','applied','rebate','groove'].includes(backMode),'Rückwandvariante ungültig.');
 if(backMode!=='none'){
  check(typeof backMaterial==='string'&&backMaterial.trim()&&Number.isFinite(backThickness)&&backThickness>0,'Rückwandmaterial und -dicke festlegen.');
  if(['rebate','groove'].includes(backMode))check(Number.isFinite(backGrooveDepth)&&backGrooveDepth>0&&Number.isFinite(backFitClearance)&&backFitClearance>=0,'Falz-/Nuttiefe oder Einbauluft ungültig.');
  if(backMode==='groove')check(Number.isFinite(backGrooveWidth)&&backGrooveWidth>0&&Number.isFinite(backRearLip)&&backRearLip>0,'Nutbreite oder Rückwandrücksprung ungültig.');
 }
 check(interior===null||typeof interior==='object'&&interior!==null&&!Array.isArray(interior)&&divider==='none'&&shelfCount===0,'Flexible Innenaufteilung nicht mit alter Aufteilung mischen.');
 const parameters=Object.entries({width,height,depth,thickness}).map(([id,expr])=>({id,expr,editable:true}));
 const derived=(id,expr)=>parameters.push({id,expr,editable:false});
 derived('innerWidth',S(W,M(2,T)));derived('innerHeight',S(H,M(2,T)));
 const guards=[];const guard=(id,left,op,right,message)=>guards.push({id,left,op,right,message});
 guard('clearWidth',IW,'>',0,'Korpusbreite zu klein.');guard('clearHeight',IH,'>',0,'Korpushöhe zu klein.');
 const BT=R('backThickness'),GD=R('backGrooveDepth'),GW=R('backGrooveWidth'),RL=R('backRearLip'),FC=R('backFitClearance');
 const edit=(id,expr)=>parameters.push({id,expr,editable:true});
 if(backMode!=='none'){edit('backThickness',backThickness);guard('backThicknessPositive',BT,'>',0,'Rückwanddicke muss positiv sein.');}
 if(['rebate','groove'].includes(backMode)){
  edit('backGrooveDepth',backGrooveDepth);edit('backFitClearance',backFitClearance);
  guard('grooveDepthPositive',GD,'>',0,'Falz-/Nuttiefe muss positiv sein.');
  guard('grooveDepthFits',GD,'<',T,'Falz-/Nuttiefe muss kleiner als Korpusdicke sein.');
  guard('fitClearanceNonnegative',FC,'>=',0,'Einbauluft darf nicht negativ sein.');
  guard('fitClearanceFits',FC,'<',GD,'Einbauluft muss kleiner als die Einbindetiefe sein.');
 }
 if(backMode==='groove'){
  edit('backGrooveWidth',backGrooveWidth);edit('backRearLip',backRearLip);
  guard('grooveWidthFits',GW,'>=',BT,'Nut zu schmal für Rückwand.');guard('rearLipPositive',RL,'>',0,'Hinterer Nutsteg fehlt.');
 }
 const rebated=corner==='Falz',CR=rebated?R('cornerRebateDepth'):0;
 if(rebated){
  if(cornerRebateDepth===null)derived('cornerRebateDepth',D(T,3));
  else {check(typeof cornerRebateDepth==='number'&&Number.isFinite(cornerRebateDepth)&&cornerRebateDepth>0,'Eckfalztiefe ungültig.');edit('cornerRebateDepth',cornerRebateDepth);}
  guard('cornerRebatePositive',CR,'>',0,'Eckfalztiefe muss positiv sein.');
  guard('cornerRebateRest',CR,'<',T,'Eckfalz muss Restholz lassen.');
 }
 const fingered=corner==='Fingerzinken',dovetailed=corner==='Schwalbenschwanzzinken';
 const shellRear=backMode==='applied'?BT:0;
 derived('shellDepth',S(Z,shellRear));const SD=R('shellDepth');
 const interiorRear=backMode==='groove'?A(RL,GW):backMode==='rebate'||backMode==='applied'?BT:0;
 derived('interiorDepth',S(Z,interiorRear));const ID=R('interiorDepth');
 guard('interiorDepthPositive',ID,'>',0,'Rückwand lässt keinen nutzbaren Innenraum.');
 const part=(id,name,origin,size,grain,thicknessAxis,extra={})=>({id,name,origin,size,grain,thicknessAxis,group:'case',material:'caseMaterial',shape:'box',...extra});
 const mitre=layout==='KO-04', low=l.bottom==='overlay'?S(T,CR):0,high=l.top==='overlay'?S(T,CR):0,sideH=S(S(H,low),high);
 let parts=[
 part('side-L','Seite links',[0,shellRear,low],[T,SD,sideH],'Z','X'),
 part('side-R','Seite rechts',[S(W,T),shellRear,low],[T,SD,sideH],'Z','X'),
 part('top','Oberboden',[l.top==='between'?S(T,CR):0,shellRear,S(H,T)],[l.top==='between'?A(IW,M(2,CR)):W,SD,T],'X','Z'),
 part('bottom','Unterboden',[l.bottom==='between'?S(T,CR):0,shellRear,0],[l.bottom==='between'?A(IW,M(2,CR)):W,SD,T],'X','Z')
 ];
 if(mitre){
 const contours=[[[0,0],[T,T],[T,S(H,T)],[0,H]],[[0,T],[T,0],[T,H],[0,S(H,T)]],[[0,T],[T,0],[S(W,T),0],[W,T]],[[0,0],[W,0],[S(W,T),T],[T,T]]];
 parts=parts.map((p,i)=>({...p,shape:'prism',extrusionAxis:'Y',contour:contours[i]}));
 }
 if(rebated){
  // The passing part receives a rebate across the full depth; the joining part extends by CR.
  const append=(p,id,axis,side,min,max)=>{p.features=[...(p.features||[]),{id,kind:'rebate',axis,side,min,max,depth:CR}];};
  for(const [index,mode,isTop] of [[2,l.top,true],[3,l.bottom,false]]){
   if(mode==='between'){
    const z=isTop?S(sideH,T):0;
    append(parts[0],'corner-'+(isTop?'top':'bottom'),'X','max',[0,z],[SD,A(z,T)]);
    append(parts[1],'corner-'+(isTop?'top':'bottom'),'X','min',[0,z],[SD,A(z,T)]);
   }else{
    append(parts[index],'corner-left','Z',isTop?'min':'max',[0,0],[T,SD]);
    append(parts[index],'corner-right','Z',isTop?'min':'max',[S(W,T),0],[W,SD]);
   }
  }
 }
 if(fingered){
  // Open box joint: all four blanks span the full outside extent.
  // Same parametric boundaries are used on both mating components.
  const run=depth-(backMode==='applied'?backThickness:0);
  const fingerRound=input.fingerRound;
  check(fingerRound==null||['nearest','lower','upper'].includes(fingerRound),'Rundungsrichtung ungültig.');
  let n=fingerCount??(fingerRound?oddZinkenCount(run/thickness,fingerRound):Math.max(3,Math.min(80,Math.round(run/thickness))));
  if(input.zinkenMethod==='router'){
   const e=input.fingerRouterWidth;
   check(Number.isFinite(e)&&e>0,'Nutfräserbreite e in mm eingeben.');
   n=Math.round(run/e);
   check(Math.abs(run-n*e)<1e-6,'Die Tiefe der zu zinkenden Korpusbauteile muss durch die Nutfräserbreite e teilbar sein.');
   check(n>=3&&n<=79&&n%2===1,'Die Nutfräserbreite e muss 3 bis 79 ungerade Teilfelder ergeben.');
  }
  check(Number.isInteger(n)&&n>=3&&n<=80,'Fingerteilung benötigt 3 bis 80 Teilfelder.');
  check(['sides','boards'].includes(fingerStart),'Erstes Teilfeld muss Seiten oder Böden zugeordnet sein.');
  derived('fingerCount',n);derived('fingerPitch',D(SD,n));
  guard('fingerPitchPositive',R('fingerPitch'),'>',0,'Fingerteilung muss positiv sein.');
  parts[0].origin=[0,shellRear,0];parts[1].origin=[S(W,T),shellRear,0];
  for(const p of parts.slice(0,2))p.size=[T,SD,H];
  for(const p of parts.slice(2,4)){p.origin[0]=0;p.size=[W,SD,T];}
  const append=(p,id,axis,min,max)=>{p.features=[...(p.features||[]),{id,kind:'cutout',axis,side:'min',min,max,depth:T}];};
  for(const [i,{outer:[y0,y1]}] of zinkenTeilung(SD,n,null,arithmetic).entries()){
   const id='finger-'+i;
   const sideOwns=(i%2===0)===(fingerStart==='sides');
   if(sideOwns){
    for(const p of parts.slice(2,4)){
     append(p,id+'-left','Z',[0,y0],[T,y1]);
     append(p,id+'-right','Z',[S(W,T),y0],[W,y1]);
    }
   }else{
    for(const p of parts.slice(0,2)){
     append(p,id+'-bottom','X',[y0,0],[y1,T]);
     append(p,id+'-top','X',[y0,S(H,T)],[y1,H]);
    }
   }
  }
 }
 const roles=dovetailed?dovetailRoles({kind:cabinetKind,tailRole:dovetailTailRole}):null;
 if(dovetailed){
  check(['standing','hanging'].includes(cabinetKind),'Korpusmodell unterstützt Steh- und Hängemöbel; Schubkasten separat.');
  const tailsOnSides=roles.tails==='sides';
  const ratio=(depth-(backMode==='applied'?backThickness:0))/thickness;
  check(['nearest','lower','upper'].includes(dovetailRound),'Rundungsrichtung ungültig.');
  const n=dovetailCount??oddZinkenCount(ratio,dovetailRound);
  check(Number.isInteger(n)&&n>=3&&n<=79&&n%2===1,'Schwalbenschwanzteilung benötigt ungerade Teilerzahl von 3 bis 79.');
  check(typeof dovetailSlope==='number'&&Number.isFinite(dovetailSlope)&&dovetailSlope>0,'Neigung ungültig.');
  derived('dovetailCount',n);derived('dovetailPitch',D(SD,n));edit('dovetailSlope',dovetailSlope);
  const P=R('dovetailPitch'),SL=R('dovetailSlope'),shift=D(T,M(2,SL));
  guard('dovetailSlopePositive',SL,'>',0,'Schwalbenneigung ungültig.');
  guard('dovetailWeb',P,'>',M(2,shift),'Zinken oder Schwalben werden zu schmal.');
  parts[0].origin=[0,shellRear,0];parts[1].origin=[S(W,T),shellRear,0];
  for(const p of parts.slice(0,2)){p.size=[T,SD,H];if(!tailsOnSides)p.extrusionAxis='Z';}
  for(const p of parts.slice(2,4)){p.origin[0]=0;p.size=[W,SD,T];if(tailsOnSides)p.extrusionAxis='X';}
  const append=(p,id,polygon,start,end)=>{p.features=[...(p.features||[]),{id,kind:'polygon-cut',polygon,start,end}];};
  // Slope follows the length axis of the tail board, never the length axis of the pin board.
  // Local u is distance from the outer end of the tail, y is along the joint.
  for(const [i,{outer:[yo0,yo1],inner:[yi0,yi1]}] of zinkenTeilung(SD,n,shift,arithmetic).entries()){
   const poly=[[0,yo0],[T,yi0],[T,yi1],[0,yo1]];
   const mirror=(p,span)=>p.map(([x,y])=>[S(span,x),y]);
   if(!tailsOnSides){
    if(i%2===1){
     for(const [p,points] of [[parts[0],poly],[parts[1],mirror(poly,T)]]){
      append(p,'tail-'+i+'-bottom',points,0,T);
      append(p,'tail-'+i+'-top',points,S(H,T),H);
     }
    }else{
     for(const p of parts.slice(2,4)){
      append(p,'pin-'+i+'-left',poly,0,T);
      append(p,'pin-'+i+'-right',mirror(poly,W),0,T);
     }
    }
   }else{
    // Side face uses [Y,Z]; bottom/top pin-board sections also use [Y,Z].
    const yz=pts=>pts.map(([z,y])=>[y,z]);
    if(i%2===1){
     for(const [p,pts] of [[parts[3],poly],[parts[2],mirror(poly,T)]]){
      append(p,'tail-'+i+'-left',yz(pts),0,T);
      append(p,'tail-'+i+'-right',yz(pts),S(W,T),W);
     }
    }else{
     for(const p of parts.slice(0,2)){
      append(p,'pin-'+i+'-bottom',yz(poly),0,T);
      append(p,'pin-'+i+'-top',yz(mirror(poly,H)),0,T);
     }
    }
   }
  }
 }
 const connections=[];const connect=(a,b,method)=>connections.push({id:'j-'+connections.length,a,b,method});
 for(const a of ['side-L','side-R'])for(const b of ['top','bottom'])connect(a,b,rebated?'Gefälzt – geleimt; zusätzliche Sicherung und Bearbeitungsdetails offen':fingered?'Offene Fingerzinken – Nennpassung; Fertigungstoleranz offen':dovetailed?'Offene Schwalbenschwanzzinken – '+(roles.tails==='sides'?'Schwalben an Seiten, Zinken an Böden':'Schwalben an Böden, Zinken an Seiten')+'; Nennpassung; Tragfähigkeit offen':corner+' – Bearbeitungsdetails offen');
 if(backMode!=='none'){
  const recessed=['rebate','groove'].includes(backMode),gy=backMode==='groove'?RL:0,ge=backMode==='groove'?A(RL,GW):BT;
  if(recessed&&mitre){
   // Cut the rear band through each actual mitred cross section. The kernel clips the tool rectangle to the prism.
   const seat=(min,max)=>({id:'back-seat',kind:'mitre-back-seat',min,max,start:gy,end:ge});
   parts[0].features=[seat([S(T,GD),0],[T,H])];
   parts[1].features=[seat([0,0],[GD,H])];
   parts[2].features=[seat([0,0],[W,GD])];
   parts[3].features=[seat([0,S(T,GD)],[W,T])];
   }else if(recessed&&dovetailed){
   const lo=S(T,GD);
   // Rear-panel opening removes the same rectangular volume from the dovetailed shell.
   const polygon=(x0,x1)=>[[x0,gy],[x1,gy],[x1,ge],[x0,ge]];
   const rear=(p,points,start,end)=>p.features.push({id:'back-seat',kind:'polygon-cut',polygon:points,start,end});
   if(roles.tails==='boards'){
    rear(parts[0],polygon(lo,T),lo,S(H,lo));
    rear(parts[1],polygon(0,GD),lo,S(H,lo));
    rear(parts[2],polygon(lo,S(W,lo)),0,GD);
    rear(parts[3],polygon(lo,S(W,lo)),lo,T);
   }else{
    const yz=(z0,z1)=>[[gy,z0],[ge,z0],[ge,z1],[gy,z1]];
    rear(parts[0],yz(lo,S(H,lo)),lo,T);
    rear(parts[1],yz(lo,S(H,lo)),0,GD);
    rear(parts[2],yz(0,GD),lo,S(W,lo));
    rear(parts[3],yz(lo,T),lo,S(W,lo));
   }
  }else if(recessed&&(rebated||fingered)){
   // Rear opening is the same rectangle in global coordinates, clipped to each board's bounds.
   // The intentional intersection of the corner rebate and rear cut is removed only once by the kernel.
   const max=(a,b)=>({op:'ifPositive',args:[S(a,b),a,b]}),min=(a,b)=>({op:'ifPositive',args:[S(a,b),b,a]});
   const lo=S(T,GD),xhi=S(W,lo),zhi=S(H,lo);
   const rear=(p,axis,side,a,b)=>{p.features=[...(p.features||[]),{id:'back-seat',kind:backMode==='groove'?'groove':'rebate',axis,side,min:axis==='X'?[gy,a]:[a,gy],max:axis==='X'?[ge,b]:[b,ge],depth:GD}];};
   for(const [p,side] of [[parts[0],'max'],[parts[1],'min']]){
    rear(p,'X',side,S(max(lo,p.origin[2]),p.origin[2]),S(min(zhi,A(p.origin[2],p.size[2])),p.origin[2]));
   }
   for(const [p,side] of [[parts[2],'min'],[parts[3],'max']]){
    rear(p,'Z',side,S(max(lo,p.origin[0]),p.origin[0]),S(min(xhi,A(p.origin[0],p.size[0])),p.origin[0]));
   }
  }else if(recessed){
   // Continuous boards carry the corner extension. Between boards carry the full local groove.
   const feature=(axis,side,min,max)=>({id:'back-seat',kind:backMode==='groove'?'groove':'rebate',axis,side,min,max,depth:GD});
   const z0=l.bottom==='overlay'?0:S(T,GD),z1=l.top==='overlay'?sideH:S(S(H,S(T,GD)),low);
   parts[0].features=[feature('X','max',[gy,z0],[ge,z1])];
   parts[1].features=[feature('X','min',[gy,z0],[ge,z1])];
   const horizontal=(p,mode,side)=>{const a=mode==='between'?0:S(T,GD),b=mode==='between'?IW:S(W,S(T,GD));p.features=[feature('Z',side,[a,gy],[b,ge])];};
   horizontal(parts[2],l.top,'min');horizontal(parts[3],l.bottom,'max');
  }
  const inset=recessed?A(S(T,GD),FC):0;
  const backY=backMode==='groove'?A(RL,D(S(GW,BT),2)):0;
  parts.push(part('back','Rückwand',[inset,backY,inset],[S(W,M(2,inset)),BT,S(H,M(2,inset))],'Z','Y',{material:'backMaterial'}));
  for(const a of ['side-L','side-R','top','bottom'])connect(a,'back',backMode==='groove'?'Rückwand genutet':backMode==='rebate'?'Rückwand gefälzt – Befestigung offen':'Rückwand aufgesetzt – Befestigung offen');
 }
 if(corner==='Runddübel'){
  check(Number.isInteger(dowelCount)&&dowelCount>=2&&dowelCount<=20,'Dübelanzahl je Ecke ungültig.');
  check([dowelDiameter,dowelLength,dowelMargin].every(v=>Number.isFinite(v)&&v>0),'Dübelmaße ungültig.');
  edit('dowelDiameter',dowelDiameter);edit('dowelLength',dowelLength);edit('dowelMargin',dowelMargin);
  const DD=R('dowelDiameter'),DL=R('dowelLength'),DM=R('dowelMargin'),F=R('dowelFaceDepth'),ED=R('dowelEdgeDepth');
  derived('dowelFaceDepth',D(M(2,T),3));derived('dowelEdgeDepth',A(S(DL,F),2));
  guard('dowelDiameterFit',DD,'<=',D(T,2),'Dübeldurchmesser größer als halbe Brettdicke.');
  guard('dowelFaceEmbedPositive',F,'>',2,'Flächenbohrung zu flach für 2 mm Leimraum.');
  guard('dowelLengthFit',DL,'>',S(F,2),'Dübel zu kurz für Einbindung.');
  guard('dowelMarginFit',DM,'>=',D(DD,2),'Dübelrandabstand zu klein.');
  const usable=S(ID,M(2,DM)),step=D(usable,dowelCount-1);
  guard('dowelSpacingFit',step,'>=',DD,'Dübelabstand zu klein.');
  guard('dowelBoreWidthFit',M(2,ED),'<=',IW,'Gegenüberliegende Kantenbohrungen zu tief.');
  guard('dowelBoreHeightFit',M(2,ED),'<=',IH,'Gegenüberliegende Kantenbohrungen zu tief.');
  const axes=['X','Y','Z'];
  const append=(p,id,axis,side,center,dep)=>{const a=axes.indexOf(axis);p.features=[...(p.features||[]),{id,kind:'drill',axis,side,center:axes.map((_,i)=>i).filter(i=>i!==a).map(i=>S(center[i],p.origin[i])),diameter:DD,depth:dep}];};
  for(const c of connections.slice(0,4)){
   const a=parts.find(p=>p.id===c.a),b=parts.find(p=>p.id===c.b);
   const isTop=b.id==='top',left=a.id==='side-L',overlay=(isTop?l.top:l.bottom)==='overlay';
   const axis=overlay?'Z':'X',as=overlay?(isTop?'max':'min'):(left?'max':'min'),bs=as==='max'?'min':'max';
   const holes=[];
   for(let i=0;i<dowelCount;i++){
    const y=S(S(Z,DM),M(i,step));
    const x=overlay?(left?D(T,2):S(W,D(T,2))):(left?T:S(W,T));
    const z=overlay?(isTop?S(H,T):T):(isTop?S(H,D(T,2)):D(T,2));
    const id=c.id+'-d'+i;
    append(a,id+'a',axis,as,[x,y,z],overlay?ED:F);
    append(b,id+'b',axis,bs,[x,y,z],overlay?F:ED);
    holes.push({a:id+'a',b:id+'b'});
   }
   c.method='Rundholzdübel – in Kante einleimen; 2 mm Leimraum in Flächenbohrung';
   c.joint={kind:'dowel',diameter:DD,length:DL,embedA:overlay?ED:S(F,2),embedB:overlay?S(F,2):ED,holes};
  }
 }
 if(corner==='Flachdübel'&&biscuitSpec!==null){
  // Explicit tool dimensions; no inferred manufacturer's machining data.
  const {name,connectorLength,connectorWidth,connectorThickness,slotLength,slotWidth,edgeDepth,count=2,margin=40}=biscuitSpec;
  check(typeof name==='string'&&name.trim()&&[connectorLength,connectorWidth,connectorThickness,slotLength,slotWidth,edgeDepth,margin].every(v=>Number.isFinite(v)&&v>0)&&Number.isInteger(count)&&count>=1&&count<=20,'Flachdübel- und Fräsmaße vollständig angeben.');
  check(slotLength>=connectorLength&&slotWidth>=connectorThickness&&edgeDepth<connectorWidth,'Flachdübel passt nicht in Fräsung.');
  for(const [id,value] of Object.entries({biscuitLength:connectorLength,biscuitWidth:connectorWidth,biscuitThickness:connectorThickness,biscuitSlotLength:slotLength,biscuitSlotWidth:slotWidth,biscuitEdgeDepth:edgeDepth,biscuitMargin:margin}))edit(id,value);
  const BL=R('biscuitLength'),BW=R('biscuitWidth'),BT=R('biscuitThickness'),SL=R('biscuitSlotLength'),SW=R('biscuitSlotWidth'),ED=R('biscuitEdgeDepth'),BM=R('biscuitMargin'),FD=R('biscuitFaceDepth');
  derived('biscuitFaceDepth',A(S(BW,ED),2));
  guard('biscuitLengthFit',SL,'>=',BL,'Fräsung zu kurz.');
  guard('biscuitWidthFit',SW,'>=',BT,'Fräsung zu schmal.');
  guard('biscuitThicknessFit',SW,'<',T,'Fräsung durchbricht Brettfläche.');
  guard('biscuitEdgeFit',ED,'<',BW,'Flachdübel verschwindet in Kante.');
  guard('biscuitFaceFit',FD,'<',T,'Flächenfräsung durchbricht Brett.');
  guard('biscuitMarginFit',BM,'>=',D(SL,2),'Fräsung überschreitet Rand.');
  const usable=S(ID,M(2,BM)),step=count===1?0:D(usable,count-1);
  guard('biscuitUsableFit',ID,'>=',SL,'Fräsung passt nicht in Tiefe.');
  if(count>1)guard('biscuitSpacingFit',step,'>=',SL,'Fräsungen überschneiden sich.');
  guard('biscuitEdgeWidthFit',M(2,ED),'<=',IW,'Kantenfräsungen überschneiden sich.');
  guard('biscuitEdgeHeightFit',M(2,ED),'<=',IH,'Kantenfräsungen überschneiden sich.');
  const axes=['X','Y','Z'];
  const append=(p,id,axis,side,center,dep)=>{
   const uv=axes.map((_,i)=>i).filter(i=>i!==axes.indexOf(axis)),local=uv.map(i=>S(center[i],p.origin[i])),half=uv.map(i=>D(i===1?SL:SW,2));
   p.features=[...(p.features||[]),{id,kind:'biscuit-slot',axis,side,min:local.map((v,i)=>S(v,half[i])),max:local.map((v,i)=>A(v,half[i])),depth:dep}];
  };
  for(const c of connections.slice(0,4)){
   const a=parts.find(p=>p.id===c.a),b=parts.find(p=>p.id===c.b);
   const isTop=b.id==='top',left=a.id==='side-L',overlay=(isTop?l.top:l.bottom)==='overlay';
   const axis=overlay?'Z':'X',as=overlay?(isTop?'max':'min'):(left?'max':'min'),bs=as==='max'?'min':'max';
   for(let i=0;i<count;i++){
    const y=count===1?S(Z,D(ID,2)):S(S(Z,BM),M(i,step));
    const x=overlay?(left?D(T,2):S(W,D(T,2))):(left?T:S(W,T));
    const z=overlay?(isTop?S(H,T):T):(isTop?S(H,D(T,2)):D(T,2));
    append(a,c.id+'-b'+i+'a',axis,as,[x,y,z],overlay?ED:FD);
    append(b,c.id+'-b'+i+'b',axis,bs,[x,y,z],overlay?FD:ED);
   }
   c.method='Flachdübel '+name.trim()+' – in Kante einleimen; 2 mm Leimraum flächenseitig';
   c.notes='Fräsungen als rechteckige Hüllmaße; Werkzeugkontur und Herstellerfreigabe offen.';
  }
 }
 if(mitreSpec!==null){
  check(mitre,'Gehrungsverbinder benötigen KO-04.');
  const {type,toolWidth,embedA,embedB=embedA,minimumWeb,margin=20,count=2,toolLength=6,cutterRadius=null}=mitreSpec;
  check(['G-01','G-02','G-03','G-04','G-05','G-06'].includes(type),'Gehrungsverbinder wählen.');
  check([toolWidth,embedA,embedB,minimumWeb,margin,count,toolLength].every(v=>typeof v==='number'&&Number.isFinite(v)),'Gehrungsmaße ungültig.');
  for(const [id,value] of Object.entries({mitreToolWidth:toolWidth,mitreEmbedA:embedA,mitreEmbedB:embedB,mitreMinimumWeb:minimumWeb,mitreMargin:margin,mitreCount:count,mitreToolLength:toolLength}))edit(id,value);
  if(cutterRadius!==null){check(type==='G-02'&&Number.isFinite(cutterRadius)&&cutterRadius>0,'Fräserradius ungültig.');edit('mitreCutterRadius',cutterRadius);}
  for(const c of connections.slice(0,4)){
   c.method='Gehrung '+type+' – Werkzeughülle';
   c.mitre={type,toolWidth:R('mitreToolWidth'),embedA:R('mitreEmbedA'),embedB:R('mitreEmbedB'),minimumWeb:R('mitreMinimumWeb'),margin:R('mitreMargin'),count:R('mitreCount'),toolLength:R('mitreToolLength'),...(cutterRadius===null?{}:{cutterRadius:R('mitreCutterRadius')})};
  }
 }
 if(interior!==null){
  // Partition positions are measured from the inner left face to the left face of the partition.
  // Shelves refer to named boundaries, not independent absolute lengths.
  const {partitions=[],shelves=[]}=interior;
  check(Array.isArray(partitions)&&partitions.length<=12&&Array.isArray(shelves)&&shelves.length<=40,'Innenaufteilung zu umfangreich oder ungültig.');
  const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
  const nonnegative=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
  const validId=id=>typeof id==='string'&&/^[a-zA-Z][a-zA-Z0-9-]{0,30}$/.test(id)&&!['left','right'].includes(id);
  const fields=(id,values)=>{const refs={};for(const [key,value] of Object.entries(values)){const name='interior-'+id+'-'+key;edit(name,value);refs[key]=R(name);}return refs;};
  const boundaries=new Map([['left',{id:'side-L',left:0,right:T,base:T,top:S(H,T),front:Z,rear:interiorRear}],['right',{id:'side-R',left:S(W,T),right:W,base:T,top:S(H,T),front:Z,rear:interiorRear}]]);
  const ids=new Set();
  const assign=(spec)=>{if(spec===undefined)return;check(spec&&typeof spec==='object'&&!Array.isArray(spec)&&['IV-01','IV-02','IV-03','IV-04','IV-05','IV-06'].includes(spec.type),'Innenverbindung ungültig.');const {type,...options}=spec;const c=connections.at(-1);c.method=type+' – Anschlussplanung';c.interiorJoint={type,spec:options};};
  for(const p of partitions){
   check(p&&validId(p.id)&&!ids.has(p.id)&&['full','top'].includes(p.kind),'Mittelwand/Stummelseite ungültig oder doppelt.');
   ids.add(p.id);
   const {position,thickness:pt=thickness,frontInset=0,rearInset=0,height}=p;
   check(nonnegative(position)&&positive(pt)&&nonnegative(frontInset)&&nonnegative(rearInset)&&(p.kind==='full'||positive(height)),'Innenwandmaße ungültig.');
   const a=fields(p.id,{position,thickness:pt,frontInset,rearInset,...(p.kind==='full'?{}:{height})});
   const x=A(T,a.position),y=A(interiorRear,a.rearInset),d=S(S(ID,a.frontInset),a.rearInset),h=p.kind==='full'?IH:a.height,z=p.kind==='top'?S(S(H,T),h):T;
   guard('int-'+p.id+'-left',a.position,'>',0,'Innenwand liegt an linker Korpusseite.');
   guard('int-'+p.id+'-right',A(a.position,a.thickness),'<',IW,'Innenwand liegt außerhalb der lichten Breite.');
   guard('int-'+p.id+'-depth',d,'>',0,'Innenwandtiefe ungültig.');
   if(p.kind!=='full')guard('int-'+p.id+'-height',h,'<',IH,'Stummelseite muss verkürzt sein.');
   const id='interior-'+p.id;
   parts.push(part(id,p.kind==='full'?'Mittelwand '+p.id:'Stummelseite '+p.id,[x,y,z],[a.thickness,d,h],'Z','X'));
   boundaries.set(p.id,{id,left:x,right:A(x,a.thickness),base:z,top:A(z,h),front:S(Z,a.frontInset),rear:y});
   connect(id,'top','Innenwandanschluss – Befestigung offen');assign(p.topJoint);
   if(p.kind!=='top'){connect(id,'bottom','Innenwandanschluss – Befestigung offen');assign(p.bottomJoint);}else check(p.bottomJoint===undefined,'Stummelseite hat keinen Unterbodenanschluss.');
  }
  for(const s of shelves){
   check(s&&validId(s.id)&&!ids.has(s.id)&&boundaries.has(s.left)&&boundaries.has(s.right)&&s.left!=='right'&&s.right!=='left'&&s.left!==s.right&&['fixed','adjustable'].includes(s.kind),'Fachboden oder Begrenzung ungültig.');
   ids.add(s.id);
   const {height,thickness:st=thickness,frontInset=0,rearInset=0,clearance=0}=s;
   check(nonnegative(height)&&positive(st)&&nonnegative(frontInset)&&nonnegative(rearInset)&&nonnegative(clearance),'Fachbodenmaße ungültig.');
   check(s.kind!=='fixed'||clearance===0,'Fester Boden ohne seitliche Einbauluft im Grundmodell.');
   const a=fields(s.id,{height,thickness:st,frontInset,rearInset,clearance}),l=boundaries.get(s.left),r=boundaries.get(s.right);
   const x=A(l.right,a.clearance),w=S(S(r.left,l.right),M(2,a.clearance)),z=A(T,a.height),y=A(interiorRear,a.rearInset),d=S(S(ID,a.frontInset),a.rearInset);
   guard('int-'+s.id+'-width',w,'>',0,'Fachbodenbreite ungültig.');
   guard('int-'+s.id+'-depth',d,'>',0,'Fachbodentiefe ungültig.');
   guard('int-'+s.id+'-low',z,'>',T,'Fachboden liegt auf Unterboden.');
   guard('int-'+s.id+'-high',A(z,a.thickness),'<',S(H,T),'Fachboden liegt am Oberboden.');
   for(const [suffix,b] of [['L',l],['R',r]]){
    guard('int-'+s.id+'-'+suffix+'-low',z,'>=',b.base,'Fachboden liegt unterhalb seiner Auflage.');
    guard('int-'+s.id+'-'+suffix+'-high',A(z,a.thickness),'<=',b.top,'Fachboden liegt oberhalb seiner Auflage.');
    guard('int-'+s.id+'-'+suffix+'-rear',y,'>=',b.rear,'Fachboden ragt hinter die Auflage.');
    guard('int-'+s.id+'-'+suffix+'-front',A(y,d),'<=',b.front,'Fachboden ragt vor die Auflage.');
   }
   const id='interior-'+s.id;
   parts.push(part(id,(s.kind==='fixed'?'Konstruktionsboden ':'Verstellbarer Fachboden ')+s.id,[x,y,z],[w,d,a.thickness],'X','Z'));
   check(s.kind==='fixed'||s.leftJoint===undefined&&s.rightJoint===undefined,'Verstellbarer Fachboden benötigt Fachbodenträger.');
   connect(id,l.id,s.kind==='fixed'?'Fester Anschluss – Verbindung offen':'Fachbodenträger – Beschlag offen');assign(s.leftJoint);
   connect(id,r.id,s.kind==='fixed'?'Fester Anschluss – Verbindung offen':'Fachbodenträger – Beschlag offen');assign(s.rightJoint);
  }
 }
 let bayWidth=IW;
 if(divider!=='none'){
  derived('bayWidth',D(S(IW,T),2));bayWidth=R('bayWidth');guard('bayWidthPositive',bayWidth,'>',0,'Mittelwand passt nicht.');
  if(divider==='full'){
   parts.push(part('divider','Mittelwand',[A(T,bayWidth),interiorRear,T],[T,ID,IH],'Z','X'));connect('divider','top','Anschluss offen');connect('divider','bottom','Anschluss offen');
  }else{
   parameters.push({id:'stubHeight',expr:stubHeight,editable:true},{id:'stubDepth',expr:stubDepth,editable:true});
   const SH=R('stubHeight'),SD=R('stubDepth');
   guard('stubHeightFit',SH,'<',IH,'Stummelseite muss verkürzt sein.');guard('stubDepthFit',SD,'<=',ID,'Stummelseite zu tief.');
   parts.push(part('stub','Stummelseite am Oberboden',[A(T,bayWidth),S(Z,SD),S(S(H,T),SH)],[T,SD,SH],'Z','X'));connect('stub','top','Befestigung am Oberboden – Details offen');
  }
 }
 if(shelfCount){
  derived('bayHeight',D(S(IH,M(shelfCount,T)),shelfCount+1));const BH=R('bayHeight');
  guard('bayHeightPositive',BH,'>',0,'Fachböden passen nicht in die Höhe.');
  for(let i=1;i<=shelfCount;i++){
   const h=A(T,A(M(i,BH),M(i-1,T)));
   for(const [suffix,x,left,right] of divider==='full'?[['L',T,'side-L','divider'],['R',A(A(T,bayWidth),T),'divider','side-R']]:[['',T,'side-L','side-R']]){
    const id='shelf-'+i+suffix;parts.push(part(id,'Fachboden '+i+(suffix?' '+suffix:''),[x,interiorRear,h],[bayWidth,ID,T],'X','Z'));connect(id,left,'Fachbodenauflage offen');connect(id,right,'Fachbodenauflage offen');
   }
  }
 }
 const project={schema:1,id:'classical-carcass',revision:0,title:l.name,parameters,materials:[{id:'caseMaterial',name:material.trim(),kind:materialKind},...(backMode==='none'?[]:[{id:'backMaterial',name:backMaterial.trim(),kind:'panel'}])],groups:[{id:'case',name:'Korpus'}],parts,connections,guards,notes:'Grundkorpus ohne Fronten und Unterbau. Rückwandmaße mit gewählter Einbauluft; Fachbodenauflagen und Verbindungen vor Fertigung prüfen.'};
 const result=evaluateModel(project);check(!result.overlaps.some(x=>x.kind==='solidBoxOverlap'),'Unzulässige Bauteilüberschneidung.');
 return {project,result};
}
export function resizeClassicalCarcass(project,changes){
 check(project?.id==='classical-carcass','Kein klassischer Grundkorpus.');
 check(changes&&Object.keys(changes).length>0&&Object.entries(changes).every(([k,v])=>(['width','height','depth','thickness','stubHeight','stubDepth','backThickness','backGrooveDepth','backGrooveWidth','backRearLip','backFitClearance','dowelDiameter','dowelLength','dowelMargin','biscuitLength','biscuitWidth','biscuitThickness','biscuitSlotLength','biscuitSlotWidth','biscuitEdgeDepth','biscuitMargin','mitreToolWidth','mitreEmbedA','mitreEmbedB','mitreMinimumWeb','mitreMargin','mitreCount','mitreToolLength','mitreCutterRadius','cornerRebateDepth','dovetailSlope'].includes(k)||/^interior-[a-zA-Z][a-zA-Z0-9-]{0,30}-(position|thickness|frontInset|rearInset|height|clearance)$/.test(k))&&typeof v==='number'&&Number.isFinite(v)&&(['backFitClearance','mitreMargin'].includes(k)||/^interior-.*-(position|frontInset|rearInset|height|clearance)$/.test(k)?v>=0:v>0)&&v<=5000),'Ungültige Maßänderung.');
 return apply(project,{baseRevision:project.revision,operations:Object.entries(changes).map(([id,value])=>({op:'setParameter',id,value}))});
}
