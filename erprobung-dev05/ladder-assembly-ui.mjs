import {workshopElement as el} from './workshop-shell.mjs?v=full-talk';
import {ladderDrawingPages} from './core/ladder-drawing.mjs';
import {paintAssembly,groupedCutList} from './assembly-ui.mjs?v=zuschnitt-baugruppen';
import {groupCuts} from './core/cut-list.mjs';
import {ladderFrame,ladderFrames,shelfLevels,changeLadderClearance,ladderAssembly} from './core/ladder-assembly.mjs?v=leiter-werkzeichnung';

const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const size=values=>values.map(de).join(' × ')+' mm';
const field=(label,control)=>el('label',{class:'field',text:label},[control]);
const button=(text,action,style='ghost small')=>{
 const node=el('button',{class:style,type:'button',text});
 node.onclick=action;
 return node;
};
const option=(value,text)=>el('option',{value,text});

export function mountLadderAssembly(root,{project,sources,save,download}){
 const draft=structuredClone(project.assembly??{kind:'ladder',frames:[],shelves:[]});
 const name=el('input',{type:'text',value:project.assembly?project.title:'Neues Leiterregal'});
 const eligible=sources.filter(p=>ladderFrame(p.input));
 const source=el('select',{},eligible.map(p=>option(p.id,p.title)));
 const clearance=el('input',{type:'number',step:'any',min:'0',placeholder:'Bodenfreiheit eingeben'});
 const applyClearance=button('Für alle Rahmen übernehmen',()=>{
  try{
   if(!Number.isFinite(clearance.valueAsNumber)||clearance.valueAsNumber<0)throw Error('Bodenfreiheit ab 0 mm eingeben.');
   Object.assign(draft,changeLadderClearance(draft,clearance.valueAsNumber));
   update();
  }catch(error){status.textContent=error.message;}
 },'secondary small');
 const clearanceControls=el('div',{class:'miniActions'},[field('Bodenfreiheit unter dem unteren Querholz (mm)',clearance),applyClearance]);
 const frameRows=el('div'),shelfRows=el('div'),output=el('div');
 const status=el('p',{class:'hint',role:'status'}),saveStatus=el('p',{class:'hint',role:'status'});
 let frames=[],latest=null,busy=false;
 const update=()=>{drawFrames();refreshFrames();};
 const add=button('Rahmen hinzufügen',()=>{
  const selected=eligible.find(p=>p.id===source.value);
  draft.frames.push({id:crypto.randomUUID(),title:selected.title,input:structuredClone(selected.input),gap:500});
  update();
 },'secondary');
 add.disabled=!eligible.length;
 const addShelf=button('Fachboden hinzufügen',()=>{
  const shelf={left:frames[0].id,right:frames.at(-1).id,thickness:19,material: draft.frames[0].input.material||''};
  const levels=shelfLevels(frames,shelf);
  const taken=draft.shelves.map(s=>s.height);
  shelf.height=levels.find(level=>level>levels[0]&&!taken.includes(level))??levels.find(level=>!taken.includes(level))??null;
  draft.shelves.push(shelf);
  drawShelves();preview();
  shelfRows.lastElementChild.querySelector('select').focus();
 },'secondary');
 const keep=button('Baugruppe speichern',async()=>{
  if(!latest||busy)return;
  const title=name.value.trim()||'Neues Leiterregal',assembly=structuredClone(draft),result=latest;
  const count=assembly.frames.length;
  const shelfCount=result.cuts.length;
  busy=true;keep.disabled=true;
  try{
   const thumb=el('canvas');
   paintAssembly(thumb,result,360,260,'axonometric');
   await save({title,assembly,thumbnail:thumb.toDataURL('image/png'),
    summary:'Leiterregal · '+count+' Rahmen · '+shelfCount+
     (shelfCount===1?' Fachboden · ':' Fachböden · ')+size(result.dimensions)+' (B × H × T)'});
   saveStatus.textContent='Baugruppe gespeichert.';
  }catch(error){saveStatus.textContent='Speichern: '+error.message;}
  finally{busy=false;keep.disabled=!latest;}
 },'primary');

 const drawing=el('details',{class:'card'},[el('summary',{text:'Werkzeichnung'})]);
 const drawingOutput=el('div'),drawingStatus=el('p',{class:'hint',role:'status'});
 const title=()=>name.value.trim()||'Neues Leiterregal';
 let downloading=false;
 const downloadDrawing=button('Werkzeichnung als PDF laden',async()=>{
  if(!latest?.cuts.length||downloading)return;
  downloading=true;downloadDrawing.disabled=true;
  const filename=title();
  try{
   drawingStatus.textContent='PDF wird erstellt …';
   await download(ladderDrawingPages(latest,frames,filename),filename);
   drawingStatus.textContent='';
  }catch(error){drawingStatus.textContent=error.message;}
  finally{downloading=false;downloadDrawing.disabled=!latest?.cuts.length;}
 },'secondary');
 drawing.append(downloadDrawing,drawingStatus,drawingOutput);
 drawing.ontoggle=renderDrawing;
 name.addEventListener('change',renderDrawing);
 function renderDrawing(){
  drawingOutput.replaceChildren();
  downloadDrawing.disabled=downloading||!latest?.cuts.length;
  if(!drawing.open)return;
  if(!latest?.cuts.length){
   drawingOutput.append(el('p',{class:'hint',text:'Füge einen Fachboden mit gültigen Auflagern hinzu.'}));
   return;
  }
  for(const [index,page] of ladderDrawingPages(latest,frames,title()).entries()){
   const image=el('img',{src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(page),
    alt:'Werkzeichnung · Blatt '+(index+1),loading:'lazy',width:'1123',height:'794'});
   image.style.cssText='display:block;width:100%;height:auto;margin-top:12px;border:1px solid #d6d6d0;';
   drawingOutput.append(image);
  }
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
    button('Rahmen duplizieren',()=>{
     draft.frames.splice(index+1,0,{...structuredClone(unit),id:crypto.randomUUID(),gap:index?unit.gap:500});
     update();
     frameRows.children[index+1].querySelector('input').focus();
    },'secondary small'),
    button('Rahmen entfernen',()=>{
     if(draft.shelves.some(s=>s.left===unit.id||s.right===unit.id)){
      status.textContent='Wähle für den Fachboden zuerst einen anderen Auflagerrahmen oder entferne den Fachboden.';
      return;
     }
     draft.frames.splice(index,1);
     update();
    })
   ];
   return el('div',{class:'card'},[el('h3',{text:(index+1)+'. '+unit.title}),
    ...(index?[field('Lichter Abstand zum linken Rahmen (mm)',numeric(unit.gap,0,value=>{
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
     preview();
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
   level.onchange=()=>{shelf.height=level.value===''?null:Number(level.value);preview();};
   const thickness=numeric(shelf.thickness,0,value=>{shelf.thickness=value;preview();});
   const material=el('input',{type:'text',value:shelf.material});
   material.oninput=()=>{shelf.material=material.value;preview();};
   return el('div',{class:'card'},[el('h3',{text:'Fachboden '+(index+1)}),el('div',{class:'kc-project-grid'},[
    endpoint('left','Linker Auflagerrahmen'),endpoint('right','Rechter Auflagerrahmen'),field('Auflagehöhe ab Fußboden (mm)',level),
    field('Fachbodendicke (mm)',thickness),field('Werkstoff',material)
   ]),button('Fachboden entfernen',()=>{draft.shelves.splice(index,1);drawShelves();preview();})]);
  }));
 }
 function refreshFrames(){
  try{frames=ladderFrames(draft.frames);}
  catch(error){
   frames=[];latest=null;keep.disabled=true;addShelf.disabled=true;output.replaceChildren();
   status.textContent=error.message;renderDrawing();
   return;
  }
  clearanceControls.hidden=!frames.length;
  const firstClearance=frames[0]?.bottomClearance;
  clearance.value=frames.length&&frames.every(frame=>frame.bottomClearance===firstClearance)?firstClearance:'';
  addShelf.disabled=frames.length<2;
  drawShelves();
  preview();
 }
 function preview(){
  latest=null;keep.disabled=true;output.replaceChildren();status.textContent='';saveStatus.textContent='';
  try{
   const result=ladderAssembly(frames,draft.shelves);
   const canvas=el('canvas',{'aria-label':'Räumliche Gesamtansicht des Leiterregals'});
   canvas.style.cssText='max-width:100%;height:auto;';
   paintAssembly(canvas,result,800,400,'axonometric');
   output.append(el('div',{class:'card'},[el('h2',{text:'Gesamtansicht'}),
    el('p',{text:'Gesamtmaß · '+size(result.dimensions)+' (B × H × T)'}),canvas]));
   const list=el('details',{class:'card',open:''},[el('summary',{text:'Gemeinsame Zuschnittliste'})]);
   const cuts=[...frames.flatMap(frame=>frame.cuts),...result.cuts];
   list.append(groupedCutList(groupCuts(cuts.map(cut=>({
    ...cut,dimensions:[cut.length,cut.width,cut.thickness]
   })))));
   const details=el('details',{},[el('summary',{text:'Zuordnung je Rahmen und Fachboden'})]);
   function appendCuts(title,cuts){
    details.append(el('h3',{text:title}),el('ul',{},cuts.map(p=>el('li',{text:p.quantity+' × '+p.name+' · '+
     size([p.length,p.width,p.thickness])+' · '+p.material+(p.height===undefined?'':' · Auflagehöhe '+de(p.height)+' mm')},
     p.notches?[el('ul',{},[
      el('li',{text:'Auflagertiefe links '+de(p.leftBearing)+' mm, rechts '+de(p.rightBearing)+' mm'}),
      ...p.notches.map(n=>el('li',{text:'Je eine Ausklinkung vorne und hinten · '+size([n.length,n.depth])+
       ' (entlang der Brettlänge × Tiefe) · Beginn '+de(n.position)+' mm ab linkem Brettende'}))
     ])]:[]))));
   }
   for(const [i,frame] of frames.entries())appendCuts((i+1)+'. '+frame.title,frame.cuts);
   if(result.cuts.length)appendCuts('Fachböden',result.cuts);
   list.append(details);
   output.append(list);
   latest=result;keep.disabled=busy;
  }catch(error){status.textContent=error.message;}
  renderDrawing();
 }
 root.replaceChildren(el('h1',{text:'Leiterregal zusammenstellen'}),field('Name der Baugruppe',name),
  el('div',{class:'card'},[el('h2',{text:'Rahmen'}),field('Rahmen aus „Meine Projekte“',source),add,
   el('p',{class:'hint',text:eligible.length?'Die Rahmen stehen mit ihrer Vorderkante bündig. Gemessen wird der lichte Abstand zwischen ihnen.':
    'Speichere zuerst einen vollständig bemaßten offenen Rahmen unter „Meine Projekte“.'}),clearanceControls,frameRows]),
  el('div',{class:'card'},[el('h2',{text:'Fachböden'}),addShelf,
   el('p',{class:'hint',text:'Fachböden springen vorne und hinten je 10 mm zurück. An den Endauflagen reicht der Boden bis zur halben Sprossendicke abzüglich 2 mm. Die App berechnet die Ausklinkungen an den Pfosten.'}),shelfRows]),
  status,keep,saveStatus,drawing,output);
 update();
}
