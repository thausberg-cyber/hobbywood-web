import test from 'node:test';
import assert from 'node:assert/strict';
import {basePreviewBox} from '../open-base.mjs';
import {tableSourceGeometry,tableAssemblyModel,tableAssemblyPages} from '../core/table-assembly.mjs';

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

test('Tischbefestigung übernimmt Fest- und Gleitpunkte mit festen Referenzkanten',()=>{
 const draft={top,base,placement:'center',fixing:{method:'hardware',detail:'Beschlag nach eigener Vorgabe',points:[
  {type:'fixed',x:'150,5',y:'220'},
  {type:'sliding',x:'1330',y:'500',direction:'y'}
 ]}};
 const result=tableAssemblyModel(draft);
 assert.equal(result.ok,true);
 assert.deepEqual(result.fixing.points.map(({id,x,y,direction})=>[id,x,y,direction]),[
  ['F1',150.5,220,null],['G2',1330,500,'y']
 ]);
 const shifted=tableAssemblyModel({...draft,placement:'manual',left:'120',front:'100'});
 assert.deepEqual(shifted.fixing.points,result.fixing.points);
 const [overview,cuts,underside]=tableAssemblyPages(shifted,'Tisch');
 assert.match(overview,/siehe Unteransicht/);
 assert.match(cuts,/Zuschnittliste/);
 assert.match(underside,/data-table-fixing-point="G2"/);
 assert.match(underside,/150,5/);
 assert.match(underside,/rechtwinklig/);
 draft.fixing.points[1].direction='';
 assert.match(tableAssemblyModel(draft).issue,/Gleitrichtung/);
 draft.fixing.points[1].direction='y';
 draft.fixing.points[1].x='1500';
 assert.match(tableAssemblyModel(draft).issue,/innerhalb der Platte/);
 draft.fixing.points[1].x='150,50';
 draft.fixing.points[1].y='220';
 assert.match(tableAssemblyModel(draft).issue,/bereits ein Befestigungspunkt/);
});
