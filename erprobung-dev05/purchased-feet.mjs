import {workshopElement as el} from './workshop-shell.mjs?v=seitenlayout-1';
import {drawingTextField,drawingBlock,technicalLineStyles} from './core/drawing-lines.mjs?v=einzelne-textfelder';
import {baseDrawing,baseStatusImage,basePreviewBox,mountBaseWorkshop} from './open-base.mjs?v=einzelne-textfelder';

const name='Zukauffüße';
const fields={
 width:'Möbelbreite',depth:'Möbeltiefe',height:'Fußhöhe',
 footWidth:'Breite je Fuß',footDepth:'Tiefe je Fuß',
 offsetX:'Fußmitte ab linker und rechter Kante',offsetY:'Fußmitte ab Vorder- und Hinterkante'
};
const {line,rect,text,dimX,dimY,scale,mm,number}=baseDrawing;
export function purchasedFeetNew(){
 return {kind:'purchased-feet-v1',item:'',supplier:'',product:'',...Object.fromEntries(Object.keys(fields).map(key=>[key,'']))};
}
export function purchasedFeetModel(input){
 const p={...purchasedFeetNew(),...input},errors=[];
 for(const [key,label] of Object.entries(fields)){
  const value=number(p[key]);
  if(!Number.isFinite(value)||value<1||value>10000){
   errors.push(label+' in mm eingeben (1 bis 10 000).');
  }else if(Math.abs(Math.round(value*100)-value*100)>1e-6){
   errors.push(label+' mit höchstens zwei Nachkommastellen eingeben.');
  }else p[key]=value;
 }
 if(errors.length)return {ok:false,errors,p};
 const {width:W,depth:D,footWidth:B,footDepth:T,offsetX:X,offsetY:Y}=p;
 if(X<B/2||2*X+B>=W)errors.push('Mit diesem seitlichen Abstand liegen die Füße außerhalb des Möbels oder berühren sich.');
 if(Y<T/2||2*Y+T>=D)errors.push('Mit diesem Abstand in der Tiefe liegen die Füße außerhalb des Möbels oder berühren sich.');
 return {ok:!errors.length,errors,p,parts:[]};
}
export function purchasedFootItem(p){
 const value=key=>String(p[key]??'').trim();
 return {id:'purchased-feet',item:value('item')||'Möbelfuß',supplier:value('supplier'),product:value('product'),
  quantity:'4 Stück',dimensions:[p.footWidth,p.footDepth,p.height].map(x=>mm(number(x))).join(' × ')+' mm',
  use:'Zukauffüße für das Möbel',source:'purchased-feet'};
}
export function purchasedFeetPreviewParts(model){
 if(!model.ok)return [];
 const {width:W,depth:D,height:H,footWidth:B,footDepth:T,offsetX:X,offsetY:Y}=model.p;
 return [X,W-X].flatMap((cx,i)=>[Y,D-Y].map((cy,j)=>
  basePreviewBox('foot-'+i+'-'+j,[cx-B/2,cy-T/2,0],[B,T,H],[169,170,165])
 ));
}
export function purchasedFeetStatusImage(model){return model.ok?baseStatusImage(purchasedFeetPreviewParts(model)):'';}
export function purchasedFeetPages(model,{title=name}={}){
 if(!model.ok)return [];
 const {width:W,depth:D,height:H,footWidth:B,footDepth:T,offsetX:X,offsetY:Y}=model.p;
 const den=scale(Math.max(W/110,D/85,H/34)),s=1/den,caption=' · M 1:'+den;
 const x=27,y=55,right=169;
 const foot=(cx,cy)=>rect(cx-B*s/2,cy-T*s/2,B*s,T*s)+line(cx-1.6,cy,cx+1.6,cy,'dim')+line(cx,cy-1.6,cx,cy+1.6,'dim');
 const plan=drawingBlock('feet-plan','Montageansicht von unten',
  text(x,y-17,'Montageansicht von unten'+caption,'heading')+rect(x,y,W*s,D*s,'reference-envelope')
  +[X,W-X].flatMap(u=>[Y,D-Y].map(v=>foot(x+u*s,y+v*s))).join('')
  +dimX(x,x+W*s,y+D*s+9,y+D*s,W)+dimY(x-8,y,y+D*s,x,D)
  +dimX(x,x+X*s,y-7,y+Y*s,X)+dimY(x+W*s+8,y,y+Y*s,x+(W-X)*s,Y)
  +text(x,y+D*s+17,'Fußmitten ab Seitenkanten · je '+mm(X)+' mm')
  +text(x,y+D*s+22,'Fußmitten ab Vorder- und Hinterkante · je '+mm(Y)+' mm'));
 const side=drawingBlock('feet-elevation','Vorderansicht',text(right,y-17,'Vorderansicht'+caption,'heading')
  +line(right,y,right+W*s,y,'body')+rect(right+(X-B/2)*s,y,B*s,H*s)+rect(right+(W-X-B/2)*s,y,B*s,H*s)
  +dimY(right-8,y,y+H*s,right+(X-B/2)*s,H));
 const part=purchasedFootItem(model.p);
 const notes=drawingBlock('feet-spec','Zukaufteil',text(right,109,'Zukaufteil','heading')
  +text(right,116,'4 × '+part.item.slice(0,55))
  +(part.supplier?text(right,122,part.supplier.slice(0,60)):'')
  +(part.product?text(right,128,'Art.-Nr. '+part.product.slice(0,48)):'')
  +text(right,135,'Hüllmaß je Fuß · '+part.dimensions)
  +drawingTextField('mounting','Befestigungshinweise',text(right,145,'Fußumriss schematisch.')
  +text(right,150,'Befestigungsbohrungen nach Herstellerangabe.')));
 return ['<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><style>'+technicalLineStyles+
  'text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.reference-envelope{stroke:#181818;stroke-width:.25;stroke-dasharray:3 1.4;fill:none}.measure{paint-order:stroke;stroke:white;stroke-width:.55}</style>'+
  rect(6,6,285,198,'border')+line(6,26,291,26,'border')+text(12,14,title,'heading')+plan+side+notes+'</svg>'];
}
export function mountPurchasedFeet(root,options){
 return mountBaseWorkshop(root,options,{
  name,initialParams:purchasedFeetNew,buildModel:purchasedFeetModel,buildPages:purchasedFeetPages,statusImage:purchasedFeetStatusImage,
  drawingSignature:model=>JSON.stringify(Object.keys(fields).map(key=>model.p[key])),
  fields:({grid,field})=>[
   el('h4',{text:'Möbel und Füße'}),el('p',{text:'Vier gleiche Füße, symmetrisch angeordnet. Breite und Tiefe des Fußes beziehen sich auf seinen größten Umriss.'}),
   grid(fields,['width','depth','height','footWidth','footDepth']),
   el('h4',{text:'Abstände der Fußmitten'}),grid(fields,['offsetX','offsetY']),
   el('h4',{text:'Katalogangaben (optional)'}),
   el('div',{class:'kc-project-grid'},[
    field('item','Bezeichnung',{numeric:false}),field('supplier','Hersteller',{numeric:false}),field('product','Artikelnummer',{numeric:false})
   ])
  ],
  purchaseItem:purchasedFootItem,materialNote:()=>''
 });
}
