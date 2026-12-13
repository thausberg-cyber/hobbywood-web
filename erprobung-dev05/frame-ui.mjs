import {workshopShell, workshopElement as el} from './workshop-shell.mjs?v=full-talk';
import {render} from './core/renderer.mjs?v=board-preview-v4';
import {
 FRAME_JOINTS, FCON_FIELDS, FRAME_ROUND_SIZES, FRAME_MEMBER_TERMS,
 buildFrameConstruction, frameNew, frameSample, frameGeometry, frameConstructionPages,
 frameNeedsThrough, framePlacementMode, frameRoundSizeChoice, frameSignature, framePlan,
 frameFillingNew, frameFillingFields, frameFillingType, frameBeadType, frameFillingSelect,
 frameTalkKnownAnswer
} from './core/frame-construction.mjs?v=leiter-oberboden';
import {FRAME_MEMBER_NAMES, FRAME_MEMBER_LIMIT, frameMemberSolids, frameMemberAxes, addFrameMembers, sharedFrameMemberJoint} from './core/frame-members.mjs?v=leiter-oberboden';
import {frameFieldSolids} from './core/frame-fields.mjs';

export {frameNew, buildFrameConstruction};

const f = number => Number.isFinite(number) ? number.toLocaleString('de-DE', {maximumFractionDigits:2}) : 'offen';
const rectangle = (x, y, X, Y) => [[x,y],[X,y],[X,Y],[x,Y]];
const grid = nodes => el('div', {class:'kc-project-grid'}, nodes);
const button = (text, action, className = 'ghost') => {
 const node = el('button', {type:'button', class:className, text});
 node.onclick = action;
 return node;
};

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
 const finish=()=>parts.concat(frameMemberSolids(model.d.members||[],D),
  model.d.fillingFields?.length?frameFieldSolids(model.d.fillingFields,model.d.filling,D):[]);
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

export function mountFrame(root,{load,saveDraft,confirm,saveChat,download,back,title,onStatus,initial='project'}) {
 const summary = el('p',{class:'kc-summary'}), status = el('div',{class:'notice',role:'status'});
 const transcript = el('div');
 const form = el('div',{class:'card'}), output = el('div'), material = el('div',{class:'card'});
 const purchase = el('div',{class:'card'}), guide = el('div',{class:'card'});
 const proposalBox = el('div'), question = el('textarea',{placeholder:'Was möchtest du ändern oder besprechen?'});
 const working = el('p',{class:'hint',role:'status'});
 let shell, state, model, image = '', rendered = '', lastOutput = '', confirming = false;
 const settings = {front:'Vorderseite',back:'Rückseite'};
 const placement = {centered:'Automatisch mittig',manual:'Abstand ab Vorderfläche festlegen'};
 const scales = Object.fromEntries(['auto','1','2','5','10','20','50','100'].map(s=>[s,s==='auto'?'Automatisch':'1:'+s]));
 const connectionChoices = Object.fromEntries(Object.entries(FRAME_JOINTS).map(([k,v])=>[k,v.name]));
 const glossary = el('details',{},[
  el('summary',{text:'Stege, Sprossen und Traversen'}),
  el('dl',{},FRAME_MEMBER_TERMS.flatMap(term=>[el('dt',{},[el('strong',{text:term.name})]),el('dd',{text:term.description})]))
 ]);
 const errors = el('ul');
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
  try { await download(pages()); }
  catch(error) { printStatus.textContent = error.message; }
  finally { print.disabled = false; }
 },'secondary');
 const printStatus = el('p',{class:'hint',role:'status'});
 const renderMessages = () => {
  const history = load().history;
  transcript.replaceChildren(...history.map(entry=>el('div',{class:'kc-message'+(entry.role==='user'?' kc-user':'')},[
   el('strong',{text:entry.role==='user'?'Du':'Werkstatt-Talk'}),el('p',{text:entry.text})
  ])));
  transcript.scrollTop = transcript.scrollHeight;
 };
 const send = button('Fachsimpeln',async()=>{
  const text = question.value.trim();
  if (!text) return;
  const {params,history} = load();
  const answer = frameTalkKnownAnswer(text,params)
   || (/überplattung/i.test(text)&&params.joint==='lap'&&model.ok
    ? 'Die Überplattung ist bei '+f(model.p.thickness)+' mm Rahmendicke '+f(model.d.layer)+' mm tief, jeweils an der Gegenseite.'
    : 'Im Reiter „Projekt“ kannst du die Rahmendaten ändern. Im Werkstatt-Talk kannst du Maße, Eckverbindungen und Fachbegriffe zum aktuellen Stand abfragen.');
  send.disabled = true;
  try {
   await saveChat([...history,{role:'user',text},{role:'assistant',text:answer}]);
   if (question.value.trim()===text) question.value='';
   renderMessages();
   talkStatus.textContent='';
  } catch(error) { talkStatus.textContent=error.message; }
  finally { send.disabled = false; }
 },'primary');
 const talkStatus = el('p',{class:'hint',role:'status'});
 const tabsAvailable = () => ({
  talk:true,project:true,drawing:model.ok,material:model.ok,purchase:model.ok,guide:model.ok
 });
 function currentStatus() {
  const saved = state.saved;
  if (saved && frameSignature(state.params)===frameSignature(saved.params))
   return (saved.confirmed?'Fachlich bestätigt':'Entwurf gespeichert')+' · Revision '+state.revision;
  const open = model.errors.length+model.pending.length;
  return 'Entwurf · '+open+' offene '+(open===1?'Angabe':'Angaben');
 }
 function pages() {
  return frameConstructionPages(model,{title:title(),status:currentStatus()});
 }
 function refresh() {
  state = load();
  model = buildFrameConstruction(state.params);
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
  if (model.ok&&drawingKey!==lastOutput) {
   lastOutput = drawingKey;
   const plan = framePlan(model);
   const itemList = (heading, items, ordered=false) => [
    el('h3',{text:heading}),el(ordered?'ol':'ul',{},items.map(text=>el('li',{text})))
   ];
   output.replaceChildren(...pages().map((svg,index)=>el('div',{class:'wdSheet'},[
    el('img',{class:'wdDrawingImage',alt:'Rahmen · Werkzeichnung Blatt '+(index+1),src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})
   ])),print,printStatus);
   material.replaceChildren(...itemList('Stückliste',plan.cutlist.map(p=>p.qty+' × '+p.part+' · '+
    [p.length_mm,p.width_mm,p.thickness_mm].map(f).join(' × ')+' mm · '+(p.material||'Material offen')+' · '+p.note)));
   purchase.replaceChildren(...(plan.materials.length
    ? itemList('Zukaufteile',plan.materials.map(p=>p.quantity+' × '+p.item+' · '+p.spec))
    : [el('h3',{text:'Zukaufteile'}),el('p',{text:'Für die gewählte Eckverbindung sind keine Verbinder erforderlich.'})]));
   guide.replaceChildren(...itemList('Bauanleitung',plan.steps,true));
  }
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
  const field = (key,label,{choices,values=p,change,decimal=false}={}) => {
   const control = choices ? el('select',{},Object.entries(choices).map(([value,text])=>el('option',{value,text})))
    : el('input',decimal?{inputmode:'decimal'}:{});
   control.value = String(values[key]??'');
   control.onchange = () => change ? change(control.value) : draft({...p,[key]:control.value},!!choices);
   return el('label',{class:'wdField'},[el('span',{text:label}),control]);
  };
  // Each edit starts from the latest draft. The form only rebuilds for structural choices.
  const currentField = (key,label,options={}) => field(key,label,{...options,
   change:value=>draft({...load().params,[key]:value},!!options.choices)});
  const numeric = key => currentField(key,FCON_FIELDS.find(([k])=>k===key)[1]+
   (['connectorCount','connectorRows','biscuitRows'].includes(key)?' (Stück)':' (mm)'),{decimal:true});
  const select = (key,label,choices) => currentField(key,label,{choices});
  const details = [];
  if (frameNeedsThrough(p.joint)&&p.joint!=='lap')
   details.push(select('through','Durchgehende / geschlitzte Rahmenhölzer',{vertical:'Aufrechte Rahmenhölzer',horizontal:'Waagerechte Rahmenhölzer'}));
  if (p.joint==='lap_mitre') details.push(select('mitreFace','Gehrungsseite',settings));
  if (def?.groove) details.push(...['grooveWidth','grooveDepth','grooveOffset'].map(numeric),select('profileFace','Nutabstand ab',settings));
  if (def?.rebate&&!p.filling) details.push(select('profileFace','Falz offen zur',settings));
  if (def?.loose) details.push(numeric('looseDepth'));
  if (['dowel','angle'].includes(def?.connector)) {
   if (def.connector==='angle') details.push(...['connectorDiameter','angleLegHorizontal','angleLegVertical','angleRadius','glueAir'].map(numeric));
   else {
    const sizes = {'':'Bitte wählen',...Object.fromEntries(FRAME_ROUND_SIZES.map(([a,b])=>[a+'x'+b,'Ø '+a+' × '+b+' mm'])),custom:'Andere Dübelmaße'};
    details.push(field('size','Runddübelgröße',{choices:sizes,values:{size:frameRoundSizeChoice(p)},change:value=>{
     const [a,b]=value.split('x');
     draft({...load().params,connectorSizeMode:value==='custom'?'custom':'',
      ...(value==='custom'?{}:{connectorDiameter:a,connectorLength:b||''})},true);
    }}));
    if (frameRoundSizeChoice(p)==='custom') details.push(numeric('connectorDiameter'),numeric('connectorLength'));
   }
   details.push(field('connectorPlacement','Lage über die Rahmendicke',{choices:placement,values:{connectorPlacement:framePlacementMode(p)},
    change:value=>draft({...load().params,connectorPlacement:value},true)}),
    ...['connectorCount','connectorFirst','connectorSpacing','connectorRows','connectorRowSpacing'].map(numeric));
   if (framePlacementMode(p)==='manual') details.push(numeric('connectorFaceMargin'));
  }
  if (def?.connector==='biscuit') {
   details.push(select('biscuitSize','Flachdübelgröße',{'':'Bitte wählen','0':'0','10':'10','20':'20'}),
    field('biscuitPlacement','Lage über die Rahmendicke',{choices:placement,values:{biscuitPlacement:framePlacementMode(p,'biscuit')},
     change:value=>draft({...load().params,biscuitPlacement:value},true)}),
    ...['biscuitCenter','biscuitRows','biscuitSpacing'].map(numeric));
   if (framePlacementMode(p,'biscuit')==='manual') details.push(numeric('biscuitFirst'));
  }
  const advanced = el('details',{},[el('summary',{text:'Details ändern'}),grid([...details,select('viewScale','Maßstab der Gesamtansicht',scales)])]);
  const priorDetails=form.querySelector('.frame-details');
  advanced.className='frame-details';
  advanced.open = priorDetails?.dataset.joint===p.joint ? priorDetails.open : !!details.length;
  advanced.dataset.joint=p.joint;
  const fields = [select('joint','Eckverbindung',connectionChoices),currentField('material','Holzart / Material'),
   ...['width','height','verticalWidth','horizontalWidth','thickness','bottomClearance','topRecess'].map(numeric)];
  const example = button('Beispielmaße einsetzen',()=>{
   const before=load().params;
   const sample=frameSample(before.joint);
   const defaults=Object.fromEntries(Object.entries(sample).filter(([key])=>before[key]===undefined||before[key]===''));
   draft({...before,...defaults},true);
  });
  const children = [el('h3',{text:'Rahmenkonstruktion'}),grid(fields),advanced,glossary];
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
  form.replaceChildren(...children,example,errors,el('label',{class:'wdConfirm'},[
   approved,document.createTextNode(' Maße und Verbindungsregeln fachlich geprüft')
  ]),apply,working);
 }
 renderForm();
 refresh();
 renderMessages();
 shell=workshopShell(root,{
  version:'0.10.0-dev05 · Rahmen',summary,status,talkBox:el('div',{class:'card'}),
  projectPane:form,output,materialPane:material,purchasePane:purchase,guidePane:guide,
  exit:button('Zurück zur App',back),transcript,proposalBox,question,send,initial,
  composer:el('div',{},[el('div',{class:'kc-compose'},[question,send]),talkStatus]),available:tabsAvailable,
  onSelect:key=>{if(key==='talk')transcript.scrollTop=transcript.scrollHeight;}
 });
 return {select:shell.select,refresh};
}
