import {workshopElement as el} from './workshop-shell.mjs?v=detailschritt';
import {assemblyWorkspace,paintAssembly} from './assembly-workspace.mjs?v=baugruppen-profile';
import {tableAssemblyModel,tableAssemblyPages,tableCutSize,tableFixingMethods,tableFixingTypes,
 tableFixingPointId,tableSlideDirections,tableFixingReferences} from './core/table-assembly.mjs?v=tisch-gestellbezug';

const mm=value=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:2,useGrouping:false}).format(value);

export function mountTableAssembly(root,{project,tops,bases,resolveTop,resolveBase,save,download,formatSheets,back,savedImage}){
 const draft=structuredClone(project.assembly??{kind:'table',top:null,base:null,placement:'center',left:'',front:''});
 const name=el('input',{type:'text',value:project.title||''}),title=()=>name.value.trim()||'Neuer Tisch';
 const label=(title,control)=>{
  control.setAttribute('aria-label',title);
  return el('label',{class:'field'},[el('span',{text:title}),control]);
 };
 const option=(value,text)=>el('option',{value,text});
 const projectPane=el('div'),materials=el('div',{class:'card'});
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
 const pointList=el('div'),fixingStatus=el('p',{class:'hint',role:'status'});
 const addPoint=el('button',{class:'secondary',type:'button',text:'Befestigungspaar hinzufügen'});
 const detailField=label('Befestigung oder Beschlag näher angeben',detail);
 const oldPoints=draft.fixing?.points??[];
 const previousPoints=el('details',{},[el('summary',{text:'Frühere Punkte mit Plattenbezug'}),
  el('p',{class:'hint',text:'Diese Werte bleiben zur Kontrolle erhalten. Lege für die Zeichnung neue Paare mit Gestellbezug an.'}),
  el('ul',{},oldPoints.map((point,index)=>el('li',{text:tableFixingPointId(point.type,index)+' · X ab links '+point.x+' mm · Y ab vorn '+point.y+' mm'})))]);
 previousPoints.hidden=!oldPoints.length;
 const fixingFields=el('div',{},[detailField,previousPoints,
  el('p',{class:'hint',text:'Je Paar einmal messen. Der Abstand nach innen beginnt an der Innenfläche. Den Längsabstand ab vorderem Ende messen, bei Füßen ab der inneren Querfläche zur Tischmitte.'}),
  pointList,addPoint]);
 method.onchange=()=>{
  draft.fixing??={pairs:[],detail:''};
  draft.fixing.method=method.value;
  refresh();
 };
 detail.oninput=()=>{draft.fixing.detail=detail.value;refresh();};
 addPoint.onclick=()=>{
  const keys=Object.keys(tableFixingReferences(draft.base));
  draft.fixing.pairs??=[];
  draft.fixing.pairs.push({type:'fixed',reference:keys.length===1?keys[0]:'',inset:'',along:'',direction:''});
  drawPoints();
  pointList.lastElementChild.querySelector('input').focus();
  refresh();
 };
 function drawPoints(){
  const references=tableFixingReferences(draft.base);
  addPoint.disabled=!Object.keys(references).length;
  pointList.replaceChildren(...(draft.fixing?.pairs??[]).map((point,index)=>{
   const title=el('legend');
   const type=el('select',{},Object.entries(tableFixingTypes).map(([key,name])=>option(key,name)));
   const reference=el('select',{},[option('','Bezug wählen'),
    ...Object.entries(references).map(([key,value])=>option(key,value.label))]);
   reference.value=point.reference;
   reference.onchange=()=>{point.reference=reference.value;refresh();};
   const direction=el('select',{},[option('','Gleitrichtung wählen'),
    ...Object.entries(tableSlideDirections).map(([key,name])=>option(key,name))]);
   const directionField=label('Gleitrichtung',direction);
   type.value=point.type;
   direction.value=point.direction??'';
   const updateType=()=>{
    title.textContent=tableFixingPointId(point.type,index)+' · '+tableFixingTypes[point.type];
    directionField.hidden=point.type!=='sliding';
   };
   type.onchange=()=>{point.type=type.value;updateType();refresh();};
   direction.onchange=()=>{point.direction=direction.value;refresh();};
   const input=(axis,caption)=>{
    const node=el('input',{type:'text',inputmode:'decimal',value:point[axis]});
    node.oninput=()=>{point[axis]=node.value;refresh();};
    return label(caption,node);
   };
   const remove=el('button',{class:'ghost small',type:'button',text:'Paar entfernen'});
   remove.onclick=()=>{draft.fixing.pairs.splice(index,1);drawPoints();addPoint.focus();refresh();};
   updateType();
   return el('fieldset',{class:'card'},[title,el('div',{class:'kc-project-grid'},[label('Punktart',type),label('Bezug am Untergestell',reference),
    input('inset','Abstand nach innen (mm)'),input('along','Längsabstand (mm)'),directionField]),remove]);
  }));
 }
 drawPoints();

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
   result.fixing.points.length/2+(result.fixing.points.length===2?' Paar':' Paare')+' in der Unteransicht.':
   result.fixingIssue?result.issue:result.legacyFixing?'Bezug am Untergestell für die bisherigen Punkte neu festlegen.':'';

  if(result.ok&&!pending){
   canvas=el('canvas',{width:480,height:300,'aria-label':'Räumliche Gesamtansicht des Tischs'});
   paintAssembly(canvas,result,480,300,'axonometric');
   materials.replaceChildren(el('h3',{text:'Zuschnittliste'}),
    ...['Tischplatte','Untergestell'].map(group=>el('section',{},[el('h4',{text:group}),el('ul',{},result.cuts
     .filter(row=>row.group===group).map(row=>el('li',{text:row.quantity+' × '+row.name+' · '+tableCutSize(row)+' mm · '+(row.material||'Werkstoff offen')})))])));
  }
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
   await save({title:title(),assembly:structuredClone(draft),arrangement,thumbnail:canvas.toDataURL('image/png'),
    summary:'Tisch · '+result.dimensions.map(mm).join(' × ')+' mm'});
   feedback.textContent='Tisch gespeichert.';
   workspace.updateTitle();
  }finally{busy=false;keep.disabled=pending>0||!result?.ok;}
 }
 keep.onclick=async()=>{try{await persist(workspace.arrangement());}catch(error){feedback.textContent=error.message;}};
 const workspace=assemblyWorkspace(root,{
  type:'Tisch',tabs:[['project','Tisch zusammenstellen'],['drawing','Werkzeichnung'],['material','Zuschnittliste']],
  exitText:'Zurück zur Projektübersicht',emptyPreview:'Wähle die Tischplatte und das Untergestell für die Vorschau.',title,summary,status,saveStatus:feedback,keep,back,projectPane,materialPane:materials,projectName:label('Titel',name),
  drawingPages:tableAssemblyPages,formatSheets,
  drawingStand:()=>JSON.stringify(draft)===JSON.stringify(project.assembly)?project.assemblyRevision:null,
  arrangementSignature:()=>JSON.stringify(draft),
  loadArrangement:()=>project.assemblySheetArrangement,saveArrangement:persist,download,savedImage
 });
 refresh();
}
