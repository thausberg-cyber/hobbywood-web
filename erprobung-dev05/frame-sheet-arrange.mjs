import {workshopElement as el} from './workshop-shell.mjs?v=weitere-vorlagen';
import {createDrawingSheetLayout,compactDrawingPages,preserveDrawingPlacement} from './core/drawing-sheet-layout.mjs?v=massstabsreihe';

const selector='[data-arrange-id]';
const svgNamespace='http://www.w3.org/2000/svg';
const parseSvg=source=>new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
const keyOf=element=>element.dataset.arrangeKey||element.dataset.arrangeId;
const hasSectionLinks=svg=>svg.matches('[data-board-sheet],[data-wangen-sheet]');
const omittedKeys=values=>new Set(Array.isArray(values)?values.filter(key=>typeof key==='string'&&key):[]);

function translate(block,x,y){
 if(x||y)block.setAttribute('transform',`translate(${x} ${y})`);
 else block.removeAttribute('transform');
}

function positionFor(positions,id,origin,targets){
 const value=positions?.[id];
 const {sheet=origin,x=0,y=0}=Array.isArray(value)?{x:value[0],y:value[1]}:value??{};
 return targets.has(sheet)&&[x,y].every(v=>Number.isFinite(v)&&Math.abs(v)<=297)
  ?{sheet,x,y}:{sheet:origin,x:0,y:0};
}

function scopeRules(css,scope,filter=''){
 return css.replace(/([^{}]+)\{([^{}]*)\}/g,(_,selectors,rules)=>
  selectors.split(',').map(selector=>scope+selector.trim()+filter).join(',')+'{'+rules+'}');
}

export function arrangeFramePages(pages,positions,{hiddenSheets=[],excludedKeys=[],keepHidden=false}={}){
 const excluded=omittedKeys(excludedKeys);
 if(!Object.keys(positions??{}).length&&!hiddenSheets.length&&!excluded.size)return pages;
 const omittedSections=new Set(),omittedSources=new Set();
 const sheets=new Map();
 for(const [index,source] of pages.entries()){
  if(!source.includes('data-arrange-area='))continue;
  const svg=parseSvg(source);
  const defs=Array.from(svg.querySelectorAll(':scope > defs'));
  const styles=Array.from(svg.querySelectorAll(':scope > style:not([data-drawing-standard-style])'));
  sheets.set(index,{svg,defs,styles,css:styles.map(style=>style.textContent).join('\n'),
   blocks:Array.from(svg.querySelectorAll(selector)),changed:false,incoming:false});
 }
 for(const [origin,source] of sheets){
  for(const block of source.blocks){
   if(excluded.has(keyOf(block))){
    if(hasSectionLinks(source.svg)){
     for(const node of block.querySelectorAll('[data-section-detail]'))omittedSections.add(node.dataset.sectionDetail);
     for(const node of block.querySelectorAll('[data-section-source]'))omittedSources.add(node.dataset.sectionSource);
    }
    block.remove();
    source.changed=true;
    continue;
   }
   const id=block.dataset.arrangeId;
   const {sheet,x,y}=positionFor(positions,id,origin,sheets);
   if(origin===sheet&&!x&&!y)continue;
   translate(block,x,y);
   source.changed=true;
   if(origin===sheet)continue;
   const target=sheets.get(sheet);
   const prefix='arranged-'+id+'-';
   const css=document.createElementNS(svgNamespace,'style');
   // The receiving sheet's drawing classes can have different line and text styles.
   const renameReferences=value=>value.replace(/url\(#([^)]*)\)/g,(_,ref)=>'url(#'+prefix+ref+')');
   css.textContent=scopeRules(renameReferences(source.css),`:where([data-arrange-from="${id}"]) `);
   block.setAttribute('data-arrange-from',id);
   for(const definitions of source.defs)block.prepend(definitions.cloneNode(true));
   for(const node of block.querySelectorAll('[id]'))node.id=prefix+node.id;
   for(const node of block.querySelectorAll('*')){
    for(const attr of node.attributes){
     if(attr.value.includes('url(#'))node.setAttribute(attr.name,renameReferences(attr.value));
     else if(attr.localName==='href'&&attr.value.startsWith('#'))node.setAttributeNS(attr.namespaceURI,attr.name,'#'+prefix+attr.value.slice(1));
    }
   }
   block.prepend(css);
   target.svg.append(block);
   target.incoming=target.changed=true;
  }
 }
 for(const {styles,incoming} of sheets.values()){
  if(incoming)for(const style of styles)
   style.textContent=scopeRules(style.textContent,'',':where(:not([data-arrange-from] *))');
 }
 // Keep original sheet indices as placement targets. Number only the pages that are exported.
 const retired=new Set(hiddenSheets.filter(index=>sheets.has(index)&&!sheets.get(index).svg.querySelector(selector)));
 const order=new Map(pages.map((_,index)=>index).filter(index=>!retired.has(index)).map((index,number)=>[index,number+1]));
 for(const [index,sheet] of sheets){
  if(sheet.changed)globalThis.Dev05DrawingStandard.styleSheet(sheet.svg);
  const number=sheet.svg.querySelector('[data-sheet-number]');
  if(!number||!order.has(index))continue;
  const label=order.get(index)+'/'+order.size;
  if(number.textContent!==label){number.textContent=label;sheet.changed=true;}
 }
 const sectionLocations=new Map(),detailLocations=new Map();
 for(const [index,{svg}] of sheets){
  if(!hasSectionLinks(svg))continue;
  for(const node of svg.querySelectorAll('[data-section-source]'))sectionLocations.set(node.dataset.sectionSource,index);
  for(const node of svg.querySelectorAll('[data-section-detail]'))detailLocations.set(node.dataset.sectionDetail,index);
 }
 for(const sheet of sheets.values()){
  if(!hasSectionLinks(sheet.svg))continue;
  for(const group of sheet.svg.querySelectorAll('[data-section-source],[data-section-detail]')){
   const index=group.dataset.sectionSource?detailLocations.get(group.dataset.sectionSource):sectionLocations.get(group.dataset.sectionDetail);
   if(index===undefined){
    if(group.dataset.sectionSource&&omittedSections.has(group.dataset.sectionSource)){
     group.remove();
     sheet.changed=true;
    }else if(group.dataset.sectionDetail&&omittedSources.has(group.dataset.sectionDetail)){
     for(const label of group.querySelectorAll('text'))if(/\bBlatt \d+\b/u.test(label.textContent)){
      if(/Schnittlage|Blickrichtung/u.test(label.textContent))label.remove();
      else label.textContent=label.textContent.replace(/\s*[·,]?\s*Blatt \d+\b[.]?/u,'');
      sheet.changed=true;
     }
    }
    continue;
   }
   for(const label of group.querySelectorAll('text')){
    const next=label.textContent.replace(/\bBlatt \d+\b/u,'Blatt '+order.get(index));
    if(next!==label.textContent){label.textContent=next;sheet.changed=true;}
   }
  }
 }
 const serializer=new XMLSerializer();
 const arranged=pages.map((source,index)=>{
  const sheet=sheets.get(index);
  if(sheet)return sheet.changed?serializer.serializeToString(sheet.svg):source;
  if(!retired.size)return source;
  const svg=parseSvg(source),label=svg.querySelector('[data-sheet-number]');
  if(!label)return source;
  label.textContent=order.get(index)+'/'+order.size;
  return serializer.serializeToString(svg);
 });
 return keepHidden?arranged:arranged.filter((_,index)=>!retired.has(index));
}

const bbox=element=>{
 const {x,y,width,height}=element.getBBox();
 return [x,y,x+width,y+height];
};
const moved=([l,t,r,b],{x,y})=>[l+x,t+y,r+x,b+y];
const intersection=([l,t,r,b],[L,T,R,B])=>
 Math.max(0,Math.min(r,R)-Math.max(l,L))*Math.max(0,Math.min(b,B)-Math.max(t,T));

function limits([l,t,r,b],[left,top,right,bottom]){
 return [left+.5-l,top+.5-t,right-.5-r,bottom-.5-b];
}

function findPosition(bounds,area,occupied){
 const [l,t,r,b]=bounds;
 const [minX,minY,maxX,maxY]=limits(bounds,area);
 const candidates=(min,max,values)=>[min,max,0,...values]
  .map(value=>Math.round(value*100)/100).filter(value=>value>=min-.005&&value<=max+.005);
 const xs=candidates(minX,maxX,occupied.flatMap(([L,,R])=>[L-r-1,R-l+1]));
 const ys=candidates(minY,maxY,occupied.flatMap(([,T,,B])=>[T-b-1,B-t+1]));
 const positions=ys.flatMap(y=>xs.map(x=>({x,y}))).sort((a,b)=>a.y-b.y||a.x-b.x);
 return positions.find(position=>occupied.every(other=>intersection(moved(bounds,position),other)<.01));
}

const extraSheetLimit=100;
export const extraFrameSheetCount=count=>Number.isInteger(count)?Math.max(0,Math.min(count,extraSheetLimit)):0;

export function openFrameSheetArrangement(buildPages,{positions,extraSheets:storedCount,extraFormats:storedFormats,hiddenSheets=[],excludedKeys=[]},save,{chooseFormat=false,checkBounds=false}={}){
 let extraSheets=extraFrameSheetCount(storedCount);
 const extraFormats=Array.from({length:extraSheets},(_,i)=>storedFormats?.[i]);
 let pages=buildPages(extraSheets,extraFormats);
 if(!pages.some(source=>source.includes('data-arrange-area=')))return;
 const draft={...positions},excluded=omittedKeys(excludedKeys);
 const hidden=new Set(hiddenSheets.filter(index=>Number.isInteger(index)&&index>=0&&index<pages.length-extraSheets));
 const sheets=new Map(),blocks=[];
 const visible=()=>Array.from(sheets.keys()).filter(index=>!hidden.has(index));
 const number=index=>index+1-[...hidden].filter(sheet=>sheet<index).length;
 const dialog=el('dialog',{class:'frame-sheet-arrange','aria-label':'Blatt anordnen'});
 const style=el('style',{text:`
  .frame-sheet-arrange{width:min(96vw,1120px);max-width:96vw;max-height:92vh;padding:14px;background:#faf9f5;border:1px solid #8a938b;border-radius:12px}
  .frame-sheet-arrange::backdrop{background:#10241db3}
  .frame-sheet-arrange header,.frame-sheet-arrange footer,.frame-arrange-transfer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .frame-sheet-arrange h2{flex:1;margin:0;font-size:1.25rem}
  .frame-sheet-arrange label,.frame-sheet-arrange button,.frame-sheet-arrange select{width:auto;margin:0}
  .frame-sheet-arrange p{margin:8px 0}
  .frame-sheet-arrange [hidden]{display:none}
  .frame-sheet-arrange .frame-arrange-status{min-height:1.4em}
  .frame-sheet-arrange .frame-arrange-preview{overflow:auto;max-height:58vh;border:1px solid #aeb8af;background:#e8ebe6}
 `});
 const option=(value,text)=>el('option',{value,text});
 const select=el('select',{'aria-label':'Blatt'});
 const addSheet=el('button',{type:'button',text:'Leeres A4-Blatt hinzufügen'});
 const removeSheet=el('button',{type:'button',text:'Leeres Blatt entfernen'});
 const restoreSheets=el('button',{type:'button',text:'Entfernte Blätter wieder anzeigen'});
 const format=el('select',{'aria-label':'Format für neues A4-Blatt'},[option('landscape','A4 quer'),option('portrait','A4 hoch')]);
 format.hidden=!chooseFormat;
 const item=el('select',{'aria-label':'Zeichnungselement'});
 const target=el('select',{'aria-label':'Zielblatt'});
 const transfer=el('button',{type:'button',text:'Auf anderes Blatt verschieben'});
 const removeItem=el('button',{type:'button',text:'Zeichnungselement entfernen'});
 const restoreItem=el('select',{'aria-label':'Entferntes Zeichnungselement'});
 const restoreButton=el('button',{type:'button',text:'Element wieder anzeigen'});
 const restoration=el('div',{class:'frame-arrange-transfer'},[restoreItem,restoreButton]);
 const transferRow=el('div',{class:'frame-arrange-transfer'},[item,target,transfer,removeItem]);
 const preview=el('div',{class:'frame-arrange-preview'});
 const shadow=preview.attachShadow({mode:'open'});
 const message=el('p',{class:'frame-arrange-status',role:'status'});
 const reset=el('button',{type:'button',text:'Automatisch anordnen'});
 const cancel=el('button',{type:'button',text:'Abbrechen'});
 const apply=el('button',{type:'button',class:'primary',text:'Anordnung übernehmen'});
 dialog.append(style,el('header',{},[el('h2',{text:'Blatt anordnen'}),select,format,addSheet,removeSheet]),
  el('p',{text:'Ansichten, Schnitte, Bohrbilder und Textfelder ziehen oder mit den Pfeiltasten verschieben. Die Bemaßung bewegt sich mit der Ansicht.'}),
  transferRow,
  preview,message,restoration,el('footer',{},[reset,restoreSheets,cancel,apply]));
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.addEventListener('cancel',event=>{if(apply.disabled)event.preventDefault();});
 dialog.showModal();
 readSheets();
 render();

 function readSheets(selected){
  sheets.clear();
  blocks.length=0;
  for(const [index,source] of pages.entries()){
   if(!source.includes('data-arrange-area='))continue;
   const svg=parseSvg(source);
   shadow.replaceChildren(svg);
   const area=svg.dataset.arrangeArea.split(' ').map(Number);
   const children=Array.from(svg.children);
   const fixed=children.filter(element=>element.localName==='text'||element.hasAttribute('data-arrange-fixed')).map(bbox);
   const retained=children.some(node=>{
    if(typeof node.getBBox!=='function'||node.matches('defs,style,title,desc,[data-project-sheet-header],[data-arrange-id],[data-arrange-fixed]'))return false;
    if(node.matches('g[data-label-area]')&&[...node.querySelectorAll('text,path,line,rect,polygon,circle')].every(child=>child.closest('[data-arrange-fixed]')))return false;
    const [left,top,right,bottom]=bbox(node);
    if(right<=area[0]||left>=area[2]||bottom<=area[1])return false;
    if(node.matches('rect')&&right-left>=area[2]-area[0]&&bottom-top>=area[3]-area[1])return false;
    if(/^(?:Kontrollmaß|Kontrolle:|\d+ mm Kontrollmaß|Verdeckte Kanten|Maße in mm|Alle Maße in mm|A4 ·|Planungsentwurf|A–A durch Band B1|Bandachsen eingezeichnet|Bandpositionen und Bohrmaße unter Anbauteile|Sockelansichten M 1:)/u.test(node.textContent.trim()))return false;
    if(top>=area[3]||node.matches('line,path')&&bottom-top<.1&&
     (right-left>=area[2]-area[0]||top>=area[3]-10))return false;
    return true;
   });
   sheets.set(index,{area,fixed,retained});
   for(const element of svg.querySelectorAll(selector))blocks.push({
    id:element.dataset.arrangeId,label:element.dataset.arrangeLabel,key:keyOf(element),bounds:bbox(element),origin:index
   });
  }
  for(const index of hidden)if(!sheets.has(index)||onSheet(index).length)hidden.delete(index);
  select.replaceChildren(...visible().map(index=>option(index,'Blatt '+number(index))));
  if(visible().includes(selected))select.value=String(selected);
  target.hidden=transfer.hidden=visible().length<2;
 }

 function positionOf(block){return positionFor(draft,block.id,block.origin,sheets);}
 function onSheet(index){return blocks.filter(block=>!excluded.has(block.key)&&positionOf(block).sheet===index);}
 function updatePosition(block,position){
  const {sheet,x,y}=position;
  if(sheet!==block.origin)draft[block.id]=position;
  else if(x||y)draft[block.id]=[x,y];
  else delete draft[block.id];
 }
 function collision(index){
  const otherBlocks=onSheet(index),{fixed}=sheets.get(index);
  for(const [i,block] of otherBlocks.entries()){
   const position=positionOf(block),current=moved(block.bounds,position);
   if(checkBounds&&draft[block.id]&&!fitsOnSheet(block,position,sheets.get(index).area))
    return '„'+block.label+'“ passt an dieser Position nicht auf das Blatt.';
   for(const other of otherBlocks.slice(i+1)){
    const prior=block.origin===index&&other.origin===index?intersection(block.bounds,other.bounds):0;
    if(intersection(current,moved(other.bounds,positionOf(other)))>prior+.1)
     return block.label+' und '+other.label+' überlappen sich.';
   }
   if(fixed.some(bounds=>intersection(current,bounds)>(block.origin===index?intersection(block.bounds,bounds):0)+.1))
    return block.label+' überdeckt einen Blatthinweis.';
  }
  return '';
 }
 function updateControls(){
  transfer.disabled=apply.disabled||!item.value||!target.value;
  removeItem.disabled=apply.disabled||!item.value;
  restoreButton.disabled=apply.disabled||!restoreItem.value;
 }
 function populateControls(index,selected){
  item.replaceChildren(option('','Zeichnungselement wählen'),...onSheet(index).map(block=>option(block.id,block.label)));
  item.value=onSheet(index).some(block=>block.id===selected)?selected:'';
  target.replaceChildren(option('','Zielblatt wählen'),...visible().filter(sheet=>sheet!==index).map(sheet=>option(sheet,'Blatt '+number(sheet))));
  addSheet.disabled=apply.disabled||extraSheets>=extraSheetLimit;
  removeSheet.hidden=visible().length<=1||onSheet(index).length>0;
  removeSheet.disabled=apply.disabled||sheets.get(index).retained;
  restoreSheets.hidden=!hidden.size;
  restoreSheets.disabled=apply.disabled;
  const removed=blocks.filter(block=>excluded.has(block.key));
  restoration.hidden=!removed.length;
  restoreItem.replaceChildren(option('','Entferntes Zeichnungselement wählen'),...removed.map(block=>option(block.key,block.label)));
  restoreItem.disabled=apply.disabled;
  updateControls();
 }
 select.onchange=()=>render();
 item.onchange=target.onchange=restoreItem.onchange=updateControls;
 cancel.onclick=()=>dialog.close();
 addSheet.onclick=()=>{
  const origin=Number(select.value),selected=item.value;
  extraFormats.push(chooseFormat?format.value:undefined);
  pages=buildPages(++extraSheets,extraFormats);
  readSheets(selected?origin:pages.length-1);
  render(selected);
  if(selected)target.value=String(pages.length-1);
  updateControls();
  message.textContent='Leeres A4-Blatt als Blatt '+number(pages.length-1)+' hinzugefügt.';
  (selected?transfer:select).focus();
 };
 removeSheet.onclick=()=>{
  const index=Number(select.value);
  if(visible().length<=1||onSheet(index).length||sheets.get(index).retained)return;
  const next=visible().find(sheet=>sheet>index)??visible().filter(sheet=>sheet<index).at(-1);
  if(index<pages.length-extraSheets){
   hidden.add(index);
   readSheets(next);
  }else{
   for(const [id,value] of Object.entries(draft))
    if(value?.sheet>index)draft[id]={...value,sheet:value.sheet-1};
   extraFormats.splice(index-(pages.length-extraSheets),1);
   pages=buildPages(--extraSheets,extraFormats);
   readSheets(next>index?next-1:next);
  }
  render();
  message.textContent='Leeres Blatt entfernt.';
  select.focus();
 };
 restoreSheets.onclick=()=>{
  const index=Number(select.value);
  hidden.clear();
  readSheets(index);
  render();
  message.textContent='Originalblätter wieder angezeigt.';
 };
 reset.onclick=()=>{
  const index=Number(select.value);
  for(const block of blocks)if(block.origin===index||positionOf(block).sheet===index){
   hidden.delete(block.origin);
   delete draft[block.id];
  }
  readSheets(index);
  render();
 };
 transfer.onclick=()=>{
  const block=blocks.find(block=>block.id===item.value),sheet=Number(target.value);
  const {area,fixed}=sheets.get(sheet);
  const occupied=fixed.concat(onSheet(sheet).map(other=>moved(other.bounds,positionOf(other))));
  const position=findPosition(block.bounds,area,occupied);
  if(!position){
   message.textContent='Auf Blatt '+number(sheet)+' ist bei diesem Maßstab kein freier Platz für „'+block.label+'“.';
   return;
  }
  updatePosition(block,{sheet,...position});
  select.value=String(sheet);
  render(block.id);
  if(!message.textContent)message.textContent=block.label+' auf Blatt '+number(sheet)+' verschoben.';
 };
 removeItem.onclick=()=>{
  const block=blocks.find(block=>block.id===item.value);
  if(!block)return;
  excluded.add(block.key);
  render();
  message.textContent='„'+block.label+'“ wird aus der Werkzeichnung entfernt.';
  item.focus();
 };
 restoreButton.onclick=()=>{
  const block=blocks.find(block=>block.key===restoreItem.value);
  if(!block)return;
  const position=positionOf(block);
  excluded.delete(block.key);
  hidden.delete(position.sheet);
  readSheets(position.sheet);
  render(block.id);
  if(!message.textContent)message.textContent='„'+block.label+'“ wird wieder angezeigt.';
  item.focus();
 };
 apply.onclick=async()=>{
  [select,item,target,transfer,removeItem,restoreItem,restoreButton,addSheet,removeSheet,restoreSheets,reset,cancel,apply].forEach(control=>control.disabled=true);
  try{
   for(const index of visible()){
    const issue=collision(index);
    if(issue)throw Error('Blatt '+number(index)+' · '+issue);
   }
   const hiddenSheets=[...hidden].sort((a,b)=>a-b);
   const arranged=arrangeFramePages(pages,draft,{hiddenSheets,excludedKeys:[...excluded],keepHidden:true}),layout=createDrawingSheetLayout(document);
   try{
    arranged.forEach((source,index)=>{
     if(!hidden.has(index)&&source!==pages[index]&&!layout.fit(source)&&layout.outside.length)
      throw Error('Auf Blatt '+number(index)+' liegt „'+layout.problem+'“ außerhalb des Blatts.');
    });
   }finally{layout.close();}
   const placement=checkBounds?snapshotPlacement(blocks,sheets,draft,pages.length-extraSheets):{};
   const formats=checkBounds||chooseFormat?{extraFormats:sheetFormats(pages.slice(pages.length-extraSheets))}:{};
   await save({positions:draft,extraSheets,hiddenSheets,excludedKeys:[...excluded],...placement,...formats});
   dialog.close();
  }catch(error){message.textContent=error.message;}
  finally{
   [select,item,target,restoreSheets,reset,cancel,apply].forEach(control=>control.disabled=false);
   addSheet.disabled=extraSheets>=extraSheetLimit;
   populateControls(Number(select.value),item.value);
  }
 };

 function render(selected){
  const index=Number(select.value),svg=parseSvg(arrangeFramePages(pages,draft,{hiddenSheets:[...hidden],excludedKeys:[...excluded],keepHidden:true})[index]);
  const styles=el('style',{text:`
   svg{display:block;width:100%;height:auto;margin:auto;min-width:340px;max-width:${svg.viewBox.baseVal.width===210?'680px':'none'}}
   .arrange-handle{cursor:grab;touch-action:none;fill:#286f4410;stroke:#286f44;stroke-width:.4;stroke-dasharray:1.1 .7}
   .arrange-handle:hover,.arrange-handle:focus{fill:#286f4420;stroke-width:.8;outline:none}
   .arrange-handle:active{cursor:grabbing}
  `});
  shadow.replaceChildren(styles,svg);
  const area=sheets.get(index).area,overlays=document.createElementNS(svgNamespace,'g');
  const point=event=>new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  populateControls(index,selected);
  for(const element of svg.querySelectorAll(selector)){
   const block=blocks.find(item=>item.id===element.dataset.arrangeId);
   const handle=document.createElementNS(svgNamespace,'rect');
   const [left,top,right,bottom]=block.bounds;
   for(const [key,value] of Object.entries({x:left-.45,y:top-.45,width:right-left+.9,height:bottom-top+.9,
    class:'arrange-handle',tabindex:'0',role:'button','aria-label':block.label+' verschieben'}))
    handle.setAttribute(key,value);
   const title=document.createElementNS(svgNamespace,'title');
   title.textContent=block.label;
   handle.append(title);
   overlays.append(handle);
   const paint=({x,y})=>{
    translate(element,x,y);
    translate(handle,x,y);
   };
   paint(positionOf(block));
   const move=(x,y)=>{
    if(apply.disabled)return;
    const clamp=(v,min,max)=>Math.min(max,Math.max(min,Math.round(v*2)/2));
    let [minX,minY,maxX,maxY]=limits(block.bounds,area);
    // Keep an existing native position available for drawings laid out close to the frame.
    if(block.origin===index){
     minX=Math.min(0,minX);minY=Math.min(0,minY);
     maxX=Math.max(0,maxX);maxY=Math.max(0,maxY);
    }
    const position={sheet:index,x:clamp(x,minX,maxX),y:clamp(y,minY,maxY)};
    updatePosition(block,position);
    paint(position);
    message.textContent=collision(index);
   };
   handle.addEventListener('focus',()=>{item.value=block.id;updateControls();});
   handle.addEventListener('pointerdown',event=>{
    if(event.button!==0||apply.disabled)return;
    const origin=point(event),{x,y}=positionOf(block);
    handle.focus();
    handle.setPointerCapture(event.pointerId);
    handle.onpointermove=next=>{
     const destination=point(next);
     move(x+destination.x-origin.x,y+destination.y-origin.y);
    };
   });
   handle.addEventListener('lostpointercapture',()=>{handle.onpointermove=null;});
   handle.addEventListener('keydown',event=>{
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!direction)return;
    event.preventDefault();
    const {x,y}=positionOf(block),step=event.shiftKey?5:1;
    move(x+direction[0]*step,y+direction[1]*step);
   });
  }
  svg.append(overlays);
  message.textContent=collision(index)||(!onSheet(index).length&&sheets.get(index).retained?'Dieses Blatt enthält noch fest platzierte Zeichnungsangaben.':'');
 }
}


const boardViews={plan:'Draufsicht',front:'Vorderansicht',side:'Seitenansicht'};

export function prepareBoardArrangementPages(rawPages,extraSheets){
 const serializer=new XMLSerializer(),keys=new Map();
 const pages=rawPages.map((source,index)=>{
  const svg=parseSvg(source),doc=svg.ownerDocument;
  if(svg.localName!=='svg')return source;
  const {w,h}=sheetSize(svg);
  svg.setAttribute('data-arrange-area',`9 30 ${w-9} ${h-9}`);
  svg.setAttribute('data-board-sheet','');
  const top=Array.from(svg.children),view=new Map(top.filter(node=>node.dataset.view).map(node=>[node.dataset.view,node]));
  for(const node of top){
   const anchor=node.dataset.boardViewAnchor||(node.matches('[data-section-source],[data-detail-source]')?'plan':null);
   if(view.has(anchor))view.get(anchor).append(node);
  }
  const wrap=(nodes,key,label)=>{
   if(!nodes.length)return;
   const group=doc.createElementNS(svgNamespace,'g');
   group.setAttribute('data-arrange-id','board-'+(index+1)+'-'+key);
   const name=nodes[0].dataset.sectionDetail?'section/'+nodes[0].dataset.sectionDetail:key;
   const ordinal=(keys.get(name)??0)+1;
   keys.set(name,ordinal);
   group.setAttribute('data-arrange-key',name+'/'+ordinal);
   group.setAttribute('data-arrange-label',label);
   nodes[0].before(group);
   group.append(...nodes);
  };
  const lowerNotes=[];
  const isolated=Array.from(svg.children).some(node=>node.matches('[data-section-detail="B1-B1"]'));
  if(!isolated)for(const [i,node] of Array.from(svg.children).entries()){
   const {view,sectionDetail,boardArrange,trayRimDetail,cutDimension}=node.dataset;
   if(view&&boardViews[view])wrap([node],view,boardViews[view]);
   else if(boardArrange)wrap([node],boardArrange,node.dataset.boardArrangeLabel||'Hinweise');
   else if(sectionDetail)wrap([node],'schnitt-'+i,'Schnitt '+sectionDetail.replaceAll('-','–'));
   else if(trayRimDetail)wrap([node],'hutrand-'+trayRimDetail,trayRimDetail==='left'?'Hutrand links':'Hutrand rechts');
   else if(cutDimension)wrap([node],'bohrbild-'+i,'Bohrung '+cutDimension);
   else if(node.localName==='text'&&Number(node.getAttribute('y'))>=48&&
    !/^(?:Kontroll|Alle Maße|Druck|Planungsentwurf|DIN-|Blatt )/u.test(node.textContent.trim()))lowerNotes.push(node);
  }
  if(isolated){
   const elements=Array.from(svg.children).filter(node=>node.matches('g[data-section-detail]')||
    node.localName==='text'&&Number(node.getAttribute('y'))>=42&&Number(node.getAttribute('y'))<180);
   wrap(elements,'bohrung','Bohrungsschnitt B1–B1');
  }else if(!svg.querySelector(selector)&&svg.querySelector('[data-drawing-text-field]')){
   const geometry=Array.from(svg.children).filter(node=>{
    if(node.matches('defs,style,title,desc,[data-project-sheet-header],[data-drawing-text-field]'))return false;
    if(node.matches('rect')&&Number(node.getAttribute('width'))>=w-14&&Number(node.getAttribute('height'))>=h-14)return false;
    if(node.matches('line')&&Number(node.getAttribute('x1'))<=8&&Number(node.getAttribute('x2'))>=w-8)return false;
    if(node.matches('text')&&node.hasAttribute('y')&&!node.hasAttribute('transform')){
     const y=Number(node.getAttribute('y'));
     if(y<=25||y>=h-18)return false;
    }
    return true;
   });
   wrap(geometry,'detail','Ansichten und Bemaßung');
  }else if(lowerNotes.length&&!view.size){
   wrap(lowerNotes,'hinweise','Hinweise und Maßangaben');
  }
  return serializer.serializeToString(svg);
 });
 const blank='<svg xmlns="'+svgNamespace+'" width="297mm" height="210mm" viewBox="0 0 297 210" data-arrange-area="9 30 288 201" data-board-sheet=""><rect x="6" y="6" width="285" height="198" fill="white" stroke="#111" stroke-width=".3"/></svg>';
 return [...pages,...Array.from({length:extraFrameSheetCount(extraSheets)},()=>blank)];
}

function sheetSize(svg){
 const [, ,w,h]=svg.getAttribute('viewBox').split(/\s+/).map(Number);
 return {w,h};
}


export function prepareCabinetArrangementPages(rawPages,extraSheets,extraFormats=[]){
 const serializer=new XMLSerializer(),keys=new Map();
 const pages=rawPages.map((source,index)=>{
  const svg=parseSvg(source),doc=svg.ownerDocument;
  if(svg.localName!=='svg')return source;
  const {w,h}=sheetSize(svg);
  if(!((w===297&&h===210)||(w===210&&h===297)))return source;
  svg.setAttribute('data-arrange-area',`8 27 ${w-8} ${h-10}`);
  const nodes=Array.from(svg.children);
  const ids=new Map();
  for(const node of svg.querySelectorAll('[data-drawing-block]')){
   const wrapper=doc.createElementNS(svgNamespace,'g');
   const key=node.dataset.drawingBlock;
   const context=node.closest('[data-drawing-context]')?.getAttribute('data-drawing-context');
   const stable=context?context+'/'+key:key;
   const occurrence=(keys.get(stable)??0)+1;
   keys.set(stable,occurrence);
   wrapper.setAttribute('data-arrange-key',stable+'/'+occurrence);
   const former=node.dataset.drawingFormerBlock;
   if(former)wrapper.setAttribute('data-arrange-former-key',(context?context+'/':'')+former+'/'+occurrence);
   const ordinal=(ids.get(key)??0)+1;
   ids.set(key,ordinal);
   wrapper.setAttribute('data-arrange-id','cabinet-'+(index+1)+'-'+key+(ordinal>1?'-'+ordinal:''));
   wrapper.setAttribute('data-arrange-label',node.dataset.drawingBlockLabel);
   const transforms=[];
   for(let parent=node.parentElement;parent!==svg;parent=parent.parentElement)
    if(parent.hasAttribute('transform'))transforms.unshift(parent.getAttribute('transform'));
   if(transforms.length){
    const geometry=doc.createElementNS(svgNamespace,'g');
    geometry.setAttribute('transform',transforms.join(' '));
    geometry.append(node);
    wrapper.append(geometry);
   }else wrapper.append(node);
   svg.append(wrapper);
  }
  for(const group of Array.from(svg.querySelectorAll('g[data-label-area]')).reverse())
   if(!group.children.length)group.remove();
  // Existing detail pages that consist of one view keep their geometry and callouts together.
  if(!svg.querySelector(selector)){
   const content=nodes.filter(node=>{
    if(node.matches('defs,style,title,desc,[data-project-sheet-header]'))return false;
    if(node.matches('rect')&&Number(node.getAttribute('width'))>=w-14&&Number(node.getAttribute('height'))>=h-14)return false;
    if(node.matches('line')&&Number(node.getAttribute('x1'))<=8&&Number(node.getAttribute('x2'))>=w-8)return false;
    if(node.matches('text')&&node.hasAttribute('y')&&!node.hasAttribute('transform')){
     const y=Number(node.getAttribute('y'));
     if(y<=25||y>=h-18)return false;
    }
    return true;
   });
   if(content.length){
    const block=doc.createElementNS(svgNamespace,'g');
    block.setAttribute('data-arrange-id','cabinet-'+(index+1)+'-detail');
    const caption=svg.getAttribute('aria-label')||'Detailzeichnung';
    const occurrence=(keys.get(caption)??0)+1;
    keys.set(caption,occurrence);
    block.setAttribute('data-arrange-key',caption+'/'+occurrence);
    block.setAttribute('data-arrange-label',caption);
    content[0].before(block);block.append(...content);
   }
  }
  return serializer.serializeToString(svg);
 });
 const blank=(format)=>{
  const [w,h]=format==='portrait'?[210,297]:[297,210];
  return `<svg xmlns="${svgNamespace}" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" data-arrange-area="8 27 ${w-8} ${h-10}"><rect x="6" y="6" width="${w-12}" height="${h-12}" fill="white" stroke="#111" stroke-width=".3"/></svg>`;
 };
 return [...pages,...Array.from({length:extraFrameSheetCount(extraSheets)},(_,i)=>blank(extraFormats[i]))];
}

function prepareDrawingTextFields(pages){
 const serializer=new XMLSerializer(),seen=new Map();
 return pages.map((source,index)=>{
  if(!source.includes('data-drawing-text-field='))return source;
  const svg=parseSvg(source);
  let count=0;
  for(const field of svg.querySelectorAll('[data-drawing-text-field]')){
   const parent=field.closest(selector);
   const id=field.dataset.drawingTextField;
   const base=parent?keyOf(parent)+'/text/'+id:'text/'+id;
   const ordinal=(seen.get(base)??0)+1;
   seen.set(base,ordinal);
   const wrapper=svg.ownerDocument.createElementNS(svgNamespace,'g');
   wrapper.setAttribute('data-arrange-id','text-'+(index+1)+'-'+(++count));
   wrapper.setAttribute('data-arrange-key',base+'/'+ordinal);
   wrapper.setAttribute('data-arrange-label',field.dataset.drawingTextLabel+' · Textfeld');
   if(parent)wrapper.setAttribute('data-arrange-former-key',keyOf(parent));
   wrapper.setAttribute('data-arrange-text-field','');
   const transforms=[];
   for(let node=field.parentElement;node!==svg;node=node.parentElement)
    if(node.hasAttribute('transform'))transforms.unshift(node.getAttribute('transform'));
   if(transforms.length){
    const geometry=svg.ownerDocument.createElementNS(svgNamespace,'g');
    geometry.setAttribute('transform',transforms.join(' '));
    geometry.append(field);
    wrapper.append(geometry);
   }else wrapper.append(field);
   svg.append(wrapper);
  }
  return serializer.serializeToString(svg);
 });
}

function fitsOnSheet(block,position,area){
 const [left,top,right,bottom]=limits(block.bounds,area);
 // A native view may have been laid out against the frame already.
 const own=position.sheet===block.origin,tolerance=.1;
 return position.x>= (own?Math.min(0,left):left)-tolerance
  && position.y>= (own?Math.min(0,top):top)-tolerance
  && position.x<= (own?Math.max(0,right):right)+tolerance
  && position.y<= (own?Math.max(0,bottom):bottom)+tolerance;
}

function snapshotPlacement(blocks,sheets,positions,originalCount){
 return {originalCount,anchors:Object.fromEntries(blocks.filter(block=>positions[block.id]&&block.key).map(block=>{
  const {sheet,x,y}=positionFor(positions,block.id,block.origin,sheets);
  return [block.id,{key:block.key,label:block.label,sheet,x:block.bounds[0]+x,y:block.bounds[1]+y}];
 }))};
}

function sheetFormats(pages){
 return pages.map(source=>{const {w,h}=sheetSize(parseSvg(source));return w<h?'portrait':'landscape';});
}

function measureArrangement(pages){
 const host=el('div',{'aria-hidden':'true',style:'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none'});
 const shadow=host.attachShadow({mode:'closed'}),sheets=new Map(),blocks=[];
 document.body.append(host);
 try{
  pages.forEach((source,origin)=>{
   const svg=parseSvg(source);
   if(!svg.hasAttribute('data-arrange-area'))return;
   shadow.replaceChildren(svg);
   sheets.set(origin,{area:svg.dataset.arrangeArea.split(' ').map(Number),
    fixed:Array.from(svg.children).filter(node=>node.localName==='text'||node.hasAttribute('data-arrange-fixed')).map(bbox)});
   for(const node of svg.querySelectorAll(selector))blocks.push({
    origin,id:node.dataset.arrangeId,key:keyOf(node),formerKey:node.dataset.arrangeFormerKey,textField:node.hasAttribute('data-arrange-text-field'),label:node.dataset.arrangeLabel,bounds:bbox(node)
   });
  });
  return {sheets,blocks};
 }finally{host.remove();}
}

function adaptArrangement(value,pages,originalCount){
 const {sheets,blocks}=measureArrangement(pages);
 const byKey=new Map(blocks.map(block=>[block.key,block])),byId=new Map(blocks.map(block=>[block.id,block]));
 const previousCount=value.originalCount??originalCount;
 const positions={},issues=[],excluded=omittedKeys(value.excludedKeys);
 for(const [id,delta] of Object.entries(value.positions??{})){
  const anchor=value.anchors?.[id];
  const block=anchor?byKey.get(anchor.key):byId.get(id);
  if(!block){
   // Older base drawings stored cutting-list fields as movable blocks.
   if((anchor&&['lengths/1','parts/1'].includes(anchor.key))||/^cabinet-\d+-lengths$/u.test(id))continue;
   if(anchor&&excluded.has(anchor.key))continue;
   issues.push(anchor?'„'+anchor.label+'“ ist in der aktuellen Werkzeichnung nicht mehr vorhanden.':'Eine gespeicherte Ansicht lässt sich der aktuellen Werkzeichnung nicht mehr zuordnen.');
   continue;
  }
  const numberedOrigin=Number(/^(?:cabinet|board)-(\d+)-/u.exec(id)?.[1])-1;
  const former=Number.isInteger(numberedOrigin)?numberedOrigin:block.origin;
  const sourceSheet=anchor?.sheet??(Array.isArray(delta)?former:delta?.sheet);
  if(!Number.isInteger(sourceSheet)||sourceSheet<0)continue;
  const sheet=sourceSheet>=previousCount?originalCount+sourceSheet-previousCount:sourceSheet;
  if(!sheets.has(sheet)||(sourceSheet<previousCount&&sheet>=originalCount)){
   if(excluded.has(block.key))continue;
   issues.push('Blatt '+(sourceSheet+1)+' für „'+block.label+'“ fehlt im neuen Zeichnungssatz.');
   continue;
  }
  const x=anchor?anchor.x-block.bounds[0]:Array.isArray(delta)?delta[0]:delta.x;
  const y=anchor?anchor.y-block.bounds[1]:Array.isArray(delta)?delta[1]:delta.y;
  if([x,y].every(offset=>Number.isFinite(offset)&&Math.abs(offset)<=297))positions[block.id]={sheet,x,y};
  else if(!excluded.has(block.key))issues.push('Die gespeicherte Position von „'+block.label+'“ liegt außerhalb von Blatt '+(sheet+1)+'.');
 }
 if(!value.splitDrawingBlocks||!value.separateTextFields){
  for(const block of blocks){
   if(block.textField?value.separateTextFields:value.splitDrawingBlocks)continue;
   const parent=byKey.get(block.formerKey);
   if(!parent)continue;
   if(excluded.has(parent.key))excluded.add(block.key);
   if(!positions[block.id]&&positions[parent.id])positions[block.id]={...positions[parent.id]};
  }
 }
 const onSheet=index=>blocks.filter(block=>!excluded.has(block.key)&&positionFor(positions,block.id,block.origin,sheets).sheet===index);
 const hiddenSheets=(value.hiddenSheets??[]).filter(index=>index<originalCount&&sheets.has(index)&&!onSheet(index).length);
 const sheetNumber=index=>index+1-hiddenSheets.filter(hidden=>hidden<index).length;
 for(const block of blocks.filter(block=>positions[block.id]&&!excluded.has(block.key))){
  const pos=positions[block.id],sheet=sheets.get(pos.sheet),name='Blatt '+sheetNumber(pos.sheet)+' · „'+block.label+'“';
  if(!fitsOnSheet(block,pos,sheet.area)){
   issues.push(name+' passt an dieser Position nicht mehr auf das Blatt.');
   continue;
  }
  const bounds=moved(block.bounds,pos);
  const collided=onSheet(pos.sheet).find(other=>{
   if(other===block)return false;
   const native=block.origin===pos.sheet&&other.origin===pos.sheet?intersection(block.bounds,other.bounds):0;
   return intersection(bounds,moved(other.bounds,positionFor(positions,other.id,other.origin,sheets)))>native+.1;
  });
  if(collided)issues.push(name+' überlappt „'+collided.label+'“.');
  else if(sheet.fixed.some(fixed=>intersection(bounds,fixed)>(block.origin===pos.sheet?intersection(block.bounds,fixed):0)+.1))
   issues.push(name+' überdeckt einen Blatthinweis.');
 }
 return {positions,hiddenSheets,excludedKeys:[...excluded],issue:[...new Set(issues)].join(' ')};
}

export function createProjectSheetArrangement({
 rawPages,formatSheets,signature,load,save,preparePages=prepareCabinetArrangementPages,
 legacySignature=value=>value.signature,onRemember=()=>{},chooseFormat=true
}){
 let legacy=null;
 const currentLayout=(value,raw)=>value.drawingScaleSeries===1&&legacySignature(value)===signature()&&
  (value.separateTextFields||!raw.some(page=>page.includes('data-drawing-text-field=')));
 const build=(raw,count,formats,compact)=>{
  const source=compact?compactDrawingPages(document,formatSheets(raw)):raw;
  return prepareDrawingTextFields(formatSheets(preparePages(source,count,formats)));
 };
 const remember=()=>{
  const value=load();
  if(!value||value.anchors||legacy?.source===value||legacySignature(value)!==signature())return;
  const raw=rawPages(),pages=build(raw,value.extraSheets,value.extraFormats,value.compactSheetLayout);
  const {blocks,sheets}=measureArrangement(pages);
  legacy={source:value,value:{...value,signature:signature(),extraFormats:sheetFormats(pages.slice(raw.length)),
   ...snapshotPlacement(blocks,sheets,value.positions??{},raw.length)}};
  onRemember(legacy.value,value);
 };
 const stored=()=>{const value=load();return legacy&&legacy.source===value?legacy.value:value;};
 const pages=({keepHidden=false}={})=>{
  const raw=rawPages(),value=stored();
  if(!value)return {pages:formatSheets(raw),issue:'',hiddenSheets:[]};
  const source=build(raw,value.extraSheets,value.extraFormats,value.compactSheetLayout).map(preserveDrawingPlacement);
  const layout=currentLayout(value,raw)?value:adaptArrangement(value,source,raw.length);
  const hiddenSheets=layout.hiddenSheets??[];
  return {pages:arrangeFramePages(source,layout.positions,{hiddenSheets,excludedKeys:layout.excludedKeys,keepHidden}),issue:layout.issue??'',hiddenSheets};
 };
 const open=changed=>{
  const key=signature(),raw=rawPages(),value=stored();
  const compact=value?Boolean(value.compactSheetLayout):true;
  const buildDraft=(count,formats)=>build(raw,count,formats,compact);
  const adapted=value&&!currentLayout(value,raw)?adaptArrangement(value,buildDraft(value.extraSheets,value.extraFormats),raw.length):null;
  openFrameSheetArrangement(buildDraft,{...value,...adapted},async draft=>{
   if(key!==signature())throw Error('Die Konstruktion wurde geändert. Bitte „Blatt anordnen“ erneut öffnen.');
   const next=draft.extraSheets||draft.hiddenSheets.length||draft.excludedKeys.length||Object.keys(draft.positions).length?{...draft,signature:key,splitDrawingBlocks:true,separateTextFields:true,drawingScaleSeries:1,...(compact?{compactSheetLayout:true}:{})}:null;
   await save(next);
   changed();
  },{chooseFormat,checkBounds:true});
 };
 return {pages,open,stored,remember};
}


export function prepareFrameArrangementPages(rawPages,extraSheets,extraFormats=[]){
 if(!rawPages.length)return rawPages;
 const native=sheetSize(parseSvg(rawPages[0]));
 const blank=format=>{
  const [w,h]=format==='portrait'?[210,297]:format==='landscape'?[297,210]:[native.w,native.h];
  return `<svg xmlns="${svgNamespace}" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" data-arrange-area="8 27 ${w-8} ${h-17}"><rect x="7" y="6" width="${w-14}" height="${h-12}" fill="white" stroke="#111" stroke-width=".25"/></svg>`;
 };
 return [...rawPages,...Array.from({length:extraFrameSheetCount(extraSheets)},(_,i)=>blank(extraFormats[i]))];
}
