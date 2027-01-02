import {ladderBracing} from './ladder-bracing.mjs?v=leiter-oberboden';
import {buildFrameConstruction,framePreviewSolids} from '../frame-ui.mjs?v=massstabsreihe';

const epsilon=1e-7;
const axes={X:'Y',Y:'Z',Z:'X'};
const rotate=([x,y,z])=>[z,x,y];
const intersects=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)>epsilon;

export function ladderFrame(input){
 const model=buildFrameConstruction(input);
 if(!model.confirmable||model.d.filling?.enabled)return null;
 return model;
}

function frameAt(unit,index,x){
 const model=buildFrameConstruction(unit.input);
 if(!model.confirmable||model.d.filling?.enabled){
  throw Error('Rahmen '+(index+1)+' · '+(model.errors[0]||model.pending[0]||'Eine offene Rahmenkonstruktion wählen.'));
 }
 const {width:depth,height,thickness,horizontalWidth,verticalWidth,bottomClearance,topRecess}=model.p;
 const localParts=framePreviewSolids(model);
 const obstructions=localParts.flatMap(({origin,solid})=>solid.layers.flatMap(layer=>layer.cells.map(cell=>{
  const depths=cell.map(([u])=>u+origin[0]-depth);
  const heights=cell.map(([,v])=>v+origin[1]);
  return {x:x+origin[2]+layer.low,end:x+origin[2]+layer.high,
   rear:Math.min(...depths),front:Math.max(...depths),z:Math.min(...heights),top:Math.max(...heights)};
 })));
 const levels=[{id:'lower',height:bottomClearance+horizontalWidth,thickness,railHeight:horizontalWidth},
  {id:'top',height:height-topRecess,thickness,railHeight:horizontalWidth},...model.d.members.filter(member=>member.horizontal&&!member.splits.length)
   .map(member=>({id:member.mark,height:member.y+member.h,thickness:member.thickness,railHeight:member.h}))];
 const parts=localParts.map(part=>{
  const [a,b,c]=rotate(part.origin);
  return {...part,id:unit.id+'/'+part.id,origin:[a+x,b-depth,c],solid:{
   ...part.solid,axis:axes[part.solid.axis],uvAxes:part.solid.uvAxes.map(axis=>axes[axis])
  }};
 });
 return {id:unit.id,title:unit.title,x,depth,height,thickness,levels,parts,obstructions,
  verticalWidth,bottomClearance,topRecess,cuts:model.parts,purchased:model.purchased};
}

export function ladderFrames(units){
 let end=0;
 return units.map((unit,index)=>{
  const gap=index?unit.gap:0;
  if(!Number.isFinite(gap)||gap<0)throw Error('Der lichte Abstand muss mindestens 0 mm betragen.');
  const frame=frameAt(unit,index,end+gap);
  end=frame.x+frame.thickness;
  return frame;
 });
}

function bearingFrames(frames,shelf){
 const left=frames.findIndex(frame=>frame.id===shelf.left);
 const right=frames.findIndex(frame=>frame.id===shelf.right);
 return left>=0&&right>left?frames.slice(left,right+1):[];
}

const matchingLevel=(frame,height)=>Number.isFinite(height)?frame.levels.find(level=>Math.abs(level.height-height)<epsilon):undefined;
const sameDepth=frames=>frames.every(frame=>Math.abs(frame.depth-frames[0].depth)<epsilon);

export function shelfLevels(frames,shelf){
 const supports=bearingFrames(frames,shelf);
 if(!supports.length||!sameDepth(supports)||supports[0].depth<=20)return [];
 return supports[0].levels.map(level=>level.height).filter(height=>supports.every(frame=>matchingLevel(frame,height)))
  .sort((a,b)=>a-b);
}

export function changeLadderClearance(draft,changes){
 const previous=ladderFrames(draft.frames);
 const units=draft.frames.map(unit=>({...unit,input:{...unit.input,...changes}}));
 const frames=ladderFrames(units);
 const shelves=draft.shelves.map(shelf=>{
  const options=shelfLevels(frames,shelf);
  const old=previous.find(frame=>frame.id===shelf.left);
  const id=old&&matchingLevel(old,shelf.height)?.id;
  const left=frames.find(frame=>frame.id===shelf.left);
  const newHeight=left?.levels.find(level=>level.id===id)?.height;
  return {...shelf,height:options.includes(newHeight)?newHeight:null};
 });
 return {frames:units,shelves};
}

function shelfShape(supports,height,thickness){
 const left=supports[0],right=supports.at(-1),rear=10-left.depth,front=-10;
 const leftRail=matchingLevel(left,height),rightRail=matchingLevel(right,height);
 const leftBearing=leftRail.thickness/2-2,rightBearing=rightRail.thickness/2-2;
 if(leftBearing<=0||rightBearing<=0)throw Error('Die Sprossendicke reicht für die Auflage nicht aus.');
 const x=left.x+left.thickness-leftBearing;
 const end=right.x+right.thickness-rightRail.thickness+rightBearing;
 const top=height+thickness,notches=[],strips=[];
 let cursor=x;
 for(const frame of supports){
  if(height>=frame.height-epsilon)continue;
  const from=Math.max(x,frame.x),to=Math.min(end,frame.x+frame.thickness);
  if(to-from<=epsilon||frame.verticalWidth<=10)continue;
  const depth=frame.verticalWidth-10;
  if(from-cursor>epsilon)strips.push([cursor,from,rear,front]);
  strips.push([from,to,rear+depth,front-depth]);
  notches.push({position:from-x,length:to-from,depth});
  cursor=to;
 }
 if(end-cursor>epsilon)strips.push([cursor,end,rear,front]);
 for(const frame of supports)for(const o of frame.obstructions){
  if(intersects(height,top,o.z,o.top)&&strips.some(([a,b,c,d])=>
   intersects(a,b,o.x,o.end)&&intersects(c,d,o.rear,o.front)
  ))throw Error('Der Fachboden überschneidet ein Rahmenholz. Wähle eine andere Auflage oder Dicke.');
 }
 const cells=strips.map(([a,b,c,d])=>[[a-x,c-rear],[b-x,c-rear],[b-x,d-rear],[a-x,d-rear]]);
 const bearings=supports.map((frame,index)=>{
  const level=matchingLevel(frame,height);
  const railStart=frame.x+frame.thickness-level.thickness-x;
  const railEnd=railStart+level.thickness;
  return {frameId:frame.id,railStart,railEnd,railHeight:level.railHeight,
   contact:Math.min(end-x,railEnd)-Math.max(0,railStart),
   side:index===0?'links':index===supports.length-1?'rechts':'mittig'};
 });
 return {x,end,rear,front,top,cells,notches,bearings,leftBearing,rightBearing};
}

export function ladderAssembly(frames,shelves,braces=[]){
 if(!frames.length)throw Error('Füge einen gespeicherten Rahmen hinzu.');
 const parts=frames.flatMap(frame=>frame.parts),cuts=[],placed=[];
 for(const [index,shelf] of shelves.entries()){
  const name='Fachboden '+(index+1);
  const height=shelf.height,thickness=shelf.thickness;
  const supports=bearingFrames(frames,shelf);
  if(supports.length&&!sameDepth(supports))throw Error(name+' · Für je 10 mm Rücksprung müssen die Auflagerrahmen gleich tief sein.');
  if(!Number.isFinite(height)||!shelfLevels(frames,shelf).some(level=>Math.abs(level-height)<epsilon)){
   throw Error(name+' · Wähle zwei Auflagerrahmen mit einer gemeinsamen Auflagehöhe.');
  }
  if(!(Number.isFinite(thickness)&&thickness>0))throw Error(name+' · Gib eine positive Dicke ein.');
  const material=shelf.material.trim();
  if(!material)throw Error(name+' · Gib den Werkstoff ein.');
  let geometry;
  try{geometry=shelfShape(supports,height,thickness);}
  catch(error){throw Error(name+' · '+error.message);}
  const {x,end,rear,front,top,cells,notches,bearings,leftBearing,rightBearing}=geometry;
  if(placed.some(p=>intersects(p.x,p.end,x,end)&&intersects(p.height,p.top,height,top))){
   throw Error(name+' · Überschneidet sich mit einem anderen Fachboden.');
  }
  placed.push({x,end,rear,front,height,top,notches,id:shelf.id,left:shelf.left,right:shelf.right,name});
  parts.push({id:'shelf-'+index,origin:[x,rear,height],previewColor:[229,197,151],solid:{
   axis:'Z',uvAxes:['X','Y'],layers:[{low:0,high:thickness,cells}]
  }});
  cuts.push({name,quantity:1,length:end-x,width:front-rear,thickness,material,height,notches,bearings,leftBearing,rightBearing});
 }
 const bracing=ladderBracing(frames,braces,placed);
 parts.push(...bracing.parts);
 return {parts,cuts,bracing,dimensions:[frames.at(-1).x+frames.at(-1).thickness,
  Math.max(...frames.map(frame=>frame.height),...placed.map(shelf=>shelf.top)),
  Math.max(...frames.map(frame=>frame.depth))]};
}
