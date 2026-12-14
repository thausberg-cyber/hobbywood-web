import {orbitPitchLimit,render,viewElevation} from './core/renderer.mjs?v=status-orbit';

function element(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text)node.textContent=text;
 return node;
}

function dialogAction(button,action){
 let touch=null;
 button.onclick=action;
 button.onpointerdown=event=>{
  if(event.pointerType!=='touch'||!event.isPrimary)return;
  touch=event.pointerId;
  event.preventDefault();
 };
 button.onpointerup=event=>{
  if(touch!==event.pointerId)return;
  touch=null;
  if(button.contains(document.elementFromPoint(event.clientX,event.clientY)))action();
 };
 button.onpointercancel=()=>{touch=null;};
}

export function statusOrbitButton(preview,result,view){
 const button=element('button','statusOrbitTrigger');
 button.type='button';
 button.setAttribute('aria-haspopup','dialog');
 button.append(preview,element('span','statusOrbitLabel','Statusbild drehen'));
 button.onclick=()=>openStatusOrbit(result,view);
 return button;
}

export function openStatusOrbit({parts},view){
 if(!parts.length||document.querySelector('.statusOrbitDialog[open]'))return;
 const dialog=element('dialog','statusOrbitDialog');
 dialog.setAttribute('aria-labelledby','statusOrbitTitle');
 const title=element('h2','','Statusbild drehen');
 title.id='statusOrbitTitle';
 const close=element('button','ghost small','Schließen');
 close.type='button';
 dialogAction(close,()=>{if(dialog.open)dialog.close();});
 const header=element('div','statusOrbitActions');
 header.append(title,close);
 const hint=element('p','hint','Mit Maus oder Finger ziehen. Mit der Tastatur die Pfeiltasten verwenden.');
 hint.id='statusOrbitHint';
 const canvas=element('canvas','statusOrbitCanvas');
 canvas.tabIndex=0;
 canvas.setAttribute('aria-label','Drehbare räumliche Vorschau');
 canvas.setAttribute('aria-describedby',hint.id);
 const info=element('p','hint','Vorschau wird geladen …');
 info.setAttribute('role','status');
 const reset=element('button','secondary small','Ansicht zurücksetzen');
 reset.type='button';
 dialog.append(header,hint,canvas,info,reset);
 const context=canvas.getContext('2d');
 if(!context)return;

 const scene={parts};
 const startElevation=viewElevation(view);
 let rotation={yaw:0,pitch:0},drag=null,worker=null,queued=false,busy=false,frame=0,closed=false;
 function showFrame({pixels,width,height}){
  if(closed)return;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  context.putImageData(new ImageData(pixels,width,height),0,0);
  info.hidden=true;
 }
 function draw(){
  frame=0;
  if(closed||busy||!queued)return;
  queued=false;
  const options={view,rotation,background:[250,249,245],width:drag?350:560,height:drag?250:400};
  if(worker){
   busy=true;
   worker.postMessage({options});
   return;
  }
  try{showFrame(render(scene,options));}
  catch(error){
   info.textContent='Die räumliche Vorschau konnte nicht geladen werden.';
   info.hidden=false;
   console.warn('Statusbild drehen:',error);
  }
 }
 function schedule(){
  queued=true;
  if(!closed&&!busy&&!frame)frame=requestAnimationFrame(draw);
 }
 function useLocalRenderer(){
  worker?.terminate();
  worker=null;busy=false;
  schedule();
 }
 try{
  worker=new Worker(new URL('./status-orbit-worker.mjs?v=status-orbit',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{
   busy=false;
   if(data.error){
    info.textContent='Die räumliche Vorschau konnte nicht geladen werden.';
    info.hidden=false;
   }else showFrame(data);
   if(queued)schedule();
  };
  worker.onerror=useLocalRenderer;
  worker.postMessage({parts});
 }catch{useLocalRenderer();}

 function rotate(dx,dy){
  rotation={
   yaw:(rotation.yaw+dx)%(2*Math.PI),
   pitch:Math.max(-orbitPitchLimit-startElevation,Math.min(orbitPitchLimit-startElevation,rotation.pitch+dy))
  };
  schedule();
 }
 canvas.onpointerdown=event=>{
  if(drag||!event.isPrimary||event.button!==0)return;
  canvas.setPointerCapture(event.pointerId);
  drag={id:event.pointerId,x:event.clientX,y:event.clientY};
 };
 canvas.onpointermove=event=>{
  if(drag?.id!==event.pointerId)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  drag.x=event.clientX;drag.y=event.clientY;
  if(dx||dy)rotate(dx*.012,dy*.012);
 };
 const stopDrag=event=>{
  if(drag?.id!==event.pointerId)return;
  drag=null;
  schedule();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=stopDrag;
 canvas.onkeydown=event=>{
  const delta={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[event.key];
  if(!delta)return;
  event.preventDefault();
  rotate(...delta);
 };
 dialogAction(reset,()=>{
  if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
  drag=null;
  rotation={yaw:0,pitch:0};
  schedule();
 });
 dialog.addEventListener('close',()=>{
  closed=true;
  worker?.terminate();
  if(frame)cancelAnimationFrame(frame);
  dialog.remove();
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
 canvas.focus();
 schedule();
}
