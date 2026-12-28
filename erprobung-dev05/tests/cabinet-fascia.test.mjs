import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmCabinet,defaults,acceptCabinetProposal} from '../cabinet-ui.mjs';
import {cabinetAssembly} from '../core/cabinet-assembly.mjs';
import {cabinetDrawingPages} from '../core/cabinet-drawing.mjs';
import {cabinetAssemblyDrawingPages} from '../core/cabinet-assembly-drawing.mjs';
import {cabinetFascias,fasciaOverlap} from '../core/cabinet-fascia.mjs';
import {worktopDefaults} from '../core/cabinet-worktop.mjs';

const settings=(size,extra={})=>({size,thickness:19,setback:0,material:'MDF',previewDecor:'white',mounting:'cleat',...extra});
const fascias={left:settings(50),right:settings(30,{setback:8}),top:settings(80)};
const input=extra=>({...defaults,fascias,...extra});
const unit=(id,input,gap=0,aboveUnitId=null)=>({id,title:'Korpus '+id,input,gap,aboveUnitId});
const build=(...units)=>cabinetAssembly({units},confirmCabinet);
const byName=(r,id)=>r.parts.find(p=>p.id===id);
const cut=(r,id)=>r.stockCuts.find(p=>p.id===id);

test('Altprojekte bleiben unverändert und erhalten keine automatisch erzeugten Blenden',()=>{
 const old=confirmCabinet(defaults),modern=confirmCabinet({...defaults,fascias:{}});
 assert.deepEqual(old.result.parts,modern.result.parts);
 assert.deepEqual(old.result.stockCuts,modern.result.stockCuts);
 assert.equal(old.result.fascias.parts.length,0);
 assert.equal(cabinetDrawingPages(defaults,old.result,'Alt').length,1);
 const group=build(unit('A',defaults),unit('B',defaults,5));
 assert.equal(group.extentWidth,1205);assert.equal(group.height,720);assert.equal(group.modules[1].x,605);
});
test('Reale Blenden und Fertigmaße: voller Korpus bleibt bestehen, obere Blende überspannt die Seiten',()=>{
 const original=confirmCabinet(defaults).result,r=confirmCabinet(input()).result;
 assert.deepEqual(r.parts.filter(p=>!p.id.startsWith('fascia-')),original.parts);
 assert.deepEqual(r.stockCuts.filter(c=>!c.id.startsWith('fascia-')),original.stockCuts);
 assert.deepEqual(byName(r,'fascia-left').origin,[-50,410,0]);
 assert.deepEqual(byName(r,'fascia-right').max,[630,421,720]);
 assert.deepEqual(byName(r,'fascia-top').size,[680,19,80]);
 assert.deepEqual(byName(r,'fascia-top').origin,[-50,410,720]);
 for(const p of r.fascias.parts)for(const other of r.fascias.parts)if(other!==p)assert.equal(fasciaOverlap(p,other),false);
 assert.deepEqual(cut(r,'fascia-left').dimensions,[720,50,19]);
 assert.deepEqual(cut(r,'fascia-top').dimensions,[680,80,19]);assert.equal(cut(r,'fascia-left').decor,'Weiß');
 const resized=confirmCabinet(input({width:700,height:820})).result;
 assert.deepEqual(cut(resized,'fascia-left').dimensions,[820,50,19]);
 assert.deepEqual(cut(resized,'fascia-top').dimensions,[780,80,19]);
});
test('Frontbezug, Kantenbelag und Maßänderung im Werkstatt-Talk behalten die Blenden',()=>{
 const first=confirmCabinet(input({door:{},drawer:{},edgeBanding:{'fascia-left':{left:{type:'solid',thickness:2}}}}));
 const r=first.result;
 assert.equal(byName(r,'fascia-left').max[1],Math.max(defaults.depth,r.door.yFront,r.drawer.yFront));
 assert.equal(byName(r,'fascia-right').max[1],byName(r,'fascia-left').max[1]-8);
 assert.deepEqual(cut(r,'fascia-left').dimensions,[720,48,19]);
 const next=acceptCabinetProposal(first.state,{protocol:1,baseRevision:first.state.revision,proposal:{input:{...defaults,width:590,height:750}}});
 assert.deepEqual(next.state.input.fascias,fascias);
 assert.deepEqual(cut(next.result,'fascia-top').dimensions,[670,80,19]);
 assert.deepEqual(cut(next.result,'fascia-left').dimensions,[750,48,19]);
 assert.deepEqual(confirmCabinet(JSON.parse(JSON.stringify(next.state.input))).result.fascias,next.result.fascias);
});
test('Seitlicher Freiraum, Korpusposition, Gruppenzuschnitt und Montageblätter sind konsistent',()=>{
 const a=input({fascias:{left:settings(50),top:settings(80)}}),b=input({fascias:{right:settings(50),top:settings(80)}});
 const group=build(unit('A',a),unit('B',b,10));
 assert.deepEqual(group.modules.map(m=>m.x),[50,660]);
 assert.equal(group.extentWidth,1310);assert.equal(group.height,800);
 const strips=group.groupedCuts.filter(c=>c.names.some(([name])=>name.includes('blende')||name.includes('Blende')));
 assert.equal(strips.find(c=>c.dimensions[1]===50).quantity,2);
 assert.equal(strips.find(c=>c.dimensions[1]===80).quantity,2);
 assert.equal(byName(group,'2-fascia-right').max[0],1310);
 const pages=cabinetAssemblyDrawingPages(group,'Baugruppe');
 assert.equal(pages.length,5);assert.ok(pages[1].includes('Korpus 1 · Seitenblende links'));
 assert.ok(pages[4].includes('Korpus 2 · Obere Blende'));assert.ok(pages[4].includes('ab linker Gesamtaußenkante 660 mm'));
});
test('Hängeschrank bleibt an der Korpuskante verankert; Blenden erweitern die Gesamtabmessungen',()=>{
 const hanging=input({cabinetKind:'hanging',mountingHeight:1900});
 const group=build(unit('A',defaults),unit('B',hanging,0,'A'));
 assert.equal(group.modules[1].x,0);assert.equal(group.minX,-50);
 assert.equal(group.extentWidth,680);assert.equal(group.height,1980);
 assert.equal(byName(group,'2-fascia-top').origin[2],1900);
 assert.equal(byName(group,'2-fascia-top').max[2],1980);
});
test('Unplausible Maße, Frontüberschneidungen und Arbeitsplattenkonflikte werden benannt',()=>{
 for(const bad of [{size:0},{thickness:0},{setback:-1},{setback:500}]){
  assert.throws(()=>confirmCabinet(input({fascias:{left:settings(50,bad)}})),/Seitenblende links/);
 }
 assert.throws(()=>confirmCabinet(input({worktop:worktopDefaults})),/Obere Blende überschneidet die Arbeitsplatte/);
 assert.throws(()=>cabinetAssembly({units:[unit('A',input())],worktop:worktopDefaults},confirmCabinet),/Obere Blende überschneidet eine Arbeitsplatte/);
});
test('Zeichnung enthält Gesamtansicht, Korpusmaße ohne Blenden und echte Einzelteilmaße',()=>{
 const r=confirmCabinet(input({door:{}})).result;
 const pages=cabinetDrawingPages(input({door:{}}),r,'Schrank');
 assert.equal(pages.length,5);
 assert.ok(pages[0].includes('Gesamtzeichnung mit Blenden'));assert.ok(pages[0].includes('>680</text>'));
 assert.ok(pages[1].includes('Korpusmaße ohne Blenden'));
 assert.ok(pages[2].includes('>720</text>'));assert.ok(pages[2].includes('>50</text>'));
 assert.ok(pages[3].includes('>8</text>'));assert.ok(pages[4].includes('>680</text>'));
 assert.ok(pages[4].includes('Hinterlegte Befestigungsleiste'));
 assert.match(pages[3],/\.dim,\.border\{stroke:#181818;stroke-width:\.25;fill:none\}/);
 assert.match(pages[3],/\.axis\{stroke:#181818;stroke-width:\.25;stroke-dasharray:6 1 1 1;fill:none\}/);
});
