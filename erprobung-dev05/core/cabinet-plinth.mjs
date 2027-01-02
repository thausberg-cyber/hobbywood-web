import {classicalCarcass} from './classical-carcass.mjs?v=formschluss';
import {cabinetDrawingPages} from './cabinet-drawing.mjs?v=einzelne-textfelder';
import {sockelModel,plinthPreviewParts} from './panel-plinth.mjs?v=einzelne-textfelder';

export const cabinetPlinthDefaults=Object.freeze({
 height:100,inset:10,rearInset:20,thickness:19,blockWidth:45,blockDepth:35,blockHeight:20,blockChamfer:3,clearance:0.5,
 blockMaterial:'Buche',frontCount:1,rearCount:1,frontSize:'10',rearSize:'20'
});
const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});

export function cabinetPlinth(input){
 if(!input.plinth)return null;
 if(input.cabinetKind==='hanging')throw Error('Der Plattensockel gehört zu einem Stehmöbel.');
 const settings={...cabinetPlinthDefaults,...input.plinth};
 const {inset}=settings;
 if(!Number.isFinite(inset)||inset<0)throw Error('Für den umlaufenden Sockelrücksprung ein Maß ab 0 mm eingeben.');
 const rear=input.backMode==='applied'?input.backThickness:0;
 const model=sockelModel({...settings,width:input.width-2*inset,depth:input.depth-rear-2*inset,material:settings.material?.trim()||input.material});
 if(!model.ok)throw Error(model.errors.join(' '));
 return {model,inset,origin:[inset,rear+inset,-model.p.height],totalHeight:input.height+model.p.height};
}

export function cabinetPlinthParts(plinth){
 return plinthPreviewParts(plinth.model).map(part=>({...part,id:'plinth-'+part.id,origin:plinth.origin}));
}

export function cabinetPlinthProposal(state,message){
 // Narrow recognizer for explicit additions and height changes. Other talk stays on the server.
 const text=message.toLowerCase();
 if(!/\b(?:plattensockel|sockel(?:höhe)?)\b/u.test(text))return null;
 const add=/hinzufüg|anfüg|ergänz|anbau|anbring|\bfüg\w*.*\b(?:hinzu|an)\b|sockel.*(?:untersetzen|unterstellen)|mit (?:einem |einen )?(?:plattensockel|sockel)\b|(?:plattensockel|sockel).*(?:haben|verseh)/u.test(text);
 const change=/erhöh|senk|verringer|reduzier|sockelhöhe|höher|niedriger|tiefer/u.test(text);
 if(!add&&!change||/\b(?:kein(?:en)?|ohne)\s+(?:einen\s+)?(?:plattensockel|sockel)\b|\b(?:entfern\w*|statt)\b/u.test(text))return null;
 const base=state.input,old=base.plinth;
 if(/\b(?:u-förmig\w*|füße|zargengestell)\b/u.test(text))
  throw Error('Hier ist der Plattensockel zum Aufstecken verfügbar. Seine Ausführung kannst du unter „Projekt → Anbauteile“ festlegen.');
 if(add&&old&&!change)throw Error('Dieser Korpus hat bereits einen Plattensockel. Gib eine neue Sockelhöhe an oder öffne „Projekt → Anbauteile“.');
 if(!old&&!add)throw Error('Füge zuerst einen Plattensockel hinzu, um dessen Höhe zu ändern.');
 if(/\b(?:und|außerdem|zusätzlich)\b.*\b(?:schubkast\w*|schublad\w*|fachbod\w*|tür\w*)\b/u.test(text))
  throw Error('Bitte Sockel und die weitere Änderung nacheinander besprechen.');
 const measure='(\\d+(?:[,.]\\d+)?)\\s*(mm|cm)\\b';
 const read=(...patterns)=>{for(const pattern of patterns){const match=text.match(new RegExp(pattern,'u'));if(match)return Number(match[1].replace(',','.'))*(match[2]==='cm'?10:1);}return null;};
 const absolute=read(String.raw`(?:(?:sockel)?höhe\s*(?:auf|:|=)?|(?:sockel|höhe).*?\bauf)\s*`+measure,measure+String.raw`\s*(?:hoh\w*|hoch)\b`);
 const delta=read(String.raw`\bum\s*`+measure);
 const inset=read(String.raw`(?:umlaufend(?:er rücksprung)?|rundum|rücksprung umlaufend)\s*(?:von|:|=)?\s*`+measure,measure+String.raw`\s*(?:rücksprung\s+)?(?:rundum|umlaufend)\b`);
 const next={...cabinetPlinthDefaults,...old};
 if(absolute!==null)next.height=absolute;
 else if(delta!==null&&old&&change)next.height=old.height+(/senk|verringer|reduzier|niedriger|tiefer/u.test(text)?-delta:delta);
 else if(change||/\d/u.test(text)&&inset===null)throw Error('Bitte die Sockelhöhe eindeutig angeben, etwa „Sockelhöhe auf 150 mm“ oder „Sockel um 50 mm erhöhen“.');
 if(inset!==null)next.inset=inset;
 const input={...base,plinth:next};
 const {model,totalHeight}=cabinetPlinth(input);
 const {width,height,depth}=model.p;
 return {protocol:1,baseRevision:state.revision,
  message:'Vorschlag für den Plattensockel '+[width,height,depth].map(de).join(' × ')+' mm (B × H × T). Gesamthöhe '+de(totalHeight)+' mm. Bitte Maße prüfen und übernehmen.',
  proposal:{input,changes:[
   {label:'Sockelhöhe (mm)',before:old?.height,after:height},
   {label:'Umlaufender Rücksprung (mm)',before:old?.inset,after:next.inset},
   {label:'Gesamthöhe Korpus mit Sockel (mm)',before:base.height+(old?.height||0),after:totalHeight}
  ]}};
}

// Older cabinet UI modules still import this entry point.
export function cabinetPlinthPages(input,plinth,title){
 const {result}=classicalCarcass(input);
 return cabinetDrawingPages(input,result,title,plinth);
}
