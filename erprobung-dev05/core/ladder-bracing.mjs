const epsilon=0.001;
const overlaps=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c)>epsilon;
const rectangle=(width,height)=>[[0,0],[width,0],[width,height],[0,height]];

export const braceDefaults={height:60,depth:30};

export function shelvesCoveringBay(frames,shelves,left,right){
 const order=new Map(frames.map((frame,index)=>[frame.id,index]));
 const a=order.get(left),b=order.get(right);
 if(a===undefined||b!==a+1)return [];
 return shelves.filter(s=>order.get(s.left)<=a&&order.get(s.right)>=b&&Number.isFinite(s.height))
  .sort((a,b)=>a.height-b.height);
}

export function spreaderShelfSets(frames,shelves,left,right){
 const posts=frames.filter(frame=>frame.id===left||frame.id===right);
 if(posts.length!==2)return [];
 const ordered=shelvesCoveringBay(frames,shelves,left,right);
 const usable=s=>posts.every(frame=>frame.verticalWidth>10&&s.height<frame.height-epsilon);
 return ordered.flatMap((lower,i)=>ordered.slice(i+1,i+3)
  .filter(upper=>usable(lower)&&usable(upper)&&upper.height>lower.height+epsilon)
  .map(upper=>ordered.slice(i,ordered.indexOf(upper)+1))).sort((a,b)=>b.length-a.length);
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
   const set=spreaderShelfSets(frames,shelves,brace.left,brace.right)
    .find(set=>set[0].id===brace.lower&&set.at(-1).id===brace.upper);
   if(!set)throw Error(name+' · Wähle einen unteren und einen oberen Spreizboden, die beide das gewählte Regalfeld überdecken.');
   const lower=set[0],upper=set.at(-1);
   if([lower,upper].some(shelf=>!shelf.notches.some(notch=>
    Math.abs(shelf.x+notch.position+notch.length-start)<epsilon
   )||!shelf.notches.some(notch=>Math.abs(shelf.x+notch.position-end)<epsilon))){
    throw Error(name+' · Beide Spreizböden brauchen Anschlagschultern an den hinteren Pfosten.');
   }
   const offset=brace.offset;
   if(!Number.isFinite(offset)||offset<=0)throw Error(name+' · Abstand der Stiftachse zum Spreizboden eingeben.');
   z1=lower.height-offset;z2=upper.top+offset;
   if(z1<=0||z2>=Math.min(left.height,right.height)){
    throw Error(name+' · Der untere und obere Haltepunkt müssen im Pfosten liegen. Abstand zu den Spreizböden prüfen.');
   }
   selected=set;
  }else{
   const {height,depth}=brace;
   if(!(Number.isFinite(height)&&height>0&&Number.isFinite(depth)&&depth>0&&depth<=Math.min(left.verticalWidth,right.verticalWidth))){
    throw Error(name+' · Riegelhöhe und -tiefe prüfen. Die Tiefe muss in die hinteren Pfosten passen.');
   }
   const lower=Math.max(left.levels[0].height,right.levels[0].height);
   const upper=Math.min(left.levels[1].height-left.levels[1].railHeight,right.levels[1].height-right.levels[1].railHeight);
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
