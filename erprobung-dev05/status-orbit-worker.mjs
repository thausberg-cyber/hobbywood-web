import {render} from './core/renderer.mjs?v=status-orbit';

let scene;
self.onmessage=({data:{parts,options}})=>{
 if(parts){scene={parts};return;}
 try{
  const {pixels,width,height}=render(scene,options);
  self.postMessage({pixels,width,height},[pixels.buffer]);
 }catch(error){
  console.warn('Statusbild drehen:',error);
  self.postMessage({error:true});
 }
};
