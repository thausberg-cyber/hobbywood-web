import {planInteriorJoint} from './interior-joints.mjs';
import {mitreJoint} from './mitre-joints.mjs';
// Universal constructive kernel, stage 1. No furniture-specific rules.
function createGeometry(){
  const eps=1e-7;
  const check=(v,m)=>{if(!v)throw Error(m)};
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;
  const absArea=p=>Math.abs(area(p));
  const equal=(a,b)=>Math.abs(a[0]-b[0])<eps&&Math.abs(a[1]-b[1])<eps;
  const on=(a,b,p)=>Math.abs(cross(a,b,p))<eps&&p.every((v,i)=>v>=Math.min(a[i],b[i])-eps&&v<=Math.max(a[i],b[i])+eps);
  function intersect(a,b,c,d){
    const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b);
    return (x>eps&&y< -eps||x< -eps&&y>eps)&&(u>eps&&v< -eps||u< -eps&&v>eps)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
  }
  function clean(p){
    let out=[];
    for(const v of p)if(!out.length||!equal(out[out.length-1],v))out.push(v);
    if(out.length>1&&equal(out[0],out[out.length-1]))out.pop();
    let changed=true;
    while(changed&&out.length>3){changed=false;for(let i=0;i<out.length;i++){if(on(out[(i+out.length-1)%out.length],out[(i+1)%out.length],out[i])){out.splice(i,1);changed=true;break;}}}
    return out;
  }
  function contour(raw,uv,expr){
    check(Array.isArray(raw)&&raw.length>=3&&raw.length<=80,'Kontur benötigt 3 bis 80 Eckpunkte');
    let p=raw.map(v=>{check(Array.isArray(v)&&v.length===2,'Konturpunkt benötigt zwei Koordinaten');return v.map(x=>expr(x))});
    check(p.every((v,i)=>!equal(v,p[(i+1)%p.length])),'Doppelte Konturpunkte');
    check(p.every(v=>v.every((x,i)=>x>=0&&x<=uv[i])),'Kontur außerhalb der Bauteilgrenzen');
    for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
      if(j===i+1||i===0&&j===p.length-1)continue;
      check(!intersect(p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length]),'Kontur überschneidet sich selbst');
    }
    p=clean(p);check(absArea(p)>eps,'Kontur hat keine Fläche');
    if(area(p)<0)p.reverse();
    for(let k=0;k<2;k++)check(Math.min(...p.map(v=>v[k]))===0&&Math.max(...p.map(v=>v[k]))===uv[k],'Kontur und deklarierte Hüllmaße stimmen nicht überein');
    return p;
  }
  function triangulate(p){
    const remaining=p.slice(),tris=[];
    const inTri=(p,a,b,c)=>cross(a,b,p)>=-eps&&cross(b,c,p)>=-eps&&cross(c,a,p)>=-eps;
    while(remaining.length>3){
      let ear=-1;
      for(let i=0;i<remaining.length;i++){
        const a=remaining[(i+remaining.length-1)%remaining.length],b=remaining[i],c=remaining[(i+1)%remaining.length];
        if(cross(a,b,c)<=eps)continue;
        if(remaining.some(x=>x!==a&&x!==b&&x!==c&&inTri(x,a,b,c)))continue;
        tris.push([a,b,c]);ear=i;break;
      }
      check(ear!==-1,'Kontur lässt sich nicht zuverlässig zerlegen');remaining.splice(ear,1);
    }
    tris.push(remaining);return tris;
  }
  // Clip a convex cell to an axis-aligned half plane. Keeps disjoint cells.
  function clip(p,k,b,sign){
    if(!p.length)return [];
    const result=[];
    for(let i=0;i<p.length;i++){
      const a=p[i],c=p[(i+1)%p.length],da=sign*(a[k]-b),dc=sign*(c[k]-b);
      if(da>=0)result.push(a);
      if((da<0&&dc>0)||(da>0&&dc<0)){
        const t=da/(da-dc),v=a.map((x,j)=>x+t*(c[j]-x));v[k]=b;result.push(v);
      }
    }
    const q=clean(result);return q.length>=3&&absArea(q)>eps?q:[];
  }
  const limits=r=>[[0,r[0],1],[0,r[2],-1],[1,r[1],1],[1,r[3],-1]];
  function insideRect(p,r){for(const [k,b,s] of limits(r))p=clip(p,k,b,s);return p;}
  function subtractRect(p,r){
    const cells=[];for(const [k,b,s] of limits(r)){
      const outside=clip(p,k,b,-s);if(outside.length)cells.push(outside);
      p=clip(p,k,b,s);if(!p.length)break;
    }return cells;
  }
  const sumArea=cells=>cells.reduce((s,p)=>s+absArea(p),0);

  // Convex polygon clipping: positive side of an oriented segment.
  function halfplane(p,a,b,sign){
    if(!p.length)return [];
    const result=[];
    for(let i=0;i<p.length;i++){
      const u=p[i],v=p[(i+1)%p.length],du=sign*cross(a,b,u),dv=sign*cross(a,b,v);
      if(du>=0)result.push(u);
      if((du<0&&dv>0)||(du>0&&dv<0)){
        const t=du/(du-dv);result.push(u.map((x,j)=>x+t*(v[j]-x)));
      }
    }
    const q=clean(result);return q.length>=3&&absArea(q)>eps?q:[];
  }
  function subtractPolygon(p,cut){
    // Avoid fragmenting disjoint convex cells into unnecessary slivers.
    if(!insidePolygon(p,cut).length)return [p];
    const cells=[];
    for(let i=0;i<cut.length;i++){
      const a=cut[i],b=cut[(i+1)%cut.length],outside=halfplane(p,a,b,-1);
      if(outside.length)cells.push(outside);
      p=halfplane(p,a,b,1);if(!p.length)break;
    }
    return cells;
  }
  function insidePolygon(p,cut){
    for(let i=0;i<cut.length;i++)p=halfplane(p,cut[i],cut[(i+1)%cut.length],1);
    return p;
  }
  function drillPolygon(center,r){
    // Inscribed 96-gon, with explicit radial error in output.
    return Array.from({length:96},(_,i)=>[center[0]+r*Math.cos(2*Math.PI*i/96),center[1]+r*Math.sin(2*Math.PI*i/96)]);
  }
  function edgeOffset(e,z,t){
    const d=e.side==='min'?z:t-z;
    if(d>=e.amount)return 0;
    return e.kind==='chamfer'?e.amount-d:e.amount-Math.sqrt(Math.max(0,e.amount*e.amount-(e.amount-d)**2));
  }

  function build(b,size,expr,rectFeatures,drills=[],edgeFeatures=[]){
    const axes=['X','Y','Z'],axis=axes.indexOf(b.thicknessAxis);
    check(axis>=0,'Materialdicke fehlt');
    const uv=[0,1,2].filter(i=>i!==axis),[w,h]=uv.map(i=>size[i]),t=size[axis];
    const p=b.shape==='prism'?contour(b.contour,[w,h],expr):[[0,0],[w,0],[w,h],[0,h]];
    const cells=b.shape==='prism'?triangulate(p):[p];
    const cuts=[];
    for(const f of rectFeatures){
      if(f.kind==='polygon-cut'){
        check(Object.keys(f).sort().join(',')==='end,id,kind,polygon,start','Ungültiger Polygonabtrag');
        const low=expr(f.start),high=expr(f.end);
        check(low>=0&&high>low&&high<=t&&Array.isArray(f.polygon)&&f.polygon.length>=3&&f.polygon.length<=12,'Polygonabtrag außerhalb der Bauteilgrenzen');
        let polygon=f.polygon.map(v=>{check(Array.isArray(v)&&v.length===2,'Polygonpunkt ungültig');return v.map(x=>expr(x))});
        check(polygon.every(v=>v[0]>=0&&v[0]<=w&&v[1]>=0&&v[1]<=h),'Polygonabtrag außerhalb der Konturgrenzen');
        if(area(polygon)<0)polygon.reverse();
        check(polygon.every((v,i)=>cross(v,polygon[(i+1)%polygon.length],polygon[(i+2)%polygon.length])>eps)&&absArea(polygon)>eps,'Polygonabtrag muss streng konvex sein');
        const inside=sumArea(cells.map(q=>insidePolygon(q,polygon)).filter(q=>q.length));
        check(Math.abs(inside-absArea(polygon))<=Math.max(eps,absArea(polygon)*1e-9),'Polygonabtrag außerhalb der Kontur');
        cuts.push({...f,polygon,start:low,end:high,low,high});
        continue;
      }
      if(f.kind==='mitre-back-seat'){
        check(b.shape==='prism'&&b.thicknessAxis==='Y'&&Object.keys(f).sort().join(',')==='end,id,kind,max,min,start','Ungültiger Gehrungs-Rückwandsitz');
        check(Array.isArray(f.min)&&f.min.length===2&&Array.isArray(f.max)&&f.max.length===2,'Rückwandsitz benötigt Rechteck');
        const lo=f.min.map(x=>expr(x)),hi=f.max.map(x=>expr(x)),low=expr(f.start),high=expr(f.end),r=[...lo,...hi];
        check(lo.every((v,i)=>v>=0&&v<hi[i])&&hi[0]<=w&&hi[1]<=h&&low>=0&&high>low&&high<t,'Rückwandsitz außerhalb des Bauteils');
        const inside=sumArea(cells.map(q=>insideRect(q,r)).filter(q=>q.length));
        check(inside>eps&&inside<absArea(p)-eps,'Rückwandsitz entfernt kein Material oder gesamten Querschnitt');
        cuts.push({...f,min:lo,max:hi,start:low,end:high,low,high,r});
        continue;
      }
      check(Object.keys(f).sort().join(',')==='axis,depth,id,kind,max,min,side'&&f.axis===b.thicknessAxis&&['min','max'].includes(f.side),'Bearbeitung benötigt Dickenachse, Fläche, Rechteck und Tiefe: '+f.id);
      check(Array.isArray(f.min)&&f.min.length===2&&Array.isArray(f.max)&&f.max.length===2,'Bearbeitungsrechteck ungültig '+f.id);
      const lo=f.min.map(x=>expr(x)),hi=f.max.map(x=>expr(x)),dep=expr(f.depth),r=[...lo,...hi];
      check(lo.every((v,i)=>v>=0&&v<hi[i])&&hi[0]<=w&&hi[1]<=h&&dep>0&&dep<=t,'Bearbeitung außerhalb des Bauteils '+f.id);
      const rectArea=(hi[0]-lo[0])*(hi[1]-lo[1]);
      const inside=sumArea(cells.map(q=>insideRect(q,r)).filter(q=>q.length));
      check(Math.abs(inside-rectArea)<=Math.max(eps,rectArea*1e-9),'Bearbeitungsrechteck außerhalb der Kontur '+f.id);
      const corners=[[lo[0],lo[1]],[hi[0],lo[1]],[hi[0],hi[1]],[lo[0],hi[1]]];
      const touches=corners.some(c=>p.some((a,i)=>on(a,p[(i+1)%p.length],c)));
      const edge=p.some((a,i)=>corners.some((c,j)=>on(a,p[(i+1)%p.length],c)&&on(a,p[(i+1)%p.length],corners[(j+1)%4])));
      if(f.kind==='rebate')check(edge&&dep<t,'Falz muss an einer Konturkante liegen und Restdicke lassen '+f.id);
      if(f.kind==='groove')check(dep<t,'Nut muss Restdicke lassen '+f.id);
      if(f.kind==='pocket')check(!touches&&dep<t,'Tasche muss innen liegen und Restdicke lassen '+f.id);
      if(f.kind==='cutout')check(dep===t,'Ausschnitt muss durchgehend sein '+f.id);
      const low=f.side==='min'?0:t-dep,high=f.side==='min'?dep:t;
      cuts.push({...f,min:lo,max:hi,depth:dep,low,high,r});
    }
    const holes=[];
    for(const f of drills.filter(d=>d.axis===b.thicknessAxis)){
      const radius=f.diameter/2,polygon=drillPolygon(f.center,radius);
      const inside=sumArea(cells.map(q=>insidePolygon(q,polygon)).filter(q=>q.length));
      // Circle vs. polygon contour: additionally test distance to every outer boundary.
      const distance=(a,b,c)=>{const dx=b[0]-a[0],dy=b[1]-a[1],s=Math.max(0,Math.min(1,((c[0]-a[0])*dx+(c[1]-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(c[0]-a[0]-s*dx,c[1]-a[1]-s*dy);};
      check(Math.abs(inside-absArea(polygon))<=Math.max(eps,absArea(polygon)*1e-9)&&p.every((a,i)=>distance(a,p[(i+1)%p.length],f.center)>=radius-eps),'Bohrung außerhalb der Kontur '+f.id);
      holes.push({...f,polygon,low:f.side==='min'?0:t-f.depth,high:f.side==='min'?f.depth:t,radius});
    }
    const edges=[],seen=new Set();
    for(const f of edgeFeatures){
      check(b.shape==='box'&&Object.keys(f).sort().join(',')==='amount,axis,edge,id,kind,side'&&f.axis===b.thicknessAxis&&['min','max'].includes(f.side)&&['uMin','uMax','vMin','vMax'].includes(f.edge),'Kantenprofil nur an vollständigen geraden Quaderkanten '+f.id);
      const amount=expr(f.amount),key=f.side+'/'+f.edge;
      check(!seen.has(key)&&amount>0&&amount<t&&amount<(f.edge[0]==='u'?w:h),'Ungültiges oder doppeltes Kantenprofil '+f.id);
      seen.add(key);edges.push({...f,amount});
    }
    for(const e of edges){
      const opposite=edges.find(f=>f.edge===e.edge&&f.side!==e.side);
      check(!opposite||e.amount+opposite.amount<t,'Kantenprofile beider Seiten überschneiden sich');
      const other=edges.find(f=>f.edge[0]===e.edge[0]&&f.edge!==e.edge&&f.side===e.side);
      check(!other||e.amount+other.amount<(e.edge[0]==='u'?w:h),'Gegenüberliegende Kantenprofile überschneiden sich');
    }
    // Slice approximation: 64 depth intervals per profile; exact cuts retained at all endpoints.
    const breaks=edges.flatMap(e=>Array.from({length:65},(_,i)=>e.side==='min'?e.amount*i/64:t-e.amount*i/64));
    const buildLayers=bores=>{
      const heights=[...new Set([0,t,...cuts.flatMap(c=>[c.low,c.high]),...bores.flatMap(c=>[c.low,c.high]),...breaks])].sort((a,b)=>a-b);
      const layers=[];
      for(let i=0;i<heights.length-1;i++){
        const low=heights[i],high=heights[i+1],mid=(low+high)/2;
        let solid=cells;
        for(const e of edges){
          const inset=edgeOffset(e,mid,t);
          if(inset<=0)continue;
          const axis=e.edge[0]==='u'?0:1, isMin=e.edge.endsWith('Min'),boundary=isMin?inset:(axis===0?w:h)-inset;
          solid=solid.map(q=>clip(q,axis,boundary,isMin?1:-1)).filter(q=>q.length);
        }
        for(const c of bores)if(mid>c.low&&mid<c.high){
          solid=solid.flatMap(q=>subtractPolygon(q,c.polygon));check(solid.length<=2000,'Bohrungsgeometrie zu komplex');
        }
        for(const c of cuts)if(mid>c.low&&mid<c.high){
          solid=solid.flatMap(q=>c.polygon?subtractPolygon(q,c.polygon):subtractRect(q,c.r));check(solid.length<=2000,'Bearbeitungsgeometrie zu komplex');
        }
        layers.push({low,high,cells:solid,area:sumArea(solid)});
      }
      return layers;
    };
    const layers=buildLayers(holes);
    const initialVolume=absArea(p)*t,netVolume=layers.reduce((v,l)=>v+l.area*(l.high-l.low),0);
    check(netVolume>eps,'Bearbeitungen entfernen das gesamte Bauteil');
    const excluded=drills.filter(d=>d.axis!==b.thicknessAxis).map(d=>d.id);
    return {axis:b.thicknessAxis,uvAxes:uv.map(i=>axes[i]),contour:p,initialVolume,netVolume,removedVolume:initialVolume-netVolume,layers,cuts:cuts.map(({r,low,high,...f})=>f),edgeProfiles:edges,drillGeometry:holes.map(f=>({id:f.id,segments:96,radialErrorMm:f.radius*(1-Math.cos(Math.PI/96))})),excludedDrillIds:excluded,volumeExcludesDrills:excluded.length>0,...(holes.length?{drawingLayers:buildLayers([])}:{}),approximate:edges.length>0||holes.length>0,profileSlicesPerEdge:edges.length?64:0};
  }
  return {build};
}

function createKernel(){
  const geometry=createGeometry();
  const fail=(m)=>{throw new Error(m)};
  const check=(c,m)=>{if(!c)fail(m)};
  const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const own=(o,k)=>Object.hasOwn(o,k);
  const clone=x=>JSON.parse(JSON.stringify(x));
  const idOk=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(x)&&!['constructor','prototype'].includes(x);
  const num=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1000000;
  const rounded=x=>Math.round(x*1000)/1000;
  const exact=(o,required,optional=[])=>isObj(o)&&required.every(k=>own(o,k))&&Object.keys(o).every(k=>required.includes(k)||optional.includes(k));
  function indexed(xs,label,max=500){
    check(Array.isArray(xs)&&xs.length<=max,label+': ungültige Liste');
    const result=new Map();
    for(const x of xs){check(isObj(x)&&idOk(x.id)&&!result.has(x.id),label+': ungültige oder doppelte ID');result.set(x.id,x);}
    return result;
  }
  function evaluateModel(p){
    check(exact(p,['schema','id','revision','parameters','materials','groups','parts','connections'],['title','notes','guards'])&&p.schema===1&&idOk(p.id)&&Number.isSafeInteger(p.revision)&&p.revision>=0,'Ungültiges Projekt');
    const params=indexed(p.parameters,'Parameter',300), materials=indexed(p.materials,'Material',100),groups=indexed(p.groups,'Baugruppen',100),parts=indexed(p.parts,'Bauteile'),connections=indexed(p.connections,'Verbindungen');
    for(const q of params.values())check(exact(q,['id','expr','editable'])&&typeof q.editable==='boolean'&&(!q.editable||num(q.expr)),'Ungültiger Parameter '+q.id);
    for(const m of materials.values())check(exact(m,['id','name','kind'])&&typeof m.name==='string'&&m.name.length>0&&['wood','technicalWood','panel','purchased'].includes(m.kind),'Ungültiges Material '+m.id);
    for(const g of groups.values())check(exact(g,['id','name'])&&typeof g.name==='string'&&g.name.length>0,'Ungültige Baugruppe '+g.id);
    const values=new Map(),visiting=new Set();
    function parameter(id){
      check(params.has(id),'Unbekannte Maßreferenz '+id);
      if(values.has(id))return values.get(id);
      check(!visiting.has(id),'Zyklische Maßabhängigkeit '+id);
      visiting.add(id);const v=expression(params.get(id).expr);visiting.delete(id);values.set(id,v);return v;
    }
    function expression(e,depth=0){
      check(depth<=24,'Maßausdruck zu tief');
      if(num(e))return rounded(e);
      if(exact(e,['ref'])&&idOk(e.ref))return parameter(e.ref);
      if(exact(e,['op','args'])&&e.op==='ifPositive'&&Array.isArray(e.args)&&e.args.length===3)return expression(e.args[expression(e.args[0],depth+1)>0?1:2],depth+1);
      check(exact(e,['op','args'])&&Array.isArray(e.args)&&e.args.length===2,'Ungültiger Maßausdruck');
      const [a,b]=e.args.map(x=>expression(x,depth+1));
      let v;switch(e.op){case '+':v=a+b;break;case '-':v=a-b;break;case '*':v=a*b;break;case '/':check(b!==0,'Division durch null');v=a/b;break;default:fail('Unbekannter Rechenoperator');}
      check(num(v),'Maßergebnis außerhalb des Bereichs');return rounded(v);
    }
    for(const k of params.keys())parameter(k);
    for(const guard of indexed(p.guards??[],'Maßprüfregeln',200).values()){
      check(exact(guard,['id','left','right','op','message'])&&['<=','<','>=','>','=='].includes(guard.op)&&typeof guard.message==='string'&&guard.message.length<=300,'Ungültige Maßprüfregel');
      const a=expression(guard.left),b=expression(guard.right);
      const ok=guard.op==='<='?a<=b:guard.op==='<'?a<b:guard.op==='>='?a>=b:guard.op==='>'?a>b:a===b;
      check(ok,guard.message);
    }
    const vector=(v,label)=>{check(Array.isArray(v)&&v.length===3,label+': drei Achsen erforderlich');return v.map(x=>expression(x));};
    const evaluated=[];
    for(const b of parts.values()){
      check(exact(b,['id','name','group','material','shape','origin','size','grain'],['features','thicknessAxis','contour','extrusionAxis','presentIf'])&&typeof b.name==='string'&&b.name.length>0&&groups.has(b.group)&&materials.has(b.material),'Ungültiges Bauteil '+b.id);
      check(['box','prism','cylinder','envelope'].includes(b.shape),'Nicht unterstützte Geometrie '+b.id);
      check(['X','Y','Z','none'].includes(b.grain),'Ungültige Faserrichtung '+b.id);
      if(own(b,'presentIf')&&expression(b.presentIf)<=0)continue;
      const m=materials.get(b.material);
      check((b.shape==='envelope')===(m.kind==='purchased'),'Zukaufteil muss als Hüllkörper gekennzeichnet sein: '+b.id);
      check(!['wood','technicalWood'].includes(m.kind)||b.grain!=='none','Faserrichtung für Massivholz fehlt: '+b.id);
      const origin=vector(b.origin,b.id),size=vector(b.size,b.id);
      check(size.every(v=>v>0),'Nicht positives Bauteilmaß '+b.id);
      check(b.shape!=='cylinder'||size[0]===size[1],'Zylinder: Durchmesser X/Y muss gleich sein');
      const max=origin.map((v,i)=>rounded(v+size[i]));check(max.every(num),'Geometrie außerhalb des Bereichs');
      const axes=['X','Y','Z'],axis=axes.indexOf(b.grain),thickness=axes.indexOf(b.thicknessAxis);
      const isPlate=b.shape==='box'||b.shape==='prism';
      check((b.shape==='prism')===own(b,'contour'),'Kontur nur bei Prismengeometrie erforderlich');
      if(isPlate)check(thickness>=0&&thickness!==axis,'Materialdicke muss als eigene Achse definiert sein: '+b.id);
      if(own(b,'extrusionAxis'))check(axes.includes(b.extrusionAxis)&&(b.shape==='prism'&&(!b.features||b.features.every(f=>f.kind==='mitre-back-seat'))||b.shape==='box'&&Array.isArray(b.features)&&b.features.length>0&&b.features.every(f=>f.kind==='polygon-cut')),'Abweichende Extrusionsachse nur bei unterstützten Bearbeitungen');
      if(b.shape==='cylinder')check(b.grain==='Z'||b.grain==='none','Zylinder: Faserrichtung muss entlang der Zylinderachse liegen');
      const planar=[0,1,2].filter(i=>i!==thickness);
      const length=axis<0?planar[0]:axis;
      const width=planar.find(i=>i!==length);
      const dims=isPlate?[size[length],size[width],size[thickness]]:b.shape==='cylinder'?[size[2],size[0],size[1]]:size.slice();
      const features=[],rectFeatures=[],edgeFeatures=[];
      const slotFeatures=[];
      for(const f of indexed(b.features??[],'Bearbeitungen '+b.id,100).values()){
        if(f.kind==='biscuit-slot'){
          check(b.shape==='box'&&exact(f,['id','kind','axis','side','min','max','depth'])&&['X','Y','Z'].includes(f.axis)&&['min','max'].includes(f.side),'Ungültige Flachdübelfräsung '+f.id);
          const ax=axes.indexOf(f.axis),uv=[0,1,2].filter(i=>i!==ax);
          check(Array.isArray(f.min)&&f.min.length===2&&Array.isArray(f.max)&&f.max.length===2,'Fräsgrenzen ungültig');
          const lo=f.min.map(x=>expression(x)),hi=f.max.map(x=>expression(x)),dep=expression(f.depth);
          check(lo.every((v,i)=>v>=0&&v<hi[i]&&hi[i]<=size[uv[i]])&&dep>0&&dep<size[ax],'Flachdübelfräsung außerhalb Bauteil '+f.id);
          slotFeatures.push({...f,min:lo,max:hi,depth:dep,geometry:'envelope-only'});
          continue;
        }
        if(['groove','rebate','pocket','cutout','mitre-back-seat','polygon-cut'].includes(f.kind)){check(isPlate,'Bearbeitung nur an Plattenkörpern');rectFeatures.push(f);continue;}
        if(['chamfer','roundover'].includes(f.kind)){check(isPlate,'Kantenprofil nur an Plattenkörpern');edgeFeatures.push(f);continue;}
        check(isPlate&&exact(f,['id','kind','axis','side','center','diameter','depth'])&&f.kind==='drill'&&['X','Y','Z'].includes(f.axis)&&['min','max'].includes(f.side),'Nicht unterstützte Bearbeitung '+f.id);
        check(b.shape==='box'||f.axis===b.thicknessAxis,'Kantenbohrung nur am Quader unterstützt');
        const a=['X','Y','Z'].indexOf(f.axis),uv=[0,1,2].filter(i=>i!==a);
        check(Array.isArray(f.center)&&f.center.length===2,'Bohrung: Mittelpunkt ungültig');
        const center=f.center.map(x=>expression(x)),d=expression(f.diameter),dep=expression(f.depth);
        check(d>0&&dep>0&&dep<=size[a]&&center.every((x,i)=>x-d/2>=-0.0001&&x+d/2<=size[uv[i]]+0.0001),'Bohrung außerhalb des Bauteils '+f.id);
        features.push({...f,center,diameter:d,depth:dep});
      }
      const solid=isPlate?geometry.build(b.extrusionAxis?{...b,thicknessAxis:b.extrusionAxis}:b,size,expression,rectFeatures,features,edgeFeatures):null;
      if(solid)features.push(...solid.cuts,...solid.edgeProfiles);
      features.push(...slotFeatures);
      evaluated.push({id:b.id,name:b.name,group:b.group,material:b.material,materialName:m.name,shape:b.shape,origin,size,max,grain:b.grain,thicknessAxis:isPlate?b.thicknessAxis:null,grainFirstDimensions:dims,features,solid});
    }
    const byId=new Map(evaluated.map(x=>[x.id,x]));
    const warnings=[],overlaps=[],connectionChecks=[],interiorCuts=new Map(),interiorExtensions=[],interiorFeder=[];
    for(const p of evaluated)for(const f of p.features.filter(x=>x.kind==='biscuit-slot'))warnings.push({code:'biscuit_slot_envelope_only',part:p.id,id:f.id});
    for(let i=0;i<evaluated.length;i++)for(let j=i+1;j<evaluated.length;j++){
      const a=evaluated[i],b=evaluated[j],overlap=a.max.map((v,k)=>rounded(Math.min(v,b.max[k])-Math.max(a.origin[k],b.origin[k])));
      if(overlap.every(v=>v>0))overlaps.push({a:a.id,b:b.id,kind:a.shape==='box'&&b.shape==='box'&&!a.features.length&&!b.features.length?'solidBoxOverlap':'possibleOverlap',overlap});
    }
    for(const c of connections.values()){
      check(exact(c,['id','a','b','method'],['notes','joint','mitre','interiorJoint'])&&parts.has(c.a)&&parts.has(c.b)&&c.a!==c.b&&typeof c.method==='string'&&c.method.trim().length>0,'Ungültige Verbindung '+c.id);
      const a=byId.get(c.a),b=byId.get(c.b);
      if(!a||!b)continue;
      const overlap=a.max.map((v,k)=>rounded(Math.min(v,b.max[k])-Math.max(a.origin[k],b.origin[k])));
      if(overlap.some(v=>v<0)||overlap.filter(v=>v>0).length<2)warnings.push({code:'connection_contact_unverified',id:c.id});
      if(c.interiorJoint){
        const j=c.interiorJoint;
        check(exact(j,['type','spec'])&&a.thicknessAxis&&b.thicknessAxis&&a.thicknessAxis!==b.thicknessAxis,'Innenanschluss benötigt rechtwinklige Platten');
        const axis='XYZ'.indexOf(b.thicknessAxis),edgeAxis='XYZ'.indexOf(a.thicknessAxis);
        check(axis!==1&&edgeAxis!==1,'Innenanschluss benötigt Tiefenrichtung Y');
        const sign=Math.abs(a.max[axis]-b.origin[axis])<0.001?1:Math.abs(a.origin[axis]-b.max[axis])<0.001?-1:0;
        check(sign!==0,'Innenanschluss liegt nicht an der Aufnahmefläche');
        const lo=Math.max(a.origin[1],b.origin[1]),hi=Math.min(a.max[1],b.max[1]);
        check(hi>lo&&a.origin[edgeAxis]>=b.origin[edgeAxis]-0.001&&a.max[edgeAxis]<=b.max[edgeAxis]+0.001,'Innenanschluss außerhalb Aufnahmefläche');
        const vorholz=Math.min(a.origin[edgeAxis]-b.origin[edgeAxis],b.max[edgeAxis]-a.max[edgeAxis]);
        const spec={...j.spec,...(['IV-05','IV-06'].includes(j.type)?{vorholz}: {})};
        const q=planInteriorJoint({type:j.type,faceThickness:b.size[axis],edgeThickness:a.size[edgeAxis],length:hi-lo,faceMaterialKind:materials.get(b.material).kind,edgeMaterialKind:materials.get(a.material).kind,spec});
        if(j.type==='IV-01')check(q.operations.filter(o=>o.part==='edge').every(o=>o.depth<=a.size[axis]),'Kantenbohrung zu tief');
        const mouth=a.origin.map((x,i)=>i===axis?(sign===1?a.max[i]:a.origin[i]):i===1?lo:x+a.size[i]/2);
        connectionChecks.push({id:c.id,kind:'interior',...q,edgePart:a.id,facePart:b.id,mouth,normal:'XYZ'[axis],direction:sign,vorholz});
        const generated=[];
        for(const [i,op] of q.operations.entries()){
          const p=op.part==='face'?b:a, side=op.part==='face'?(sign===1?'min':'max'):(sign===1?'max':'min');
          const uv=[0,1,2].filter(v=>v!==axis),center=uv.map(v=>rounded((v===1?lo+(op.center??q.length/2):mouth[v])-p.origin[v]));
          const id=c.id+'-interior-'+i;
          let feature=null;
          if(op.kind==='drill')feature={id,kind:'drill',axis:'XYZ'[axis],side,center,diameter:op.diameter,depth:op.depth};
          if(op.kind==='groove'||op.kind==='through-mortise'){
            const half=uv.map(v=>v===1?(op.kind==='through-mortise'?op.width:op.length)/2:(op.kind==='through-mortise'?op.thickness:op.width)/2);
            feature={id,kind:op.kind==='through-mortise'?'cutout':'groove',axis:'XYZ'[axis],side,min:center.map((v,i)=>rounded(v-half[i])),max:center.map((v,i)=>rounded(v+half[i])),depth:op.depth};
          }
          if(['integral-tongue','insertion','tenon'].includes(op.kind)){
            const len=op.kind==='tenon'?op.length:op.depth;
            const size=[0,0,0],origin=mouth.slice();
            size[axis]=len;size[1]=op.kind==='tenon'?op.width:op.length;size[edgeAxis]=op.kind==='tenon'?op.thickness:op.width;
            origin[axis]=sign===1?mouth[axis]:mouth[axis]-len;
            origin[1]=lo+(op.center??q.length/2)-size[1]/2;origin[edgeAxis]=mouth[edgeAxis]-size[edgeAxis]/2;
            interiorExtensions.push({part:a.id,connection:c.id,id,origin:origin.map(rounded),size:size.map(rounded),kind:op.kind});
            generated.push({part:a.id,id,extension:true});continue;
          }
          if(!feature)continue;
          check(feature.depth>0&&feature.depth<=p.size[axis],'Innenbearbeitung zu tief '+p.id);
          if(feature.kind==='drill')check(center.every((v,i)=>v-feature.diameter/2>=0&&v+feature.diameter/2<=p.size[uv[i]]),'Innenbohrung außerhalb '+p.id);
          else check(feature.min.every((v,i)=>v>=0&&v<feature.max[i]&&feature.max[i]<=p.size[uv[i]])&&(feature.kind==='cutout'?feature.depth===p.size[axis]:feature.depth<p.size[axis]),'Innennut außerhalb '+p.id);
          if(!interiorCuts.has(p.id))interiorCuts.set(p.id,[]);
          interiorCuts.get(p.id).push({feature,connection:c.id});
          generated.push({part:p.id,id});
        }
        if(j.type==='IV-04'&&q.materials.length){
          const mat=q.materials[0],fd=q.operations.find(o=>o.part==='face').depth,ed=q.operations.find(o=>o.part==='edge').depth;
          const size=[0,0,0],origin=mouth.slice();size[axis]=fd+ed;size[1]=q.length;size[edgeAxis]=mat.thickness;
          origin[axis]=mouth[axis]-(sign===1?ed:fd);origin[1]=lo;origin[edgeAxis]=mouth[edgeAxis]-mat.thickness/2;
          interiorFeder.push({id:c.id+'-feder',connection:c.id,origin:origin.map(rounded),size:size.map(rounded),axis:edgeAxis,material:a.material});
        }
        const record=connectionChecks.at(-1);record.generatedFeatures=generated;record.geometry='planning-only';
        warnings.push({code:'interior_joint_planning_only',id:c.id});
      }else if(c.mitre){
        const j=c.mitre;
        check(exact(j,['type','toolWidth','embedA','embedB','minimumWeb','margin','count','toolLength'],['cutterRadius'])&&a.shape==='prism'&&b.shape==='prism','Ungültiger Gehrungsanschluss '+c.id);
        check(a.thicknessAxis==='X'&&b.thicknessAxis==='Z'&&a.size[0]===b.size[2]&&a.size[1]===b.size[1]&&a.origin[1]===b.origin[1],'Gehrungsbauteile passen nicht zusammen');
        const left=a.origin[0]<b.origin[0]+b.size[0]/2, bottom=b.origin[2]<a.origin[2]+a.size[2]/2;
        const origin=[left?b.origin[0]:b.max[0],b.origin[1],bottom?b.origin[2]:b.max[2]];
        check(Math.abs((left?a.origin[0]:a.max[0])-origin[0])<0.001&&Math.abs((bottom?a.origin[2]:a.max[2])-origin[2])<0.001,'Gehrungsspitzen fluchten nicht');
        const spec=Object.fromEntries(['toolWidth','embedA','embedB','minimumWeb','margin','count','toolLength'].map(key=>[key,expression(j[key])]));
        // Reserve the complete rear band as a conservative separation from the back-panel machining.
        const rearInset=Math.max(0,...[a,b].flatMap(p=>p.features.filter(f=>f.kind==='mitre-back-seat').map(f=>f.end)));
        const q=mitreJoint({...spec,type:j.type,thickness:a.size[0],depth:a.size[1],rearInset,cutterRadius:own(j,'cutterRadius')?expression(j.cutterRadius):null});
        const world=(section,y)=>section.map(([x,z])=>[origin[0]+(left?x:-x),origin[1]+y,origin[2]+(bottom?z:-z)]);
        const machiningEnvelopes=q.spans.map(([lo,hi])=>({a:[world(q.crossSections.a,lo),world(q.crossSections.a,hi)],b:[world(q.crossSections.b,lo),world(q.crossSections.b,hi)]}));
        for(const e of machiningEnvelopes)for(const [p,faces] of [[b,e.a],[a,e.b]])check(faces.flat().every(xyz=>xyz.every((v,i)=>v>=p.origin[i]-0.001&&v<=p.max[i]+0.001)),'Gehrungsbearbeitung überschreitet Bauteil '+p.id);
        const worldPoint=([x,y,z])=>[origin[0]+(left?x:-x),origin[1]+y,origin[2]+(bottom?z:-z)];
        const worldVector=([x,y,z])=>[(left?x:-x),y,(bottom?z:-z)];
        const machiningOperations=q.operations.map(op=>{
          const item={...op,part:op.side==='a'?b.id:a.id};
          for(const key of ['mouth','start','end','discCenter'])if(item[key])item[key]=worldPoint(item[key]);
          for(const key of ['direction','normal','axis'])if(item[key])item[key]=worldVector(item[key]);
          if(item.vertices)item.vertices=item.vertices.map(face=>face.map(worldPoint));
          if(item.clipPlane)item.clipPlane={point:worldPoint(item.clipPlane.point),normal:worldVector(item.clipPlane.normal)};
          return item;
        });
        connectionChecks.push({id:c.id,kind:'mitre',...q,partA:b.id,partB:a.id,origin,rearInset, machiningEnvelopes,machiningOperations});
        warnings.push({code:'mitre_envelope_only',id:c.id});
      }else if(c.joint){
        const j=c.joint;
        check(exact(j,['kind','diameter','length','embedA','embedB','holes'])&&j.kind==='dowel'&&Array.isArray(j.holes)&&j.holes.length>0&&j.holes.length<=50,'Ungültige Dübelverbindung '+c.id);
        const dia=expression(j.diameter),len=expression(j.length),ea=expression(j.embedA),eb=expression(j.embedB);
        check(dia>0&&len>0&&ea>0&&eb>0&&rounded(ea+eb)===len,'Dübellänge und Einbindetiefen widersprechen sich '+c.id);
        const holes=[],usedA=new Set(),usedB=new Set();
        const mouth=(b,f)=>{
          const axis=['X','Y','Z'].indexOf(f.axis),uv=[0,1,2].filter(i=>i!==axis),p=b.origin.slice();
          p[axis]=f.side==='min'?b.origin[axis]:b.max[axis];uv.forEach((v,i)=>{p[v]=rounded(p[v]+f.center[i]);});return p;
        };
        for(const h of j.holes){
          check(exact(h,['a','b'])&&idOk(h.a)&&idOk(h.b)&&!usedA.has(h.a)&&!usedB.has(h.b),'Doppelte oder ungültige Bohrungsreferenz '+c.id);
          const fa=a.features.find(f=>f.id===h.a&&f.kind==='drill'),fb=b.features.find(f=>f.id===h.b&&f.kind==='drill');
          check(fa&&fb,'Bohrung für Dübelverbindung fehlt '+c.id);
          usedA.add(h.a);usedB.add(h.b);
          check(fa.axis===fb.axis&&fa.side!==fb.side,'Dübelbohrungen zeigen nicht gegeneinander '+c.id);
          const pa=mouth(a,fa),pb=mouth(b,fb);
          check(pa.every((v,i)=>Math.abs(v-pb[i])<=.001000001),'Dübelbohrungen fluchten nicht '+c.id);
          check(Math.abs(fa.diameter-dia)<=.001000001&&Math.abs(fb.diameter-dia)<=.001000001,'Dübeldurchmesser stimmt nicht mit Bohrung überein '+c.id);
          check(fa.depth>=ea&&fb.depth>=eb,'Einbindetiefe des Dübels überschreitet Bohrtiefe '+c.id);
          holes.push({a:h.a,b:h.b,mouthXYZ:pa,axis:fa.axis});
        }
        connectionChecks.push({id:c.id,kind:'dowel',diameter:dia,length:len,embedA:ea,embedB:eb,quantity:holes.length,holes,nominalFitChecked:true,fabricationReleased:false});
        warnings.push({code:'dowel_fit_strength_and_clearance_unverified',id:c.id});
      }else warnings.push({code:'connection_details_unverified',id:c.id});
    }
    // Rebuild eligible solids from the same evaluated dimensions on every revision.
    // A single extrusion axis can represent exact rectangular cuts and polygonal circular bores.
    // Do not silently drop pre-existing machining or cuts on a second axis.
    for(const [id,entries] of interiorCuts){
      const p=byId.get(id),raw=parts.get(id),fs=entries.map(e=>e.feature);
      const old=p.features, currentAxis=p.solid.axis, newAxes=new Set(fs.map(f=>f.axis));
      const target=old.length===0&&p.shape==='box'&&newAxes.size===1?fs[0].axis:currentAxis;
      const supported=fs.filter(f=>f.axis===target),unsupported=fs.filter(f=>f.axis!==target);
      const rect=old.filter(f=>['groove','rebate','pocket','cutout','mitre-back-seat','polygon-cut'].includes(f.kind));
      const drills=old.filter(f=>f.kind==='drill'),edges=old.filter(f=>['chamfer','roundover'].includes(f.kind));
      if(supported.length){
        const body={...raw,thicknessAxis:target};
        // Old evaluated geometry and new numeric features share the local coordinate system.
        p.solid=geometry.build(body,p.size,expression,[...rect,...supported.filter(f=>['groove','cutout'].includes(f.kind))],[...drills,...supported.filter(f=>f.kind==='drill')],edges);
      }
      p.features.push(...fs);
      for(const e of entries){
        const q=connectionChecks.find(q=>q.id===e.connection);
        const g=q.generatedFeatures.find(g=>g.id===e.feature.id&&g.part===id);
        g.inSolid=supported.includes(e.feature);
        if(!g.inSolid)warnings.push({code:'interior_cut_axis_not_in_solid',part:id,id:e.feature.id});
      }
    }
    // Integral extensions share the parent part ID, but remain disjoint mesh primitives.
    // The parent board blank is extended in the cut list, not counted as separate stock.
    for(const e of interiorExtensions){
      const p=byId.get(e.part),q=connectionChecks.find(q=>q.id===e.connection);
      const receiver=q.generatedFeatures.filter(f=>f.part===q.facePart);
      const represented=receiver.length>0&&receiver.every(f=>f.inSolid);
      if(!represented){warnings.push({code:'interior_extension_receiver_not_in_solid',id:e.id});continue;}
      (p.solid.extensions??=[]).push(e);
      p.solid.netVolume+=e.size.reduce((a,b)=>a*b,1);
      const min=p.origin.map((x,i)=>Math.min(x,...p.solid.extensions.map(e=>e.origin[i])));
      const max=p.max.map((x,i)=>Math.max(x,...p.solid.extensions.map(e=>e.origin[i]+e.size[i])));
      p.stockExtentXYZ=max.map((x,i)=>rounded(x-min[i]));
      const raw=parts.get(p.id),ax='XYZ'.indexOf(raw.thicknessAxis),g='XYZ'.indexOf(raw.grain),w=[0,1,2].find(i=>i!==ax&&i!==g);
      p.grainFirstDimensions=[p.stockExtentXYZ[g],p.stockExtentXYZ[w],p.stockExtentXYZ[ax]];
      q.generatedFeatures.find(f=>f.id===e.id).inSolid=true;
    }
    for(const e of interiorFeder){
      const q=connectionChecks.find(q=>q.id===e.connection);
      if(!q.generatedFeatures.every(f=>f.inSolid))continue;
      const axis='XYZ'[e.axis],body={shape:'box',thicknessAxis:axis},solid=geometry.build(body,e.size,expression,[]);
      const max=e.origin.map((x,i)=>rounded(x+e.size[i]));
      evaluated.push({id:e.id,name:'Falsche Feder',group:byId.get(q.edgePart).group,material:e.material,materialName:materials.get(e.material).name,shape:'box',origin:e.origin,size:e.size,max,grain:'Y',thicknessAxis:axis,grainFirstDimensions:[e.size[1],e.size[[0,2].find(i=>i!==e.axis)],e.size[e.axis]],features:[],solid});
      q.federPart=e.id;
    }
    for(const q of connectionChecks.filter(q=>q.kind==='interior')){
      const count=q.generatedFeatures.filter(f=>f.inSolid).length;
      q.geometry=count===0?'planning-only':count===q.operations.length&&(!q.wedged&&!q.nailed)&&(q.type!=='IV-04'||q.federPart)?'solid-machining':'partial-solid-machining';
      if(q.geometry==='solid-machining'){
        const i=warnings.findIndex(w=>w.code==='interior_joint_planning_only'&&w.id===q.id);if(i>=0)warnings.splice(i,1);
      }
    }
    const bounds=evaluated.length?{min:[0,1,2].map(k=>Math.min(...evaluated.map(b=>b.origin[k]))),max:[0,1,2].map(k=>Math.max(...evaluated.map(b=>b.max[k])))}:null;
    const cutlist=evaluated.filter(b=>b.shape!=='envelope').map(b=>({id:b.id,name:b.name,material:b.material,shape:b.shape,extentXYZ:(b.stockExtentXYZ??b.size).slice(),grain:b.grain,thicknessAxis:b.thicknessAxis,grainFirstDimensions:b.grainFirstDimensions.slice(),dimensionConvention:b.shape==='cylinder'?'length-diameter-diameter':b.grain==='none'?'planar-length-width-thickness':'grain-length-width-thickness'}));
    const purchases=evaluated.filter(b=>b.shape==='envelope').map(b=>({id:b.id,name:b.name,material:b.material,envelopeXYZ:b.size.slice()}));
    return {parameters:Object.fromEntries(values),parts:evaluated,bounds,cutlist,purchases,overlaps,warnings,connectionChecks,fabricationReleased:false};
  }
  function apply(p,transaction){
    evaluateModel(p);
    check(exact(transaction,['baseRevision','operations'])&&transaction.baseRevision===p.revision&&Array.isArray(transaction.operations)&&transaction.operations.length>0&&transaction.operations.length<=200,'Ungültige oder veraltete Transaktion');
    const draft=clone(p);
    const collections={parameter:'parameters',material:'materials',group:'groups',part:'parts',connection:'connections'};
    for(const o of transaction.operations){
      check(isObj(o)&&typeof o.op==='string','Ungültiger Befehl');
      if(o.op==='setParameter'){
        check(exact(o,['op','id','value'])&&idOk(o.id)&&num(o.value),'Ungültige Maßänderung');
        const q=draft.parameters.find(q=>q.id===o.id);check(q&&q.editable,'Parameter nicht direkt änderbar '+o.id);q.expr=rounded(o.value);continue;
      }
      if(o.op==='setParameterExpression'){
        check(exact(o,['op','id','expr'])&&idOk(o.id),'Ungültige Regeländerung');
        const q=draft.parameters.find(q=>q.id===o.id);check(q&&!q.editable,'Nur abgeleitete Maßregel änderbar '+o.id);q.expr=clone(o.expr);continue;
      }
      if(o.op==='replacePart'){
        check(exact(o,['op','id','item'])&&idOk(o.id)&&isObj(o.item)&&o.item.id===o.id,'Ungültiger Bauteilersatz');
        const i=draft.parts.findIndex(x=>x.id===o.id);check(i>=0,'Bauteil fehlt '+o.id);draft.parts[i]=clone(o.item);continue;
      }
      check(['add','remove'].includes(o.op)&&own(collections,o.entity),'Unbekannter Konstruktionsbefehl');
      const list=draft[collections[o.entity]];
      if(o.op==='add'){check(exact(o,['op','entity','item'])&&isObj(o.item)&&idOk(o.item.id)&&!list.some(x=>x.id===o.item.id),'Ungültiges oder doppeltes Element');list.push(clone(o.item));}
      else{check(exact(o,['op','entity','id'])&&idOk(o.id),'Ungültige Entfernung');const i=list.findIndex(x=>x.id===o.id);check(i>=0,'Element fehlt '+o.id);list.splice(i,1);}
    }
    draft.revision++;
    const result=evaluateModel(draft);
    check(!result.overlaps.some(x=>x.kind==='solidBoxOverlap'),'Volumenüberschneidung: '+result.overlaps.filter(x=>x.kind==='solidBoxOverlap').map(x=>x.a+'/'+x.b).join(', '));
    return {project:draft,result};
  }
  return {evaluateModel,apply};
}
export const {evaluateModel,apply}=createKernel();
