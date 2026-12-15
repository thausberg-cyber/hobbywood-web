export const worktopDefaults={thickness:30,left:0,right:0,rear:5,front:20,material:''};

export function cabinetWorktop(input,door,drawer){
 if(!input.worktop)return null;
 const {thickness,left,right,rear,front,material}= {...worktopDefaults,...input.worktop};
 if(!Number.isFinite(thickness)||thickness<=0||![left,right,rear,front].every(n=>Number.isFinite(n)&&n>=0))
  throw Error('Für die Arbeitsplatte eine positive Dicke und Überstände ab 0 mm eingeben.');
 const frontY=Math.max(input.depth,door?.yFront??0,drawer?.yFront??0)+front;
 const width=input.width+left+right,depth=frontY+rear;
 const part={id:'cabinet-worktop',name:'Arbeitsplatte',origin:[-left,-rear,input.height],
  max:[input.width+right,frontY,input.height+thickness],size:[width,depth,thickness],
  previewColor:[171,132,88],previewMaterial:material.trim()||input.material,previewDecor:input.worktop.previewDecor,
  solid:{axis:'Z',uvAxes:['X','Y'],
   layers:[{low:0,high:thickness,cells:[[[0,0],[width,0],[width,depth],[0,depth]]]}]}};
 return {part,width,depth,thickness,material:material.trim()||input.material};
}
