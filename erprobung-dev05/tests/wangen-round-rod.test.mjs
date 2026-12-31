import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wangenBaseModel,wangenBasePages,wangenBasePreviewParts} from '../wangen-base.mjs';

const base={width:430,depth:400,height:465,wangeThickness:18};
const flush={variant:'round',rodDiameter:30,rodFront:200,rodHeight:115};
const feet={withRails:'yes',railHeight:30,grooveWidth:8,grooveDepth:5,footLength:60,reliefDepth:4,railMaterial:'Buche'};

test('Wangenuntergestell uses the outer width for the through rod',()=>{
 const model=wangenBaseModel({...base,...flush,...feet});
 assert.equal(model.ok,true);
 assert.deepEqual(model.parts.slice(1),[
  {name:'Rundsteg',quantity:1,length:430,diameter:30},
  {name:'Nutleiste · Buche',quantity:2,length:400,width:18,thickness:30}
 ]);
 assert.equal(model.rail.rise,25);
 const parts=wangenBasePreviewParts(model),rod=parts.find(part=>part.id==='flush-round-rod');
 assert.deepEqual(rod.origin,[0,200,140]);
 assert.equal(rod.solid.layers[0].high,430);
 assert.equal(parts.filter(part=>part.id.startsWith('rail-')).length,2);
 const pages=wangenBasePages(model);
 assert.equal(pages.length,2);
 assert.match(pages[0],/>490<\/text>/);
 assert.match(pages[1],/2 × Ø 30 durchgehend · Steg außen bündig/);
 assert.match(pages[1],/Vertikalschnitt B–B/);
 assert.match(pages[1],/>280<\/text>/);
});

test('Rundsteg und Nutleisten sind unabhängig und prüfen die Bearbeitungsgrenzen',()=>{
 assert.equal(wangenBasePages(wangenBaseModel(base)).length,1);
 assert.equal(wangenBaseModel({...base,...flush}).ok,true);
 assert.equal(wangenBaseModel({...base,...feet}).ok,true);
 assert.match(wangenBaseModel({...base,...flush,rodFront:15}).errors.join(),/Wangentiefe/);
 assert.match(wangenBaseModel({...base,...feet,grooveDepth:27}).errors.join(),/zwischen Nutgrund/i);
 assert.match(wangenBaseModel({...base,...feet,footLength:200}).errors.join(),/Standflächen/);
});

test('Bündiger Rundsteg: Keile sind optional und erscheinen nur schematisch in der Zeichnung',()=>{
 const plain=wangenBaseModel({...base,...flush,...feet});
 const keyed=wangenBaseModel({...base,...flush,...feet,rodWedges:'yes'});
 assert.equal(plain.rod.wedged,false);
 assert.equal(keyed.rod.wedged,true);
 assert.equal(keyed.rod.length,base.width);
 assert.deepEqual(keyed.parts,plain.parts);
 const plainDetail=wangenBasePages(plain).at(-1);
 const keyedDetail=wangenBasePages(keyed).at(-1);
 assert.doesNotMatch(plainDetail,/round-rod-wedges/);
 assert.match(keyedDetail,/Rundstegenden · schematisch/);
 const group=keyedDetail.split('data-drawing-block="round-rod-wedges"')[1].split('</g>')[0];
 assert.equal((group.match(/class="keil"/g)??[]).length,2);
 assert.doesNotMatch(group,/class="(?:dim|measure)"/);
 assert.match(keyedDetail,/2 × Ø 30 durchgehend/);
});
