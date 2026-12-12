const scales=[1,2,5,10,20,50,100];

export function cabinetSheetLayout(width,height,depth){
 const required=Math.max(width/121,height/96,(width+depth)/174,(height+depth)/127);
 const denominator=scales.find(n=>n>=required)??Math.ceil(required);
 const scale=1/denominator,front=29,top=35,bottom=top+height*scale;
 const side=front+width*scale+34;
 const planTop=bottom+14;
 return {denominator,scale,front,top,bottom,side,planTop,planBottom:planTop+depth*scale,
  notes:Math.max(138,side)};
}
