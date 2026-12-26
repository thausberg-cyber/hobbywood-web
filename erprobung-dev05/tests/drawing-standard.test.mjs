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
