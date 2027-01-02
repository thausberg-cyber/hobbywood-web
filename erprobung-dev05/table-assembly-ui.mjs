import {workshopElement as el} from './workshop-shell.mjs?v=detailschritt';
import {assemblyWorkspace,paintAssembly} from './assembly-workspace.mjs?v=kompakte-werkzeichnung';
import {tableAssemblyModel,tableAssemblyPages,tableCutSize,tableFixingMethods,tableFixingTypes,
 tableFixingPointId,tableSlideDirections,tableFixingReferences,groupedTableCuts} from './core/table-assembly.mjs?v=schnittunterbrechung';
import {tableHardwareArticle,tableHardwareSuggestions,mergeTableHardwarePurchases} from './core/table-hardware.mjs?v=tisch-montage';
export {mergeTableHardwarePurchases};
import {tableArrangementWithoutCuts} from './core/table-drawing-arrangement.mjs';

const mm=value=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:2,useGrouping:false}).format(value);

export function mountTableAssembly(root,{project,tops,bases,resolveTop,resolveBase,save,download,formatSheets,back,savedImage}){
 const draft=structuredClone(project.assembly??{kind:'table',top:null,base:null,placement:'center',left:'',front:''});
 const oldAssembly=project.assembly;
 const oldCutSheets=oldAssembly?.top&&oldAssembly?.base?
  Math.ceil(groupedTableCuts(oldAssembly.top,oldAssembly.base).length/23):0;
 const name=el('input',{type:'text',value:project.title||''}),title=()=>name.value.trim()||'Neuer Tisch';
 const label=(title,control)=>{
  control.setAttribute('aria-label',title);
  return el('label',{class:'field'},[el('span',{text:title}),control]);
 };
 const option=(value,text)=>el('option',{value,text});
 const projectPane=el('div'),materials=el('div',{class:'card'}),purchases=el('div',{class:'card'});
 const summary=el('p',{class:'kc-summary'}),status=el('div',{class:'notice',role:'status'});
 const feedback=el('p',{class:'hint',role:'status'});
 const keep=el('button',{class:'primary',type:'button',text:'Tisch speichern'});
 const placement=el('select',{},[option('center','Mittig'),option('manual','Überstände vorgeben')]);
 placement.value=draft.placement;
 const left=el('input',{type:'text',inputmode:'decimal',value:draft.left}),front=el('input',{type:'text',inputmode:'decimal',value:draft.front});
 const offsets=el('div',{class:'kc-project-grid'},[label('Überstand links (mm)',left),label('Überstand vorn (mm)',front)]);
 const overhangs=el('p',{class:'hint',role:'status'});
 const sources=el('div',{class:'kc-project-grid'});
 let canvas=null,result=null,busy=false,pending=0;

 function sourceField(key,labelText,choices,resolve){
  const existing=draft[key];
  const info=el('p',{class:'hint',role:'status'});
  const updateInfo=()=>{
   const source=draft[key];
   if(!source){info.textContent=choices.length?'':key==='top'?'Speichere zuerst eine rechteckige Tischplatte unter „Meine Projekte“.':'Speichere zuerst ein Untergestell unter „Meine Projekte“.';return;}
   const {outside}=source.geometry;
   const measures=[outside.right-outside.left,outside.front-outside.rear,outside.top-outside.floor];
   info.textContent=measures.map(mm).join(' × ')+' mm (B × T × H)'+(source.revision?' · Stand '+source.revision:'');
  };
  updateInfo();
  const control=el('select',{},[option('','Projekt wählen'),...choices.map(item=>option(item.id,item.title))]);
  if(existing&&!choices.some(item=>item.id===existing.id))control.append(option(existing.id,existing.title+' · gespeicherter Stand'));
  control.value=existing?.id??'';
  control.onchange=async()=>{
   const selection=control.value,previous=draft[key];
   if(!selection){draft[key]=null;updateInfo();if(key==='base')drawPoints();refresh();return;}
   const source=choices.find(item=>item.id===selection);
   if(!source)return;
   pending++;
   control.disabled=true;
   info.textContent='Projekt wird geladen …';
   refresh();
   try{draft[key]=await resolve(source);updateInfo();if(key==='base')drawPoints();}
   catch(error){control.value=previous?.id??'';info.textContent=error.message;}
   finally{control.disabled=false;pending--;refresh();}
  };
  return el('div',{},[label(labelText,control),info]);
 }

 const method=el('select',{},[option('','Offen'),...Object.entries(tableFixingMethods).map(([key,title])=>option(key,title))]);
 method.value=draft.fixing?.method??'';
 const detail=el('input',{type:'text',maxlength:'100',value:draft.fixing?.detail??''});
 const pointFields=el('div'),catalogue=el('div',{class:'card'}),fixingStatus=el('p',{class:'hint',role:'status'});
 const pattern=draft.fixing?.pattern??{reference:'',inset:'',along:'',
  front:{type:'open',direction:''},rear:{type:'open',direction:''}};
 const oldPoints=draft.fixing?.points??[],oldPairs=draft.fixing?.pairs??[];
 const previousPoints=el('details',{},[el('summary',{text:'Frühere Befestigungsmaße'}),
  el('p',{class:'hint',text:'Übernimm die passenden Werte als gemeinsame Abstände für alle vier Punkte.'}),
  el('ul',{},[
   ...oldPoints.map((point,index)=>el('li',{text:tableFixingPointId(point.type,index)+' · X ab links '+point.x+' mm · Y ab vorn '+point.y+' mm'})),
   ...oldPairs.map((point,index)=>el('li',{text:tableFixingPointId(point.type,index)+' · '+
    ({wanges:'Wangen',aprons:'Querzargen',feetFront:'Vordere Füße',feetRear:'Hintere Füße',plinth:'Sockel'}[point.reference]??'Gestell')+
    ' · nach innen '+point.inset+' mm · längs '+point.along+' mm'}))
  ])]);
 previousPoints.hidden=!(oldPoints.length||oldPairs.length);
 const fixingFields=el('div',{},[label('Befestigung oder Beschlag näher angeben',detail),previousPoints,pointFields,catalogue]);
 method.onchange=()=>{
  draft.fixing??={detail:''};
  draft.fixing.method=method.value;
  refresh();
 };
 detail.oninput=()=>{draft.fixing.detail=detail.value;refresh();};
 function drawPoints(){
  const references=tableFixingReferences(draft.base),keys=Object.keys(references);
  const reference=el('select',{},[option('','Bezug wählen'),
   ...Object.entries(references).map(([key,value])=>option(key,value.label))]);
  reference.value=pattern.reference||keys[0]||'';
  const commitPattern=()=>{
   pattern.reference=reference.value;
   draft.fixing.pattern=pattern;
   refresh();
  };
  const labels=el('p',{class:'hint'});
  const input=(axis,caption)=>{
   const node=el('input',{type:'text',inputmode:'decimal',value:pattern[axis]});
   node.disabled=!keys.length;
   node.oninput=()=>{pattern[axis]=node.value;commitPattern();};
   return label(caption,node);
  };
  const acrossField=input('inset','Abstand A (mm)'),alongField=input('along','Abstand B (mm)');
  const describeReference=()=>{
   const ref=references[reference.value];
   for(const [field,caption] of [[acrossField,ref?'A ab '+ref.across+' (mm)':'Abstand A (mm)'],
    [alongField,ref?'B ab '+ref.along+' (mm)':'Abstand B (mm)']]){
    field.firstElementChild.textContent=caption;
    field.lastElementChild.setAttribute('aria-label',caption);
   }
   labels.textContent=ref?'Beide Abstände zur Tischmitte messen. Die App spiegelt die Lage nach rechts und hinten.':
    'Wähle die Bezugskanten am Untergestell.';
  };
  reference.onchange=()=>{describeReference();commitPattern();};
  const treatments=[['front','Vorderes Paar'],['rear','Hinteres Paar']].map(([key,caption])=>{
   const point=pattern[key];
   const type=el('select',{},Object.entries(tableFixingTypes).map(([key,name])=>option(key,name)));
   const direction=el('select',{},[option('','Gleitrichtung wählen'),
    ...Object.entries(tableSlideDirections).map(([key,name])=>option(key,name))]);
   const directionField=label('Gleitrichtung',direction);
   type.value=point.type;
   direction.value=point.direction??'';
   directionField.hidden=point.type!=='sliding';
   type.onchange=()=>{point.type=type.value;directionField.hidden=point.type!=='sliding';commitPattern();};
   direction.onchange=()=>{point.direction=direction.value;commitPattern();};
   return el('fieldset',{class:'card'},[el('legend',{text:caption}),label('Punktart',type),directionField]);
  });
  describeReference();
  pointFields.replaceChildren(
   label('Bezug am Untergestell',reference),labels,
   el('div',{class:'kc-project-grid'},[acrossField,alongField]),
   el('div',{class:'kc-project-grid'},treatments));
 }
 drawPoints();

 function drawCatalogue(){
  catalogue.hidden=method.value!=='hardware';
  if(catalogue.hidden)return;
  const selected=tableHardwareArticle(draft.fixing?.catalogId);
  const candidates=result.ok?tableHardwareSuggestions({fixing:result.fixing,plate:result.plate,top:draft.top}):[];
  const mountLink=item=>el('a',{text:'Montageblatt (PDF)',href:item.instructions,target:'_blank',rel:'noopener noreferrer'});
  const describe=item=>item.manufacturer+' · '+item.name+' · Art. '+item.article;
  const cards=candidates.filter(item=>item.id!==selected?.id).map(item=>{
   const choose=el('button',{class:'secondary small',type:'button',text:'Beschlag übernehmen',
    'aria-label':'Beschlag '+item.manufacturer+' '+item.article+' übernehmen'});
   choose.onclick=()=>{draft.fixing.catalogId=item.id;refresh();};
   return el('div',{class:'card'},[el('h4',{text:describe(item)}),el('p',{text:item.mounting}),
    el('p',{class:'hint',text:item.checks.join(' ')}),
    el('div',{class:'miniActions'},[el('a',{text:'Herstellerartikel',href:item.product,target:'_blank',rel:'noopener noreferrer'}),
     mountLink(item),choose])]);
  });
  const nodes=[el('h4',{text:'Katalogvorschläge für Gleitpunkte'})];
  if(selected){
   const valid=candidates.some(item=>item.id===selected.id);
   const clear=el('button',{class:'ghost small',type:'button',text:'Beschlag entfernen'});
   clear.onclick=()=>{delete draft.fixing.catalogId;refresh();};
   nodes.push(el('div',{class:'card'},[el('p',{text:'Übernommen · '+describe(selected)}),
    ...(valid?[]:[el('p',{class:'hint',text:'Für die aktuellen Angaben erneut anhand des Montageblatts prüfen.'})]),
    el('div',{class:'miniActions'},[mountLink(selected),clear])]));
  }
  if(!candidates.length)nodes.push(el('p',{class:'hint',text:!result.fixing||!result.fixing.points.some(point=>point.type==='sliding')?
   'Lege zuerst ein Gleitpunktpaar und seine Gleitrichtung fest.':
   'Für diese Bezugskanten oder Maße gibt es derzeit keinen passenden Katalogvorschlag.'}));
  catalogue.replaceChildren(...nodes,...cards);
 }

 function drawPurchases(){
  const parts=mergeTableHardwarePurchases(project.purchasedParts,draft.fixing);
  purchases.replaceChildren(el('h3',{text:'Zukaufteile'}),...parts.map(part=>el('div',{class:'card'},[
   el('strong',{text:part.item}),
   el('p',{text:[part.supplier,part.product&&'Art. '+part.product,part.quantity].filter(Boolean).join(' · ')}),
   ...(part.use?[el('p',{text:part.use})]:[]),
   ...(part.link&&/^https?:\/\//i.test(part.link)?[el('a',{text:part.source==='table-top-hardware'?'Montageblatt (PDF)':'Produktlink',
    href:part.link,target:'_blank',rel:'noopener noreferrer'})]:[])
  ])));
  if(!parts.length)purchases.append(el('p',{class:'hint',text:'Noch keine Zukaufteile ausgewählt.'}));
 }

 const topField=sourceField('top','Tischplatte aus „Meine Projekte“',tops,resolveTop);
 const baseField=sourceField('base','Untergestell aus „Meine Projekte“',bases,resolveBase);
 sources.append(topField,baseField);
 projectPane.append(el('div',{class:'card'},[el('h3',{text:'Tischplatte und Untergestell'}),sources,
  el('p',{class:'hint',text:'Beim Auswählen wird der jeweilige Projektstand in den Tisch übernommen.'})]),
  el('div',{class:'card'},[el('h3',{text:'Platte auf dem Untergestell ausrichten'}),
   label('Anordnung',placement),offsets,overhangs]),
  el('div',{class:'card'},[el('h3',{text:'Tischplatte befestigen'}),
   label('Befestigungsart',method),fixingFields,fixingStatus]));

 function refresh(){
  result=tableAssemblyModel(draft);
  offsets.hidden=draft.placement==='center';
  status.textContent=pending?'Projekt wird geladen …':result.ok?'Tisch zusammengestellt':result.issue;
  keep.disabled=busy||pending>0||!result.ok;
  summary.textContent=result.ok?result.dimensions.map(mm).join(' × ')+' mm (B × T × H)':'';
  overhangs.textContent=result.ok?'Überstand links '+mm(result.overhangs.left)+' mm · rechts '+mm(result.overhangs.right)+
   ' mm · vorn '+mm(result.overhangs.front)+' mm · hinten '+mm(result.overhangs.rear)+' mm':'';
  fixingFields.hidden=!method.value;
  fixingStatus.textContent=!method.value?'Befestigung offen.':result.fixing?
   'Vier Befestigungspunkte in der Unteransicht.':
   result.fixingIssue?result.issue:result.legacyFixing?'Die gemeinsamen Abstände A und B für die vier Punkte eingeben.':'';

  if(result.ok&&!pending){
   canvas=el('canvas',{width:480,height:300,'aria-label':'Räumliche Gesamtansicht des Tischs'});
   paintAssembly(canvas,result,480,300,'axonometric');
   materials.replaceChildren(el('h3',{text:'Zuschnittliste'}),
    ...['Tischplatte','Untergestell'].map(group=>el('section',{},[el('h4',{text:group}),el('ul',{},result.cuts
     .filter(row=>row.group===group).map(row=>el('li',{text:row.quantity+' × '+row.name+' · '+tableCutSize(row)+' mm · '+(row.material||'Werkstoff offen')})))])));
  }
  drawCatalogue();
  drawPurchases();
  workspace.updateTitle();
  workspace.refresh(result.ok&&!pending?result:null,canvas,'axonometric');
 }
 placement.onchange=()=>{
  if(placement.value==='manual'&&result?.ok){
   if(!draft.left)left.value=draft.left=mm(result.overhangs.left);
   if(!draft.front)front.value=draft.front=mm(result.overhangs.front);
  }
  draft.placement=placement.value;
  refresh();
 };
 for(const [key,control] of [['left',left],['front',front]])control.onchange=()=>{draft[key]=control.value;refresh();};
 name.oninput=()=>workspace.updateTitle();
 async function persist(arrangement){
  if(busy||pending||!result?.ok)throw Error('Die Tischbaugruppe ist noch nicht speicherbereit.');
  busy=true;
  keep.disabled=true;
  try{
   await save({title:title(),assembly:structuredClone(draft),arrangement:arrangement?{...arrangement,tableDrawingVersion:2}:null,thumbnail:canvas.toDataURL('image/png'),
    summary:'Tisch · '+result.dimensions.map(mm).join(' × ')+' mm'});
   feedback.textContent='Tisch gespeichert.';
   workspace.updateTitle();
  }finally{busy=false;keep.disabled=pending>0||!result?.ok;}
 }
 keep.onclick=async()=>{try{await persist(workspace.arrangement());}catch(error){feedback.textContent=error.message;}};
 const workspace=assemblyWorkspace(root,{
  type:'Tisch',tabs:[['project','Tisch zusammenstellen'],['drawing','Werkzeichnung'],['material','Zuschnittliste'],['purchase','Zukaufteile']],
  exitText:'Zurück zur Projektübersicht',emptyPreview:'Wähle die Tischplatte und das Untergestell für die Vorschau.',title,summary,status,saveStatus:feedback,keep,back,projectPane,materialPane:materials,purchasePane:purchases,projectName:label('Titel',name),
  drawingPages:tableAssemblyPages,formatSheets,
  drawingStand:()=>JSON.stringify(draft)===JSON.stringify(project.assembly)?project.assemblyRevision:null,
  arrangementSignature:()=>JSON.stringify(draft)+'|tisch-montage',
  loadArrangement:()=>tableArrangementWithoutCuts(project.assemblySheetArrangement,oldCutSheets),saveArrangement:persist,download,savedImage
 });
 refresh();
}
