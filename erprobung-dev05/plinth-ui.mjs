import {reviewDrawingPages,drawingSheetPreview} from './core/drawing-sheet-layout.mjs?v=kompakte-werkzeichnung';
import {createProjectSheetArrangement} from './frame-sheet-arrange.mjs?v=kompakte-werkzeichnung';
import {workshopElement as el,workshopShell,preserveTalkPosition} from './workshop-shell.mjs?v=detailschritt';
import {render} from './core/renderer.mjs';
import {SOCKEL_FIELDS,sockelNew,sockelModel,sockelPlan,sockelPages,plinthPreviewParts} from './core/panel-plinth.mjs?v=schnittunterbrechung';

export {sockelNew,sockelModel,plinthPreviewParts};
const sample={width:580,depth:409,height:100,thickness:19,material:'Eiche',rearInset:20,blockWidth:45,blockDepth:35,blockHeight:20,blockChamfer:3,clearance:0.5,blockMaterial:'Buche',frontCount:1,rearCount:1,frontSize:'10',rearSize:'20'};
const format=value=>String(value??'').replace('.',',');
const grid=children=>el('div',{class:'kc-project-grid'},children);
const list=(items,ordered=false)=>el(ordered?'ol':'ul',{},items.map(text=>el('li',{text})));
function button(text,action,className='secondary'){
 const node=el('button',{type:'button',class:className,text});
 node.onclick=action;
 return node;
}

export function plinthStatusImage(model){
 if(!model.ok)return '';
 const canvas=document.createElement('canvas'),width=480,height=300;
 canvas.width=width;canvas.height=height;
 const picture=render({parts:plinthPreviewParts(model)},{width,height});
 canvas.getContext('2d').putImageData(new ImageData(picture.pixels,width,height),0,0);
 return canvas.toDataURL('image/png');
}

export function mountPlinth(root,{load,save,saveChat,download,back,title,onStatus,references,formatSheets=pages=>pages,loadArrangement=()=>null,saveArrangement,initial='project'}){
 const summary=el('p',{class:'kc-summary'}),status=el('div',{class:'notice',role:'status'});
 const form=el('div',{class:'card'}),output=el('div'),materials=el('div',{class:'card'});
 const purchase=el('div',{class:'card'}),guide=el('div',{class:'card'});
 const transcript=el('div'),question=el('textarea',{placeholder:'Was möchtest du zum Sockel wissen?'});
 const activity=el('p',{class:'hint',role:'status'}),pdfStatus=el('p',{class:'hint',role:'status'});
 const issues=el('div',{'aria-live':'polite'});
 let shell,model,image='',imageKey='',pending=false;
 const currentParams=()=>({...sockelNew(),...load().params});
 const stateText=()=>{const {revision,saved,params}=load();return model.ok
  ? JSON.stringify(params)===JSON.stringify(saved)?'Bestätigte Revision '+revision+' · Planungsentwurf':'Entwurf · Maße vollständig'
  : 'Entwurf · '+model.errors.length+' offene Angaben';};
 const apply=button('Konstruktion prüfen und übernehmen',async()=>{
  if(pending||!model.ok)return;
  pending=true;apply.disabled=true;
  try{await save(currentParams(),image,arrangement.stored());activity.textContent='Sockel gespeichert.';refresh();}
  catch(error){activity.textContent=error.message;}
  finally{pending=false;apply.disabled=!model.ok;}
 },'primary');
 const arrangement=createProjectSheetArrangement({
  rawPages:()=>sockelPages(model,{title:title(),status:stateText()}),formatSheets,
  signature:()=>JSON.stringify(model.p),load:loadArrangement,save:saveArrangement
 });
 const arrange=button('Blatt anordnen',()=>{
  try{arrangement.open(()=>{refresh();pdfStatus.textContent='Blattanordnung gespeichert.';});}
  catch(error){pdfStatus.textContent=error.message;}
 });
 const pdf=button('A4-PDF herunterladen',async()=>{
  pdf.disabled=arrange.disabled=true;
  try{
   const drawing=arrangement.pages();
   if(drawing.issue)throw Error(drawing.issue);
   await download(drawing.pages);pdfStatus.textContent='PDF erstellt.';
  }
  catch(error){pdfStatus.textContent=error.message;}
  finally{const drawing=arrangement.pages();pdf.disabled=!!reviewDrawingPages(document,drawing.pages,drawing.issue).issue;arrange.disabled=false;}
 });
 function refresh(){
  model=sockelModel(currentParams());
  const key=model.ok?JSON.stringify(model.p):'';
  if(key!==imageKey){image=plinthStatusImage(model);imageKey=key;}
  const label=stateText();
  summary.textContent=title()+' · '+['width','height','depth'].map(k=>format(currentParams()[k])||'–').join(' × ')+' mm';
  status.textContent=label;onStatus(label,image);
  issues.replaceChildren(...(model.errors.length||model.warnings.length?[list([...model.errors,...model.warnings])]:[]));
  apply.disabled=pending||!model.ok;
  if(model.ok){
   try{arrangement.remember();}catch(error){console.warn('Gespeicherte Blattanordnung:',error);}
   const drawing=arrangement.pages();
   const review=reviewDrawingPages(document,drawing.pages,drawing.issue);
   pdf.disabled=!!review.issue;
   pdfStatus.textContent=drawing.issue?drawing.issue+' Unter „Blatt anordnen“ kannst du die Position korrigieren.':'';
   output.replaceChildren(el('div',{class:'composerActions'},[...(saveArrangement?[arrange]:[]),pdf]),pdfStatus,
    ...review.sheets.map(sheet=>drawingSheetPreview(document,sheet)));
   const plan=sockelPlan(model);
   materials.replaceChildren(el('h3',{text:'Stückliste'}),list(plan.cutlist.map(p=>p.qty+' × '+p.part+' · '+
    [p.length_mm,p.width_mm,p.thickness_mm].map(format).join(' × ')+' mm · '+p.material+' · '+p.note)));
   purchase.replaceChildren(el('h3',{text:'Zukaufteile'}),list(model.purchased.map(p=>p.quantity+' '+p.item+' · '+p.spec)));
   guide.replaceChildren(el('h3',{text:'Bauanleitung'}),list(plan.steps,true),list(plan.safety_notes));
  }
  shell?.refresh();
 }
 function edit(params,rebuild){
  save(params,null,arrangement.stored()).then(()=>{activity.textContent='Entwurf gespeichert.';}).catch(error=>{activity.textContent=error.message;});
  if(rebuild)drawForm();
  refresh();
 }
 function drawForm(){
  const p=currentParams();
  const field=(key,label=SOCKEL_FIELDS[key]+' (mm)',choices=null)=>{
   const node=choices?el('select',{},Object.entries(choices).map(([value,text])=>el('option',{value,text})))
    :el('input',key.includes('aterial')?{}:{inputmode:'decimal'});
   node.value=String(p[key]??'');
   node.onchange=()=>edit({...currentParams(),[key]:node.value},key.endsWith('Joint'));
   return el('label',{class:'wdField'},[el('span',{text:label}),node]);
  };
  const details=(key,label,fields)=>{
   const section=el('details',{'data-plinth-section':key},[el('summary',{text:label}),grid(fields)]);
   section.open=form.querySelector('[data-plinth-section="'+key+'"]')?.open??false;
   return section;
  };
  const corner=(key,label)=>{
   const conn=field(key+'Joint','Verbindung '+label.toLowerCase(),{biscuit:'Flachdübel',round:'Rundholzdübel'});
   return details(key,label,[conn,field(key+'Count',SOCKEL_FIELDS[key+'Count']),field(key+'Margin'),
    ...(p[key+'Joint']==='round'
     ?[field(key+'Diameter'),field(key+'Length'),...(key==='rear'?[field('rearFace')]:[])]
     :[field(key+'Size','Flachdübelgröße '+label.toLowerCase(),{'':'Bitte wählen','0':'0','10':'10','20':'20'})])]);
  };
  form.replaceChildren(el('h3',{text:'Plattensockel'}),el('p',{text:'Vorne auf Gehrung, hinten stumpf und zurückgesetzt. Der Sockel wird über innenliegende Klötze lose aufgesteckt.'}),
   el('h4',{text:'Außenmaße'}),grid(['width','depth','height'].map(k=>field(k))),
   el('h4',{text:'Querschnitte und Werkstoff'}),grid([field('thickness'),field('rearInset'),field('material','Plattenmaterial')]),
   button('Fehlende Maße aus Beispiel ergänzen',()=>{
    const draft=currentParams();
    for(const [key,value] of Object.entries(sample))if(draft[key]==='')draft[key]=value;
    edit(draft,true);
   }),
   el('h4',{text:'Befestigung und Eckverbindungen'}),
   details('blocks','Positionierungsklötze',[...['blockWidth','blockDepth','blockHeight','blockChamfer','clearance'].map(k=>field(k)),field('blockMaterial','Holzart der Klötze')]),
   corner('front','Vordere Gehrung'),corner('rear','Hinterer Anschluss'),
   el('p',{class:'hint',text:'Ein einzelner Verbinder sitzt mittig. Ab zwei Verbindern wird die äußere Achse ab der Oberkante angegeben.'}),
   issues,apply,activity);
 }
 function showHistory(){
  transcript.replaceChildren(...load().history.map(({role,text})=>el('div',{class:'kc-message'+(role==='user'?' kc-user':'')},[el('p',{text})])));
 }
 const send=button('Fachsimpeln',async()=>{
  const text=question.value.trim();
  if(!text)return;
  const p=currentParams();
  const q=text.toLowerCase();
  const keys=[['rearInset',/rücksprung/],['thickness',/plattendick|materialstärk/],['height',/höhe|hoch/],['width',/breit/],['depth',/tief/]];
  const key=keys.find(([,pattern])=>pattern.test(q))?.[0];
  const value=key?p[key]:'';
  let answer='Hier kannst du Maße und die Montage des Sockels nachschlagen. Änderungen nimmst du unter „Projekt“ vor.';
  if(key)answer=value!==''?SOCKEL_FIELDS[key]+' laut Eingabe: '+format(value)+' mm.':'Das Maß ist im Projekt noch offen.';
  else if(/kl[oö]tz|befestig|montier|aufsteck/.test(q))answer='Die Klötze sitzen unter dem Korpusboden. Der Sockel wird lose über sie gesteckt.'+(model.ok?' Geplant sind '+model.blocks.length+' Klötze.':'');
  send.disabled=true;
  try{await saveChat([...load().history,{role:'user',text},{role:'assistant',text:answer}].slice(-30));preserveTalkPosition(transcript,()=>{question.value='';showHistory();});}
  catch(error){activity.textContent=error.message;}
  finally{send.disabled=false;}
 });
 drawForm();refresh();showHistory();
 shell=workshopShell(root,{section:'Untergestell',summary,status,talkBox:el('div',{class:'card'}),
  projectPane:form,output,materialPane:materials,purchasePane:purchase,guidePane:guide,exit:button('Zurück zur App',back,'ghost'),
  transcript,proposalBox:el('div'),question,send,initial,references,
  available:()=>({talk:true,project:true,drawing:model.ok,material:model.ok,purchase:model.ok,guide:model.ok})});
 shell.select(initial);
 return {select:shell.select,refresh};
}
