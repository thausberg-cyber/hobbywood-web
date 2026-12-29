import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {confirmCabinet,defaults} from '../cabinet-ui.mjs';
import {cabinetPlinth} from '../core/cabinet-plinth.mjs';

const reference={...defaults,corner:'Flachdübel',plinth:{height:100,inset:10,rearInset:20,thickness:19},
 worktop:{thickness:30,left:0,right:0,rear:5,front:20,material:''},
 door:{layout:'overlay',opening:'whole',hingeSide:'left',thickness:19,gap:2,count:1},
 drawer:{guide:'mechanical',layout:'overlay',opening:'whole',zone:200,height:150,thickness:19,gap:2,rabbetReveal:7,rabbetDepth:6},
 handles:{door:{type:'pull',spacing:128,edge:'auto',fromEdge:35,fromTop:50,orientation:'vertical',diameter:5,reference:'first'},
 drawer:{type:'pull',spacing:128,edge:'left',fromEdge:null,fromTop:null,orientation:'horizontal',diameter:5,reference:'first'}}};
const snapshot=r=>({
 parts:r.parts.map(({id,origin,size})=>({id,origin,size})),
 cuts:r.stockCuts.map(({id,dimensions,finishedDimensions,material})=>({id,dimensions,finishedDimensions,material}))
});
const withoutFascia=r=>({
 parts:r.parts.filter(p=>!p.id.startsWith('fascia-')),
 cuts:r.cuts.filter(c=>!c.id?.startsWith('fascia-'))
});
test('Referenzschrank: gespeicherte Maße, Bauteile, Beschläge und Zuschnittliste bleiben beim Ergänzen einer Blende erhalten',()=>{
 const old=confirmCabinet(reference),input=JSON.parse(JSON.stringify(old.state.input));
 assert.equal(input.width,600);assert.equal(input.height+input.plinth.height+input.worktop.thickness,850);assert.equal(input.depth,429);
 assert.equal(cabinetPlinth(input).model.p.depth,409);
 assert.equal(old.result.drawer.hardware.length,400);
 assert.equal(old.result.door.height,517);assert.deepEqual(old.result.drawer.frontCut.dimensions,[596,197,19]);
 assert.equal(old.result.worktop.depth,474.5);assert.equal(input.handles.door.spacing,128);
 const next=confirmCabinet({...input,fascias:{left:{size:50,thickness:19,material:'MDF'}}},old.state);
 const {fascias,...other}=next.state.input;assert.deepEqual(other,input);
 assert.deepEqual(withoutFascia(snapshot(next.result)),snapshot(old.result));
 assert.deepEqual(next.result.stockCuts.find(c=>c.id==='fascia-left').dimensions,[720,50,19]);
 assert.equal(next.state.revision,old.state.revision+1);
});
test('Referenzschrank: tatsächlicher Altstand muss geometrie- und maßgleich in dev05 berechnet werden',async()=>{
 if(!process.env.REFERENCE_OLD_ROOT)throw Error('REFERENCE_OLD_ROOT must point to a separately checked-out older app');
 const {confirmCabinet:confirmOld}=await import(pathToFileURL(path.resolve(process.env.REFERENCE_OLD_ROOT,'erprobung-dev05/cabinet-ui.mjs')));
 const old=confirmOld(reference),uploaded=JSON.parse(JSON.stringify(old.state));
 const next=confirmCabinet(uploaded.input,uploaded);
 assert.deepEqual(next.state.input,uploaded.input);assert.deepEqual(snapshot(next.result),snapshot(old.result));
 const extended=confirmCabinet({...uploaded.input,fascias:{left:{size:50,thickness:19,material:'MDF'}}},next.state);
 assert.deepEqual(withoutFascia(snapshot(extended.result)),snapshot(old.result));
});
