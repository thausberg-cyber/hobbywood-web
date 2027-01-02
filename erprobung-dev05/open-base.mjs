import {requireDenominator} from './core/drawing-scales.mjs?v=massstabsreihe';
import {reviewDrawingPages,drawingSheetPreview} from './core/drawing-sheet-layout.mjs?v=massstabsreihe';
import {workshopElement as el,workshopShell} from './workshop-shell.mjs?v=detailschritt';
import {createProjectSheetArrangement} from './frame-sheet-arrange.mjs?v=massstabsreihe';
import {drawingBlock,technicalLineStyles,extensionLine} from './core/drawing-lines.mjs?v=din919-projektregeln';
import {render} from './core/renderer.mjs';
import {postCornerOptions,postCornerFields,postCornerDefaults,openBaseCorner,roundPostsPlan,roundPostSolids,postCornerDetail} from './open-base-corners.mjs?v=einzelne-textfelder';

export const OPEN_BASE_KIND='open-base-v1';
const fields={
 width:'Außenbreite',depth:'Außentiefe',height:'Gestellhöhe',
 postWidth:'Pfostenquerschnitt in Breitenrichtung',postDepth:'Pfostenquerschnitt in Tiefenrichtung',
 apronThickness:'Zargendicke',apronHeight:'Zargenhöhe'
};
const number=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()?Number(value.trim().replace(',','.')):NaN;
const mm=value=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:2,useGrouping:false}).format(value);
const n=value=>Number(value.toFixed(5));
const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function openBaseNew(){
 return {kind:OPEN_BASE_KIND,...Object.fromEntries(Object.keys(fields).map(key=>[key,''])),material:'',...postCornerDefaults};
}

export function openBaseModel(input){
 const p={...openBaseNew(),...input},errors=[];
 if(p.corner==='roundDowels')p.postDepth=p.postWidth;
 for(const [key,label] of Object.entries(fields)){
  const value=number(p[key]);
  if(!Number.isFinite(value)||value<1||value>10000){
   errors.push(label+' in mm eingeben (1 bis 10 000).');
  }else if(Math.abs(Math.round(value*100)-value*100)>1e-6){
   errors.push(label+' mit höchstens zwei Nachkommastellen eingeben.');
  }else p[key]=value;
 }
 const result={ok:false,errors,p};
 if(errors.length)return result;
 const {width:W,depth:D,height:H,postWidth:P,postDepth:Q,apronThickness:T,apronHeight:A}=p;
 if(2*P>=W)errors.push('Die Außenbreite muss größer als die Breite zweier Pfosten sein.');
 if(2*Q>=D)errors.push('Die Außentiefe muss größer als die Tiefe zweier Pfosten sein.');
 if(T>Math.min(P,Q))errors.push('Die Zargendicke darf den Pfostenquerschnitt an keiner Seite überschreiten.');
 if(A>=H)errors.push('Die Zargenhöhe muss kleiner als die Gestellhöhe sein.');
 if(errors.length)return result;
 const longLength=n(W-2*P),shortLength=n(D-2*Q);
 let corner;
 try{corner=openBaseCorner(p);}catch(error){errors.push(error.message);return result;}
 const extension=corner?.blankExtension??0;
 const parts=[
  {name:p.corner==='roundDowels'?'Rundpfosten Ø '+mm(P):'Pfosten',quantity:4,length:H,width:P,thickness:Q},
  {name:'Längszarge',quantity:2,length:n(longLength+2*extension),width:A,thickness:T},
  {name:'Querzarge',quantity:2,length:n(shortLength+2*extension),width:A,thickness:T}
 ];
 return {...result,ok:true,parts,corner,longLength,shortLength};
}

export function openBasePreviewParts(model){
 if(!model.ok)return [];
 if(model.corner?.kind==='roundDowels')return roundPostSolids(model.p);
 const {width:W,depth:D,height:H,postWidth:P,postDepth:Q,apronThickness:T,apronHeight:A}=model.p;
 const box=(id,x,y,w,d,low,high,previewColor)=>({
  id,origin:[0,0,0],previewColor,solid:{axis:'Z',uvAxes:['X','Y'],layers:[
   {low,high,cells:[[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]]}
  ]}
 });
 const inset=model.corner?.inputs.apronInset??0;
 return [
  ...[0,W-P].flatMap((x,i)=>[0,D-Q].map((y,j)=>box('post-'+i+j,x,y,P,Q,0,H,[204,164,111]))),
  ...[inset,D-inset-T].map((y,i)=>box('long-'+i,P,y,model.longLength,T,H-A,H,[218,183,135])),
  ...[inset,W-inset-T].map((x,i)=>box('short-'+i,x,Q,T,model.shortLength,H-A,H,[218,183,135]))
 ];
}

export function openBaseStatusImage(model){
 return model.ok?baseStatusImage(openBasePreviewParts(model)):'';
}

// A cuboid must carry explicit solid geometry for the shared preview renderer.
export function basePreviewBox(id,origin,size,previewColor){
 const [w,d,h]=size;
 return {id,shape:'box',origin,size,previewColor,solid:{axis:'Z',uvAxes:['X','Y'],layers:[
  {low:0,high:h,cells:[[[0,0],[w,0],[w,d],[0,d]]]}
 ]}};
}

export function baseStatusImage(parts){
 const canvas=document.createElement('canvas'),width=480,height=300;
 canvas.width=width;canvas.height=height;
 const picture=render({parts},{width,height});
 canvas.getContext('2d').putImageData(new ImageData(picture.pixels,width,height),0,0);
 return canvas.toDataURL('image/png');
}

const line=(x,y,X,Y,cls='dim')=>'<line x1="'+n(x)+'" y1="'+n(y)+'" x2="'+n(X)+'" y2="'+n(Y)+'" class="'+cls+'"/>';
const rect=(x,y,w,h,cls='visible-edge')=>'<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" class="'+cls+'"/>';
const text=(x,y,label,cls='',anchor='start')=>'<text x="'+n(x)+'" y="'+n(y)+'" class="'+cls+'" text-anchor="'+anchor+'">'+esc(label)+'</text>';
const tick=(x,y)=>line(x-.8,y+1,x+.8,y-1);
const dimX=(x,X,y,from,value)=>extensionLine([x,from],[x,y])+extensionLine([X,from],[X,y])+line(x,y,X,y)+tick(x,y)+tick(X,y)+text((x+X)/2,y-1.6,mm(value),'measure','middle');
const dimY=(x,y,Y,from,value)=>extensionLine([from,y],[x,y])+extensionLine([from,Y],[x,Y])+line(x,y,x,Y)+tick(x,y)+tick(x,Y)+
 '<g transform="translate('+n(x-1.4)+' '+n((y+Y)/2)+') rotate(-90)">'+text(0,0,mm(value),'measure','middle')+'</g>';
const scale=requireDenominator;

export function openBasePages(model,{title='Offenes Untergestell'}={}){
 if(!model.ok)return [];
 const {width:W,depth:D,height:H,postWidth:P,postDepth:Q,apronThickness:T,apronHeight:A}=model.p;
 const denominator=scale(Math.max(W/124,H/72,D/65));
 const s=1/denominator,heading=' · M 1:'+denominator;
 const x=27,y=42,right=168,planY=137;
 const round=model.corner?.kind==='roundDowels',mitre=model.corner?.kind==='threeMitres';
 const inset=model.corner?.inputs.apronInset??0;
 const elevation=(at,span,post)=>rect(at,y,post*s,H*s)+rect(at+(span-post)*s,y,post*s,H*s)
  +rect(at+post*s,y,(span-2*post)*s,A*s)
  +(mitre?line(at,y,at+post*s,y+A*s,'visible-edge')+
   line(at+span*s,y,at+(span-post)*s,y+A*s,'visible-edge'):'');
 const front=drawingBlock('front','Vorderansicht',text(x,y-8,'Vorderansicht'+heading,'heading')
  +elevation(x,W,P)+dimX(x,x+W*s,y+H*s+8,y+H*s,W)+dimY(x-8,y,y+H*s,x,H));
 const side=drawingBlock('side','Seitenansicht von links',text(right,y-8,'Seitenansicht von links'+heading,'heading')
  +elevation(right,D,Q)+dimX(right,right+D*s,y+H*s+8,y+H*s,D));
 const top=drawingBlock('plan','Draufsicht',text(x,planY-7,'Draufsicht'+heading,'heading')
  +(round?roundPostsPlan(model.p,{x,y:planY,s}):
   [0,W-P].flatMap(u=>[0,D-Q].map(v=>rect(x+u*s,planY+v*s,P*s,Q*s))).join('')
   +[inset,D-inset-T].map(v=>rect(x+P*s,planY+v*s,model.longLength*s,T*s)).join('')
   +[inset,W-inset-T].map(u=>rect(x+u*s,planY+Q*s,T*s,model.shortLength*s)).join('')
   +(mitre?[[0,0,1,1],[W,0,-1,1],[0,D,1,-1],[W,D,-1,-1]].map(([u,v,du,dv])=>
    line(x+u*s,planY+v*s,x+(u+du*P)*s,planY+(v+dv*Q)*s,'visible-edge')).join(''):'')));
 const detail=(key,label,at,w,h)=>{
  const d=scale(Math.max(w/26,h/22)),base=157,u=w/d,v=h/d;
  const circular=round&&key==='post-profile';
  const geometry=circular?'<circle class="cut" cx="'+n(at+u/2)+'" cy="'+n(base+u/2)+'" r="'+n(u/2)+'"/>':rect(at,base,u,v,'cut');
  return drawingBlock(key,label,text(at,base-7,label+' · M 1:'+d,'heading')+geometry
   +(circular?text(at,base+v+7,'Ø '+mm(w)):dimX(at,at+u,base+v+8,base+v,w)+dimY(at-5,base,base+v,at,h)));
 };
 const detailNotes=drawingBlock('connection','Anschlusshinweis',model.corner?
  text(right,196,model.corner.label)+text(right,201,'Zargenlängen einschließlich der gezeichneten Verbindung.'):
  text(right,196,'Zargenlängen zwischen den Pfosten.')+text(right,201,'Eckverbindung und Zugaben gesondert festlegen.'));
 const sheet=body=>'<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">'+
  '<defs><pattern id="open-base-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><path d="M0 2.5L2.5 0" stroke="#777" stroke-width=".15"/></pattern></defs>'+
  '<style>'+technicalLineStyles+'text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.cut{fill:url(#open-base-hatch);stroke:#181818;stroke-width:.35}.measure{paint-order:stroke;stroke:white;stroke-width:.55}</style>'+
  rect(6,6,285,198,'border')+line(6,26,291,26,'border')+text(12,14,title,'heading')+body+'</svg>';
 const overview=sheet(front+side+top+detail('post-profile','Pfostenquerschnitt',176,P,Q)+detail('apron-profile','Zargenquerschnitt',240,T,A)+detailNotes);
 return model.corner?[overview,sheet(postCornerDetail(model.p,model.corner,baseDrawing))]:[overview];
}

export const baseDrawing={line,rect,text,dimX,dimY,scale,mm,number};

export function mountOpenBase(root,options){
 return mountBaseWorkshop(root,options,{
  name:'Offenes Untergestell',initialParams:openBaseNew,buildModel:openBaseModel,buildPages:openBasePages,statusImage:openBaseStatusImage,
  drawingSignature:model=>{
   const measures={kind:model.p.kind,...Object.fromEntries(Object.keys(fields).map(key=>[key,model.p[key]])),material:model.p.material};
   return JSON.stringify(model.corner?[measures,model.corner.kind,model.corner.inputs]:measures);
  },
  fields:({grid,field,select,setVisibility})=>{
   const postWidth=field('postWidth',fields.postWidth+' (mm)'),postDepth=field('postDepth',fields.postDepth+' (mm)');
   const parameters=Object.fromEntries(Object.entries(postCornerFields).map(([key,label])=>[key,field(key,label)]));
   const hint=el('p',{class:'hint'});
   setVisibility(p=>{
    const round=p.corner==='roundDowels';
    const chosen=Object.hasOwn(postCornerOptions,p.corner)?postCornerOptions[p.corner]:postCornerOptions.none;
    postWidth.firstChild.textContent=round?'Pfostendurchmesser (mm)':fields.postWidth+' (mm)';
    postDepth.hidden=round;
    for(const [key,control] of Object.entries(parameters))control.hidden=!chosen.fields.includes(key);
    hint.textContent=round?'Die Zargen sitzen radial am Rundpfosten. Die Dübelbohrungen der beiden Zargen liegen auf unterschiedlichen Höhen.':
     p.corner==='none'?'Vier Pfosten mit oben und außen bündigen Zargen.':'Für diese Eckverbindung sind quadratische Pfosten vorgesehen.';
   });
   return [el('h4',{text:'Außenmaße'}),grid(fields,['width','depth','height']),
    select('corner','Eckverbindung zwischen Pfosten und Zargen',Object.entries(postCornerOptions).map(([value,{label}])=>[value,label])),
    hint,el('h4',{text:'Querschnitte'}),el('div',{class:'kc-project-grid'},[postWidth,postDepth,...grid(fields,['apronThickness','apronHeight']).children]),
    el('div',{class:'kc-project-grid'},Object.values(parameters))];
  },
  materialNote:model=>model.corner?'Zargenlängen einschließlich der gezeichneten Verbindung.':
   'Zargenlängen zwischen den Pfosten. Verbindungszugaben kommen je nach gewählter Eckverbindung hinzu.'

 });
}

export function mountBaseWorkshop(root,{load,save,download,back,title,onStatus,formatSheets,loadArrangement,saveArrangement,initial='project'},
 {name,initialParams,buildModel,buildPages,statusImage,drawingSignature,normalizeParams=current=>({...initialParams(),...current}),fields:buildFields,materialNote,purchaseItem}){
 const form=el('div',{class:'card'}),output=el('div'),materials=el('div',{class:'card'});
 const purchasePane=purchaseItem?el('div',{class:'card'}):null;
 const summary=el('p',{class:'kc-summary'}),status=el('div',{class:'notice',role:'status'});
 const issues=el('ul'),feedback=el('p',{class:'hint',role:'status'}),pdfStatus=el('p',{class:'hint',role:'status'});
 let shell,model,toggleFields,image='',imageKey='',pending=false;
 const params=()=>normalizeParams(load().params);
 const arrangement=createProjectSheetArrangement({
  rawPages:()=>buildPages(model,{title:title()}),formatSheets,
  signature:()=>drawingSignature(model),load:loadArrangement,save:saveArrangement
 });
 const button=(label,action,style='secondary')=>{
  const control=el('button',{type:'button',class:style,text:label});control.onclick=action;return control;
 };
 const confirm=button('Konstruktion prüfen und übernehmen',async()=>{
  if(pending||!model.ok)return;
  pending=true;confirm.disabled=true;
  try{
   await save(params(),image,arrangement.stored(),true);
   feedback.textContent='Untergestell gespeichert.';
  }catch(error){feedback.textContent=error.message;}
  finally{pending=false;refresh();}
 },'primary');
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
  }catch(error){pdfStatus.textContent=error.message;}
  finally{const drawing=arrangement.pages();pdf.disabled=!!reviewDrawingPages(document,drawing.pages,drawing.issue).issue;arrange.disabled=false;}
 });
 function refresh(){
  model=buildModel(params());
  toggleFields?.(model.p,model);
  const key=model.ok?drawingSignature(model):'';
  if(key!==imageKey){
   try{image=statusImage(model);}
   catch(error){image='';console.warn('Untergestellvorschau:',error);}
   imageKey=key;
  }
  const saved=load(),confirmed=saved.saved&&JSON.stringify(saved.saved)===JSON.stringify(saved.params);
  const label=model.ok?(confirmed?'Bestätigte Revision '+saved.revision:'Entwurf · Maße vollständig'):'Entwurf · Maße und Querschnitte eingeben';
  summary.textContent=title()+(model.ok?' · '+[model.p.width,model.p.height,model.p.depth].map(mm).join(' × ')+' mm':'');
  status.textContent=label;onStatus(label,image);
  issues.replaceChildren(...model.errors.map(text=>el('li',{text})));
  issues.hidden=!model.errors.length;
  confirm.disabled=pending||!model.ok;
  if(model.ok){
   arrangement.remember();
   const drawing=arrangement.pages();
   const review=reviewDrawingPages(document,drawing.pages,drawing.issue);
   pdf.disabled=!!review.issue;
   pdfStatus.textContent=drawing.issue?drawing.issue+' Unter „Blatt anordnen“ kannst du die Position korrigieren.':'';
   output.replaceChildren(el('div',{class:'composerActions'},[arrange,pdf]),pdfStatus,...review.sheets.map(sheet=>drawingSheetPreview(document,sheet)));
   const dimensions=part=>(part.diameter?'Ø '+mm(part.diameter)+' × '+mm(part.length):
    [part.length,part.width,part.thickness].map(mm).join(' × '))+' mm';
   materials.replaceChildren(el('h3',{text:'Materialliste'}),el('table',{},[
    el('thead',{},[el('tr',{},['Bauteil','Werkstoff','Stückzahl','Zuschnittmaß'].map(text=>el('th',{text,scope:'col'})))]),
    el('tbody',{},model.parts.map(part=>el('tr',{},[
     part.name,part.material||model.p.material||'Noch festlegen',String(part.quantity),dimensions(part)
    ].map(text=>el('td',{text})))))]),el('p',{text:materialNote(model)}));
  }
  if(purchasePane&&model.ok){
   const part=purchaseItem(model.p);
   purchasePane.replaceChildren(el('h3',{text:part.item}),
    el('p',{text:[part.quantity,part.supplier,part.product,part.dimensions].filter(Boolean).join(' · ')}));
  }
  shell?.refresh();
 }
 function bind(control,key){
  const read=()=>String(params()[key]??'');
  control.value=read();
  control.onchange=()=>{
   const value=control.value;
   if(value===read())return;
   const pendingSave=save({...params(),[key]:value},null,arrangement.stored(),false);
   refresh();
   pendingSave.then(()=>{feedback.textContent='Entwurf gespeichert.';})
    .catch(error=>{control.value=read();refresh();feedback.textContent=error.message;});
  };
  return control;
 }
 function labelled(label,control){
  return el('label',{class:'wdField'},[el('span',{text:label}),control]);
 }
 const field=(key,label,{numeric=key!=='material'}={})=>
  labelled(label,bind(el('input',numeric?{type:'text',inputmode:'decimal'}:{type:'text',maxlength:'120'}),key));
 const grid=(labels,keys)=>el('div',{class:'kc-project-grid'},keys.map(key=>field(key,labels[key]+' (mm)')));
 const select=(key,label,options)=>labelled(label,bind(el('select',{},options.map(([value,text])=>el('option',{value,text}))),key));
 const setVisibility=fn=>{toggleFields=fn;};
 form.append(el('h3',{text:name}),...buildFields({grid,select,setVisibility,field}),...(purchaseItem?[]:[field('material','Holzart oder Werkstoff (optional)')]),issues,confirm,feedback);
 const exit=button('Zurück zur App',back,'ghost');
 shell=workshopShell(root,{section:'Untergestell',summary,status,projectPane:form,output,materialPane:materials,purchasePane,exit,initial,
  available:()=>({project:true,drawing:!!model?.ok,material:!!model?.ok&&!purchasePane,purchase:!!model?.ok&&!!purchasePane})});
 refresh();
 return shell;
}
