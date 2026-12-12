const round=value=>Math.round(value*1000)/1000;
const plates={0:'173H7100',3:'173H7130',6:'175H9160',9:'175H7190'};
const stockThickness=[16,18,19,20,21,22,23,24,25,26];
const minGap=[.5,.8,1,1.2,1.5,1.8,2.2,2.7,3.5,4.3]; // Blum TB 3 mm, R 1 mm, nominal setting (conservative for TB 3–7).
const salicePlateDistances=[0,2,3,4,6];
// Salice Universalscharniere pp. 9–11, 14 and Domi BAV3M 37/32.
// In the closed position, translate the mounting row by the offset of the cup seating plane.
// This calculation describes the closed installation, without simulating the seven pivots.
function nominalSaliceRabbet(door,input,coreStart,overlay,top,bottom){
 const flangeWidth=37,flangeLength=66,cupDiameter=35;
 if(top<door.outer[3]-door.inner[3]+flangeLength/2||bottom<door.inner[2]-door.outer[2]+flangeLength/2)return null;
 const plateLine=round(37+0.7+input.depth-door.tongue[1]);
 for(const plateDistance of salicePlateDistances){
  const k=round(overlay+plateDistance-1);
  if(k<3||k>18||k<coreStart+flangeWidth-cupDiameter)continue;
  return {cupCenter:round(k+cupDiameter/2),plateLine,plateDistance};
 }
 return null;
}
export const doorBoreDefaults={bandCount:2,bandTop:null,bandBottom:null,saliceCup:null,salicePlateLine:null,salicePlateDistance:null,blumCupFromCore:null,blumPlateLine:null,blumPlateDistance:null,doorPilotDiameter:null,doorPilotDepth:null,sidePilotDiameter:null,sidePilotDepth:null};

export function cabinetDoorBores(door,result,input){
 const {settings,hinge,outer,inner,opening}=door;
 const {layout,hingeSide,bandCount,bandTop,bandBottom,saliceCup,salicePlateLine,salicePlateDistance}={...doorBoreDefaults,...settings};
 const right=hingeSide==='right',rabbet=layout==='rabbet';
 const coreStart=rabbet?(right?outer[1]-inner[1]:inner[0]-outer[0]):0;
 const support=right?opening.right:opening.left;
 const lip=right?outer[1]:outer[0],hingeFace=right?support.start:support.end;
 const endFromEdge=right?lip-hingeFace:hingeFace-lip;
 const top=bandTop??Math.min(100,Math.floor(door.height/4));
 const bottom=bandBottom??Math.min(100,Math.floor(door.height/4));
 if(!Number.isInteger(bandCount)||bandCount<2||bandCount>8||![top,bottom].every(Number.isFinite)||top<25||bottom<25)
  return {issue:'Zwei bis acht Bänder und mindestens 25 mm Abstand der Bandachsen zur oberen und unteren Türkante eintragen.'};
 const pitch=(door.height-top-bottom)/(bandCount-1);
 if(pitch<55)return {issue:'Die Bandachsen müssen für dieses Bohrbild mindestens 55 mm auseinanderliegen.'};
 const fromTop=Array.from({length:bandCount},(_,i)=>round(top+i*pitch));
 const fromBottom=fromTop.map(z=>round(door.height-z));
 const zAxes=fromTop.map(z=>round(outer[3]-z));
 const spacing=45,platePitch=32;
 const openingPositions=zAxes.map(z=>{
  const fromUpper=round(opening.z1-z);
  return {fromUpper,fromLower:round(z-opening.z0),
   upperScrew:round(fromUpper-platePitch/2),lowerScrew:round(fromUpper+platePitch/2)};
 });
 const {blumCupFromCore,blumPlateLine,blumPlateDistance,blumCheck}=settings;
 const trialKey=hinge.falzBlum?JSON.stringify([hinge.id,hingeSide,door.thickness,outer,inner,door.yBack,door.tongue,
  support.start,support.end,input.depth,zAxes,blumCupFromCore,blumPlateLine,blumPlateDistance]):null;
 const positions={fromTop,fromBottom,zAxes,openingPositions,top,bottom,pitch:round(pitch),trialKey};
 const pending=issue=>({...positions,issue});
 let cupCenter,plateLine,plateDistance,plateId,calculated=false;
 if(hinge.falzBlum){
  if(![blumCupFromCore,blumPlateLine,blumPlateDistance].every(Number.isFinite))
   return pending('Für den Blum-Falzanschlag Topfmitte ab Falzkante, Lochreihe und Plattendistanz am Probeanschlag ermitteln und eintragen.');
  if(blumCupFromCore-17.5<3||blumCupFromCore-17.5>7||!Object.hasOwn(plates,blumPlateDistance)||blumPlateLine<=0||blumPlateLine>90)
   return pending('Blum: Topfabstand 3 bis 7 mm ab Falzkante, Plattendistanz 0, 3, 6 oder 9 mm und Lochreihe bis 90 mm ab Korpusvorderkante prüfen.');
  if(settings.thickness<16||settings.thickness>32)
   return pending('Die Türstärke liegt außerhalb der Blum-Planungstabelle für das 95°-Profiltürscharnier.');
  if(blumCheck!==trialKey)return pending('Den Blum-Probeanschlag unter „Bandpositionen und Bohrbild“ bestätigen, um die 1:1-Bohrblätter zu erzeugen.');
  cupCenter=round(coreStart+blumCupFromCore);
  plateLine=blumPlateLine;plateDistance=blumPlateDistance;plateId=plates[plateDistance];
 }else if(rabbet){
  if(settings.thickness<12||settings.thickness>20)
   return pending('CBP2AE9 ist für leichte Holztüren von 12 bis 20 mm vorgesehen.');
  const manual=[saliceCup,salicePlateLine,salicePlateDistance].some(value=>value!==null&&value!==undefined);
  if(manual){
   if(![saliceCup,salicePlateLine,salicePlateDistance].every(Number.isFinite))
    return pending('Für eigene Salice-Einbaumaße alle drei Felder ausfüllen. Leere Felder verwenden die automatische Planung.');
   cupCenter=saliceCup;plateLine=salicePlateLine;plateDistance=salicePlateDistance;
  }else{
   const proposal=nominalSaliceRabbet(door,input,coreStart,endFromEdge,top,bottom);
   if(!proposal)return pending('Für dieses Falzprofil passt die automatische Salice-Auslegung nicht. Falzbreite, Bandhöhen oder eigene Einbaumaße prüfen.');
   ({cupCenter,plateLine,plateDistance}=proposal);
   calculated=true;
  }
  if(!salicePlateDistances.includes(plateDistance)||plateLine<=0||plateLine>90)
   return pending('Für die Schraubplatte Salice Domi BAV3M eine Distanz von 0, 2, 3, 4 oder 6 mm und eine Lochreihe bis 90 mm ab Vorderkante verwenden.');
  plateId='Domi BAV3M · Distanz '+plateDistance+' mm';
  if(cupCenter-17.5<3||cupCenter-17.5>18)
   return pending('Salice gibt für CBP2AE9 einen Topfabstand K von 3 bis 18 mm an. Topfmittelpunkt und Falzanschlag abgleichen.');
 }else{
  const offset=layout==='inset'?-7:hinge.id==='71B3650'?1.5:11;
  const supports=layout==='inset'?[0,3]:[0,3,6,9];
  for(const distance of supports){
   const tb=round(endFromEdge-offset+distance);
   if(tb>=3&&tb<=7){
    cupCenter=tb+17.5;plateDistance=distance;plateId=plates[distance];break;
   }
  }
  if(!plateId)return pending('Der Aufschlag oder die Fuge liegt außerhalb der Blum-Planungstabelle für dieses Band. Fuge und Einbaulage prüfen.');
  const minimum=minGap[stockThickness.findIndex(value=>value>=settings.thickness)];
  if(!minimum||settings.thickness<16||settings.gap<minimum)
   return pending('Türdicke oder Fuge liegt außerhalb der für dieses Bohrblatt geprüften Blum-Werte. Die Herstellerplanung und einen Probeanschlag verwenden.');
  plateLine=37+(layout==='inset'?settings.thickness+1.5:0);
 }
 const screw=round(cupCenter-9.5);
 const coreEnd=rabbet?(right?outer[1]-inner[0]:inner[1]-outer[0]):door.width;
 if(cupCenter-17.5<coreStart||cupCenter+17.5>coreEnd||screw<=coreStart
   ||rabbet&&(outer[3]-inner[3]>top-22.5||inner[2]-outer[2]>bottom-22.5))
  return pending('Topf oder Schraubpunkte liegen im Falz oder außerhalb der Türfläche. Falz, Topfabstand und Bandachsen prüfen.');
 const supportId=support.id==='left'?'side-L':support.id==='right'?'side-R':'interior-'+support.id;
 const wall=result.parts.find(p=>p.id===supportId);
 const sideY=input.depth-plateLine;
 if(!wall||sideY<=wall.origin[1]||sideY>=wall.max[1]
   ||zAxes.some(z=>z-platePitch/2<=wall.origin[2]||z+platePitch/2>=wall.max[2]))
  return pending('Die Schraubpunkte der Montageplatte liegen außerhalb der tragenden Korpusseite oder Mittelwand.');
 const pilot=(diameter,depth,stock)=>diameter==null&&depth==null?null:
  Number.isFinite(diameter)&&diameter>0&&diameter<=6&&Number.isFinite(depth)&&depth>0&&depth<stock?{diameter,depth}:false;
 const doorPilot=pilot(settings.doorPilotDiameter,settings.doorPilotDepth,door.thickness);
 const sidePilot=pilot(settings.sidePilotDiameter,settings.sidePilotDepth,support.end-support.start);
 if(doorPilot===false||sidePilot===false)
  return pending('Vorbohrung mit Durchmesser und Tiefe angeben. Die Sacklochtiefe muss kleiner als die Materialdicke sein.');
 if(doorPilot&&(screw-doorPilot.diameter/2<coreStart
   ||rabbet&&(outer[3]-inner[3]>top-22.5-doorPilot.diameter/2||inner[2]-outer[2]>bottom-22.5-doorPilot.diameter/2)))
  return pending('Eine Tür-Vorbohrung liegt im Falz. Topfposition und Vorbohrmaß prüfen.');
 return {...positions,calculated,topfReferenceOffset:hinge.falzBlum?coreStart:0,doorPilot,sidePilot,cupCenter:round(cupCenter),screw,spacing,platePitch,plateLine:round(plateLine),plateDistance,plateId,
  support,supportId,hingeFace,endFromEdge};
}
