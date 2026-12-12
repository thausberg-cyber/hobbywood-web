import {doorDefaults,doorLayouts,doorOpenings,cabinetFrontProfile} from './cabinet-door.mjs?v=schubkasten';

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
export const drawerDefaults={layout:'overlay',opening:'whole',zone:200,height:100,thickness:19,gap:2,rabbetReveal:7,rabbetDepth:6};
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
 const {layout,thickness,gap:clearance,rabbetDepth,rabbetReveal,height}=settings;
 const inset=layout==='inset',rabbet=layout==='rabbet',half=clearance/2;
 if([thickness,clearance,height,...(rabbet?[rabbetDepth,rabbetReveal]:[])].some(n=>!Number.isFinite(n)||n<=0)||
    rabbet&&rabbetDepth>=thickness)throw Error('Frontdicke, Fugen, Schubkastenhöhe und Falzmaße prüfen.');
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
 if(supports.some(p=>!p||p.size[0]<14))throw Error('Der Auszug benötigt zwei tragende Seiten mit mindestens 14 mm Dicke.');
 const interiorRear=input.depth-result.parameters.interiorDepth;
 const usableDepth=mountingY-Math.max(interiorRear,...supports.map(p=>p.origin[1]));
 const maxWidth=opening.x1-opening.x0-2*runners[0].clearance;
 const hardware=runners.find(r=>usableDepth+1e-6>=r.minimumDepth);
 if(!hardware)throw Error('Die nutzbare Einbautiefe reicht nicht. Für den KA 5632 mit 350 mm Schubkastenlänge sind mindestens 354 mm erforderlich.');
 if(maxWidth>hardware.recommendedWidth)throw Error('Hettich empfiehlt höchstens 550 mm Schubkastenbreite. Bitte eine schmalere Öffnung mit seitlichen Auflagen wählen.');
 const t=16,bottomThickness=8,rebate=5,boxBottom=Math.max(z0+4,split+4);
 const boxTop=boxBottom+height,faceTop=rabbet?inner[3]:z1;
 if(height<hardware.height||boxTop>Math.min(opening.z1-3,faceTop))
  throw Error('Die Schubkastenhöhe muss zwischen 46 mm und der freien Höhe hinter dem Frontdoppel liegen.');
 const boxLeft=opening.x0+hardware.clearance,boxRight=opening.x1-hardware.clearance;
 if(boxRight-boxLeft<2*t+10)throw Error('Die Öffnung ist zu schmal für Schubkasten und Führungen.');
 const back=mountingY-hardware.length;
 const railFront=mountingY-hardware.frontInset;
 const railBack=railFront-hardware.length;
 const railZ=boxBottom+hardware.height/2;
 if(supports.some(p=>p.max[1]<railFront-1e-6||p.origin[2]>boxBottom||p.max[2]<boxBottom+hardware.height))
  throw Error('Die tragenden Seiten decken den Montagebereich der Schienen nicht ab.');
 const frontBbox=rabbet?inner:outer,insideFront=Math.min(input.depth,mountingY);
 const obstruction=result.parts.find(p=>overlaps(p,[opening.x0,back,boxBottom],[opening.x1,railFront,boxTop])||
  overlaps(p,[boxLeft,railFront,boxBottom],[boxRight,mountingY,boxTop])||
  overlaps(p,[frontBbox[0],insideFront,frontBbox[2]],[frontBbox[1],input.depth,frontBbox[3]]));
 if(obstruction)throw Error('Der Schubkasten kollidiert mit „'+obstruction.name+'“. Frontbereich, Schubkastenhöhe oder Innenaufteilung prüfen.');
 const material='Birke-Multiplex',depth=hardware.length,w=boxRight-boxLeft;
 const lipOffset=yBack-mountingY;
 const frontLayers=[range(lipOffset,thickness,[quad(0,0,x1-x0,z1-z0)])];
 if(rabbet)frontLayers.unshift(range(0,lipOffset,[quad(inner[0]-x0,inner[2]-z0,inner[1]-x0,inner[3]-z0)]));
 const front=timber('face','Frontdoppel · '+doorLayouts[layout],[x0,mountingY,z0],[x1-x0,thickness,z1-z0],input.material,
  {axis:'Y',uvAxes:['X','Z'],layers:frontLayers},[192,154,106]);
 const walls=[
  ['left','Schubkastenseite links',boxLeft,back,t,depth,'x',rebate],
  ['right','Schubkastenseite rechts',boxRight-t,back,t,depth,'x',0],
  ['back','Hinterstück',boxLeft+t,back,w-2*t,t,'y',rebate],
  ['front','Vorderstück',boxLeft+t,mountingY-t,w-2*t,t,'y',0]
 ].map(([id,name,x,y,width,length,axis,offset])=>{
  const reduced=axis==='x'?quad(offset,0,offset+width-rebate,length):quad(0,offset,width,offset+length-rebate);
  return timber(id,name,[x,y,boxBottom],[width,length,height],material,
   {axis:'Z',uvAxes:['X','Y'],layers:[range(0,bottomThickness,[reduced]),range(bottomThickness,height,[quad(0,0,width,length)])]});
 });
 const panel=timber('bottom','Schubkastenboden',[boxLeft+t-rebate,back+t-rebate,boxBottom],
  [w-2*(t-rebate),depth-2*(t-rebate),bottomThickness],material);
 const rails=[opening.x0,boxRight].map((x,i)=>timber('rail-'+i,'KA 5632 · Bauraum',[x,railBack,boxBottom],
  [hardware.clearance,hardware.length,hardware.height],'Stahl',null,[150,151,154]));
 const frontCut={name:front.name,dimensions:dimensions([x1-x0,z1-z0,thickness]),material:input.material,order:'B × H × D'};
 const cutlist=[frontCut,...[...walls,panel].map((part,i)=>({name:part.name,
  dimensions:dimensions(i<2?[part.size[1],height,t]:i===4?part.size:[part.size[0],height,t]),
  material,order:i===4?'B × T × D':'L × H × D'}))];
 return {settings,opening,split,outer,inner,yFront,yBack,mountingY,boxBottom,boxTop,boxLeft,boxRight,
  railZ,usableDepth,hardware,width:dimensions([w])[0],depth,height,rebate,bottomThickness,
  caseHoles:dimensions(hardware.caseHoles.map(x=>input.depth-mountingY+x)),
  axisFromTop:dimensions([input.height-railZ])[0],frontCut,cutlist,parts:[front,...walls,panel,...rails]};
}
