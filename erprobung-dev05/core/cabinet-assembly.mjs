import {cabinetPlinth,cabinetPlinthParts,cabinetPlinthDefaults} from './cabinet-plinth.mjs?v=linienregeln';
import {cabinetWorktop,worktopDefaults} from './cabinet-worktop.mjs';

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
 dimensions:[part.length,part.width,part.thickness],material:part.material,
 match:[part.note,part.name==='Positionierungsklotz'?null:p.model.joints]}))??[];
const worktopCut=(w,name='Arbeitsplatte')=>({name,groupName:'Arbeitsplatte',dimensions:[w.width,w.depth,w.thickness],material:w.material});

const mm=value=>Number(value.toFixed(3));
const boardId=id=>({left:'side-L',right:'side-R'})[id]??'interior-'+id;
const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
function cabinetCuts(result,input){
 const parts=new Map(result.parts.map(part=>[part.id,part]));
 const doors=result.doors??(result.door?[result.door]:[]);
 const drawer=result.drawer;
 const complex=input.mitreSpec||result.connectionChecks?.some(check=>check.kind==='interior');
 // Keep planning-only operations together only when their original construction agrees.
 const construction=complex?Object.fromEntries(Object.entries(input).filter(([key])=>
  !['door','drawer','handles','worktop','plinth'].includes(key))):null;
 const handleMatch=front=>result.handles?.filter(handle=>handle.front===front).map(handle=>
  [handle.diameter,handle.holes.map(([x,z])=>[mm(x-front.outer[0]),mm(z-front.outer[2])])]);
 return [
  ...result.cutlist.map(cut=>{
   const part=parts.get(cut.id);
   const plates=doors.filter(door=>boardId(door.opening[door.settings.hingeSide].id)===cut.id).map(door=>
    [door.hinge.id,door.bores.zAxes?.map(z=>mm(z-part.origin[2])),door.bores.plateLine,door.bores.plateDistance,door.bores.sidePilot]);
   const slides=drawer&&[drawer.opening.left,drawer.opening.right].some(wall=>boardId(wall.id)===cut.id)
    ?[drawer.settings,drawer.caseHoles,mm(drawer.railZ-part.origin[2])]:null;
   const features=part?.features?.map(({id,...feature})=>stable(feature)).sort();
   return {name:cut.name,dimensions:cut.grainFirstDimensions,material:part?.materialName??input.material,
    match:[cut.material==='caseMaterial'?input.materialKind??'panel':'panel',cut.shape,cut.grain,cut.thicknessAxis,
     input.corner,part?.solid?.layers,features,plates,slides,construction]};
  }),
  ...doors.map(door=>({name:door.name+' · '+door.hand,groupName:door.name.replace(/^Drehtür \d+/,'Drehtür')+' · '+door.hand,
   dimensions:[door.height,door.width,door.thickness],material:door.material,
   match:[input.materialKind??'panel',door.settings.layout,door.hinge.id,
    door.tongue?[door.settings.rabbetDepth,door.inner.map((v,i)=>mm(v-door.outer[i]))]:null,door.bores.fromTop,door.bores.cupCenter,
    door.bores.doorPilot,handleMatch(door)]})),
  ...(drawer?.cutlist??[]).map(cut=>({...cut,match:[cut.order,drawer.settings,drawer.width,drawer.depth,drawer.height,
   cut===drawer.frontCut?handleMatch(drawer):null]}))
 ];
}

function collectCuts(modules,shared){
 const grouped=new Map();
 function add(cut,source){
  const name=cut.groupName??cut.name;
  const key=stable([name,cut.material,cut.dimensions,cut.match]);
  if(!grouped.has(key))grouped.set(key,{name,material:cut.material,dimensions:cut.dimensions,quantity:0,sources:new Set()});
  const group=grouped.get(key);
  group.quantity+=cut.quantity??1;
  group.sources.add(source);
 }
 modules.forEach((module,i)=>module.cuts.forEach(cut=>add(cut,'Korpus '+(i+1))));
 shared.forEach(cut=>add(cut,cut.name.startsWith('Arbeitsplatte')?cut.name:'Gemeinsamer Sockel'));
 return [...grouped.values()].map(group=>({...group,sources:[...group.sources]}));
}

function plateRanges(settings){
 const units=settings.units;
 if(settings.worktop)return [{first:0,last:units.length-1,settings:settings.worktop,name:'Arbeitsplatte'}];
 const used=new Set();
 return (settings.worktops??[]).map((plate,i)=>{
  const left=units.findIndex(unit=>unit.id===plate.from),right=units.findIndex(unit=>unit.id===plate.to);
  if(left<0||right<0)throw Error('Arbeitsplatte '+(i+1)+' · Ersten und letzten Korpus wählen.');
  const first=Math.min(left,right),last=Math.max(left,right);
  for(let j=first;j<=last;j++){
   if(used.has(j))throw Error('Korpus '+(j+1)+' ist bereits einer Arbeitsplatte zugeordnet.');
   used.add(j);
  }
  return {first,last,settings:plate,name:'Arbeitsplatte '+(i+1)+' · '+(first===last?'Korpus '+(first+1):'Korpusse '+(first+1)+'–'+(last+1))};
 });
}

const overlaps=(a,b)=>a.origin.every((v,i)=>Math.min(a.max[i],b.max[i])-Math.max(v,b.origin[i])>0.001);

export function cabinetAssembly(settings,confirmCabinet){
 if(!settings.units.length)throw Error('Füge einen gespeicherten Korpus hinzu.');
 const ranges=plateRanges(settings);
 let width=0;
 const parts=[],modules=[],plates=[];
 for(const [i,unit] of settings.units.entries()){
  const gap=i?unit.gap:0;
  if(!Number.isFinite(gap)||gap<0)throw Error('Der Abstand vor einem Korpus muss mindestens 0 mm betragen.');
  const input={...unit.input};
  if(settings.plinth)delete input.plinth;
  if(ranges.some(range=>i>=range.first&&i<=range.last))delete input.worktop;
  if(input.cabinetKind==='hanging'&&settings.plinth)throw Error('Ein gemeinsamer Sockel ist für stehende Korpusse vorgesehen.');
  const {result}=confirmCabinet(input);
  const localPlinth=cabinetPlinth(input);
  const base=settings.plinth?.height??localPlinth?.model.p.height??0;
  const front=Math.max(input.depth,result.door?.yFront??0,result.drawer?.yFront??0);
  const x=width+gap;
  parts.push(...result.parts.map(p=>place(p,[x,-front,base],(i+1)+'-')));
  width=x+input.width;
  if(result.worktop)plates.push({part:place(result.worktop.part,[x,-front,base],(i+1)+'-'),
   first:i,last:i,name:'Arbeitsplatte · Korpus '+(i+1)});
  modules.push({title:unit.title,x,gap,width:input.width,base,top:base+input.height,front:input.depth-front,
   rear:-front,bearingRear:(input.backMode==='applied'?input.backThickness:0)-front,material:input.material,parts:result.parts,frontY:front,plinth:localPlinth,worktop:result.worktop,
   cuts:[...cabinetCuts(result,input),...plinthCuts(localPlinth),...(result.worktop?[worktopCut(result.worktop)]:[])]});
 }
 const cuts=[];
 const deepest=Math.min(...modules.map(m=>m.rear));
 if(settings.plinth){
  const front=Math.min(...modules.map(m=>m.front)),rear=Math.max(...modules.map(m=>m.bearingRear));
  const plinth=cabinetPlinth({cabinetKind:'standing',width,depth:front-rear,height:Math.max(...modules.map(m=>m.top))-settings.plinth.height,
   material:settings.plinth.material||modules[0].material,plinth:settings.plinth});
  parts.push(...cabinetPlinthParts(plinth).map(p=>place(p,[0,rear,settings.plinth.height],'group-')));
  cuts.push(...plinthCuts(plinth));
 }
 for(const range of ranges){
  const support=modules.slice(range.first,range.last+1),left=support[0],right=support.at(-1);
  const height=Math.max(...support.map(m=>m.top));
  if(support.some(m=>height-m.top>0.001))throw Error(range.name+' · Die zugehörigen Korpusoberkanten müssen auf gleicher Höhe liegen.');
  const rear=Math.min(...support.map(m=>m.rear));
  const plate=cabinetWorktop({width:right.x+right.width-left.x,depth:-rear,height,material:left.material,worktop:range.settings});
  const part=place(plate.part,[left.x,rear,0],'group-'+range.first+'-');
  parts.push(part);
  cuts.push(worktopCut(plate,range.name));
  plates.push({part,first:range.first,last:range.last,name:range.name});
 }
 for(const [index,plate] of plates.entries()){
  for(const [i,module] of modules.entries()){
   if(i>=plate.first&&i<=plate.last)continue;
   const body={origin:[module.x,module.rear,module.base],max:[module.x+module.width,0,module.top]};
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
 const height=Math.max(...modules.map(m=>m.top),...plates.map(plate=>plate.part.max[2]));
 const minX=Math.min(0,...plates.map(plate=>plate.part.origin[0]));
 const maxX=Math.max(width,...plates.map(plate=>plate.part.max[0]));
 const minY=Math.min(deepest,...plates.map(plate=>plate.part.origin[1]));
 const maxY=Math.max(0,...plates.map(plate=>plate.part.max[1]),...modules.flatMap(m=>
  m.parts.filter(p=>p.max&&p.id.startsWith('handle-')).map(p=>p.max[1]-m.frontY)));
 return {parts,modules,cuts,groupedCuts:collectCuts(modules,cuts),width,height,extentWidth:maxX-minX,extentDepth:maxY-minY};
}
