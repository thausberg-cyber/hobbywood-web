import {workshopElement as el} from './workshop-shell.mjs?v=weitere-vorlagen';
import {createDrawingSheetLayout} from './core/drawing-sheet-layout.mjs?v=layout-standard';

const selector='[data-arrange-id]';
const svgNamespace='http://www.w3.org/2000/svg';

function translate(block,position){
 const [x,y]=position;
 if(x||y)block.setAttribute('transform',`translate(${x} ${y})`);
 else block.removeAttribute('transform');
}

export function arrangeFramePages(pages,positions){
 if(!Object.keys(positions??{}).length)return pages;
 return pages.map(source=>{
  if(!source.includes(' data-arrange-id='))return source;
  const svg=new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
  let changed=false;
  for(const block of svg.querySelectorAll(selector)){
   const position=positions[block.dataset.arrangeId];
   if(Array.isArray(position)&&position.length===2&&position.some(Boolean)&&position.every(value=>Number.isFinite(value)&&Math.abs(value)<=297)){
    translate(block,position);
    changed=true;
   }
  }
  return changed?new XMLSerializer().serializeToString(svg):source;
 });
}

const bbox=element=>{
 const {x,y,width,height}=element.getBBox();
 return [x,y,x+width,y+height];
};
const moved=([left,top,right,bottom],[x,y])=>[left+x,top+y,right+x,bottom+y];
const intersection=([l,t,r,b],[L,T,R,B])=>
 Math.max(0,Math.min(r,R)-Math.max(l,L))*Math.max(0,Math.min(b,B)-Math.max(t,T));

export function openFrameSheetArrangement(pages,positions,save){
 const editable=pages.map((source,index)=>({source,index})).filter(sheet=>sheet.source.includes(' data-arrange-id='));
 if(!editable.length)return;
 const draft={...positions};
 const issues=new Map();
 let updateCollision;
 const dialog=el('dialog',{class:'frame-sheet-arrange','aria-label':'Blatt anordnen'});
 const style=el('style',{text:`
  .frame-sheet-arrange{width:min(96vw,1120px);max-width:96vw;max-height:92vh;padding:14px;background:#faf9f5;border:1px solid #8a938b;border-radius:12px}
  .frame-sheet-arrange::backdrop{background:#10241db3}
  .frame-sheet-arrange header,.frame-sheet-arrange footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .frame-sheet-arrange h2{flex:1;margin:0;font-size:1.25rem}
  .frame-sheet-arrange label,.frame-sheet-arrange button,.frame-sheet-arrange select{width:auto;margin:0}
  .frame-sheet-arrange p{margin:8px 0}
  .frame-sheet-arrange .frame-arrange-status{min-height:1.4em}
  .frame-sheet-arrange .frame-arrange-preview{overflow:auto;max-height:62vh;border:1px solid #aeb8af;background:#e8ebe6}
 `});
 const select=el('select',{'aria-label':'Blatt'},editable.map(({index})=>el('option',{value:index,text:'Blatt '+(index+1)})));
 const preview=el('div',{class:'frame-arrange-preview'});
 const shadow=preview.attachShadow({mode:'open'});
 const message=el('p',{class:'frame-arrange-status',role:'status'});
 const reset=el('button',{type:'button',text:'Automatisch anordnen'});
 const cancel=el('button',{type:'button',text:'Abbrechen'});
 const apply=el('button',{type:'button',class:'primary',text:'Anordnung übernehmen'});
 dialog.append(style,el('header',{},[el('h2',{text:'Blatt anordnen'}),select]),
  el('p',{text:'Ansichten und Bohrbilder ziehen oder mit den Pfeiltasten verschieben. Die Bemaßung bewegt sich mit.'}),
  preview,message,el('footer',{},[reset,cancel,apply]));
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 cancel.onclick=()=>dialog.close();
 select.onchange=render;
 reset.onclick=()=>{
  const svg=shadow.querySelector('svg');
  for(const block of svg.querySelectorAll(selector))delete draft[block.dataset.arrangeId];
  render();
 };
 apply.onclick=async()=>{
  [select,reset,cancel,apply].forEach(control=>control.disabled=true);
  try{
   const issue=issues.entries().next().value;
   if(issue)throw Error('Blatt '+(issue[0]+1)+' · '+issue[1]);
   const arranged=arrangeFramePages(pages,draft);
   const layout=createDrawingSheetLayout(document);
   try{
    arranged.forEach((source,index)=>{
     if(source!==pages[index]&&!layout.fit(source))throw Error('Auf Blatt '+(index+1)+' ist „'+layout.problem+'“ an dieser Position nicht lesbar.');
    });
   }finally{layout.close();}
   await save(draft);
   dialog.close();
  }catch(error){message.textContent=error.message;}
  finally{[select,reset,cancel,apply].forEach(control=>control.disabled=false);}
 };
 dialog.addEventListener('cancel',event=>{if(apply.disabled)event.preventDefault();});
 dialog.showModal();
 render();

 function report(index){
  const issue=updateCollision();
  if(issue)issues.set(index,issue);
  else issues.delete(index);
  message.textContent=issue;
 }

 function render(){
  const index=Number(select.value),source=pages[index];
  const svg=new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
  const styles=el('style',{text:`
   svg{display:block;width:100%;height:auto;margin:auto;min-width:340px;max-width:${svg.viewBox.baseVal.width===210?'680px':'none'}}
   .arrange-handle{cursor:grab;touch-action:none;fill:#286f4410;stroke:#286f44;stroke-width:.4;stroke-dasharray:1.1 .7}
   .arrange-handle:hover,.arrange-handle:focus{fill:#286f4420;stroke-width:.8;outline:none}
   .arrange-handle:active{cursor:grabbing}
  `});
  shadow.replaceChildren(styles,svg);
  const area=svg.dataset.arrangeArea.split(' ').map(Number);
  const fixed=Array.from(svg.children).filter(element=>element.localName==='text').map(bbox);
  const blocks=Array.from(svg.querySelectorAll(selector),element=>({
   element,id:element.dataset.arrangeId,label:element.dataset.arrangeLabel,bounds:bbox(element)
  }));
  const overlays=document.createElementNS(svgNamespace,'g');
  const paint=(block,position)=>{
   translate(block.element,position);
   translate(block.handle,position);
  };
  const positionOf=block=>draft[block.id]??[0,0];
  const move=(block,x,y)=>{
   if(apply.disabled)return;
   const clamp=(v,min,max)=>Math.min(Math.max(0,Math.floor(max*2)/2),Math.max(Math.min(0,Math.ceil(min*2)/2),Math.round(v*2)/2));
   const [l,t,r,b]=block.bounds;
   const position=[clamp(x,area[0]+.5-l,area[2]-.5-r),clamp(y,area[1]+.5-t,area[3]-.5-b)];
   if(position.some(Boolean))draft[block.id]=position;
   else delete draft[block.id];
   paint(block,position);
   report(index);
  };
  updateCollision=()=>{
   for(const [index,block] of blocks.entries()){
    const current=moved(block.bounds,positionOf(block));
    for(const other of blocks.slice(index+1)){
     const prior=intersection(block.bounds,other.bounds);
     if(intersection(current,moved(other.bounds,positionOf(other)))>prior+.1)
      return block.label+' und '+other.label+' überlappen sich.';
    }
    if(fixed.some(bounds=>intersection(current,bounds)>intersection(block.bounds,bounds)+.1))
     return block.label+' überdeckt einen Blatthinweis.';
   }
   return '';
  };
  const point=event=>new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  for(const block of blocks){
   const handle=document.createElementNS(svgNamespace,'rect');
   block.handle=handle;
   const [left,top,right,bottom]=block.bounds;
   for(const [key,value] of Object.entries({x:left-.45,y:top-.45,width:right-left+.9,height:bottom-top+.9,
    class:'arrange-handle',tabindex:'0',role:'button','aria-label':block.label+' verschieben'}))
    handle.setAttribute(key,value);
   const title=document.createElementNS(svgNamespace,'title');
   title.textContent=block.label;
   handle.append(title);
   overlays.append(handle);
   paint(block,positionOf(block));
   handle.addEventListener('pointerdown',event=>{
    if(event.button!==0||apply.disabled)return;
    const origin=point(event),[x,y]=positionOf(block);
    handle.focus();
    handle.setPointerCapture(event.pointerId);
    handle.onpointermove=next=>{
     const destination=point(next);
     move(block,x+destination.x-origin.x,y+destination.y-origin.y);
    };
   });
   handle.addEventListener('lostpointercapture',()=>{handle.onpointermove=null;});
   handle.addEventListener('keydown',event=>{
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!direction)return;
    event.preventDefault();
    const [x,y]=positionOf(block),step=event.shiftKey?5:1;
    move(block,x+direction[0]*step,y+direction[1]*step);
   });
  }
  svg.append(overlays);
  report(index);
 }
}
