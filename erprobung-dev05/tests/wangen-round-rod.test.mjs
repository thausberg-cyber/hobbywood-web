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

test('Sacklöcher verlängern den Steg um beide Einstecktiefen',()=>{
 const model=wangenBaseModel({...base,...flush,rodJoint:'socket',rodSocketDepth:12,rodWedges:'yes'});
 assert.equal(model.ok,true);
 assert.equal(model.rod.length,418);
 assert.equal(model.rod.start,6);
 assert.equal(model.rod.wedged,false);
 const [summary,details]=wangenBasePages(model);
 assert.doesNotMatch(summary,/Ø 30 × 418 mm/);
 assert.match(details,/Rundsteg Ø 30 · Länge 418 mm/);
 assert.match(details,/2 × Ø 30 · Bohrtiefe 12 mm/);
 assert.match(details,/Frontalschnitt C–C/);
 assert.doesNotMatch(details,/round-rod-wedges/);
 assert.match(wangenBaseModel({...model.p,rodSocketDepth:18}).errors.join(),/vor der Außenseite/);
});

test('Verdübelung: Rundsteg auf lichte Weite, zwei separate Dübel und getrennte Bohrtiefen',()=>{
 const params={...base,...flush,...feet,rodJoint:'dowel',rodDowelDiameter:8,rodDowelLength:30,rodDowelWangeDepth:12,rodDowelEndDepth:20};
 const model=wangenBaseModel(params);
 assert.equal(model.ok,true);
 assert.deepEqual(model.parts.slice(1,3),[
  {name:'Rundsteg',quantity:1,length:394,diameter:30},{name:'Holzdübel',quantity:2,length:30,diameter:8}
 ]);
 const pages=wangenBasePages(model);
 assert.match(pages.at(-1),/2 × Ø 8 · Bohrtiefe 12 mm/);
 assert.match(pages.at(-1),/2 × Holzdübel Ø 8 × 30 mm/);
 assert.match(pages.at(-1),/>20<\/text>/);
 for(const change of [{rodDowelLength:33},{rodDowelDiameter:30},{rodDowelWangeDepth:18},{rodDowelEndDepth:197}]){
  assert.equal(wangenBaseModel({...params,...change}).ok,false);
 }
});

test('Gesamthöhe bestimmt Wangenhöhe einschließlich Feder, auch nach Änderungen',()=>{
 const params={...base,...flush,...feet,height:490,heightBasis:'overall'};
 const model=wangenBaseModel(params);
 assert.equal(model.p.height,490);
 assert.equal(model.wangeHeight,465);
 assert.equal(model.parts[0].length,465);
 assert.match(wangenBasePages(model)[0],/>490<\/text>/);
 const changed=wangenBaseModel({...params,railHeight:35});
 assert.equal(changed.p.height,490);
 assert.equal(changed.parts[0].length,460);
 assert.match(wangenBasePages(changed)[0],/Wangenhöhe einschließlich Feder · 460 mm/);
 assert.doesNotMatch(wangenBasePages(changed)[0],/2 × Wange · 460 × 400 × 18 mm/);
 assert.equal(wangenBaseModel({...params,withRails:'no'}).parts[0].length,490);
 assert.match(wangenBaseModel({...params,height:25}).errors.join(),/Gesamthöhe/);
});

test('Altstand mit gespeicherter Wangenhöhe behält Geometrie, Zuschnitt und Werkzeichnung',()=>{
 const legacy=wangenBaseModel({...base,...flush,...feet});
 assert.equal(legacy.p.height,490);
 assert.equal(legacy.wangeHeight,465);
 assert.equal(legacy.p.heightBasis,'overall');
 const reopened=wangenBaseModel({...legacy.p});
 assert.deepEqual(reopened.parts,legacy.parts);
 assert.deepEqual(wangenBasePreviewParts(reopened),wangenBasePreviewParts(legacy));
 assert.deepEqual(wangenBasePages(reopened),wangenBasePages(legacy));
});

test('Rundsteg: Standfläche ist bei allen Anschlüssen und geänderter Nutleiste die Bezugsebene',()=>{
 const choices=[
  {rodJoint:'through'},
  {rodJoint:'socket',rodSocketDepth:12},
  {rodJoint:'dowel',rodDowelDiameter:8,rodDowelLength:30,rodDowelWangeDepth:12,rodDowelEndDepth:20}
 ];
 for(const choice of choices){
  for(const railHeight of [30,35]){
   const model=wangenBaseModel({...base,...flush,...feet,...choice,height:490,heightBasis:'overall',
    rodHeightBasis:'standing-surface',railHeight});
   assert.equal(model.ok,true);
   const preview=wangenBasePreviewParts(model).find(part=>part.id.endsWith('round-rod'));
   assert.deepEqual(preview.origin,[model.rod.start,200,115]);
   assert.match(wangenBasePages(model).at(-1),/>115<\/text>/);
   assert.match(wangenBasePages(model).at(-1),/Bohrungsmitte ab Vorderkante und Standfläche/);
  }
 }
});

test('Altstand rechnet das Achsmaß bei gleichbleibender physischer Steglage einmal um',()=>{
 const legacy=wangenBaseModel({...base,...flush,...feet,height:490,heightBasis:'overall'});
 assert.equal(legacy.rod.height,140);
 const reopened=wangenBaseModel({...legacy.p,railHeight:35});
 assert.equal(reopened.rod.height,140);
});

test('Verkeilter Steg: die Unterkante bleibt bei anderer Nutleistenhöhe auf demselben Standmaß',()=>{
 const params={...base,...feet,height:490,heightBasis:'overall',variant:'keyed',
  stegHeight:90,stegThickness:24,stegBottom:130,tenonHeight:50,projection:35};
 for(const railHeight of [30,35]){
  const model=wangenBaseModel({...params,railHeight});
  assert.equal(model.ok,true);
  assert.equal(wangenBasePreviewParts(model).find(part=>part.id==='bridge').origin[2],130);
  const pages=wangenBasePages(model);
  assert.match(pages[0],/Stegunterkante ab Standfläche · 130 mm/);
  assert.match(pages[1],/Lochunterkante ab Standfläche · 150 mm/);
 }
});

test('Statusbild zeigt bündige Rundstegenden auf beiden Außenseiten',async()=>{
 const {render}=await import('../core/renderer.mjs');
 const choices=[
  {rodJoint:'through',visible:true},
  {rodJoint:'socket',rodSocketDepth:12,visible:false},
  {rodJoint:'dowel',rodDowelDiameter:8,rodDowelLength:30,rodDowelWangeDepth:12,rodDowelEndDepth:20,visible:false}
 ];
 for(const {visible,...choice} of choices){
  const model=wangenBaseModel({...base,...flush,...feet,...choice});
  const parts=wangenBasePreviewParts(model),rod=parts.findIndex(part=>part.id.endsWith('round-rod'))+1;
  for(const view of ['side','left']){
   const {owners}=render({parts},{width:480,height:300,view});
   assert.equal(owners.includes(rod),visible,choice.rodJoint+' · '+view);
  }
  if(visible)assert.ok(render({parts},{width:480,height:300}).owners.includes(rod));
 }
});
