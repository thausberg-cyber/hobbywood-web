// dev04: common depth-tested raster preview. Not a manufacturing drawing.
import {decorFor,decorColors,decorPixel} from './preview-decor.mjs?v=bauhaus-dekore';
const directions={axonometric:[1,1,.8],cabinetFront:[.25,1,.2],front:[0,1,0],side:[1,0,0],top:[0,0,1],underside:[1,1,-.8],undersideFront:[1,-1,-.8],back:[0,-1,0],left:[-1,0,0],bottom:[0,0,-1]};
export const orbitPitchLimit=Math.PI/2-.01;
export function viewElevation(view){
  const [x,y,z]=directions[view];
  return Math.atan2(z,Math.hypot(x,y));
}
function createRenderer(){
  const axes=['X','Y','Z'];
  const check=(v,m)=>{if(!v)throw Error(m)};
  const sub=(a,b)=>a.map((x,i)=>x-b[i]), add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const d=Math.hypot(...a);check(d>1e-12,'Kamerarichtung oder Normalenvektor ungültig');return mul(a,1/d)};
  const mean=vs=>vs[0].map((_,i)=>vs.reduce((s,v)=>s+v[i],0)/vs.length);
  const rgb=(p)=>decorColors[decorFor(p)]??p.previewColor??(p.shape==='envelope'?[171,186,193]:p.material==='oak'?[205,166,115]:[186,160,119]);
  const orbitMeshes=new WeakMap();
  function mesh(result,{hidePurchased=false,hiddenIds=[]}={}){
    const faces=[]; const hidden=new Set(hiddenIds);
    for(const [index,b] of result.parts.entries()){
      if(hidden.has(b.id)||hidePurchased&&b.shape==='envelope')continue;
      const shade=rgb(b),part=index+1,decor=decorFor(b);
      function prism(poly,lo,hi,axis,uv){
        if(poly.length<3||hi<=lo)return;
        const to3=(p,z)=>{const a=[0,0,0];a[axis]=z;a[uv[0]]=p[0];a[uv[1]]=p[1];return add(a,b.origin)};
        const low=poly.map(p=>to3(p,lo)),high=poly.map(p=>to3(p,hi)),center=mean([...low,...high]);
        function face(vs){
          let normal=null;
          for(let i=1;i<vs.length-1;i++){const c=cross(sub(vs[i],vs[0]),sub(vs[i+1],vs[0]));if(Math.hypot(...c)>1e-10){normal=norm(c);break;}}
          if(!normal)return;
          if(dot(normal,sub(mean(vs),center))<0)normal=mul(normal,-1);
          faces.push({vertices:vs,normal,part,id:b.id,color:shade,decor,envelope:b.shape==='envelope'});
          check(faces.length<=150000,'Darstellungsgeometrie zu komplex');
        }
        face(low);face(high);
        for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;face([low[i],low[j],high[j],high[i]]);}
      }
      if(b.solid){
        const axis=axes.indexOf(b.solid.axis),uv=b.solid.uvAxes.map(a=>axes.indexOf(a));
        for(const layer of b.solid.layers)for(const cell of layer.cells)prism(cell,layer.low,layer.high,axis,uv);
        for(const e of b.solid.extensions??[]){
          const d=e.origin.map((x,i)=>x-b.origin[i]),s=e.size;
          prism([[d[0],d[1]],[d[0]+s[0],d[1]],[d[0]+s[0],d[1]+s[1]],[d[0],d[1]+s[1]]],d[2],d[2]+s[2],2,[0,1]);
        }
      }else if(b.shape==='cylinder'){
        const r=b.size[0]/2,poly=Array.from({length:96},(_,i)=>[r+r*Math.cos(i*Math.PI/48),r+r*Math.sin(i*Math.PI/48)]);
        prism(poly,0,b.size[2],2,[0,1]);
      }else if(b.shape==='envelope'){
        prism([[0,0],[b.size[0],0],[b.size[0],b.size[1]],[0,b.size[1]]],0,b.size[2],2,[0,1]);
      }else throw Error('Unbekannte Darstellungsgeometrie '+b.id);
    }
    return faces;
  }
  function render(result,opts={}){
    const {width=640,height=480,view='axonometric',mode='orthographic',hidePurchased=false,hiddenIds=[],background=[248,247,243],rotation=null}=opts;
    check(Number.isInteger(width)&&Number.isInteger(height)&&width>=64&&height>=64&&width<=1600&&height<=1600,'Ungültige Bildgröße');
    check(['orthographic','perspective'].includes(mode),'Unbekannte Projektionsart');
    const d=Object.hasOwn(directions,view)?directions[view]:null;check(d,'Unbekannte Ansicht');
    let facing=norm(d);
    const rotated=rotation&&(rotation.yaw!==0||rotation.pitch!==0);
    if(rotated){
      const yaw=Math.atan2(d[1],d[0])+rotation.yaw;
      const pitch=Math.max(-orbitPitchLimit,Math.min(orbitPitchLimit,viewElevation(view)+rotation.pitch));
      facing=[Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)];
    }
    const reference=(!rotated&&Math.abs(facing[2])>.999)?[0,1,0]:[0,0,1];
    // Front image: X increases to the right, top image: Y increases downwards.
    const right=view==='top'&&!rotated?[1,0,0]:norm(cross(facing,reference)),up=view==='top'&&!rotated?[0,-1,0]:norm(cross(right,facing));
    const orbit=rotation&&mode==='orthographic'&&!hidePurchased&&!hiddenIds.length;
    let geometry=orbit?orbitMeshes.get(result):null;
    if(!geometry){
      const faces=mesh(result,{hidePurchased,hiddenIds});
      const vertices=[...new Set(faces.flatMap(f=>f.vertices))];
      const mins=[0,1,2].map(i=>vertices.reduce((m,v)=>Math.min(m,v[i]),Infinity));
      const maxs=[0,1,2].map(i=>vertices.reduce((m,v)=>Math.max(m,v[i]),-Infinity));
      geometry={faces,vertices,center:mul(add(mins,maxs),.5),radius:Math.max(1,Math.hypot(...sub(maxs,mins))/2)};
      if(orbit)orbitMeshes.set(result,geometry);
    }
    const {faces:fs,vertices,center,radius}=geometry;
    const pixels=new Uint8ClampedArray(width*height*4),depth=new Float64Array(width*height).fill(-Infinity),owners=new Int32Array(width*height),surface=new Float32Array(width*height*3),gradients=new Float64Array(width*height*2);
    const backdrop=[...background,255];
    for(let i=0;i<pixels.length;i+=4)pixels.set(backdrop,i);
    if(!fs.length)return {width,height,pixels,owners,depth,meta:{view,mode,faces:0,scale:null,hasApproximation:false,excludedDrills:[],envelopes:[],fabricationReleased:false}};
    const distance=radius*3.8;
    const project=p=>{const q=sub(p,center),z=dot(q,facing),w=distance-z,s=mode==='perspective'?distance/w:1;return [dot(q,right)*s,-dot(q,up)*s,mode==='perspective'?1/w:z];};
    let scale=Math.min(width,height)*.92/(2*radius),mid=[0,0];
    if(!orbit){
      const projected=vertices.map(project),lo=[0,1].map(i=>projected.reduce((m,v)=>Math.min(m,v[i]),Infinity)),hi=[0,1].map(i=>projected.reduce((m,v)=>Math.max(m,v[i]),-Infinity));
      scale=Math.min((width-28)/Math.max(1,hi[0]-lo[0]),(height-28)/Math.max(1,hi[1]-lo[1]));
      mid=mul(add(lo,hi),.5);
    }
    const screen=new Map(vertices.map(p=>{const v=project(p);return [p,[(v[0]-mid[0])*scale+width/2,(v[1]-mid[1])*scale+height/2,v[2]]];}));
    const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
    const light=norm(add(add(mul(facing,.7),mul(up,.8)),mul(right,-.35)));
    for(const f of fs){
      const ps=f.vertices.map(vertex=>screen.get(vertex)),lighting=.68+.32*Math.max(0,dot(f.normal,light)),color=f.color.map(v=>Math.round(v*lighting));
      const rgba=[...color,255];
      // Do not cull internal or back faces: depth testing yields the visible surface.
      for(let j=1;j<ps.length-1;j++){
        const a=ps[0],b=ps[j],c=ps[j+1],area=edge(a,b,c[0],c[1]);
        if(Math.abs(area)<1e-10)continue;
        const gx=((b[2]-a[2])*(c[1]-a[1])-(c[2]-a[2])*(b[1]-a[1]))/area,gy=((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))/area;
        const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
          const u=edge(b,c,x+.5,y+.5)/area,v=edge(c,a,x+.5,y+.5)/area,w=1-u-v;
          if(u< -1e-9||v< -1e-9||w< -1e-9)continue;
          const i=y*width+x,z=u*a[2]+v*b[2]+w*c[2];
          if(z<=depth[i]+1e-11)continue;
          depth[i]=z;owners[i]=f.part;surface.set(f.normal,i*3);gradients[i*2]=gx;gradients[i*2+1]=gy;
          if(f.decor){const p=f.vertices[0].map((_,axis)=>u*f.vertices[0][axis]+v*f.vertices[j][axis]+w*f.vertices[j+1][axis]);pixels.set([...decorPixel(f.decor,...p,f.normal).map(c=>Math.round(c*lighting)),255],i*4);}
          else pixels.set(rgba,i*4);
        }
      }
    }
    // Draw only depth-resolved visible boundaries; no hidden-line or manufacturing claim.
    const ink=new Uint8Array(width*height);
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const i=y*width+x;if(!owners[i])continue;
      for(const j of [i-1,i+1,i-width,i+width]){
        if(owners[i]!==owners[j]){ink[i]=1;break;}
        const n=i*3,m=j*3;
        const normalDot=surface[n]*surface[m]+surface[n+1]*surface[m+1]+surface[n+2]*surface[m+2];
        if(normalDot<.75 && depth[i]>=depth[j]-1e-8){ink[i]=1;break;}
        const dx=j%width-x,dy=Math.floor(j/width)-y,predicted=depth[i]+gradients[i*2]*dx+gradients[i*2+1]*dy;
        const tolerance=mode==='perspective'?1e-10:1e-6;
        if(predicted-depth[j]>tolerance){ink[i]=1;break;}
      }
    }
    for(let i=0;i<ink.length;i++)if(ink[i])for(let c=0;c<3;c++)pixels[i*4+c]=Math.round(pixels[i*4+c]*.57);
    const visibleParts=result.parts.filter(p=>!hiddenIds.includes(p.id)&&!(hidePurchased&&p.shape==='envelope'));
    return {width,height,pixels,owners,depth,meta:{view,mode,faces:fs.length,scale:mode==='orthographic'?scale:null,hasApproximation:visibleParts.some(p=>p.solid?.approximate||p.shape==='cylinder'),excludedDrills:visibleParts.flatMap(p=>(p.solid?.excludedDrillIds??[]).map(id=>p.id+'/'+id)),envelopes:visibleParts.filter(p=>p.shape==='envelope').map(p=>p.id),fabricationReleased:false}};
  }
  return {mesh,render};
}
export const {mesh,render}=createRenderer();
