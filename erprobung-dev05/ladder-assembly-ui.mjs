import {braceDefaults,spreaderShelfSets,shelvesCoveringBay} from './core/ladder-bracing.mjs?v=leiter-oberboden';
import {workshopElement as el} from './workshop-shell.mjs?v=seitenlayout-1';
import {assemblyWorkspace,paintAssembly} from './assembly-workspace.mjs?v=kompakte-werkzeichnung';
import {ladderDrawingPages} from './core/ladder-drawing.mjs?v=kompakte-werkzeichnung';
import {createDrawingSheetLayout} from './core/drawing-sheet-layout.mjs?v=kompakte-werkzeichnung';
import {groupCuts} from './core/cut-list.mjs';
import {ladderFrame,ladderFrames,shelfLevels,changeLadderClearance,ladderAssembly} from './core/ladder-assembly.mjs?v=kompakte-werkzeichnung';

const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const size=values=>values.map(de).join(' × ')+' mm';
const field=(label,control)=>el('label',{class:'field',text:label},[control]);
const button=(text,action,style='ghost small')=>{
 const node=el('button',{class:style,type:'button',text});
 node.onclick=action;
 return node;
};
const option=(value,text)=>el('option',{value,text});

export function mountLadderAssembly(root,{project,sources,save,download,formatSheets=(pages)=>pages,back,savedImage}){
 const draft=structuredClone(project.assembly??{kind:'ladder',frames:[],shelves:[]});
 draft.braces??=[];
 for(const shelf of draft.shelves)shelf.id??=crypto.randomUUID();
 const name=el('input',{type:'text',value:project.assembly?project.title:'Neues Leiterregal'});
 const eligible=sources.filter(p=>ladderFrame(p.input));
 const source=el('select',{},eligible.map(p=>option(p.id,p.title)));
 const frameSettings=[
  ['bottomClearance','Bodenfreiheit unter dem unteren Querholz (mm)'],
  ['topRecess','Rücksprung des oberen Querholzes (mm)']
 ].map(([key,label])=>({key,label,input:el('input',{type:'number',step:'any',min:'0'})}));
 const applyClearance=button('Für alle Leitern übernehmen',()=>{
  try{
   const changes={};
   for(const {key,label,input} of frameSettings){
    if(input.value==='')continue;
    if(!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<0)throw Error(label+' · Maß ab 0 mm eingeben.');
    changes[key]=input.valueAsNumber;
   }
   Object.assign(draft,changeLadderClearance(draft,changes));
   update();
  }catch(error){status.textContent=error.message;}
 },'secondary small');
 const clearanceControls=el('div',{class:'miniActions'},[
  ...frameSettings.map(({label,input})=>field(label,input)),applyClearance,
  el('p',{class:'hint',text:'Für einen bündigen oberen Fachboden den Rücksprung in Fachbodendicke einstellen.'})
 ]);
 const frameRows=el('div'),shelfRows=el('div'),view=el('div');
 const projectPane=el('div'),materialPane=el('div'),summary=el('p',{class:'kc-summary'});
 const status=el('div',{class:'notice',role:'status'}),saveStatus=el('p',{class:'hint',role:'status'});
 let frames=[],latest=null,busy=false;
 const update=()=>{drawFrames();refreshFrames();};
 const add=button('Leiter hinzufügen',()=>{
  const selected=eligible.find(p=>p.id===source.value);
  draft.frames.push({id:crypto.randomUUID(),title:selected.title,input:structuredClone(selected.input),gap:500});
  update();
 },'secondary');
 add.disabled=!eligible.length;
 const addShelf=button('Fachboden hinzufügen',()=>{
  const shelf={id:crypto.randomUUID(),left:frames[0].id,right:frames.at(-1).id,thickness:19,material: draft.frames[0].input.material||''};
  const levels=shelfLevels(frames,shelf);
  const taken=draft.shelves.map(s=>s.height);
  shelf.height=levels.find(level=>level>levels[0]&&!taken.includes(level))??levels.find(level=>!taken.includes(level))??null;
  draft.shelves.push(shelf);
  drawShelves();drawBraces();preview();
  shelfRows.lastElementChild.querySelector('select').focus();
 },'secondary');
 async function persist(arrangement){
  if(!latest||busy)throw Error('Der aktuelle Baugruppenstand kann noch nicht gespeichert werden.');
  const title=name.value.trim()||'Neues Leiterregal',assembly=structuredClone(draft),result=latest;
  const count=assembly.frames.length;
  const shelfCount=result.cuts.length;
  busy=true;keep.disabled=true;
  try{
   const thumb=el('canvas');
   paintAssembly(thumb,result,360,260,'axonometric');
   await save({title,assembly,thumbnail:thumb.toDataURL('image/png'),arrangement,
    summary:'Leiterregal · '+count+(count===1?' Leiter · ':' Leitern · ')+shelfCount+
     (shelfCount===1?' Fachboden · ':' Fachböden · ')+size(result.dimensions)+' (B × H × T)'});
   workspace.updateTitle();
   saveStatus.textContent='Leiterregal gespeichert.';
  }finally{busy=false;keep.disabled=!latest;}
 }
 const keep=button('Leiterregal speichern',async()=>{
  try{await persist(workspace.arrangement());}
  catch(error){saveStatus.textContent='Speichern: '+error.message;}
 },'primary');

 const title=()=>name.value.trim()||'Neues Leiterregal';
 function updateSummary(){
  summary.textContent=latest?size(latest.dimensions)+' (B × H × T)':'';
  workspace.updateTitle();
 }
 name.oninput=updateSummary;
 function drawingPages(result,name){
  const layout=createDrawingSheetLayout(document);
  try{return ladderDrawingPages(result,frames,name,layout);}
  finally{layout.close();}
 }

 function numeric(value,min,onInput){
  const node=el('input',{type:'number',step:'any',min:String(min)});
  node.value=Number.isFinite(value)?value:'';
  node.oninput=()=>onInput(node.valueAsNumber);
  return node;
 }
 function drawFrames(){
  frameRows.replaceChildren(...draft.frames.map((unit,index)=>{
   const controls=[
    button('Leiter duplizieren',()=>{
     draft.frames.splice(index+1,0,{...structuredClone(unit),id:crypto.randomUUID(),gap:index?unit.gap:500});
     update();
     frameRows.children[index+1].querySelector('input').focus();
    },'secondary small'),
    button('Leiter entfernen',()=>{
     if(draft.shelves.some(s=>s.left===unit.id||s.right===unit.id)){
      status.textContent='Ordne die betroffenen Fachböden zuerst anderen Leitern zu oder entferne sie.';
      return;
     }
     if(draft.braces.some(brace=>brace.left===unit.id||brace.right===unit.id)){
      status.textContent='Ordne das Zugkreuz zuerst einem anderen Regalfeld zu oder entferne es.';
      return;
     }
     draft.frames.splice(index,1);
     update();
    })
   ];
   return el('div',{class:'card'},[el('h3',{text:'Leiter '+(index+1)+' · '+unit.title}),
    ...(index?[field('Lichter Abstand zur linken Leiter (mm)',numeric(unit.gap,0,value=>{
     unit.gap=value;refreshFrames();
    }))]:[]),el('div',{class:'miniActions'},controls)]);
  }));
 }
 function drawShelves(){
  shelfRows.replaceChildren(...draft.shelves.map((shelf,index)=>{
   function endpoint(key,label){
    const select=el('select',{},draft.frames.map((frame,i)=>option(frame.id,(i+1)+'. '+frame.title)));
    select.value=shelf[key];
    select.onchange=()=>{
     shelf[key]=select.value;
     if(!shelfLevels(frames,shelf).includes(shelf.height))shelf.height=null;
     setLevels();
     drawBraces();preview();
    };
    return field(label,select);
   }
   const level=el('select');
   function setLevels(){
    const choices=shelfLevels(frames,shelf);
    level.replaceChildren(option('',choices.length?'Auflagehöhe wählen':'Keine gemeinsame Auflagehöhe'),
     ...choices.map(height=>option(height,de(height)+' mm')));
    level.value=choices.includes(shelf.height)?String(shelf.height):'';
   }
   setLevels();
   level.onchange=()=>{shelf.height=level.value===''?null:Number(level.value);drawBraces();preview();};
   const thickness=numeric(shelf.thickness,0,value=>{shelf.thickness=value;preview();});
   const material=el('input',{type:'text',value:shelf.material});
   material.oninput=()=>{shelf.material=material.value;preview();};
   return el('div',{class:'card'},[el('h3',{text:'Fachboden '+(index+1)}),el('div',{class:'kc-project-grid'},[
    endpoint('left','Linke Auflagerleiter'),endpoint('right','Rechte Auflagerleiter'),field('Auflagehöhe ab Fußboden (mm)',level),
    field('Fachbodendicke (mm)',thickness),field('Werkstoff',material)
   ]),button('Fachboden entfernen',()=>{draft.shelves.splice(index,1);drawShelves();drawBraces();preview();})]);
  }));
 }
 const braceRows=el('div');
 const addBrace=button('Zugkreuz hinzufügen',()=>{
  const [left,right]=braceFields().find(([a,b])=>!draft.braces.some(brace=>brace.left===a.id&&brace.right===b.id))??[];
  if(!left)return;
  const brace={...braceDefaults,left:left.id,right:right.id,kind:'spreaders',offset:20};
  defaultSpreaderSet(brace);
  draft.braces.push(brace);
  drawBraces();preview();
 },'secondary');
 function braceFields(){
  return frames.slice(0,-1).map((frame,i)=>[frame,frames[i+1]]);
 }
 function defaultSpreaderSet(brace){
  const first=spreaderShelfSets(frames,draft.shelves,brace.left,brace.right)[0];
  brace.lower=first?.[0].id;
  brace.upper=first?.at(-1).id;
 }
 function addSpreaders(brace){
  const first=frames.findIndex(frame=>frame.id===brace.left);
  const a=frames[first],b=frames[first+1];
  if(!a||b?.id!==brace.right){status.textContent='Wähle zuerst ein Regalfeld.';return;}
  const existing=shelvesCoveringBay(frames,draft.shelves,brace.left,brace.right);
  const offset=brace.offset||20,thickness=19,limit=Math.min(a.height,b.height);
  const used=draft.shelves.filter(shelf=>Number.isFinite(shelf.height)&&
   frames.findIndex(frame=>frame.id===shelf.left)<first+1&&frames.findIndex(frame=>frame.id===shelf.right)>first);
  const free=shelfLevels(frames,brace).filter(height=>height>offset&&height+thickness+offset<limit&&
   used.every(shelf=>height+thickness<=shelf.height||height>=shelf.height+shelf.thickness));
  const usable=existing.filter(shelf=>shelf.height>offset&&shelf.height+shelf.thickness+offset<limit);
  const choices=usable.length?[...free].sort((a,b)=>Math.abs(b-usable[0].height)-Math.abs(a-usable[0].height)).slice(0,1):
   free.length>=2?[free[0],free.at(-1)]:[];
  if(!choices.length){
   status.textContent='Für zwei Spreizböden fehlen freie gemeinsame Auflagehöhen. Prüfe die vorhandenen Fachböden und waagerechten Rahmenhölzer.';
   return;
  }
  for(const height of choices)draft.shelves.push({id:crypto.randomUUID(),left:brace.left,right:brace.right,
   height,thickness,material:draft.frames[first].input.material||''});
  defaultSpreaderSet(brace);
  drawShelves();drawBraces();preview();
 }
 function drawBraces(){
  const fields=braceFields();
  addBrace.disabled=!fields.some(([a,b])=>!draft.braces.some(brace=>brace.left===a.id&&brace.right===b.id));
  braceRows.replaceChildren(...draft.braces.map((brace,index)=>{
   const selected=fields.findIndex(([a,b])=>brace.left===a.id&&brace.right===b.id);
   const select=el('select',{},[option('','Regalfeld wählen'),...fields.map(([a,b],i)=>
    option(i,'Leiter '+(i+1)+' bis '+(i+2)+' · '+a.title+' / '+b.title))]);
   select.value=selected<0?'':String(selected);
   select.onchange=()=>{
    if(select.value==='')brace.left=brace.right=null;
    else [brace.left,brace.right]=fields[Number(select.value)].map(frame=>frame.id);
    addBrace.disabled=!fields.some(([a,b])=>!draft.braces.some(brace=>brace.left===a.id&&brace.right===b.id));
    if(brace.kind==='spreaders')defaultSpreaderSet(brace);
    drawBraces();preview();
   };
   const mode=el('select',{},[option('spreaders','Zwei Fachfelder · mit Spreizböden'),option('rails','Mit oberem und unterem Riegel')]);
   mode.value=brace.kind??'rails';
   mode.onchange=()=>{
    brace.kind=mode.value;
    if(brace.kind==='spreaders'){brace.offset??=20;defaultSpreaderSet(brace);}
    drawBraces();preview();
   };
   const sets=spreaderShelfSets(frames,draft.shelves,brace.left,brace.right);
   const name=shelf=>'Fachboden '+(draft.shelves.indexOf(shelf)+1);
   const interval=el('select',{},[option('','Spreizböden wählen'),...sets.map((set,i)=>option(i,name(set[0])+' bis '+name(set.at(-1))))]);
   let current=sets.findIndex(set=>brace.lower===set[0].id&&brace.upper===set.at(-1).id);
   if(current<0&&sets.length===1){defaultSpreaderSet(brace);current=0;}
   interval.value=current<0?'':String(current);
   interval.onchange=()=>{
    const set=interval.value===''?null:sets[Number(interval.value)];
    brace.lower=set?.[0].id;brace.upper=set?.at(-1).id;
    preview();
   };
   interval.disabled=sets.length===0;
   const help=brace.kind==='spreaders'&&!sets.length?el('div',{},[
    el('p',{class:'hint',text:'Für dieses Regalfeld fehlen zwei geeignete Fachböden. Sie dürfen über weitere Leitern durchlaufen.'}),
    button('Fehlende Spreizböden ergänzen',()=>addSpreaders(brace),'secondary small')
   ]):null;
   return el('div',{class:'card'},[el('h3',{text:'Zugkreuz '+(index+1)}),el('div',{class:'kc-project-grid'},[
    field('Regalfeld · Zugkreuz '+(index+1),select),field('Ausführung · Zugkreuz '+(index+1),mode),
    ...(brace.kind==='spreaders'?[field('Unterer und oberer Spreizboden',interval),
     field('Abstand der Stiftachse zur Bodenkante (mm)',numeric(brace.offset,0,value=>{brace.offset=value;preview();}))]:[
     field('Riegelhöhe (mm)',numeric(brace.height,0,value=>{brace.height=value;preview();})),
     field('Riegeltiefe (mm)',numeric(brace.depth,0,value=>{brace.depth=value;preview();}))])
   ]),...(help?[help]:[]),button('Zugkreuz entfernen',()=>{draft.braces.splice(index,1);drawBraces();preview();})]);
  }));
 }
 function refreshFrames(){
  try{frames=ladderFrames(draft.frames);}
  catch(error){
   frames=[];latest=null;keep.disabled=true;addShelf.disabled=true;
   view.replaceChildren();materialPane.replaceChildren();saveStatus.textContent='';
   status.textContent=error.message;updateSummary();workspace.refresh(null);
   return;
  }
  clearanceControls.hidden=!frames.length;
  for(const {key,input} of frameSettings){
   const value=frames[0]?.[key];
   input.value=frames.length&&frames.every(frame=>frame[key]===value)?value:'';
  }
  addShelf.disabled=frames.length<2;
  drawShelves();
  drawBraces();
  preview();
 }
 function preview(){
  latest=null;keep.disabled=true;view.replaceChildren();materialPane.replaceChildren();status.textContent='';saveStatus.textContent='';
  let canvas;
  try{
   const result=ladderAssembly(frames,draft.shelves,draft.braces);
   canvas=el('canvas',{'aria-label':'Räumliche Gesamtansicht des Leiterregals'});
   canvas.style.cssText='max-width:100%;height:auto;';
   paintAssembly(canvas,result,800,400,'axonometric');
   const list=el('details',{class:'card',open:''},[el('summary',{text:'Gemeinsame Zuschnittliste'})]);
   const cuts=[...frames.flatMap(frame=>frame.cuts),...result.cuts,...result.bracing.cuts];
   const groups=groupCuts(cuts.map(cut=>({...cut,dimensions:[cut.length,cut.width,cut.thickness]})));
   list.append(el('ul',{},groups.map(cut=>el('li',{},[
    el('strong',{text:cut.quantity+' × '+size(cut.dimensions)+(cut.material?' · '+cut.material:'')}),
    el('div',{class:'hint',text:cut.names.map(([name,quantity])=>quantity+' × '+name).join(' · ')})
   ]))));
   const details=el('details',{},[el('summary',{text:'Zuordnung zu Leitern, Fachböden und Zugkreuzen'})]);
   function appendCuts(title,cuts){
    details.append(el('h3',{text:title}),el('ul',{},cuts.map(p=>el('li',{text:p.quantity+' × '+p.name+' · '+
     size([p.length,p.width,p.thickness])+' · '+p.material+(p.height===undefined?'':' · Auflagehöhe '+de(p.height)+' mm')},
     p.notches?[el('ul',{},[
      el('li',{text:'Auflagertiefe links '+de(p.leftBearing)+' mm, rechts '+de(p.rightBearing)+' mm'}),
      ...p.notches.map(n=>el('li',{text:'Je eine Ausklinkung vorne und hinten · '+size([n.length,n.depth])+
       ' (entlang der Brettlänge × Tiefe) · Beginn '+de(n.position)+' mm ab linkem Brettende'}))
     ])]:[]))));
   }
   for(const [i,frame] of frames.entries())appendCuts('Leiter '+(i+1)+' · '+frame.title,frame.cuts);
   if(result.cuts.length)appendCuts('Fachböden',result.cuts);
   if(result.bracing.cuts.length)appendCuts('Riegel der Zugkreuze',result.bracing.cuts);
   list.append(details);
   for(const brace of result.bracing.details){
    view.append(el('div',{class:'card'},[el('h3',{text:brace.name+' · Leiter '+brace.left+'–'+brace.right}),
     el('p',{text:brace.diagonals.map(d=>d.from+'–'+d.to+' · '+de(d.length)+' mm').join(' / ')+' · Achsabstand der Anschlusspunkte'})]));
   }
   materialPane.append(list);
   latest=result;keep.disabled=busy;
  }catch(error){status.textContent=error.message;}
  updateSummary();
  workspace.refresh(latest,canvas,'axonometric');
 }
 projectPane.append(
  el('div',{class:'card'},[el('h2',{text:'Leitern und Abstände'}),field('Rahmen als Leiter aus „Meine Projekte“',source),add,
   el('p',{class:'hint',text:eligible.length?'Die Leitern stehen mit bündigen Vorderkanten. Gib den lichten Abstand zwischen den Leitern ein.':
    'Speichere zuerst einen vollständig bemaßten offenen Rahmen unter „Meine Projekte“.'}),clearanceControls,frameRows]),
  el('div',{class:'card'},[el('h2',{text:'Fachböden'}),addShelf,
   el('p',{class:'hint',text:'Fachböden springen vorne und hinten je 10 mm zurück. An den Endauflagen reicht der Boden bis zur halben Sprossendicke abzüglich 2 mm. Die App berechnet die Ausklinkungen an den Pfosten.'}),shelfRows]),
  el('div',{class:'card'},[el('h2',{text:'Rückseitiges Zugkreuz'}),addBrace,braceRows,
   el('p',{class:'hint',text:'Die Zeichnung gibt Achsmaße für die Planung an. Beschläge, Befestigung und Tragfähigkeit sind gesondert festzulegen.'})]),
  view);
 const workspace=assemblyWorkspace(root,{
  type:'Leiterregal',tabs:[['project','Leiterregal aufbauen'],['drawing','Werkzeichnung'],['material','Zuschnittliste']],
  exitText:'Zurück zur Projektübersicht',emptyPreview:'Füge einen gespeicherten Rahmen als Leiter hinzu, um die Vorschau zu sehen.',title,summary,status,saveStatus,keep,back,projectPane,materialPane,projectName:field('Titel',name),drawingPages,formatSheets,
  drawingStand:()=>JSON.stringify(draft)===JSON.stringify(project.assembly)?project.assemblyRevision:null,
  arrangementSignature:()=>JSON.stringify([2,draft]),loadArrangement:()=>project.assemblySheetArrangement,saveArrangement:persist,download,savedImage
 });
 update();
}
