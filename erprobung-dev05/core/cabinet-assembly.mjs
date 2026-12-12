import {cabinetPlinth,cabinetPlinthParts,cabinetPlinthDefaults} from './cabinet-plinth.mjs?v=linienregeln';
import {cabinetWorktop,worktopDefaults} from './cabinet-worktop.mjs';

export const assemblyDefaults={units:[],plinth:null,worktop:null};
export {cabinetPlinthDefaults,worktopDefaults};

const shift=(point,delta)=>point.map((v,i)=>v+delta[i]);
function place(part,delta,prefix){
 const copy={...part,id:prefix+part.id,origin:shift(part.origin,delta)};
 if(part.solid?.extensions?.length)copy.solid={...part.solid,
  extensions:part.solid.extensions.map(e=>({...e,origin:shift(e.origin,delta)}))};
 return copy;
}

const plinthCuts=p=>p?.model.parts.map(part=>({name:part.quantity+' × '+part.name,dimensions:[part.length,part.width,part.thickness],material:part.material}))??[];
const worktopCut=w=>({name:'Arbeitsplatte',dimensions:[w.width,w.depth,w.thickness],material:w.material});

export function cabinetAssembly(settings,confirmCabinet){
 if(!settings.units.length)throw Error('Füge einen gespeicherten Korpus hinzu.');
 let width=0;
 const parts=[],modules=[];
 for(const [i,unit] of settings.units.entries()){
  const gap=i?unit.gap:0;
  if(!Number.isFinite(gap)||gap<0)throw Error('Der Abstand vor einem Korpus muss mindestens 0 mm betragen.');
  const input={...unit.input};
  if(settings.plinth)delete input.plinth;
  if(settings.worktop)delete input.worktop;
  if(input.cabinetKind==='hanging'&&settings.plinth)throw Error('Ein gemeinsamer Sockel ist für stehende Korpusse vorgesehen.');
  const {result}=confirmCabinet(input);
  const localPlinth=cabinetPlinth(input);
  const base=settings.plinth?.height??localPlinth?.model.p.height??0;
  const front=Math.max(input.depth,result.door?.yFront??0,result.drawer?.yFront??0);
  const x=width+gap;
  parts.push(...result.parts.map(p=>place(p,[x,-front,base],(i+1)+'-')));
  width=x+input.width;
  modules.push({title:unit.title,x,gap,width:input.width,top:base+input.height,front:input.depth-front,
   rear:-front,bearingRear:(input.backMode==='applied'?input.backThickness:0)-front,material:input.material,parts:result.parts,frontY:front,plinth:localPlinth,worktop:result.worktop,
   cuts:[...result.cutlist.map(p=>({name:p.name,dimensions:p.grainFirstDimensions,material:input.material})),
    ...(result.door?[{name:result.door.name+' · '+result.door.hand,dimensions:[result.door.height,result.door.width,result.door.thickness],material:result.door.material}]:[]),
    ...(result.drawer?.cutlist??[]),...plinthCuts(localPlinth),...(result.worktop?[worktopCut(result.worktop)]:[])]});
 }
 for(const [i,module] of modules.entries()){
  const p=module.worktop?.part;
  if(!p)continue;
  const left=module.x+p.origin[0],right=module.x+p.max[0];
  const z=module.top,maxZ=z+module.worktop.thickness;
  if(modules.some((other,j)=>i!==j&&right>other.x&&left<other.x+other.width&&z<other.top&&maxZ>0)||
    modules.some((other,j)=>i<j&&other.worktop&&right>other.x+other.worktop.part.origin[0]&&left<other.x+other.worktop.part.max[0]&&
      z<other.top+other.worktop.thickness&&maxZ>other.top))
   throw Error('Eine einzelne Arbeitsplatte überschneidet das Nachbarelement. Abstand vergrößern oder die gemeinsame Arbeitsplatte wählen.');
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
 if(settings.worktop){
  const height=modules[0].top;
  if(modules.some(m=>Math.abs(m.top-height)>0.001))throw Error('Für die gemeinsame Arbeitsplatte müssen die Korpusoberkanten auf gleicher Höhe liegen.');
  const plate=cabinetWorktop({width,depth:-deepest,height,material:modules[0].material,worktop:settings.worktop});
  parts.push(place(plate.part,[0,deepest,0],'group-'));
  cuts.push(worktopCut(plate));
 }
 const height=Math.max(...modules.map(m=>m.top+(m.worktop?.thickness??0)))+(settings.worktop?.thickness??0);
 const minX=Math.min(-(settings.worktop?.left??0),...modules.map(m=>m.x+(m.worktop?.part.origin[0]??0)));
 const maxX=Math.max(width+(settings.worktop?.right??0),...modules.map(m=>m.x+(m.worktop?.part.max[0]??m.width)));
 const minY=Math.min(deepest-(settings.worktop?.rear??0),...modules.map(m=>m.rear+(m.worktop?.part.origin[1]??0)));
 const maxY=Math.max(settings.worktop?.front??0,...modules.flatMap(m=>
  m.parts.filter(p=>p.max&&(/^(handle-|cabinet-worktop)/).test(p.id)).map(p=>p.max[1]-m.frontY)));
 return {parts,modules,cuts,width,height,extentWidth:maxX-minX,extentDepth:maxY-minY};
}
