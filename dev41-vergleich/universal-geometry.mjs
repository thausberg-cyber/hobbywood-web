// Universal 2D geometry kernel. Coordinates in mm; y increases upward.
// No furniture-specific templates and no inferred user dimensions.
const EPS = 1e-8;
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
const add = (a,b) => [a[0]+b[0],a[1]+b[1]];
const mul = (a,t) => [a[0]*t,a[1]*t];
export function intersection(a,b,c,d){
 if(![a,b,c,d].every(point)) throw Error('Ungültige Koordinaten');
 const u=sub(b,a),v=sub(d,c),det=cross(u,v);
 if(Math.hypot(...u)<=EPS||Math.hypot(...v)<=EPS||Math.abs(det)<=EPS*Math.hypot(...u)*Math.hypot(...v)) throw Error('Kein eindeutiger Schnittpunkt');
 return add(a,mul(u,cross(sub(c,a),v)/det));
}
export function offsetLine(a,b,distance){
 if(!point(a)||!point(b)||!Number.isFinite(distance)) throw Error('Ungültige Bezugslinie oder Dicke');
 const u=sub(b,a),length=Math.hypot(...u);
 if(length<=EPS) throw Error('Bezugslinie ohne Länge');
 const n=mul([-u[1],u[0]],distance/length);
 return [add(a,n),add(b,n)];
}
// Board between a specified reference edge and its parallel offset;
// end cuts are explicit infinite lines, not assumptions.
export function boardProfile({edge,thickness,side,startCut,endCut}){
 if(!Number.isFinite(thickness)||thickness<=0||![1,-1].includes(side)) throw Error('Brettdicke oder Bezugsseite fehlt');
 if(![edge,startCut,endCut].every(l=>Array.isArray(l)&&l.length===2&&l.every(point))) throw Error('Bezugskante und beide Schnittlinien erforderlich');
 const offset=offsetLine(...edge,thickness*side);
 const p=[intersection(...edge,...startCut),intersection(...edge,...endCut),intersection(...offset,...endCut),intersection(...offset,...startCut)];
 const u=sub(edge[1],edge[0]), dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 if(dot(sub(p[1],p[0]),u)<=EPS||dot(sub(p[2],p[3]),u)<=EPS) throw Error('Schnittlinien ergeben kein gültiges Brettprofil');
 return p;
}
export function draftView(parts){
 if(!Array.isArray(parts)||!parts.length) throw Error('Keine darstellbaren Bauteile');
 const profiles=[],unresolved=[];
 for(const part of parts){
  try{profiles.push({id:String(part.id),name:String(part.name||part.id),polygon:boardProfile(part)});}
  catch(e){unresolved.push({id:String(part?.id||''),reason:e.message});}
 }
 if(!profiles.length)return {status:'insufficient',profiles,unresolved,bounds:null};
 const coords=profiles.flatMap(p=>p.polygon),xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);
 return {status:'draft',profiles,unresolved,bounds:{minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)}};
}
