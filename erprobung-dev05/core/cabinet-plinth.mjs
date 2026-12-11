import {sockelModel,plinthPreviewParts,sockelPages} from './panel-plinth.mjs';

export const cabinetPlinthDefaults=Object.freeze({
 height:100,inset:10,rearInset:20,thickness:19,blockWidth:45,blockDepth:35,blockHeight:20,blockChamfer:3,clearance:0.5,
 blockMaterial:'Buche',frontCount:1,rearCount:1,frontSize:'10',rearSize:'20'
});
const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function cabinetPlinth(input){
 if(!input.plinth)return null;
 if(input.cabinetKind==='hanging')throw Error('Der Plattensockel gehört zu einem Stehmöbel.');
 const settings={...cabinetPlinthDefaults,...input.plinth};
 const {inset}=settings;
 if(!Number.isFinite(inset)||inset<0)throw Error('Für den umlaufenden Sockelrücksprung ein Maß ab 0 mm eingeben.');
 const rear=input.backMode==='applied'?input.backThickness:0;
 const model=sockelModel({...settings,width:input.width-2*inset,depth:input.depth-rear-2*inset,material:input.material});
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

export function cabinetPlinthPages(input,plinth,title){
 const {model,totalHeight}=plinth,{width,height,depth}=input,{width:w,height:h,depth:d}=model.p;
 const s=Math.min(0.5,98/width,98/depth,130/totalHeight);
 const rect=(x,y,b,c)=>`<rect x="${x}" y="${y}" width="${b*s}" height="${c*s}"/>`;
 const text=(x,y,value)=>`<text x="${x}" y="${y}">${escape(value)}</text>`;
 const front=28,side=165,top=39,bottom=top+height*s;
 const page=`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><style>text{font:4px Arial;fill:#222}rect{stroke:#222;stroke-width:.4;fill:none}</style><rect x="6" y="6" width="285" height="198"/>
 ${text(12,15,title)}${text(12,23,'Korpus mit Plattensockel · Gesamtansicht (Planungsentwurf)')}
 ${text(front,34,'Vorderansicht')}${text(side,34,'Seitenansicht von links')}
 ${rect(front,top,width,height)}${rect(front+plinth.inset*s,bottom,w,h)}
 ${rect(side,top,depth,height)}${rect(side+plinth.inset*s,bottom,d,h)}
 ${text(12,180,'Korpus B × H × T: '+[width,height,depth].map(de).join(' × ')+' mm · Sockel: '+[w,h,d].map(de).join(' × ')+' mm')}
 ${text(12,188,'Gesamthöhe: '+de(totalHeight)+' mm · Rücksprung umlaufend: '+de(plinth.inset)+' mm')}
 ${text(12,197,'Übersicht · Sockelbearbeitungen siehe Detailblätter · Maßangaben sind maßgebend.')}</svg>`;
 return [page,...sockelPages(model,{title:title+' · Plattensockel',status:'Planungsentwurf'})];
}
