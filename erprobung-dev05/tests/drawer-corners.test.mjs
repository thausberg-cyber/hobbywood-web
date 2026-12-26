import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,confirmCabinet} from '../cabinet-ui.mjs';
import {drawerCornerWalls} from '../core/drawer-corners.mjs';
import {cabinetDrawerPages} from '../core/cabinet-drawer-drawing.mjs';

const inputFor=(corner,guide='mechanical',extra={})=>({...defaults,drawer:{guide,corner,zinkenMethod:'hand',...extra}});
const model=(corner,guide,extra)=>confirmCabinet(inputFor(corner,guide,extra)).result.drawer;
const close=(a,b)=>Math.abs(a-b)<0.002;
const contains=(p,q)=>{
 const local=q.map((v,i)=>v-p.origin[i]),a='XYZ'.indexOf(p.solid.axis),uv=p.solid.uvAxes.map(x=>'XYZ'.indexOf(x));
 const point=uv.map(i=>local[i]);
 return p.solid.layers.some(l=>local[a]>l.low+1e-8&&local[a]<l.high-1e-8&&l.cells.some(poly=>{
  const signs=poly.map(([x,y],i)=>{const [u,v]=poly[(i+1)%poly.length];return (u-x)*(point[1]-y)-(v-y)*(point[0]-x);});
  return signs.every(v=>v>=-1e-8)||signs.every(v=>v<=1e-8);
 }));
};
test('Altbauweise: ohne Eckverbindungsschlüssel unveränderte Maße, Zuschnitt und Modell',()=>{
 const old=confirmCabinet({...defaults,drawer:{guide:'mechanical'}}).result.drawer;
 const explicit=model('dowel','mechanical');
 assert.deepEqual(old.parts,explicit.parts);assert.deepEqual(old.cutlist,explicit.cutlist);assert.equal(old.corner,null);
 assert.equal(cabinetDrawerPages(old,'Alt').length,2);
});
test('Finger und Schwalben: Außendimensionen, Boden und Führung bleiben gleich; Stirnstücke in voller Außenbreite',()=>{
 for(const guide of ['mechanical','underfloor','classic','suspended']){
  const old=model('dowel',guide);
  for(const kind of ['finger','dovetail']){
   const q=model(kind,guide);
   for(const k of ['width','height','depth','bottomInset','rebate','bottomThickness','boxBottom','boxTop','mountingY'])
    assert.equal(q[k],old[k],k);
   assert.deepEqual(q.hardware,old.hardware);assert.equal(q.corner.count%2,1);
   assert.deepEqual(q.cutlist[5],old.cutlist[5]);
   assert.deepEqual(q.cutlist.slice(1,3),old.cutlist.slice(1,3).map(p=>({...p,extendedEdges:['front','back']})));
   for(const cut of q.cutlist.slice(3,5))assert.equal(cut.dimensions[0],q.width);
   assert.equal(q.corner.span,q.height-q.bottomInset);
   const widths=strip=>[strip.outer[1]-strip.outer[0],strip.inner[1]-strip.inner[0]];
   for(const s of q.corner.tails){ const [outer,inner]=widths(s);assert.ok(kind==='dovetail'?outer>inner:close(outer,inner)); }
   for(const p of q.parts.slice(1,5))assert.equal(p.solid.axis,'X');
   assert.equal(q.parts.find(p=>p.id==='drawer-front').size[2],q.height-q.bottomInset);
  }
 }
});
test('Vier Ecken: keine Überschneidung oder Lücke außer Bodenfalz, Führungsnut und Führungsfreiraum',()=>{
 for(const guide of ['mechanical','underfloor','suspended'])for(const kind of ['finger','dovetail']){
  const d=model(kind,guide),walls=d.parts.slice(1,5),T=16,W=d.width,D=d.depth,H=d.height,I=d.bottomInset,R=d.rebate,B=d.bottomThickness;
  const base=[d.boxLeft,d.mountingY-D,d.boxBottom];
  const xs=[1.317,7.211,10.452,11.917,15.419,17.619,25.337,40.417,54.713,W/2+.179].flatMap(x=>[x,W-x]);
  const ys=[1.217,8.429,11.739,15.381,16.817,D/2+.193].flatMap(y=>[y,D-y]);
  for(let z=.487;z<H;z+=2.173)for(const x of xs)for(const y of ys){
   const side=x<T||x>W-T,ends=y<T||y>D-T;
   let expected=side||ends;
   if(I&&z<I&&!side){
    if(y>D-T)expected=false;
    if(y<T&&(x<T+33||x>W-T-33))expected=false;
   }
   if(x>T-R&&x<W-T+R&&y>T-R&&y<D-T+R&&z>I&&z<I+B)expected=false;
   const g=d.guide.groove;
   if(g&&(x<g.depth||x>W-g.depth)&&z>g.bottom&&z<g.bottom+g.height)expected=false;
   const actual=walls.filter(p=>contains(p,[x+base[0],y+base[1],z+base[2]])).length;
   assert.equal(actual,expected?1:0,[kind,guide,x,y,z].join(' / '));
  }
 }
});
test('Klassische Führung ohne Seitennut: beide Zinkenarten auch bei niedriger Höhe',()=>{
 for(const kind of ['finger','dovetail']){
  const q=drawerCornerWalls({corner:kind,zinkenMethod:'hand'},{width:340,depth:300,height:40,thickness:16,bottomInset:0,bottomThickness:8,rebate:5,guide:{kind:'classic'},origin:[0,0,0],material:'Buche'});
  assert.equal(q.walls.length,4);assert.equal(q.joint.count,3);
  assert.ok(q.walls.every(p=>p.solid.netVolume>0));
 }
});
test('Zinkenteilung und Fertigungsart: gültige Optionen, sichere Fehler statt falscher Zeichnung',()=>{
 const lower=model('finger','mechanical',{zinkenRound:'lower',fingerStart:'sides',zinkenMethod:'tableSaw'});
 assert.equal(lower.corner.count,5);assert.equal(lower.corner.sideFirst,true);
 assert.equal(model('finger','mechanical',{zinkenMethod:'router',fingerRouterWidth:20}).corner.count,5);
 assert.throws(()=>model('finger','mechanical',{zinkenMethod:'router',fingerRouterWidth:16}),/ohne Rest/);
 assert.throws(()=>model('dovetail','mechanical',{zinkenMethod:'tableSaw'}),/Fertigungsart/);
 assert.throws(()=>model('dovetail','mechanical',{zinkenMethod:''}),/Fertigungsart/);
 assert.throws(()=>model('finger','mechanical',{zinkenCount:4}),/ungerade Teilzahl/);
 assert.throws(()=>model('dovetail','mechanical',{dovetailSlope:0.1}),/zu schmal/);
});
test('Werkzeichnung: reale Einzelteile, Zinkenschnitt und lesbare Maße, Speicherung/Wiederöffnung',()=>{
 for(const kind of ['finger','dovetail'])for(const guide of ['mechanical','underfloor','suspended']){
  const initial=inputFor(kind,guide),{state,result}=confirmCabinet(initial);
  const reopened=confirmCabinet(JSON.parse(JSON.stringify(state.input)),state);
  const d=result.drawer;assert.deepEqual(reopened.result.drawer.parts,d.parts);
  const p=cabinetDrawerPages(d,'Schubkasten QA');assert.equal(p.length,4);
  for(const k of ['front','back','side'])assert.ok(p[2].includes('data-drawer-wall="'+k+'"'));
  assert.doesNotMatch(p[2],/class="cut"/);
  assert.match(p[3],/data-cut-plane/);assert.match(p[3],/data-zinken-view="pin-section"><path class="cut"/);
  assert.match(p[3],/Schnitt A–A/);assert.match(p[3],/Teilfelder/);
  if(kind==='dovetail'){assert.match(p[2],/Schwalbenbrett/);assert.match(p[3],/Schubkastenseite · Schwalben/);}
 }
});
