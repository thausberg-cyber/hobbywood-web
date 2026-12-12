import {buildFrameConstruction,framePreviewSolids} from '../frame-ui.mjs?v=dev05-full-talk';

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
 const model=ladderFrame(unit.input);
 if(!model)throw Error('Rahmen '+(index+1)+' benötigt vollständige Maße und eine offene Rahmenkonstruktion.');
 const {width:depth,height,thickness,horizontalWidth,verticalWidth}=model.p;
 const localParts=framePreviewSolids(model);
 const obstructions=localParts.flatMap(({origin,solid})=>solid.layers.flatMap(layer=>layer.cells.map(cell=>{
  const depths=cell.map(([u])=>u+origin[0]-depth);
  const heights=cell.map(([,v])=>v+origin[1]);
  return [Math.min(...depths),Math.max(...depths),Math.min(...heights),Math.max(...heights)];
 })));
 const levels=[horizontalWidth,height,...model.d.members
  .filter(member=>member.horizontal&&!member.splits.length).map(member=>member.y+member.h)];
 const parts=localParts.map(part=>{
  const [a,b,c]=rotate(part.origin);
  return {...part,id:unit.id+'/'+part.id,origin:[a+x,b-depth,c],solid:{
   ...part.solid,axis:axes[part.solid.axis],uvAxes:part.solid.uvAxes.map(axis=>axes[axis])
  }};
 });
 return {id:unit.id,title:unit.title,x,depth,height,thickness,levels,parts,obstructions,
  rear:verticalWidth-depth,front:-verticalWidth,cuts:model.parts};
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

export function shelfLevels(frames,shelf){
 const supports=bearingFrames(frames,shelf);
 if(!supports.length)return [];
 const rear=Math.max(...supports.map(frame=>frame.rear));
 const front=Math.min(...supports.map(frame=>frame.front));
 if(front-rear<=epsilon)return [];
 return supports[0].levels.filter(level=>supports.every(frame=>
  frame.levels.some(height=>Math.abs(level-height)<epsilon)
 )).sort((a,b)=>a-b);
}

export function ladderAssembly(frames,shelves){
 if(!frames.length)throw Error('Füge einen gespeicherten Rahmen hinzu.');
 const parts=frames.flatMap(frame=>frame.parts),cuts=[],placed=[];
 for(const [index,shelf] of shelves.entries()){
  const name='Fachboden '+(index+1);
  const height=shelf.height,thickness=shelf.thickness;
  if(!shelfLevels(frames,shelf).some(level=>Math.abs(level-height)<epsilon)){
   throw Error(name+' · Wähle zwei Auflagerrahmen mit einer gemeinsamen Auflagehöhe.');
  }
  if(!(Number.isFinite(thickness)&&thickness>0))throw Error(name+' · Gib eine positive Dicke ein.');
  const material=shelf.material.trim();
  if(!material)throw Error(name+' · Gib den Werkstoff ein.');
  const supports=bearingFrames(frames,shelf);
  const x=supports[0].x,end=supports.at(-1).x+supports.at(-1).thickness;
  const rear=Math.max(...supports.map(frame=>frame.rear));
  const front=Math.min(...supports.map(frame=>frame.front));
  const top=height+thickness;
  if(supports.some(frame=>frame.obstructions.some(([y,Y,z,Z])=>
   intersects(rear,front,y,Y)&&intersects(height,top,z,Z)
  )))throw Error(name+' · Überlappt bei dieser Auflagehöhe und Dicke ein Rahmenholz.');
  if(placed.some(p=>intersects(p.x,p.end,x,end)&&intersects(p.height,p.top,height,top))){
   throw Error(name+' · Überschneidet sich mit einem anderen Fachboden.');
  }
  placed.push({x,end,height,top});
  const length=end-x,depth=front-rear;
  parts.push({id:'shelf-'+index,origin:[x,rear,height],previewColor:[229,197,151],solid:{
   axis:'Z',uvAxes:['X','Y'],layers:[{low:0,high:thickness,cells:[[[0,0],[length,0],[length,depth],[0,depth]]]}]
  }});
  cuts.push({name,quantity:1,length,width:depth,thickness,material,height});
 }
 return {parts,cuts,dimensions:[frames.at(-1).x+frames.at(-1).thickness,
  Math.max(...frames.map(frame=>frame.height),...placed.map(shelf=>shelf.top)),
  Math.max(...frames.map(frame=>frame.depth))]};
}
