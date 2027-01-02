import {workshopElement as el} from './workshop-shell.mjs?v=weitere-vorlagen';
import {drawingBlock,technicalLineStyles} from './core/drawing-lines.mjs?v=blattanordnung';
import {baseDrawing} from './open-base.mjs?v=wangen-und-fuesse';
import {purchasedFootItem} from './purchased-feet.mjs?v=einzelne-textfelder';

const {line,rect,text,dimX,dimY,scale,mm,number}=baseDrawing;
const labels={item:'Bezeichnung',supplier:'Hersteller',product:'Artikelnummer',footWidth:'Fußbreite',footDepth:'Fußtiefe',height:'Fußhöhe'};
const footSizes=['footWidth','footDepth','height'];
const precision=value=>Number(value.toFixed(5));
const dimensions=value=>footSizes.map(key=>mm(value[key])).join(' × ')+' mm';

export function feetFromPreset(preset,body){
 const {item,supplier,product,footWidth,footDepth,height,offsetX,offsetY}=preset;
 const x=number(offsetX),y=number(offsetY),width=Number(body.width),depth=Number(body.depth);
 const inside=x>=number(footWidth)/2&&y>=number(footDepth)/2&&2*x+number(footWidth)<width&&2*y+number(footDepth)<depth;
 const centres=inside?[[x,y],[width-x,y],[x,depth-y],[width-x,depth-y]]:Array.from({length:4},()=>['','']);
 return {item,supplier,product,footWidth,footDepth,height,centres:centres.map(([a,b])=>[a,b].map(v=>typeof v==='number'?precision(v):v))};
}

export function checkedMountingFeet(data,body,commonPlinth=false){
 if(!data)return null;
 if(body.cabinetKind==='hanging')throw Error('Zukauffüße sind nur bei einem stehenden Korpus möglich.');
 if(commonPlinth||body.plinth)throw Error('Entferne den Plattensockel, bevor du diesem Korpus Füße zuordnest.');
 const parse=(raw,label)=>{
  const n=number(raw);
  if(!Number.isFinite(n)||n<=0||n>10000||Math.abs(n*100-Math.round(n*100))>1e-6)throw Error(label+' in mm mit höchstens zwei Nachkommastellen eingeben.');
  return n;
 };
 const feet={};
 for(const key of ['item','supplier','product'])feet[key]=String(data[key]??'').trim().slice(0,120);
 for(const key of footSizes)feet[key]=parse(data[key],labels[key]);
 const width=Number(body.width),depth=Number(body.depth);
 if(![width,depth].every(n=>Number.isFinite(n)&&n>0))throw Error('Zuerst die Korpusmaße übernehmen.');
 if(!Array.isArray(data.centres)||data.centres.length!==4)throw Error('Vier Fußpositionen eingeben.');
 feet.centres=[];
 for(const [i,pair] of data.centres.entries()){
  const x=parse(pair?.[0],'Fuß '+(i+1)+' · Abstand ab links');
  const y=parse(pair?.[1],'Fuß '+(i+1)+' · Abstand ab Vorderkante');
  if(x-feet.footWidth/2<-.00001||x+feet.footWidth/2>width+.00001||
   y-feet.footDepth/2<-.00001||y+feet.footDepth/2>depth+.00001)
   throw Error('Fuß '+(i+1)+' passt mit seinem Umriss nicht auf die Korpusunterseite.');
  const overlap=feet.centres.findIndex(([a,b])=>Math.abs(a-x)<feet.footWidth-.00001&&Math.abs(b-y)<feet.footDepth-.00001);
  if(overlap>=0)throw Error('Fuß '+(i+1)+' überlappt Fuß '+(overlap+1)+'.');
  feet.centres.push([x,y]);
 }
 return feet;
}

export function mountingFeetPurchase(feet,id){
 return {...purchasedFootItem(feet),id,source:'mounted-feet',use:'Montage an der Korpusunterseite'};
}

export function feetEditor({current,body,commonPlinth=false,presets=async()=>[],save,onSaved=()=>{}}){
 const button=el('button',{type:'button',class:'secondary',text:current?'Zukauffüße bearbeiten':'Zukauffüße zuordnen'});
 const notice=el('p',{class:'hint',role:'status',text:current?'Vier Füße zugeordnet · '+dimensions(current):''});
 const container=el('div',{},[button,notice]);
 button.onclick=async()=>{
  if(container.querySelector('dialog'))return;
  const dialog=el('dialog',{'aria-label':'Zukauffüße',style:'width:min(92vw,650px);max-height:90vh;overflow:auto'});
  const info=el('p',{class:'hint',role:'status'}),picker=el('select',{'aria-label':'Gespeicherte Zukauffüße'});
  picker.append(el('option',{value:'',text:'Gespeicherten Fußsatz auswählen'}));picker.disabled=true;
  const controls={};
  function field(key,label,numeric){
   const input=el('input',numeric?{type:'text',inputmode:'decimal'}:{type:'text',maxlength:'120'});
   controls[key]=input;
   return el('label',{class:'field'},[label,input]);
  }
  const specs=el('div',{class:'kc-project-grid'},Object.entries(labels).map(([k,label])=>field(k,label+(footSizes.includes(k)?' (mm)':''),footSizes.includes(k))));
  const rows=Array.from({length:4},(_,i)=>el('div',{class:'kc-project-grid'},[
   field('x'+i,'Fuß '+(i+1)+' · X ab links (mm)',true),field('y'+i,'Fuß '+(i+1)+' · Y ab Vorderkante (mm)',true)
  ]));
  const populate=data=>{
   for(const key of Object.keys(labels))controls[key].value=data?.[key]??'';
   for(let i=0;i<4;i++){controls['x'+i].value=data?.centres?.[i]?.[0]??'';controls['y'+i].value=data?.centres?.[i]?.[1]??'';}
  };
  populate(current);
  const confirm=el('button',{type:'button',class:'primary',text:'Fußpositionen übernehmen'});
  const remove=el('button',{type:'button',class:'secondary',text:'Zuordnung entfernen'});
  const close=el('button',{type:'button',class:'ghost',text:'Abbrechen'});
  close.onclick=()=>dialog.close();
  async function submit(value){
   [confirm,remove,close,picker].forEach(control=>control.disabled=true);
   try{await save(checkedMountingFeet(value,body,commonPlinth));dialog.close();onSaved();}
   catch(error){info.textContent=error.message;}
   finally{[confirm,remove,close].forEach(control=>control.disabled=false);picker.disabled=picker.options.length<2;}
  }
  confirm.onclick=()=>submit({...Object.fromEntries(Object.keys(labels).map(key=>[key,controls[key].value])),
   centres:Array.from({length:4},(_,i)=>[controls['x'+i].value,controls['y'+i].value])});
  remove.onclick=()=>submit(null);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.append(el('h3',{text:'Vier Zukauffüße zuordnen'}),picker,specs,
   el('h4',{text:'Fußmitten auf der Korpusunterseite'}),el('p',{class:'hint',text:'Alle Maße beziehen sich auf die linke Korpuskante und die Korpusvorderkante.'}),
   ...rows,info,el('div',{class:'composerActions'},[confirm,...(current?[remove]:[]),close]));
  container.append(dialog);dialog.showModal();
  try{
   const options=await presets();
   if(!dialog.open)return;
   for(const [i,entry] of options.entries())picker.append(el('option',{value:String(i),text:entry.title}));
   picker.disabled=!options.length;
   picker.onchange=()=>{
    if(picker.value==='')return;
    populate(feetFromPreset(options[Number(picker.value)].params,body));
    info.textContent='Fußdaten übernommen. Positionen vor dem Speichern prüfen.';
   };
  }catch(error){info.textContent='Gespeicherte Fußsätze konnten nicht geladen werden: '+error.message;}
 };
 return container;
}

export function mountingFeetSheet(feet,body,{title,caption='Korpus',id='cabinet'}){
 const width=Number(body.width),depth=Number(body.depth);
 const denominator=scale(Math.max(width/125,depth/124)),s=1/denominator;
 const x=29,y=50,w=width*s,d=depth*s;
 const marks=feet.centres.map(([horizontal,vertical],i)=>{
  const px=x+horizontal*s,py=y+d-vertical*s;
  const fw=feet.footWidth*s,fd=feet.footDepth*s;
  return rect(px-fw/2,py-fd/2,fw,fd)+line(px-1.6,py,px+1.6,py)+line(px,py-1.6,px,py+1.6)
   +text(px,py-1.2,String(i+1),'measure','middle');
 }).join('');
 const tableX=168;
 const rows=feet.centres.map(([a,b],i)=>{
  const row=73+i*8;
  return text(tableX,row,String(i+1))+text(tableX+46,row,mm(a),'measure','end')+text(tableX+98,row,mm(b),'measure','end')
   +line(tableX,row+2,tableX+106,row+2);
 }).join('');
 const data=mountingFeetPurchase(feet,'');
 const notes=[data.item,data.supplier,data.product?'Art.-Nr. '+data.product:''].filter(Boolean).map((value,i)=>text(tableX,116+i*6,value.slice(0,50))).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><style>'+
  technicalLineStyles+'text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.measure{paint-order:stroke;stroke:white;stroke-width:.65}</style>'+
  rect(6,6,285,198,'border')+line(6,26,291,26,'border')+text(12,14,title,'heading')+
  '<g data-drawing-context="'+encodeURIComponent(String(id)).replaceAll('"','%22')+'">'+
  drawingBlock('foot-layout','Zukauffüße · Montageansicht',text(x,36,'Zukauffüße · '+caption.slice(0,55),'heading')+
   text(x,42,'Montageansicht von unten · M 1:'+denominator,'heading')+
   rect(x,y,w,d,'visible-edge')+marks+dimX(x,x+w,y+d+7,y+d,width)+dimY(x-8,y,y+d,x,depth)+text(x,y+d+14,'Vorderkante · Bezug für Y')+
   text(tableX,55,'Fußmitten · Maße in mm','heading')+
   text(tableX,64,'Fuß','heading')+text(tableX+46,64,'X ab links','heading','end')+
   text(tableX+98,64,'Y ab Vorderkante','heading','end')+line(tableX,67,tableX+106,67)+rows+notes+
   text(tableX,139,'4 Stück · Hüllmaß je Fuß '+data.dimensions)+
   text(tableX,150,'Befestigungsbohrungen nach Herstellerangabe.'))+
  '</g></svg>';
}
