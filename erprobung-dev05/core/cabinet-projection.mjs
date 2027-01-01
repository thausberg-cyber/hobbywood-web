import {mesh} from './renderer.mjs';

const EPS=1e-7;
const axes=['X','Y','Z'];
const directions={front:[1, -3, 2],left:[-2, -3, -1],top:[1,-2,3],bottom:[1,-2,-3],plinthTop:[1,2,3]};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const sum=(a,b,t)=>a.map((v,i)=>v+b[i]*t);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>v.map(n=>n/Math.hypot(...v));
const area=(a,b)=>a[0]*b[1]-a[1]*b[0];
const numbers=v=>v.map(n=>Math.round(n*1e5)/1e5).join(',');
const unique=values=>values.sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>EPS);

function lineAxis(a,b){
 const delta=sub(b,a);
 if(Math.hypot(...delta)<EPS)return null;
 let dir=norm(delta);
 if(dir.find(v=>Math.abs(v)>EPS)<0)dir=dir.map(v=>-v);
 const ta=dot(a,dir),tb=dot(b,dir),origin=sum(a,dir,-ta);
 return {dir,origin,key:numbers(dir)+'/'+numbers(origin),lo:Math.min(ta,tb),hi:Math.max(ta,tb)};
}

function convexContains(poly,p){
 let sign=0;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],k=area(sub(b,a),sub(p,a));
  if(Math.abs(k)<EPS)continue;
  if(sign&&Math.sign(k)!==sign)return false;
  sign=Math.sign(k);
 }
 return true;
}

function prismsFor(part){
 const {solid,origin}=part;
 if(!solid)return [];
 const axis=axes.indexOf(solid.axis),uv=solid.uvAxes.map(a=>axes.indexOf(a));
 const prisms=solid.layers.flatMap(layer=>layer.cells.map(poly=>({axis,uv,low:layer.low+origin[axis],high:layer.high+origin[axis],
  poly:poly.map(point=>point.map((v,i)=>v+origin[uv[i]]))})));
 for(const {origin:o,size:s} of solid.extensions??[])
  prisms.push({axis:2,uv:[0,1],low:o[2],high:o[2]+s[2],poly:[[o[0],o[1]],[o[0]+s[0],o[1]],[o[0]+s[0],o[1]+s[1]],[o[0],o[1]+s[1]]]});
 return prisms;
}

function actualEdges(faces,part){
 const groups=new Map();
 for(const {vertices} of faces)for(let i=0;i<vertices.length;i++){
  const axis=lineAxis(vertices[i],vertices[(i+1)%vertices.length]);
  if(!axis)continue;
  if(!groups.has(axis.key))groups.set(axis.key,{...axis,ranges:[]});
  groups.get(axis.key).ranges.push([axis.lo,axis.hi]);
 }
 const volumes=prismsFor(part);
 const output=[];
 for(const {dir,origin,ranges} of groups.values()){
  const normal=norm(cross(dir,Math.abs(dir[2])<.9?[0,0,1]:[0,1,0])),side=cross(dir,normal);
  const points=unique(ranges.flat());
  for(let i=1;i<points.length;i++){
   const lo=points[i-1],hi=points[i],mid=(lo+hi)/2;
   if(!ranges.some(([a,b])=>a<=mid&&b>=mid))continue;
   if(volumes.length){
    const p=sum(origin,dir,mid),r=Math.min(.002,(hi-lo)/10);
    const nearby=volumes.filter(v=>p[v.axis]>=v.low-r&&p[v.axis]<=v.high+r);
    // Plane faces occupy one half-plane around an edge. A crease must occupy a
    // different sector; this excludes the seams between cells of one solid.
    let occupied=0,oppositeSame=false;
    const ring=Array.from({length:24},(_,j)=>{
     const angle=(j+.37)*Math.PI/12;
     const q=sum(sum(p,normal,r*Math.cos(angle)),side,r*Math.sin(angle));
     return nearby.some(v=>q[v.axis]>=v.low-EPS&&q[v.axis]<=v.high+EPS&&convexContains(v.poly,v.uv.map(a=>q[a])));
    });
    ring.forEach((v,j)=>{if(v)occupied++;if(v===ring[(j+12)%24])oppositeSame=true;});
    if(!occupied||occupied===24||!oppositeSame)continue;
   }
   output.push([sum(origin,dir,lo),sum(origin,dir,hi)]);
  }
 }
 return output;
}

const bounds=poly=>[Math.min(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[0])),
 Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[1]))];
const intersects=(a,b)=>a[0]<=b[1]+EPS&&a[1]>=b[0]-EPS&&a[2]<=b[3]+EPS&&a[3]>=b[2]-EPS;

function projectedFace(face,project,vector){
 const normal=vector(face.normal);
 if(normal[2]<EPS)return null;
 const poly=face.vertices.map(project),p=poly[0];
 const orientation=Math.sign(poly.reduce((n,v,i)=>n+area(v,poly[(i+1)%poly.length]),0));
 if(!orientation)return null;
 return {poly,orientation,bound:bounds(poly),depth:(x,y)=>p[2]-(normal[0]*(x-p[0])+normal[1]*(y-p[1]))/normal[2]};
}

// A convex face clips a segment to an interval; the face's plane then clips it
// again by depth. The actual intervals are kept as vectors in the SVG drawing.
function covered(a,b,face){
 let lo=0,hi=1;
 const clip=(start,end)=>{
  if(start>=0&&end>=0)return true;
  if(start<0&&end<0)return false;
  const t=start/(start-end);
  if(start<0)lo=Math.max(lo,t);
  else hi=Math.min(hi,t);
  return hi-lo>EPS;
 };
 for(let i=0;i<face.poly.length;i++){
  const q=face.poly[i],edge=sub(face.poly[(i+1)%face.poly.length],q);
  if(!clip(face.orientation*area(edge,sub(a,q))+EPS,face.orientation*area(edge,sub(b,q))+EPS))return null;
 }
 if(!clip(face.depth(...a)-a[2]-EPS,face.depth(...b)-b[2]-EPS))return null;
 return [lo,hi];
}

function drillsFor(part){
 return (part.features??[]).filter(f=>f.kind==='drill').map(f=>{
  const axis=axes.indexOf(f.axis),uv=[0,1,2].filter(i=>i!==axis);
  const start=[...part.origin];
  uv.forEach((v,i)=>{start[v]+=f.center[i];});
  if(f.side==='max')start[axis]+=part.size[axis];
  return {start,axis,direction:f.side==='min'?1:-1,depth:f.depth,diameter:f.diameter};
 });
}

function drillProjection(drill,view,toSheet,hiddenAt){
 const axis=Math.abs(view[2])-1,r=drill.diameter/2;
 const mouth=drill.start;
 const floor=[...mouth];floor[drill.axis]+=drill.direction*drill.depth;
 const project=p=>view.map(i=>Math.sign(i)*p[Math.abs(i)-1]);
 if(drill.axis===axis){
  const center=project(mouth),end=project(floor);
  const [x,y]=toSheet(center[0],center[1]),[x2]=toSheet(center[0]+r,center[1]);
  // The mouth and floor circles coincide in this direction. A solid mouth
  // takes precedence, a circle sighted from behind the part is dashed.
  if(Math.abs(x2-x)<.05)return '';
  const count=32;
  const ring=Array.from({length:count+1},(_,i)=>{
   const angle=i*Math.PI*2/count;
   return [center[0]+r*Math.cos(angle),center[1]+r*Math.sin(angle),Math.max(center[2],end[2])];
  });
  const visibility=ring.slice(0,-1).map((p,i)=>hiddenAt(sum(p,sub(ring[i+1],p),.5)));
  if(visibility.every(v=>v===visibility[0]))
   return '<circle class="'+(visibility[0]?'hidden':'visible')+'-edge" cx="'+x+'" cy="'+y+'" r="'+Math.abs(x2-x)+'"/>';
  const lines={hidden:[],visible:[]};
  let previous=null;
  for(let i=0;i<count;i++){
   const h=visibility[i],a=toSheet(...ring[i]),b=toSheet(...ring[i+1]);
   lines[h?'hidden':'visible'].push((h===previous?'':'M '+numbers(a)+' ')+'L '+numbers(b));
   previous=h;
  }
  return ['hidden','visible'].map(kind=>lines[kind].length?'<path class="'+kind+'-edge" d="'+lines[kind].join(' ')+'"/>':'').join('');
 }
 return '';
}

function drillRims(drill,view){
 if(drill.axis===Math.abs(view[2])-1)return [];
 const axis=[0,1,2].find(i=>i!==drill.axis&&i!==Math.abs(view[2])-1);
 const r=drill.diameter/2;
 const a=[...drill.start],b=[...a],c=[...a],d=[...a];
 a[axis]-=r;b[axis]+=r;c[axis]+=r;d[axis]-=r;
 c[drill.axis]+=drill.direction*drill.depth;d[drill.axis]+=drill.direction*drill.depth;
 return [[a,b],[b,c],[c,d],[d,a]];
}

export function cabinetProjection(parts,extraDrills=[]){
 const drills=[...parts.flatMap(drillsFor),...extraDrills];
 const drawingParts=parts.filter(p=>p.solid).map(p=>p.solid.drawingLayers?{...p,solid:{...p.solid,layers:p.solid.drawingLayers}}:p);
 const faces=mesh({parts:drawingParts});
 const byId=new Map();
 for(const face of faces){
  if(!byId.has(face.id))byId.set(face.id,[]);
  byId.get(face.id).push(face);
 }
 const edges=drawingParts.flatMap(part=>actualEdges(byId.get(part.id)??[],part));
 return (view,toSheet)=>{
  const axes=directions[view];
  const project=p=>axes.map(i=>Math.sign(i)*p[Math.abs(i)-1]);
  const occluders=faces.map(f=>projectedFace(f,project,project)).filter(Boolean);
  const projected=new Map();
  for(const [p,q] of [...edges,...drills.flatMap(drill=>drillRims(drill,axes))]){
   const a=project(p),b=project(q),delta=sub(b,a);
   const from=a.slice(0,2),to=b.slice(0,2),axis=lineAxis(from,to);
   if(!axis)continue;
   const box=bounds([a,b]);
   const hidden=[];
   for(const face of occluders){
    if(!intersects(box,face.bound))continue;
    const range=covered(a,b,face);
    if(range){
     hidden.push(range);
     if(range[0]<EPS&&range[1]>1-EPS)break;
    }
   }
   hidden.sort((a,b)=>a[0]-b[0]);
   const ranges=[];
   let t=0;
   for(const [lo,hi] of hidden){
    if(lo>t+EPS)ranges.push([t,lo,false]);
    if(hi>Math.max(t,lo)+EPS)ranges.push([Math.max(t,lo),hi,true]);
    t=Math.max(t,hi);
   }
   if(t<1-EPS)ranges.push([t,1,false]);
   if(!projected.has(axis.key))projected.set(axis.key,{...axis,ranges:[]});
   for(const [lo,hi,hidden] of ranges){
    const ends=[lo,hi].map(t=>dot(sum(from,delta,t),axis.dir)).sort((a,b)=>a-b);
    projected.get(axis.key).ranges.push([...ends,hidden]);
   }
  }
  const lines={hidden:[],visible:[]};
  for(const {dir,origin,ranges} of projected.values()){
   const limits=unique(ranges.flatMap(r=>r.slice(0,2)));
   let run=null;
   const append=()=>{
    if(!run)return;
    const [a,b]=run.slice(0,2).map(t=>toSheet(...sum(origin,dir,t)));
    if(Math.hypot(...sub(a,b))>=.05)
     lines[run[2]?'hidden':'visible'].push('M '+numbers(a)+' L '+numbers(b));
   };
   for(let i=1;i<limits.length;i++){
    const a=limits[i-1],b=limits[i],mid=(a+b)/2;
    const hits=ranges.filter(r=>r[0]<=mid&&r[1]>=mid);
    if(!hits.length){append();run=null;continue;}
    const hidden=hits.every(r=>r[2]);
    // A visible edge has priority wherever both line types coincide.
    if(run&&run[2]===hidden)run[1]=b;
    else{append();run=[a,b,hidden];}
   }
   append();
  }
  const hiddenAt=p=>occluders.some(face=>intersects([p[0],p[0],p[1],p[1]],face.bound)&&covered(p,p,face));
  return ['hidden','visible'].map(kind=>lines[kind].length?'<path class="'+kind+'-edge" d="'+lines[kind].join(' ')+'"/>':'').join('')
   +drills.map(drill=>drillProjection(drill,axes,toSheet,hiddenAt)).join('');
 };
}
