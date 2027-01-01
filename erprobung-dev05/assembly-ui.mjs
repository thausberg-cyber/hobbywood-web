import {checkedMountingFeet,feetEditor,mountingFeetSheet} from './mounting-feet.mjs?v=fusszuordnung';
import {workshopElement as el} from './workshop-shell.mjs?v=seitenlayout-1';
import {assemblyWorkspace} from './assembly-workspace.mjs?v=blattkopf-stand';
import {cabinetAssemblyDrawingPages} from './core/cabinet-assembly-drawing.mjs?v=blenden-1';
import {cabinetAssembly,suggestedHangingAnchor,assemblyDefaults,cabinetPlinthDefaults,worktopDefaults} from './core/cabinet-assembly.mjs?v=blenden-1';
import {applyAssemblyBulkEdit} from './core/assembly-bulk-edit.mjs?v=bauhaus-dekore';
import {render} from './core/renderer.mjs?v=bauhaus-dekore';
import {bauhausDecorOptions} from './core/preview-decor.mjs?v=bauhaus-dekore';

const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:3});
const size=values=>values.map(de).join(' × ')+' mm';

const dimensionText=cut=>cut.dimensions?size(cut.dimensions)+(cut.material?' · Träger: '+cut.material:'')+(cut.decor?' · Oberfläche: '+cut.decor:''):
 'Plattenkernmaß offen · Belagstärke: '+cut.pendingEdges.join(', ');
export function groupedCutList(cuts){
 return el('ul',{},cuts.map(cut=>el('li',{},[
    el('strong',{text:cut.quantity+' × '+dimensionText(cut)}),
    el('div',{class:'hint',text:cut.names.map(([name,quantity])=>quantity+' × '+name).join(' · ')})
   ])));
}

export function paintAssembly(canvas,result,width,height,view='cabinetFront'){
 canvas.width=width;canvas.height=height;
 const image=render(result,{width,height,view});
 canvas.getContext('2d').putImageData(new ImageData(image.pixels,width,height),0,0);
}

export function mountAssembly(root,{project,sources,confirmCabinet,mountCabinet,cabinetEdgeList,feetPresets,save,download,formatSheets=(pages)=>pages,back,savedImage}){
 const draft=structuredClone(project.assembly??assemblyDefaults);
 for(const unit of draft.units)unit.id??=crypto.randomUUID();
 for(const unit of draft.units)if(unit.input.cabinetKind==='hanging'&&!unit.aboveUnitId)
  unit.aboveUnitId=suggestedHangingAnchor(draft.units);
 const name=el('input',{type:'text'});
 const title=()=>name.value.trim()||'Neue Baugruppe';
 name.value=project.title||'';
 const source=el('select',{'aria-label':'Gespeicherter Korpus'});
 for(const p of sources)source.append(el('option',{value:p.id,text:(p.customTitle||p.title)+' · '+size([p.classicalCabinet.input.width,p.classicalCabinet.input.height,p.classicalCabinet.input.depth])}));
 const add=el('button',{class:'secondary',type:'button',text:'Korpus hinzufügen'});
 const rows=el('div'),quickEdit=el('div',{class:'card'}),attachmentBox=el('div',{class:'card'},[el('h2',{text:'Gemeinsame Anbauteile'})]);
 const projectPane=el('div'),materialPane=el('div');
 const summary=el('p',{class:'kc-summary'});
 const editor=el('div',{hidden:''}),saveStatus=el('p',{class:'hint',role:'status'});
 const status=el('div',{class:'notice',role:'status'}),keep=el('button',{class:'primary',type:'button',text:'Baugruppe speichern'});
 const field=(label,control)=>el('label',{class:'field',text:label},[control]);
 const number=(value,label,onInput)=>{
  const input=el('input',{type:'number',step:'any',min:'0','aria-label':label});
  input.value=value;
  input.oninput=()=>{onInput(input.valueAsNumber);preview();};
  return input;
 };
 let latest=null,busy=false;
 add.disabled=!sources.length;
 add.onclick=()=>{
  const p=sources.find(p=>p.id===source.value);
  if(!p)return;
  const unit={id:crypto.randomUUID(),title:p.customTitle||p.title||'Korpus',revision:p.classicalCabinet.revision,
   input:structuredClone(p.classicalCabinet.input),gap:0,
   ...(p.mountingFeet?{mountingFeet:structuredClone(p.mountingFeet)}:{})};
  draft.units.push(unit);
  if(unit.input.cabinetKind==='hanging')unit.aboveUnitId=suggestedHangingAnchor(draft.units);
  drawRows();preview();
 };
 function rowsButton(label,action){
  const button=el('button',{class:'ghost small',type:'button',text:label});
  button.onclick=()=>{action();drawRows();preview();};
  return button;
 }
 function editUnit(unit,i){
  if(busy)return;
  workspace.edit(true);
  const panel=el('div'),heading=el('h2',{text:'Korpus '+(i+1)+' · '+unit.title});
  editor.replaceChildren(heading,panel);
  function close(){
   workspace.edit(false);editor.replaceChildren();
   drawRows();preview();
   rows.children[i]?.querySelector('button')?.focus();
  }
  mountCabinet(panel,{
   formatSheets:(pages,name)=>formatSheets(pages,name),
   load:()=>({input:structuredClone(unit.input),revision:unit.revision,title:unit.title}),
   initial:'project',backLabel:'Zurück zur Baugruppe',back:close,active:()=>!editor.hidden&&panel.isConnected,
   save:async state=>{
    unit.input=state.input;unit.revision=state.revision;
    if(unit.input.cabinetKind==='hanging')unit.aboveUnitId??=suggestedHangingAnchor(draft.units);
    else delete unit.aboveUnitId;
    close();
    if(latest)status.textContent='Korpus '+(i+1)+' übernommen. Speichere die Baugruppe, um die Änderungen zu behalten.';
   }
  });
  heading.scrollIntoView({block:'start'});
 }
 function drawRows(){
  quickEdit.hidden=!draft.units.length;
  quickEdit.replaceChildren(el('h2',{text:'Einzelne Schränke bearbeiten'}),
   el('div',{class:'miniActions'},draft.units.map((unit,i)=>{
    const button=el('button',{class:'secondary small',type:'button',text:(i+1)+'. '+unit.title+' bearbeiten'});
    button.onclick=()=>editUnit(unit,i);
    return button;
   })));
  rows.replaceChildren(...draft.units.map((unit,i)=>{
   const move=direction=>{
    const j=i+direction;
    [draft.units[i],draft.units[j]]=[draft.units[j],draft.units[i]];
   };
   const earlier=rowsButton('Nach links',()=>move(-1)),later=rowsButton('Nach rechts',()=>move(1));
   earlier.disabled=i===0;later.disabled=i===draft.units.length-1;
   const duplicate=el('button',{class:'secondary small',type:'button',text:'Korpus duplizieren'});
   duplicate.onclick=()=>{
    const copy={...structuredClone(unit),id:crypto.randomUUID(),gap:0};
    if(copy.input.cabinetKind==='hanging')delete copy.aboveUnitId;
    draft.units.splice(i+1,0,copy);
    if(copy.input.cabinetKind==='hanging')copy.aboveUnitId=suggestedHangingAnchor(draft.units);
    drawRows();preview();
    rows.children[i+1]?.querySelector('input[type="number"]')?.focus();
    if(latest)status.textContent=unit.title+' als Korpus '+(i+2)+' eingefügt. Speichere die Baugruppe, um die Kopie zu behalten.';
   };
   const edit=el('button',{class:'secondary small',type:'button',text:'Korpus bearbeiten','aria-label':'Korpus '+(i+1)+' bearbeiten'});
   edit.onclick=()=>editUnit(unit,i);
   const controls=[edit,duplicate,...(unit.aboveUnitId?[]:[earlier,later]),rowsButton('Entfernen',()=>{
    draft.units.splice(i,1);
    for(const other of draft.units)if(other.aboveUnitId===unit.id)delete other.aboveUnitId;
   })];
   const doorFields=[];
   if(unit.input.cabinetKind==='hanging'){
    const anchor=el('select',{'aria-label':'Position Hängeschrank '+(i+1)},[
     el('option',{value:'',text:'Eigene Spalte rechts'}),
     ...draft.units.filter(other=>other.id!==unit.id&&other.input.cabinetKind!=='hanging').map(other=>
      el('option',{value:other.id,text:'Über '+(draft.units.indexOf(other)+1)+'. '+other.title+' · links bündig'}))
    ]);
    anchor.value=unit.aboveUnitId??'';
    anchor.onchange=()=>{unit.aboveUnitId=anchor.value||null;drawRows();preview();};
    doorFields.push(field('Position des Hängeschranks',anchor),
     field('Montagehöhe · Oberkante Korpus ab fertigem Fußboden (mm)',
      number(unit.input.mountingHeight??'','Montagehöhe Korpus '+(i+1),n=>{unit.input.mountingHeight=n;})));
   }
   if(unit.input.door&&(unit.input.door.count??1)===1){
    const hinge=el('select',{'aria-label':'Türanschlag Korpus '+(i+1)},[
     el('option',{value:'left',text:'DIN links'}),el('option',{value:'right',text:'DIN rechts'})
    ]);
    hinge.value=unit.input.door.hingeSide??'left';
    hinge.onchange=()=>{
     unit.input.door={...unit.input.door,hingeSide:hinge.value};
     preview();
    };
    doorFields.push(field('Türanschlag',hinge));
   }
   return el('div',{class:'card'},[
    el('h3',{text:(i+1)+'. '+unit.title}),el('p',{class:'hint',text:'Projektstand '+unit.revision}),
    ...doorFields,
    ...(i&&!unit.aboveUnitId?[field('Freier Abstand nach linker Außenkante inkl. Blenden (mm)',number(unit.gap,'Abstand vor Korpus '+(i+1),n=>{unit.gap=n;}))]:[]),
    el('div',{class:'miniActions'},controls),
    ...(unit.mountingFeet||unit.input.cabinetKind!=='hanging'&&!unit.input.plinth?[
     feetEditor({current:unit.mountingFeet,body:unit.input,commonPlinth:!!draft.plinth,presets:feetPresets,
      save:async feet=>{
       if(busy||!draft.units.includes(unit))throw Error('Die Baugruppe wurde geändert. Öffne die Zuordnung erneut.');
       if(feet)unit.mountingFeet=feet;
       else delete unit.mountingFeet;
      },
      onSaved:()=>{drawRows();preview();saveStatus.textContent='Fußpositionen übernommen. Speichere die Baugruppe.';}
     })
    ]:[])
   ]);
  }));
  drawSections();
 }
 function attachment(key,label,defaults,fields){
  const checkbox=el('input',{type:'checkbox'}),controls=el('div',{class:'kc-project-grid'});
  const values={...defaults,...draft[key]};
  checkbox.checked=!!draft[key];controls.hidden=!checkbox.checked;
  checkbox.onchange=()=>{
   draft[key]=checkbox.checked?{...values}:null;
   if(key==='plinth')drawRows();
   controls.hidden=!checkbox.checked;
   preview();
  };
  for(const [id,title] of fields)controls.append(field(title,number(values[id],title,n=>{
   values[id]=n;if(draft[key])draft[key][id]=n;
  })));
  const material=el('input',{type:'text',placeholder:'Werkstoff des ersten Korpus'});
  material.value=values.material??'';
  material.oninput=()=>{values.material=material.value;if(draft[key])draft[key].material=material.value;preview();};
  controls.append(field('Werkstoff · '+label,material));
  attachmentBox.append(el('label',{class:'field'},[checkbox,' '+label]),controls);
  return {material,values};
 }
 const plinthControls=attachment('plinth','Durchgehender Sockel',cabinetPlinthDefaults,[['height','Sockelhöhe (mm)'],['inset','Umlaufender Rücksprung (mm)']]);
 const worktopMode=el('select',{'aria-label':'Arbeitsplatten'},[
  el('option',{value:'none',text:'Keine gemeinsame Arbeitsplatte'}),
  el('option',{value:'all',text:'Durchgehende Arbeitsplatte'}),
  el('option',{value:'sections',text:'Arbeitsplatten über Teilstrecken'})
 ]);
 worktopMode.value=draft.worktop?'all':draft.worktops?.length?'sections':'none';
 const fullValues={...worktopDefaults,...draft.worktop},sectionValues=draft.worktops??[];
 if(draft.worktop)draft.worktop=fullValues;
 const full=el('div',{class:'kc-project-grid'}),sections=el('div'),sectionRows=el('div');
 const addSection=el('button',{class:'secondary',type:'button',text:'Teilstrecke hinzufügen'});
 const plateFields=[['thickness','Plattendicke (mm)'],['left','Überstand links (mm)'],
  ['right','Überstand rechts (mm)'],['rear','Überstand hinten (mm)'],['front','Überstand vor der fertigen Front (mm)']];
 function fillPlateFields(node,values){
  for(const [key,label] of plateFields)node.append(field(label,number(values[key],label,value=>{values[key]=value;})));
  const material=el('input',{type:'text',placeholder:'Werkstoff des ersten Korpus'});
  material.value=values.material;
  material.oninput=()=>{values.material=material.value;preview();};
  node.append(field('Werkstoff der Arbeitsplatte',material));
  return material;
 }
 const fullMaterial=fillPlateFields(full,fullValues);
 function firstUncovered(){
  if(sectionValues.some(plate=>!plate.from||!plate.to))return null;
  const covered=new Set();
  for(const plate of sectionValues){
   const a=draft.units.findIndex(unit=>unit.id===plate.from),b=draft.units.findIndex(unit=>unit.id===plate.to);
   if(a<0||b<0)continue;
   for(let i=Math.min(a,b);i<=Math.max(a,b);i++)covered.add(i);
  }
  return draft.units.find((unit,i)=>unit.input.cabinetKind!=='hanging'&&!covered.has(i));
 }
 function addPlate(){
  const first=firstUncovered();
  if(!first)return;
  sectionValues.push({...worktopDefaults,from:'',to:''});
  drawSections();preview();
 }
 addSection.onclick=addPlate;
 sections.append(sectionRows,addSection);
 worktopMode.onchange=()=>{
  draft.worktop=worktopMode.value==='all'?fullValues:null;
  if(worktopMode.value==='sections'){
   draft.worktops=sectionValues;
   if(!sectionValues.length)addPlate();
  }else delete draft.worktops;
  drawSections();preview();
 };
 function drawSections(){
  full.hidden=worktopMode.value!=='all';
  sections.hidden=worktopMode.value!=='sections';
  if(sections.hidden)return;
  addSection.disabled=!firstUncovered();
  sectionRows.replaceChildren(...sectionValues.map((plate,index)=>{
   const a=draft.units.findIndex(unit=>unit.id===plate.from),b=draft.units.findIndex(unit=>unit.id===plate.to);
   if(a>=0&&b>=0&&a>b)[plate.from,plate.to]=[plate.to,plate.from];
   const grid=el('div',{class:'kc-project-grid'});
   for(const [key,label] of [['from','Erster stehender Korpus'],['to','Letzter stehender Korpus']]){
    const select=el('select',{'aria-label':'Arbeitsplatte '+(index+1)+' · '+label},[
     el('option',{value:'',text:'Korpus wählen'}),...draft.units.filter(unit=>unit.input.cabinetKind!=='hanging').map(unit=>el('option',{value:unit.id,text:(draft.units.indexOf(unit)+1)+'. '+unit.title}))
    ]);
    select.value=draft.units.some(unit=>unit.id===plate[key]&&unit.input.cabinetKind!=='hanging')?plate[key]:'';
    select.onchange=()=>{
     plate[key]=select.value;
     drawSections();preview();
     const current=sectionRows.children[index]?.querySelectorAll('select')[key==='from'?0:1];
     current?.focus();
    };
    grid.append(field(label,select));
   }
   fillPlateFields(grid,plate);
   const remove=el('button',{class:'ghost small',type:'button',text:'Teilstrecke entfernen'});
   remove.onclick=()=>{sectionValues.splice(index,1);drawSections();preview();};
   return el('div',{class:'card'},[el('h3',{text:'Arbeitsplatte '+(index+1)}),grid,remove]);
  }));
 }
 attachmentBox.append(field('Arbeitsplatten',worktopMode),full,sections);

 const bulkBox=el('details',{class:'card'},[el('summary',{text:'Baugruppe gemeinsam bearbeiten'}),
  el('p',{class:'hint',text:'Trägermaterial bezeichnet den Kern, Dekor/Beschichtung die sichtbare Oberfläche. Die Änderungen gelten nur für diese Baugruppe; die ursprünglichen Projekte bleiben unverändert. Leere Felder bleiben unverändert.'})]);
 const substrateInput=label=>el('input',{type:'text',placeholder:'Trägermaterial beibehalten, z. B. Spanplatte', 'aria-label':'Trägermaterial '+label});
 const bulkMaterial=substrateInput('Korpus');
 const bulkDoor=substrateInput('Drehtüren');
 const bulkDrawer=substrateInput('Schubkastenfrontdoppel');
 const bulkPlinth=substrateInput('Sockel');
 const bulkKind=el('select',{'aria-label':'Werkstoffgruppe für die gemeinsame Änderung'},[
  el('option',{value:'',text:'Werkstoffgruppe beibehalten'}),
  el('option',{value:'wood',text:'Massivholz'}),
  el('option',{value:'technicalWood',text:'Technisches Massivholz · Multiplex / Dreischichtplatte'}),
  el('option',{value:'panel',text:'Plattenwerkstoff · Spanplatte / MDF'})
 ]);
 const bulkHandles=el('select',{'aria-label':'Gemeinsame Griffart'},[
  el('option',{value:'keep',text:'Griffe unverändert'}),
  el('option',{value:'knob',text:'Knopfgriffe'}),
  el('option',{value:'pull',text:'Bügelgriffe'}),
  el('option',{value:'none',text:'Ohne Griffe'})
 ]);
 const bulkWorktop=substrateInput('Arbeitsplatten');
 const decorChoices=[
  ['','Beschichtung beibehalten'],['raw','Roh / unbehandelt'],['uLight','Weißes U-Dekor'],['oak','Eiche'],['dark','Dunkles Dekor'],['sage','Salbeigrün']
 ];
 const groupOptions=(group,label)=>el('optgroup',{label},bauhausDecorOptions.filter(option=>option[3]===group)
  .map(([value,text])=>el('option',{value,text})));
 const decorSelect=(label,plate=false)=>el('select',{'aria-label':label},[
  ...(plate?[['','Beschichtung beibehalten'],['raw','Roh / unbehandelt'],['stone','Steindekor'],['concrete','Beton'],['terrazzo','Terrazzo'],['slate','Schiefer']]:decorChoices)
   .map(([value,text])=>el('option',{value,text})),
  groupOptions('uni','Uni-Dekore · BAUHAUS-Beispiele'),groupOptions('wood','Holzdekore · BAUHAUS-Beispiele')
 ]);
 const bulkDecor=decorSelect('Schematisches Korpusdekor');
 const bulkDoorDecor=decorSelect('Schematisches Türdekor');
 const bulkDrawerDecor=decorSelect('Schematisches Schubkastenfrontdekor');
 const bulkPlinthDecor=decorSelect('Schematisches Sockeldekor');
 const bulkPlateDecor=decorSelect('Schematisches Arbeitsplattendekor',true);
 const bulkApply=el('button',{class:'secondary',type:'button',text:'Änderungen in Baugruppe übernehmen'});
 const bulkStatus=el('p',{class:'hint',role:'status'});
 const partFields=(name,...controls)=>el('section',{style:'border-top:1px solid #dfe3dd;padding-top:1rem;margin-top:1rem'},[
  el('h3',{text:name}),el('div',{class:'kc-project-grid'},controls.map(([label,control])=>field(label,control)))
 ]);
 bulkBox.append(
  partFields('Korpus',['Trägermaterial',bulkMaterial],['Werkstoffgruppe',bulkKind],['Dekor / Beschichtung',bulkDecor]),
  partFields('Drehtüren',['Trägermaterial',bulkDoor],['Dekor / Beschichtung',bulkDoorDecor]),
  partFields('Schubkastenfrontdoppel',['Trägermaterial',bulkDrawer],['Dekor / Beschichtung',bulkDrawerDecor]),
  partFields('Sockel',['Trägermaterial',bulkPlinth],['Dekor / Beschichtung',bulkPlinthDecor]),
  partFields('Arbeitsplatte',['Trägermaterial',bulkWorktop],['Dekor / Beschichtung',bulkPlateDecor]),
  partFields('Griffe',['Griffart der vorhandenen Fronten',bulkHandles]),bulkApply,bulkStatus);
 bulkApply.onclick=()=>{
  try{
   const {assembly:changed,affected}=applyAssemblyBulkEdit(draft,{
    material:bulkMaterial.value,materialKind:bulkKind.value,
    handleType:bulkHandles.value,worktopMaterial:bulkWorktop.value,decor:bulkDecor.value,worktopDecor:bulkPlateDecor.value,
    doorMaterial:bulkDoor.value,doorDecor:bulkDoorDecor.value,drawerMaterial:bulkDrawer.value,drawerDecor:bulkDrawerDecor.value,
    plinthMaterial:bulkPlinth.value,plinthDecor:bulkPlinthDecor.value
   });
   cabinetAssembly(changed,confirmCabinet);
   draft.units.forEach((unit,i)=>{unit.input=changed.units[i].input;});
   if(draft.plinth&&changed.plinth){draft.plinth.material=changed.plinth.material;draft.plinth.previewDecor=changed.plinth.previewDecor;plinthControls.values.material=changed.plinth.material;plinthControls.values.previewDecor=changed.plinth.previewDecor;plinthControls.material.value=changed.plinth.material??'';}
   if(draft.worktop&&changed.worktop){draft.worktop.material=changed.worktop.material;draft.worktop.previewDecor=changed.worktop.previewDecor;fullValues.material=changed.worktop.material;fullValues.previewDecor=changed.worktop.previewDecor;fullMaterial.value=changed.worktop.material;}
   for(const [i,plate] of (draft.worktops??[]).entries()){plate.material=changed.worktops[i].material;plate.previewDecor=changed.worktops[i].previewDecor;}
   drawRows();preview();
   bulkStatus.textContent=affected.units+' Korpusse in der Baugruppe geändert'+(affected.plates?' · '+affected.plates+' Arbeitsplatte'+(affected.plates===1?'':'n'):'')+'. Bitte die Baugruppe speichern.';
   for(const input of [bulkMaterial,bulkKind,bulkDoor,bulkDrawer,bulkPlinth,bulkWorktop,bulkDecor,bulkDoorDecor,bulkDrawerDecor,bulkPlinthDecor,bulkPlateDecor])input.value='';
   bulkHandles.value='keep';
  }catch(error){bulkStatus.textContent=error.message;}
 };

 function updateSummary(){
  summary.textContent=latest?size([latest.extentWidth,latest.height,latest.extentDepth])+' (B × H × T)':'';
  workspace.updateTitle();
 }
 name.oninput=updateSummary;
 function preview(){
  latest=null;materialPane.replaceChildren();keep.disabled=busy;saveStatus.textContent='';
  let canvas;
  try{
   const result=cabinetAssembly(draft,confirmCabinet);
   canvas=el('canvas',{'aria-label':'Räumliche Gesamtansicht der Schrankzeile'});
   canvas.style.cssText='max-width:100%;height:auto;';
   paintAssembly(canvas,result,800,400);
   const list=el('details',{class:'card',open:''},[el('summary',{text:'Gemeinsame Zuschnittliste · Plattenkernmaße'})]);
   list.append(groupedCutList(result.groupedCuts));
   const pending=result.modules.flatMap(module=>module.cuts.filter(cut=>!cut.dimensions).map(cut=>
    el('li',{text:module.title+' · '+cut.name+' · '+dimensionText(cut)})));
   if(pending.length)list.append(el('h3',{text:'Zuschnittmaße noch offen'}),el('ul',{},pending));
   const details=el('details',{},[el('summary',{text:'Zuordnung je Korpus und Anbauteil'})]);
   const appendCuts=(title,cuts)=>details.append(el('h3',{text:title}),
    el('ul',{},cuts.map(cut=>el('li',{text:(cut.quantity??1)+' × '+cut.name+' · '+dimensionText(cut)}))));
   result.modules.forEach((module,i)=>appendCuts((i+1)+'. '+module.title,module.cuts));
   if(result.cuts.length)appendCuts('Gemeinsame Anbauteile',result.cuts);
   list.append(details);
   materialPane.append(list);
   if(result.modules.some(module=>module.edgeBanding.length)){
    const edges=el('details',{class:'card'},[el('summary',{text:'Kantenbelag je Korpus'})]);
    result.modules.forEach((module,i)=>{
     if(module.edgeBanding.length)edges.append(el('h3',{text:(i+1)+'. '+module.title}),cabinetEdgeList(module.edgeBanding));
    });
    materialPane.append(edges);
   }
   const footIssues=[];
   result.footDrawings=[];
   for(const [i,unit] of draft.units.entries()){
    if(!unit.mountingFeet)continue;
    const caption='Korpus '+(i+1)+' · '+unit.title;
    try{
     const feet=checkedMountingFeet(unit.mountingFeet,unit.input,!!draft.plinth);
     result.footDrawings.push({feet,body:unit.input,caption,id:unit.id});
    }catch(error){footIssues.push(caption+' · Zukauffüße: '+error.message);}
   }
   result.footIssue=footIssues.join(' ');
   status.textContent=result.footIssue||(draft.worktops?.length?'Die gemeinsame Platte ersetzt Einzelplatten nur im gewählten Bereich.':
    draft.worktop||draft.plinth?'Die gemeinsamen Anbauteile ersetzen die jeweiligen Einzelteile.':'');
   latest=result;keep.disabled=busy;
  }catch(error){status.textContent=error.message;}
  updateSummary();
  workspace.refresh(latest,canvas,'cabinetFront');
 }
 async function persist(arrangement){
  if(busy)throw Error('Die Baugruppe wird gerade gespeichert.');
  const savedTitle=title(),snapshot=structuredClone(draft),result=latest;
  busy=true;keep.disabled=true;
  try{
   let thumbnail=null;
   if(result){
    try{
     const thumb=document.createElement('canvas');
     paintAssembly(thumb,result,360,260);
     thumbnail=thumb.toDataURL('image/png');
    }catch(error){status.textContent='Statusbild: '+error.message;}
   }
   await save({title:savedTitle,assembly:snapshot,thumbnail,arrangement,
    summary:result?result.modules.length+' Korpusse · '+size([result.extentWidth,result.height,result.extentDepth])+' (B × H × T)':
     snapshot.units.length+' Korpusse · Entwurf mit offenen Eingaben'});
   workspace.updateTitle();
   saveStatus.textContent=result?'Baugruppe gespeichert.':'Baugruppe als Entwurf gespeichert. Offene Eingaben bleiben erhalten.';
  }finally{busy=false;keep.disabled=false;}
 }
 keep.onclick=async()=>{
  try{await persist(workspace.arrangement());}
  catch(error){saveStatus.textContent='Speichern: '+error.message;}
 };
 projectPane.append(quickEdit,
  el('div',{class:'card'},[el('h2',{text:'Korpusse'}),field('Korpus aus „Meine Projekte“',source),add,
   ...(!sources.length?[el('p',{class:'hint',text:'Speichere zuerst einen klassischen Korpus unter „Meine Projekte“. Daten bereits gespeicherter Korpusse werden als Projektstand übernommen.'})]:
    [el('p',{class:'hint',text:'Stehende Korpusse werden an der fertigen Vorderkante ausgerichtet. Seitenblenden werden bei der Breite mitgerechnet; der freie Abstand kommt zusätzlich hinzu. Hängeschränke hängen mit ihrer Rückseite an der Wand und können über einem stehenden Korpus an der linken Korpuskante ausgerichtet werden.'})]),rows]),
  attachmentBox,bulkBox);
 const workspace=assemblyWorkspace(root,{
  type:'Schrankzeile',title,summary,status,saveStatus,keep,back,projectPane,materialPane,projectName:field('Titel',name),
  drawingPages:(result,heading)=>{
   if(result.footIssue)throw Error(result.footIssue);
   return [...cabinetAssemblyDrawingPages(result,heading),
    ...result.footDrawings.map(({feet,body,caption,id})=>mountingFeetSheet(feet,body,{title:heading,caption,id}))];
  },formatSheets,drawingStand:()=>JSON.stringify(draft)===JSON.stringify(project.assembly)?project.assemblyRevision:null,
  arrangementSignature:()=>JSON.stringify(draft),
  loadArrangement:()=>project.assemblySheetArrangement,saveArrangement:persist,download,editor,savedImage
 });
 drawRows();preview();
}
