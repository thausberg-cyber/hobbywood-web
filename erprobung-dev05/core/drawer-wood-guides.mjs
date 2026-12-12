export const drawerGuides=Object.freeze({
 mechanical:'Hettich KA 5632 · seitlicher Vollauszug',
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

export function woodGuideParts(layout,{opening,boxBottom,boxTop,back,mountingY,depth}){
 const front=Math.min(mountingY,depth)-8;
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
