import {groupCuts} from './cut-list.mjs?v=traeger-beschichtung';
import {decorNames} from './preview-decor.mjs?v=bauhaus-dekore';
import {cabinetPlinth,cabinetPlinthParts,cabinetPlinthDefaults} from './cabinet-plinth.mjs?v=massstabsreihe';
import {cabinetWorktop,worktopDefaults} from './cabinet-worktop.mjs';
import {fasciaOverlap} from './cabinet-fascia.mjs?v=blenden-1';

export const assemblyDefaults={units:[],plinth:null,worktop:null};
export {cabinetPlinthDefaults,worktopDefaults};

const shift=(point,delta)=>point.map((v,i)=>v+delta[i]);
function place(part,delta,prefix){
 const copy={...part,id:prefix+part.id,origin:shift(part.origin,delta)};
 if(part.max)copy.max=shift(part.max,delta);
 if(part.solid?.extensions?.length)copy.solid={...part.solid,
  extensions:part.solid.extensions.map(e=>({...e,origin:shift(e.origin,delta)}))};
 return copy;
}

const plinthCuts=p=>p?.model.parts.map(part=>({name:part.name,quantity:part.quantity,
 dimensions:[part.length,part.width,part.thickness],material:part.material}))??[];
const worktopCut=(w,name='Arbeitsplatte')=>({name,dimensions:[w.width,w.depth,w.thickness],material:w.material});

function plateRanges(settings){
 const units=settings.units;
 const standing=units.map((unit,i)=>unit.input.cabinetKind==='hanging'?-1:i).filter(i=>i>=0);
 if(settings.worktop){
  if(!standing.length)throw Error('Eine gemeinsame Arbeitsplatte benötigt mindestens einen stehenden Korpus.');
  return [{first:standing[0],last:standing.at(-1),settings:settings.worktop,name:'Arbeitsplatte'}];
 }
 const used=new Set();
 return (settings.worktops??[]).map((plate,i)=>{
  const left=units.findIndex(unit=>unit.id===plate.from),right=units.findIndex(unit=>unit.id===plate.to);
  if(left<0||right<0)throw Error('Arbeitsplatte '+(i+1)+' · Ersten und letzten Korpus wählen.');
  const first=Math.min(left,right),last=Math.max(left,right);
  if(units[first].input.cabinetKind==='hanging'||units[last].input.cabinetKind==='hanging')
   throw Error('Arbeitsplatte '+(i+1)+' · Ersten und letzten stehenden Korpus wählen.');
  for(let j=first;j<=last;j++){
   if(used.has(j))throw Error('Korpus '+(j+1)+' ist bereits einer Arbeitsplatte zugeordnet.');
   used.add(j);
  }
  return {first,last,settings:plate,name:'Arbeitsplatte '+(i+1)+' · '+(first===last?'Korpus '+(first+1):'Korpusse '+(first+1)+'–'+(last+1))};
 });
}

const overlaps=(a,b)=>a.origin.every((v,i)=>Math.min(a.max[i],b.max[i])-Math.max(v,b.origin[i])>0.001);

export function suggestedHangingAnchor(units){
 const standing=units.filter(unit=>unit.input.cabinetKind!=='hanging');
 if(standing.length<2)return null;
 const tallest=standing.reduce((best,unit,index)=>
  unit.input.height>standing[best].input.height?index:best,0);
 if(standing[tallest].input.height-Math.max(...standing.filter((_,i)=>i!==tallest).map(unit=>unit.input.height))<200)
  return null;
 const occupied=new Set(units.filter(unit=>unit.input.cabinetKind==='hanging'&&unit.aboveUnitId).map(unit=>unit.aboveUnitId));
 return [...standing.slice(tallest+1),...standing.slice(0,tallest)]
  .find(unit=>!occupied.has(unit.id))?.id??null;
}

export function cabinetAssembly(settings,confirmCabinet){
 if(!settings.units.length)throw Error('Füge einen gespeicherten Korpus hinzu.');
 const ranges=plateRanges(settings);
 let width=0;
 const parts=[],modules=[],plates=[];
 const positions=new Map();
 const prepared=settings.units.map((unit,i)=>{
  const gap=unit.aboveUnitId?0:i?unit.gap:0;
  const input={...unit.input};
  if(settings.plinth)delete input.plinth;
  if(input.cabinetKind!=='hanging'&&ranges.some(range=>i>=range.first&&i<=range.last))delete input.worktop;
  if(input.cabinetKind==='hanging'&&(!Number.isFinite(input.mountingHeight)||input.mountingHeight<0))
   throw Error('Korpus '+(i+1)+' · Montagehöhe bis zur Oberkante ab fertigem Fußboden eingeben.');
  if(input.cabinetKind==='hanging'&&input.mountingHeight<input.height)
   throw Error('Korpus '+(i+1)+' · Die Montagehöhe der Oberkante muss mindestens der Korpushöhe entsprechen.');
  const {result}=confirmCabinet(input);
  const localPlinth=cabinetPlinth(input);
  const base=input.cabinetKind==='hanging'?input.mountingHeight-input.height:settings.plinth?.height??localPlinth?.model.p.height??0;
  const front=Math.max(input.depth,result.door?.yFront??0,result.drawer?.yFront??0);
  return {unit,input,result,localPlinth,base,front,gap};
 });
 // Reserve the exterior side strips before placing the structural case. The
 // optional user gap remains an additional free space after the outer strips.
 for(const {unit,input,result,gap} of prepared){
  if(input.cabinetKind==='hanging'&&unit.aboveUnitId)continue;
  if(!Number.isFinite(gap)||gap<0)throw Error('Der Abstand vor einem Korpus muss mindestens 0 mm betragen.');
  const x=width+gap+(result.fascias?.leftWidth??0);
  positions.set(unit,x);
  width=x+input.width+(result.fascias?.rightWidth??0);
 }
 const standing=prepared.filter(item=>item.input.cabinetKind!=='hanging');
 const wallY=Math.min(...(standing.length?standing:prepared).map(item=>-item.front));
 for(const [i,{unit,input,result,localPlinth,base,front,gap}] of prepared.entries()){
  const target=unit.aboveUnitId&&settings.units.find(other=>other.id===unit.aboveUnitId);
  if(unit.aboveUnitId&&(!target||target.input.cabinetKind==='hanging'))
   throw Error('Korpus '+(i+1)+' · Für die Position einen stehenden Korpus wählen.');
  const rear=input.cabinetKind==='hanging'?wallY:-front;
  const x=positions.get(target||unit);
  parts.push(...result.parts.map(p=>place(p,[x,rear,base],(i+1)+'-')));
  if(result.worktop)plates.push({part:place(result.worktop.part,[x,rear,base],(i+1)+'-'),
   first:i,last:i,name:'Arbeitsplatte · Korpus '+(i+1)});
  modules.push({id:unit.id,title:unit.title,x,gap,width:input.width,base,top:base+input.height,fascias:result.fascias,mountingHeight:input.cabinetKind==='hanging'?input.mountingHeight:null,front:input.depth+rear,finishedFront:front+rear,
   rear,bearingRear:rear+(input.backMode==='applied'?input.backThickness:0),material:input.material,parts:result.parts,frontY:front,plinth:localPlinth,worktop:result.worktop,
   edgeBanding:result.edgeBanding,cuts:result.stockCuts.map(cut=>cut.hand?{...cut,name:cut.name+' · '+cut.hand}:cut)});
 }
 const cuts=[],purchased=modules.flatMap(module=>module.plinth?.model.purchased??[]);
 const deepest=Math.min(...modules.map(m=>m.rear));
 if(settings.plinth){
  const standing=modules.filter(module=>module.mountingHeight==null);
  if(!standing.length)throw Error('Ein gemeinsamer Sockel benötigt mindestens einen stehenden Korpus.');
  const left=Math.min(...standing.map(m=>m.x)),right=Math.max(...standing.map(m=>m.x+m.width));
  const front=Math.min(...standing.map(m=>m.front)),rear=Math.max(...standing.map(m=>m.bearingRear));
  const plinth=cabinetPlinth({cabinetKind:'standing',width:right-left,depth:front-rear,height:Math.max(...standing.map(m=>m.top))-settings.plinth.height,
   material:settings.plinth.material||standing[0].material,plinth:settings.plinth});
  parts.push(...cabinetPlinthParts(plinth).map(p=>place({...p,previewMaterial:settings.plinth.material||standing[0].material,previewDecor:settings.plinth.previewDecor},[left,rear,settings.plinth.height],'group-')));
  purchased.push(...plinth.model.purchased);
  cuts.push(...plinthCuts(plinth).map(cut=>({...cut,decor:decorNames[settings.plinth.previewDecor]??''})));
 }
 for(const range of ranges){
  const support=modules.slice(range.first,range.last+1).filter(module=>module.mountingHeight==null);
  const left=support.reduce((a,b)=>a.x<b.x?a:b),right=support.reduce((a,b)=>a.x+a.width>b.x+b.width?a:b);
  const height=Math.max(...support.map(m=>m.top));
  if(support.some(m=>height-m.top>0.001))throw Error(range.name+' · Die zugehörigen Korpusoberkanten müssen auf gleicher Höhe liegen.');
  const rear=Math.min(...support.map(m=>m.rear));
  const plate=cabinetWorktop({width:right.x+right.width-left.x,depth:-rear,height,material:left.material,worktop:range.settings});
  const part=place(plate.part,[left.x,rear,0],'group-'+range.first+'-');
  parts.push(part);
  cuts.push({...worktopCut(plate,range.name),decor:decorNames[range.settings.previewDecor]??''});
  plates.push({part,first:range.first,last:range.last,name:range.name});
 }
 for(const [index,plate] of plates.entries()){
  for(const [i,module] of modules.entries()){
   if(i>=plate.first&&i<=plate.last&&module.mountingHeight==null)continue;
   const body={origin:[module.x,module.rear,module.base],max:[module.x+module.width,module.finishedFront,module.top]};
   const handles=module.parts.filter(part=>part.max&&part.id.startsWith('handle-'))
    .map(part=>place(part,[module.x,module.rear,module.base],''));
   if(overlaps(plate.part,body)||handles.some(part=>overlaps(plate.part,part))){
    throw Error(plate.name+' überschneidet Korpus '+(i+1)+'. Seitlichen Überstand oder Abstand prüfen.');
   }
  }
  if(plates.slice(0,index).some(other=>overlaps(plate.part,other.part))){
   throw Error(plate.name+' überschneidet eine andere Arbeitsplatte. Überstände oder Abstände prüfen.');
  }
 }
 for(let i=0;i<modules.length;i++)for(let j=0;j<i;j++){
  const a=modules[i],b=modules[j];
  if(a.x<b.x+b.width-.001&&b.x<a.x+a.width-.001&&a.base<b.top-.001&&b.base<a.top-.001)
   throw Error('Korpus '+(i+1)+' überschneidet Korpus '+(j+1)+'. Montagehöhe oder Position prüfen.');
 }
 const placedFascias=modules.flatMap((m,i)=>(m.fascias?.parts??[]).map(part=>({part:place(part,[m.x,m.rear,m.base],(i+1)+'-'),i})));
 for(const [index,{part,i}] of placedFascias.entries()){
  for(const [j,module] of modules.entries()){
   if(j===i)continue;
   const body={origin:[module.x,module.rear,module.base],max:[module.x+module.width,module.finishedFront,module.top]};
   const handles=module.parts.filter(p=>p.max&&p.id.startsWith('handle-')).map(p=>place(p,[module.x,module.rear,module.base],''));
   if(fasciaOverlap(part,body)||handles.some(h=>fasciaOverlap(part,h)))
    throw Error('Korpus '+(i+1)+' · '+part.name+' überschneidet Korpus '+(j+1)+'. Position oder Abstand prüfen.');
  }
  if(placedFascias.slice(0,index).some(other=>fasciaOverlap(part,other.part)))
   throw Error('Korpus '+(i+1)+' · '+part.name+' überschneidet eine andere Blende. Position prüfen.');
  if(plates.some(plate=>fasciaOverlap(part,plate.part)))
   throw Error('Korpus '+(i+1)+' · '+part.name+' überschneidet eine Arbeitsplatte.');
 }
 const height=Math.max(...modules.map(m=>m.top),...plates.map(plate=>plate.part.max[2]),...placedFascias.map(f=>f.part.max[2]));
 const minX=Math.min(0,...plates.map(plate=>plate.part.origin[0]),...placedFascias.map(f=>f.part.origin[0]));
 const maxX=Math.max(width,...modules.map(m=>m.x+m.width),...plates.map(plate=>plate.part.max[0]),...placedFascias.map(f=>f.part.max[0]));
 const minY=Math.min(deepest,...plates.map(plate=>plate.part.origin[1]));
 const maxY=Math.max(...modules.map(m=>m.finishedFront),...plates.map(plate=>plate.part.max[1]),...modules.flatMap(m=>
  m.parts.filter(p=>p.max&&p.id.startsWith('handle-')).map(p=>p.max[1]+m.rear)));
 const readyCuts=[...modules.flatMap(module=>module.cuts.filter(cut=>cut.dimensions)),...cuts];
 return {parts,modules,cuts,purchased,groupedCuts:groupCuts(readyCuts),width,height,minX,maxY,wallY,extentWidth:maxX-minX,extentDepth:maxY-minY};
}
