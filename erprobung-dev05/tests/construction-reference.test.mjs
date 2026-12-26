import assert from 'node:assert/strict';
import test from 'node:test';
import {analyzeReference, queueReferenceRequests, referenceKnowledge, referenceResult, mountConstructionReference} from '../construction-reference.mjs';
import {frameSample, buildFrameConstruction, frameConstructionPages} from '../core/frame-construction.mjs';
import {frameShelfLapDetail,FRAME_SHELF_SLIDING_LAP} from '../core/frame-shelf.mjs';
import {sketchInkRegion} from '../sketch-detail.mjs';

const media=[{name:'Wandrahmen',sketch:false},{name:'Seitenansicht',sketch:true},{name:'Explosionsansicht',sketch:true}];
const evidence=[
 'ANGABE shelf = present | Foto 1: Eine Ablage sitzt zwischen den aufrechten Friesen.',
 'ANGABE thickness = 40 mm | Skizze 2: 40 an der Tiefenmaßlinie in der Seitenansicht.',
 'ANGABE shelfThickness = 30 mm | Skizze 2: 30 als vertikales Maß zwischen Ober- und Unterkante der Ablage.',
 'ANGABE shelfLapHeight = full | Skizze 3: Die 30-mm-Ausnehmung reicht von der Ablageunterkante bis zu ihrer Oberkante.',
 'ANGABE shelfLapSplit = depth-halves | Skizze 2: Die waagerechte 40-mm-Maßlinie ist mit 1/2 und 1/2 geteilt.',
 'ANGABE shelfLapCut = through | Skizze 3: Die gezeichnete Ausklinkung an der Hinterkante reicht bis zur Brettunterseite.',
 'ANGABE shelfLapDirection = front-to-wall | Skizze 3: Der Pfeil weist von der Ablage zum Fries und zur Wandseite.'
];
function result(lines=evidence,sources=media){
 return referenceResult('frame',{recognized:lines},sources);
}
const connection=output=>output.proposals.find(item=>item.key==='shelfConnection');

test('Parallele Analyseaufträge werden einzeln gesendet und nur die abgewiesene Anfrage wird wiederholt',async()=>{
 const calls=[],waits=[],notices=[];
 const overview=[media[0]],detail=[media[1]];
 const request=queueReferenceRequests(async(images,knowledge)=>{
  calls.push({images,knowledge});
  if(calls.length===1)return new Response(null,{status:429,headers:{'Retry-After':'7'}});
  return Response.json({knowledge});
 },{wait:async delay=>waits.push(delay),onRetry:seconds=>notices.push(seconds)});
 assert.deepEqual(await Promise.all([request(overview,'Übersicht'),request(detail,'Detail')]),[{knowledge:'Übersicht'},{knowledge:'Detail'}]);
 assert.deepEqual(calls.map(call=>call.knowledge),['Übersicht','Übersicht','Detail']);
 assert.equal(calls[0].images,calls[1].images);
 assert.deepEqual(waits,[7000]);
 assert.deepEqual(notices,[7,null]);
});

test('Bei erneutem HTTP 429 enden auch bereits wartende Teilanfragen',async()=>{
 let posts=0;
 const waits=[];
 const request=queueReferenceRequests(async()=>{posts++;return new Response(null,{status:429});},
  {wait:async delay=>waits.push(delay)});
 const results=await Promise.allSettled([request(media,'Übersicht'),request(media,'Detail')]);
 assert.equal(posts,2);
 assert.deepEqual(waits,[30000]);
 assert.ok(results.every(result=>result.status==='rejected'&&/Vorlagen bleiben geladen/.test(result.reason.message)));
});

test('Ein Abbruch während der Wartezeit verhindert weitere Anfragen',async()=>{
 const controller=new AbortController();
 let posts=0;
 const request=queueReferenceRequests(async()=>{posts++;return new Response(null,{status:429});},
  {signal:controller.signal,onRetry:()=>controller.abort()});
 await assert.rejects(request(media,'Übersicht'),{name:'AbortError'});
 assert.equal(posts,1);
});

test('Unabhängige Skizzenbefunde behalten ihre Quelle und verdrängen die falsche Ablagetiefe',async()=>{
 const combined=[
  evidence[0],
  'ANGABE shelfDepth = 40 mm | Skizze 2: Die waagerechte Maßlinie verläuft angeblich von der Rahmenvorderfläche zur Vorderkante des Ablagebretts.',
  'ANGABE thickness = 50 mm | Skizze 2: Maß am Fries.'
 ];
 for(const sources of [media,[media[0],media[2],media[1]]]){
  const analysis=await analyzeReference('frame',sources,async(items,knowledge)=>{
   if(items.length===3)return {recognized:combined};
   assert.match(knowledge,/ausschließlich die eine Werkstattskizze/);
   const selected=items[0]===media[1]?[1,2,4]:[3,5,6];
   return {recognized:selected.map(i=>evidence[i].replace(/Skizze [23]/u,'Skizze 1'))};
  });
  const output=referenceResult('frame',analysis,sources);
  assert.deepEqual(connection(output)?.requirements,{thickness:40,shelfThickness:30});
  assert.ok(!output.proposals.some(item=>item.key==='shelfDepth'));
 }
});

test('Anschlussdetail braucht keine unbemaßten Rahmen- und Ablageabmessungen',()=>{
 const params={thickness:40,shelf:{thickness:30,connection:FRAME_SHELF_SLIDING_LAP}};
 const drawing=frameShelfLapDetail(params,{title:'Wandrahmen'});
 assert.match(drawing,/Schnitt B1–B1/);
 const labels=Array.from(drawing.matchAll(/<text[^>]+>([^<]+)<\/text>/g),match=>match[1]);
 assert.deepEqual(labels.filter(label=>/^\d+$/.test(label)),['20','20','40','30']);
 assert.match(drawing,/Einschub von vorne zur Wand/);
 assert.equal(frameShelfLapDetail({...params,shelf:{...params.shelf,thickness:''}},{title:'Wandrahmen'}),'');
});

test('Detailvergrößerung liefert Pfeil und Ausklinkung mit der Nummer der Originalskizze',async()=>{
 const cropped={...media[2],name:'Vergrößerung'};
 const analysis=await analyzeReference('frame',media,async(items)=>{
  if(items.length===3)return {recognized:[evidence[0]]};
  if(items.length===2){
   assert.deepEqual(items,[media[2],cropped]);
   return {recognized:[
    'ANGABE shelfLapCut = through | Skizze 2: Gestrichelte senkrechte Begrenzung zwischen oberer und unterer Kante der Ausklinkung.',
    'ANGABE shelfLapDirection = front-to-wall | Skizze 2: Die Spitze zeigt zur Friesausnehmung, der Schaft liegt auf der Seite der getrennten Ablage.'
   ]};
  }
  const selected=items[0]===media[1]?[1,2,4]:[3];
  return {recognized:selected.map(i=>evidence[i].replace(/Skizze [23]/u,'Skizze 1'))};
 },false,{enlarge:async item=>item===media[2]?cropped:null});
 const proposal=connection(referenceResult('frame',analysis,media));
 assert.deepEqual(proposal?.requirements,{thickness:40,shelfThickness:30});
 assert.equal(proposal.sources.find(item=>item.evidence.includes('Spitze'))?.source,'Skizze 3');
 assert.match(proposal.preview,/Einschubtiefe 20 mm/);
});

test('Bemaßte Seitenansicht bestimmt die Brettdicke trotz widersprüchlichem Explosionsmaß',async()=>{
 for(const sources of [media,[media[0],media[2],media[1]]]){
  for(const withSideMeasure of [true,false]){
   const analysis=await analyzeReference('frame',sources,async(items,knowledge)=>{
    if(items.length===3)return {recognized:[evidence[0]]};
    if(items.length===2)return {recognized:[5,6].map(i=>evidence[i].replace('Skizze 3','Skizze 2'))};
    if(items[0]===media[2])return {recognized:[
     'ANGABE shelfThickness = 20 mm | Skizze 1: Angeblich das Maß an der senkrechten Ablagekante.'
    ]};
    if(!knowledge.includes('sideFrameThickness'))return {recognized:[]};
    return {recognized:[
     'ANGABE sideFrameThickness = 40 mm | Skizze 1: waagerechtes Gesamtmaß zwischen den Außenkanten in der Seitenansicht.',
     ...(withSideMeasure?['ANGABE sideShelfThickness = 30 mm | Skizze 1: senkrechtes Maß zwischen Ober- und Unterkante in der Seitenansicht.']:[]),
     'ANGABE sideLapSplit = depth-halves | Skizze 1: zwei Halbzeichen unter dem Fries.',
     'ANGABE sideSlotHeight = full | Skizze 1: beide Begrenzungen folgen den Brettkanten.'
    ]};
   },false,{enlarge:async item=>item===media[2]?{...item,name:'Vergrößerung'}:null});
   const output=referenceResult('frame',analysis,sources);
   if(withSideMeasure){
    const proposal=connection(output);
    assert.deepEqual(proposal?.requirements,{thickness:40,shelfThickness:30});
    assert.match(proposal.preview,/Einschubtiefe 20 mm · Ausnehmung 30 mm hoch/);
    assert.equal(output.proposals.find(item=>item.key==='shelfThickness')?.source,'Skizze '+(sources.indexOf(media[1])+1));
   }else{
    assert.equal(connection(output),undefined);
    assert.ok(!output.proposals.some(item=>item.key==='shelfThickness'));
   }
  }
 }
});

test('Pfeil aus der vergrößerten Explosionsansicht behält ihre Originalnummer',async()=>{
 const sources=[media[0],media[2],media[1]];
 const wrong='Skizze 3 zeigt den Einschubpfeil zum Fries.';
 const analysis=await analyzeReference('frame',sources,async(items,knowledge)=>{
  if(items.length===3)return {summary:'Wandrahmen mit Ablage. '+wrong,recognized:[evidence[0],wrong]};
  if(items.length===2)return {recognized:[5,6].map(i=>evidence[i].replace('Skizze 3','Skizze 2'))};
  if(items[0]===media[1]){
   if(knowledge.includes('sideFrameThickness'))return {recognized:[]};
   return {recognized:[1,2,4,6].map(i=>evidence[i].replace(/Skizze [23]/u,'Skizze 1'))};
  }
  return {recognized:[evidence[3].replace('Skizze 3','Skizze 1')]};
 },false,{enlarge:async item=>item===media[2]?{...item,name:'Vergrößerung'}:null});
 const output=referenceResult('frame',analysis,sources);
 const proposal=connection(output);
 assert.equal(proposal?.sources.find(item=>item.evidence.includes('Pfeil'))?.source,'Skizze 2');
 assert.equal(output.summary,'Wandrahmen mit Ablage.');
 assert.ok(!output.recognized.includes(wrong));
});

test('Ein langer diagonaler Pfeil wird als Region für die separate Prüfung gefunden',()=>{
 const width=480,height=380,pixels=new Uint8ClampedArray(width*height*4).fill(255);
 const mark=(x,y)=>pixels.fill(25,(y*width+x)*4,(y*width+x)*4+3);
 for(let x=70;x<202;x++){
  const y=Math.round(175+(x-70)*.64);
  for(let n=-2;n<=2;n++)mark(x,y+n);
 }
 for(let x=70;x<89;x++)for(let y=175-(x-70);y<175+(x-70);y++)mark(x,y);
 const region=sketchInkRegion(pixels,width,height);
 assert.ok(region&&region.left<=70&&region.right>=202&&region.top<=175&&region.bottom>=260);
});

test('Bemaßte Seitenansicht und Explosionsskizze liefern getrennte Quellen und eine Schnittvorschau',()=>{
 const proposal=connection(result());
 assert.deepEqual(proposal.requirements,{thickness:40,shelfThickness:30});
 assert.equal(proposal.sources.length,4);
 assert.deepEqual(new Set(proposal.sources.map(item=>item.source)),new Set(['Skizze 2','Skizze 3']));
 assert.match(proposal.preview,/Einschubtiefe 20 mm · Ausnehmung 30 mm hoch/);
 assert.match(referenceKnowledge('frame',media),/sichtbaren Rahmenvorderseite zur Wandseite/);
});

test('Erkannter Anschluss räumt widersprüchliche Hinweise unter Offen auf',()=>{
 const unknown=[
  'shelfLapCut ist offen: Eine durchgehende Ausklinkung ist nicht sicher erkennbar.',
  'Der Einschubpfeil ist unklar. Der Werkstoff ist nicht angegeben.',
  'Einschubrichtung und Wandbefestigung sind nicht sicher ablesbar.',
  'Die Außenmaße fehlen.'
 ];
 const complete=referenceResult('frame',{recognized:evidence,unknown},media);
 assert.ok(connection(complete));
 assert.ok(complete.unknown.every(line=>!/shelfLapCut|Ausklinkung|Einschubpfeil|Einschubrichtung/u.test(line)));
 for(const line of ['Der Werkstoff ist nicht angegeben.','Wandbefestigung bleibt offen.','Die Außenmaße fehlen.'])
  assert.ok(complete.unknown.includes(line));
 const incomplete=referenceResult('frame',{recognized:evidence.slice(0,-1),unknown},media);
 assert.ok(!connection(incomplete));
 assert.ok(incomplete.unknown.includes(unknown[1]));
 assert.ok(incomplete.unknown.some(line=>line.includes('Zeigt der Einschubpfeil')));
});

test('Erkannte Rahmendicke entfällt auch in Sammelmeldungen zu offenen Angaben',()=>{
 const unknown=[
  'Werkstoff, Rahmenaußenbreite, Rahmenaußenhöhe, Rahmendicke, Breite der aufrechten und waagerechten Friese, Ablagehöhe und seitlicher Überstand fehlen. Bitte ergänze die Maße und Ausführung unter „Werkzeichnung“.',
  'Rahmendicke und Werkstoff fehlen.',
  'Ablagehöhe sowie Friesdicke fehlen.',
  'Die Rahmendicke ist nicht ablesbar.',
  'Die Brettdicke und die Wandbefestigung fehlen.'
 ];
 const complete=referenceResult('frame',{recognized:evidence,unknown},media);
 assert.equal(complete.proposals.find(item=>item.key==='thickness')?.value,40);
 assert.ok(complete.unknown.every(line=>!/Rahmendicke|Friesdicke/u.test(line)));
 for(const line of [
  'Werkstoff, Rahmenaußenbreite, Rahmenaußenhöhe, Breite der aufrechten und waagerechten Friese, Ablagehöhe und seitlicher Überstand fehlen.',
  'Werkstoff fehlt.',
  'Ablagehöhe fehlt.',
  'Die Wandbefestigung fehlt.'
 ])assert.ok(complete.unknown.includes(line),line);
 const incomplete=referenceResult('frame',{recognized:evidence.filter(line=>!line.includes('ANGABE thickness')),unknown},media);
 assert.ok(!incomplete.proposals.some(item=>item.key==='thickness'));
 assert.ok(incomplete.unknown.includes(unknown[0]));
 assert.ok(incomplete.unknown.includes(unknown[3]));
});

test('Erkannte Ablagedicke entfällt aus Sammelmeldungen, unbekannte Dicken bleiben offen',()=>{
 const combined='Werkstoff, Rahmenmaße, Friesenbreiten, Ablageposition, Ablagetiefe, Ablagedicke, Überstand und Eckverbindung sind nicht eindeutig aus den Bildern übernehmbar.';
 const unknown=[combined,'Die Dicke des Ablagebretts ist nicht erkennbar.','Rahmendicke und Brettdicke sind nicht eindeutig.','Die Wandbefestigung bleibt offen.'];
 const complete=referenceResult('frame',{recognized:evidence,unknown},media);
 assert.equal(complete.proposals.find(item=>item.key==='shelfThickness')?.value,30);
 assert.ok(complete.unknown.every(line=>!/Ablagedicke|Brettdicke|Dicke des Ablagebretts|Rahmendicke/u.test(line)));
 assert.ok(complete.unknown.includes(combined.replace('Ablagedicke, ','')));
 assert.ok(complete.unknown.includes('Die Wandbefestigung bleibt offen.'));
 const withoutShelf=referenceResult('frame',{recognized:evidence.filter(line=>!line.includes('ANGABE shelfThickness')),unknown},media);
 assert.ok(withoutShelf.unknown.includes(combined));
 assert.ok(withoutShelf.unknown.includes(unknown[1]));
 assert.ok(withoutShelf.unknown.includes('Brettdicke ist nicht eindeutig.'));
});

test('Allgemeiner Einheitshinweis entfällt für bereits sicher zugeordnete Maßzahlen',()=>{
 const unitWarning='Die Maßangaben „40“ und „30“ haben keine erkennbare Einheit und lassen sich deshalb nicht sicher in mm übernehmen.';
 const genuinelyOpen='Die Maßangaben „40“ und „75“ haben keine erkennbare Einheit.';
 const unknown=[unitWarning+' Die Wandbefestigung ist offen.',genuinelyOpen];
 const complete=referenceResult('frame',{recognized:evidence,unknown},media);
 assert.ok(!complete.unknown.some(line=>line.includes('„40“ und „30“')));
 assert.ok(complete.unknown.includes('Die Wandbefestigung ist offen.'));
 assert.ok(complete.unknown.includes(genuinelyOpen));
 const incomplete=referenceResult('frame',{recognized:evidence.filter(line=>!line.includes('ANGABE thickness')),unknown},media);
 assert.ok(incomplete.unknown.some(line=>line.includes(unitWarning)));
});

test('Foto allein lässt verdeckten Anschluss offen',()=>{
 const output=result(evidence.map(line=>line.replace(/Skizze [23]/g,'Foto 1')),media.slice(0,1));
 assert.equal(connection(output),undefined);
 assert.ok(output.unknown.some(line=>line.includes('Ablagebrett befestigen')));
 assert.ok(output.proposals.every(item=>item.key==='shelf'));
});

test('Bildnummern vor der Angabe lassen belegte Werte aus der Live-Analyse übernehmen',()=>{
 const output=result([
  'Foto 1: shelf = present | Sichtbar ist je Rahmen ein Ablagebrett.',
  'Skizze 2: shelfThickness = 30 mm | Skizze 2: Die Maßlinie reicht von Brettoberkante bis Brettunterkante.',
  'Skizze 2: thickness = 40 mm | Skizze 3: Abweichende Quellenangabe.',
  'Skizze 3: shelfLapSplit = depth-halves | Skizze 3: Die Tiefenmaßlinie ist in zwei Hälften geteilt.'
 ]);
 assert.equal(output.proposals.find(item=>item.key==='shelf')?.value,'present');
 assert.equal(output.proposals.find(item=>item.key==='shelfThickness')?.value,30);
 assert.ok(!output.proposals.some(item=>item.key==='thickness'));
 assert.ok(!output.unknown.some(line=>line.includes('zwei gleiche Hälften')));
 assert.equal(connection(output),undefined);
});

test('Ein Friesmaß wird nicht als Tiefe der auskragenden Ablage übernommen',()=>{
 const wrong='ANGABE shelfDepth = 40 mm | Skizze 2: Die waagerechte Maßlinie am dargestellten Ablagequerschnitt ist mit 40 beschriftet.';
 const valid='ANGABE shelfDepth = 160 mm | Skizze 2: Die Maßlinie verläuft von der Rahmenvorderfläche bis zur Vorderkante des Ablagebretts.';
 assert.ok(!result([wrong]).proposals.some(item=>item.key==='shelfDepth'));
 assert.equal(result([wrong,valid]).proposals.find(item=>item.key==='shelfDepth')?.value,160);
});

test('Fehlender oder unbelegter Einschubpfeil löst eine gezielte Frage aus',()=>{
 for(const lines of [evidence.slice(0,-1),[...evidence.slice(0,-1),evidence.at(-1).replace(/Der Pfeil.*/,'Die Ablage passt wohl in den Fries.')]]){
  const output=result(lines);
  assert.equal(connection(output),undefined);
  assert.ok(output.unknown.some(line=>line.includes('Einschubpfeil')));
 }
});

test('Halbierung der Brettdicke und widersprüchliche Merkmale aktivieren das Modell nicht',()=>{
 const half=evidence.map(line=>line.replace('Height = full','Height = half'));
 for(const lines of [half,[...evidence,half[3]],evidence.map(line=>line.replace('Cut = through','Cut = stepped'))]){
  const output=result(lines);
  assert.equal(connection(output),undefined);
  assert.ok(output.unknown.length);
 }
});

test('Vorlagen bleiben bei HTTP 429 geladen und erkannte Dicken werden gemeinsam übernommen',async()=>{
 class Node {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.files=[];}
  setAttribute(key,val){this.attrs[key]=val;if(key==='value')this.value=val;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  querySelectorAll(selector){
   return this.children.flatMap(child=>[
    ...(selector.split(',').some(key=>key==='input:checked'?child.tag==='input'&&child.checked:
     key.startsWith('[')?Object.hasOwn(child.attrs,key.slice(1,-1)):child.tag===key)?[child]:[]),
    ...child.querySelectorAll(selector)
   ]);
  }
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
 }
 const documentBefore=globalThis.document;
 globalThis.document={createElement:tag=>new Node(tag)};
 try{
  const root=new Node('main'),writes=[],submitted=[];
  let uploads=0;
  mountConstructionReference(root,{
   kind:'frame',readFiles:async(_files,sketch)=>{uploads++;return sketch?media.slice(1):media.slice(0,1);},
   analyze:(_kind,files,signal,onRetry)=>queueReferenceRequests(async images=>{
    submitted.push(images);
    return submitted.length===1?new Response(null,{status:429}):Response.json({recognized:evidence});
   },{signal,onRetry,wait:async delay=>{
    assert.equal(delay,30000);
    assert.ok(root.querySelectorAll('[role]').some(node=>node.textContent?.includes('Automatischer neuer Versuch in 30 Sekunden')));
   }})(files,''),
   active:()=>true,back(){},openDraft:async selected=>writes.push(selected)
  });
  const button=text=>root.querySelectorAll('button').find(item=>item.textContent===text);
  for(const picker of root.querySelectorAll('input')){
   picker.files=[{}];await picker.onchange();
  }
  await button('Vorlage analysieren').onclick();
  assert.equal(uploads,2);
  assert.equal(submitted.length,2);
  assert.equal(submitted[0],submitted[1]);
  assert.equal(submitted[1].length,3);
  const accept=button('Auswahl in den Entwurf übernehmen');
  const select=key=>{
   const check=root.querySelectorAll('input').find(node=>node.value===key);
   assert.ok(!check.checked);
   check.checked=true;
   check.onchange();
  };
  assert.equal(accept.disabled,true);
  select('shelfConnection');
  await accept.onclick();
  assert.equal(writes.length,0);
  select('thickness');select('shelfThickness');
  assert.equal(accept.disabled,false);
  await accept.onclick();
  const selected=Object.fromEntries(writes[0].map(({key,value})=>[key,value]));
  const frame=buildFrameConstruction({...frameSample('lap'),thickness:selected.thickness,width:400,height:600,
   verticalWidth:40,horizontalWidth:40,
   shelf:{top:210,depth:160,overhang:15,thickness:selected.shelfThickness,connection:selected.shelfConnection}
  });
  assert.equal(frame.ok,true);
  assert.equal(frame.d.shelf.lap.insertion,20);
  assert.equal(frame.d.shelf.lap.slotTop-frame.d.shelf.lap.bottom,30);
  const sheet=frameConstructionPages(frame).at(-1);
  assert.match(sheet,/Schnitt B1–B1/);
  assert.match(sheet,/<text[^>]*class="measure"[^>]*>30<\/text>/);
  assert.match(sheet,/Ausnehmung .*volle Brettdicke/);
 }finally{
  globalThis.document=documentBefore;
 }
});
