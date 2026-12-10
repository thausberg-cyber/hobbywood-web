import {classicalCarcass,carcassLayouts} from './core/classical-carcass.mjs';
import {render} from './core/renderer.mjs';
import {interiorJointTypes,interiorJointAllowed} from './core/interior-joints.mjs';
import {dovetailViewsSvg} from './core/dovetail-views.mjs';
import {mitreSectionSvg} from './core/mitre-section.mjs';
export const VERSION='0.10.0-korpus-01';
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
export function mountCabinet(root,{load,save,back,talk,historyLoad=()=>[],historySave=async()=>{},active=()=>true}){
 const el=(tag,attrs={},children=[])=>{const x=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(k==='text')x.textContent=v;else if(k==='class')x.className=v;else x.setAttribute(k,v);for(const c of children)x.append(c);return x;};
 let state=load()||null,dirty=false,proposal=null,busy=false,history=historyLoad().slice(-20);
 const form=el('div',{class:'card'}), status=el('div',{class:'notice',role:'status'}),output=el('div'),fields={},rows=[];
 const changed=()=>{dirty=true;proposal=null;proposalBox.replaceChildren();output.hidden=true;status.textContent='Änderungen noch nicht übernommen. Bitte Konstruktion prüfen.';};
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
 cornerDetails.oninput=changed;form.append(el('label',{class:'field',text:'Erweiterte Konstruktionsdaten (Entwickler)'},[cornerDetails]));
 const interiors=el('div',{class:'card'},[el('h3',{text:'Innenaufteilung'})]), partitionList=el('div'),shelfList=el('div');
 const jointOptions=()=>[['','Noch offen'],...allowedJoints(fields.materialKind.value)];
 const bounds=()=>[['left','Linke Korpusseite'],...rows.filter(r=>r.type==='partition').map(r=>[r.fields.id.value,r.fields.id.value]),['right','Rechte Korpusseite']];
 const refill=(x,opts,fallback='')=>{const old=x.value;x.replaceChildren(...opts.map(([v,n])=>el('option',{value:v,text:n})));x.value=opts.some(([v])=>v===old)?old:fallback;};
 function refresh(){for(const r of rows){for(const k of Object.keys(r.specs))refill(r.fields[k],jointOptions());if(r.type==='shelf'){refill(r.fields.left,bounds(),'left');refill(r.fields.right,bounds(),'right');}}}
 function addRow(type,data={}){
  const r={type,node:el('div',{class:'card'}),fields:{},specs:{}};rows.push(r);
  const F=(k,l,v,c,t)=>field(r.node,r.fields,k,l,v,c,t);
  const prefix=type==='partition'?'m':'b';let i=1;while(rows.some(q=>q.fields.id?.value===prefix+i))i++;
  F('id','Bauteilkennung',data.id??prefix+i,null,'text').onchange=()=>{refresh();changed();};
  if(type==='partition'){
   F('kind','Ausführung',data.kind??'full',[['full','Mittelwand'],['top','Stummelseite am Oberboden']]);
   F('position','Position ab linker Innenfläche (mm)',data.position??200);F('height','Stummelseitenhöhe (mm)',data.height??150);
  }else{
   F('kind','Ausführung',data.kind??'fixed',[['fixed','Konstruktionsboden'],['adjustable','Verstellbarer Fachboden']]);
   F('left','Linke Begrenzung',data.left??'left',bounds());F('right','Rechte Begrenzung',data.right??'right',bounds());F('height','Höhe ab Unterboden (mm)',data.height??150);F('clearance','Seitliche Einbauluft (mm)',data.clearance??0);
  }
  for(const [k,label] of type==='partition'?[['topJoint','Oberer Anschluss'],['bottomJoint','Unterer Anschluss']]:[['leftJoint','Linker Anschluss'],['rightJoint','Rechter Anschluss']]){
   F(k,label,data[k]?.type??'',jointOptions());const x=el('textarea',{rows:'2',placeholder:'Optionale Parameter, z. B. {"wedged":true}'});
   x.value=JSON.stringify(Object.fromEntries(Object.entries(data[k]??{}).filter(([k])=>k!=='type')));x.oninput=changed;r.specs[k]=x;r.node.append(el('label',{class:'field',text:'Zusatzangaben (Entwickler)'},[x]));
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
  output.replaceChildren();output.hidden=false;
  const card=el('div',{class:'card'},[el('h3',{text:'Werkzeichnung · Planungsentwurf'}),el('p',{text:'Keine Fertigungsfreigabe. Bearbeitungen, Einschubwege und Passung prüfen.'})]);
  const select=el('select');for(const [v,n] of [['axonometric','Räumlich'],['front','Vorne'],['side','Rechts'],['top','Oben'],['back','Hinten'],['left','Links'],['bottom','Unten']])select.append(el('option',{value:v,text:n}));
  const canvas=el('canvas',{width:'760',height:'520',style:'width:100%;height:auto;max-width:760px'});
  const draw=()=>{const image=render(result,{width:760,height:520,view:select.value});canvas.getContext('2d').putImageData(new ImageData(image.pixels,760,520),0,0);};select.onchange=draw;card.append(select,canvas);draw();
  const svg=(data,alt)=>el('img',{src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(data),alt,style:'width:100%'});
  if(state.input.corner==='Schwalbenschwanzzinken')try{card.append(svg(dovetailViewsSvg(result),'Schwalbenschwanz-Detail'));}catch(e){card.append(el('p',{text:e.message}));}
  const mitre=result.connectionChecks.find(q=>q.kind==='mitre');if(mitre)try{card.append(svg(mitreSectionSvg(mitre),'Gehrungsschnitt'));}catch(e){card.append(el('p',{text:e.message}));}
  output.append(card);
  const cut=el('div',{class:'card'},[el('h3',{text:'Zuschnitt · Nennmaße in mm'})]),list=el('ul');for(const p of result.cutlist)list.append(el('li',{text:p.name+' · '+p.grainFirstDimensions.join(' × ')}));cut.append(list);output.append(cut);
  const con=el('div',{class:'card'},[el('h3',{text:'Verbindungen und offene Punkte'})]);for(const q of result.connectionChecks){const box=el('div',{class:'notice'},[el('strong',{text:(q.name||q.kind)+' · '+q.id}),el('p',{text:q.geometry||'Planungsdaten'})]);for(const p of [...(q.pending||[]),...(q.steps||[])])box.append(el('p',{text:p}));for(const p of q.materials||[])box.append(el('p',{text:p.name+' · '+p.quantity+' Stück'}));con.append(box);}for(const w of result.warnings)con.append(el('p',{text:w.code+' · '+(w.part||w.id||'')}));output.append(con);
 }
 for(const p of current.interior?.partitions||[])addRow('partition',p);for(const p of current.interior?.shelves||[])addRow('shelf',p);
 fields.materialKind.onchange=()=>{refresh();changed();};fields.layout.onchange=()=>{if(fields.layout.value==='KO-04')fields.corner.value='Gehrung';else if(fields.corner.value==='Gehrung')fields.corner.value='Runddübel';changed();};
 const ap=el('button',{class:'secondary',type:'button',text:'Mittelwand / Stummelseite hinzufügen'}),as=el('button',{class:'secondary',type:'button',text:'Fachboden hinzufügen'});ap.onclick=()=>{addRow('partition');refresh();changed();};as.onclick=()=>{addRow('shelf');refresh();changed();};interiors.append(partitionList,ap,shelfList,as);
 const update=el('button',{class:'primary',type:'button',text:'Konstruktion prüfen und übernehmen'}),exit=el('button',{class:'ghost',type:'button',text:'Zurück zur App'});exit.onclick=()=>{if(!dirty||confirm('Nicht übernommene Änderungen verwerfen?'))back();};
 update.onclick=async()=>{if(busy||!active())return;proposal=null;proposalBox.replaceChildren();update.disabled=true;try{const next=confirmCabinet(read(),state);next.state.title=fields.title.value.trim()||'Neuer Korpus';await save(next.state);state=next.state;dirty=false;present(next.result);status.textContent='Bestätigte Revision '+state.revision+' · Planungsentwurf.';}catch(e){output.hidden=true;status.textContent='Prüfung / Darstellung: '+e.message;}finally{update.disabled=false;}};
 const talkBox=el('div',{class:'card'}), transcript=el('div'), proposalBox=el('div'), question=el('textarea',{rows:'3',placeholder:'Was möchtest du ändern oder besprechen?'}), send=el('button',{class:'primary',type:'button',text:'Fachsimpeln'});
 const paintHistory=()=>{transcript.replaceChildren(...history.map(h=>el('p',{text:(h.role==='user'?'Du: ':'Werkstatt-Talk: ')+h.text})));};
 const record=async(role,text)=>{history=[...history,{role,text}].slice(-20);paintHistory();await historySave(history);};
 const format=v=>v===null?'–':Array.isArray(v)?v.join(' × '):typeof v==='object'?JSON.stringify(v):String(v);
 function showProposal(){
  proposalBox.replaceChildren();if(!proposal)return;
  proposalBox.append(el('h3',{text:'Änderungsvorschlag – noch nicht übernommen'}));
  for(const c of proposal.proposal.changes)proposalBox.append(el('p',{text:c.label+': '+format(c.before)+' → '+format(c.after)}));
  for(const c of proposal.proposal.affected)proposalBox.append(el('p',{text:c.name+': '+format(c.before)+' → '+format(c.after)+' mm'}));
  for(const w of proposal.proposal.warnings||[])proposalBox.append(el('p',{text:'Prüfhinweis: '+w.code}));
  const yes=el('button',{class:'primary',type:'button',text:'Änderung übernehmen'}),no=el('button',{class:'secondary',type:'button',text:'Verwerfen'});
  no.onclick=async()=>{proposal=null;proposalBox.replaceChildren();await record('assistant','Vorschlag verworfen. Bestätigter Stand unverändert.');};
  yes.onclick=async()=>{if(busy||dirty||!active())return;busy=true;yes.disabled=no.disabled=send.disabled=update.disabled=true;try{
   const next=acceptCabinetProposal(state,proposal);await save(next.state);state=next.state;proposal=null;
   await record('assistant','Änderung übernommen. Bestätigte Revision '+state.revision+'.');
   mountCabinet(root,{load,save,back,talk,historyLoad,historySave,active});
  }catch(e){status.textContent='Übernahme: '+e.message;}finally{busy=false;yes.disabled=no.disabled=send.disabled=update.disabled=false;}};
  proposalBox.append(yes,no);
 }
 send.onclick=async()=>{if(busy||!active())return;if(!state||dirty){status.textContent='Bitte zuerst die aktuellen Korpusdaten bestätigen.';return;}const message=question.value.trim();if(!message)return;if(message.length>4000){status.textContent='Bitte Nachricht kürzen.';return;}if(proposal){status.textContent='Bitte den vorhandenen Vorschlag zuerst übernehmen oder verwerfen.';return;}
  busy=true;send.disabled=update.disabled=true;const base=state.revision,context=history.slice(-20);try{
   await record('user',message);question.value='';
   const response=await talk({protocol:1,input:state.input,revision:base,message,history:context});
   if(!active()||dirty||state.revision!==base)return;
   if(response.protocol!==1||response.baseRevision!==base||typeof response.message!=='string')throw Error('Serverstand oder Antwort nicht kompatibel.');
   await record('assistant',response.message);
   if(response.proposal){acceptCabinetProposal(state,response);proposal=response;showProposal();}
  }catch(e){status.textContent='Werkstatt-Talk: '+e.message;}finally{busy=false;send.disabled=update.disabled=false;}};
 talkBox.append(el('h3',{text:'Werkstatt-Talk'}),el('p',{text:'Änderungswünsche beziehen sich auf die bestätigte Revision. Bitte zunächst die Grunddaten übernehmen.'}),transcript,question,send,proposalBox);paintHistory();
 root.replaceChildren(el('div',{class:'eyebrow',text:VERSION}),el('h1',{text:'Korpuskonstruktion'}),el('p',{text:'Entwicklungsbereich · Maße werden erst nach Prüfung übernommen.'}),form,interiors,update,status,talkBox,output,exit);
 if(state)try{present(classicalCarcass(state.input).result);status.textContent='Gespeicherte Revision '+state.revision;}catch(e){status.textContent='Gespeicherte Daten nicht auswertbar: '+e.message;}
}
