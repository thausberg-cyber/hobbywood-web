import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wavePath,breakLine,interruptedContour,leaderLine,materialDesignation} from '../core/drawing-lines.mjs';
const points=path=>(path.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);
test('Wave has exact endpoints, uniform paper pitch and both amplitudes',()=>{
 for(const [a,b] of [[[0,0],[35,0]],[[1,4],[1,39]],[[4,9],[29,34]],[[0,0],[2,0]]]){
  const values=points(wavePath(a,b));
  assert.deepEqual(values.slice(0,2),a);
  assert.deepEqual(values.slice(-2),b);
  assert.ok(values.length>=34);
  assert.match(breakLine(a,b),/class="break" data-break-line/);
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
  const h=Array.from({length:values.length/2},(_,i)=>(-(values[i*2]-a[0])*dy+(values[i*2+1]-a[1])*dx)/l);
  assert.ok(Math.max(...h)>.1&&Math.min(...h)<-.1);
  assert.ok(Math.max(...h)<=.65002&&Math.min(...h)>=-.65002);
 }
});
test('Hatchet contour ends at the identical wave, no straight crop stroke',()=>{
 const svg=interruptedContour([[0,0],[35,0],[35,20],[0,20]],[1],'hatch');
 const path=wavePath([35,0],[35,20]);
 assert.ok(svg.includes(path.slice(path.indexOf(' L '))));
 assert.ok(svg.includes(breakLine([35,0],[35,20])));
 assert.ok(!svg.includes('class="visible-edge" d="M 35,0 L 35,20"'));
});

test('Hinweislinien erhalten ihr Ende am fachlich bestimmten Ziel',()=>{
 const path=[[1,4],[12,7],[20,7]];
 assert.match(leaderLine(path,'edge'),/data-drawing-arrow/);
 assert.match(leaderLine(path,'surface'),/<circle cx="1" cy="4"/);
 assert.doesNotMatch(leaderLine(path,'line'),/data-drawing-arrow|<circle/);
});

test('Nur ausdrücklich melaminbeschichtete Träger erhalten ein MFB-Kürzel',()=>{
 assert.equal(materialDesignation('Melaminharzbeschichtete MDF 19'),'MFB MDF 19');
 assert.equal(materialDesignation('Spanplatte P2, melaminbeschichtet'),'MFB Spanplatte P2');
 assert.equal(materialDesignation('Eiche weiß'),'Eiche weiß');
});

test('Abbruch erhält Schraffurgrenze und lässt die echte Öffnung gerade',()=>{
 const hole=[[4,4],[12,4],[12,12],[4,12]];
 const svg=interruptedContour([[0,0],[20,0],[20,20],[0,20]],[0,2],'cut',{holes:[hole]});
 assert.equal([...svg.matchAll(/data-break-line/g)].length,2);
 assert.ok(svg.includes(wavePath([0,0],[20,0])));
 assert.match(svg,/fill-rule="evenodd"[^>]+M 4,4 L 12,4 L 12,12 L 4,12 Z/);
 assert.match(svg,/<path class="visible-edge" d="M 4,4 L 12,4 L 12,12 L 4,12 Z"/);
});

test('Pfosten-Zargen- und Steckklotzdetails markieren ihre abgeschnittenen Konturen',async()=>{
 const {openBaseModel,openBasePages}=await import('../open-base.mjs');
 const {sockelModel,sockelPages}=await import('../core/panel-plinth.mjs');
 const base=openBaseModel({width:580,depth:409,height:700,postWidth:40,postDepth:40,apronThickness:20,
  apronHeight:55,corner:'grooveTenon',apronInset:3,tenonThickness:7,nutLength:8,nutHeight:16});
 assert.equal(base.ok,true,base.errors.join(', '));
 const [overview,detail]=openBasePages(base);
 assert.doesNotMatch(overview,/data-break-line/);
 assert.equal([...detail.matchAll(/data-break-line/g)].length,4);
 const plinth=sockelModel({width:580,depth:409,height:100,thickness:19,material:'Eiche',rearInset:20,blockWidth:45,
  blockDepth:35,blockHeight:20,blockChamfer:3,clearance:.5,blockMaterial:'Buche',
  frontJoint:'biscuit',rearJoint:'biscuit',frontCount:1,rearCount:1,frontSize:'10',rearSize:'20'});
 assert.equal(plinth.ok,true,plinth.errors.join(', '));
 const detailSheet=sockelPages(plinth)[1];
 assert.match(detailSheet,/data-drawing-block="plinth-section-c"[^>]*>[\s\S]*?data-break-line/);
});
