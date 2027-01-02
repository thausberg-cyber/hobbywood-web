import {denominators as drawingDenominators,tooLarge} from './drawing-scales.mjs?v=massstabsreihe';
const scales=drawingDenominators.filter(value=>value>=10);

export function cabinetSheetLayout(width,height,depth,denominators=scales){
 const front=29,top=35;
 const fit=Math.max(width/121,height/96,(width+depth)/174,(height+depth)/127);
 if(fit>10){
  // A third column uses the width of A4 instead of stacking the height and depth.
  const scale=1/10,bottom=top+height*scale;
  const side=front+width*scale+27,planX=side+depth*scale+39,planBottom=top+depth*scale;
  if(planX+width*scale+10<=291&&bottom<=131&&planBottom<=131){
   return {denominator:10,scale,front,top,bottom,side,planX,planTop:top,planBottom,
    notes:Math.max(138,side),row:true};
  }
 }
 const denominator=drawingDenominators.find(n=>denominators.includes(n)&&n>=fit);
 if(!denominator)throw Error(tooLarge);
 const scale=1/denominator,bottom=top+height*scale;
 const side=front+width*scale+34,planTop=bottom+14;
 return {denominator,scale,front,top,bottom,side,planX:front,planTop,planBottom:planTop+depth*scale,
  notes:Math.max(138,side),row:false};
}
