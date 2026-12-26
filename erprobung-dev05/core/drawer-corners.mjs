// Nominal open drawer joints. All four walls share complementary, exact
// cross sections; the floor seat and guide voids are cut after the joint.
import {evaluateModel} from './kernel.mjs?v=linienregeln';
import {zinkenTeilung,oddZinkenCount} from './zinken-teilung.mjs';
import {dovetailRoles} from './dovetail-roles.mjs?v=formschluss';

export const drawerCornerOptions=Object.freeze({
 dowel:'Gedübelt (bisherige Bauweise)',finger:'Offene Fingerzinken',dovetail:'Offene Schwalbenschwanzzinken'
});
export const drawerZinkenMethods=corner=>corner==='finger'
 ?[['hand','Von Hand'],['tableSaw','Tischkreissäge'],['router','Oberfräse']]
 :corner==='dovetail'?[['hand','Von Hand'],['router','Oberfräse']]:[];
const check=(x,m)=>{if(!x)throw Error(m)};
const r=x=>Math.round(x*1000)/1000;
const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
function division(settings,span,t){
 const kind=settings.corner,method=settings.zinkenMethod,skew=kind==='dovetail';
 check(drawerZinkenMethods(kind).some(([m])=>m===method),'Bitte die Fertigungsart der Schubkastenzinken wählen.');
 const rounding=settings.zinkenRound??'nearest';
 check(['nearest','lower','upper'].includes(rounding),'Teilzahl der Schubkastenzinken: Rundungsrichtung wählen.');
 let count=settings.zinkenCount??oddZinkenCount(span/t,rounding);
 if(!skew&&method==='router'){
  const e=settings.fingerRouterWidth;
  check(Number.isFinite(e)&&e>0,'Nutfräserbreite e in mm eingeben.');
  count=Math.round(span/e);
  check(Math.abs(span-count*e)<0.001,'Die zu zinkende Höhe muss ohne Rest durch die Nutfräserbreite e teilbar sein.');
 }
 check(Number.isInteger(count)&&count>=3&&count<=79&&count%2===1,'Eine ungerade Teilzahl zwischen 3 und 79 eingeben.');
 const slope=settings.dovetailSlope??7;
 check(!skew||Number.isFinite(slope)&&slope>0,'Flankenneigung 1 : n eingeben.');
 const pitch=span/count,shift=skew?t/(2*slope):0;
 check(pitch-2*shift>0.01,'Schwalben oder Zinken werden an der schmalen Flanke zu schmal.');
 const strips=zinkenTeilung(span,count,skew?shift:null).map(q=>({outer:q.outer.map(r),inner:q.inner.map(r)}));
 const tailRole=skew?dovetailRoles({kind:'drawer'}).tails:settings.fingerStart??'ends';
 check(skew||['sides','ends'].includes(tailRole),'Erstes Fingerfeld: Seitenteile oder Vorder-/Hinterstück wählen.');
 const sideFirst=!skew&&tailRole==='sides';
 const sides=strips.filter((_,i)=>(i%2===0)===sideFirst),ends=strips.filter((_,i)=>(i%2===0)!==sideFirst);
 return {kind,method,count,pitch,span,thickness:t,pins:ends,tails:sides,
  inputs:{tailSlope:slope},roles:{tails:'sides',pins:'ends'},sideFirst,
  partNames:{pins:'Vorder-/Hinterstück',tails:'Schubkastenseite'},strengthVerified:false};
}

export function drawerCornerWalls(settings,{width,depth,height,thickness,bottomInset,bottomThickness,rebate,guide,origin,material}){
 check(Object.hasOwn(drawerCornerOptions,settings.corner),'Unbekannte Schubkasten-Eckverbindung.');
 if(settings.corner==='dowel')return null;
 const W=r(width),D=r(depth),H=r(height),T=r(thickness),I=r(bottomInset),B=r(bottomThickness),R=r(rebate);
 check(W>2*T&&D>2*T&&H>I+B,'Schubkastenmaße lassen keine gezinkte Ecke zu.');
 const joint=division(settings,r(H-I),T);
 const underfloor=guide.kind==='underfloor';
 // Full blank lengths include the teeth. With underfloor slides the
 // joint starts at the front piece's lower edge, above the guide recess.
 const wall=(id,name,x,y,z,size,side)=>({id:'drawer-'+id,name,origin:[x,y,z],size,shape:'box',grain:side?'Y':'X',
  thicknessAxis:side?'X':'Y',extrusionAxis:'X',group:'drawer',material:'wood',features:[]});
 const walls=[
  wall('left','Schubkastenseite links',0,0,0,[T,D,H],true),
  wall('right','Schubkastenseite rechts',r(W-T),0,0,[T,D,H],true),
  wall('back','Hinterstück',0,0,0,[W,T,H],false),
  wall('front','Vorderstück',0,r(D-T),I,[W,T,r(H-I)],false)
 ];
 // Trim a common solid void on every affected wall. Polygon cuts are
 // perpendicular to X, so inclined tooth flanks are true planes, not steps.
 const cut=(p,id,poly,lo,hi)=>{
  const [x,y,z]=p.origin;
  const start=r(lo-x),end=r(hi-x);
  if(end-start<=0.0001)return;
  p.features.push({id,kind:'polygon-cut',polygon:poly.map(([a,b])=>[r(a-y),r(b-z)]),start,end});
 };
 const boxVoid=(p,id,lo,hi)=>{
  const a=lo.map((v,i)=>r(Math.max(v,p.origin[i]))),b=hi.map((v,i)=>r(Math.min(v,p.origin[i]+p.size[i])));
  if(a.some((v,i)=>b[i]-v<=0.0001))return;
  cut(p,id,rect(a[1],a[2],b[1],b[2]),a[0],b[0]);
 };
 for(const [which,y,sign,end] of [['back',0,1,walls[2]],['front',D,-1,walls[3]]]){
  const polygon=({outer:[a,b],inner:[c,d]})=>[[y,I+a],[y+sign*T,I+c],[y+sign*T,I+d],[y,I+b]];
  // Remove pin-shaped volumes from the side; remove tail-shaped volumes
  // from both ends of each cross piece. The same boundary coordinates
  // are used on both pieces, including the mirrored rear/front joints.
  for(const [index,strip] of joint.pins.entries())for(const p of walls.slice(0,2))
   cut(p,'pin-clear-'+which+'-'+index,polygon(strip),p.origin[0],p.origin[0]+T);
  for(const [index,strip] of joint.tails.entries()){
   cut(end,'tail-clear-left-'+index,polygon(strip),0,T);
   cut(end,'tail-clear-right-'+index,polygon(strip),W-T,W);
  }
 }
 if(underfloor){
  // Existing TANDEM layout: rear lower piece is clear by 33 mm inside
  // each side; the front piece begins at the raised floor underside.
  check(W-2*T>66,'Die lichte Schubkastenweite reicht für die TANDEM-Aussparungen nicht aus.');
  boxVoid(walls[2],'runner-notch-left',[0,0,0],[T+33,T,I]);
  boxVoid(walls[2],'runner-notch-right',[W-T-33,0,0],[W,T,I]);
 }
 for(const p of walls){
  boxVoid(p,'floor-rebate',[T-R,T-R,I],[W-T+R,D-T+R,I+B]);
  if(guide.groove){
   const g=guide.groove;
   boxVoid(p,'guide-groove-left',[0,0,g.bottom],[g.depth,D,g.bottom+g.height]);
   boxVoid(p,'guide-groove-right',[W-g.depth,0,g.bottom],[W,D,g.bottom+g.height]);
  }
 }
 const {parts}=evaluateModel({schema:1,id:'drawer-joint',revision:0,parameters:[],
  materials:[{id:'wood',name:material,kind:'technicalWood'}],groups:[{id:'drawer',name:'Schubkasten'}],
  parts:walls,connections:[]});
 return {joint:{...joint,bottomInset:I},walls:parts.map(p=>{
  const o=p.origin.map((v,i)=>v+origin[i]);
  return {...p,origin:o,max:o.map((v,i)=>v+p.size[i]),material,previewColor:[200,172,129]};
 })};
}
