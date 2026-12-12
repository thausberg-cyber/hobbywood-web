const round=value=>Math.round(value*1000)/1000;
const plates={0:'173H7100',3:'173H7130',6:'175H9160',9:'175H7190'};
const stockThickness=[16,18,19,20,21,22,23,24,25,26];
const minGap=[.5,.8,1,1.2,1.5,1.8,2.2,2.7,3.5,4.3]; // Blum TB 3 mm, R 1 mm, nominal setting (conservative for TB 3–7).
export const doorBoreDefaults={bandCount:2,bandTop:null,bandBottom:null,saliceCup:null,salicePlateLine:null,salicePlateDistance:null,doorPilotDiameter:null,doorPilotDepth:null,sidePilotDiameter:null,sidePilotDepth:null};

export function cabinetDoorBores(door,result,input){
 const {settings,hinge,outer,inner,opening}=door;
 const {layout,hingeSide,bandCount,bandTop,bandBottom,saliceCup,salicePlateLine,salicePlateDistance}={...doorBoreDefaults,...settings};
 const right=hingeSide==='right',salice=layout==='rabbet';
 const support=right?opening.right:opening.left;
 const lip=right?outer[1]:outer[0],hingeFace=right?support.start:support.end;
 const endFromEdge=right?lip-hingeFace:hingeFace-lip;
 let cupCenter,plateLine,plateDistance,plateId;
 if(salice){
  // Actual machining dimensions from the selected and tested Salice assembly.
  if(![saliceCup,salicePlateLine,salicePlateDistance].every(Number.isFinite))
   return {issue:'Für Salice den bestätigten Topfmittelpunkt ab fertiger Bandkante, die Lochreihe ab Korpusvorderkante und die Distanz der Domi-Montageplatte eintragen.'};
  cupCenter=saliceCup;plateLine=salicePlateLine;plateDistance=salicePlateDistance;
  if(![0,2,3,6].includes(plateDistance)||plateLine<=0||plateLine>90)
   return {issue:'Für die Schraubplatte Salice Domi BAV3M eine Distanz von 0, 2, 3 oder 6 mm und eine Lochreihe bis 90 mm ab Vorderkante verwenden.'};
  plateId='Domi BAV3M · Distanz '+plateDistance+' mm';
  if(cupCenter-17.5<3||cupCenter-17.5>18)
   return {issue:'Salice gibt für CBP2AE9 einen Topfabstand K von 3 bis 18 mm an. Topfmittelpunkt und Falzanschlag abgleichen.'};
  if(settings.thickness<12||settings.thickness>20)
   return {issue:'CBP2AE9 ist für leichte Holztüren von 12 bis 20 mm vorgesehen.'};
 }else{
  const offset=layout==='inset'?-7:hinge.id==='71B3650'?1.5:11;
  const supports=layout==='inset'?[0,3]:[0,3,6,9];
  for(const distance of supports){
   const tb=round(endFromEdge-offset+distance);
   if(tb>=3&&tb<=7){
    cupCenter=tb+17.5;plateDistance=distance;plateId=plates[distance];break;
   }
  }
  if(!plateId)return {issue:'Der Aufschlag oder die Fuge liegt außerhalb der Blum-Planungstabelle für dieses Band. Fuge und Einbaulage prüfen.'};
  const minimum=minGap[stockThickness.findIndex(value=>value>=settings.thickness)];
  if(!minimum||settings.thickness<16||settings.gap<minimum)
   return {issue:'Türdicke oder Fuge liegt außerhalb der für dieses Bohrblatt geprüften Blum-Werte. Die Herstellerplanung und einen Probeanschlag verwenden.'};
  plateLine=37+(layout==='inset'?settings.thickness+1.5:0);
 }
 const top=bandTop??Math.min(100,Math.floor(door.height/4));
 const bottom=bandBottom??Math.min(100,Math.floor(door.height/4));
 if(!Number.isInteger(bandCount)||bandCount<2||bandCount>8||![top,bottom].every(Number.isFinite)||top<25||bottom<25)
  return {issue:'Zwei bis acht Bänder und mindestens 25 mm Abstand der Bandachsen zur oberen und unteren Türkante eintragen.'};
 const pitch=(door.height-top-bottom)/(bandCount-1);
 if(pitch<55)return {issue:'Die Bandachsen müssen für dieses Bohrbild mindestens 55 mm auseinanderliegen.'};
 const fromTop=Array.from({length:bandCount},(_,i)=>round(top+i*pitch));
 const fromBottom=fromTop.map(z=>round(door.height-z));
 const zAxes=fromTop.map(z=>round(outer[3]-z));
 const screw=round(cupCenter-9.5),spacing=45,platePitch=32;
 const openingPositions=zAxes.map(z=>{
  const fromUpper=round(opening.z1-z);
  return {fromUpper,fromLower:round(z-opening.z0),
   upperScrew:round(fromUpper-platePitch/2),lowerScrew:round(fromUpper+platePitch/2)};
 });
 const coreStart=salice?(right?outer[1]-inner[1]:inner[0]-outer[0]):0;
 const coreEnd=salice?(right?outer[1]-inner[0]:inner[1]-outer[0]):door.width;
 if(cupCenter-17.5<coreStart||cupCenter+17.5>coreEnd||screw<=coreStart
   ||salice&&(outer[3]-inner[3]>top-22.5||inner[2]-outer[2]>bottom-22.5))
  return {issue:'Topf oder Schraubpunkte liegen im Falz oder außerhalb der Türfläche. Falz, Topfabstand und Bandachsen prüfen.'};
 const supportId=support.id==='left'?'side-L':support.id==='right'?'side-R':'interior-'+support.id;
 const wall=result.parts.find(p=>p.id===supportId);
 const sideY=input.depth-plateLine;
 if(!wall||sideY<=wall.origin[1]||sideY>=wall.max[1]
   ||zAxes.some(z=>z-platePitch/2<=wall.origin[2]||z+platePitch/2>=wall.max[2]))
  return {issue:'Die Schraubpunkte der Montageplatte liegen außerhalb der tragenden Korpusseite oder Mittelwand.'};
 const pilot=(diameter,depth,stock)=>diameter==null&&depth==null?null:
  Number.isFinite(diameter)&&diameter>0&&diameter<=6&&Number.isFinite(depth)&&depth>0&&depth<stock?{diameter,depth}:false;
 const doorPilot=pilot(settings.doorPilotDiameter,settings.doorPilotDepth,door.thickness);
 const sidePilot=pilot(settings.sidePilotDiameter,settings.sidePilotDepth,support.end-support.start);
 if(doorPilot===false||sidePilot===false)
  return {issue:'Vorbohrung mit Durchmesser und Tiefe angeben. Die Sacklochtiefe muss kleiner als die Materialdicke sein.'};
 if(doorPilot&&(screw-doorPilot.diameter/2<coreStart
   ||salice&&(outer[3]-inner[3]>top-22.5-doorPilot.diameter/2||inner[2]-outer[2]>bottom-22.5-doorPilot.diameter/2)))
  return {issue:'Eine Tür-Vorbohrung liegt im Falz. Topfposition und Vorbohrmaß prüfen.'};
 return {doorPilot,sidePilot,fromTop,fromBottom,zAxes,openingPositions,cupCenter:round(cupCenter),screw,spacing,platePitch,plateLine:round(plateLine),plateDistance,plateId,
  top,bottom,pitch:round(pitch),support,supportId,hingeFace,endFromEdge};
}
