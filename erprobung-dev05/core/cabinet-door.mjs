import {cabinetDoorBores} from './cabinet-door-bores.mjs?v=salice-planung';

export const doorLayouts=Object.freeze({overlay:'Aufschlagend',inset:'Zwischenschlagend',rabbet:'Überfälzt'});
const blum='https://publications.blum.com/2026/catalogue/de/';
const salice='https://www.salice.com/downloads/4684/6625/Salice_UNIVERSALSCHARNIERE_D0CASA016DEU_Ed04_02-2025.pdf';
const blumDocs=[
 ['Blum · Artikelnummern und Ausführungen',blum+'70/'],
 ['Blum · Eck-, Mittel- und Innenanschlag im Schnitt',blum+'71/'],
 ['Blum · Montageplatten 37/32, Distanz 0 und 3',blum+'146/'],
 ['Blum · Weitere Montageplatten 37/32',blum+'147/'],
 ['Blum · Technische Informationen und Bandanzahl',blum+'734/']
];
const blumHinge=(id)=>({
 name:'Blum CLIP top BLUMOTION',id,angle:110,cupDepth:13,
 plate:'Blum Kreuzmontageplatte 37/32 · z. B. 173H7100 (Distanz 0 mm), Distanz nach Planungstabelle',
 docs:blumDocs
});
const blumProfileHinge=id=>({
 ...blumHinge(id),name:'Blum CLIP top BLUMOTION · 95°-Profiltürscharnier',angle:95,
 falzBlum:true,
 plate:'Blum Kreuzmontageplatte 37/32 · Distanz und Lochreihe am Falzanschlag prüfen',
 docs:[
  ['Blum · 95°-Profiltürscharniere und Artikelnummern',blum+'84/'],
  ['Blum · 95°-Profiltürscharnier, Bohrbild und Planung',blum+'85/'],
  ...blumDocs.slice(2)
 ]
});
export function rabbetHingeChoice(settings={}){
 return settings.rabbetHinge??(['saliceCup','salicePlateLine','salicePlateDistance'].some(key=>Number.isFinite(settings[key]))?'salice':'blum');
}
export const doorHinges={
 overlay:blumHinge('71B3550'),half:blumHinge('71B3650'),inset:blumHinge('71B3750'),
 rabbetBlum:blumProfileHinge('71B9550'),rabbetBlumHalf:blumProfileHinge('71B9650'),
 rabbet:{
  name:'Salice Universal mit Dämpfer',id:'CBP2AE9',angle:110,cupDepth:9,
  plate:'Salice Domi oder Serie 200 · Distanz nach Falzanschlag',
  docs:[
   ['Salice · Planungsformel K / D / H (PDF)',salice+'#page=11'],
   ['Salice · Falzanschläge und Einbaubeispiele (PDF)',salice+'#page=15'],
   ['Salice · Domi-Montageplatten und Maße','https://www.salice.com/us/en/products/hinges/domi-snap-on-mounting-plates']
  ]
 }
};
export const doorDefaults={layout:'overlay',opening:'whole',hingeSide:'left',thickness:19,gap:2,rabbetReveal:7,rabbetDepth:6};
export function frontMaterial(value,fallback){
 return (typeof value==='string'?value.trim():'')||fallback;
}
const round=value=>Math.round(value*1000)/1000;

export function doorOpenings(input){
 const walls=[{id:'left',start:0,end:input.thickness}];
 for(const p of input.interior?.partitions??[]){
  if(p.kind!=='full'||(p.frontInset??0)!==0)continue;
  const start=input.thickness+p.position;
  walls.push({id:p.id,start,end:start+(p.thickness??input.thickness)});
 }
 walls.push({id:'right',start:input.width-input.thickness,end:input.width});
 walls.sort((a,b)=>a.start-b.start);
 const opening=(left,right,id,label)=>({id,label,left,right,x0:left.end,x1:right.start,z0:input.thickness,z1:input.height-input.thickness});
 const bays=walls.length===2?[]:walls.slice(0,-1).map((w,i)=>opening(w,walls[i+1],w.id+'|'+walls[i+1].id,'Fach '+(i+1)+' von links'));
 return [opening(walls[0],walls.at(-1),'whole','Gesamte Korpusöffnung'),...bays];
}

export function cabinetFrontProfile(input,opening,settings,{outsideBottom,insideBottom,outsideTop,insideTop}={}){
 const {layout,thickness,gap,rabbetReveal,rabbetDepth}=settings;
 const inset=layout==='inset',rabbet=layout==='rabbet';
 const inner=[opening.x0+gap,opening.x1-gap,insideBottom??opening.z0+gap,insideTop??opening.z1-gap];
 const reveal=rabbet?rabbetReveal:gap;
 const center=w=>(w.start+w.end)/2;
 const outer=inset?inner:[
  (opening.left.id==='left'?0:center(opening.left))+reveal,
  (opening.right.id==='right'?input.width:center(opening.right))-reveal,
  outsideBottom??reveal,outsideTop??input.height-reveal
 ];
 const yBack=input.depth+(inset?-thickness:rabbet?1:1.5);
 return {inner,outer,yBack,yFront:yBack+thickness-(rabbet?rabbetDepth:0)};
}

export function cabinetDoor(input,result,drawerZone=null,segment=null){
 if(!input.door)return null;
 const settings={...doorDefaults,...input.door};
 if(segment)settings.hingeSide=segment.hingeSide;
 const {layout,hingeSide,thickness,gap,rabbetReveal,rabbetDepth}=settings;
 if(!Object.hasOwn(doorLayouts,layout)||!['left','right'].includes(hingeSide))throw Error('Einbaulage oder Türanschlag ist ungültig.');
 const opening=segment?.opening??(drawerZone?{...drawerZone.opening,z1:drawerZone.split,upperDatum:'Frontteilung'}:doorOpenings(input).find(o=>o.id===settings.opening));
 if(!opening)throw Error('Die gewählte Türöffnung gibt es nicht mehr. Bitte die Öffnung unter „Anbauteile“ neu wählen.');
 const inset=layout==='inset',rabbet=layout==='rabbet';
 const hingeBoundary=hingeSide==='left'?opening.left:opening.right;
 const middle=!['left','right'].includes(hingeBoundary.id);
 const rabbetChoice=rabbetHingeChoice(settings);
 if(rabbet&&!['blum','salice'].includes(rabbetChoice))throw Error('Topfband für die überfälzte Tür auswählen.');
 const hinge=doorHinges[rabbet&&rabbetChoice==='blum'?(middle?'rabbetBlumHalf':'rabbetBlum'):layout==='overlay'&&middle?'half':layout];
 const numeric=[thickness,gap,...(rabbet?[rabbetReveal,rabbetDepth]:[])];
 if(numeric.some(n=>!Number.isFinite(n)||n<=0))throw Error('Türdicke, Fugen und Falzmaße müssen größer als 0 mm sein.');
 if(thickness<=hinge.cupDepth&&!hinge.falzBlum)throw Error('Die Tür ist zu dünn für die Topfbohrung dieses Bands.');
 if(rabbet&&rabbetDepth>=thickness)throw Error('Die Falztiefe muss kleiner als die Türdicke sein.');
 const head=segment?.bounds??(drawerZone?{outsideTop:drawerZone.split-drawerZone.gap,insideTop:drawerZone.split-gap/2}:{});
 const {outer,inner,yBack,yFront}=cabinetFrontProfile(input,opening,settings,head);
 if(outer[1]<=outer[0]||outer[3]<=outer[2])throw Error('Die Fugen lassen keine gültige Türfläche übrig.');
 if(!inset&&(outer[0]>=opening.x0||outer[1]<=opening.x1||(!segment?.lowerVirtual&&outer[2]>=opening.z0)||(!drawerZone&&!segment?.upperVirtual&&outer[3]<=opening.z1)))
  throw Error('Die Frontfugen sind zu groß. Die Tür muss die Öffnung an allen vier Kanten überdecken.');
 if(rabbet&&(inner[1]<=inner[0]||inner[3]<=inner[2]))throw Error('Die Falzluft lässt keinen gültigen Falzkern übrig.');
 const [x0,x1,z0,z1]=outer;
 const boreSurface=rabbet?inner:outer;
 if(boreSurface[1]-boreSurface[0]<35||boreSurface[3]-boreSurface[2]<35)throw Error('Die Tür bietet zu wenig Fläche für einen 35-mm-Topf.');
 const tongue=rabbet?[inner[0],yBack-rabbetDepth,inner[2],inner[1],yBack,inner[3]]:null;
 const envelope=tongue??[x0,yBack,z0,x1,yFront,z1];
 const collision=result.parts.find(p=>p.origin.every((v,i)=>Math.min(p.max[i],envelope[i+3])-Math.max(v,envelope[i])>0.001));
 if(collision)throw Error('Die geschlossene Tür überschneidet „'+collision.name+'“. Öffnung, Einbaulage oder Rücksprung des Bauteils prüfen.');
 const cells=([left,right,bottom,top])=>[[left,bottom],[right,bottom],[right,top],[left,top]];
 const layers=[{low:yBack,high:yFront,cells:[cells(outer)]}];
 if(tongue)layers.unshift({low:tongue[1],high:yBack,cells:[cells(inner)]});
 const name='Drehtür'+(segment?' '+segment.number:'')+' · '+doorLayouts[layout];
 const material=frontMaterial(settings.leafMaterials?.[(segment?.number??1)-1],frontMaterial(settings.material,input.material));
 const part={id:segment?'cabinet-door-'+segment.number:'cabinet-door',name,material,origin:[0,0,0],previewColor:[192,154,106],solid:{axis:'Y',uvAxes:['X','Z'],layers}};
 const warnings=[];
 if(rabbet&&rabbetChoice==='salice'&&(thickness<12||thickness>20))warnings.push('Salice gibt diese gedämpfte Ausführung für leichte Holztüren von 12 bis 20 mm an.');
 if(rabbet&&rabbetChoice==='salice'&&(hingeSide==='left'?inner[0]-x0:x1-inner[1])>=18)warnings.push('Der Falz am Band ist breiter als der verfügbare Topfabstand. Falz und Bohrbild nach Salice-Einbaubeispiel abstimmen.');
 if(!rabbet&&(thickness<16||thickness>26))warnings.push('Die Dicke liegt außerhalb der regulären Blum-Mindestfugentabelle; Anschlagversuch und Herstellerplanung prüfen.');
 const door={name,number:segment?.number,settings,opening,hinge,part,outer,inner,tongue,yBack,yFront,warnings,
  width:round(x1-x0),height:round(z1-z0),thickness,material,hand:hingeSide==='left'?'DIN links':'DIN rechts'};
 return {...door,bores:cabinetDoorBores(door,result,input)};
}


export const doorStackLimit=8;

export function cabinetDoors(input,result,drawerZone=null){
 if(!input.door)return [];
 const settings={...doorDefaults,...input.door};
 const count=settings.count??1;
 if(!Number.isInteger(count)||count<1||count>doorStackLimit)throw Error('Eine bis '+doorStackLimit+' Drehtüren übereinander wählen.');
 if(count===1)return [cabinetDoor(input,result,drawerZone)];
 const opening=drawerZone?.opening??doorOpenings(input).find(o=>o.id===settings.opening);
 if(!opening)throw Error('Die gewählte Türöffnung gibt es nicht mehr.');
 const bottom=opening.z0,top=drawerZone?.split??opening.z1;
 const frontGap=settings.layout==='rabbet'?settings.rabbetReveal:settings.gap;
 const boards=(input.interior?.shelves??[]).filter(shelf=>
  shelf.kind==='fixed'&&shelf.left===opening.left.id&&shelf.right===opening.right.id
 ).map(shelf=>result.parts.find(part=>part.id==='interior-'+shelf.id))
  .filter(part=>part&&part.origin[2]>bottom&&part.max[2]<top)
  .sort((a,b)=>a.origin[2]-b.origin[2]);
 const outerBottom=settings.layout==='inset'?bottom+settings.gap:frontGap;
 const outerTop=drawerZone?top-(settings.layout==='inset'?settings.gap/2:drawerZone.gap):
  settings.layout==='inset'?top-settings.gap:input.height-frontGap;
 const lowerHeight=count===2?settings.lowerDoorHeight:null;
 if(lowerHeight!=null&&(!Number.isFinite(lowerHeight)||lowerHeight<=0||
  lowerHeight>=outerTop-outerBottom-frontGap))
  throw Error('Höhe der unteren Tür: Ein Maß größer als 0 mm eingeben, das noch Platz für die obere Tür und die Fuge lässt.');
 const divisions=Array.from({length:count-1},(_,i)=>{
  const chosenCenter=lowerHeight!=null?outerBottom+lowerHeight+frontGap/2:null;
  const candidate=boards.length===count-1?boards[i]:null;
  const board=candidate&&(chosenCenter==null||Math.abs((candidate.origin[2]+candidate.max[2])/2-chosenCenter)<.001)?candidate:null;
  const center=chosenCenter??(board?(board.origin[2]+board.max[2])/2:outerBottom+(outerTop-outerBottom+frontGap)*(i+1)/count-frontGap/2);
  return {center,board};
 });
 const make=(trialKeys=[])=>Array.from({length:count},(_,i)=>{
  const lower=divisions[i-1],upper=divisions[i];
  const z0=lower?.board?.max[2]??lower?.center??bottom;
  const z1=upper?.board?.origin[2]??upper?.center??top;
  const fixedLower=lower?.board&&Math.abs(lower.board.max[1]-input.depth)<.001;
  const fixedUpper=upper?.board&&Math.abs(upper.board.max[1]-input.depth)<.001;
  const useBoard=settings.layout==='rabbet'||settings.layout==='inset';
  const bounds={
   outsideBottom:lower?lower.center+frontGap/2:undefined,
   outsideTop:upper?upper.center-frontGap/2:drawerZone?top-drawerZone.gap:undefined,
   insideBottom:lower?(fixedLower&&useBoard?z0+settings.gap:lower.center+settings.gap/2):undefined,
   insideTop:upper?(fixedUpper&&useBoard?z1-settings.gap:upper.center-settings.gap/2):drawerZone?top-settings.gap/2:undefined
  };
  return cabinetDoor({...input,door:{...input.door,blumCheck:trialKeys[i]}},result,drawerZone,{
   number:i+1,hingeSide:settings.hingeSides?.[i]??settings.hingeSide,
   opening:{...opening,z0,z1,upperDatum:upper&&!upper.board||!upper&&drawerZone?'Frontteilung':undefined},
   bounds,lowerVirtual:lower&&!lower.board,upperVirtual:upper&&!upper.board
  });
 });
 const doors=make();
 const checks=doors.map(door=>door.bores.trialKey);
 return checks.every(Boolean)&&settings.blumCheck===JSON.stringify(checks)?make(checks):doors;
}
