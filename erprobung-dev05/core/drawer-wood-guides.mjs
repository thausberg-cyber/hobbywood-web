export const drawerGuides=Object.freeze({
 mechanical:'Hettich KA 5632 · seitlicher Vollauszug',
 underfloor:'Unterflurführung · Blum TANDEM 560H',
 classic:'Klassische Holzführung · Lauf-, Kipp- und Streifleisten',
 suspended:'Seitlich am Korpus aufgehängte Holzführung'
});

const roundDown=n=>Math.floor((n+1e-8)*10)/10;
const wood='Buche massiv';

export function woodGuideLayout(settings,usableDepth){
 const classic=settings.guide==='classic';
 const clearance=classic?10.5:3;
 const height=classic?18:55;
 const length=roundDown(usableDepth-5);
 // Die obere Nutflanke liegt auf der Tragleiste. Das Spiel bleibt darunter.
 const groove=classic?null:{bottom:settings.height-42,height:17,depth:7};
 return {kind:settings.guide,name:drawerGuides[settings.guide],clearance,length,height,
  below:classic?8:0,above:classic?9:0,groove};
}

export function classicGuideBoards(input,parts,{opening,back,front,boxBottom,boxTop}){
 const fixed=new Set(['top','bottom',...(input.interior?.shelves??[]).filter(s=>s.kind==='fixed').map(s=>'interior-'+s.id)]);
 const reaches=p=>p.origin[0]<=opening.x0+0.001&&p.max[0]>=opening.x1-0.001&&
  p.origin[1]<front&&p.max[1]>back;
 const boards=parts.filter(p=>fixed.has(p.id)&&reaches(p));
 const lower=boards.filter(p=>p.max[2]+8>=boxBottom&&p.max[2]+26<=boxTop)
  .sort((a,b)=>a.max[2]-b.max[2])[0];
 if(!lower)return null;
 const upper=boards.filter(p=>p.origin[2]>=lower.max[2]&&p.origin[2]-9<=boxTop)
  .sort((a,b)=>a.origin[2]-b.origin[2])[0];
 if(!upper||upper.origin[2]-lower.max[2]<35)return null;
 const guideBack=Math.max(back,lower.origin[1],upper.origin[1]);
 const guideFront=Math.min(front,lower.max[1],upper.max[1]);
 if(guideFront<=guideBack)return null;
 return {lower,upper,back:guideBack,front:guideFront};
}

export function woodGuideParts(layout,{opening,boxBottom,boxTop,back,front}){
 const length=front-back;
 if(length<=0)throw Error('Die nutzbare Einbautiefe reicht für durchgehende Führungsleisten nicht aus.');
 const profiles=layout.kind==='classic'?[
  {name:'Laufleiste',width:20,height:8,z:boxBottom-8},
  {name:'Kippleiste',width:20,height:8,z:boxTop+1},
  {name:'Streifleiste',width:10,height:18,z:boxBottom}
 ]:[
  {name:'Tragleiste',width:10,height:16,z:boxBottom+layout.groove.bottom+1}
 ];
 return profiles.flatMap((p,i)=>[
  {id:'wood-'+i+'-left',name:p.name+' links',type:p.name,origin:[opening.x0,back,p.z],size:[p.width,length,p.height],material:wood},
  {id:'wood-'+i+'-right',name:p.name+' rechts',type:p.name,origin:[opening.x1-p.width,back,p.z],size:[p.width,length,p.height],material:wood}
 ]);
}
