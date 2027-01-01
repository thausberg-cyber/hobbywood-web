import {workshopElement as el,workshopShell} from './workshop-shell.mjs?v=baugruppen-profile';
import {render} from './core/renderer.mjs?v=bauhaus-dekore';
import {statusOrbitButton} from './status-orbit.mjs?v=status-orbit';
import {createProjectSheetArrangement} from './frame-sheet-arrange.mjs?v=zeichnungselemente';
import {createDrawingSheetLayout} from './core/drawing-sheet-layout.mjs?v=layout-standard';

export function paintAssembly(canvas,result,width,height,view){
 canvas.width=width;canvas.height=height;
 const image=render(result,{width,height,view});
 canvas.getContext('2d').putImageData(new ImageData(image.pixels,width,height),0,0);
}

export function assemblyWorkspace(root,{type,title,summary,status,saveStatus,keep,back,projectPane,planPane=null,materialPane,purchasePane=null,
 drawingPages,formatSheets,drawingStand=()=>null,arrangementSignature,loadArrangement,saveArrangement,download,editor=null,savedImage='',projectName=null,tabs,exitText='Zurück zur App',emptyPreview='Sobald die Eingaben vollständig sind, erscheint hier das Statusbild.'}){
 const heading=el('h1'),view=el('figure',{class:'assemblyStatusImage',hidden:''});
 const caption=el('figcaption',{class:'hint',text:'Statusbild · Planungsentwurf'});
 const overview=el('div'),area=el('div',{class:'workshopArea assemblyWorkArea'},[overview]);
 if(editor)area.append(editor);
 const sidebar=el('aside',{class:'side'},[
  el('div',{class:'eyebrow',text:'Mein Projekt'}),heading,view,summary,
  ...(projectName?[el('div',{class:'card metaEditor'},[el('strong',{text:'Projekt bearbeiten'}),projectName])]:[]),
  el('div',{class:'card'},[el('strong',{text:'Projektstatus'}),status,keep,saveStatus])
 ]);
 root.replaceChildren(el('div',{class:'workspace assemblyWorkspace'},[sidebar,area]));

 const output=el('div',{class:'card'});
 const sheets=el('div'),drawingStatus=el('p',{class:'hint',role:'status'});
 const exportButton=el('button',{class:'secondary',type:'button',text:'A4-PDF herunterladen'});
 const arrangeButton=el('button',{class:'secondary',type:'button',text:'Blatt anordnen'});
 output.append(el('div',{class:'composerActions'},[arrangeButton,exportButton]),drawingStatus,sheets);
 const exit=el('button',{class:'ghost',type:'button',text:exitText});
 exit.onclick=back;
 let result=null,checked=null,downloading=false,selectedTab=null,previewAvailable=false;
 const arrangement=createProjectSheetArrangement({
  rawPages:()=>drawingPages(result,title()),formatSheets:pages=>formatSheets(pages,title(),drawingStand()),
  signature:arrangementSignature,load:loadArrangement,save:saveArrangement
 });
 arrangeButton.onclick=()=>{
  if(!result||downloading)return;
  try{arrangement.open(()=>{checked=null;renderDrawing();if(!drawingStatus.textContent)drawingStatus.textContent='Blattanordnung gespeichert.';});}
  catch(error){drawingStatus.textContent=error.message;}
 };
 function checkedPages(){
  const name=title(),stand=drawingStand();
  if(checked?.result!==result||checked.name!==name||checked.stand!==stand){
   const {pages,issue}=arrangement.pages();
   if(issue)checked={result,name,stand,issue,pages};
   else{
    const layout=createDrawingSheetLayout(document);
    let problem='';
    try{
     const previews=pages.map((page,index)=>{
      const fitted=layout.fit(page);
      if(!fitted&&!problem)problem='Das Zeichnungslayout auf Blatt '+(index+1)+' konnte bei „'+layout.problem+'“ nicht lesbar gesetzt werden.';
      return fitted??page;
     });
     checked={result,name,stand,issue:problem,pages:previews};
    }finally{layout.close();}
   }
  }
  return checked;
 }
 function renderDrawing(){
  sheets.replaceChildren();
  drawingStatus.textContent=downloading?'PDF wird erstellt …':'';
  try{
   const drawing=checkedPages();
   for(const [index,page] of drawing.pages.entries()){
    sheets.append(el('div',{class:'wdSheet'},[el('img',{
     class:'wdDrawingImage',src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(page),
     alt:'Werkzeichnung · Blatt '+(index+1),loading:'lazy',width:'1123',height:'794'
    })]));
   }
   if(drawing.issue)drawingStatus.textContent=drawing.issue+' Unter „Blatt anordnen“ kannst du die Position korrigieren.';
   exportButton.disabled=downloading||!!drawing.issue;
  }catch(error){drawingStatus.textContent=error.message;exportButton.disabled=true;}
  arrangeButton.disabled=!result||downloading;
 }
 exportButton.onclick=async()=>{
  if(!result||downloading)return;
  downloading=true;exportButton.disabled=arrangeButton.disabled=true;
  try{
   drawingStatus.textContent='PDF wird erstellt …';
   const drawing=checkedPages();
   if(drawing.issue)throw Error(drawing.issue);
   await download(drawing.pages,title());
   drawingStatus.textContent='';
  }catch(error){drawingStatus.textContent=error.message;}
  finally{downloading=false;exportButton.disabled=!result||!!checked?.issue;arrangeButton.disabled=!result;}
 };
 const shell=workshopShell(overview,{
  section:type,projectPane,planPane,materialPane,purchasePane,output,exit,tabs,initial:'project',
  available:()=>({project:true,plan:!!result&&!!planPane,drawing:!!result,material:!!result,purchase:!!purchasePane}),
  onSelect:key=>{
   if(key!==selectedTab)area.scrollTop=0;
   selectedTab=key;
   if(key==='drawing')renderDrawing();
  }
 });
 return {
  arrangement:()=>arrangement.stored(),
  updateTitle(){
   heading.textContent=title();
   if(result&&selectedTab==='drawing')renderDrawing();
  },
  refresh(next,canvas,angle){
   result=next;
   if(checked?.result!==next)checked=null;
   if(next)try{arrangement.remember();}catch(error){console.warn('Gespeicherte Blattanordnung:',error);}
   if(next&&selectedTab==='drawing')renderDrawing();
   view.hidden=false;
   if(next){
    previewAvailable=true;
    caption.textContent='Statusbild · Planungsentwurf';
    view.replaceChildren(statusOrbitButton(canvas,next,angle),caption);
   }else if(previewAvailable){
    caption.textContent='Letzter gültiger Entwurf · Eingaben prüfen';
   }else if(savedImage){
    view.replaceChildren(el('img',{
     src:savedImage,alt:'Zuletzt gespeichertes Statusbild der Baugruppe',
     style:'display:block;width:100%;height:auto'
    }),caption);
    caption.textContent='Zuletzt gespeicherter Projektstand · Eingaben prüfen';
   }else{
    caption.textContent=emptyPreview;
    view.replaceChildren(caption);
   }
   shell.refresh();
  },
  edit(open){
   overview.hidden=open;
   editor.hidden=!open;
   keep.hidden=open;
   area.scrollTop=0;
  }
 };
}
