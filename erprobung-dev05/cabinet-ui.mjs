import {reviewDrawingPages,drawingSheetPreview} from './core/drawing-sheet-layout.mjs?v=einzelne-textfelder';
import {cabinetZinkenKind,cabinetZinkenMethods,cabinetZinkenMethodIssue,cabinetZinkenSheets} from './cabinet-zinken.mjs?v=zinkenprojektion-1';
import {oddZinkenCount} from './core/zinken-teilung.mjs';
import {checkedMountingFeet,feetEditor,mountingFeetSheet,mountingFeetPurchase} from './mounting-feet.mjs?v=fusszuordnung';
import {createProjectSheetArrangement} from './frame-sheet-arrange.mjs?v=einzelne-textfelder';
import {cabinetWorktop,worktopDefaults} from './core/cabinet-worktop.mjs';
import {decorNames} from './core/preview-decor.mjs?v=bauhaus-dekore';
import {cabinetFascias,fasciaPositions,fasciaDefaults,fasciaMounting} from './core/cabinet-fascia.mjs?v=blenden-1';
import {workshopShell,workshopElement,preserveTalkPosition,workshopVersion} from './workshop-shell.mjs?v=detailschritt';
import {classicalCarcass,carcassLayouts} from './core/classical-carcass.mjs?v=formschluss';
import {dovetailRoles} from './core/dovetail-roles.mjs?v=formschluss';
import {render} from './core/renderer.mjs?v=bauhaus-dekore';
import {interiorJointTypes,interiorJointAllowed} from './core/interior-joints.mjs';
import {mitreSectionSvg} from './core/mitre-section.mjs?v=linienregeln';
import {cabinetPlinth,cabinetPlinthParts,cabinetPlinthProposal,cabinetPlinthDefaults} from './core/cabinet-plinth.mjs?v=einzelne-textfelder';
import {cabinetDrawingPages} from './core/cabinet-drawing.mjs?v=einzelne-textfelder';
import {cabinetDoor,cabinetDoors,doorStackLimit,doorDefaults,doorHinges,doorLayouts,doorOpenings,rabbetHingeChoice} from './core/cabinet-door.mjs?v=untere-tuerhoehe';
import {cabinetDoorDrillSheets,cabinetDoorHardwareSheet} from './core/cabinet-door-drawing.mjs?v=einzelne-textfelder';
import {doorBoreDefaults} from './core/cabinet-door-bores.mjs?v=salice-planung';
import {cabinetDrawer,drawerDefaults,drawerFrontZone,drawerGuides,drawerCornerOptions,drawerZinkenMethods} from './core/cabinet-drawer.mjs?v=drawer-zinken';
import {cabinetDrawerPages} from './core/cabinet-drawer-drawing.mjs?v=einzelne-textfelder';
import {cabinetHandles,handleSettings,handleTypes,handleDrawing} from './core/cabinet-handles.mjs?v=korpus-blattanordnung';
import {cabinetEdgeTypes,cabinetEdgeParts,cabinetDrawerEdgeParts,cabinetPlinthEdgeParts,cabinetDoorEdgeId,cabinetEdging,cabinetEdges,cabinetEdgeValue,cabinetStockParts} from './core/cabinet-edging.mjs?v=blenden-1';
export const CABINET_STATUS_VIEW='cabinet-front-v5';
export const VERSION=workshopVersion('Korpus');
export const defaults={width:600,height:720,depth:429,thickness:19,material:'Eiche',materialKind:'wood',layout:'KO-02',corner:'Runddübel',cabinetKind:'standing',backMode:'groove',backThickness:6,backGrooveDepth:8,backGrooveWidth:6.5,backRearLip:13.5,interior:{partitions:[],shelves:[]}};
export function cabinetStatusImage(result){
 const canvas=document.createElement('canvas');canvas.width=360;canvas.height=260;
 const image=render(result,{width:360,height:260,view:'cabinetFront'});
 canvas.getContext('2d').putImageData(new ImageData(image.pixels,360,260),0,0);
 return canvas.toDataURL('image/png');
}
export function confirmCabinet(input,previous=null){
 if(input.cabinetKind==='hanging'&&input.mountingHeight!=null&&
  (!Number.isFinite(input.mountingHeight)||input.mountingHeight<0))
  throw Error('Montagehöhe: Oberkante des Hängeschrank-Korpus ab fertigem Fußboden in mm eingeben.');
 if(input.cabinetKind==='hanging'&&Number.isFinite(input.mountingHeight)&&input.mountingHeight<input.height)
  throw Error('Montagehöhe: Die Oberkante muss mindestens der Korpushöhe entsprechen.');
 const issue=input.zinkenMethod&&cabinetZinkenMethodIssue(input);
 if(issue)throw Error(issue);
 const {result}=classicalCarcass(input);
 const zone=drawerFrontZone(input);
 const drawer=cabinetDrawer(input,result,zone);
 const doors=cabinetDoors(input,result,zone),door=doors[0]??null;
 result.parts.push(...doors.map(door=>door.part));
 result.doors=doors;
 result.door=door;
 if(drawer)result.parts=[...result.parts,...drawer.parts];
 result.drawer=drawer;
 result.worktop=cabinetWorktop(input,door,drawer);
 if(result.worktop)result.parts.push(result.worktop.part);
 result.handles=cabinetHandles(input,doors,drawer);
 result.parts.push(...result.handles.flatMap(h=>h.parts));
 result.fascias=cabinetFascias(input,result);
 result.parts.push(...result.fascias.parts);
 const plinth=cabinetPlinth(input);
 if(plinth)result.parts=[...result.parts,...cabinetPlinthParts(plinth)];
 for(const part of result.parts){
  if(part.material==='caseMaterial'){part.previewMaterial=input.material;part.previewDecor=input.previewDecor;}
  else if(part.id.startsWith('plinth-')){part.previewMaterial=input.plinth?.material||input.material;part.previewDecor=input.plinth?.previewDecor;}
  else if(part.material==='backMaterial')part.previewMaterial=input.backMaterial;
  else if(part.id.startsWith('cabinet-door')){part.previewMaterial=part.material;part.previewDecor=input.door?.previewDecor;}
  else if(part.id==='drawer-face'){part.previewMaterial=part.material;part.previewDecor=input.drawer?.previewDecor;}
 }
 const edging=cabinetEdging(input,cabinetStockParts(result,plinth));
 const {edgeBanding,...construction}=input;
 if(input.corner==='Schwalbenschwanzzinken'){
  construction.dovetailTailRole=dovetailRoles({kind:input.cabinetKind??'standing'}).tails;
 }
 if(edging.schedule.length)construction.edgeBanding=edging.selection;
 result.edgeBanding=edging.schedule;
 result.stockCuts=edging.stockCuts;
 const stockParts=new Map(result.parts.map(part=>[part.id,part]));
 result.stockCuts=result.stockCuts.map(cut=>({...cut,decor:decorNames[stockParts.get(cut.id)?.previewDecor]??''}));
 return {state:{version:VERSION,revision:(previous?.revision??0)+1,input:JSON.parse(JSON.stringify(construction)),fabricationReleased:false},result};
}
export function allowedJoints(kind){return Object.entries(interiorJointTypes).filter(([id])=>interiorJointAllowed(id,kind,kind));}
export function acceptCabinetProposal(state,response){
 if(!state||response?.protocol!==1||response.baseRevision!==state.revision||!response.proposal?.input)throw Error('Vorschlag fehlt oder ist veraltet.');
 const joinery=['zinkenMethod','fingerCount','fingerRound','fingerRouterWidth','fingerStart','dovetailCount','dovetailSlope','dovetailRound'];
 const proposed={...response.proposal.input};
 if(proposed.corner===state.input.corner){
  for(const key of joinery)if(Object.hasOwn(state.input,key))proposed[key]=state.input[key];
 }else{
  const issue=cabinetZinkenMethodIssue(proposed);
  if(issue)throw Error(issue);
 }
 const next=confirmCabinet({...proposed,plinth:response.proposal.input.plinth??state.input.plinth,door:state.input.door,drawer:state.input.drawer,handles:state.input.handles,worktop:state.input.worktop,fascias:state.input.fascias,edgeBanding:state.input.edgeBanding,mountingHeight:response.proposal.input.mountingHeight??state.input.mountingHeight},state);
 next.state.title=state.title;return next;
}
export function cabinetLayoutProposal(state,message){
 const wording=message.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue');
 const continuousSides=/\bdurchgehende[nr]?\s+(?:korpus)?seiten\b|\b(?:korpus)?seiten\s+(?:(?:sollen|muessen|bitte)\s+)?(?:durchgehen|durchlaufen|durchgehend|durchlaufend|gehen\s+durch|laufen\s+durch)\b/u;
 const insetBoards=/\b(?:konstruktionsboeden|ober(?:-|boden)\s+und\s+unterboden|beide\s+boeden).{0,55}\bzwischen\s+(?:den|die)\s+(?:beiden\s+)?(?:korpus)?seiten\b/u;
 if(!continuousSides.test(wording)&&!insetBoards.test(wording))return null;
 const response={protocol:1,baseRevision:state.revision};
 if(/\b(?:kein\w*|nicht|ohne|warum|wozu|was bedeutet|was heisst)\b/u.test(wording))return null;
 if(/\d|\b(?:aufliegen|aufliegend|unterliegen|unterliegend|gehrung|zinken|rundduebel|flachduebel|sockel|rueckwand|fachboeden|schubkaesten)\b/u.test(wording))
  return {...response,message:'Für durchgehende Seiten kannst du unter „Projekt → Korpusanordnung“ die gewünschte Variante wählen. Schick mir die Änderung der Korpusanordnung gern auch als eigenen Auftrag.'};
 const current=state.input;
 if(['Gehrung','Fingerzinken','Schwalbenschwanzzinken'].includes(current.corner))
  return {...response,message:'Für durchgehende Seiten mit dazwischenliegenden Böden braucht dieser Korpus eine andere Eckverbindung. Wähle unter „Projekt“ die Korpusanordnung „Durchgehende Seiten“ und die gewünschte Eckverbindung.'};
 if((current.layout??'KO-01')==='KO-01')
  return {...response,message:'Die Seiten gehen bereits durch. Oberboden und Unterboden liegen dazwischen.'};
 const input={...current,layout:'KO-01'};
 const before=confirmCabinet(current).result;
 const after=confirmCabinet(input).result;
 const affected=after.cutlist.flatMap(part=>{
  const previous=before.cutlist.find(p=>p.id===part.id);
  return previous&&previous.grainFirstDimensions.some((value,axis)=>value!==part.grainFirstDimensions[axis])
   ?[{name:part.name,before:previous.grainFirstDimensions,after:part.grainFirstDimensions}]:[];
 });
 return {...response,
  message:'Ich schlage „Durchgehende Seiten“ vor. Oberboden und Unterboden liegen zwischen den Seiten. Die Korpus-Außenmaße bleiben gleich.',
  proposal:{input,affected,warnings:after.warnings,changes:[
   {label:'Korpusanordnung',before:carcassLayouts[current.layout].name,after:carcassLayouts[input.layout].name}
  ]}};
}
export const warningLabels={
 dowel_fit_strength_and_clearance_unverified:'Passung, Festigkeit und Bohrungsfreiheit der Runddübel prüfen.',
 connection_details_unverified:'Anschlussdetails vor der Fertigung prüfen.',
};
export function groupWarnings(warnings=[]){
 const counts=new Map();for(const w of warnings){const code=w.code||'unknown';counts.set(code,(counts.get(code)||0)+1);}
 return [...counts].map(([code,count])=>({text:warningLabels[code]||'Weitere konstruktive Prüfung erforderlich.',count,code}));
}
const deNumber=v=>typeof v==='number'?v.toLocaleString('de-DE',{maximumFractionDigits:3}):String(v);
export function cabinetEdgeList(schedule){
 return workshopElement('ul',{},schedule.map(item=>workshopElement('li',{text:
  [item.part,item.edge,cabinetEdgeTypes[item.type],item.thickness==null?'Belagstärke offen':deNumber(item.thickness)+' mm Belagstärke',deNumber(item.length)+' mm Nennlänge',deNumber(item.plateThickness)+' mm Plattendicke'].join(' · ')})));
}
const partName=v=>String(v||'Bauteil').replace(/\s+[mb]\d+$/,'');
const kindNames={full:'Mittelwand',top:'Stummelseite',fixed:'Konstruktionsboden',adjustable:'Verstellbarer Fachboden'};
const jointNames={'IV-01':'Runddübel','IV-02':'Flachdübel','IV-03':'Nut und angearbeitete Feder','IV-04':'Lose Feder','IV-05':'Durchgestemmte Zapfen','IV-06':'Eingenutet'};
function valueText(v){
 if(v===null||v===undefined)return '–';
 if(Array.isArray(v))return v.map(deNumber).join(' × ');
 if(typeof v==='object'){
  if(v.type)return jointNames[v.type]||'Verbindung';
  if(v.kind)return kindNames[v.kind]||'Bauteil';
  return 'Konstruktionsdaten geändert';
 }
 return kindNames[v]||deNumber(v);
}
export function proposalSummary(p){
 return (p.affected||[]).map(c=>({name:partName(c.name),before:valueText(c.before),after:valueText(c.after)}));
}
export function mountCabinet(root,{load,save,back,talk,historyLoad=()=>[],historySave=async()=>{},active=()=>true,download,initial,initialInput,references,mountingFeet,backLabel='Zurück zur App',formatSheets=pages=>pages,loadArrangement=()=>null,saveArrangement,title=()=>load()?.title||'Neuer Korpus',onStatus=()=>{}}){
 const el=workshopElement;
 let state=load()||null,dirty=!!(state&&initialInput),proposal=null,busy=false,history=historyLoad().slice(-20);const session=Symbol();root.__cabinetSession=session;const isActive=()=>active()&&root.__cabinetSession===session;
 const form=el('div',{class:'card'}), status=el('div',{class:'notice',role:'status'}),output=el('div'),fields={},rows=[];
 function setStatus(text){status.textContent=text;onStatus(text);}
 setStatus(dirty?'Vorlagenangaben im Entwurf · Konstruktion prüfen und übernehmen':state?'Bestätigte Revision '+state.revision:'Entwurf · Grunddaten festlegen');
 const changed=(event)=>{
  dirty=true;proposal=null;proposalBox.replaceChildren();output.hidden=true;materialPane.hidden=true;
  refreshJoineryFields();refreshFeetEditor();refreshTabs();updateDoorPreview();
  const depthPreview=updateDrawerPreview();updateWorktopPreview();
  updateHandleFields();renderEdgingFields();
  setStatus(event?.target===fields.depth&&depthPreview
   ?depthPreview+' · Bitte Konstruktion prüfen und übernehmen.'
   :'Änderungen noch nicht übernommen. Bitte Konstruktion prüfen.');
 };
 function field(parent,group,key,label,initial,choices,type='number'){
  const x=choices?el('select'):el('input',{type,step:'any'});
  if(choices)for(const [v,n] of choices)x.append(el('option',{value:v,text:n}));
  x.value=initial??'';x.oninput=changed;group[key]=x;parent.append(el('label',{class:'field',text:label},[x]));return x;
 }
 const current={...defaults,...(initialInput??state?.input)};
 for(const [key,label] of [['width','Korpusbreite'],['height','Korpushöhe'],['depth','Korpustiefe'],['thickness','Materialdicke']])field(form,fields,key,label+' (mm)',current[key]);
 field(form,fields,'material','Werkstoffbezeichnung',current.material,null,'text');
 field(form,fields,'materialKind','Werkstoffgruppe',current.materialKind,[['wood','Massivholz'],['technicalWood','Technisches Massivholz · Multiplex / Dreischichtplatte'],['panel','Plattenwerkstoff · Tischlerplatte / Spanplatte / MDF']]);
 field(form,fields,'layout','Korpusanordnung',current.layout,Object.entries(carcassLayouts).map(([k,v])=>[k,v.name]));
 field(form,fields,'corner','Eckverbindung',current.corner,['stumpf','Runddübel','Flachdübel','Gehrung','Falz','Fingerzinken','Schwalbenschwanzzinken'].map(x=>[x,x]));
 field(form,fields,'cabinetKind','Aufstellung',current.cabinetKind,[['standing','Stehmöbel'],['hanging','Hängemöbel']]);
 const mountingHeight=field(form,fields,'mountingHeight','Montagehöhe · Oberkante Korpus ab fertigem Fußboden (mm)',current.mountingHeight);
 mountingHeight.parentElement.hidden=current.cabinetKind!=='hanging';
 fields.cabinetKind.onchange=()=>{mountingHeight.parentElement.hidden=fields.cabinetKind.value!=='hanging';updateHandleFields();refreshJoineryFields();};
 field(form,fields,'backMode','Rückwand',current.backMode,[['none','Ohne'],['applied','Aufgesetzt'],['rebate','Gefälzt'],['groove','Eingenutet']]);
 for(const [key,label] of [['backThickness','Rückwanddicke'],['backGrooveDepth','Nuttiefe'],['backGrooveWidth','Nutbreite'],['backRearLip','Rückwandrücksprung']])field(form,fields,key,label+' (mm)',current[key]);
 const joineryFields={},joineryPanel=el('div',{class:'card'});
 const joineryGrid=el('div',{class:'kc-project-grid'}),joineryHint=el('p',{class:'hint',role:'status'});
 joineryPanel.append(el('h3',{text:'Zinkenteilung'}),joineryGrid,joineryHint);
 field(joineryGrid,joineryFields,'zinkenMethod','Fertigungsart',current.zinkenMethod??'',[
  ['', 'Bitte wählen'],...cabinetZinkenMethods('Fingerzinken')
 ]);
 const rounding=[['nearest','Nächstgelegene ungerade Zahl'],['lower','Nächstkleinere ungerade Zahl'],['upper','Nächstgrößere ungerade Zahl']];
 field(joineryGrid,joineryFields,'fingerRound','Teilzahl runden',current.fingerRound??(state?.input.corner==='Fingerzinken'?'':'nearest'),
  [['','Bisherige automatische Teilung'],...rounding]);
 field(joineryGrid,joineryFields,'fingerCount','Teilfelder (optional)',current.fingerCount);
 field(joineryGrid,joineryFields,'fingerRouterWidth','Nutfräserbreite e (mm)',current.fingerRouterWidth);
 field(joineryGrid,joineryFields,'dovetailRound','Teilzahl runden',current.dovetailRound??'nearest',rounding);
 field(joineryGrid,joineryFields,'dovetailCount','Teilfelder (optional)',current.dovetailCount);
 field(joineryGrid,joineryFields,'dovetailSlope','Flankenneigung 1 : n',current.dovetailSlope??7);
 function refreshJoineryFields(){
  const corner=fields.corner.value,kind=cabinetZinkenKind(corner),method=joineryFields.zinkenMethod;
  joineryPanel.hidden=!kind;
  const options=cabinetZinkenMethods(corner).map(([key])=>key);
  for(const option of method.options)option.hidden=option.disabled=!!option.value&&!options.includes(option.value);
  if(!options.includes(method.value))method.value='';
  const router=method.value==='router',finger=kind==='finger',dovetail=kind==='dovetail',chosen=!!method.value;
  const visible={fingerRound:finger&&chosen&&!router,fingerCount:finger&&chosen&&!router,fingerRouterWidth:finger&&router,
   dovetailRound:dovetail&&chosen,dovetailCount:dovetail&&chosen,dovetailSlope:dovetail&&chosen};
  for(const [key,show] of Object.entries(visible))joineryFields[key].parentElement.hidden=!show;
  const roleHint=dovetail?(dovetailRoles({kind:fields.cabinetKind.value}).tails==='sides'
   ?'Schwalben an den Seitenteilen, Zinken an Ober- und Unterboden (Formschluss).'
   :'Schwalben an Ober- und Unterboden, Zinken an den Seitenteilen (Formschluss).'):'';
  joineryHint.textContent=roleHint;
  if(!chosen)return;
  const width=Number(fields.depth.value)-(fields.backMode.value==='applied'?Number(fields.backThickness.value):0);
  const thickness=Number(fields.thickness.value);
  if(!(width>0&&thickness>0))return;
  if(finger&&router){
   joineryHint.textContent='Zu zinkende Brettbreite '+deNumber(width)+' mm · Die Nutfräserbreite bestimmt die Teilung.';
   return;
  }
  const ratio=width/thickness,round=joineryFields[finger?'fingerRound':'dovetailRound'].value;
  const explicit=Number(joineryFields[finger?'fingerCount':'dovetailCount'].value);
  const count=explicit>0?explicit:round?oddZinkenCount(ratio,round):Math.max(3,Math.min(80,Math.round(ratio)));
  joineryHint.textContent=(roleHint?roleHint+' ':'')+deNumber(width)+' mm ÷ '+deNumber(thickness)+' mm = '+deNumber(ratio)+
   ' · '+count+' Teilfelder à '+deNumber(width/count)+' mm';
 }
 const extraKeys=['dowelDiameter','dowelLength','dowelCount','dowelMargin','biscuitSpec','mitreSpec','cornerRebateDepth','fingerCount','fingerStart','dovetailCount','dovetailSlope','dovetailRound','backMaterial','backFitClearance'];
 const constructionDetails=Object.fromEntries(extraKeys.filter(key=>Object.hasOwn(current,key)).map(key=>[key,current[key]]));
 const interiors=el('div',{class:'card'},[el('h3',{text:'Innenaufteilung'})]), partitionList=el('div'),shelfList=el('div');
 const edgingFields=el('div');
 const edgingDetails=el('details',{class:'card'},[el('summary',{text:'Kantenbelag'}),
  el('p',{class:'hint',text:'Belag und Stärke je Kante wählen. Die App zieht die Stärke für den Plattenkern ab. Fugen, Einbaumaße und Fertigmaße beziehen sich auf das fertige Bauteil.'}),edgingFields]);
 const banding=new Map(Object.entries(current.edgeBanding??{}));
 const edgingOpen=new Set();
 let edgingStructure='';
 function renderEdgingFields(){
  const inside=rows.map(({type,fields})=>({id:'interior-'+fields.id.value,
   name:kindNames[fields.kind.value]+' '+fields.id.value,thicknessAxis:type==='partition'?'X':'Z'}));
  const doorCount=Number(doorFields.count.value);
  const fronts=doorEnabled.checked&&Number.isInteger(doorCount)&&doorCount>=1&&doorCount<=doorStackLimit
   ?Array.from({length:doorCount},(_,index)=>({id:cabinetDoorEdgeId(index+1),name:doorCount===1?'Drehtür':'Drehtür '+(index+1)+' (von unten)',thicknessAxis:'Y'})):[];
  const parts=[...cabinetEdgeParts,...inside,...fronts];
  if(fields.backMode.value!=='none')parts.push({id:'back',name:'Rückwand',thicknessAxis:'Y'});
  if(drawerEnabled.checked)parts.push(...cabinetDrawerEdgeParts);
  if(worktopEnabled.checked)parts.push({id:'cabinet-worktop',name:'Arbeitsplatte',thicknessAxis:'Z'});
  if(plinthEnabled.checked)parts.push(...cabinetPlinthEdgeParts);
  for(const [key,controls] of Object.entries(fasciaControls))if(controls.enabled.checked)parts.push({id:'fascia-'+key,name:fasciaPositions[key],thicknessAxis:'Y'});
  const structure=JSON.stringify(parts);
  if(structure===edgingStructure)return;
  edgingStructure=structure;
  edgingFields.replaceChildren(...parts.map(part=>{
   const summary=el('summary',{text:part.name});
   const group=el('details',{class:'card'},[summary]);
   group.open=edgingOpen.has(part.id);
   group.ontoggle=()=>{if(group.isConnected){if(group.open)edgingOpen.add(part.id);else edgingOpen.delete(part.id);}};
   const edges=cabinetEdges(part.thicknessAxis??part.axes[2]);
   const updateSummary=()=>{
    const count=edges.filter(edge=>Object.hasOwn(cabinetEdgeTypes,cabinetEdgeValue(banding.get(part.id)?.[edge.id]).type)).length;
    summary.textContent=part.name+(count?' · '+count+(count===1?' belegte Kante':' belegte Kanten'):'');
   };
   const controls=edges.map(edge=>{
    const label=part.name+' · '+edge.name;
    const value=cabinetEdgeValue(banding.get(part.id)?.[edge.id]);
    const select=el('select',{'aria-label':label},[['','Ohne Belag'],...Object.entries(cabinetEdgeTypes)]
     .map(([value,text])=>el('option',{value,text})));
    select.value=value.type??'';
    const thickness=el('input',{type:'number',step:'any',min:'.001','aria-label':label+' · Belagstärke (mm)'});
    thickness.value=value.thickness??'';
    thickness.disabled=!select.value;
    const saveEdge=()=>{
     banding.set(part.id,{...banding.get(part.id),[edge.id]:{type:select.value,
      thickness:thickness.value===''?null:thickness.valueAsNumber}});
     updateSummary();changed();
    };
    select.onchange=()=>{
     thickness.disabled=!select.value;
     thickness.value='';
     saveEdge();
    };
    thickness.onchange=saveEdge;
    return el('div',{},[el('label',{class:'field',text:edge.name},[select]),
     el('label',{class:'field',text:'Belagstärke (mm)'},[thickness])]);
   });
   group.append(el('div',{class:'kc-project-grid'},controls));
   updateSummary();return group;
  }));
 }
 const jointOptions=()=>[['','Noch offen'],...allowedJoints(fields.materialKind.value)];
 const bounds=()=>[['left','Linke Korpusseite'],...rows.filter(r=>r.type==='partition').map(r=>[r.fields.id.value,r.fields.id.value]),['right','Rechte Korpusseite']];
 const refill=(x,opts,fallback='')=>{const old=x.value;x.replaceChildren(...opts.map(([v,n])=>el('option',{value:v,text:n})));x.value=opts.some(([v])=>v===old)?old:fallback;};
 function refresh(){for(const r of rows){for(const k of Object.keys(r.specs))refill(r.fields[k],jointOptions());if(r.type==='shelf'){refill(r.fields.left,bounds(),'left');refill(r.fields.right,bounds(),'right');}}}
 function addRow(type,data={}){
  const r={type,node:el('div',{class:'card'}),fields:{},specs:{}};rows.push(r);
  const F=(k,l,v,c,t)=>field(r.node,r.fields,k,l,v,c,t);
  const prefix=type==='partition'?'m':'b';let i=1;while(rows.some(q=>q.fields.id?.value===prefix+i))i++;
  const idField=F('id','Bauteilkennung',data.id??prefix+i,null,'text');idField.parentElement.hidden=true;idField.onchange=()=>{refresh();changed();};
  if(type==='partition'){
   F('kind','Ausführung',data.kind??'full',[['full','Mittelwand'],['top','Stummelseite am Oberboden']]);
   F('position','Position ab linker Innenfläche (mm)',data.position??200);F('height','Stummelseitenhöhe (mm)',data.height??150);
  }else{
   F('kind','Ausführung',data.kind??'fixed',[['fixed','Konstruktionsboden'],['adjustable','Verstellbarer Fachboden']]);
   F('left','Linke Begrenzung',data.left??'left',bounds());F('right','Rechte Begrenzung',data.right??'right',bounds());F('height','Höhe ab Unterboden (mm)',data.height??150);F('clearance','Seitliche Einbauluft (mm)',data.clearance??0);
  }
  for(const [k,label] of type==='partition'?[['topJoint','Oberer Anschluss'],['bottomJoint','Unterer Anschluss']]:[['leftJoint','Linker Anschluss'],['rightJoint','Rechter Anschluss']]){
   F(k,label,data[k]?.type??'',jointOptions());const x=el('textarea',{rows:'2',placeholder:'Optionale Parameter, z. B. {"wedged":true}'});
   x.value=JSON.stringify(Object.fromEntries(Object.entries(data[k]??{}).filter(([k])=>k!=='type')));x.oninput=changed;r.specs[k]=x;r.node.append(el('details',{},[el('summary',{text:'Erweiterte Anschlussdaten'}),x]));
  }
  F('thickness','Materialdicke (mm)',data.thickness??Number(fields.thickness.value));F('frontInset','Rücksprung vorne (mm)',data.frontInset??0);F('rearInset','Rücksprung hinten (mm)',data.rearInset??0);
  r.fields.kind.addEventListener('change',renderEdgingFields);
  const del=el('button',{class:'ghost',type:'button',text:'Bauteil entfernen'});del.onclick=()=>{
   const id='interior-'+r.fields.id.value;banding.delete(id);edgingOpen.delete(id);
   rows.splice(rows.indexOf(r),1);r.node.remove();renderEdgingFields();refresh();changed();
  };r.node.append(del);(type==='partition'?partitionList:shelfList).append(r.node);
 }
 function read(){
  const input={...constructionDetails,previewDecor:state?.input.previewDecor};const value=x=>x.type==='number'?(x.value.trim()===''?NaN:Number(x.value)):x.value;
  for(const [k,x] of Object.entries(fields))if(k!=='title'&&(k!=='mountingHeight'||fields.cabinetKind.value==='hanging'))input[k]=value(x);
  if(cabinetZinkenKind(input.corner)){
   for(const [key,control] of Object.entries(joineryFields)){
    if(control.value==='')delete input[key];
    else input[key]=value(control);
   }
  }
  if(banding.size)input.edgeBanding=Object.fromEntries(banding);
  if(plinthEnabled.checked){
   input.plinth={...state?.input.plinth};
   for(const [key,control] of Object.entries(plinthFields))input.plinth[key]=value(control);
  }
  input.interior={partitions:[],shelves:[]};
  for(const r of rows){const o={};for(const [k,x] of Object.entries(r.fields)){
   if(k.endsWith('Joint')){if(!x.value||r.type==='partition'&&k==='bottomJoint'&&r.fields.kind.value==='top'||r.type==='shelf'&&r.fields.kind.value==='adjustable')continue;const spec=JSON.parse(r.specs[k].value||'{}');if(!spec||typeof spec!=='object'||Array.isArray(spec))throw Error('Zusatzangaben müssen ein JSON-Objekt sein');o[k]={...spec,type:x.value};}
   else if(!(r.type==='partition'&&k==='height'&&r.fields.kind.value==='full'))o[k]=value(x);
  }input.interior[r.type==='partition'?'partitions':'shelves'].push(o);}
  if(worktopEnabled.checked)input.worktop={...Object.fromEntries(Object.entries(worktopFields).map(([key,control])=>[key,value(control)])),previewDecor:state?.input.worktop?.previewDecor};
  const fascias=Object.fromEntries(Object.entries(fasciaControls).filter(([,c])=>c.enabled.checked).map(([key,c])=>[key,Object.fromEntries(Object.entries(c.fields).map(([name,control])=>[name,value(control)]))]));
  if(Object.keys(fascias).length)input.fascias=fascias;
  if(doorEnabled.checked){
   input.door={...state?.input.door,...Object.fromEntries(Object.entries(doorFields).map(([key,control])=>[key,control.value===''&&(Object.hasOwn(doorBoreDefaults,key)||key==='lowerDoorHeight')?null:value(control)])),
    blumCheck:checkedKey};
   if(input.door.count!==2)input.door.lowerDoorHeight=null;
   if(input.door.count>1){
    input.door.hingeSides=stackHinges.slice(0,input.door.count);
    const leafMaterials=stackMaterials.slice(0,input.door.count);
    if(leafMaterials.some(Boolean))input.door.leafMaterials=leafMaterials;
   }
  }
  if(drawerEnabled.checked){
   input.drawer={...state?.input.drawer,...Object.fromEntries(Object.entries(drawerFields).map(([key,control])=>[key,value(control)]))};
   for(const key of ['zinkenMethod','zinkenRound','zinkenCount','fingerRouterWidth','fingerStart','dovetailSlope']){
    const control=drawerFields[key];
    if(control.parentElement.hidden||control.value==='')delete input.drawer[key];
   }
  }
  const activeGrips=Object.entries(gripFields).filter(([key,fields])=>fields.type.value&&
   (key==='door'?doorEnabled.checked:drawerEnabled.checked));
  if(activeGrips.length)input.handles=Object.fromEntries(activeGrips.map(([key,fields])=>[key,{
   ...Object.fromEntries(Object.entries(fields).map(([name,control])=>[name,
    control.value===''&&['fromEdge','fromTop'].includes(name)?null:value(control)])),
   reference:'first'
  }]));
  if(input.handles?.door&&input.door?.count>1){
   input.handles.doorLeaves=Object.fromEntries(leafGripFields.slice(0,input.door.count).map((fields,i)=>[i+1,{
    edge:fields.edge.value,
    fromEdge:fields.fromEdge.value===''?null:value(fields.fromEdge),
    fromTop:fields.fromTop.value===''?null:value(fields.fromTop)
   }]));
  }
  return input;
 }
 let refreshDrawingSheets=()=>[],drawingArrangement=null;
 const feetPanel=el('div',{class:'card'});
 function refreshFeetEditor(){
  if(!mountingFeet)return;
  feetPanel.replaceChildren(el('h3',{text:'Zukauffüße'}));
  if(!state||dirty){
   feetPanel.append(el('p',{class:'hint',text:'Übernimm zuerst die aktuellen Korpusmaße.'}));
   return;
  }
  const current=mountingFeet.load(),body=state.input;
  if(!current&&(body.cabinetKind==='hanging'||body.plinth)){
   feetPanel.append(el('p',{class:'hint',text:'Zukauffüße können einem stehenden Korpus ohne Plattensockel zugeordnet werden.'}));
   return;
  }
  feetPanel.append(feetEditor({current,body,presets:mountingFeet.presets,
   save:async feet=>{
    if(dirty||busy||!isActive()||state.input!==body)throw Error('Der Korpusstand wurde geändert. Öffne die Zuordnung erneut.');
    await mountingFeet.save(feet);
   },
   onSaved:()=>{if(isActive()){present(confirmCabinet(state.input).result);setStatus('Zuordnung der Zukauffüße gespeichert.');}}
  }));
 }
 function present(result){
  refreshFeetEditor();
  output.replaceChildren();output.hidden=false;materialPane.replaceChildren();materialPane.hidden=false;
  const card=el('div',{class:'card'},[el('h3',{text:'Werkzeichnung · Planungsentwurf'}),el('p',{text:'Keine Fertigungsfreigabe. Bearbeitungen, Einschubwege und Passung prüfen.'})]);
  const select=el('select',{'aria-label':'Blickrichtung der räumlichen Ansicht'});for(const [v,n] of [['cabinetFront','Schräg von vorne'],['front','Gerade von vorne'],['side','Rechts'],['top','Oben'],['back','Hinten'],['left','Links'],['bottom','Unten']])select.append(el('option',{value:v,text:n}));
  const canvas=el('canvas',{width:'760',height:'520',style:'width:100%;height:auto;max-width:760px'});
  const draw=()=>{const image=render(result,{width:760,height:520,view:select.value});canvas.getContext('2d').putImageData(new ImageData(image.pixels,760,520),0,0);};select.onchange=draw;
  const images=new Map();
  const svgUrl=data=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(data);
  const svg=(data,alt)=>{
   const image=el('img',{src:svgUrl(data),alt,class:'wdDrawingImage'});
   images.set(data,image);
   return image;
  };
  const plinth=cabinetPlinth(state.input),doors=result.doors,door=result.door,drawer=result.drawer,heading=state.title||title();
  const pages=cabinetDrawingPages(state.input,result,heading,plinth);
  const fasciaCount=result.fascias.parts.length,bodyIndex=fasciaCount?1:0;
  if(fasciaCount)card.append(svg(pages[0],'Korpus mit Blenden · Gesamtansichten'));
  card.append(svg(pages[bodyIndex],fasciaCount?'Korpus ohne Blenden · Korpusmaße':door?'Korpus mit Drehtür · Vorderansicht, Seitenansicht und Draufsicht':'Korpus · technische Vorderansicht und Seitenansicht'));
  if(plinth){
   card.append(el('h3',{text:'Plattensockel · Gesamthöhe '+deNumber(plinth.totalHeight)+' mm'}),
    ...pages.slice(bodyIndex+1,pages.length-fasciaCount).map((data,index)=>svg(data,'Plattensockel · Detailblatt '+(index+1))));
  }
  if(fasciaCount)card.append(el('h3',{text:'Blenden · Einzelteile und Montagemaße'}),
   ...pages.slice(-fasciaCount).map((data,index)=>svg(data,result.fascias.parts[index].name+' · Einzelteilzeichnung')));
  let joineryIssue=cabinetZinkenMethodIssue(state.input);
  if(cabinetZinkenKind(state.input.corner))try{
   const details=cabinetZinkenSheets(state.input,result,heading);
   details.forEach((detail,i)=>card.append(svg(detail,i===0?'Zinkenverbindung · Einzelteilansichten und zusammengefügte Ecke':'Zinkenverbindung · Schnitt A–A und Teilung')));
   pages.push(...details);
  }catch(error){joineryIssue=error.message;}
  const mitre=result.connectionChecks.find(q=>q.kind==='mitre');if(mitre)try{card.append(svg(mitreSectionSvg(mitre),'Gehrungsschnitt'));}catch(e){card.append(el('p',{text:e.message}));}
  for(const door of doors){
   const leafTitle=doors.length>1?heading+' · Tür '+door.number:heading;
   if(door.bores.issue){
    const openBores=el('button',{class:'secondary',type:'button',text:'Bandpositionen und Bohrmaße öffnen'});
    openBores.onclick=()=>{
     shell.select('project');
     attachments.open=true;boreDetails.open=true;
     const blum=door.hinge.falzBlum;
     const fields=door.settings.layout==='rabbet'
      ?blum?[doorFields.blumCupFromCore,doorFields.blumPlateLine,doorFields.blumPlateDistance]:
       [doorFields.saliceCup,doorFields.salicePlateLine,doorFields.salicePlateDistance]:[];
     (fields.find(control=>control.value==='')??(blum?blumVerified:fields[0])??doorFields.bandCount).focus();
    };
    const hardwareSheet=cabinetDoorHardwareSheet(door,leafTitle);
    card.append(svg(hardwareSheet,'Beschlag und Bohrbild · Einbaumaße offen'),
     el('p',{class:'hint',text:door.bores.issue}),openBores);
    pages.push(hardwareSheet);
   }else{
    const sheets=cabinetDoorDrillSheets(state.input,door,leafTitle);
    const labels=['Bohrblatt 1 · Türinnenseite · Maßstab 1:1','Bohrblatt 2 · Schnitte A–A / B–B und Montageplatten · Maßstab 1:1'];
    sheets.forEach((data,i)=>card.append(svg(data,labels[i])));
    pages.push(...sheets);
    card.append(el('p',{class:'hint',text:'Bohrblätter im PDF bei 100 % auf A4 drucken und das 100-mm-Kontrollmaß nachmessen.'}));
   }
   const [label,href]=door.hinge.docs[1];
   card.append(el('p',{},[el('a',{text:label,href,target:'_blank',rel:'noopener noreferrer'})]));
  }
  if(drawer){
   const sheets=cabinetDrawerPages(drawer,heading,result.handles.find(h=>h.key==='drawer'));
   const labels=['Schubkasten mit Frontdoppel · Werkzeichnung',drawer.guide.kind==='underfloor'?'Schubkasten · Blum TANDEM · Einbau und Bearbeitung':drawer.hardware?'Schubkasten · KA 5632 · Bohrblatt 1:1':'Schubkasten · Führungsquerschnitt','Schubkasten · Einzelteilansichten','Schubkasten · Zinkenverbindung, Schnitt A–A und Teilung'];
   sheets.forEach((data,i)=>card.append(svg(data,labels[i])));
   card.append(guideDetails(drawer));
   pages.push(...sheets);
  }
  if(result.handles.length){
   const templates=handleDrawing(result.handles,heading);
   templates.forEach((sheet,i)=>card.append(svg(sheet,'Bohrschablone 1:1 · '+result.handles[i].name)));
   pages.push(...templates);
  }
  const assigned=mountingFeet?.load();
  let footIssue='',feet=null;
  if(assigned)try{
   feet=checkedMountingFeet(assigned,state.input);
   const detail=mountingFeetSheet(feet,state.input,{title:heading});
   card.append(svg(detail,'Montageansicht · bemaßte Fußmitten'));
   pages.push(detail);
  }catch(error){footIssue='Zukauffüße · '+error.message;}
  const extraPages=el('div'),arrangeStatus=el('p',{class:'hint',role:'status'});
  const drawingRevision=state.revision;
  const arrangement=createProjectSheetArrangement({
   rawPages:()=>pages,formatSheets:source=>formatSheets(source,heading),
   signature:()=>assigned?JSON.stringify([state.revision,assigned]):String(state.revision),legacySignature:value=>value.signature??String(value.revision),
   load:loadArrangement,save:async next=>{
    if(dirty||!isActive()||load()?.revision!==drawingRevision)
     throw Error('Der Korpusstand wurde geändert. Bitte „Blatt anordnen“ erneut öffnen.');
    await saveArrangement(next);
   }
  });
  drawingArrangement=arrangement;
  try{arrangement.remember();}catch(error){console.warn('Gespeicherte Blattanordnung:',error);}
  let printIssue='';
  const alternatives=pages.map(data=>images.get(data).alt);
  const originalImages=pages.map(data=>{
   const image=images.get(data),slot=el('div');
   image.replaceWith(slot);
   return slot;
  });
  card.append(extraPages);
  refreshDrawingSheets=()=>{
   const drawing=arrangement.pages({keepHidden:true}),{pages:sheets,hiddenSheets}=drawing;
   const visible=sheets.filter((_sheet,index)=>!hiddenSheets.includes(index));
   const review=reviewDrawingPages(document,visible,drawing.issue);
   printIssue=[joineryIssue,footIssue,review.issue].filter(Boolean).join(' ');
   arrangeStatus.textContent=[joineryIssue,footIssue,drawing.issue].filter(Boolean).join(' ');
   if(pdf)pdf.disabled=!!printIssue;
   let visibleIndex=0;
   originalImages.forEach((slot,index)=>{
    slot.hidden=hiddenSheets.includes(index);
    if(slot.hidden)return;
    const sheet=review.sheets[visibleIndex++];
    slot.replaceChildren(drawingSheetPreview(document,sheet,arrangement.stored()?undefined:alternatives[index]));
   });
   extraPages.replaceChildren(...review.sheets.slice(visibleIndex).map(sheet=>drawingSheetPreview(document,sheet)));
   return visible;
  };
  let pdf=null;
  refreshDrawingSheets();
  const drawingActions=el('div',{class:'composerActions'});
  card.children[1].after(drawingActions,arrangeStatus);
  if(saveArrangement){
   const arrange=el('button',{class:'secondary',type:'button',text:'Blatt anordnen'});
   arrange.onclick=()=>{
    try{
     if(dirty||!isActive())return;
     arrangement.open(()=>{refreshDrawingSheets();if(!printIssue)arrangeStatus.textContent='Blattanordnung gespeichert.';});
    }catch(error){arrangeStatus.textContent=error.message;}
   };
   drawingActions.append(arrange);
  }
  if(download){
   pdf=el('button',{class:'secondary',type:'button',text:'A4-PDF herunterladen'});
   pdf.disabled=!!printIssue;
   pdf.onclick=async()=>{
    pdf.disabled=true;
    try{const output=refreshDrawingSheets();if(printIssue)throw Error(printIssue);await download(output);}
    catch(e){setStatus('PDF: '+e.message);}finally{pdf.disabled=!!printIssue;}
   };
   drawingActions.append(pdf);
  }
  const preview=el('details',{},[el('summary',{text:'Räumliche Ansicht'}),select,canvas]);
  preview.addEventListener('toggle',()=>{if(preview.open)draw();});
  card.append(preview);
  output.append(card);
  const cut=el('div',{class:'card'},[el('h3',{text:'Zuschnitt · Plattenkernmaße'})]),list=el('ul');
  for(const p of result.stockCuts){
   const size=p.dimensions?p.dimensions.map(deNumber).join(' × ')+' mm ('+p.order+')':
    'Plattenkernmaß offen · Belagstärke: '+p.pendingEdges.join(', ');
   const finished=p.nominalDimensions?' · Fertigmaß '+p.nominalDimensions.map(deNumber).join(' × ')+' mm':'';
   list.append(el('li',{text:(p.quantity??1)+' × '+p.name+' · '+size+' · '+p.material+(p.decor?' · Oberfläche: '+p.decor:'')+finished}));
  }
  cut.append(list);materialPane.append(cut);
  if(result.edgeBanding.length)materialPane.append(el('div',{class:'card'},[
   el('h3',{text:'Kantenbelag je Bauteil'}),cabinetEdgeList(result.edgeBanding),
   el('p',{class:'hint',text:'Kantenlängen am fertigen Bauteil, ohne Zugabe.'})]));
  purchasePane.replaceChildren();
  if(feet){
   const part=mountingFeetPurchase(feet,'');
   purchasePane.append(el('h3',{text:'Zukauffüße'}),el('p',{text:[part.quantity,part.item,part.supplier,part.product,part.dimensions].filter(Boolean).join(' · ')}));
  }
  if(plinth)purchasePane.append(el('h3',{text:'Zukaufteile für den Sockel'}),el('ul',{},plinth.model.purchased.map(p=>el('li',{text:p.quantity+' '+p.item+' · '+p.spec}))));
  for(const door of doors)purchasePane.append(el('h3',{text:doors.length>1?'Topfbänder · Tür '+door.number:'Topfbänder für die Drehtür'}),
   ...(doors.length>1?[el('p',{text:(door.bores.zAxes?.length??door.settings.bandCount??doorBoreDefaults.bandCount)+' Topfbänder · '+door.hand})]:[]),
   hingeDetails(door.hinge,door.warnings,door.bores));
  if(drawer?.hardware)purchasePane.append(el('h3',{text:'Schubkastenauszug'}),guideDetails(drawer));
  if(result.handles.length)purchasePane.append(el('h3',{text:'Griffe'}),el('ul',{},result.handles.map(h=>
   el('li',{text:'1 × '+h.label+' · '+h.name+(h.type==='pull'?' · Lochabstand '+deNumber(h.spacing)+' mm':'')}))));
  const con=el('details',{class:'card'},[el('summary',{text:'Verbindungsdetails und Prüfhinweise'})]);
  const groups=new Map();for(const q of result.connectionChecks){const name=q.kind==='dowel'?'Runddübel':jointNames[q.type]||q.name||({mitre:'Gehrung',biscuit:'Flachdübel',interior:'Innenverbindung'})[q.kind]||'Verbindung';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(q);}
  for(const [name,qs] of groups){const box=el('details',{},[el('summary',{text:name+' · '+qs.length+' Anschlüsse'})]);for(const q of qs){for(const p of [...(q.pending||[]),...(q.steps||[])])box.append(el('p',{text:p}));for(const p of q.materials||[])box.append(el('p',{text:p.name+' · '+p.quantity+' Stück'}));}con.append(box);}
  for(const w of groupWarnings(result.warnings))con.append(el('p',{text:w.text+' ('+w.count+'×)'}));output.append(con);
  summary.textContent=state.title+' · '+[state.input.width,state.input.height,state.input.depth].map(deNumber).join(' × ')+' mm · '+state.input.material+' · Revision '+state.revision+(plinth?' · Gesamthöhe mit Sockel '+deNumber(plinth.totalHeight)+' mm':'')+(state.input.cabinetKind==='hanging'?' · Oberkante ab Fußboden '+(Number.isFinite(state.input.mountingHeight)?deNumber(state.input.mountingHeight)+' mm':'offen'):'');
  refreshTabs();
 }
 for(const p of current.interior?.partitions||[])addRow('partition',p);for(const p of current.interior?.shelves||[])addRow('shelf',p);
 fields.materialKind.onchange=()=>{refresh();changed();};fields.layout.onchange=()=>{if(fields.layout.value==='KO-04')fields.corner.value='Gehrung';else if(fields.corner.value==='Gehrung')fields.corner.value='Runddübel';changed();};
 const ap=el('button',{class:'secondary',type:'button',text:'Mittelwand / Stummelseite hinzufügen'}),as=el('button',{class:'secondary',type:'button',text:'Fachboden hinzufügen'});ap.onclick=()=>{addRow('partition');renderEdgingFields();refresh();changed();};as.onclick=()=>{addRow('shelf');renderEdgingFields();refresh();changed();};interiors.append(partitionList,ap,shelfList,as);
 const update=el('button',{class:'primary',type:'button',text:'Konstruktion prüfen und übernehmen'}),exit=el('button',{class:'ghost',type:'button',text:backLabel});exit.onclick=()=>{if(!dirty||confirm('Nicht übernommene Änderungen verwerfen?'))back();};
 update.onclick=async()=>{if(busy||!isActive())return;proposal=null;proposalBox.replaceChildren();busy=true;update.disabled=true;try{const input=read();const issue=cabinetZinkenMethodIssue(input);if(issue)throw Error(issue);const next=confirmCabinet(input,state);next.state.title=title();await save(next.state,next.result,drawingArrangement?.stored());state=next.state;dirty=false;if(!isActive())return;shell.select(talk?'talk':'project');present(next.result);setStatus('Bestätigte Revision '+state.revision+' · Planungsentwurf.');}catch(e){output.hidden=true;setStatus('Prüfung / Darstellung: '+e.message);}finally{busy=false;update.disabled=false;}};
 const talkBox=el('div',{class:'card'}), transcript=el('div'), proposalBox=el('div'), question=el('textarea',{rows:'3',placeholder:'Was möchtest du ändern oder besprechen?'}), send=el('button',{class:'primary',type:'button',text:'Fachsimpeln'});
 const paintHistory=()=>{transcript.replaceChildren(...history.map(h=>el('div',{class:'kc-message '+(h.role==='user'?'kc-user':'kc-assistant')},[el('strong',{text:h.role==='user'?'Du':'Werkstatt-Talk'}),el('p',{text:h.text})])));};
 const record=async(role,text)=>{history=[...history,{role,text}].slice(-20);preserveTalkPosition(transcript,paintHistory);await historySave(history);};
 
 function showProposal(){
  proposalBox.replaceChildren();if(!proposal)return;
  proposalBox.append(el('h3',{text:'Änderungsvorschlag – noch nicht übernommen'}));
  const p=proposal.proposal, details=el('details',{},[el('summary',{text:'Maßänderungen und Details anzeigen'})]);
  const affected=proposalSummary(p);proposalBox.append(el('p',{text:affected.length?affected.length+' Bauteile werden angepasst oder ergänzt.':'Konstruktionsdaten werden geändert.'}));
  for(const c of p.changes||[]){const label=String(c.label).replace(/^Bauteil [mb]\d+$/,'Bauteil').replace(/^[mb]\d+ · /,'Bauteil · ');details.append(el('p',{text:label+': '+valueText(c.before)+' → '+valueText(c.after)}));}
  for(const c of affected)details.append(el('p',{text:c.name+': '+c.before+' → '+c.after+' mm'}));
  const warnings=groupWarnings(p.warnings);if(warnings.length){const notes=el('details',{},[el('summary',{text:'Prüfhinweise vor Fertigung ('+warnings.length+' Themen)'})]);for(const w of warnings)notes.append(el('p',{text:w.text+' ('+w.count+'×)'}));details.append(notes);proposalBox.append(el('p',{class:'hint',text:'Planungsentwurf – keine Fertigungsfreigabe. Prüfhinweise beachten.'}));}
  proposalBox.append(details);
  const yes=el('button',{class:'primary',type:'button',text:'Änderung übernehmen'}),no=el('button',{class:'secondary',type:'button',text:'Verwerfen'});
  no.onclick=async()=>{proposal=null;proposalBox.replaceChildren();await record('assistant','Vorschlag verworfen. Bestätigter Stand unverändert.');};
  yes.onclick=async()=>{if(busy||dirty||!isActive())return;busy=true;yes.disabled=no.disabled=send.disabled=update.disabled=true;try{
   const next=acceptCabinetProposal(state,proposal);next.state.title=title();await save(next.state,next.result,drawingArrangement?.stored());state=next.state;proposal=null;
   await record('assistant','Änderung übernommen. Bestätigte Revision '+state.revision+'.');
   if(!isActive())return;
   preserveTalkPosition(transcript,()=>mountCabinet(root,{load,save,back,talk,historyLoad,historySave,active,download,formatSheets,loadArrangement,saveArrangement,title,onStatus,references,mountingFeet}),()=>root.querySelector('.kc-transcript'));
  }catch(e){setStatus('Übernahme: '+e.message);}finally{busy=false;yes.disabled=no.disabled=send.disabled=update.disabled=false;}};
  proposalBox.append(yes,no);
 }
 send.onclick=async()=>{
  if(busy||!isActive())return;
  const message=question.value.trim();
  if(!message)return;
  if(message.length>4000){setStatus('Bitte Nachricht kürzen.');return;}
  if(proposal){setStatus('Bitte den vorhandenen Vorschlag zuerst übernehmen oder verwerfen.');return;}
  const plinthShortcut=/^(?:(?:ein(?:en)?|der|den)\s+)?(?:plattensockel|sockel(?:höhe)?)(?:\s*[:=]?\s*\d+(?:[,.]\d+)?\s*(?:mm|cm)?)?(?:\s+bitte)?[.!?]?$/iu.test(message);
  const drawerShortcut=/^(?:(?:ein(?:en)?|der|den)\s+)?schubkasten(?:\s+(?:hinzufügen|einbauen|bitte))?[.!?]?$/iu.test(message);
  const worktopShortcut=/^(?:(?:eine|die)\s+)?arbeitsplatte(?:\s+(?:hinzufügen|einbauen|bitte))?[.!?]?$/iu.test(message);
  const fasciaShortcut=/^(?:(?:eine?|die)\s+)?(?:(?:seitliche|obere|linke|rechte)\s+)?(?:blende[n]?|passleiste[n]?)(?:\s+(?:hinzufügen|einbauen|bitte))?[.!?]?$/iu.test(message);
  if(!plinthShortcut&&!drawerShortcut&&!worktopShortcut&&!fasciaShortcut&&(!state||dirty)){setStatus('Bitte zuerst die aktuellen Korpusdaten bestätigen.');return;}
  busy=true;send.disabled=update.disabled=true;
  const base=state?.revision,context=history.slice(-20);
  preserveTalkPosition(transcript,()=>proposalBox.replaceChildren());
  try{
   await record('user',message);preserveTalkPosition(transcript,()=>{question.value='';});
   if(plinthShortcut||drawerShortcut||worktopShortcut||fasciaShortcut){
    const attachment=fasciaShortcut?'die seitlichen und oberen Blenden':worktopShortcut?'die Arbeitsplatte':drawerShortcut?'den Schubkasten':'den Plattensockel';
    await record('assistant','Unter „Projekt → Anbauteile“ findest du '+attachment+'. Dort kannst du die Maße einstellen.');
    if(!isActive())return;
    const link=el('button',{class:'secondary',type:'button',text:'Projekt · Anbauteile öffnen'});
    link.onclick=()=>{
     shell.select('project');
     attachments.open=true;
     if(fasciaShortcut)fasciaGroup.open=true;
     (fasciaShortcut?fasciaControls.left.enabled:worktopShortcut?worktopEnabled:drawerShortcut?drawerEnabled:plinthEnabled).focus({preventScroll:true});
     attachments.scrollIntoView({block:'center'});
    };
    preserveTalkPosition(transcript,()=>proposalBox.append(link));
    return;
   }
   if(!isActive()||dirty||state.revision!==base)return;
   const local=cabinetLayoutProposal(state,message)||cabinetPlinthProposal(state,message);
   const {plinth,door,drawer,handles,worktop,fascias,edgeBanding,zinkenMethod,fingerRouterWidth,fingerRound,...cabinetInput}=state.input;
   if(cabinetInput.corner==='Fingerzinken'&&(zinkenMethod==='router'||fingerRound))cabinetInput.fingerCount=classicalCarcass(state.input).result.parameters.fingerCount;
   const response=local||await talk({protocol:1,input:cabinetInput,revision:base,message,history:context});
   if(!isActive()||dirty||state.revision!==base)return;
   if(response.protocol!==1||response.baseRevision!==base||typeof response.message!=='string')throw Error('Serverstand oder Antwort nicht kompatibel.');
   await record('assistant',response.message);
   if(!isActive()||dirty||state.revision!==base)return;
   if(response.proposal){
    if(!local){
     delete response.proposal.input.plinth;
    }
    acceptCabinetProposal(state,response);proposal=response;preserveTalkPosition(transcript,showProposal);
   }
  }catch(e){setStatus('Werkstatt-Talk: '+e.message);}finally{busy=false;send.disabled=update.disabled=false;}};
 const summary=el('p',{class:'kc-summary',text:'Neuer Korpus · Grunddaten festlegen'}),materialPane=el('div'),projectPane=el('div'),purchasePane=el('div',{class:'card'});
 const attachments=el('details',{class:'card'},[el('summary',{text:'Anbauteile'})]);
 const plinthEnabled=el('input',{type:'checkbox'}),plinthFields={},plinthSettings=el('div',{class:'kc-project-grid'});
 plinthEnabled.checked=!!current.plinth;
 plinthSettings.hidden=!plinthEnabled.checked;
 plinthEnabled.onchange=()=>{plinthSettings.hidden=!plinthEnabled.checked;changed();};
 attachments.append(el('label',{class:'field'},[plinthEnabled,' Plattensockel']),plinthSettings);
 const plinthInput={...cabinetPlinthDefaults,...current.plinth};
 for(const [key,label] of [['height','Sockelhöhe (mm)'],['inset','Rücksprung umlaufend (mm)'],['rearInset','Zusätzlicher Rücksprung hinten (mm)'],['thickness','Sockelplattendicke (mm)']])
  field(plinthSettings,plinthFields,key,label,plinthInput[key]);
 plinthSettings.append(el('p',{class:'hint',text:'Breite und Tiefe ergeben sich aus dem Korpusboden und dem umlaufenden Rücksprung.'}));
 const worktopEnabled=el('input',{type:'checkbox'}),worktopFields={},worktopSettings=el('div',{class:'kc-project-grid'});
 const worktopInfo=el('p',{class:'hint','aria-live':'polite'});
 const worktopInput={...worktopDefaults,...current.worktop};
 worktopEnabled.checked=!!current.worktop;worktopEnabled.onchange=changed;
 attachments.append(el('label',{class:'field'},[worktopEnabled,' Arbeitsplatte']),worktopSettings);
 for(const [key,label] of [['thickness','Plattendicke'],['left','Überstand links'],['right','Überstand rechts'],['rear','Überstand hinten'],['front','Überstand vor der fertigen Front']])
  field(worktopSettings,worktopFields,key,label+' (mm)',worktopInput[key]);
 field(worktopSettings,worktopFields,'material','Werkstoff der Arbeitsplatte',worktopInput.material,null,'text').placeholder='Korpuswerkstoff';
 worktopSettings.append(worktopInfo);
 function updateWorktopPreview(){
  worktopSettings.hidden=!worktopEnabled.checked;
  if(!worktopEnabled.checked)return;
  try{
   const input=read(),result=classicalCarcass(input).result,zone=drawerFrontZone(input);
   const plate=cabinetWorktop(input,cabinetDoors(input,result,zone)[0],cabinetDrawer(input,result,zone));
   worktopInfo.textContent='Arbeitsplatte '+[plate.width,plate.depth,plate.thickness].map(deNumber).join(' × ')+' mm (B × T × D) · '+plate.material;
  }catch(error){worktopInfo.textContent=error.message;}
 }
 const fasciaControls={};
 const fasciaGroup=el('details',{class:'card'},[el('summary',{text:'Seitliche und obere Blenden'}),
  el('p',{class:'hint',text:'Blenden ergänzen den Korpus außen. Seitenblenden gehen über die Korpushöhe; die obere Blende reicht über die gesamte Breite einschließlich der gewählten Seitenblenden. Der Rücksprung bezieht sich auf die fertige Front ohne Griffe.'})]);
 for(const [key,label] of Object.entries(fasciaPositions)){
  const settings={...fasciaDefaults(key,current.thickness),...current.fascias?.[key]};
  const enabled=el('input',{type:'checkbox','aria-label':label}),controls=el('div',{class:'kc-project-grid'}),group={enabled,fields:{}};
  fasciaControls[key]=group;
  enabled.checked=!!current.fascias?.[key];controls.hidden=!enabled.checked;
  enabled.onchange=()=>{controls.hidden=!enabled.checked;changed();};
  fasciaGroup.append(el('label',{class:'field'},[enabled,' '+label]),controls);
  const F=(name,caption,value,options,type)=>{const labelText=label+' · '+caption;
   const control=field(controls,group.fields,name,labelText,value,options,type);control.setAttribute('aria-label',labelText);return control;};
  F('size',key==='top'?'Höhe (mm)':'Breite (mm)',settings.size);
  F('thickness','Materialdicke (mm)',settings.thickness);
  F('setback','Rücksprung ab fertiger Front (mm)',settings.setback);
  F('material','Werkstoff',settings.material,null,'text').placeholder='Korpuswerkstoff';
  F('previewDecor','Dekor',settings.previewDecor??'',[['','Wie Werkstoff / Korpus'],...Object.entries(decorNames)]);
  F('mounting','Befestigungsart',settings.mounting,Object.entries(fasciaMounting));
 }
 attachments.append(fasciaGroup);
 const doorEnabled=el('input',{type:'checkbox'}),doorFields={},doorGrid=el('div',{class:'kc-project-grid'}),doorSettings=el('div',{},[doorGrid]);
 const doorInfo=el('div',{class:'hint','aria-live':'polite'}),doorHardware=el('div');
 const doorNote=el('p',{class:'hint',text:'Fugen beziehen sich auf die Korpuskanten oder auf die Mitte einer Mittelwand. Bei überfälzten Türen wird der Falzkern aus der lichten Öffnung und der Falzluft berechnet.'});
 const doorInput={...doorDefaults,...doorBoreDefaults,count:1,...current.door};
 const stackHinges=[...(doorInput.hingeSides??[])];
 const stackMaterials=Array.isArray(doorInput.leafMaterials)?[...doorInput.leafMaterials]:[];
 let trialKey=null,checkedKey=doorInput.blumCheck??null;
 doorEnabled.checked=!!current.door;
 doorSettings.hidden=!doorEnabled.checked;
 doorEnabled.onchange=()=>{doorSettings.hidden=!doorEnabled.checked;changed();};
 attachments.append(el('label',{class:'field'},[doorEnabled,' Drehtür']),doorSettings);
 const doorField=(key,label,value,choices,parent=doorGrid)=>{
  const control=field(parent,doorFields,key,label,value,choices);
  control.setAttribute('aria-label',label);
  return control;
 };
 doorField('layout','Einbaulage',doorInput.layout,Object.entries(doorLayouts));
 const openingOptions=input=>doorOpenings(input).map(o=>[o.id,o.label]);
 doorField('opening','Türöffnung',doorInput.opening,openingOptions(current));
 const sides=[['left','DIN links'],['right','DIN rechts']];
 doorField('hingeSide','Türanschlag von vorn',doorInput.hingeSide,sides);
 const count=doorField('count','Drehtüren übereinander',doorInput.count);
 count.min='1';count.max=String(doorStackLimit);count.step='1';
 const lowerDoorHeight=doorField('lowerDoorHeight','Höhe der unteren Tür (mm)',doorInput.lowerDoorHeight);
 lowerDoorHeight.placeholder='Automatisch geteilt';
 const doorMaterial=field(doorGrid,doorFields,'material','Werkstoff der Drehtür',doorInput.material??'',null,'text');
 doorMaterial.placeholder='Korpuswerkstoff';
 const stack=el('div',{class:'kc-project-grid'}),stackHint=el('p',{class:'hint',
  text:'Ohne eigenes Höhenmaß teilt die App die Front gleichmäßig. Passen Zahl und Lage der festen Böden zur Türanzahl, liegen die Fugen auf diesen Böden. Mit Höhenmaß wird die obere Tür aus dem verbleibenden Platz abgeleitet.'});
 doorSettings.append(stack,stackHint);
 function refreshStack(){
  const number=Number(count.value);
  const multiple=Number.isInteger(number)&&number>1&&number<=doorStackLimit;
  doorFields.hingeSide.parentElement.hidden=multiple;
  lowerDoorHeight.parentElement.hidden=number!==2;
  doorMaterial.parentElement.firstChild.textContent=multiple?'Gemeinsamer Werkstoff der Drehtüren':'Werkstoff der Drehtür';
  stackHint.hidden=!multiple;
  if(!multiple){stack.replaceChildren();return;}
  if(stack.childElementCount===number)return;
  stack.replaceChildren(...Array.from({length:number},(_,i)=>{
   const label='Tür '+(i+1)+' · Anschlag (von unten)';
   const side=el('select',{'aria-label':label},sides.map(([value,text])=>el('option',{value,text})));
   side.value=stackHinges[i]??doorFields.hingeSide.value;
   side.onchange=()=>{stackHinges[i]=side.value;changed();};
   const materialLabel='Tür '+(i+1)+' · Werkstoff (von unten)';
   const material=el('input',{type:'text','aria-label':materialLabel,placeholder:'Gemeinsamer Türwerkstoff',value:stackMaterials[i]??''});
   material.oninput=()=>{stackMaterials[i]=material.value.trim();changed();};
   return el('div',{},[el('label',{class:'field'},[label,side]),el('label',{class:'field'},[materialLabel,material])]);
  }));
 }
 doorField('thickness','Türdicke (mm)',doorInput.thickness);
 doorField('gap','Fuge je Kante (mm)',doorInput.gap);
 doorField('rabbetReveal','Frontfuge je Kante (mm)',doorInput.rabbetReveal);
 doorField('rabbetDepth','Falztiefe (mm)',doorInput.rabbetDepth);
 const boreGrid=el('div',{class:'kc-project-grid'}),saliceGrid=el('div',{class:'kc-project-grid'}),blumGrid=el('div',{class:'kc-project-grid'});
 const boreDetails=el('details',{},[el('summary',{text:'Bandpositionen und Bohrbild'}),boreGrid,blumGrid,saliceGrid]);
 const hingeChoice=doorField('rabbetHinge','Topfband für Falzanschlag',rabbetHingeChoice(doorInput),
  [['blum','Blum 95°-Profiltürscharnier'],['salice','Salice Universal CBP2AE9']],boreGrid);
 const openRabbetBores=()=>{if(doorFields.layout.value==='rabbet')boreDetails.open=true;};
 doorFields.layout.addEventListener('change',openRabbetBores);
 openRabbetBores();
 for(const [key,label] of [['bandCount','Anzahl Topfbänder'],['bandTop','Bandachse ab Türkante oben (mm)'],['bandBottom','Bandachse ab Türkante unten (mm)']]){
  const control=doorField(key,label,doorInput[key],null,boreGrid);
  if(key!=='bandCount')control.placeholder='Automatisch';
 }
 for(const [key,label] of [['saliceCup','Topfmitte ab fertiger Bandkante (mm)'],['salicePlateLine','Lochreihe ab Korpusvorderkante (mm)'],['salicePlateDistance','Distanz der Domi-Schraubplatte (mm)']])
  doorField(key,label,doorInput[key],null,saliceGrid);
 const saliceFields=[doorFields.saliceCup,doorFields.salicePlateLine,doorFields.salicePlateDistance];
 const resetSalice=el('button',{class:'secondary',type:'button',text:'Salice-Maße automatisch berechnen'});
 resetSalice.onclick=()=>{for(const control of saliceFields)control.value='';changed();};
 saliceGrid.append(el('p',{class:'hint',text:'Leere Felder verwenden die automatische Planung. Für einen Sonderanschlag kannst du alle drei Maße überschreiben.'}),resetSalice);
 for(const [key,label] of [['blumCupFromCore','Blum · Topfmitte ab Falzkante (mm)'],['blumPlateLine','Blum · Lochreihe ab Korpusvorderkante (mm)'],['blumPlateDistance','Blum · Distanz der Kreuzmontageplatte (mm)']])
  doorField(key,label,doorInput[key],null,blumGrid);
 const blumVerified=el('input',{type:'checkbox'});
 blumVerified.onchange=()=>{checkedKey=blumVerified.checked?trialKey:null;changed();};
 blumGrid.append(el('label',{class:'field'},[blumVerified,' Blum-Falzanschlag am Probestück geprüft']));

 const pilotGrid=el('div',{class:'kc-project-grid'});
 boreDetails.append(el('details',{},[el('summary',{text:'Vorbohrungen für die gewählten Schrauben'}),pilotGrid]));
 for(const [key,label] of [['doorPilotDiameter','Tür · Vorbohrdurchmesser (mm)'],['doorPilotDepth','Tür · Vorbohrtiefe (mm)'],['sidePilotDiameter','Montageplatte · Vorbohrdurchmesser (mm)'],['sidePilotDepth','Montageplatte · Vorbohrtiefe (mm)']])
  doorField(key,label,doorInput[key],null,pilotGrid);
 doorSettings.append(doorInfo,doorNote,boreDetails,doorHardware);
 function hingeDetails(hinge,warnings=[],bores=null){
  return el('div',{},[
   el('p',{text:hinge.name+' '+hinge.id+' · '+hinge.angle+'° · Topf Ø 35 mm, Bohrtiefe '+hinge.cupDepth+' mm'}),
   el('p',{text:bores?.plateId?'Montageplatte '+bores.plateId+' · Distanz '+deNumber(bores.plateDistance)+' mm':hinge.plate}),
   ...(bores?.calculated?[el('p',{text:'Berechnet · Topfmitte '+deNumber(bores.cupCenter)+' mm ab Bandkante · Lochreihe '+deNumber(bores.plateLine)+' mm ab Korpusvorderkante'}),
    el('p',{class:'hint',text:'Berechnung für die geschlossene Tür. Der Schwenkweg am Falz ist nicht geprüft.'})]:[]),
   el('p',{class:'hint',text:bores?.issue||'Bandanzahl nach Türgewicht und -größe prüfen. Schrauben und Vorbohrung nach Werkstoff festlegen.'}),
   ...warnings.map(text=>el('p',{class:'hint',text})),
   el('ul',{},hinge.docs.map(([text,href])=>el('li',{},[el('a',{text,href,target:'_blank',rel:'noopener noreferrer'})])))
  ]);
 }
 function updateDoorPreview(){
  if(!doorEnabled.checked)return;
  refreshStack();
  const mode=doorFields.layout.value,rabbet=mode==='rabbet';
  doorFields.rabbetDepth.parentElement.hidden=doorFields.rabbetReveal.parentElement.hidden=!rabbet;
  const gapLabel=rabbet?'Falzluft je Kante (mm)':'Fuge je Kante (mm)';
  doorFields.gap.parentElement.firstChild.textContent=gapLabel;
  doorFields.gap.setAttribute('aria-label',gapLabel);
  const blum=rabbet&&hingeChoice.value==='blum';
  hingeChoice.parentElement.hidden=!rabbet;
  saliceGrid.hidden=!rabbet||blum;
  resetSalice.hidden=saliceFields.every(control=>control.value==='');
  blumGrid.hidden=!blum;
  let hardware=doorHinges[blum?'rabbetBlum':mode],warnings=[],bores=null,allDoors=[];
  try{
   const input=read();
   const old=input.door.opening;
   const opts=openingOptions(input);
   if(old&&!opts.some(([key])=>key===old))opts.push([old,'Entfallene Öffnung · bitte neu wählen']);
   refill(doorFields.opening,opts,'whole');
   input.door.opening=doorFields.opening.value;
   allDoors=cabinetDoors(input,classicalCarcass(input).result,drawerFrontZone(input));
   const door=allDoors[0];
   hardware=door.hinge;warnings=door.warnings;bores=door.bores;
   const opening=door.opening;
   doorInfo.textContent=allDoors.length>1?allDoors.map(door=>'Tür '+door.number+' · '+[door.width,door.height,door.thickness].map(deNumber).join(' × ')+' mm · '+door.material+' · '+door.hand).join('  /  '):'Lichte Öffnung '+[opening.x1-opening.x0,opening.z1-opening.z0].map(deNumber).join(' × ')+' mm · Türblatt '+[door.width,door.height,door.thickness].map(deNumber).join(' × ')+' mm (B × H × D) · '+door.material;
  }catch(e){doorInfo.textContent=e.message;}
  doorFields.saliceCup.placeholder=bores?.calculated?deNumber(bores.cupCenter):'Automatisch';
  doorFields.salicePlateLine.placeholder=bores?.calculated?deNumber(bores.plateLine):'Automatisch';
  doorFields.salicePlateDistance.placeholder=bores?.calculated?deNumber(bores.plateDistance):'Automatisch';
  trialKey=allDoors.length>1&&allDoors.every(door=>door.bores.trialKey)?JSON.stringify(allDoors.map(door=>door.bores.trialKey)):bores?.trialKey??null;
  blumVerified.checked=!!trialKey&&checkedKey===trialKey;
  blumVerified.disabled=!trialKey||[doorFields.blumCupFromCore,doorFields.blumPlateLine,doorFields.blumPlateDistance].some(control=>control.value==='');
  doorHardware.replaceChildren(hingeDetails(hardware,warnings,bores));
 }
 const drawerInput={...drawerDefaults,...current.drawer},drawerFields={};
 const drawerEnabled=el('input',{type:'checkbox'}),drawerGrid=el('div',{class:'kc-project-grid'});
 const drawerFront=el('div',{class:'kc-project-grid'}),drawerInfo=el('p',{class:'hint','aria-live':'polite'}),drawerHardware=el('div');
 const drawerDetails=el('details',{},[el('summary',{text:'Frontdoppel · Details ändern'}),drawerFront]);
 const drawerSettings=el('div',{},[drawerGrid,drawerDetails,drawerInfo,drawerHardware]);
 drawerEnabled.checked=!!current.drawer;
 drawerEnabled.onchange=changed;
 attachments.append(el('label',{class:'field'},[drawerEnabled,' Schubkasten mit Frontdoppel']),drawerSettings);
 field(drawerGrid,drawerFields,'guide','Schubkastenführung',drawerInput.guide,Object.entries(drawerGuides)).setAttribute('aria-label','Schubkastenführung');
 field(drawerGrid,drawerFields,'zone','Frontbereich ab Korpusoberkante (mm)',drawerInput.zone);
 field(drawerGrid,drawerFields,'height','Höhe des Schubkastens (mm)',drawerInput.height);
 field(drawerGrid,drawerFields,'corner','Schubkasten-Eckverbindung',drawerInput.corner??'dowel',Object.entries(drawerCornerOptions)).setAttribute('aria-label','Schubkasten-Eckverbindung');
 field(drawerGrid,drawerFields,'zinkenMethod','Fertigungsart Schubkastenzinken',drawerInput.zinkenMethod??'', [['','Bitte wählen'],...drawerZinkenMethods('finger')]).setAttribute('aria-label','Fertigungsart Schubkastenzinken');
 field(drawerGrid,drawerFields,'zinkenRound','Teilzahl Schubkastenzinken runden',drawerInput.zinkenRound??'nearest',rounding);
 field(drawerGrid,drawerFields,'zinkenCount','Teilfelder Schubkastenzinken (optional)',drawerInput.zinkenCount);
 field(drawerGrid,drawerFields,'fingerRouterWidth','Nutfräserbreite Schubkasten e (mm)',drawerInput.fingerRouterWidth);
 field(drawerGrid,drawerFields,'fingerStart','Erstes Fingerfeld Schubkasten',drawerInput.fingerStart??'ends',[['ends','Vorder-/Hinterstück'],['sides','Seitenteile']]);
 field(drawerGrid,drawerFields,'dovetailSlope','Schubkasten-Flankenneigung 1 : n',drawerInput.dovetailSlope??7);
 function refreshDrawerJoinery(){
  const kind=drawerFields.corner.value,isFinger=kind==='finger',isDovetail=kind==='dovetail';
  const method=drawerFields.zinkenMethod,allowed=drawerZinkenMethods(kind).map(([key])=>key);
  for(const option of method.options)option.hidden=option.disabled=!!option.value&&!allowed.includes(option.value);
  if(!allowed.includes(method.value))method.value='';
  const router=isFinger&&method.value==='router',chosen=!!method.value;
  for(const [key,show] of Object.entries({zinkenMethod:isFinger||isDovetail,zinkenRound:chosen&&!router,zinkenCount:chosen&&!router,
    fingerRouterWidth:router,fingerStart:isFinger&&chosen,dovetailSlope:isDovetail&&chosen}))drawerFields[key].parentElement.hidden=!show;
 }

 field(drawerGrid,drawerFields,'frontMaterial','Werkstoff des Frontdoppels',drawerInput.frontMaterial??'',null,'text').placeholder='Korpuswerkstoff';
 field(drawerFront,drawerFields,'layout','Einbaulage des Frontdoppels',drawerInput.layout,Object.entries(doorLayouts));
 field(drawerFront,drawerFields,'opening','Schubkastenöffnung',drawerInput.opening,openingOptions(current));
 for(const [key,label] of [['thickness','Dicke des Frontdoppels'],['gap','Fugenbreite / Falzluft'],['rabbetReveal','Frontfuge bei Überfälzung'],['rabbetDepth','Falztiefe']])
  field(drawerFront,drawerFields,key,label+' (mm)',drawerInput[key]);
 function guideDetails(drawer){
  const h=drawer.hardware;
  if(!h){
   const parts=drawer.woodParts.filter(p=>p.id.endsWith('-left'));
   return el('div',{},[
    el('p',{text:drawer.guide.name}),
    ...(drawer.fallback?[el('p',{class:'hint',text:'Die klassische Führung benötigt einen fest eingebauten Boden direkt über und unter dem Schubkasten. Für dieses Fach wird die seitlich aufgehängte Führung verwendet.'})]:[]),
    ...(drawer.boards?[el('p',{text:'Fest eingebaute Böden · oben '+drawer.boards.upper.name+' · unten '+drawer.boards.lower.name+' · Schubkastenhöhe aus dem Fach berechnet.'})]:[]),
    el('ul',{},parts.map(p=>el('li',{text:'2 × '+p.type+' · '+[p.size[1],p.size[0],p.size[2]].map(deNumber).join(' × ')+' mm (L × B × H) · '+p.material}))),
    el('p',{class:'hint',text:drawer.guide.groove?'Seitennut: 7 mm tief, 17 mm hoch und 25 mm unter der Oberkante.':'0,5 mm seitliches Spiel je Seite, 1 mm Spiel unter der Kippleiste.'})
   ]);
  }
  if(h.kind==='underfloor')return el('div',{},[
   el('p',{text:'1 Satz · '+h.name+' · Nennlänge '+h.nominal+' mm · Art. '+h.id}),
   el('p',{text:'Kupplung '+h.coupling+' · links und rechts'}),
   el('p',{text:'Boden '+h.insetBottom+' mm zurückgesetzt · Mindesttiefe '+h.minimumDepth+' mm'}),
   el('ul',{},h.docs.map(([text,href])=>el('li',{},[el('a',{text,href,target:'_blank',rel:'noopener noreferrer'})])))
  ]);
  return el('div',{},[
   el('p',{text:'1 Garnitur · '+h.name+' · '+h.length+' mm · Art. '+h.id}),
   el('p',{text:'Einbaubreite '+deNumber(h.clearance)+' mm je Seite · Schienenhöhe '+h.height+' mm · Mindesttiefe '+h.minimumDepth+' mm'}),
   el('p',{text:'Befestigung nach Herstellerzeichnung · Holzschrauben Ø 4 × 14 mm'}),
   el('ul',{},h.docs.map(([text,href])=>el('li',{},[el('a',{text,href,target:'_blank',rel:'noopener noreferrer'})])))
  ]);
 }
 function updateDrawerPreview(){
  drawerSettings.hidden=!drawerEnabled.checked;
  refreshDrawerJoinery();
  if(!drawerEnabled.checked)return;
  drawerDetails.hidden=doorEnabled.checked;
  for(const key of ['rabbetReveal','rabbetDepth'])drawerFields[key].parentElement.hidden=drawerFields.layout.value!=='rabbet';
  drawerFields.height.parentElement.hidden=false;
  drawerHardware.replaceChildren();
  try{
   const input=read();
   const opts=openingOptions(input);
   if(input.drawer.opening&&!opts.some(([key])=>key===input.drawer.opening))opts.push([input.drawer.opening,'Entfallene Öffnung · bitte neu wählen']);
   refill(drawerFields.opening,opts,'whole');
   input.drawer.opening=drawerFields.opening.value;
   const drawer=cabinetDrawer(input,classicalCarcass(input).result);
   drawerInfo.textContent='Frontdoppel '+drawer.frontCut.dimensions.map(deNumber).join(' × ')+' mm (B × H × D) · '+doorLayouts[drawer.settings.layout]+
    (input.door?' wie die Drehtür':'')+' · '+drawer.frontCut.material+' · Schubkasten '+[drawer.width,drawer.depth,drawer.height].map(deNumber).join(' × ')+' mm (B × T × H).'+
    (drawer.corner?' '+drawerCornerOptions[drawer.corner.kind]+' · '+drawer.corner.count+' Teilfelder à '+deNumber(drawer.corner.pitch)+' mm.'+
     (drawer.corner.kind==='dovetail'?' Schwalben an den Seiten, Zinken an Vorder- und Hinterstück (Formschluss).':''):'');
   drawerFields.height.parentElement.hidden=!!drawer.boards;
   drawerHardware.replaceChildren(guideDetails(drawer));
   if(drawer.guide.kind==='underfloor'){
    const {nominal,nextNominal}=drawer.hardware;
    const depthText='Nutzbare Einbautiefe '+deNumber(drawer.usableDepth)+' mm · Führung '+nominal+' mm · Schubkastenlänge '+drawer.depth+' mm';
    const next=nextNominal?'Die nächste Führung mit '+nextNominal+' mm passt ab '+(nextNominal+3)+' mm nutzbarer Einbautiefe.':'Die längste verfügbare Führung ist gewählt.';
    drawerHardware.prepend(el('p',{class:'hint',text:depthText+'. '+next}));
    return depthText;
   }
   return 'Schubkastenlänge '+deNumber(drawer.depth)+' mm';
  }catch(e){drawerInfo.textContent=e.message;return e.message;}
 }
 let legacyDoor=null;
 if(current.handles?.door===true&&Number.isFinite(current.handles.doorHeight)){
  try{legacyDoor=cabinetDoor(current,classicalCarcass(current).result,drawerFrontZone(current));}catch{/* The existing construction check displays invalid saved data. */}
 }
 const gripFields={},gripSections={};
 const leafGripValues=new Map(Object.entries(current.handles?.doorLeaves??{}).map(([key,values])=>[Number(key),values]));
 let leafGripFields=[];
 const gripBox=el('details',{},[el('summary',{text:'Griffe'}),
  el('p',{class:'hint',text:'Ohne eigenes Höhenmaß: Griff bei stehenden Schränken oben, bei Hängeschränken und der oberen Hochschranktür unten; immer gegenüber dem Türanschlag.'})]);
 attachments.append(gripBox);
 for(const [key,name] of [['door','Drehtür'],['drawer','Frontdoppel']]){
  const values=handleSettings(current.handles,key,key==='door'?legacyDoor:null),fields={};
  const section=el('fieldset',{},[el('legend',{text:name})]),grid=el('div',{class:'kc-project-grid'});
  gripFields[key]=fields;gripSections[key]=section;
  section.append(grid);gripBox.append(section);
  const control=(nameKey,label,options)=> {
   const input=field(grid,fields,nameKey,label,values[nameKey],options);
   input.setAttribute('aria-label',name+' · '+label);
   return input;
  };
  control('type','Griffart',[['','Ohne Griff'],...Object.entries(handleTypes)]);
  const sides=[['left','Linke Außenkante'],['right','Rechte Außenkante']];
  if(key==='door')sides.unshift(['auto','Gegenüber dem Türanschlag']);
  control('edge','Bezugskante',sides);
  control('fromEdge','Griffmitte ab Außenkante (mm)').placeholder='Mittig';
  control('fromTop','Griffmitte ab Oberkante (mm)').placeholder='Mittig';
  control('orientation','Ausrichtung',[['vertical','Senkrecht'],['horizontal','Waagerecht']]);
  control('spacing','Lochabstand (mm)');
  control('diameter','Bohrdurchmesser (mm)');
 }
 const leafGripGrid=el('div',{class:'kc-project-grid'});
 gripSections.door.append(leafGripGrid);
 function refreshLeafGrips(){
  const count=Number(doorFields.count.value);
  const multiple=doorEnabled.checked&&!!gripFields.door.type.value&&Number.isInteger(count)&&count>1&&count<=doorStackLimit;
  leafGripGrid.hidden=!multiple;
  if(!multiple||leafGripFields.length===count)return;
  leafGripFields.forEach((fields,i)=>leafGripValues.set(i+1,{
   edge:fields.edge.value,fromEdge:fields.fromEdge.value,fromTop:fields.fromTop.value
  }));
  leafGripGrid.replaceChildren();
  leafGripFields=Array.from({length:count},(_,i)=>{
   const number=i+1,values=leafGripValues.get(number)??{},fields={};
   const label='Tür '+number+(number===count?' (oben)':' (von unten)');
   const group=el('div',{class:'card'},[el('strong',{text:label+' · Griffposition'})]);
   const choice=field(group,fields,'edge','Bezugskante',values.edge??gripFields.door.edge.value,
    [['auto','Gegenüber dem Türanschlag'],['left','Linke Außenkante'],['right','Rechte Außenkante']]);
   choice.setAttribute('aria-label','Tür '+number+' · Bezugskante des Griffs');
   const fromEdge=field(group,fields,'fromEdge','Erste Bohrmitte ab Außenkante (mm)',
    values.fromEdge??gripFields.door.fromEdge.value);
   fromEdge.setAttribute('aria-label','Tür '+number+' · Griffabstand ab Außenkante (mm)');
   const fromTop=field(group,fields,'fromTop','Erste Bohrmitte ab Oberkante (mm)',
    Object.hasOwn(values,'fromTop')?values.fromTop:gripFields.door.fromTop.value);
   fromTop.setAttribute('aria-label','Tür '+number+' · Griffabstand ab Oberkante (mm)');
   group.append(el('p',{class:'hint',text:'Leeres Höhenmaß: automatische Griffposition gegenüber dem Türanschlag.'}));
   leafGripGrid.append(group);return fields;
  });
 }
 function updateHandleFields(){
  gripBox.hidden=!doorEnabled.checked&&!drawerEnabled.checked;
  gripSections.door.hidden=!doorEnabled.checked;
  gripSections.drawer.hidden=!drawerEnabled.checked;
  for(const [key,fields] of Object.entries(gripFields)){
   const {type}=fields;
   const datum=type.value==='pull'?'Erste Bohrmitte':'Griffmitte';
   const frontName=key==='door'?'Drehtür':'Frontdoppel';
   for(const [name,edge] of [['fromEdge','Außenkante'],['fromTop','Oberkante']]){
    const label=datum+' ab '+edge+' (mm)',input=fields[name];
    input.parentElement.firstChild.textContent=label;
    input.setAttribute('aria-label',frontName+' · '+label);
   }
   for(const name of ['edge','fromEdge','fromTop','diameter'])fields[name].parentElement.hidden=!type.value;
   for(const name of ['orientation','spacing'])fields[name].parentElement.hidden=type.value!=='pull';
  }
  const multiple=doorEnabled.checked&&Number(doorFields.count.value)>1;
  gripFields.door.fromTop.parentElement.hidden=multiple||!gripFields.door.type.value;
  gripFields.door.fromTop.placeholder=fields.cabinetKind.value==='hanging'?'Automatisch unten':'Automatisch oben';
  refreshLeafGrips();
  for(const [i,leafFields] of leafGripFields.entries()){
   const label=(gripFields.door.type.value==='pull'?'Erste Bohrmitte':'Griffmitte')+' ab Oberkante (mm)';
   leafFields.fromTop.parentElement.firstChild.textContent=label;
   leafFields.fromTop.setAttribute('aria-label','Tür '+(i+1)+' · '+label);
   leafFields.fromTop.placeholder=fields.cabinetKind.value==='hanging'||i===leafGripFields.length-1?'Automatisch unten':'Automatisch oben';
  }
 }
 form.classList.add('kc-project-grid');const interiorDetails=el('details',{class:'card'},[el('summary',{text:'Innenaufteilung bearbeiten'}),interiors]);projectPane.append(form,joineryPanel,interiorDetails,edgingDetails,attachments,update,...(mountingFeet?[feetPanel]:[]));
 const shell=workshopShell(root,{section:'Korpus',summary,status,talkBox,projectPane,output,materialPane,purchasePane,exit,transcript,proposalBox,question,send,references,available:()=>({talk:!!talk,project:true,drawing:!!state&&!dirty,material:!!state&&!dirty,purchase:!!(mountingFeet?.load()||state?.input.plinth||state?.input.door||state?.input.drawer&&['mechanical','underfloor'].includes(state.input.drawer.guide??'mechanical')||state?.input.handles)&&!dirty}),initial:initial??(state?'talk':'project'),onSelect:key=>{if(key==='talk')paintHistory();if(key==='drawing')refreshDrawingSheets();}});
 function refreshTabs(){shell.refresh();}
 refreshJoineryFields();refreshFeetEditor();paintHistory();refreshTabs();updateDoorPreview();updateDrawerPreview();updateWorktopPreview();updateHandleFields();renderEdgingFields();
 root.readReferenceDraft=()=>{if(busy)throw Error('Bitte die laufende Korpusanfrage abschließen.');return read();};
 if(state&&!dirty)try{present(confirmCabinet(state.input).result);setStatus('Gespeicherte Revision '+state.revision);}catch(e){setStatus('Gespeicherte Daten nicht auswertbar: '+e.message);}
}
