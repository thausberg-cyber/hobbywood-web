const epsilon=0.001;
const overlaps=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)>epsilon;
const rectangle=(width,height)=>[[0,0],[width,0],[width,height],[0,height]];

export const braceDefaults={height:60,depth:30};

export function spreaderShelfSets(shelves,left,right){
 const ordered=shelves.filter(s=>s.left===left&&s.right===right&&Number.isFinite(s.height))
  .sort((a,b)=>a.height-b.height);
 return ordered.slice(0,-2).map((_,i)=>ordered.slice(i,i+3));
}

export function ladderBracing(frames,braces,shelves){
 const parts=[],cuts=[],details=[],used=new Set();
 for(const [index,brace] of braces.entries()){
  const name='Zugkreuz '+(index+1);
  const a=frames.findIndex(frame=>frame.id===brace.left);
  const b=frames.findIndex(frame=>frame.id===brace.right);
  if(a<0||b!==a+1)throw Error(name+' · Wähle ein Feld zwischen zwei benachbarten Leitern.');
  if(used.has(a))throw Error(name+' · In diesem Feld ist bereits ein Zugkreuz eingeplant.');
  used.add(a);
  const left=frames[a],right=frames[b],rear=-left.depth;
  if(Math.abs(left.depth-right.depth)>epsilon)throw Error(name+' · Die hinteren Pfosten müssen in einer Ebene liegen.');
  const spreaders=brace.kind==='spreaders';
  let rim,cut,selected,z1,z2;
  const start=left.x+left.thickness,end=right.x,width=end-start;
  if(width<=epsilon)throw Error(name+' · Zwischen den beiden Leitern ist kein freies Regalfeld.');
  if(spreaders){
   const set=spreaderShelfSets(shelves,brace.left,brace.right)
    .find(([lower,,upper])=>lower.id===brace.lower&&upper.id===brace.upper);
   if(!set)throw Error(name+' · Wähle drei aufeinanderfolgende Fachböden zwischen denselben zwei Leitern.');
   const [lower,middle,upper]=set;
   if([lower,upper].some(shelf=>!shelf.notches.some(notch=>notch.position<epsilon)||
    !shelf.notches.some(notch=>Math.abs(notch.position+notch.length-(shelf.end-shelf.x))<epsilon))){
    throw Error(name+' · Beide Spreizböden brauchen Anschlagschultern an den hinteren Pfosten.');
   }
   const offset=brace.offset;
   if(!Number.isFinite(offset)||offset<=0)throw Error(name+' · Abstand der Stiftachse zum Spreizboden eingeben.');
   z1=lower.height-offset;z2=upper.top+offset;
   if(z1<=0||z1>=middle.height||z2>=Math.min(left.height,right.height)){
    throw Error(name+' · Der untere und obere Haltepunkt müssen im Pfosten liegen. Abstand zu den Spreizböden prüfen.');
   }
   selected=set;
  }else{
   const {height,depth}=brace;
   if(!(Number.isFinite(height)&&height>0&&Number.isFinite(depth)&&depth>0&&depth<=Math.min(left.verticalWidth,right.verticalWidth))){
    throw Error(name+' · Riegelhöhe und -tiefe prüfen. Die Tiefe muss in die hinteren Pfosten passen.');
   }
   const lower=Math.max(left.levels[0].height,right.levels[0].height);
   const upper=Math.min(left.height-left.levels[1].railHeight,right.height-right.levels[1].railHeight);
   const clear=[];
   let cursor=lower;
   const blocked=shelves.filter(shelf=>overlaps(start,end,shelf.x,shelf.end)&&
    overlaps(rear,rear+depth,shelf.rear,shelf.front)&&overlaps(lower,upper,shelf.height,shelf.top))
    .sort((a,b)=>a.height-b.height);
   for(const shelf of blocked){
    if(shelf.height>cursor)clear.push([cursor,shelf.height]);
    cursor=Math.max(cursor,shelf.top);
   }
   if(cursor<upper)clear.push([cursor,upper]);
   const usable=clear.filter(([lo,hi])=>hi-lo>=height-epsilon);
   const lowest=usable[0]?.[0],highest=usable.at(-1)?.[1]-height;
   if(!Number.isFinite(lowest)||highest-lowest<height-epsilon){
    throw Error(name+' · Zwischen den Fachböden und Querhölzern ist zu wenig Platz für zwei Riegel.');
   }
   const material=left.cuts[0]?.material??'';
   rim=[lowest,highest];
   for(const [i,z] of rim.entries()){
    parts.push({id:'brace-'+index+'-rail-'+i,origin:[start,rear,z],solid:{
     axis:'Z',uvAxes:['X','Y'],layers:[{low:0,high:height,cells:[rectangle(width,depth)]}]
    }});
   }
   cut={name:'Riegel · '+name,quantity:2,length:width,width:height,thickness:depth,material};
   cuts.push(cut);
   z1=lowest+height/2;z2=highest+height/2;
  }
  const x1=left.x+left.thickness/2,x2=right.x+right.thickness/2;
  const points=[{id:'A',x:x1,z:z1},{id:'B',x:x2,z:z1},{id:'C',x:x2,z:z2},{id:'D',x:x1,z:z2}];
  const diagonals=[[points[0],points[2]],[points[1],points[3]]].map(([from,to],i)=>{
   const dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz);
   const pz=dx/length*2,px=-dz/length*2;
   // Narrow graphic representation along the calculated connection axes.
   parts.push({id:'brace-'+index+'-diagonal-'+i,origin:[0,rear-4,0],previewColor:[80,83,86],
    solid:{axis:'Y',uvAxes:['X','Z'],layers:[{low:i*2,high:(i+1)*2,cells:[[
     [from.x+px,from.z+pz],[to.x+px,to.z+pz],[to.x-px,to.z-pz],[from.x-px,from.z-pz]
    ]]}]}});
   return {from:from.id,to:to.id,length};
  });
  details.push({name,left:a+1,right:b+1,rear,points,diagonals,cut,start,end,rim,spreaders:selected,offset:brace.offset});
 }
 return {parts,cuts,details};
}
