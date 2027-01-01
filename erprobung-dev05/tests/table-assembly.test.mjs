import test from 'node:test';
import assert from 'node:assert/strict';
import {tableHardwareSuggestions,mergeTableHardwarePurchases} from '../core/table-hardware.mjs';
import {tableArrangementWithoutCuts} from '../core/table-drawing-arrangement.mjs';
import {basePreviewBox,openBaseModel,openBasePreviewParts} from '../open-base.mjs';
import {tableSourceGeometry,tableAssemblyModel,tableAssemblyPages,tableFixingReferences} from '../core/table-assembly.mjs';

const board=basePreviewBox('plate',[0,0,0],[1500,1000,30],[130,120,110]);
const support=basePreviewBox('base',[0,0,0],[1200,760,700],[120,90,60]);
const projection=basePreviewBox('rod',[-25,350,120],[1250,30,30],[120,90,60]);
const top={parts:[board],cuts:[{name:'Tischplatte',quantity:1,length:1500,width:1000,thickness:30,material:'Ahorn'}]};
const base={parts:[support,projection],cuts:[
 {name:'Wange',quantity:1,length:700,width:760,thickness:35,material:'Ahorn'},
 {name:'Wange',quantity:1,length:700,width:760,thickness:35,material:'Ahorn'}
]};
top.geometry=tableSourceGeometry(top.parts,true);
base.geometry=tableSourceGeometry(base.parts,false);

test('Tisch nutzt die Auflagekante, selbst wenn ein Rundsteg darunter vorsteht',()=>{
 const draft={top,base,placement:'center'};
 const centered=tableAssemblyModel(draft);
 assert.deepEqual(centered.overhangs,{left:150,right:150,front:120,rear:120});
 assert.equal(centered.plate.bottom,700);
 assert.deepEqual(centered.dimensions,[1500,1000,730]);
 const shifted=tableAssemblyModel({...draft,placement:'manual',left:'120',front:'100'});
 assert.deepEqual(shifted.overhangs,{left:120,right:180,front:100,rear:140});
 assert.deepEqual(shifted.parts[0].origin,[-120,-140,700]);
 assert.equal(shifted.cuts.find(cut=>cut.name==='Wange').quantity,2);
 const drawings=tableAssemblyPages(shifted,'Tisch');
 const [drawing]=drawings;
 assert.match(drawing,/Vorn 100 mm · hinten 140 mm/);
 assert.equal(drawings.length,1);
 assert.equal(tableAssemblyModel({...draft,placement:'manual',left:'301',front:'100'}).ok,false);
 assert.equal(tableAssemblyModel({...draft,placement:'manual',left:'',front:'0'}).ok,false);
});

function sourceFor(parts){
 return {...base,parts,geometry:tableSourceGeometry(parts,false)};
}

test('Befestigungspaare bleiben bei einer Änderung der Plattenüberstände am Untergestell',()=>{
 const wanges=sourceFor([
  basePreviewBox('left',[0,0,0],[35,760,700],[120,90,60]),
  basePreviewBox('right',[1165,0,0],[35,760,700],[120,90,60])
 ]);
 const pattern={reference:'wanges',inset:'12,5',along:'220',front:{type:'fixed'},rear:{type:'sliding',direction:'y'}};
 const draft={top,base:wanges,placement:'center',fixing:{method:'hardware',detail:'Beschlag nach eigener Vorgabe',pattern}};
 const result=tableAssemblyModel(draft);
 assert.equal(result.ok,true);
 assert.deepEqual(result.fixing.points.map(({id,u,v,direction})=>[id,u,v,direction]),[
  ['F1L',47.5,540,null],['F1R',1152.5,540,null],['G2L',47.5,220,'y'],['G2R',1152.5,220,'y']
 ]);
 const shifted=tableAssemblyModel({...draft,placement:'manual',left:'120',front:'100'});
 assert.deepEqual(shifted.fixing.points,result.fixing.points);
 const [overview,underside]=tableAssemblyPages(shifted,'Tisch');
 assert.match(overview,/siehe Unteransicht/);
 assert.match(underside,/data-table-fixing-point="G2R"/);
 assert.match(underside,/>A 12,5</);
 assert.match(underside,/>B 220</);
 assert.equal([...underside.matchAll(/data-table-fixing-dimension=/g)].length,2);
 assert.match(underside,/rechtwinklig/);
 pattern.inset='-10';
 assert.match(tableAssemblyModel(draft).issue,/Beide Abstände/);
 pattern.inset='565';
 assert.match(tableAssemblyModel(draft).issue,/halbe lichte/);
 pattern.inset='15';
 pattern.along='380';
 assert.match(tableAssemblyModel(draft).issue,/halbe lichte/);
 const legacy={...draft,fixing:{method:'hardware',points:[{type:'fixed',x:'150',y:'200'}]}};
 const legacyResult=tableAssemblyModel(legacy);
 assert.equal(legacyResult.legacyFixing,true);
 assert.equal(legacyResult.fixing,null);
 assert.equal(tableAssemblyPages(legacyResult,'Altstand').length,1);
 assert.equal(legacy.fixing.points[0].x,'150');
 const savedPairs={...draft,fixing:{method:'hardware',pairs:[{type:'fixed',reference:'wanges',inset:'12,5',along:'40'}]}};
 assert.equal(tableAssemblyModel(savedPairs).legacyFixing,true);
});

test('Zargen und Fußinnenseiten erzeugen jeweils genau vier Eckpunkte aus zwei Maßen',()=>{
 const input={width:1200,depth:760,height:700,postWidth:60,postDepth:45,apronThickness:20,apronHeight:80};
 const model=openBaseModel(input);
 assert.equal(model.ok,true);
 const open=sourceFor(openBasePreviewParts(model));
 assert.deepEqual(Object.keys(tableFixingReferences(open)),['aprons','feet']);
 const pattern={reference:'aprons',inset:'10',along:'100'};
 const draft={top,base:open,placement:'center',fixing:{method:'buttons',pattern}};
 const result=tableAssemblyModel(draft);
 assert.equal(result.ok,true,result.issue);
 assert.deepEqual(result.fixing.points.map(({id,u,v})=>[id,u,v]),[
  ['P1L',30,640],['P1R',1170,640],['P2L',30,120],['P2R',1170,120]
 ]);
 pattern.reference='feet';
 pattern.along='15';
 assert.deepEqual(tableAssemblyModel(draft).fixing.points.map(({u,v})=>[u,v]),[
  [70,700],[1130,700],[70,60],[1130,60]
 ]);
});

test('Katalog gleicht Zarge, Platte und Gleitpunkte ab, ohne einen Artikel zu setzen',()=>{
 const input={width:1200,depth:760,height:700,postWidth:60,postDepth:45,apronThickness:20,apronHeight:80};
 const open=sourceFor(openBasePreviewParts(openBaseModel(input)));
 const pattern={reference:'aprons',inset:'12,5',along:'100',
  front:{type:'fixed'},rear:{type:'sliding',direction:'y'}};
 const draft={top,base:open,placement:'center',fixing:{method:'hardware',pattern}};
 const result=tableAssemblyModel(draft);
 assert.equal(result.fixing.article,null);
 const candidates=tableHardwareSuggestions({...result,top:{grain:'length'}});
 assert.deepEqual(candidates.map(item=>item.article),['21650','929']);
 assert.ok(candidates.every(item=>item.instructions.endsWith('.pdf')||item.instructions.includes('.pdf?')));
 assert.equal(tableHardwareSuggestions({...result,plate:{bottom:0,top:15},top}).some(item=>item.article==='21650'),false);
 assert.equal(tableHardwareSuggestions({...result,fixing:{...result.fixing,reference:'feet'},top}).length,0);
 draft.fixing.catalogId='osborne-929';
 const selected=tableAssemblyModel(draft);
 assert.equal(selected.fixing.article.article,'929');
 assert.match(tableAssemblyPages(selected,'Tisch')[1],/Osborne Wood Products · Art. 929/);
 const parts=mergeTableHardwarePurchases([{id:'manual',source:'manual'}],draft.fixing);
 assert.deepEqual(parts.map(({id,supplier,product,quantity})=>[id,supplier,product,quantity]),[
  ['manual',undefined,undefined,undefined],['table-top-hardware','Osborne Wood Products','929','2 Stück']
 ]);
 assert.deepEqual(mergeTableHardwarePurchases(parts,draft.fixing),parts);
 assert.equal(mergeTableHardwarePurchases(parts,{...draft.fixing,catalogId:null}).length,1);
 for(const [catalogId,indication] of [
  ['osborne-929',/Ausnehmung mit Forstnerbohrer Ø 19,05/],
  ['rockler-21650',/Beschlagdicke 2,78/],
  ['rockler-34215',/Nutbreite 2,38 mm · Nuttiefe 7,94 mm/]
 ]){
  draft.fixing.catalogId=catalogId;
  assert.match(tableAssemblyPages(tableAssemblyModel(draft),'Tisch')[2],indication);
 }

});

test('Eine zuvor gelöschte Zuschnittseite verschiebt die Unteransicht auf Blatt 2',()=>{
 const id='cabinet-3-table-fixing-1';
 const after=tableArrangementWithoutCuts({originalCount:3,extraSheets:0,hiddenSheets:[1],excludedKeys:['table-cuts-1/1'],
  positions:{[id]:{sheet:2,x:3,y:4}},anchors:{[id]:{key:'table-fixing-1/1',sheet:2,x:18,y:38}}},1);
 assert.deepEqual(after.hiddenSheets,[]);
 assert.deepEqual(after.excludedKeys,[]);
 assert.equal(after.originalCount,2);
 assert.deepEqual(after.positions['cabinet-2-table-fixing-1'],{sheet:1,x:3,y:4});
 assert.equal(after.anchors['cabinet-2-table-fixing-1'].sheet,1);
});
