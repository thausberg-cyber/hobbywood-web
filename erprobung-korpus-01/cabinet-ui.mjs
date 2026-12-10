import {classicalCarcass,carcassLayouts} from './core/classical-carcass.mjs';
import {render} from './core/renderer.mjs';
import {interiorJointTypes,interiorJointAllowed} from './core/interior-joints.mjs';
import {dovetailViewsSvg} from './core/dovetail-views.mjs';
import {mitreSectionSvg} from './core/mitre-section.mjs';
export const VERSION='0.10.0-korpus-01.1';
export const defaults={width:600,height:720,depth:429,thickness:19,material:'Eiche',materialKind:'wood',layout:'KO-02',corner:'Runddübel',cabinetKind:'standing',backMode:'groove',backThickness:6,backGrooveDepth:8,backGrooveWidth:6.5,backRearLip:13.5,interior:{partitions:[],shelves:[]}};
export function confirmCabinet(input,previous=null){
 const {result}=classicalCarcass(input);
 return {state:{version:VERSION,revision:(previous?.revision??0)+1,input:JSON.parse(JSON.stringify(input)),fabricationReleased:false},result};
}
export function allowedJoints(kind){return Object.entries(interiorJointTypes).filter(([id])=>interiorJointAllowed(id,kind,kind));}
export function acceptCabinetProposal(state,response){
 if(!state||response?.protocol!==1||response.baseRevision!==state.revision||!response.proposal?.input)throw Error('Vorschlag fehlt oder ist veraltet.');
 const next=confirmCabinet(response.proposal.input,state);
 next.state.title=state.title;return next;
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
export function mountCabinet(root,{load,save,back,talk,historyLoad=()=>[],historySave=async()=>{},active=()=>true}){
 const el=(tag,attrs={},children=[])=>{const x=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(k==='text')x.textContent=v;else if(k==='class')x.className=v;else x.setAttribute(k,v);for(const c of children)x.append(c);return x;};
 let state=load()||null,dirty=false,proposal=null,busy=false,history=historyLoad().slice(-20);const session=Symbol();root.__cabinetSession=session;const isActive=()=>active()&&root.__cabinetSession===session;
 const form=el('div',{class:'card'}), status=el('div',{class:'notice',role:'status'}),output=el('div'),fields={},rows=[];
 const changed=()=>{dirty=true;preview.style.opacity='0.45';proposal=null;proposalBox.replaceChildren();output.hidden=true;materialPane.hidden=true;status.textContent='Änderungen noch nicht übernommen. Bitte Konstruktion prüfen.';refreshTabs();};
 function field(parent,group,key,label,initial,choices,type='number'){
  const x=choices?el('select'):el('input',{type,step:'any'});
  if(choices)for(const [v,n] of choices)x.append(el('option',{value:v,text:n}));
  x.value=initial??'';x.oninput=changed;group[key]=x;parent.append(el('label',{class:'field',text:label},[x]));return x;
 }
 const current={...defaults,...state?.input};
 field(form,fields,'title','Projektname',state?.title??'Neuer Korpus',null,'text');
 for(const [key,label] of [['width','Korpusbreite'],['height','Korpushöhe'],['depth','Korpustiefe'],['thickness','Materialdicke']])field(form,fields,key,label+' (mm)',current[key]);
 field(form,fields,'material','Werkstoffbezeichnung',current.material,null,'text');
 field(form,fields,'materialKind','Werkstoffgruppe',current.materialKind,[['wood','Massivholz'],['technicalWood','Technisches Massivholz · Multiplex / Dreischichtplatte'],['panel','Plattenwerkstoff · Tischlerplatte / Spanplatte / MDF']]);
 field(form,fields,'layout','Korpusanordnung',current.layout,Object.entries(carcassLayouts).map(([k,v])=>[k,v.name]));
 field(form,fields,'corner','Eckverbindung',current.corner,['stumpf','Runddübel','Flachdübel','Gehrung','Falz','Fingerzinken','Schwalbenschwanzzinken'].map(x=>[x,x]));
 field(form,fields,'cabinetKind','Aufstellung',current.cabinetKind,[['standing','Stehmöbel'],['hanging','Hängemöbel']]);
 field(form,fields,'backMode','Rückwand',current.backMode,[['none','Ohne'],['applied','Aufgesetzt'],['rebate','Gefälzt'],['groove','Eingenutet']]);
 for(const [key,label] of [['backThickness','Rückwanddicke'],['backGrooveDepth','Nuttiefe'],['backGrooveWidth','Nutbreite'],['backRearLip','Rückwandrücksprung']])field(form,fields,key,label+' (mm)',current[key]);
 const cornerDetails=el('textarea',{rows:'3',placeholder:'Optionale Konstruktionsparameter als JSON (Entwicklermodus)'});
 const extraKeys=['dowelDiameter','dowelLength','dowelCount','dowelMargin','biscuitSpec','mitreSpec','cornerRebateDepth','fingerCount','fingerStart','dovetailCount','dovetailSlope','dovetailRound','dovetailTailRole','backMaterial','backFitClearance'];
 cornerDetails.value=JSON.stringify(Object.fromEntries(extraKeys.filter(k=>Object.hasOwn(current,k)).map(k=>[k,current[k]])));
 cornerDetails.oninput=changed;const advanced=el('details',{},[el('summary',{text:'Erweiterte Konstruktionsdaten (Entwickler)'}),cornerDetails]);form.append(advanced);
 const interiors=el('div',{class:'card'},[el('h3',{text:'Innenaufteilung'})]), partitionList=el('div'),shelfList=el('div');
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
  const del=el('button',{class:'ghost',type:'button',text:'Bauteil entfernen'});del.onclick=()=>{rows.splice(rows.indexOf(r),1);r.node.remove();refresh();changed();};r.node.append(del);(type==='partition'?partitionList:shelfList).append(r.node);
 }
 function read(){
  const input={};const value=x=>x.type==='number'?(x.value.trim()===''?NaN:Number(x.value)):x.value;
  for(const [k,x] of Object.entries(fields))if(k!=='title')input[k]=value(x);
  const extra=JSON.parse(cornerDetails.value||'{}');if(!extra||typeof extra!=='object'||Array.isArray(extra)||Object.keys(extra).some(k=>!extraKeys.includes(k)))throw Error('Unbekannte Konstruktionsparameter');
  Object.assign(input,extra);input.interior={partitions:[],shelves:[]};
  for(const r of rows){const o={};for(const [k,x] of Object.entries(r.fields)){
   if(k.endsWith('Joint')){if(!x.value||r.type==='partition'&&k==='bottomJoint'&&r.fields.kind.value==='top'||r.type==='shelf'&&r.fields.kind.value==='adjustable')continue;const spec=JSON.parse(r.specs[k].value||'{}');if(!spec||typeof spec!=='object'||Array.isArray(spec))throw Error('Zusatzangaben müssen ein JSON-Objekt sein');o[k]={...spec,type:x.value};}
   else if(!(r.type==='partition'&&k==='height'&&r.fields.kind.value==='full'))o[k]=value(x);
  }input.interior[r.type==='partition'?'partitions':'shelves'].push(o);}return input;
 }
 function present(result){
  output.replaceChildren();output.hidden=false;materialPane.replaceChildren();materialPane.hidden=false;
  const card=el('div',{class:'card'},[el('h3',{text:'Werkzeichnung · Planungsentwurf'}),el('p',{text:'Keine Fertigungsfreigabe. Bearbeitungen, Einschubwege und Passung prüfen.'})]);
  const select=el('select');for(const [v,n] of [['axonometric','Räumlich'],['front','Vorne'],['side','Rechts'],['top','Oben'],['back','Hinten'],['left','Links'],['bottom','Unten']])select.append(el('option',{value:v,text:n}));
  const canvas=el('canvas',{width:'760',height:'520',style:'width:100%;height:auto;max-width:760px'});
  const draw=()=>{const image=render(result,{width:760,height:520,view:select.value});canvas.getContext('2d').putImageData(new ImageData(image.pixels,760,520),0,0);};select.onchange=draw;card.append(select,canvas);draw();
  const svg=(data,alt)=>el('img',{src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(data),alt,style:'width:100%'});
  if(state.input.corner==='Schwalbenschwanzzinken')try{card.append(svg(dovetailViewsSvg(result),'Schwalbenschwanz-Detail'));}catch(e){card.append(el('p',{text:e.message}));}
  const mitre=result.connectionChecks.find(q=>q.kind==='mitre');if(mitre)try{card.append(svg(mitreSectionSvg(mitre),'Gehrungsschnitt'));}catch(e){card.append(el('p',{text:e.message}));}
  output.append(card);
  const cut=el('div',{class:'card'},[el('h3',{text:'Zuschnitt · Nennmaße in mm'})]),list=el('ul');for(const p of result.cutlist)list.append(el('li',{text:partName(p.name)+' · '+p.grainFirstDimensions.map(deNumber).join(' × ')}));cut.append(list);materialPane.append(cut);
  const con=el('details',{class:'card'},[el('summary',{text:'Verbindungsdetails und Prüfhinweise'})]);
  const groups=new Map();for(const q of result.connectionChecks){const name=q.kind==='dowel'?'Runddübel':jointNames[q.type]||q.name||({mitre:'Gehrung',biscuit:'Flachdübel',interior:'Innenverbindung'})[q.kind]||'Verbindung';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(q);}
  for(const [name,qs] of groups){const box=el('details',{},[el('summary',{text:name+' · '+qs.length+' Anschlüsse'})]);for(const q of qs){for(const p of [...(q.pending||[]),...(q.steps||[])])box.append(el('p',{text:p}));for(const p of q.materials||[])box.append(el('p',{text:p.name+' · '+p.quantity+' Stück'}));}con.append(box);}
  for(const w of groupWarnings(result.warnings))con.append(el('p',{text:w.text+' ('+w.count+'×)'}));output.append(con);
  preview.style.opacity='1';preview.replaceChildren();const small=el('canvas',{width:'360',height:'260',style:'width:100%;height:auto;max-width:360px'});const picture=render(result,{width:360,height:260,view:'axonometric'});small.getContext('2d').putImageData(new ImageData(picture.pixels,360,260),0,0);preview.append(small);
  summary.textContent=state.title+' · '+[state.input.width,state.input.height,state.input.depth].map(deNumber).join(' × ')+' mm · '+state.input.material+' · Revision '+state.revision;
  refreshTabs();
 }
 for(const p of current.interior?.partitions||[])addRow('partition',p);for(const p of current.interior?.shelves||[])addRow('shelf',p);
 fields.materialKind.onchange=()=>{refresh();changed();};fields.layout.onchange=()=>{if(fields.layout.value==='KO-04')fields.corner.value='Gehrung';else if(fields.corner.value==='Gehrung')fields.corner.value='Runddübel';changed();};
 const ap=el('button',{class:'secondary',type:'button',text:'Mittelwand / Stummelseite hinzufügen'}),as=el('button',{class:'secondary',type:'button',text:'Fachboden hinzufügen'});ap.onclick=()=>{addRow('partition');refresh();changed();};as.onclick=()=>{addRow('shelf');refresh();changed();};interiors.append(partitionList,ap,shelfList,as);
 const update=el('button',{class:'primary',type:'button',text:'Konstruktion prüfen und übernehmen'}),exit=el('button',{class:'ghost',type:'button',text:'Zurück zur App'});exit.onclick=()=>{if(!dirty||confirm('Nicht übernommene Änderungen verwerfen?'))back();};
 update.onclick=async()=>{if(busy||!isActive())return;proposal=null;proposalBox.replaceChildren();busy=true;update.disabled=true;try{const next=confirmCabinet(read(),state);next.state.title=fields.title.value.trim()||'Neuer Korpus';await save(next.state);state=next.state;dirty=false;if(!isActive())return;selected='talk';present(next.result);status.textContent='Bestätigte Revision '+state.revision+' · Planungsentwurf.';}catch(e){output.hidden=true;status.textContent='Prüfung / Darstellung: '+e.message;}finally{busy=false;update.disabled=false;}};
 const talkBox=el('div',{class:'card'}), transcript=el('div'), proposalBox=el('div'), question=el('textarea',{rows:'3',placeholder:'Was möchtest du ändern oder besprechen?'}), send=el('button',{class:'primary',type:'button',text:'Fachsimpeln'});
 const paintHistory=()=>{transcript.replaceChildren(...history.map(h=>el('div',{class:'kc-message '+(h.role==='user'?'kc-user':'kc-assistant')},[el('strong',{text:h.role==='user'?'Du':'Werkstatt-Talk'}),el('p',{text:h.text})])));transcript.scrollTop=transcript.scrollHeight;};
 const record=async(role,text)=>{history=[...history,{role,text}].slice(-20);paintHistory();await historySave(history);};
 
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
   const next=acceptCabinetProposal(state,proposal);await save(next.state);state=next.state;proposal=null;
   await record('assistant','Änderung übernommen. Bestätigte Revision '+state.revision+'.');
   if(!isActive())return;
   mountCabinet(root,{load,save,back,talk,historyLoad,historySave,active});
  }catch(e){status.textContent='Übernahme: '+e.message;}finally{busy=false;yes.disabled=no.disabled=send.disabled=update.disabled=false;}};
  proposalBox.append(yes,no);
 }
 send.onclick=async()=>{if(busy||!isActive())return;if(!state||dirty){status.textContent='Bitte zuerst die aktuellen Korpusdaten bestätigen.';return;}const message=question.value.trim();if(!message)return;if(message.length>4000){status.textContent='Bitte Nachricht kürzen.';return;}if(proposal){status.textContent='Bitte den vorhandenen Vorschlag zuerst übernehmen oder verwerfen.';return;}
  busy=true;send.disabled=update.disabled=true;const base=state.revision,context=history.slice(-20);try{
   await record('user',message);question.value='';
   const response=await talk({protocol:1,input:state.input,revision:base,message,history:context});
   if(!isActive()||dirty||state.revision!==base)return;
   if(response.protocol!==1||response.baseRevision!==base||typeof response.message!=='string')throw Error('Serverstand oder Antwort nicht kompatibel.');
   await record('assistant',response.message);
   if(!isActive()||dirty||state.revision!==base)return;
   if(response.proposal){acceptCabinetProposal(state,response);proposal=response;showProposal();}
  }catch(e){status.textContent='Werkstatt-Talk: '+e.message;}finally{busy=false;send.disabled=update.disabled=false;}};
 const summary=el('p',{class:'kc-summary',text:'Neuer Korpus · Grunddaten festlegen'}),preview=el('div',{class:'kc-preview'}),materialPane=el('div'),projectPane=el('div'),talkPane=el('div',{class:'kc-talk-grid'}),nav=el('div',{class:'kc-tabs',role:'tablist'}),tabButtons={};
 const style=el('style');style.textContent=`
 #classicalCabinet .kc-tabs{display:flex;gap:6px;overflow-x:auto;position:sticky;top:76px;background:#f5f4ef;z-index:5;padding:6px 0}
 #classicalCabinet .kc-tabs button{white-space:nowrap;margin:0;padding:9px 13px;width:auto}
 #classicalCabinet .kc-tabs button[aria-selected=true]{background:#183327;color:white}
 #classicalCabinet .kc-summary{font-weight:600;margin:6px 0}
 #classicalCabinet .kc-talk-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px;align-items:start}
 #classicalCabinet .kc-talk-grid[hidden],#classicalCabinet [hidden]{display:none!important}
 #classicalCabinet .kc-transcript{height:clamp(170px,33vh,440px);overflow-y:auto;overscroll-behavior:contain;padding:4px}
 #classicalCabinet .kc-message{padding:9px 12px;border-radius:10px;margin:6px 0;background:#f1f3ef}
 #classicalCabinet .kc-message p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}
 #classicalCabinet .kc-user{background:#e8eee8;margin-left:10%}
 #classicalCabinet .kc-compose{display:flex;align-items:end;gap:8px;position:sticky;bottom:0;background:white;padding:8px 0}
 #classicalCabinet .kc-compose textarea{min-height:56px;max-height:110px;margin:0;flex:1}
 #classicalCabinet .kc-compose button{width:auto;margin:0}
 #classicalCabinet .kc-proposal{max-height:30vh;overflow-y:auto}
 #classicalCabinet details{margin:8px 0}
 #classicalCabinet summary{cursor:pointer;font-weight:600}
 #classicalCabinet .kc-preview canvas{display:block;margin:auto}
 #classicalCabinet .kc-project-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
 @media(max-width:700px){#classicalCabinet .kc-talk-grid{grid-template-columns:1fr}#classicalCabinet .kc-preview{display:none}#classicalCabinet .kc-tabs{top:60px}}
 `;
 let selected=state?'talk':'project';
 const panes={talk:talkPane,project:projectPane,drawing:output,material:materialPane};
 function selectTab(key){if(!panes[key]||!state&&['drawing','material'].includes(key))return;selected=key;for(const [k,p] of Object.entries(panes)){p.hidden=k!==key||dirty&&['drawing','material'].includes(k);tabButtons[k].setAttribute('aria-selected',String(k===key));}if(key==='talk')paintHistory();}
 function refreshTabs(){for(const k of ['drawing','material'])tabButtons[k].disabled=!state||dirty;selectTab(selected);}
 for(const [key,label] of [['talk','Werkstatt-Talk'],['project','Projekt'],['drawing','Werkzeichnung'],['material','Material'],['purchase','Zukaufteile'],['guide','Bauanleitung']]){
  const button=el('button',{class:'ghost',type:'button',role:'tab',text:label});tabButtons[key]=button;button.disabled=!panes[key];if(button.disabled)button.title='In diesem Entwicklungsstand noch nicht verfügbar';button.onclick=()=>selectTab(key);nav.append(button);
 }
 form.classList.add('kc-project-grid');const interiorDetails=el('details',{class:'card'},[el('summary',{text:'Innenaufteilung bearbeiten'}),interiors]);projectPane.append(form,interiorDetails,update);
 transcript.className='kc-transcript';proposalBox.className='kc-proposal';
 const compose=el('div',{class:'kc-compose'},[question,send]);
 talkBox.append(transcript,proposalBox,compose);question.setAttribute('aria-label','Nachricht an den Werkstatt-Talk');
 talkPane.append(talkBox,el('div',{class:'card kc-preview-wrap'},[el('strong',{text:'Aktueller Projektstand'}),preview,el('p',{class:'hint',text:'Planungsentwurf · keine Fertigungsfreigabe'})]));
 root.replaceChildren(style,el('div',{class:'eyebrow',text:VERSION}),summary,nav,status,talkPane,projectPane,output,materialPane,exit);refreshTabs();paintHistory();
 if(state)try{present(classicalCarcass(state.input).result);status.textContent='Gespeicherte Revision '+state.revision;}catch(e){status.textContent='Gespeicherte Daten nicht auswertbar: '+e.message;}
}
