import test from 'node:test';
import assert from 'node:assert/strict';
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
 const [drawing,cuts]=tableAssemblyPages(shifted,'Tisch');
 assert.match(drawing,/Vorn 100 mm · hinten 140 mm/);
 assert.match(cuts,/Untergestell/);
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
 const draft={top,base:wanges,placement:'center',fixing:{method:'hardware',detail:'Beschlag nach eigener Vorgabe',pairs:[
  {type:'fixed',reference:'wanges',inset:'12,5',along:'220'},
  {type:'sliding',reference:'wanges',inset:'15',along:'500',direction:'y'}
 ]}};
 const result=tableAssemblyModel(draft);
 assert.equal(result.ok,true);
 assert.deepEqual(result.fixing.points.map(({id,u,v,direction})=>[id,u,v,direction]),[
  ['F1L',47.5,540,null],['F1R',1152.5,540,null],['G2L',50,260,'y'],['G2R',1150,260,'y']
 ]);
 const shifted=tableAssemblyModel({...draft,placement:'manual',left:'120',front:'100'});
 assert.deepEqual(shifted.fixing.points,result.fixing.points);
 const [overview,cuts,underside]=tableAssemblyPages(shifted,'Tisch');
 assert.match(overview,/siehe Unteransicht/);
 assert.match(cuts,/Zuschnittliste/);
 assert.match(underside,/data-table-fixing-point="G2R"/);
 assert.match(underside,/>12,5</);
 assert.match(underside,/rechtwinklig/);
 draft.fixing.pairs[1].inset='-10';
 assert.match(tableAssemblyModel(draft).issue,/Beide Abstände/);
 draft.fixing.pairs[1].inset='565';
 assert.match(tableAssemblyModel(draft).issue,/Innenbereich/);
 draft.fixing.pairs[1]={...draft.fixing.pairs[0]};
 assert.match(tableAssemblyModel(draft).issue,/bereits ein Befestigungspunkt/);
 const legacy={...draft,fixing:{method:'hardware',points:[{type:'fixed',x:'150',y:'200'}]}};
 const legacyResult=tableAssemblyModel(legacy);
 assert.equal(legacyResult.legacyFixing,true);
 assert.equal(legacyResult.fixing,null);
 assert.equal(tableAssemblyPages(legacyResult,'Altstand').length,2);
 assert.equal(legacy.fixing.points[0].x,'150');
});

test('Offenes Untergestell verwendet Querzargen und innere Flächen beider Fußpaare',()=>{
 const input={width:1200,depth:760,height:700,postWidth:60,postDepth:45,apronThickness:20,apronHeight:80};
 const model=openBaseModel(input);
 assert.equal(model.ok,true);
 const open=sourceFor(openBasePreviewParts(model));
 const references=tableFixingReferences(open);
 assert.deepEqual(Object.keys(references),['aprons','feetFront','feetRear']);
 const result=tableAssemblyModel({top,base:open,placement:'center',fixing:{method:'buttons',pairs:[
  {type:'fixed',reference:'aprons',inset:'10',along:'100'},
  {type:'sliding',reference:'feetFront',inset:'10',along:'15',direction:'x'},
  {type:'sliding',reference:'feetRear',inset:'10',along:'15',direction:'x'}
 ]}});
 assert.equal(result.ok,true,result.issue);
 assert.deepEqual(result.fixing.points.map(({u,v})=>[u,v]),[
  [30,615],[1170,615],[70,700],[1130,700],[70,60],[1130,60]
 ]);
});
