import {decorColors} from './preview-decor.mjs?v=bauhaus-dekore';

// The case datum remains x=0..width, z=0..height. Setback is measured
// from the foremost finished door, drawer front or case face, not handles.
export const fasciaPositions=Object.freeze({
 left:'Seitenblende links',right:'Seitenblende rechts',top:'Obere Blende'
});
export const fasciaMounting=Object.freeze({
 '':'Noch festlegen',cleat:'Hinterlegte Befestigungsleiste',blocks:'Befestigungsklötze',clips:'Demontierbare Beschläge'
});
export function fasciaDefaults(position,thickness=19){
 return {size:position==='top'?60:50,thickness,setback:0,material:'',previewDecor:'',mounting:''};
}
export function fasciaOverlap(a,b){
 return !!a?.max&&!!b?.max&&a.origin.every((v,i)=>Math.min(a.max[i],b.max[i])-Math.max(v,b.origin[i])>1e-6);
}
export function cabinetFascias(input,result={}){
 const chosen=input.fascias;
 if(chosen==null)return {parts:[],leftWidth:0,rightWidth:0,topHeight:0,frontY:input.depth};
 if(typeof chosen!=='object'||Array.isArray(chosen)||Object.keys(chosen).some(k=>!Object.hasOwn(fasciaPositions,k)))
  throw Error('Blendenposition prüfen.');
 const settings={};
 const frontY=Math.max(input.depth,...(result.doors??[]).map(d=>d.yFront),result.door?.yFront??0,result.drawer?.yFront??0);
 for(const [position,name] of Object.entries(fasciaPositions)){
  if(chosen[position]==null)continue;
  const raw=chosen[position];
  if(typeof raw!=='object'||Array.isArray(raw))throw Error(name+': Eingaben prüfen.');
  const p={...fasciaDefaults(position,input.thickness),...raw};
  if(![p.size,p.thickness].every(n=>Number.isFinite(n)&&n>0&&n<=10000)||
   !Number.isFinite(p.setback)||p.setback<0||p.thickness+p.setback>frontY)
   throw Error(name+': Abmessungen und Rücksprung prüfen (Blende muss vor der Korpusrückkante liegen).');
  if(typeof p.material!=='string'||p.material.length>120||!Object.hasOwn(fasciaMounting,p.mounting)||
   p.previewDecor&&!Object.hasOwn(decorColors,p.previewDecor))throw Error(name+': Werkstoff, Dekor oder Befestigungsart prüfen.');
  settings[position]=p;
 }
 const leftWidth=settings.left?.size??0,rightWidth=settings.right?.size??0,topHeight=settings.top?.size??0;
 const parts=Object.entries(settings).map(([position,p])=>{
  const side=position!=='top',w=side?p.size:input.width+leftWidth+rightWidth,h=side?input.height:p.size,d=p.thickness;
  const x=position==='right'?input.width:-leftWidth,z=side?0:input.height,y=frontY-p.setback-d;
  const origin=[x,y,z],size=[w,d,h],material=p.material.trim()||input.material;
  const part={id:'fascia-'+position,name:fasciaPositions[position],position,origin,size,max:origin.map((v,i)=>v+size[i]),
   material,previewMaterial:material,previewDecor:p.previewDecor||(!p.material?input.previewDecor:null),
   setback:p.setback,mounting:p.mounting,solid:{axis:'Y',uvAxes:['X','Z'],layers:[{low:0,high:d,cells:[[[0,0],[w,0],[w,h],[0,h]]]}]}};
  if(result.worktop&&fasciaOverlap(part,result.worktop.part))
   throw Error(part.name+' überschneidet die Arbeitsplatte. Blende oder Platte passend anordnen.');
  if((result.handles??[]).some(handle=>handle.parts.some(h=>fasciaOverlap(part,h))))
   throw Error(part.name+' überschneidet einen Griff. Rücksprung und Griffposition prüfen.');
  if([...(result.doors??[]).map(door=>door.part),result.drawer?.parts?.find(p=>p.id==='drawer-face')].some(other=>fasciaOverlap(part,other)))
   throw Error(part.name+' überschneidet eine Front. Maße und Rücksprung prüfen.');
  return part;
 });
 return {parts,leftWidth,rightWidth,topHeight,frontY,settings};
}
export function fasciaStockCuts(fascias){
 return (fascias?.parts??[]).map(part=>{
  const [w,d,h]=part.size,vertical=part.position!=='top';
  return {id:part.id,name:part.name,material:part.material,dimensions:vertical?[h,w,d]:[w,h,d],
   axes:vertical?'ZXY':'XZY',order:'L × B × D'};
 });
}
