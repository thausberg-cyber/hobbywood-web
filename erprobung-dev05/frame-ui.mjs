import {denominators,normalizeChoice} from './core/drawing-scales.mjs?v=massstabsreihe';
import {reviewDrawingPages,drawingSheetPreview} from './core/drawing-sheet-layout.mjs?v=massstabsreihe';
import {createProjectSheetArrangement,prepareFrameArrangementPages} from './frame-sheet-arrange.mjs?v=massstabsreihe';
import {workshopShell, preserveTalkPosition, workshopElement as el} from './workshop-shell.mjs?v=detailschritt';
import {render} from './core/renderer.mjs?v=board-preview-v4';
import {
 FRAME_JOINTS, FCON_FIELDS, FRAME_ROUND_SIZES, FRAME_MEMBER_TERMS,
 buildFrameConstruction, frameNew, frameSample, frameGeometry, frameConstructionPages,
 frameNeedsThrough, framePlacementMode, frameRoundSizeChoice, frameSignature, framePlan,
 frameFillingNew, frameFillingFields, frameFillingType, frameBeadType, frameFillingSelect,
 frameTalkKnownAnswer
} from './core/frame-construction.mjs?v=massstabsreihe';
import {frameShelfSolid, frameShelfCutFries, frameShelfLapDetail, FRAME_SHELF_FIXING_QUESTIONS,
 FRAME_SHELF_SLIDING_LAP, FRAME_SHELF_SLIDING_LABEL, FRAME_SHELF_LAP_VERSION} from './core/frame-shelf.mjs?v=massstabsreihe';
import {frameDowelPreview} from './core/frame-dowel-preview.mjs';
import {FRAME_MEMBER_NAMES, FRAME_MEMBER_LIMIT, frameMemberSolids, frameMemberAxes, addFrameMembers, sharedFrameMemberJoint} from './core/frame-members.mjs?v=massstabsreihe';
import {frameFieldSolids} from './core/frame-fields.mjs';
import {frameHangers,frameHangerCatalog,frameFixings,frameFixingSheet,validFrameHangerPosition} from './core/frame-fixing-drawing.mjs?v=massstabsreihe';

export {frameNew, buildFrameConstruction, FRAME_SHELF_LAP_VERSION};

const f = number => Number.isFinite(number) ? number.toLocaleString('de-DE', {maximumFractionDigits:2}) : 'offen';
const rectangle = (x, y, X, Y) => [[x,y],[X,y],[X,Y],[x,Y]];
const grid = nodes => el('div', {class:'kc-project-grid'}, nodes);
const button = (text, action, className = 'ghost') => {
 const node = el('button', {type:'button', class:className, text});
 node.onclick = action;
 return node;
};

const jointMeasuresCss = `
.frame-joint-measures{margin-block:12px;padding:12px;border:1px solid var(--line,#dcdedb);border-radius:8px;min-width:0}
.frame-joint-measures h4,.frame-joint-measures h5{margin:0 0 6px;font-size:1rem}
.frame-joint-measures .hint{margin:4px 0 10px}
.frame-joint-measures .frame-measure-views{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px}
.frame-measure-view{min-width:0}
.frame-measure-view svg{display:block;width:100%;height:auto;background:var(--bg,#f7f6f1);border-radius:4px}
.frame-measure-view svg text{font:13px system-ui,sans-serif;fill:#253932}
.frame-measure-view .measure-line{fill:none;stroke:#175b85;stroke-width:1.6}
.frame-measure-view .measure-letter{fill:#175b85;font-weight:700}
.frame-measure-view .measure-inputs{display:grid;gap:6px;margin-top:8px}
.frame-measure-view .wdField{margin:0;min-width:0}
.frame-measure-view .wdField input,.frame-measure-view .wdField select{min-height:44px;font-size:16px;width:100%;max-width:100%}
.frame-measure-view:has(.measure-a:focus-within) svg .measure-a,
.frame-measure-view:has(.measure-b:focus-within) svg .measure-b,
.frame-measure-view:has(.measure-c:focus-within) svg .measure-c,
.frame-measure-view:has(.measure-d:focus-within) svg .measure-d{stroke-width:3}
.frame-measure-view .frame-drill{fill:#fff;fill-opacity:.6;stroke:#59645b;stroke-dasharray:3 2}
.frame-measure-view .frame-dowel{fill:#ae7646;stroke:#4e3725}
.frame-measure-view .frame-drill-invalid{fill:#ffded6;stroke:#9b2717}
.frame-measure-view .frame-dowel-invalid{fill:#ca6d5f;stroke:#9b2717}
.frame-joint-measures .frame-fit-invalid{color:#8f2417;font-weight:650}
.frame-joint-measures [hidden]{display:none!important}
`;

function jointMeasureSvg(viewBox, title, drawing) {
 const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox',viewBox);
 svg.setAttribute('role','img');
 svg.setAttribute('aria-label',title);
 svg.innerHTML = drawing;
 return svg;
}

function jointMeasureArrow(from, to, y, letter, angle) {
 const labelX = (from+to)/2, labelY = y+16;
 return `<g class="measure-line measure-${letter.toLowerCase()}">
  <path d="M${from} 0v${y+5} M${to} 0v${y+5} M${from} ${y}H${to}
    m-5 -3 5 3 -5 3 M${from+5} ${y-3}l-5 3 5 3"/>
  <text class="measure-letter" stroke="none" x="${labelX}" y="${labelY}" transform="rotate(${-angle} ${labelX} ${labelY})" text-anchor="middle">${letter}</text>
 </g>`;
}

function biscuitMeasureCorner() {
 return jointMeasureSvg('0 0 332 257','A vom äußeren Fugenende bis zur Fräsmitte.',`
  <g stroke="#273930" stroke-width="1.4" stroke-linejoin="round">
   <path fill="#ebdbc3" d="M52 43H302V136H145Z"/>
   <path fill="#f3e7d5" d="M52 43 145 136V235H52Z"/>
  </g>
  <g transform="translate(52 43) rotate(45)">
   <circle r="3.3" fill="#273930"/>
   <path d="M48 -15v30" stroke="#526159" stroke-dasharray="4 2"/>
   <circle cx="48" r="3" fill="#fff" stroke="#273930"/>
   ${jointMeasureArrow(0,48,25,'A',45)}
  </g>
  <text x="16" y="22">Außenkante</text>
  <path d="M52 39V27H91" stroke="#526159" fill="none"/>
  <text x="183" y="92">Querfries</text>
  <text x="59" y="213">Aufrechter Fries</text>`);
}

function biscuitMeasureFace() {
 const slot=y=>`<path d="M76 ${y}H302" stroke="#526159" stroke-dasharray="5 3 1 3"/>
  <rect x="132" y="${y-3}" width="38" height="6" rx="3" fill="#fff" stroke="#273930"/>`;
 return jointMeasureSvg('0 0 332 257',
  'C von der Vorderfläche bis zur ersten Reihe. D über die Rahmendicke von Reihe zu Reihe.',`
  <rect x="76" y="65" width="226" height="133" fill="#ebdbc3" stroke="#273930" stroke-width="1.4"/>
  <text x="76" y="51">Vorderfläche</text>
  <text x="76" y="220">Rückfläche</text>
  <g data-single-row>
   ${slot(132)}
   <g transform="translate(76 65) rotate(90)">${jointMeasureArrow(0,67,24,'C',90)}</g>
  </g>
  <g data-row-spacing>
   ${slot(110)}${slot(155)}
   <g transform="translate(76 65) rotate(90)">${jointMeasureArrow(0,45,24,'C',90)}${jointMeasureArrow(45,90,24,'D',90)}</g>
  </g>`);
}

function frameJointMeasures({params, def, numeric, field, placement, editPlacement, readDraft, roundSize}) {
 const biscuit = def.connector==='biscuit';
 const positionKey = biscuit?'biscuitPlacement':'connectorPlacement';
 const rowsKey = biscuit?'biscuitRows':'connectorRows';
 const corner = biscuit?biscuitMeasureCorner()
  :jointMeasureSvg('0 0 360 260','Dübel und Bohrungen in der Rahmenecke','');
 const face = biscuit?biscuitMeasureFace()
  :jointMeasureSvg('0 0 360 260','Dübelbohrungen über die Dicke der Fügefläche','');
 const sizes = el('p',{class:'hint'});
 const fit = el('p',{class:'hint',role:'status'});
 const diameter = biscuit?null:numeric('connectorDiameter','Dübeldurchmesser');
 const length = biscuit?null:numeric('connectorLength','Dübellänge gesamt');
 const marked = (letter,key,label)=>{
  const measure = numeric(key,letter+' · '+label);
  measure.classList.add('measure-'+letter.toLowerCase());
  return measure;
 };
 const first = biscuit
  ? marked('A','biscuitCenter','Äußeres Fugenende bis Fräsmitte')
  : marked('A','connectorFirst','Äußeres Fugenende bis erste Dübelachse');
 const spacing = biscuit?null:marked('B','connectorSpacing','Abstand zwischen zwei Dübelachsen entlang der Fuge');
 const count = biscuit?null:numeric('connectorCount');
 const rows = numeric(rowsKey);
 const faceOffset = marked('C',biscuit?'biscuitFirst':'connectorFaceMargin','Vorderfläche bis Mitte der ersten Reihe');
 const rowSpacing = marked('D',biscuit?'biscuitSpacing':'connectorRowSpacing','Achsabstand zwischen den Reihen über die Rahmendicke');
 const input = label=>label.querySelector('input');
 const mode = field(positionKey,'Lage über die Rahmendicke',{
  choices:placement,values:{[positionKey]:framePlacementMode(params,biscuit?'biscuit':'dowel')},
  change:value=>{editPlacement(positionKey,value);update();}
 });
 const centered = el('p',{class:'hint'});
 const connectorLayout = el('div',{class:'measure-inputs'},biscuit?[first]:[roundSize,diameter,length,count,first,spacing]);
 const depthLayout = el('div',{class:'measure-inputs'},[mode,rows,faceOffset,centered,rowSpacing]);
 const view = (title,sketch,layout)=>el('div',{class:'frame-measure-view'},[el('h5',{text:title}),sketch,layout]);
 const section = el('section',{class:'frame-joint-measures','aria-label':'Maße der Eckverbindung'},[
  el('style',{text:jointMeasuresCss}),
  el('h4',{text:'Maße der Eckverbindung'}),
  el('p',{class:'hint',text:biscuit?'Schematisch · Maße von der gezeigten Kante bis zur Achse messen.'
   :'Die Vorschau verwendet die eingegebenen Maße. Die braune Fläche zeigt den Dübel, die gestrichelte Kontur die Bohrung.'}),
  ...(!biscuit?[sizes,fit]:[]),
  el('div',{class:'frame-measure-views'},[
   view('Blick auf die Rahmenecke',corner,connectorLayout),
   view(def.mitre?'Blick auf die Gehrungsfläche':'Blick auf die Stoßfläche',face,depthLayout)
  ])
 ]);
 function update() {
  const multiple = label=>input(label).value.trim()!==''&&Number(input(label).value)>1;
  const setSvgVisibility = (selector,show)=>section.querySelectorAll(selector)
   .forEach(element=>element.style.display=show?'':'none');
  if (spacing) spacing.hidden=!multiple(count);
  rowSpacing.hidden=!multiple(rows);
  if (biscuit) {
   setSvgVisibility('[data-row-spacing]',!rowSpacing.hidden);
   setSvgVisibility('[data-single-row]',rowSpacing.hidden);
  } else {
   const draftParams={...readDraft(),[positionKey]:mode.querySelector('select').value};
   const preview=frameDowelPreview(buildFrameConstruction(draftParams));
   roundSize.querySelector('select').value=frameRoundSizeChoice(draftParams);
   corner.innerHTML=preview.corner;
   face.innerHTML=preview.face;
   sizes.textContent=preview.sizes;
   sizes.hidden=!preview.sizes;
   fit.textContent=preview.message;
   fit.className='hint'+(preview.invalid?' frame-fit-invalid':'');
   corner.style.display=face.style.display=preview.corner?'':'none';
  }
  const automatic = mode.querySelector('select').value==='centered';
  faceOffset.hidden=automatic;
  centered.hidden=!automatic;
  centered.textContent=rowSpacing.hidden?'C entspricht der halben Rahmendicke.':'C wird aus Rahmendicke und Reihenabstand berechnet.';
 }
 return {section,update};
}

export function frameSummary(params) {
 const {width, height, thickness, material, joint} = params || {};
 const name = FRAME_JOINTS[joint]?.name;
 const dimensions = [width,height,thickness].every(n => Number(String(n ?? '').replace(',','.')) > 0)
  ? [width,height,thickness].map(n=>f(Number(String(n).replace(',','.')))).join(' × ')+' mm' : '';
 return ['Rahmen', dimensions, material, name].filter(Boolean).join(' · ');
}

export function framePreviewSolids(model) {
 const {p,def} = model;
 const {width:W, height:H, verticalWidth:V, horizontalWidth:B, thickness:D} = p;
 const parts = ['linker Fries','rechter Fries','unterer Fries','oberer Fries'].map((id,i)=>({
  id, origin:[0,0,0], previewColor:i<2?[224,192,146]:[188,139,92],
  solid:{axis:'Z', uvAxes:['X','Y'], layers:[]}
 }));
 const finish=()=>{
  const shelf=model.d.shelf&&!model.d.shelf.errors.length?model.d.shelf:null;
  if(shelf?.lap)frameShelfCutFries(parts,shelf.lap,D);
  return parts.concat(frameMemberSolids(model.d.members||[],D),
   model.d.fillingFields?.length?frameFieldSolids(model.d.fillingFields,model.d.filling,D):[],
   shelf?[frameShelfSolid(shelf,D)]:[]);
 };
 const mitres = [[[0,0],[V,B],[V,H-B],[0,H]],[[W,0],[W,H],[W-V,H-B],[W-V,B]],
  [[0,0],[W,0],[W-V,B],[V,B]],[[0,H],[V,H-B],[W-V,H-B],[W,H]]];
 const layeredMitre = p.joint==='lap_mitre'||p.joint==='tenon_mitre';
 if (def.mitre&&!layeredMitre) {
  parts.forEach((part,i)=>part.solid.layers.push({low:0,high:D,cells:[mitres[i]]}));
  return finish();
 }
 const g = frameGeometry(layeredMitre?{...model,def:{...def,mitre:false}}:model);
 for (let k=0;k<g.nz;k++) {
  const z = (g.zs[k]+g.zs[k+1])/2;
  const mitreLayer = p.joint==='lap_mitre'&&(p.mitreFace==='front'?z<D/2:z>D/2)
   || p.joint==='tenon_mitre'&&(z<D/3||z>2*D/3);
  const layers = parts.map((_,i)=>({low:D-g.zs[k+1],high:D-g.zs[k],cells:mitreLayer?[mitres[i]]:[]}));
  if (mitreLayer) {
   layers.forEach((layer,i)=>parts[i].solid.layers.push(layer));
   continue;
  }
  for (let i=0;i<g.nx;i++) for (let j=0;j<g.ny;j++) {
   const material = g.at(i,j,k);
   if (!material) continue;
   const side = material==='vertical' ? (g.xs[i]<W/2?0:1) : (g.ys[j]<B+(p.topRecess||0)?3:2);
   layers[side].cells.push(rectangle(g.xs[i],H-g.ys[j+1],g.xs[i+1],H-g.ys[j]));
  }
  layers.forEach((layer,i)=>{if(layer.cells.length)parts[i].solid.layers.push(layer);});
 }
 return finish();
}

export function frameStatusImage(model) {
 if (!model.ok) return '';
 const canvas = document.createElement('canvas'), width = 480, height = 300;
 canvas.width = width;
 canvas.height = height;
 const picture = render({parts:framePreviewSolids(model)}, {width,height,view:'axonometric',background:[250,249,245]});
 canvas.getContext('2d').putImageData(new ImageData(picture.pixels,width,height),0,0);
 return canvas.toDataURL('image/png');
}

const shelfNotchNote = 'Seitliche Rahmenfriese und Ablagebrett halbseitig ausgeklinkt.';
const shelfNotchDetail = 'Die Ablage wird von vorne zur Wand hin eingeschoben. Die Ausnehmung im Fries ist so hoch wie das Ablagebrett und halb so tief wie der Fries. Die Ablage ist an beiden Stellen über ihre volle Dicke ausgeklinkt.';

const frameTalkFallback='Im Reiter „Projekt“ kannst du die Rahmendaten ändern. Im Werkstatt-Talk kannst du Maße, Eckverbindungen und Fachbegriffe zum aktuellen Stand abfragen.';

function arrangementGeometrySignature(signature){
 try{
  const fields=JSON.parse(signature),shelf=fields.at(-1);
  if(shelf&&typeof shelf==='object'&&Object.hasOwn(shelf,'top')&&Object.hasOwn(shelf,'depth')){
   const {fixing,wallFixing,...geometry}=shelf;
   fields[fields.length-1]=geometry;
  }
  return JSON.stringify(fields);
 }catch{return signature;}
}

function frameHangerSelection(text,purchasedParts=[]) {
 if(!/(?:^|[\s(])(?:übernimm\w*|übernehm\w*|uebernimm\w*|uebernehm\w*|hinzufüg\w*|hinzufueg\w*)/i.test(text)||
  /\b(?:nicht|kein\w*)\b/i.test(text))return null;
 const numbers=text.match(/\b\d{3}[\s.-]*\d{2}[\s.-]*\d{3}\b/g)??[];
 if(!numbers.length)return null;
 const references=[...new Set(numbers.map(number=>number.replace(/\D/g,'')))];
 if(references.length>1)return {answer:'Welchen Aufhängebeschlag möchtest du übernehmen? Nenne bitte eine Artikelnummer.'};
 const hanger=frameHangers.find(item=>item.product.replace(/\D/g,'')===references[0]);
 if(!hanger)return /h[äa]fele|haefele|aufh[aä]ng/i.test(text)
  ?{answer:'Zu dieser Artikelnummer ist im Rahmen-Talk kein Aufhängebeschlag hinterlegt.'}:null;
 const explicit=/\b(\d+)\s*(?:stück|stueck|stk)\b/i.exec(text)?.[1];
 const previous=purchasedParts.find(part=>part.product===hanger.product)?.quantity?.match(/^\s*(\d+)/)?.[1];
 const quantity=Number(explicit??previous??1);
 return {
  answer:hanger.supplier+' '+hanger.product+' (Ø '+hanger.diameter+' mm) ist ausgewählt. Prüfe unten die Stückzahl und tippe auf „In Zukaufteile übernehmen“.',
  products:[hanger.product],
  quantity:Number.isSafeInteger(quantity)&&quantity>0?quantity:1
 };
}

function frameOpenQuestion(text) {
 return /\boffen(?:e[nrsm]?)?\s+(?:fragen|punkte|angaben|maße)\b|\bwas\s+(?:fehlt|ist\s+(?:noch\s+)?offen|muss\s+(?:ich\s+)?noch\s+klären)\b|\b(?:noch\s+)?(?:etwas|was)\s+offen\b/i.test(text);
}

function frameMissedFixing(history,shelf) {
 for(let i=history.length-2;i>=0;i--){
  const [user,reply]=history.slice(i,i+2);
  if(user?.role!=='user'||reply?.role!=='assistant')continue;
  const result=frameShelfTalk(user.text,shelf,null);
  if(result?.proposal&&!result.proposal.patch.connection)return reply.text===frameTalkFallback?result.proposal:null;
  if(result?.answer.startsWith('Der Hinweis steht bereits'))return null;
 }
 return null;
}

function frameOpenPoints(model,fixings,missedFixing) {
 const open=[...model.errors,...model.pending];
 const shelf=model.d.shelf;
 if(missedFixing)open.push('Der Befestigungshinweis aus dem Gespräch wartet auf Übernahme.');
 if(shelf&&!shelf.fixing&&!missedFixing)open.push('Befestigung des Ablagebretts am Rahmen festlegen.');
 if(fixings?.screwNote)open.push(fixings.screwNote);
 if(fixings?.hangerNote)open.push(fixings.hangerNote);
 if(fixings?.hanger||/aufh(?:ä|ae|a)ng|wand/i.test(shelf?.wallFixing??'')){
  if(!fixings?.hanger&&!fixings?.hangerNote)open.push('Aufhängebeschlag auswählen und in die Zukaufteile übernehmen.');
  open.push('Für die Wandmontage Wandmaterial und Gesamtgewicht einschließlich Beladung klären und die Befestigung danach prüfen.');
 }
 return [...new Set(open)];
}

function frameOpenAnswer(model,fixings,missedFixing) {
 const open=frameOpenPoints(model,fixings,missedFixing);
 return open.length?'Für diesen Rahmen sind noch Punkte offen:\n'+open.map(item=>'• '+item).join('\n')
  :'Im aktuellen Rahmenentwurf sind keine offenen Angaben hinterlegt.';
}

function frameWorkshopStatus(model,{params,saved,revision}) {
 if(saved&&frameSignature(params)===frameSignature(saved.params)){
  if(model.d.shelf?.lap&&saved.shelfLapVersion!==FRAME_SHELF_LAP_VERSION)
   return 'Entwurf · Anschluss neu prüfen';
  return (saved.confirmed?'Fachlich bestätigt':'Entwurf gespeichert')+' · Revision '+revision;
 }
 const open=model.errors.length+model.pending.length;
 return open?'Entwurf · '+open+' offene '+(open===1?'Angabe':'Angaben'):'Entwurf · Maße vollständig';
}

export function frameWorkshopSheetData(state) {
 const model=buildFrameConstruction(state.params);
 const fixings=model.ok?frameFixings(model,state.purchasedParts,state.frameHangerProduct,state.frameHangerPosition):null;
 const plan=model.ok?framePlan(model):{cutlist:[],materials:[],steps:[]};
 const open=frameOpenPoints(model,fixings,frameMissedFixing(state.history??[],state.params?.shelf));
 return {plan,open,status:frameWorkshopStatus(model,state),ready:model.ok};
}

function frameHangerSearch(text,params) {
 const search=/\b(?:such\w*|find\w*|recherchier\w*|empf(?:iehl|ehl)\w*|vorschl\w*|(?:be)?kauf\w*)\b/i.test(text);
 const hanger=/aufh(?:ä|ae|a)ng|wandbefestig|wandmontage|wandbeschlag|wandbeschläge/i.test(text);
 const generic=/(?:^|\s)passende[nr]?\s+beschl(?:ä|ae)ge\b/i.test(text);
 const otherMount=/ablage|bordbrett|regalbrett|eckbeschlag|eckbeschläge|scharniere|griff|auszug/i.test(text);
 if(!search||(!hanger&&(!generic||otherMount)))return null;
 const widths=[params.verticalWidth,params.horizontalWidth].map(Number).filter(n=>n>0);
 const width=widths.length?Math.min(...widths):0;
 const candidates=frameHangers.filter(hanger=>width>hanger.diameter);
 const options=candidates.map(({supplier,product,diameter})=>supplier+' '+product+' (Ø '+diameter+' mm)').join(' oder ');
 const choice=options?'Als Kandidaten zum Prüfen kommen Schlüsselloch-Aufhänger zum Einbohren infrage, etwa '+options+'. Prüfe Einbautiefe, Randabstand und die Lage der Eckverbindung.':
  'Vergleiche Aufhängebeschläge anhand der verfügbaren Friesbreite und Rahmendicke.';
 const purpose=params.shelf?' Gesamtgewicht bitte mit gefülltem Pflanztopf beziehungsweise der vorgesehenen Beladung angeben. Bei einer Ablage zählt auch deren Ausladung.':' Gesamtgewicht bitte einschließlich eventueller Anbauteile angeben.';
 return {
  answer:'Für die Wandaufhängung deines Rahmens: '+choice+
   ' Aus welchem Material besteht die Wand, und wie schwer wird der Rahmen insgesamt?'+purpose+
   ' Damit lassen sich die Eignung des Beschlags und die Wandbefestigung anhand der Herstellerangaben prüfen.',
  products:candidates.map(hanger=>hanger.product)
 };
}

function frameHangerLinks() {
 const link=(text,href)=>el('a',{text,href,target:'_blank',rel:'noopener noreferrer'});
 const query='Möbelaufhänger Holzrahmen Schlüsselloch Aufhängebeschlag Einbohren technische Daten';
 return el('ul',{},[
  el('li',{},[link('Häfele · Schlüsselloch-Aufhänger im Katalog',frameHangerCatalog)]),
  el('li',{},[link('Weitere Aufhängebeschläge im Web suchen','https://duckduckgo.com/?q='+encodeURIComponent(query))])
 ]);
}

function frameShelfTalk(text, shelf, pendingFixing) {
 const mentionsShelf = /\b(?:ablage\w*|bordbrett|regalbrett)\b/i.test(text);
 const mounting = /schraub|befestig|verbind|verbund|anschluss|montier|häng|haeng|ausklink|ausgeklink|einsch(?:ieb|ub)|überplatt/i.test(text);
 const wallMounting = /wandbefestig|aufhäng|aufhaeng|an der wand|an die wand/i.test(text);
 const isQuestion = text.includes('?') || /^(?:wie|welch\w*|kann|soll|geht)\s/i.test(text);
 const fastening = /schraub|befestig|montier|aufhäng|aufhaeng/i.test(text);
 const specified = /\b(?:wird|werden|soll|sollen)\b/i.test(text)||/^(?:befestige|verschraube|montiere|hänge)\s/i.test(text);
 if (shelf && fastening && specified && !isQuestion && (mentionsShelf || wallMounting)) {
  const key=mentionsShelf?'fixing':'wallFixing';
  const label=mentionsShelf?'Befestigung des Ablagebretts':'Wandbefestigung';
  if(text.length>240)return {answer:'Bitte beschreibe die '+label+' mit höchstens 240 Zeichen.'};
  if(text===String(shelf[key]??'').trim())return {answer:'Der Hinweis steht bereits im Entwurf und erscheint in der Werkzeichnung.'};
  return {answer:'Du kannst den Hinweis zur '+label+' in den Entwurf übernehmen.',
   proposal:{label,detail:text,patch:{[key]:text}}};
 }
 if (wallMounting && !mentionsShelf && mounting) {
  const saved = String(shelf?.wallFixing ?? '').trim();
  return {answer:saved?'Wandbefestigung laut Entwurf: '+saved:'Wie möchtest du den Rahmen an der Wand befestigen? Im Entwurf ist dafür noch keine Methode hinterlegt.'};
 }
 if (!mentionsShelf || !mounting) return null;
 if (!shelf) return {answer:'Im Entwurf ist noch kein Ablagebrett hinterlegt. Füge es unter „Projekt → Anbauteile · Ablagebrett“ hinzu, dann können wir den Anschluss festlegen.'};
 if (isQuestion&&fastening&&String(shelf.fixing??'').trim())
  return {answer:'Befestigung des Ablagebretts laut Entwurf: '+shelf.fixing};
 if (shelf.connection===FRAME_SHELF_SLIDING_LAP)
  return {answer:'Im Entwurf ist die '+FRAME_SHELF_SLIDING_LABEL+' gewählt. '+shelfNotchDetail+' Die Werkzeichnung zeigt den Anschluss im Schnitt B1–B1.'};
 if (/halbseitig.*(?:ausklink|ausgeklink)|(?:ausklink|ausgeklink).*halbseitig|einschub.*überplatt|überplatt.*einschub/i.test(text)) {
  return {
   proposal:isQuestion?null:{label:FRAME_SHELF_SLIDING_LABEL,detail:shelfNotchDetail,patch:{connection:FRAME_SHELF_SLIDING_LAP}},
   answer:'Du meinst eine Verbindung, bei der beide seitlichen Rahmenfriese und das Ablagebrett an den Kontaktstellen ausgeklinkt werden und ineinandergreifen. '+shelfNotchDetail+
    (isQuestion?'':' Du kannst die Anschlussart in den Entwurf übernehmen.')
  };
 }
 const fixing = String(shelf.fixing ?? '').trim();
 if (pendingFixing) return {answer:'Dein Vorschlag für die Verbindung von Ablagebrett und Rahmen lautet: '+FRAME_SHELF_SLIDING_LABEL+'. '+shelfNotchDetail+' Die Übernahme steht noch aus.'};
 if (fixing) return {answer:'Im Entwurf steht als Anschluss des Ablagebretts am Rahmen: '+fixing+(fixing===shelfNotchNote?' '+shelfNotchDetail:'')};
 return {answer:'Die Verbindung zwischen Ablagebrett und Rahmen ist noch offen. Soll das Brett in die seitlichen Rahmenfriese eingreifen, etwa mit Ausklinkungen an beiden Teilen, oder möchtest du eine andere Verbindung festlegen?'};
}

export function mountFrame(root,{load,saveDraft,confirm,saveChat,saveArrangement,rememberArrangement=()=>{},savePurchasedPart,saveHangerPosition,download,back,title,onStatus,references,formatSheets=pages=>pages,description=()=>'',initial='project'}) {
 const summary = el('p',{class:'kc-summary'}), status = el('div',{class:'notice',role:'status'});
 const transcript = el('div');
 let updateJointMeasures=null;
 const form = el('div',{class:'card'}), output = el('div'), material = el('div',{class:'card'});
 form.addEventListener('input',event=>{if(event.target.dataset.frameJointMeasure)updateJointMeasures?.();});
 const purchase = el('div',{class:'card'}), guide = el('div',{class:'card'});
 const proposalBox = el('div'), question = el('textarea',{placeholder:'Was möchtest du ändern oder besprechen?'});
 const working = el('p',{class:'hint',role:'status'});
 let shell, state, model, image = '', rendered = '', lastOutput = '', lastPlanOutput = '', confirming = false;
 const settings = {front:'Vorderseite',back:'Rückseite'};
 const placement = {centered:'Automatisch mittig',manual:'Abstand ab Vorderfläche festlegen'};
 const scales = Object.fromEntries(['auto',...denominators.map(String)].map(s=>[s,s==='auto'?'Automatisch':'1:'+s]));
 const connectionChoices = Object.fromEntries(Object.entries(FRAME_JOINTS).map(([k,v])=>[k,v.name]));
 const glossary = el('details',{},[
  el('summary',{text:'Stege, Sprossen und Traversen'}),
  el('dl',{},FRAME_MEMBER_TERMS.flatMap(term=>[el('dt',{},[el('strong',{text:term.name})]),el('dd',{text:term.description})]))
 ]);
 const errors = el('ul');
 let shelfSummary=null;
 const approved = el('input',{type:'checkbox'});
 const apply = button('Konstruktion übernehmen',async()=>{
  confirming = true;
  apply.disabled = true;
  working.textContent = 'Wird gespeichert …';
  const checked = approved.checked && model.confirmable;
  try {
   await confirm(image,checked);
   working.textContent = 'Rahmenstand gespeichert.';
  } catch (error) {
   working.textContent = error.message;
  } finally {
   confirming = false;
   refresh();
  }
 },'primary');
 const print = button('A4-PDF herunterladen',async()=>{
  print.disabled = true;
  printStatus.textContent='';
  try {
   const drawing=sheetArrangement.pages();
   if(drawing.issue)throw Error(drawing.issue);
   await download(drawing.pages);
  }catch(error){printStatus.textContent=error.message;}
  finally{const drawing=sheetArrangement.pages();print.disabled=!!reviewDrawingPages(document,drawing.pages,drawing.issue).issue;}
 },'secondary');
 const printStatus = el('p',{class:'hint',role:'status'});
 const arrange = button('Blatt anordnen',()=>{
  try{sheetArrangement.open(()=>{refresh();printStatus.textContent='Blattanordnung gespeichert.';});}
  catch(error){printStatus.textContent=error.message;}
 },'secondary');
 let savingHanger=false;
 function hangerPurchaseForm(entry) {
  // Older search replies persisted only the article numbers in the message text.
  const products=entry.frameHangerProducts??frameHangers.filter(hanger=>entry.text.includes(hanger.product)).map(hanger=>hanger.product);
  const candidates=frameHangers.filter(hanger=>products.includes(hanger.product));
  if(!candidates.length||!savePurchasedPart)return [];
  const select=el('select',{'aria-label':'Aufhängebeschlag'},candidates.map(hanger=>
   el('option',{value:hanger.product,text: hanger.supplier+' '+hanger.product+' · Ø '+hanger.diameter+' mm'})));
  const quantity=el('input',{type:'number',inputmode:'numeric',min:'1',step:'1',required:'',value:String(entry.frameHangerQuantity??1),'aria-label':'Stückzahl'});
  const submit=el('button',{type:'submit',class:'secondary',text:'In Zukaufteile übernehmen'});
  const feedback=el('p',{class:'hint',role:'status'});
  const controls=el('form',{},[
   el('label',{class:'wdField'},[el('span',{text:'Aufhängebeschlag'}),select]),
   el('label',{class:'wdField'},[el('span',{text:'Stückzahl'}),quantity]),
   submit,feedback
  ]);
  controls.onsubmit=async event=>{
   event.preventDefault();
   const hanger=candidates.find(item=>item.product===select.value),count=quantity.valueAsNumber;
   if(!hanger||!Number.isSafeInteger(count)||count<=0){
    feedback.textContent='Bitte eine ganze Stückzahl größer als null eingeben.';
    return;
   }
   if(savingHanger)return;
   savingHanger=true;
   submit.disabled=select.disabled=quantity.disabled=true;
   feedback.textContent='';
   try{
    await savePurchasedPart({item:'Schlüsselloch-Aufhänger zum Einbohren',supplier:hanger.supplier,product:hanger.product,
     quantity:count+' Stück',dimensions:'Ø '+hanger.diameter+' mm',use:'Wandaufhängung',link:frameHangerCatalog});
    refresh();
    feedback.textContent=count+' Stück · '+hanger.supplier+' '+hanger.product+' in Zukaufteile übernommen.';
   }catch(error){feedback.textContent=error.message||'Zukaufteil konnte nicht gespeichert werden.';}
   finally{savingHanger=false;submit.disabled=select.disabled=quantity.disabled=false;}
  };
  return [controls];
 }
 const renderMessages = () => {
  const history = load().history;
  transcript.replaceChildren(...history.map(entry=>el('div',{class:'kc-message'+(entry.role==='user'?' kc-user':'')},[
   el('strong',{text:entry.role==='user'?'Du':'Werkstatt-Talk'}),el('p',{text:entry.text}),
   ...(entry.role==='assistant'&&entry.frameHangerSearch===true?[frameHangerLinks(),...hangerPurchaseForm(entry)]:[]),
   ...(entry.role==='assistant'&&entry.frameHangerSelection===true?hangerPurchaseForm(entry):[])
  ])));
 };
 let pendingFixing = null;
 function showFixingProposal({label,detail,patch}, previousShelf) {
  pendingFixing = patch.connection??null;
  const accept = button(patch.connection?'Einschub-Überplattung übernehmen':'Befestigungshinweis übernehmen',async()=>{
   const params = load().params;
   if (params.shelf !== previousShelf) {
    pendingFixing = null;
    proposalBox.replaceChildren();
    talkStatus.textContent = 'Der Anschluss wurde inzwischen geändert. Bitte den Vorschlag erneut besprechen.';
    return;
   }
   accept.disabled = dismiss.disabled = send.disabled = true;
   try {
    await saveDraft({...params,shelf:{...params.shelf,...patch}});
    approved.checked = false;
    renderForm();
    refresh();
    pendingFixing = null;
    proposalBox.replaceChildren();
    talkStatus.textContent = patch.connection?'Einschub-Überplattung im Entwurf gespeichert.':'Befestigungshinweis im Entwurf gespeichert und in die Werkzeichnung übernommen.';
   } catch (error) {
    talkStatus.textContent = error.message;
   } finally {
    accept.disabled = dismiss.disabled = send.disabled = false;
   }
  },'primary');
  const dismiss = button('Verwerfen',()=>{
   pendingFixing = null;
   proposalBox.replaceChildren();
   talkStatus.textContent = 'Vorschlag verworfen.';
  });
  proposalBox.replaceChildren(el('div',{class:'card'},[
   el('strong',{text:label}),
   el('p',{text:detail}),
   accept,dismiss
  ]));
 }
 const send = button('Fachsimpeln',async()=>{
  const text = question.value.trim();
  if (!text) return;
  const {params,history,purchasedParts} = load();
  const askOpen=frameOpenQuestion(text);
  const missedFixing=askOpen?frameMissedFixing(history,params.shelf):null;
  const selection=askOpen?null:frameHangerSelection(text,purchasedParts);
  const hangerReply=askOpen||selection?null:frameHangerSearch(text,params);
  const shelfReply=askOpen||selection||hangerReply?null:frameShelfTalk(text,params.shelf,pendingFixing);
  const openAnswer=askOpen?frameOpenAnswer(model,fixings,missedFixing):null;
  const answer = openAnswer || selection?.answer || hangerReply?.answer || shelfReply?.answer || frameTalkKnownAnswer(text,params)
   || (/überplattung/i.test(text)&&params.joint==='lap'&&model.ok
    ? 'Die Überplattung ist bei '+f(model.p.thickness)+' mm Rahmendicke '+f(model.d.layer)+' mm tief, jeweils an der Gegenseite.'
    : frameTalkFallback);
  send.disabled = true;
  try {
   const reply={role:'assistant',text:answer};
   if(hangerReply)Object.assign(reply,{frameHangerSearch:true,frameHangerProducts:hangerReply.products});
   if(selection?.products)Object.assign(reply,{frameHangerSelection:true,frameHangerProducts:selection.products,frameHangerQuantity:selection.quantity});
   await saveChat([...history,{role:'user',text},reply]);
    preserveTalkPosition(transcript,()=>{
    if(question.value.trim()===text)question.value='';
    renderMessages();
    talkStatus.textContent='';
    const proposal=shelfReply?.proposal??missedFixing;
    if(proposal)showFixingProposal(proposal,params.shelf);
   });
  } catch(error) { talkStatus.textContent=error.message; }
  finally { send.disabled = false; }
 },'primary');
 const talkStatus = el('p',{class:'hint',role:'status'});
 let detailDrawing='';
 const tabsAvailable = () => ({
  talk:true,project:true,drawing:model.ok||!!detailDrawing,material:model.ok,purchase:model.ok||Boolean(load().purchasedParts?.length),guide:model.ok
 });
 function currentStatus() {
  return frameWorkshopStatus(model,state);
 }
 function separateCornerFor(arrangement){
  return arrangement.cornerOnSeparateSheet??(!arrangement.cornerLayout&&Object.keys(arrangement.positions??{}).length>0);
 }
 function rawPages(extraSheets,cornerOnSeparateSheet) {
  return model.ok?frameConstructionPages(model,{title:title(),extraSheets,cornerOnSeparateSheet}):detailDrawing?[detailDrawing]:[];
 }
 let fixings,fixingSheet=null;
 function fixingIndex(cornerOnSeparateSheet){
  return fixingSheet?rawPages(0,cornerOnSeparateSheet).length:null;
 }
 function framePages(){
  const sheets=rawPages(0,separateCornerFor(state.arrangement??{}));
  if(fixingSheet)sheets.push(fixingSheet);
  return sheets;
 }
 function currentArrangement(){
  const arrangement=state.arrangement;
  if(!arrangement||arrangement.anchors||arrangementGeometrySignature(arrangement.signature)!==arrangementGeometrySignature(frameSignature(state.params)))return arrangement;
  const cornerOnSeparateSheet=separateCornerFor(arrangement);
  let positions=arrangement.positions??{};
  if(model.ok&&model.p.joint==='dowel_mitre'&&arrangement.extraSheets&&!arrangement.cornerLayout){
   const sheets=rawPages(0,cornerOnSeparateSheet);
   if(sheets.at(-1)?.includes('data-frame-layout="mitre-corner"')){
    // The automatic corner sheet is inserted before previously added blank sheets.
    const extraStart=sheets.length-1;
    positions=Object.fromEntries(Object.entries(positions).map(([id,value])=>
     [id,value?.sheet>=extraStart?{...value,sheet:value.sheet+1}:value]));
   }
  }
  const oldIndex=arrangement.fixingSheetIndex??null,newIndex=fixingIndex(cornerOnSeparateSheet);
  if(oldIndex!==newIndex){
   positions=Object.fromEntries(Object.entries(positions).flatMap(([id,value])=>{
    if(value?.sheet==null)return [[id,value]];
    let sheet=value.sheet;
    if(oldIndex!==null&&sheet===oldIndex){
     return newIndex===null?[]:[[id,{...value,sheet:newIndex}]];
    }
    if(oldIndex!==null&&sheet>oldIndex)sheet--;
    if(newIndex!==null&&sheet>=newIndex)sheet++;
    return [[id,{...value,sheet}]];
   }));
  }
  return {...arrangement,positions,hiddenSheets:oldIndex===newIndex?arrangement.hiddenSheets:[]};
 }
 const hangerFeedback=el('p',{class:'hint',role:'status'});
 function hangerPositionEditor(hanger) {
  const {limits,proposal}=hanger;
  const field=(name,value)=>{
   const input=el('input',{type:'text',inputmode:'decimal',value:f(value)});
   return [el('label',{class:'wdField'},[el('span',{text:name}),input]),input];
  };
  const [topLabel,top]=field('Abstand der Bohrmitte von der Rahmenoberkante (mm)',hanger.fromTop);
  const [edgeLabel,edge]=field('Abstand der Bohrmitte von der äußeren Längskante je Fries (mm)',hanger.fromEdge);
  const parse=input=>input.value.trim()?Number(input.value.trim().replace(',','.')):NaN;
  async function applyPosition(position){
   save.disabled=reset.disabled=top.disabled=edge.disabled=true;
   hangerFeedback.textContent='';
   try{
    await saveHangerPosition(position);
    top.value=f((position??proposal).fromTop);
    edge.value=f((position??proposal).fromEdge);
    refresh();
    hangerFeedback.textContent=position?'Aufhängerposition gespeichert.':'Vorgeschlagene Position wiederhergestellt.';
   }catch(error){hangerFeedback.textContent=error.message;}
   finally{save.disabled=reset.disabled=top.disabled=edge.disabled=false;}
  }
  const save=button('Aufhängerposition übernehmen',()=>{
   const position={fromTop:parse(top),fromEdge:parse(edge)};
   if(!validFrameHangerPosition(position,limits)){
    hangerFeedback.textContent='Die Bohrung muss im angegebenen Bereich des freien Frieses liegen.';
    return;
   }
   applyPosition(position);
  },'secondary');
  const reset=button('Vorschlag wiederherstellen',()=>applyPosition(null));
  return el('details',{class:'card',open:''},[
   el('summary',{text:'Aufhängerposition ändern'}),
   el('p',{class:'hint',text:'Beide Bohrungen liegen auf gleicher Höhe. Vorschlag: '+f(proposal.fromTop)+' mm ab Oberkante und je '+f(proposal.fromEdge)+' mm ab Außenkante.'}),
   grid([topLabel,edgeLabel]),
   el('p',{class:'hint',text:'Bereich für diesen Rahmen: '+f(limits.minTop)+'–'+f(limits.maxTop)+' mm ab Oberkante, '+f(limits.minEdge)+'–'+f(limits.maxEdge)+' mm ab Außenkante.'}),
   save,reset,hangerFeedback
  ]);
 }
 const sheetArrangement=createProjectSheetArrangement({
  rawPages:framePages,formatSheets,preparePages:prepareFrameArrangementPages,chooseFormat:false,
  signature:()=>arrangementGeometrySignature(frameSignature(load().params)),
  legacySignature:value=>arrangementGeometrySignature(value.signature),
  load:currentArrangement,
  onRemember:remembered=>{
   const previous=state.arrangement;
   state.arrangement=remembered;rememberArrangement(remembered,previous);
  },
  save:async next=>{
   const cornerOnSeparateSheet=separateCornerFor(state.arrangement??{});
   await saveArrangement(next?{...next,cornerLayout:true,cornerOnSeparateSheet,fixingSheetIndex:fixingIndex(cornerOnSeparateSheet)}:null);
  }
 });
 let plannedPurchases=[];
 function renderPurchases() {
  const saved=load().purchasedParts??[];
  const items=saved.map(part=>[part.quantity,part.item,part.supplier,
   part.product?'Art.-Nr. '+part.product:'',part.dimensions].filter(Boolean).join(' · '));
  if(model.ok)items.push(...plannedPurchases);
  purchase.replaceChildren(el('h3',{text:'Zukaufteile'}),items.length
   ? el('ul',{},items.map(text=>el('li',{text})))
   : el('p',{text:'Für die gewählte Eckverbindung sind keine Verbinder erforderlich.'}));
 }
 function refresh() {
  state = load();
  model = buildFrameConstruction(state.params);
  fixings=model.ok?frameFixings(model,state.purchasedParts,state.frameHangerProduct,state.frameHangerPosition):null;
  fixingSheet=fixings?frameFixingSheet(model.p,model.d.shelf,fixings):null;
  if(shelfSummary&&model.d.shelf){
   const {width,depth,thickness,lap,stockDepth}=model.d.shelf;
   shelfSummary.textContent=[width,depth,thickness].every(n=>Number.isFinite(n)&&n>0)
    ?(lap?'Ablagebrett · Zuschnitt (B × T × D): ':'Ablagebrett (B × T × D): ')+[width,stockDepth??depth,thickness].map(f).join(' × ')+' mm.'
    :Number.isFinite(width)&&width>0?'Abgeleitete Brettbreite: '+f(width)+' mm.':'';
  }
  const axes=frameMemberAxes(state.params);
  for(const control of form.querySelectorAll('[data-member-axis]')){
   const axis=axes[Number(control.dataset.memberAxis)];
   control.placeholder=axis>0?'Automatisch: '+f(axis)+' mm':'Automatisch';
  }
  const design = frameSignature(state.params);
  const label = currentStatus();
  summary.textContent = title()+' · '+frameSummary(state.params);
  status.textContent = label;
  const key = model.ok ? design : '';
  if (key!==rendered) {
   rendered = key;
   image = key ? frameStatusImage(model) : '';
  }
  const imageNote = image && model.d.filling?.enabled && !model.d.fillingFields?.length
   ? model.d.splitFilling?'Die Füllungsfelder erscheinen, sobald die Innenhölzer und Falzmaße passen.':'Die Füllung ist in der Werkzeichnung dargestellt.'
   : '';
  onStatus(label,image,imageNote);
  errors.replaceChildren(...[...model.errors,...model.pending].map(text=>el('li',{text})));
  errors.hidden = !errors.childElementCount;
  approved.disabled = !model.confirmable;
  apply.disabled = confirming || !model.ok;
  const drawingKey = JSON.stringify([design,title(),label]);
  const previewKey=JSON.stringify([drawingKey,description(),fixings,currentArrangement()]);
  if (previewKey!==lastOutput) {
   lastOutput = previewKey;
   detailDrawing = model.ok?'':frameShelfLapDetail(state.params,{title:title()});
   if(model.ok)try{sheetArrangement.remember();}catch(error){console.warn('Gespeicherte Blattanordnung:',error);}
   const drawing=sheetArrangement.pages(),sheets=drawing.pages;
   const review=reviewDrawingPages(document,sheets,drawing.issue);
   print.disabled=!!review.issue;
   printStatus.textContent=drawing.issue?drawing.issue+' Unter „Blatt anordnen“ kannst du die Position korrigieren.':'';
   const arrangementControls=sheets.some(svg=>svg.includes(' data-arrange-id='))?[arrange]:[];
   const fixingNotes=[fixings?.hangerNote,fixings?.screwNote].filter(Boolean).map(text=>el('p',{class:'hint',text}));
   const fixingControls=fixings?.hanger&&saveHangerPosition?[hangerPositionEditor(fixings.hanger)]:[];
   output.replaceChildren(...(sheets.length?[el('div',{class:'composerActions'},[...arrangementControls,print]),printStatus]:[]),...fixingControls,...fixingNotes,...review.sheets.map(sheet=>drawingSheetPreview(document,sheet,detailDrawing?'Rahmen · Werkzeichnung Anschlussdetail':undefined)));
  }
  if (model.ok&&drawingKey!==lastPlanOutput) {
   lastPlanOutput = drawingKey;
   const plan = framePlan(model);
   const itemList = (heading, items, ordered=false) => [
    el('h3',{text:heading}),el(ordered?'ol':'ul',{},items.map(text=>el('li',{text})))
   ];
   material.replaceChildren(...itemList('Stückliste',plan.cutlist.map(p=>p.qty+' × '+p.part+' · '+
    [p.length_mm,p.width_mm,p.thickness_mm].map(f).join(' × ')+' mm · '+(p.material||'Material offen')+' · '+p.note)));
   plannedPurchases=plan.materials.map(p=>p.quantity+' × '+p.item+' · '+p.spec);
   guide.replaceChildren(...itemList('Bauanleitung',plan.steps,true));
  }
  renderPurchases();
  shell?.refresh();
 }
 function draft(params, rebuild) {
  approved.checked=false;
  working.textContent='Wird gespeichert …';
  const pending = saveDraft(params);
  if (rebuild) renderForm();
  refresh();
  pending.then(ok=>{
   if (ok) working.textContent='Eingaben auf diesem Gerät gespeichert.';
  }).catch(error=>{working.textContent=error.message;});
 }
 function renderForm() {
  const p = load().params, def = FRAME_JOINTS[p.joint];
  const measureInputs = new Map();
  const field = (key,label,{choices,values=p,change,decimal=false,measure=false}={}) => {
   const control = choices ? el('select',{},Object.entries(choices).map(([value,text])=>el('option',{value,text})))
    : el('input',decimal?{inputmode:'decimal'}:{});
   control.value = key==='viewScale'?normalizeChoice(values[key]):String(values[key]??'');
   if(measure){control.dataset.frameJointMeasure=key;measureInputs.set(key,control);}
   control.onchange = () => change ? change(control.value) : draft({...p,[key]:control.value},!!choices);
   return el('label',{class:'wdField'},[el('span',{text:label}),control]);
  };
  // Each edit starts from the latest draft. The form only rebuilds for structural choices.
  const currentField = (key,label,options={}) => field(key,label,{...options,measure:true,
   change:value=>draft({...load().params,[key]:value},!!options.choices)});
  const numeric = (key,label=FCON_FIELDS.find(([k])=>k===key)[1]) => currentField(key,label+
   (['connectorCount','connectorRows','biscuitRows'].includes(key)?' (Stück)':' (mm)'),{decimal:true});
  const select = (key,label,choices) => currentField(key,label,{choices});
  const guided = ['dowel','biscuit'].includes(def?.connector);
  const details = [];
  let roundSize=null;
  if (frameNeedsThrough(p.joint)&&p.joint!=='lap')
   details.push(select('through','Durchgehende / geschlitzte Rahmenhölzer',{vertical:'Aufrechte Rahmenhölzer',horizontal:'Waagerechte Rahmenhölzer'}));
  if (p.joint==='lap_mitre') details.push(select('mitreFace','Gehrungsseite',settings));
  if (def?.groove) details.push(...['grooveWidth','grooveDepth','grooveOffset'].map(key=>numeric(key)),select('profileFace','Nutabstand ab',settings));
  if (def?.rebate&&!p.filling) details.push(select('profileFace','Falz offen zur',settings));
  if (def?.loose) details.push(numeric('looseDepth'));
  if (['dowel','angle'].includes(def?.connector)) {
   if (def.connector==='angle') details.push(...['connectorDiameter','angleLegHorizontal','angleLegVertical','angleRadius','glueAir'].map(key=>numeric(key)));
   else {
    const sizes = {'':'Bitte wählen',...Object.fromEntries(FRAME_ROUND_SIZES.map(([a,b])=>[a+'x'+b,'Ø '+a+' × '+b+' mm'])),custom:'Andere Dübelmaße'};
    roundSize=field('size','Runddübelgröße',{choices:sizes,values:{size:frameRoundSizeChoice(p)},change:value=>{
     const [a,b]=value.split('x');
     draft({...load().params,connectorSizeMode:value==='custom'?'custom':'',
      ...(value==='custom'?{}:{connectorDiameter:a,connectorLength:b||''})},true);
    }});
   }
   if (!guided) details.push(field('connectorPlacement','Lage über die Rahmendicke',{choices:placement,values:{connectorPlacement:framePlacementMode(p)},
    change:value=>draft({...load().params,connectorPlacement:value},true)}),
    ...['connectorCount','connectorFirst','connectorSpacing','connectorRows','connectorRowSpacing'].map(key=>numeric(key)));
   if (!guided&&framePlacementMode(p)==='manual') details.push(numeric('connectorFaceMargin'));
  }
  if (def?.connector==='biscuit')
   details.push(select('biscuitSize','Flachdübelgröße',{'':'Bitte wählen','0':'0','10':'10','20':'20'}));
  const advanced = el('details',{},[el('summary',{text:'Details ändern'}),grid([...details,select('viewScale','Maßstab der Gesamtansicht',scales)])]);
  const priorDetails=form.querySelector('.frame-details');
  advanced.className='frame-details';
  advanced.open = priorDetails?.dataset.joint===p.joint ? priorDetails.open : !!details.length;
  advanced.dataset.joint=p.joint;
  const joint = select('joint','Eckverbindung',connectionChoices);
  const fields = [currentField('material','Holzart / Material'),
   ...['width','height','verticalWidth','horizontalWidth','thickness','bottomClearance','topRecess'].map(key=>numeric(key))];
  const example = button('Beispielmaße einsetzen',()=>{
   const before=load().params;
   const sample=frameSample(before.joint);
   const defaults=Object.fromEntries(Object.entries(sample).filter(([key])=>before[key]===undefined||before[key]===''));
   draft({...before,...defaults},true);
  });
  const measureSketch = guided?frameJointMeasures({
   params:p,def,numeric,field,placement,roundSize,
   readDraft:()=>({...load().params,...Object.fromEntries([...measureInputs].map(([key,control])=>[key,control.value]))}),
   editPlacement:(key,value)=>draft({...load().params,[key]:value},false)
  }):null;
  const children = [el('h3',{text:'Rahmenkonstruktion'}),
   ...(measureSketch?[grid([joint]),measureSketch.section,grid(fields)]:[grid([joint,...fields])])];
  const attachments=el('section',{class:'frame-attachments card','aria-labelledby':'frameShelfHeading'},[
   el('h3',{id:'frameShelfHeading',text:'Ablagebrett'})
  ]);
  shelfSummary=null;
  if(p.shelf){
   const shelfField=(key,label,decimal=true,choices)=>field(key,label,{values:p.shelf,decimal,choices,change:value=>{
    const params=load().params;
    draft({...params,shelf:{...params.shelf,[key]:value}},!!choices);
   }});
   shelfSummary=el('p',{class:'hint','aria-live':'polite'});
   attachments.append(
    grid([
     shelfField('top','Oberkante ab Rahmenunterkante (mm)'),
     shelfField('overhang','Seitlicher Überstand je Seite (mm)'),
     shelfField('depth','Tiefe ab Rahmenvorderfläche (mm)'),
     shelfField('thickness','Brettdicke (mm) · leer = Rahmendicke'),
     shelfField('material','Werkstoff · leer = Rahmenwerkstoff',false),
     shelfField('connection','Anschluss Ablagebrett am Rahmen',false,{'':'Vor dem Rahmen · Befestigung als Freitext',[FRAME_SHELF_SLIDING_LAP]:FRAME_SHELF_SLIDING_LABEL})
    ]),
    shelfSummary,
    grid(Object.entries(FRAME_SHELF_FIXING_QUESTIONS).map(([key,label])=>{
     const answer=shelfField(key,label,false);
     answer.querySelector('input').maxLength=240;
     return answer;
    })),
    el('p',{class:'hint',text:p.shelf.connection===FRAME_SHELF_SLIDING_LAP?shelfNotchDetail:'Die Brettbreite ergibt sich aus der Rahmenbreite und den beiden seitlichen Überständen. Die Hinterkante liegt an der Rahmenvorderfläche.'}),
    button('Ablagebrett entfernen',()=>{
     const params={...load().params};delete params.shelf;
     draft(params,true);
    })
   );
  }else attachments.append(button('Ablagebrett hinzufügen',()=>{
   draft({...load().params,shelf:{top:'',overhang:'0',depth:'',thickness:'',material:''}},true);
  }));
  children.push(attachments,advanced,glossary);
  const memberInputs=Array.isArray(p.members)?p.members:[];
  const extensions=el('details',{class:'frame-extensions'},[el('summary',{text:'Erweiterungen'+(memberInputs.length?' ('+memberInputs.length+')':'')})]);
  extensions.open=!!form.querySelector('.frame-extensions[open]');
  const choices={horizontal:'Waagerecht',vertical:'Senkrecht'};
  const plurals={traverse:'Traversen',sprosse:'Sprossen',steg:'Stege'};
  if(memberInputs.length){
   const common=sharedFrameMemberJoint(memberInputs),joint=common?.joint??'';
   const edit=(key,value,rebuild)=>{
    const params=load().params;
    const values=key==='joint'?{joint:value,...(value==='dowel'?{dowelDiameter:'',dowelLength:''}:
     value==='biscuit'?{biscuitSize:''}:value==='tenon'?{tenonDepth:''}:{})}:{[key]:value};
    draft({...params,members:params.members.map(member=>({...member,...values}))},rebuild);
   };
   const jointChoices={...(!common?{'':'Gemeinsamen Anschluss wählen'}:{}),butt:'Stumpf',tenon:'Zapfen',dowel:'Runddübel',biscuit:'Flachdübel'};
   const dimension=(key,label)=>field(key,label,{values:common,decimal:true,change:value=>edit(key,value,false)});
   extensions.append(el('div',{class:'card'},[el('h4',{text:'Gemeinsamer Anschluss an die Friese'}),grid([
    field('joint','Anschluss für alle Traversen, Stege und Sprossen',{values:{joint},choices:jointChoices,change:value=>{if(value)edit('joint',value,true);}}),
    ...(joint==='dowel'?[dimension('dowelDiameter','Dübeldurchmesser (mm)'),dimension('dowelLength','Dübellänge (mm)')]:[]),
    ...(joint==='biscuit'?[field('biscuitSize','Flachdübelgröße',{values:common,choices:{'':'Bitte wählen','0':'0','10':'10','20':'20'},change:value=>edit('biscuitSize',value,false)})]:[]),
    ...(joint==='tenon'?[dimension('tenonDepth','Zapfenlänge je Ende (mm)')]:[])
   ]),...(!common?[el('p',{class:'hint',text:'Das gespeicherte Projekt enthält unterschiedliche Anschlüsse. Die gemeinsame Auswahl übernimmt den Anschluss für alle Erweiterungen.'})]:[])]));
  }
  for(const [kind,name] of Object.entries(plurals)){
   const group=memberInputs.filter(m=>m?.kind===kind);
   if(!group.length)continue;
   const shared=key=>group.every(m=>String(m[key]??'')===String(group[0][key]??''));
   const measure=(key,label)=>field(key,label,{values:shared(key)?group[0]:{},decimal:true,change:value=>{
    const params=load().params;
    draft({...params,members:params.members.map(m=>m?.kind===kind?{...m,[key]:value}:m)},!shared(key));
   }});
   extensions.append(el('div',{class:'card'},[el('h4',{text:name+' · gemeinsame Maße'}),grid([
    measure('width','Breite '+name+' (mm)'),measure('thickness','Dicke '+name+' (mm)')
   ]),button(name+' automatisch verteilen',()=>{
    const params=load().params;
    draft({...params,members:params.members.map(m=>m?.kind===kind?{...m,axis:'',autoSpace:true}:m)},true);
   }),...(['width','thickness'].some(key=>!shared(key))?[el('p',{class:'hint',text:'Im Projekt sind unterschiedliche Einzelmaße gespeichert. Eine Eingabe hier vereinheitlicht das betreffende Maß.'})]:[])]));
  }
  if(memberInputs.some(m=>m?.direction==='horizontal')&&memberInputs.some(m=>m?.direction==='vertical')){
   const edit=(key,value,rebuild)=>{
    const params=load().params;
    draft({...params,memberCrossing:{dowelDiameter:'6',dowelLength:'20',...params.memberCrossing,[key]:value}},rebuild);
   };
   const crossing=p.memberCrossing||{through:''};
   extensions.append(el('div',{class:'card'},[el('h4',{text:'Kreuzungen'}),grid([
    field('through','Verbindung an Kreuzungen',{values:crossing,choices:{'':'Halbseitige Überplattung',horizontal:'Runddübel · waagerecht durchlaufend',vertical:'Runddübel · senkrecht durchlaufend'},change:value=>edit('through',value,true)}),
    ...(crossing.through?[
     field('dowelDiameter','Dübeldurchmesser Kreuzung (mm)',{values:crossing,decimal:true,change:value=>edit('dowelDiameter',value,false)}),
     field('dowelLength','Dübellänge Kreuzung (mm)',{values:crossing,decimal:true,change:value=>edit('dowelLength',value,false)})
    ]:[])
   ])]));
  }
  memberInputs.forEach((member,index)=>{
   const title=(FRAME_MEMBER_NAMES[member?.kind]||'Erweiterung')+' E'+(index+1);
   const edit=(key,value,rebuild)=>{
    const params=load().params;
    const members=params.members.map((item,i)=>i===index?{...item,[key]:value}:item);
    draft({...params,members},rebuild);
   };
   const memberField=(key,label,options)=>field(key,label,{values:member||{},choices:options,decimal:!options,
    change:value=>edit(key,value,!!options)});
   const remove=button(title+' entfernen',()=>{
    const params=load().params;
    draft({...params,members:params.members.filter((_,i)=>i!==index)},true);
   });
   const divergent=['width','thickness'].some(key=>memberInputs.some(m=>m?.kind===member?.kind&&String(m?.[key]??'')!==String(member?.[key]??'')));
   const axis=memberField('axis',member?.direction==='vertical'?'Achse ab lichter Innenkante links (mm)':'Achse ab lichter Innenkante unten (mm)');
   axis.querySelector('input').dataset.memberAxis=index;
   extensions.append(el('div',{class:'card'},[el('h4',{text:title}),grid([
    ...(member?.kind==='traverse'?[]:[memberField('direction','Ausrichtung',choices)]),
    axis
   ]),...(divergent?[el('p',{class:'hint',text:'Gespeicherte Einzelmaße '+(member?.width||'offen')+' × '+(member?.thickness||'Rahmendicke')+' mm'})]:[]),remove]));
  });
  const remaining=Math.max(0,FRAME_MEMBER_LIMIT-memberInputs.length);
  const addStatus=el('p',{class:'hint',role:'status'});
  const add=Object.entries(FRAME_MEMBER_NAMES).map(([kind,name])=>{
   const label='Anzahl '+plurals[kind];
   const options=Array.from({length:remaining},(_,index)=>{
    const count=index+1;
    return el('option',{value:String(count),text:String(count)});
   });
   const amount=el('select',{'aria-label':label},options);
   const previous=form.querySelector('select[data-add-member="'+kind+'"]');
   const action=button('',()=>{
    try{
     const params=addFrameMembers(load().params,kind,Number(amount.value));
     amount.value='1';
     draft(params,true);
    }catch(error){addStatus.textContent=error.message;}
   });
   const setActionLabel=()=>{
    action.textContent=Number(amount.value)>1?amount.value+' '+plurals[kind]+' hinzufügen':name+' hinzufügen';
   };
   amount.dataset.addMember=kind;
   amount.value=String(Math.min(Number(previous?.value)||1,remaining));
   amount.onchange=setActionLabel;
   setActionLabel();
   return el('div',{},[el('label',{class:'wdField'},[el('span',{text:label}),amount]),action]);
  });
  extensions.append(el('p',{class:'hint',text:'Die App berechnet bei leeren Achsmaßen gleich große lichte Felder im freien Bereich. Eigene Achsmaße haben Vorrang. Ohne Dickenmaß gilt die Rahmendicke.'}),
   remaining?grid(add):el('p',{class:'hint',text:'Alle '+FRAME_MEMBER_LIMIT+' Plätze für Rahmenerweiterungen sind belegt.'}),addStatus);
  children.push(extensions);
  const filling = p.filling;
  if (filling||['lap','tenon','tenon_rebate1','tenon_rebate2','biscuit','loose_tenon','dowel_mitre','angle_dowel'].includes(p.joint)) {
   const box = el('details',{},[el('summary',{text:'Füllung und Halteleisten'})]);
   box.open=!!form.querySelector('.frame-filling[open]');
   box.className='frame-filling';
   if(memberInputs.length)box.append(el('p',{class:'hint',text:'Füllung, Falz und Halteleisten werden je Feld berechnet. Die Einstellungen gelten für alle Felder.'}));
   if(filling) {
    const edit = (key,value,rebuild) => draft({...load().params,filling:frameFillingSelect(load().params.filling,key,value)},rebuild);
    box.append(grid([
     field('fillingType','Füllung',{choices:{mirror:'Spiegelglas',glass:'Glasscheibe',panel:'Platte / andere Füllung'},
      values:{fillingType:frameFillingType(filling)},change:value=>edit('fillingType',value,true)}),
     field('beadType','Halteleiste',{choices:{plain:'Einfach · rechteckig',rebated:'Überfälzt'},
      values:{beadType:frameBeadType(filling)},change:value=>edit('beadType',value,true)}),
     ...(frameFillingType(filling)==='panel'?[field('panelMaterial','Material der Füllung',{values:filling,change:value=>edit('panelMaterial',value,false)})]:[]),
     ...frameFillingFields(filling).map(([key,label])=>field(key,label+' (mm)',{values:filling,decimal:true,change:value=>edit(key,value,false)}))
    ]),button('Füllung und Halteleisten entfernen',()=>{const params={...load().params};delete params.filling;draft(params,true);}));
   } else box.append(button('Füllung und Halteleisten ergänzen',()=>{
    box.open=true;
    const params=load().params;
    draft({...params,filling:frameFillingNew(params)},true);
   }));
   children.push(box);
  }
  updateJointMeasures=measureSketch?.update??null;
  form.replaceChildren(...children,example,errors,el('label',{class:'wdConfirm'},[
   approved,document.createTextNode(' Maße und Verbindungsregeln fachlich geprüft')
  ]),apply,working);
  updateJointMeasures?.();
 }
 renderForm();
 refresh();
 renderMessages();
 const [lastUser,lastReply]=load().history.slice(-2);
 if(lastUser?.role==='user'&&lastReply?.role==='assistant'&&lastReply.text===frameTalkFallback){
  const shelf=load().params.shelf;
  const recovered=frameShelfTalk(lastUser.text,shelf,null)?.proposal;
  if(recovered&&!recovered.patch.connection)showFixingProposal(recovered,shelf);
 }
 shell=workshopShell(root,{
  section:'Rahmen',summary,status,talkBox:el('div',{class:'card'}),
  projectPane:form,output,materialPane:material,purchasePane:purchase,guidePane:guide,
  exit:button('Zurück zur App',back),transcript,proposalBox,question,send,initial,references,
  composer:el('div',{},[el('div',{class:'kc-compose'},[question,send]),talkStatus]),available:tabsAvailable
 });
 return {select:shell.select,refresh};
}
