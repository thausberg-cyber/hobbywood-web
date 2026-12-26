import test from 'node:test';
import assert from 'node:assert/strict';
import {zinkenTeilung} from '../core/zinken-teilung.mjs';
import {toothFacePoints,zinkenDetail,zinkenOverview} from '../core/zinken-drawing.mjs';
import {defaults,confirmCabinet} from '../cabinet-ui.mjs';
import {cabinetZinkenSheets} from '../cabinet-zinken.mjs';
import {wangenBaseModel,wangenBasePages} from '../wangen-base.mjs';
const strips=(kind,count=7)=>{const all=zinkenTeilung(120,count,kind==='dovetail'?22/14:null);return {pins:all.filter((_,i)=>!(i%2)),tails:all.filter((_,i)=>i%2)}};
const faces=s=>Array.from(s.matchAll(/<g data-zinken-view="[^"]*face[^"]*">([\s\S]*?)<\/g>/g),m=>m[1]);
test('Finger: durchgehende Kontur über den Zinkengrund ohne innere Trennlinie',()=>{
 const {pins,tails}=strips('finger');
 for(const [role,teeth] of [['pins',pins],['tails',tails]]){
  const face=toothFacePoints(teeth,120,22,140,role);
  assert.deepEqual(face.slice(-2),[[120,140],[0,140]]);
  for(let i=1;i<face.length;i++)assert.notDeepEqual(face[i],face[i-1]);
  assert.ok(face.every(([x,y])=>x>=0&&x<=120&&y>=0&&y<=140));
 }
});
test('Schwalben: echte Trapezflanke; Zinken auf Innenfläche breit und nur verdeckte Außenflanke gestrichelt',()=>{
 const {pins,tails}=strips('dovetail'),p={depth:120,width:162,height:140,wangeThickness:22},c={kind:'dovetail',count:7,pitch:120/7,thickness:22,pins,tails,inputs:{tailSlope:7},method:'hand'};
 assert.ok(tails[0].outer[1]-tails[0].outer[0]>tails[0].inner[1]-tails[0].inner[0]);
 assert.ok(pins[0].outer[1]-pins[0].outer[0]<pins[0].inner[1]-pins[0].inner[0]);
 const d=zinkenDetail(p,c),o=zinkenOverview(p,c);
 assert.equal(faces(d).length,2);assert.equal(faces(o).length,2);
 for(const f of [...faces(d),...faces(o)])assert.doesNotMatch(f,/class="cut"/);
 assert.match(faces(d)[0],/hidden-edge/);assert.doesNotMatch(faces(d)[1],/hidden-edge/);
 assert.match(d,/data-cut-plane/);assert.match(d,/data-zinken-view="pin-section"><path class="cut"/);
 assert.match(o,/data-zinken-view="assembled-corner"/);
});
test('Korpus: beide Eckrollen, beide Blattarten; gespeicherte Maße unverändert',()=>{
 for(const input of [{...defaults,corner:'Fingerzinken',zinkenMethod:'hand',fingerCount:12,fingerStart:'boards'},...['standing','hanging'].map(cabinetKind=>({...defaults,corner:'Schwalbenschwanzzinken',zinkenMethod:'hand',cabinetKind}))]){
  const {result}=confirmCabinet(input);
  const original=JSON.stringify(result.parameters);
  const pages=cabinetZinkenSheets(input,result,'Test');
  assert.equal(pages.length,2);assert.equal(JSON.stringify(result.parameters),original);
  assert.match(pages[0],/data-zinken-view="pin-end-full"/);
  assert.match(pages[1],/data-zinken-view="pin-section"/);
  if(input.cabinetKind==='hanging')assert.match(pages[0],/1 · Konstruktionsboden · Zinkenbrett/);
 }
});
test('Wangen: ungleiche Dicken sowie Anriss ab fester Vorderkante bleiben erhalten',()=>{
 const m=wangenBaseModel({width:750,depth:360,height:400,wangeThickness:24,plateThickness:18,material:'Buche',corner:'finger',zinkenMethod:'hand',zinkenDivision:'upper'});
 assert.ok(m.ok,m.errors.join('; '));let before=JSON.stringify(m.corner);
 const pages=wangenBasePages(m);
 assert.equal(pages.length,4);assert.equal(JSON.stringify(m.corner),before);
 assert.match(pages[1],/data-zinken-view="pin-face-full"/);assert.match(pages[2],/data-zinken-view="pin-section"/);
 assert.match(pages[3],/Anrissmaße ab Vorderkante/);
});

test('Formschluss: Schwalben an den zugbelasteten Bauteilen; Altrollen nicht als Override verwenden',async()=>{
 const {dovetailRoles}=await import('../core/dovetail-roles.mjs');
 for(const [kind,tails,pins] of [['hanging','sides','boards'],['drawer','sides','ends'],['standing','boards','sides'],['uFrame','boards','sides']]){
  for(const former of [undefined,tails,pins]){
   const actual=dovetailRoles({kind,tailRole:former});
   assert.equal(actual.tails,tails);assert.equal(actual.pins,pins);
   assert.equal(actual.legacyRoleCorrected,former===pins);
   assert.equal(actual.strengthVerified,false);
  }
 }
 assert.throws(()=>dovetailRoles({kind:'drawer',tailRole:'boards'}),/Schwalbenbauteil/);
});

test('Altprojekt: Hängeschrank mit Gegenrolle und Aufstellungswechsel – Geometrie, Maße, Speicherung und Werkzeichnung',async()=>{
 const {classicalCarcass}=await import('../core/classical-carcass.mjs');
 const {dovetailViews}=await import('../core/dovetail-views.mjs');
 const spec={...defaults,corner:'Schwalbenschwanzzinken',zinkenMethod:'hand',cabinetKind:'hanging',width:720,height:540,depth:300,dovetailCount:15,dovetailSlope:7};
 const legacy={...spec,dovetailTailRole:'boards'},before=JSON.stringify(legacy);
 const clean=confirmCabinet(spec);
 const rawModel=classicalCarcass(legacy),raw=rawModel.result;
 const corrected=confirmCabinet(legacy,{revision:5});
 assert.equal(JSON.stringify(legacy),before);
 assert.deepEqual(corrected.result.parameters,clean.result.parameters);
 assert.deepEqual(raw.parameters,clean.result.parameters);
 assert.equal(corrected.state.revision,6);assert.equal(corrected.state.input.dovetailTailRole,'sides');
 for(const result of [raw,corrected.result]){
  const view=dovetailViews(result);assert.equal(view.tailPart,'side-L');assert.equal(view.pinPart,'top');
  for(const id of ['side-L','side-R','top','bottom']){
   const part=result.parts.find(p=>p.id===id),sides=id.startsWith('side');
   assert.ok(part.features.some(f=>f.id.startsWith(sides?'pin-':'tail-')));
   assert.ok(!part.features.some(f=>f.id.startsWith(sides?'tail-':'pin-')));
  }
 }
 const joins=rawModel.project.connections.filter(c=>c.method.includes('Schwalbenschwanz'));
 assert.equal(joins.length,4);assert.ok(joins.every(c=>c.method.includes('Schwalben an Seiten, Zinken an Böden')));
 const reopened=confirmCabinet(JSON.parse(JSON.stringify(corrected.state.input)));
 assert.deepEqual(reopened.result.parameters,corrected.result.parameters);
 assert.equal(dovetailViews(reopened.result).tailPart,'side-L');
 const page=cabinetZinkenSheets(legacy,corrected.result,'Altprojekt')[0];
 assert.match(page,/1 · Konstruktionsboden · Zinkenbrett/);
 assert.match(page,/2 · Korpusseite · Schwalbenbrett/);
 const standing=confirmCabinet({...corrected.state.input,cabinetKind:'standing'},corrected.state);
 assert.equal(standing.state.input.dovetailTailRole,'boards');
 assert.equal(dovetailViews(standing.result).tailPart,'top');
 assert.deepEqual(standing.result.parameters,corrected.result.parameters);
});
