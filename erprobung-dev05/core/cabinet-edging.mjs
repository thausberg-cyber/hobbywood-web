import {fasciaStockCuts} from './cabinet-fascia.mjs?v=blenden-1';
export const cabinetEdgeTypes=Object.freeze({
 solid:'Massivholzkante',
 thick:'Dickschichtkante',
 ironOn:'Bügelkante'
});

export const cabinetEdgeParts=Object.freeze([
 {id:'side-L',name:'Linke Seite',thicknessAxis:'X'},
 {id:'side-R',name:'Rechte Seite',thicknessAxis:'X'},
 {id:'top',name:'Oberboden',thicknessAxis:'Z'},
 {id:'bottom',name:'Unterboden',thicknessAxis:'Z'}
]);

export const cabinetDrawerEdgeParts=Object.freeze([
 {id:'drawer-face',name:'Frontdoppel',axes:'XZY',order:'B × H × D'},
 {id:'drawer-left',name:'Schubkastenseite links',axes:'YZX',order:'L × H × D'},
 {id:'drawer-right',name:'Schubkastenseite rechts',axes:'YZX',order:'L × H × D'},
 {id:'drawer-back',name:'Hinterstück',axes:'XZY',order:'L × H × D'},
 {id:'drawer-front',name:'Vorderstück',axes:'XZY',order:'L × H × D'},
 {id:'drawer-bottom',name:'Schubkastenboden',axes:'XYZ',order:'B × T × D'}
]);

export const cabinetPlinthEdgeParts=Object.freeze([
 {id:'plinth-front',name:'Vordere Sockelblende',axes:'XZY',order:'L × H × D'},
 {id:'plinth-left',name:'Linkes Sockelstück',axes:'YZX',order:'L × H × D'},
 {id:'plinth-right',name:'Rechtes Sockelstück',axes:'YZX',order:'L × H × D'},
 {id:'plinth-rear',name:'Hinteres Sockelstück',axes:'XZY',order:'L × H × D'}
]);

export const cabinetDoorEdgeId=number=>number>1?'cabinet-door-'+number:'cabinet-door';
const axisEdges={
 Y:[{id:'front',name:'Vorne',maximum:true},{id:'back',name:'Hinten',maximum:false}],
 Z:[{id:'top',name:'Oben',maximum:true},{id:'bottom',name:'Unten',maximum:false}],
 X:[{id:'left',name:'Links',maximum:false},{id:'right',name:'Rechts',maximum:true}]
};

export function cabinetEdges(thicknessAxis){
 const axes=[...'YZX'].filter(axis=>axis!==thicknessAxis);
 return axes.flatMap((axis,index)=>axisEdges[axis].map(edge=>({...edge,axis,lengthAxis:axes[1-index]})));
}

export function cabinetEdgeValue(value){
 return typeof value==='string'?{type:value,thickness:null}:value??{type:'',thickness:null};
}

const round=value=>Math.round(value*1000)/1000;

export function cabinetEdging(input,cuts){
 const selection={},schedule=[];
 const stockCuts=cuts.map(cut=>{
  if(!cut.axes)return cut;
  const deductions=[0,0,0];
  const pendingEdges=[];
  const selected=[];
  for(const edge of cabinetEdges(cut.axes[2])){
   const {type,thickness}=cabinetEdgeValue(input.edgeBanding?.[cut.id]?.[edge.id]);
   if(!Object.hasOwn(cabinetEdgeTypes,type))continue;
   if(thickness==null)pendingEdges.push(edge.name);
   else{
    if(!Number.isFinite(thickness)||thickness<=0)
     throw Error(cut.name+' · '+edge.name+': Belagstärke größer als 0 mm eingeben.');
    if(cut.extendedEdges?.includes(edge.id))
     throw Error(cut.name+' · '+edge.name+': An dieser Kante steht ein angearbeiteter Verbinder vor. Kantenbelag und Anschluss vor dem Zuschnitt klären.');
    deductions[cut.axes.indexOf(edge.axis)]+=thickness;
   }
   (selection[cut.id]??={})[edge.id]={type,thickness:thickness??null};
   const length=(cut.finishedDimensions??cut.dimensions)[cut.axes.indexOf(edge.lengthAxis)];
   selected.push({partId:cut.id,part:cut.name,edge:edge.name,type,length,thickness:thickness??null,plateThickness:cut.dimensions[2]});
  }
  schedule.push(...selected);
  if(!selected.length)return cut;
  const dimensions=cut.dimensions.map((value,i)=>round(value-deductions[i]));
  if(dimensions.some(value=>value<=0))throw Error(cut.name+': Die Beläge lassen kein positives Plattenkernmaß übrig.');
  return {...cut,nominalDimensions:cut.finishedDimensions??cut.dimensions,dimensions:pendingEdges.length?null:dimensions,pendingEdges};
 });
 return {selection,schedule,stockCuts};
}

// Keep the finished geometry and its drawing dimensions separate from the stock list.
export function cabinetStockParts(result,plinth){
 const byId=new Map(result.parts.map(part=>[part.id,part]));
 const cuts=result.cutlist.map(cut=>{
  const part=byId.get(cut.id);
  const isPlate=(part.material==='caseMaterial'||part.material==='backMaterial')&&cut.thicknessAxis;
  const planar=[...'XYZ'].filter(axis=>axis!==cut.thicknessAxis);
  const lengthAxis=planar.includes(cut.grain)?cut.grain:planar[0];
  const axes=isPlate?lengthAxis+planar.find(axis=>axis!==lengthAxis)+cut.thicknessAxis:null;
  const extendedEdges=isPlate?cabinetEdges(cut.thicknessAxis).filter(edge=>{
   const i='XYZ'.indexOf(edge.axis);
   return part.solid?.extensions?.some(e=>edge.maximum?e.origin[i]+e.size[i]>part.max[i]+.001:e.origin[i]<part.origin[i]-.001);
  }).map(edge=>edge.id):[];
  return {id:cut.id,name:cut.name,material:part.materialName,dimensions:cut.grainFirstDimensions,
   axes,order:'L × B × D',
   ...(axes?{finishedDimensions:[...axes].map(axis=>part.size['XYZ'.indexOf(axis)]),
    extendedEdges}:{})};
 });
 for(const door of result.doors){
  cuts.push({id:cabinetDoorEdgeId(door.number),name:door.name,hand:door.hand,
   material:door.material,dimensions:[door.height,door.width,door.thickness],axes:'ZXY',order:'H × B × D'});
 }
 if(result.drawer){
  for(const [index,cut] of result.drawer.cutlist.entries())cuts.push({...cut,...cabinetDrawerEdgeParts[index],name:cut.name});
 }
 if(result.worktop){
  const w=result.worktop;
  cuts.push({id:'cabinet-worktop',name:w.part.name,material:w.material,dimensions:[w.width,w.depth,w.thickness],axes:'XYZ',order:'B × T × D'});
 }
 cuts.push(...fasciaStockCuts(result.fascias));
 if(plinth)cuts.push(...cabinetPlinthStock(plinth));
 return cuts;
}

export function cabinetPlinthStock(plinth){
 const [front,side,rear,block]=plinth.model.parts;
 return [front,side,side,rear,block].map((p,index)=>({
  name:p.name,quantity:index===4?p.quantity:1,material:p.material,
  dimensions:[p.length,p.width,p.thickness],order:'L × B × D',...cabinetPlinthEdgeParts[index]
 }));
}
