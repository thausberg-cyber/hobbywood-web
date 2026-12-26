import {doorDefaults,doorLayouts,doorOpenings,cabinetFrontProfile,frontMaterial} from './cabinet-door.mjs?v=frontwerkstoff';

import {drawerCornerOptions,drawerCornerWalls,drawerZinkenMethods} from './drawer-corners.mjs?v=drawer-zinken';
export {drawerCornerOptions,drawerZinkenMethods};
import {drawerGuides,classicGuideBoards,woodGuideLayout,woodGuideParts} from './drawer-wood-guides.mjs?v=tandem';

import {tandemRunner} from './drawer-tandem.mjs?v=einbautiefe';

export {drawerGuides};

const plan='https://catalog.hettich.com/General/TA_2025/de_DE/catalogs/TA_2025_de_DE/pdf/save/bk_403.pdf';
const instructions='https://ihnlver43yzmlyywutd270y.blob.core.windows.net/medias/addon/montage/MS_10230_02_Montageanleitung_KA5632_5332.pdf';
const runner=(length,id,caseHoles,drawerHoles)=>({
 length,id,caseHoles,drawerHoles,name:'Hettich KA 5632 · seitlicher Vollauszug',
 clearance:12.7,height:46,minimumDepth:length+4,recommendedWidth:550,frontInset:2,
 docs:[['Hettich · Katalogblatt KA 5632',plan],['Hettich · Montageanleitung und Lochbilder',instructions],
  ['Hettich · Artikel '+id,'https://shop.hettich.com/de_DE/p/'+id]]
});
const runners=[
 runner(400,'73279',[37,165,261,357],[37,165,357,379]),
 runner(350,'73278',[37,165,261],[37,165,329])
];
export const drawerDefaults={corner:'dowel',guide:'mechanical',layout:'overlay',opening:'whole',zone:200,height:100,thickness:19,gap:2,rabbetReveal:7,rabbetDepth:6};
const dimensions=values=>values.map(v=>Math.round(v*1000)/1000);
const quad=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const range=(low,high,cells)=>({low,high,cells});
function timber(id,name,origin,size,material,solid,color){
 return {id:'drawer-'+id,name,origin,size,max:origin.map((v,i)=>v+size[i]),material,
  previewColor:color??[200,172,129],solid:solid??{axis:'Z',uvAxes:['X','Y'],layers:[range(0,size[2],[quad(0,0,size[0],size[1])])]}};
}
const overlaps=(part,lo,hi)=>lo.every((v,i)=>Math.min(part.max[i],hi[i])-Math.max(v,part.origin[i])>0.001);

export function drawerFrontZone(input){
 if(!input.drawer)return null;
 const settings={...drawerDefaults,...input.drawer};
 const door=input.door?{...doorDefaults,...input.door}:null;
 if(door){
  for(const key of ['layout','opening','thickness','gap','rabbetReveal','rabbetDepth'])settings[key]=door[key];
 }
 if(!Object.hasOwn(doorLayouts,settings.layout))throw Error('Einbaulage für das Frontdoppel wählen.');
 const opening=doorOpenings(input).find(o=>o.id===settings.opening);
 if(!opening)throw Error('Die gewählte Schubkastenöffnung ist entfallen. Bitte das Fach neu wählen.');
 const split=input.height-settings.zone;
 if(!Number.isFinite(split)||split<=opening.z0||split>=opening.z1)throw Error('Der Frontbereich muss innerhalb der lichten Korpusöffnung enden.');

 return {settings,opening,split,gap:(settings.layout==='rabbet'?settings.rabbetReveal:settings.gap)/2};
}

export function cabinetDrawer(input,result,zone=drawerFrontZone(input)){
 if(!zone)return null;
 const {settings,opening,split,gap}=zone;
 const {layout,thickness,gap:clearance,rabbetDepth,rabbetReveal,height:requestedHeight}=settings;
 const inset=layout==='inset',rabbet=layout==='rabbet',half=clearance/2;
 if([thickness,clearance,...(rabbet?[rabbetDepth,rabbetReveal]:[])].some(n=>!Number.isFinite(n)||n<=0)||
    rabbet&&rabbetDepth>=thickness)throw Error('Frontdicke, Fugen und Falzmaße prüfen.');
 const {outer,inner,yBack,yFront}=cabinetFrontProfile(input,{...opening,z0:split},settings,{
  outsideBottom:split+gap,insideBottom:split+half
 });
 const [x0,x1,z0,z1]=outer;
 if(x1<=x0||z1<=z0||inner[0]>=inner[1]||inner[2]>=inner[3]||
    !inset&&(x0>=opening.x0||x1<=opening.x1||z1<=opening.z1))
  throw Error('Frontfugen und Falzluft lassen kein passendes Frontdoppel übrig.');
 const mountingY=yBack-(rabbet?rabbetDepth:0);
 const supportId=id=>({left:'side-L',right:'side-R'})[id]??'interior-'+id;
 const supports=[opening.left,opening.right].map(w=>result.parts.find(p=>p.id===supportId(w.id)));
 const mechanical=settings.guide==='mechanical',underfloor=settings.guide==='underfloor';
 if(!Object.hasOwn(drawerGuides,settings.guide))throw Error('Schubkastenführung auswählen.');
 if(supports.some(p=>!p||(mechanical||underfloor)&&p.size[0]<14))throw Error(mechanical||underfloor?
  'Der Auszug benötigt zwei tragende Seiten mit mindestens 14 mm Dicke.':'Die Holzführung benötigt zwei tragende Seiten.');
 const interiorRear=input.depth-result.parameters.interiorDepth;
 const tandemFront=Math.min(input.depth,mountingY);
 const usableDepth=(underfloor?tandemFront:mountingY)-Math.max(interiorRear,...supports.map(p=>p.origin[1]));
 const hardware=underfloor?tandemRunner(usableDepth):mechanical?runners.find(r=>usableDepth+1e-6>=r.minimumDepth):null;
 if(mechanical&&!hardware)throw Error('Die nutzbare Einbautiefe reicht nicht. Für den KA 5632 mit 350 mm Schubkastenlänge sind mindestens 354 mm erforderlich.');
 const requestedGuide=settings.guide;
 const nominalBottom=Math.max(z0+4,split+4),faceTop=rabbet?inner[3]:z1;
 const wood=hardware?null:woodGuideLayout(settings,usableDepth);
 const boards=requestedGuide==='classic'?classicGuideBoards(input,result.parts,{
  opening,back:mountingY-wood.length,front:Math.min(mountingY,input.depth)-8,
  boxBottom:nominalBottom,boxTop:faceTop
 }):null;
 const fallback=requestedGuide==='classic'&&!boards;
 const guide=underfloor?hardware:hardware?{...hardware,kind:'mechanical',below:0,above:0}:
  fallback?woodGuideLayout({...settings,guide:'suspended'},usableDepth):wood;
 const t=16,bottomThickness=8,rebate=5;
 const boxBottom=boards?boards.lower.max[2]+guide.below:nominalBottom+(underfloor?guide.below:0);
 const boxTop=boards?boards.upper.origin[2]-guide.above:boxBottom+requestedHeight;
 const height=boxTop-boxBottom;
 const maxTop=boards?faceTop:Math.min(opening.z1-(underfloor?guide.above:3),faceTop);
 if(!Number.isFinite(height)||height<guide.height||boxTop>maxTop)
  throw Error('Die Schubkastenhöhe muss zwischen '+guide.height+' mm und der freien Höhe hinter dem Frontdoppel liegen.');
 const boxLeft=opening.x0+guide.clearance,boxRight=opening.x1-guide.clearance;
 const width=boxRight-boxLeft;
 if(width<2*t+10)throw Error('Die Öffnung ist zu schmal für Schubkasten und Führungen.');
 if(underfloor&&width-2*t<66)throw Error('Die lichte Schubkastenweite reicht für die beiden 33-mm-Aussparungen der TANDEM-Führung nicht aus.');
 if(mechanical&&width>hardware.recommendedWidth)throw Error('Hettich empfiehlt höchstens 550 mm Schubkastenbreite. Bitte eine schmalere Öffnung mit seitlichen Auflagen wählen.');
 const depth=guide.length;
 if(depth<2*t+10)throw Error('Die nutzbare Einbautiefe reicht für Vorderstück, Hinterstück und Schubkastenboden nicht aus.');
 const back=mountingY-depth;
 const railFront=underfloor?tandemFront:hardware?mountingY-hardware.frontInset:boards?.front??Math.min(mountingY,input.depth)-8;
 const railBack=underfloor?railFront-hardware.nominal:hardware?railFront-depth:boards?.back??back;
 const railZ=hardware?boxBottom+hardware.height/2:null;
 const railLow=boxBottom-guide.below,railHigh=underfloor?boxBottom+guide.insetBottom:hardware?boxBottom+hardware.height:boxTop+guide.above;
 if(supports.some(p=>p.max[1]<railFront-1e-6||p.origin[1]>railBack+1e-6||p.origin[2]>railLow||p.max[2]<railHigh))
  throw Error('Die tragenden Seiten decken den Montagebereich der Führung nicht ab.');
 const woodParts=hardware?[]:woodGuideParts(guide,{opening,boxBottom,boxTop,back:railBack,front:railFront});
 const frontBbox=rabbet?inner:outer,insideFront=Math.min(input.depth,mountingY);
 const obstruction=result.parts.find(p=>
  (mechanical&&overlaps(p,[opening.x0,railBack,railLow],[opening.x1,railFront,railHigh]))||
  (underfloor&&[opening.x0,opening.x1-guide.railWidth].some(x=>
   overlaps(p,[x,railBack,railLow],[x+guide.railWidth,railFront,railHigh])))||
  overlaps(p,[boxLeft,back,boxBottom],[boxRight,mountingY,boxTop])||
  overlaps(p,[frontBbox[0],insideFront,frontBbox[2]],[frontBbox[1],input.depth,frontBbox[3]])||
  woodParts.some(rail=>overlaps(p,rail.origin,rail.origin.map((v,i)=>v+rail.size[i]))));
 if(obstruction)throw Error('Der Schubkasten kollidiert mit „'+obstruction.name+'“. Frontbereich, Schubkastenhöhe oder Innenaufteilung prüfen.');
 const material='Birke-Multiplex',w=width;
 const lipOffset=yBack-mountingY;
 const frontLayers=[range(lipOffset,thickness,[quad(0,0,x1-x0,z1-z0)])];
 if(rabbet)frontLayers.unshift(range(0,lipOffset,[quad(inner[0]-x0,inner[2]-z0,inner[1]-x0,inner[3]-z0)]));
 const front=timber('face','Frontdoppel · '+doorLayouts[layout],[x0,mountingY,z0],[x1-x0,thickness,z1-z0],frontMaterial(settings.frontMaterial,input.material),
  {axis:'Y',uvAxes:['X','Z'],layers:frontLayers},[192,154,106]);
 const bottomInset=underfloor?guide.insetBottom:0;
 const selectedCorner=settings.corner??'dowel';
 if(!Object.hasOwn(drawerCornerOptions,selectedCorner))throw Error('Unbekannte Schubkasten-Eckverbindung.');
 const joined=drawerCornerWalls({...settings,corner:selectedCorner},{width:w,depth,height,thickness:t,bottomInset,bottomThickness,rebate,guide,origin:[boxLeft,back,boxBottom],material});
 const walls=joined?.walls??[
  ['left','Schubkastenseite links',boxLeft,back,t,depth,'x',rebate],
  ['right','Schubkastenseite rechts',boxRight-t,back,t,depth,'x',0],
  ['back','Hinterstück',boxLeft+t,back,w-2*t,t,'y',rebate],
  ['front','Vorderstück',boxLeft+t,mountingY-t,w-2*t,t,'y',0]
 ].map(([id,name,x,y,width,length,axis,offset])=>{
  const reduced=axis==='x'?quad(offset,0,offset+width-rebate,length):quad(0,offset,width,offset+length-rebate);
  const full=quad(0,0,width,length);
  if(underfloor){
   // The underside of the raised floor is the mounting datum. Keep the rear corners clear for the runners.
   const notch=Math.min(33,width/2);
   const lower= id==='back'&&width>2*notch?[range(0,bottomInset,[quad(notch,0,width-notch,length)])]:
    id==='front'||id==='back'?[]:[range(0,bottomInset,[full])];
   const startZ=id==='front'?bottomInset:0;
   const layers=[...lower,range(bottomInset,bottomInset+bottomThickness,[reduced]),range(bottomInset+bottomThickness,height,[full])]
    .map(l=>({...l,low:l.low-startZ,high:l.high-startZ}));
   return timber(id,name,[x,y,boxBottom+startZ],[width,length,height-startZ],material,{axis:'Z',uvAxes:['X','Y'],layers});
  }
  const layers=[range(0,bottomThickness,[reduced])];
  if(guide.groove&&axis==='x'){
   const groove=guide.groove,remaining=width-groove.depth;
   const start=id==='left'?groove.depth:0;
   layers.push(range(bottomThickness,groove.bottom,[full]),
    range(groove.bottom,groove.bottom+groove.height,[quad(start,0,start+remaining,length)]),
    range(groove.bottom+groove.height,height,[full]));
  }else layers.push(range(bottomThickness,height,[full]));
  return timber(id,name,[x,y,boxBottom],[width,length,height],material,{axis:'Z',uvAxes:['X','Y'],layers});
 });
 const panel=timber('bottom','Schubkastenboden',[boxLeft+t-rebate,back+t-rebate,boxBottom+bottomInset],
  [w-2*(t-rebate),depth-2*(t-rebate),bottomThickness],material);
 const rails=underfloor?[opening.x0,opening.x1-guide.railWidth].map((x,i)=>timber('rail-'+i,'TANDEM 560H · Bauraum',[x,railBack,railLow],
  [guide.railWidth,guide.nominal,boxBottom-railLow],'Stahl',null,[150,151,154])):hardware?[opening.x0,boxRight].map((x,i)=>timber('rail-'+i,'KA 5632 · Bauraum',[x,railBack,boxBottom],
  [hardware.clearance,hardware.length,hardware.height],'Stahl',null,[150,151,154])):
  woodParts.map(p=>timber(p.id,p.name,p.origin,p.size,p.material,null,[176,135,90]));
 const frontCut={name:front.name,dimensions:dimensions([x1-x0,z1-z0,thickness]),material:front.material,order:'B × H × D'};
 const cutlist=[frontCut,...[...walls,panel].map((part,i)=>({name:part.name,
  dimensions:dimensions(i<2?[part.size[1],part.size[2],t]:i===4?part.size:[part.size[0],part.size[2],t]),
  material,order:i===4?'B × T × D':'L × H × D',...(joined&&i<4?{extendedEdges:i<2?['front','back']:['left','right']}: {})}))];
 for(const part of woodParts)cutlist.push({name:part.name,dimensions:dimensions([part.size[1],part.size[0],part.size[2]]),material:part.material,order:'L × B × H'});
 return {settings,opening,split,outer,inner,yFront,yBack,mountingY,boxBottom,boxTop,boxLeft,boxRight,
  railZ,usableDepth,hardware,guide,boards,fallback,woodParts,width:dimensions([w])[0],depth,height,rebate,bottomThickness,bottomInset,
  caseHoles:mechanical?dimensions(hardware.caseHoles.map(x=>input.depth-mountingY+x)):null,
  axisFromTop:mechanical?dimensions([input.height-railZ])[0]:null,corner:joined?.joint??null,frontCut,cutlist,parts:[front,...walls,panel,...rails]};
}
