import {FRAME_SHELF_FIXING_QUESTIONS, FRAME_SHELF_SLIDING_LAP,
 FRAME_SHELF_SLIDING_LABEL, frameShelfLapPreview} from './core/frame-shelf.mjs?v=vorlagen-schnitt';
import {enlargeSketchDetail} from './sketch-detail.mjs?v=lange-pfeile';

const material=['Buche','Eiche','Esche','Ahorn','Birke','Kiefer','Fichte','Tanne','Lärche','Nussbaum','MDF','Spanplatte','Multiplex','Sperrholz','Dreischichtplatte'];
const dim=(label,min=0.001)=>({label,min});
const choice=(label,choices)=>({label,choices});
const timber=choice('Werkstoff',Object.fromEntries(material.map(value=>[value,value])));
const boxDimensions={
 width:dim('Außenbreite'),height:dim('Außenhöhe'),depth:dim('Außentiefe'),thickness:dim('Materialdicke')
};
export const referenceConstructions={
 board:{title:'Brettkonstruktion',fields:{
  length:dim('Brettlänge'),width:dim('Brettbreite'),thickness:dim('Brettdicke'),material:timber
 }},
 frame:{title:'Rahmenkonstruktion',fields:{
  width:dim('Rahmenaußenbreite'),height:dim('Rahmenaußenhöhe'),thickness:dim('Rahmendicke'),
  verticalWidth:dim('Breite der aufrechten Friese'),horizontalWidth:dim('Breite der waagerechten Friese'),
  joint:choice('Eckverbindung',{
   lap:'Halbseitige Überplattung',lap_mitre:'Einseitig auf Gehrung überplattet',tenon:'Schlitz und Zapfen',
   dowel_mitre:'Gehrung mit geraden Rundholzdübeln',dowel_butt:'Stumpf mit Rundholzdübeln',biscuit:'Gehrung mit Flachdübeln'
  }),
  shelf:choice('Anbauteil',{present:'Ablagebrett'}),
  shelfTop:dim('Ablagebrett · Oberkante ab Rahmenunterkante'),
  shelfOverhang:dim('Ablagebrett · Überstand je Seite',0),
  shelfDepth:dim('Ablagebrett · Tiefe ab Rahmenvorderfläche'),
  shelfThickness:dim('Ablagebrett · Dicke'),
  material:timber
 }},
 cabinet:{title:'Klassischer Korpus',fields:{
  ...boxDimensions,material:timber,
  cabinetKind:choice('Aufstellung',{standing:'Stehmöbel',hanging:'Hängemöbel'}),
  corner:choice('Eckverbindung',Object.fromEntries(['stumpf','Runddübel','Flachdübel','Gehrung','Falz','Fingerzinken','Schwalbenschwanzzinken'].map(value=>[value,value])))
 }},
 bread:{title:'Backrahmen',fields:boxDimensions},
 plinth:{title:'Sockel und Untergestelle',fields:{...boxDimensions,material:timber}}
};
const designation = (entry,index)=> (entry.sketch?'Skizze':'Foto')+' '+(index+1);
const recordLine=/^ANGABE\s+([A-Za-z]+)\s*=\s*([^|]+)\|\s*((?:Foto|Skizze)\s+(\d+))\s*:\s*(.+)$/u;
const sourceFirstRecord=/^((?:Foto|Skizze)\s+\d+)\s*:\s*(?:ANGABE\s+)?([A-Za-z]+\s*=\s*[^|]+)\|\s*(.+)$/u;
const numberFormat=new Intl.NumberFormat('de-DE',{maximumFractionDigits:3});
const lapEvidenceFields={
 shelfLapHeight:{expected:'full',alternative:'half',question:'Ist die Ausnehmung im Fries so hoch wie das ganze Brett oder nur wie die halbe Brettdicke?'},
 shelfLapSplit:{expected:'depth-halves',alternative:'other',question:'Wird die Tiefe des Rahmenfrieses in zwei gleiche Hälften geteilt?'},
 shelfLapCut:{expected:'through',alternative:'stepped',question:'Geht die Ausklinkung an der Hinterkante ganz durch die Brettdicke oder bleibt eine Stufe stehen?'},
 shelfLapDirection:{expected:'front-to-wall',alternative:'other',question:'Zeigt der Einschubpfeil von der Rahmenvorderseite zur Wand?'}
};

export function referenceKnowledge(kind, media, existing=false) {
 const {title,fields}=referenceConstructions[kind];
 return [
  (existing?'Nachgereichte Vorlagen zum bestehenden Entwurf der Grundkonstruktion ':'Vorlagen zum neuen Entwurf der gewählten Grundkonstruktion ')+title+'.',
  media.map(designation).join(', ')+'. Die Bilder sind in dieser Reihenfolge übermittelt.',
  'Beschreibe in recognized klar erkennbare Teile und in unknown die fehlenden Angaben. Gib zusätzlich übernehmbare Angaben in recognized je als eigene Zeile im folgenden Format aus.',
  'ANGABE feld = wert | Skizze 1: konkret abgelesene Beschriftung. Für Fotobeobachtungen verwende entsprechend Foto und die passende Bildnummer.',
  'Maße nur bei ausdrücklich bemaßter Skizze, in mm umrechnen und als Zahl mit Einheit mm ausgeben. Maße niemals aus Bildproportionen schätzen. Ein Maß nur der zugehörigen Kante, Fläche oder Bezugslinie zuordnen. Widersprüchliche Angaben als offen melden.',
  'Eine Eckverbindung oder den Werkstoff nur bei sichtbarem Nachweis oder Beschriftung vorschlagen. Unsichtbare Dübel, Schrauben und Befestigungen bleiben offen.',
  ...(kind==='board'?[
   'Unterscheide Holzbrett und eingeschobene Edelstahlwanne. Die Felder length, width und thickness gelten ausschließlich für das Holzbrett.',
   'Lies beide Außenmaße einschließlich Rand und die gesamte Höhe der Edelstahlwanne aus derselben bemaßten Skizze. Gib dafür zwei Einträge aus: ANGABE trayOutside = Außenlänge mm × Außenbreite mm | Skizze n: Außenmaße der Edelstahlwanne, und ANGABE trayHeight = Höhe mm | Skizze n: Höhe der Edelstahlwanne. Ersetze die Maßnamen durch die Zahlen.',
   'Innenmaße, Bodenmaße und Maße der Holzführung sind hierfür keine Ersatzwerte. Die Ausführung der Führung bleibt im Entwurf offen.'
  ]:[]),
  ...(kind==='frame'?['Wenn ein Ablagebrett sichtbar ist, melde shelf = present. Bei mehreren ähnlichen Rahmen im Foto bezieht sich der Vorschlag auf einen Rahmen. Frage getrennt nach der Befestigung des Ablagebretts und der Befestigung des Rahmens.']:[]),
  ...(kind==='frame'?[
   'Lies jede Skizze zuerst anhand ihrer eigenen Ansicht und ihrer Maßhilfslinien. Verfolge beide Endpunkte jeder Maßlinie bis zu den zugehörigen Bauteilkanten. Gleiche die Ansichten danach miteinander ab: Eine Seitenansicht kann die Dicken und die Tiefenteilung belegen, eine räumliche Detailansicht die Ausklinkung und den Einschub. Die Reihenfolge der Bilder ist unerheblich.',
   'Ordne eine Maßlinie zwischen Vorder- und Rückfläche eines aufrechten Frieses thickness zu. Eine Halbteilungsmarkierung auf genau dieser Maßstrecke belegt shelfLapSplit = depth-halves. Ordne die senkrechte Maßstrecke von Brettoberkante bis Brettunterkante shelfThickness zu. Verwende shelfDepth ausschließlich für ein ausdrücklich bemaßtes Maß von der Rahmenvorderfläche bis zur vorderen Ablagekante. Ein lokales Maß am Fries, an der Ausklinkung oder am Ablagequerschnitt belegt diese Tiefe nur, wenn beide Bezugskanten genau dazu passen.',
   'Für den Anschluss zwischen Ablage und aufrechtem Fries prüfe die folgenden vier Merkmale unabhängig. Benutze dafür nur tatsächlich sichtbare Linien, Bemaßungen, Pfeile oder Beschriftungen in einer Skizze. Ein Foto der montierten Ablage reicht dafür nicht.',
   'shelfLapHeight: full, wenn die Ausnehmung im Fries in der Höhe der gesamten Brettdicke entspricht; half, wenn sie nur der halben entspricht. Vergleiche die vertikalen Bezugskanten.',
   'shelfLapSplit: depth-halves, wenn die beiden Hälften entlang der Rahmendicke in Einschubrichtung liegen; other bei anderer Teilung. Begründe dies anhand der Maßlinie oder Teilungsmarkierung. Verwechsle die Tiefe des Frieses nicht mit seiner Breite.',
   'shelfLapCut: through, wenn die Schnittkante der Ausklinkung an der hinteren Brettkante von der Brettoberkante bis zur Brettunterkante verläuft; stepped, wenn eine stehenbleibende Stufe eingezeichnet ist.',
   'shelfLapDirection: front-to-wall bedeutet Einschub von der sichtbaren Rahmenvorderseite zur Wandseite. Verfolge den Einschubpfeil von seinem Schaft zur Spitze und benenne das Bauteil an jedem Ende. Das Merkmal ist auch ohne das Wort Wand belegt, wenn der Pfeil von der vor dem Fries liegenden Ablage in die ihr zugewandte Ausnehmung des Frieses zeigt und die Lage von Vorder- und Rückseite aus dem Detail oder den anderen Ansichten hervorgeht. Verwende other für eine sichtbar abweichende Richtung. Fehlt der Pfeil oder ein gleichwertiger ausdrücklicher Richtungshinweis, bleibt das Merkmal offen.',
   'Setze für jeden belegten Wert einen eigenen Eintrag in recognized, beginnend mit ANGABE. Verwende die Bildnummer einmal direkt hinter dem senkrechten Strich. Beschreibe danach die konkreten Bezugskanten, Teilungsmarken oder Pfeilenden. Ein Wert in der Zusammenfassung oder in einem beschreibenden Absatz ist nicht übernehmbar. Unterscheide Eckverbindungen des Rahmens vom Ablageanschluss.'
  ]:[]),
  ...(kind==='plinth'?['Unterscheide einen Plattensockel von einem offenen Untergestell. Beschreibe auch ein offenes Gestell, ordne seine Stärken und Querschnitte aber keinem Plattensockel zu. Gib für ein offenes Gestell keine strukturierten Angaben zum Plattensockel aus.']:[]),
  'Erlaubte Felder und Werte: '+Object.entries(fields).map(([field,spec])=>field+' ('+spec.label+')'+
   (spec.choices?': '+Object.entries(spec.choices).map(([key,label])=>key+' für '+label).join(', '):': Zahl in mm')).join('; ')+
   (kind==='frame'?'; zusätzlich die vier oben erläuterten Merkmalsfelder zum Ablageanschluss.':kind==='board'?'; zusätzlich trayOutside und trayHeight für die Edelstahlwanne.':'.')
 ].join('\n');
}

function observations(value) {
 return Array.isArray(value)?value.filter(line=>typeof line==='string').slice(0,40).map(line=>line.slice(0,1000)):[];
}

function visibleShelfObservation(lines) {
 return lines.flatMap(line=>line.split(/[.!?;\n]/u)).find(line=>
  /\b(?:Ablagebrett(?:er)?|Ablageboden|Ablageböden|Regalbrett(?:er)?|Fachboden|Fachböden)\b|\bBrett\s+als\s+Ablage\b/iu.test(line)&&
  !/\b(?:kein\w*|ohne|nicht|fehlt|unklar|möglich\w*|vielleicht|vermut\w*|optional|könnt\w*|ergänzen|vorschlagen)\b/iu.test(line));
}

function referenceRecord(line) {
 const text=line.trim().replace(/^[-•]\s+/u,'');
 const standard=recordLine.exec(text);
 if(standard)return standard;
 const prefixed=sourceFirstRecord.exec(text);
 if(!prefixed)return null;
 const [,source,assignment,evidence]=prefixed;
 const repeatedSource=/^((?:Foto|Skizze)\s+\d+)\s*:\s*/u.exec(evidence);
 if(repeatedSource&&repeatedSource[1]!==source)return null;
 return recordLine.exec('ANGABE '+assignment+' | '+source+': '+evidence.slice(repeatedSource?.[0].length??0));
}

const frameDetailKeys=new Set(['thickness','shelfThickness',...Object.keys(lapEvidenceFields)]);

function referenceRetryDelay(header,now) {
 const value=header?.trim();
 if(!value)return 30000;
 if(/^\d+$/u.test(value))return Number(value)*1000;
 const date=Date.parse(value);
 return Number.isFinite(date)?Math.max(0,date-now):30000;
}

function waitForReferenceRetry(delay,signal) {
 signal?.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{
   signal?.removeEventListener('abort',cancel);
   resolve();
  },delay);
  const cancel=()=>{
   clearTimeout(timer);
   reject(signal.reason);
  };
  signal?.addEventListener('abort',cancel,{once:true});
 });
}

export function queueReferenceRequests(send,{signal,onRetry=()=>{},wait=waitForReferenceRetry,now=Date.now}={}) {
 let queue=Promise.resolve(),blocked;
 function deferRemaining(message){
  blocked=new Error(message+' Die Vorlagen bleiben geladen.');
  throw blocked;
 }
 return (images,knowledge)=>{
  const result=queue.then(async()=>{
   signal?.throwIfAborted();
   if(blocked)throw blocked;
   let response=await send(images,knowledge);
   if(response.status===429){
    const delay=referenceRetryDelay(response.headers.get('Retry-After'),now());
    if(delay>120000)deferRemaining('Der Analysedienst ist ausgelastet. Bitte versuche es in etwa '+Math.ceil(delay/60000)+' Minuten erneut.');
    onRetry(Math.ceil(delay/1000));
    await wait(delay,signal);
    signal?.throwIfAborted();
    onRetry(null);
    response=await send(images,knowledge);
    if(response.status===429)deferRemaining('Der Analysedienst ist weiterhin ausgelastet. Bitte versuche es später erneut.');
   }
   if(!response.ok)throw Error('Analysedienst meldet HTTP '+response.status+'.');
   return response.json();
  });
  queue=result.then(()=>{},()=>{});
  return result;
 };
}

const sideFields={
 sideFrameThickness:'thickness',sideShelfThickness:'shelfThickness',
 sideLapSplit:'shelfLapSplit',sideSlotHeight:'shelfLapHeight'
};
const sideKeys=new Set(Object.keys(sideFields));
const sideDimensionKeys=new Set(['thickness','shelfThickness']);
const sideKnowledge=[
 'Lies diese eine Skizze als bemaßte Seitenansicht eines Ablageanschlusses. Die Aufgabe gilt nur für eine orthogonale Ansicht ohne räumlich nach hinten laufende Kanten, zum Beispiel mit der Beschriftung „Seitenansicht“, „Schnitt“ oder „Detail“. Vertikale Friesflächen und horizontale Ablagekanten müssen im selben Profil erkennbar sein. Bei einer räumlichen Explosionsdarstellung gib keine dieser Angaben aus.',
 'Lies die senkrechte Maßlinie, die mit zwei waagerechten Maßhilfslinien genau an der Ober- und Unterkante des Ablagebretts endet. Die Zahl unmittelbar an dieser Maßlinie ist sideShelfThickness. Lies die waagerechte Gesamtmaßlinie zwischen den beiden vertikalen Außenkanten des Frieses als sideFrameThickness. Gib die Zahlen als x mm aus. Ein waagerechtes Teilmaß, die halbe Friesdicke oder ein Maß an der Hinterkante ist keine Brettdicke. Rechne keine Brettdicke aus der Halbteilung.',
 'Wenn sich die waagerechte Friesdicke zwischen denselben beiden Außenkanten in zwei mit 1/2 gekennzeichnete Teilstrecken gliedert, melde sideLapSplit = depth-halves. Bei sichtbarer anderer Teilung melde other. Wenn die horizontalen Begrenzungen der Ausnehmung dieselbe obere und untere Bezugshöhe wie das Brett haben, melde sideSlotHeight = full. Bei einer sichtbaren halben Höhe melde half. Die Begrenzung kann im Bereich des Frieses gestrichelt sein.',
 'Gib jede gesicherte Beobachtung am Anfang von recognized als eigene Zeile aus: ANGABE feld = wert | Skizze 1: beschreibe die beiden Bezugskanten oder Teilungszeichen und nenne ausdrücklich die orthogonale Seitenansicht. Verwende nur die vier angegebenen Feldnamen und lies die Maßzahlen buchstabengetreu.'
].join('\n');
const frameDetailKnowledge=[
 'Lies ausschließlich die eine Werkstattskizze (Skizze 1) als technische Detailzeichnung. Die Skizze kann eine Seitenansicht oder eine räumliche Explosionszeichnung eines Ablageanschlusses zeigen. Gib keine Schätzmaße aus und ergänze keine Gesamtmaße oder Werkstoffangaben.',
 'Beginne mit abgelesenen Maßzahlen. Verfolge beide Hilfslinien bis zu den Kanten: thickness ist das waagerechte Gesamtmaß zwischen den Außenflächen des senkrechten Frieses in der Seitenansicht; shelfThickness ist das senkrechte Maß zwischen Ober- und Unterseite des waagerechten Bretts. Wenn die Hilfslinien die Bezüge zeigen, gib diese Zahlen auch bei fehlender Maßbeschriftung in Worten aus. Gib nur tatsächlich lesbare Zahlen mit Einheit mm aus.',
 'Prüfe dann getrennt: shelfLapSplit = depth-halves, wenn die Tiefenmaßlinie des senkrechten Frieses mit zwei Halbzeichen oder zwei gleichen Teilstrecken geteilt ist; other bei anderer Teilung. shelfLapHeight = full, wenn die Ober- und Unterkante der Ablage im Seitendetail auf den beiden waagerechten Begrenzungen der Friesausnehmung weiterlaufen oder beide Höhen gleich bemaßt sind; half bei halber Ausnehmungshöhe. Prüfe dafür die Linienlage, auch ohne Text.',
 'In einer Explosionsskizze verfolge die Schnittkanten der Ausklinkung an der hinteren Ablagekante. shelfLapCut = through, wenn die senkrechten Knickkanten über die ganze Brettdicke laufen und an Ober- und Unterseite dieselbe Aussparung bilden; stepped, wenn ein Absatz stehen bleibt. shelfLapDirection = front-to-wall, wenn der Pfeil vom vorstehenden Ablagebrett in die Öffnung des aufrechten Frieses zeigt. Der Fries kommt hinter der sichtbaren Ablage zu liegen. Eine Beschriftung der Wandseite ist dafür nicht erforderlich. Gib other bei einem klar entgegengesetzten Einschub in Tiefenrichtung aus. Ohne sichtbaren Richtungshinweis lasse das Feld weg.',
 'Gib jede belegte Beobachtung als eigenen Eintrag in recognized aus: ANGABE feld = wert | Skizze 1: konkret sichtbare Maßlinie, gleichlaufende Kanten oder Pfeil mit Ausgangs- und Zielbauteil. Verwende genau die genannten sechs Feldnamen. Beginne recognized mit diesen Angaben. Lasse Felder weg, die diese einzelne Skizze offen lässt.'
].join('\n');

const junctionKeys=new Set(['shelfLapCut','shelfLapDirection']);
const junctionKnowledge=[
 'Zwei Bilder derselben handgezeichneten Werkstattskizze: zuerst die Gesamtansicht (Skizze 1), danach eine Vergrößerung daraus (Skizze 2). Der Ausschnitt kann einen kräftigen dunklen Strich zeigen. Er kann auch etwas anderes als einen Pfeil enthalten.',
 'Unterscheide in einer Explosionszeichnung den langen waagerechten Körper (Ablagebrett) und den senkrechten Körper (Fries). Betrachte den freien Raum zwischen den beiden Bauteilen. Gibt es dort einen freistehenden Bewegungspfeil? Entscheide nach der gefüllten Spitze und dem Schaft. Maßpfeile an Maßlinien oder helle Linien im Raster zählen nicht. Wenn die Spitze auf die Ausnehmung im Fries zeigt und der Schaft auf der Seite der getrennt dargestellten Ablage liegt, melde shelfLapDirection = front-to-wall. Benenne Spitze und Schaft in der Begründung. Die Wand muss dafür nicht beschriftet sein. Die umgekehrte sichtbare Richtung ist other. Bei fehlendem Pfeil keine Angabe.',
 'Suche den Rücksprung an der dem Fries zugewandten Längskante des Ablagebretts. Verfolge die senkrechten Kanten am Rücksprung zwischen Ober- und Unterseite. Strichlinien kennzeichnen verdeckte Konturen. Eine durchgezeichnete oder gestrichelte senkrechte Begrenzung zwischen oberer und unterer Kontur und ein in beiden Konturen gleicher Rücksprung belegen shelfLapCut = through. Eine sichtbare Zwischenfläche auf halber Höhe belegt stepped. Beschreibe den tatsächlich sichtbaren Linienverlauf. Bei fehlender eindeutiger Kontur keine Angabe.',
 'Gib ausschließlich belegte Angaben als eigene Einträge in recognized aus. Format: ANGABE feld = wert | Skizze 2: konkret sichtbare Spitze und Schaft oder obere und untere Kante der Ausklinkung. Antworte zuerst mit diesen Zeilen. Keine Maße und keine Schätzung.'
].join('\n');

function sketchReadings(analysis,source,keys,allowCrop=false,aliases={}){
 return observations(analysis?.recognized).flatMap(line=>line.split(/\r?\n/u)).flatMap(line=>{
  const record=referenceRecord(line);
  if(!record||!keys.has(record[1])||
    (allowCrop?!['1','2'].includes(record[4]):record[3]!=='Skizze 1'))return [];
  const [,field,value,,,evidence]=record;
  const key=aliases[field]??field;
  return [{key,source,line:'ANGABE '+key+' = '+value+' | '+source+': '+evidence}];
 });
}

function mergeSketchReadings(broad,side,junction) {
 const preferred=[...side,...junction];
 const keys=new Set(preferred.map(read=>read.key));
 return [...preferred,...broad.filter(read=>!keys.has(read.key))];
}

export async function analyzeReference(kind,media,request,existing=false,{enlarge=enlargeSketchDetail,signal}={}) {
 const overview=request(media,referenceKnowledge(kind,media,existing));
 const sketches=kind==='frame'?media.flatMap((item,index)=>item.sketch?[{item,index}]:[]):[];
 if(!sketches.length)return overview;
 const [analysis,details]=await Promise.all([overview,Promise.all(sketches.map(async({item,index})=>{
  const source=designation(item,index);
  const crop=await Promise.resolve().then(()=>enlarge(item,signal)).catch(()=>null);
  const broad=signal?.aborted?[]:request([item],frameDetailKnowledge).then(result=>sketchReadings(result,source,frameDetailKeys));
  const side=crop||signal?.aborted?[]:request([item],sideKnowledge)
   .then(result=>sketchReadings(result,source,sideKeys,false,sideFields));
  const junction=crop&&!signal?.aborted?request([item,crop],junctionKnowledge)
   .then(result=>sketchReadings(result,source,junctionKeys,true)):[];
  const [baseRead,sideRead,junctionRead]=(await Promise.allSettled([broad,side,junction]))
   .map(result=>result.status==='fulfilled'?result.value:[]);
  return {baseRead,sideRead,junctionRead,item,crop,source};
 }))]);
 const arrowSources=new Set(details.filter(detail=>detail.crop).map(detail=>detail.source));
 const profileAlternatives=details.some(detail=>!detail.crop);
 const perspectiveSources=new Set(profileAlternatives?details.filter(detail=>detail.crop).map(detail=>detail.source):[]);
 const base=details.flatMap(detail=>detail.baseRead).filter(({key,source})=>
  !(sideDimensionKeys.has(key)&&perspectiveSources.has(source))&&
  !(key==='shelfLapDirection'&&arrowSources.size&&!arrowSources.has(source)));
 const side=details.flatMap(detail=>detail.sideRead),junction=details.flatMap(detail=>detail.junctionRead);
 const reads=mergeSketchReadings(base,side,junction);
 const merged=mergeReferenceOverview(analysis,reads,perspectiveSources,arrowSources);
 const proposals=referenceResult('frame',merged,media).proposals;
 if(signal?.aborted||!details.some(detail=>detail.crop)||proposals.some(p=>p.key==='shelfConnection'))return merged;
 const missingSide=new Set([...sideKeys].filter(field=>!side.some(read=>read.key===sideFields[field])));
 const missingJunction=new Set([...junctionKeys].filter(key=>!junction.some(read=>read.key===key)));
 const followups=await Promise.allSettled(details.map(async({item,crop,source})=>{
  if(crop&&missingJunction.size){
   const focus='Beantworte nur die offenen Merkmale '+[...missingJunction].join(' und ')+'.\n'+junctionKnowledge;
   const result=await request([crop,item],focus.replace('zuerst die Gesamtansicht (Skizze 1), danach eine Vergrößerung daraus (Skizze 2)','zuerst der Ausschnitt (Skizze 1), danach die Gesamtansicht (Skizze 2)'));
   return {junction:sketchReadings(result,source,missingJunction,true)};
  }
  if(!crop&&missingSide.size){
   const result=await request([item],'Prüfe nur die offenen Angaben '+[...missingSide].join(' und ')+'.\n'+sideKnowledge);
   return {side:sketchReadings(result,source,missingSide,false,sideFields)};
  }
  return {};
 }));
 const reruns=followups.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
 return mergeReferenceOverview(analysis,mergeSketchReadings(base,
  [...side,...reruns.flatMap(result=>result.side??[])],[...junction,...reruns.flatMap(result=>result.junction??[])]),perspectiveSources,arrowSources);
}

function mergeReferenceOverview(analysis,reads,perspectiveSources,arrowSources) {
 if(!reads.length&&!arrowSources.size)return analysis;
 const verifiedKeys=new Set(reads.map(read=>read.key));
 const detailSources=new Set(reads.filter(read=>read.key==='thickness'||Object.hasOwn(lapEvidenceFields,read.key)).map(read=>read.source));
 const overviewLines=observations(analysis?.recognized).flatMap(line=>line.split(/\r?\n/u)).filter(line=>{
  const record=referenceRecord(line);
  if(!record)return true;
  const [,key,,source]=record;
  return !verifiedKeys.has(key)&&!(key==='shelfDepth'&&detailSources.has(source))&&
   !(sideDimensionKeys.has(key)&&perspectiveSources.has(source))&&
   !(key==='shelfLapDirection'&&arrowSources.size&&!arrowSources.has(source));
 });
 return {...analysis,recognized:[...reads.map(read=>read.line),...overviewLines]};
}

const resolvedLapTopic=/\bshelfLap(?:Height|Split|Cut|Direction)\b|\b(?:einschub(?:pfeil|richtung)|ausklinkung|ausnehmung|halbteilung)\p{L}*\b/iu;
const separateFrameTopics=[
 [/wandbefestigung|befestigung\s+des\s+rahmens\s+an\s+der\s+wand|aufhängung/iu,'Wandbefestigung'],
 [/werkstoff|holzart|material/iu,'Werkstoff'],
 [/faserrichtung/iu,'Faserrichtung'],
 [/eckverbindung/iu,'Eckverbindung des Rahmens'],
 [/tragfähigkeit|belastung|lastaufnahme/iu,'Belastung der Ablage'],
 [/außenbreite|außenhöhe|gesamtmaße/iu,'Gesamtmaße']
];
const frameThicknessName=/\b(?:Rahmendicke|Friesdicke|Rahmenstärke|Friesstärke|Dicke des Rahmens|Dicke der Rahmenfriese|thickness)\b/u.source;
const shelfThicknessName=/\b(?:Dicke des Ablagebretts?|Dicke der Ablage|Brettdicke der Ablage|Ablage(?:brett)?(?:dicke|stärke)|Brettdicke|shelfThickness)\b/u.source;
const frameListSeparator='(?:,\\s*|\\s+(?:und|sowie)\\s+)';

function recognizedThicknessFilter(frameThickness,shelfThickness) {
 const names=[
  ...(Number.isFinite(frameThickness)?[frameThicknessName]:[]),
  ...(Number.isFinite(shelfThickness)?[shelfThicknessName]:[])
 ];
 if(!names.length)return null;
 const name='(?:'+names.join('|')+')';
 const topic=new RegExp(name,'iu');
 const item='(?:\\b(?:die|der)\\s+)?'+name+'(?:\\s*\\(mm\\))?';
 const before=new RegExp(item+frameListSeparator,'giu');
 const after=new RegExp(frameListSeparator+item,'giu');
 return {topic,remove(sentence){
  const remaining=sentence.replace(before,'').replace(after,'').trim();
  if(!remaining||topic.test(remaining))return [];
  return [remaining.replace(/^\p{L}/u,letter=>letter.toUpperCase())
   .replace(/^((?:(?:Die|Der) )?(?:Werkstoff|Holzart|Ablagehöhe|Ablagetiefe|Ablagedicke|Brettdicke|Rahmendicke|Friesdicke|Rahmenaußenhöhe|Rahmenaußenbreite|Eckverbindung|Wandbefestigung)) (fehlen|sind)\b/u,
    (_,subject,verb)=>subject+' '+(verb==='fehlen'?'fehlt':'ist'))];
 }};
}

function onlyKnownMeasuresWithoutUnit(line,knownMeasures) {
 if(!/(?:maßangaben?|maßzahlen?|maße|zahlen)\b/iu.test(line)||
    !/(?:keine\w*|ohne|fehl\w*|nicht\s+(?:eindeutig|sicher|erkennbar))[^.;]{0,40}\beinheit\b/iu.test(line))return false;
 const values=[...line.matchAll(/\d+(?:[.,]\d+)?/gu)].map(match=>Number(match[0].replace(',','.')));
 return values.length>0&&values.every(value=>knownMeasures.has(value));
}

function openFrameObservations(lines,lapRecognized,frameThickness,shelfThickness) {
 const knownMeasures=new Set([frameThickness,shelfThickness].filter(Number.isFinite));
 const resolvedLap=line=>lapRecognized&&resolvedLapTopic.test(line);
 const thickness=recognizedThicknessFilter(frameThickness,shelfThickness);
 const resolvedThickness=line=>thickness?.topic.test(line);
 const resolvedUnit=line=>onlyKnownMeasuresWithoutUnit(line,knownMeasures);
 return lines.flatMap(line=>{
  if(!resolvedLap(line)&&!resolvedThickness(line)&&!resolvedUnit(line))return [line];
  return line.split(/(?<=[.!?;])\s+/u).flatMap(sentence=>{
   if(resolvedUnit(sentence))return [];
   if(resolvedLap(sentence))
    return separateFrameTopics.filter(([pattern])=>pattern.test(sentence)).map(([,label])=>label+' bleibt offen.');
   return resolvedThickness(sentence)?thickness.remove(sentence):[sentence];
  });
 });
}

function withoutMisattributedArrow(line,source) {
 if(!source||!/(?:einschubpfeil|pfeilspitze|\bpfeil\b)/iu.test(line))return true;
 const references=new Set(line.match(/\bSkizze\s+\d+\b/gu)??[]);
 return references.size===0||references.has(source);
}

const trayObject=/edelstahl(?:wanne|schale|behälter)/iu;
const outerTray=/außenma(?:ß|ss)|außen(?:länge|breite|kante)|gesamtmaß/iu;
const uncertainTray=/\b(?:etwa|ca|ungefähr|geschätzt|vermutlich|unklar|unsicher)\b/iu;

function boardTrayReference(lines,media) {
 const readings=new Map();
 const pair=/^(\d+(?:[.,]\d{1,3})?)\s*(?:mm\s*)?[×x]\s*(\d+(?:[.,]\d{1,3})?)\s*mm$/iu;
 const single=/^(\d+(?:[.,]\d{1,3})?)\s*mm$/iu;
 for(const line of lines){
  const record=referenceRecord(line);
  const prose=/^\s*(?:[-•]\s*)?(Skizze\s+(\d+))\s*:\s*([^:]+)\s*:\s*(.+?)\.?\s*$/iu.exec(line);
  if(!record&&!prose)continue;
  const source=record?.[3]??prose[1],idx=Number(record?.[4]??prose[2])-1;
  if(!media[idx]?.sketch||designation(media[idx],idx)!==source)continue;
  const evidence=record?.[5]??prose[3];
  if(!trayObject.test(evidence)||uncertainTray.test(evidence)||/innenma|innenhöhe|bodenma|füllhöhe|nutzmaß/iu.test(evidence))continue;
  const key=record?.[1]??(outerTray.test(evidence)?'trayOutside':'trayHeight');
  const raw=(record?.[2]??prose[4]).trim().replace(/\.$/u,'');
  const match=key==='trayOutside'&&outerTray.test(evidence)?pair.exec(raw):
   key==='trayHeight'&&/(?:^|\s)(?:gesamt|außen)?höhe\b/iu.test(evidence)?single.exec(raw):null;
  if(!match)continue;
  const values=match.slice(1).map(value=>Number(value.replace(',','.'))).sort((a,b)=>b-a);
  if(values.some(value=>value<=0||value>10000))continue;
  const item=readings.get(source)??{trayOutside:new Map(),trayHeight:new Map()};
  item[key].set(values.join('×'),{values,source,evidence:evidence.slice(0,240)});
  readings.set(source,item);
 }
 const unique=key=>new Set([...readings.values()].flatMap(item=>[...item[key].keys()]));
 if(unique('trayOutside').size>1||unique('trayHeight').size>1)
  return {question:'Die Skizzen zeigen widersprüchliche Maße der Edelstahlwanne. Bitte prüfe Außenmaße und Gesamthöhe.'};
 const complete=[...readings.values()].find(item=>item.trayOutside.size&&item.trayHeight.size);
 if(!complete)return readings.size?{question:'Bitte zeige beide Außenmaße und die Gesamthöhe der Edelstahlwanne in derselben bemaßten Vorlage.'}:{};
 const [outside]=complete.trayOutside.values(),[vertical]=complete.trayHeight.values();
 const [length,width]=outside.values,[height]=vertical.values;
 return {proposal:{
  key:'trayAccessory',label:'Edelstahlwanne als Zubehör',
  value:{name:'Edelstahlwanne',length,width,height},
  display:[length,width,height].map(value=>numberFormat.format(value)).join(' × ')+' mm (Außenmaße × Höhe)',
  sources:[outside,vertical]
 }};
}

export function referenceResult(kind, analysis, media) {
 const fields=referenceConstructions[kind].fields;
 const recognized=observations(analysis?.recognized);
 const lines=recognized.flatMap(line=>line.split(/\r?\n/u));
 const tray=kind==='board'?boardTrayReference(lines,media):{};
 const proposals=new Map(),conflicts=new Set();
 for(const line of lines){
  const match=referenceRecord(line);
  if(!match)continue;
  const [,key,raw,source,index,evidence]=match;
  const item=media[Number(index)-1];
  if(!item||designation(item,Number(index)-1)!==source)continue;
  if(kind==='frame'&&Object.hasOwn(lapEvidenceFields,key)){
   const value=raw.trim(),spec=lapEvidenceFields[key];
   if(!item.sketch||![spec.expected,spec.alternative].includes(value)||/\b(?:vermutlich|unklar|eventuell|möglicherweise|unsicher)\b/iu.test(evidence))continue;
   if(key==='shelfLapDirection'&&value===spec.expected&&!/pfeil|beschriftung|beschriftet/iu.test(evidence)&&
      !(/spitze/iu.test(evidence)&&/schaft/iu.test(evidence)))continue;
   if(proposals.has(key)&&proposals.get(key).value!==value)conflicts.add(key);
   else if(!proposals.has(key))proposals.set(key,{value,source,evidence:evidence.slice(0,240)});
   continue;
  }
  if(!Object.hasOwn(fields,key)||kind==='board'&&trayObject.test(evidence))continue;
  const {label,min,choices}=fields[key];
  let value,display;
  if(choices){
   value=raw.trim();
   if(!Object.hasOwn(choices,value))continue;
   display=choices[value];
  }else{
   if(!item.sketch)continue;
   if(kind==='frame'&&key==='shelfDepth'&&
     (!/rahmenvorder(?:fläche|seite|kante)/iu.test(evidence)||!/vorder(?:e[nr]?\s+(?:ablage|brett)kante|kante\s+(?:der ablage|des (?:ablage)?bretts?))/iu.test(evidence)))continue;
   const mm=/^(\d+(?:[.,]\d{1,3})?)\s*mm$/iu.exec(raw.trim());
   if(!mm)continue;
   value=Number(mm[1].replace(',','.'));
   if(!Number.isFinite(value)||value<min||value>10000)continue;
   display=numberFormat.format(value)+' mm';
  }
  if(proposals.has(key)&&proposals.get(key).value!==value)conflicts.add(key);
  else if(!proposals.has(key))proposals.set(key,{key,label,value,display,source,evidence:evidence.slice(0,240)});
 }
 for(const key of conflicts)proposals.delete(key);
 const arrowSource=kind==='frame'?proposals.get('shelfLapDirection')?.source:null;
 const visible=recognized.flatMap(line=>line.split(/\r?\n/u)).filter(line=>
  !/^\s*(?:[-•]\s*)?ANGABE\b/u.test(line)&&withoutMisattributedArrow(line,arrowSource));
 const summary=typeof analysis?.summary==='string'?analysis.summary.slice(0,1500).split(/(?<=[.!?])\s+/u)
  .filter(line=>withoutMisattributedArrow(line,arrowSource)).join(' '):'';
 if(kind==='frame'&&media.length===1&&!proposals.has('shelf')){
  const observation=visibleShelfObservation([...visible,summary]);
  if(observation)proposals.set('shelf',{
   key:'shelf',label:fields.shelf.label,value:'present',display:fields.shelf.choices.present,
   source:designation(media[0],0),evidence:observation.trim().slice(0,240)
  });
 }
 if(tray.proposal)proposals.set(tray.proposal.key,tray.proposal);
 const questions=kind==='frame'&&proposals.has('shelf')?Object.values(FRAME_SHELF_FIXING_QUESTIONS):[];
 if(tray.question)questions.push(tray.question);
 const lapKeys=Object.keys(lapEvidenceFields);
 const mentionsLap=media.some(item=>item.sketch)&&[...visible,summary].some(line=>
  /ausklink|ausgeklink|ausnehmung|einschub.*überplatt|überplatt.*einschub/iu.test(line));
 if(kind==='frame'&&(mentionsLap||lapKeys.some(key=>proposals.has(key)||conflicts.has(key)))){
  const missing=lapKeys.filter(key=>!proposals.has(key));
  const alternate=lapKeys.some(key=>proposals.has(key)&&proposals.get(key).value!==lapEvidenceFields[key].expected);
  if(alternate)questions.push('Die Detailmerkmale passen zu einer anderen Ablageverbindung. Welche Ausführung möchtest du verwenden?');
  else questions.push(...missing.map(key=>lapEvidenceFields[key].question));
  if(!missing.length&&!alternate){
   const dimensions=['thickness','shelfThickness'];
   for(const key of dimensions.filter(key=>!proposals.has(key)))questions.push('Welches Maß zeigt die Skizze für „'+fields[key].label+'“?');
   if(dimensions.every(key=>proposals.has(key))){
    const [frame,shelf]=dimensions.map(key=>proposals.get(key));
    proposals.set('shelfConnection',{
     key:'shelfConnection',label:'Anschluss Ablagebrett am Rahmen',value:FRAME_SHELF_SLIDING_LAP,
     display:FRAME_SHELF_SLIDING_LABEL,requirements:{thickness:frame.value,shelfThickness:shelf.value},
     sources:lapKeys.map(key=>proposals.get(key)),preview:frameShelfLapPreview(frame.value,shelf.value)
    });
    const fixing=questions.indexOf(FRAME_SHELF_FIXING_QUESTIONS.fixing);
    if(fixing!==-1)questions.splice(fixing,1);
    questions.push(FRAME_SHELF_FIXING_QUESTIONS.wallFixing);
   }
  }
 }
 for(const key of lapKeys)proposals.delete(key);
 const generalOpen=observations(analysis?.unknown);
 const openObservations=kind==='frame'?openFrameObservations(generalOpen,proposals.has('shelfConnection'),
  proposals.get('thickness')?.value,proposals.get('shelfThickness')?.value):tray.proposal?
  generalOpen.filter(line=>!/^Bitte ergänze die Maße und Ausführung unter .Werkzeichnung/i.test(line.trim())):generalOpen;
 const unknown=[...new Set([...openObservations,...[...conflicts].filter(key=>Object.hasOwn(fields,key)).map(key=>fields[key].label+': widersprüchliche Angaben in den Vorlagen.'),...questions])];
 return {recognized:visible,summary,unknown,proposals:[...proposals.values()]};
}

const node=(tag,text,attrs={})=>{
 const element=document.createElement(tag);
 if(text)element.textContent=text;
 for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
 return element;
};

export function mountConstructionReference(root,{kind,readFiles,analyze,openDraft,back,active,existingValues=null,savedMedia=[],removeSaved=null}) {
 const media=[];
 let stored=[...savedMedia];
 let result=null,working=false,controller;
 const title=node('h1',referenceConstructions[kind].title);
 const intro=node('p',existingValues
  ?'Ergänze Fotos oder Skizzen zu diesem Projekt. Die Analyse prüft die neuen Vorlagen. Übernimm ausgewählte Angaben oder speichere die Bilder als Referenz.'
  :'Füge eine Fotovorlage oder eine bemaßte Skizze hinzu. Du kannst auch direkt mit einem leeren Entwurf beginnen.',{class:'lead'});
 const controls=node('div','',{class:'reference-controls'});
 const status=node('p','',{class:'hint',role:'status'});
 const previews=node('ul','',{class:'reference-media','aria-label':'Hinzugefügte Vorlagen'});
 const review=node('section','',{class:'card',hidden:''});
 const analyzeButton=node('button','Vorlage analysieren',{type:'button',class:'primary'});
 const skip=node('button','Ohne Vorlage zum Entwurf',{type:'button',class:'secondary'});
 const previous=node('button','Zurück zur Auswahl',{type:'button',class:'ghost'});
 const footer=node('div','',{class:'reference-controls'});
 const photo=picker('Foto hinzufügen',false),sketch=picker('Skizze hinzufügen',true);
 const saved=node('details');
 const savedTitle=node('summary');
 const savedList=node('ul','',{class:'reference-media'});
 saved.append(savedTitle,savedList);
 if(stored.length)saved.open=true;
 drawSaved();
 controls.append(photo.label,sketch.label,analyzeButton);
 footer.append(skip,previous);
 root.replaceChildren(title,intro,controls,
  node('p','Beim Tippen auf „Vorlage analysieren“ sendet die App die ausgewählten Bilder an den Analysedienst.',{class:'hint'}),
  ...(existingValues?[saved]:[]),previews,status,review,footer);
 refresh();

 function drawSaved(){
  savedTitle.textContent='Vorlagen im Projekt ('+stored.length+')';
  saved.hidden=!stored.length;
  savedList.replaceChildren(...stored.map((entry,index)=>{
   const label=designation({...entry,sketch:entry.sketch||entry.name?.startsWith('Skizze: ')},index);
   const item=node('li');
   item.append(node('img','',{src:entry.dataUrl,alt:label,loading:'lazy'}),node('span',label));
   if(removeSaved){
    const remove=node('button','Entfernen',{type:'button',class:'ghost','aria-label':label+' aus dem Projekt entfernen'});
    remove.onclick=async()=>{
     if(working||!active()||!window.confirm(label+' aus diesem Projekt entfernen?'))return;
     setWorking(true,'Vorlage wird entfernt …');
     try{
      await removeSaved(entry);
      if(!active())return;
      stored=stored.filter(savedEntry=>savedEntry!==entry);
      drawSaved();
      status.textContent=label+' aus dem Projekt entfernt.';
     }catch(error){if(active())status.textContent=error.message;}
     finally{working=false;refresh();if(active())(stored.length?savedTitle:photo.input).focus();}
    };
    item.append(remove);
   }
   return item;
  }));
 }

 function picker(label,isSketch) {
  const input=node('input','',{type:'file',accept:'image/*',multiple:''});
  const container=node('label',label,{class:'reference-picker'});
  container.append(input);
  input.onchange=async()=>{
   const files=[...input.files];
   input.value='';
   if(working||!files.length)return;
   setWorking(true,'Vorlagen werden eingelesen …');
   try{
    const entries=await readFiles(files,isSketch);
    if(!active())return;
    media.push(...entries.map(entry=>({...entry,sketch:isSketch})));
    clearReview();
    drawMedia();
    status.textContent=media.length+' Vorlage(n) hinzugefügt.';
   }catch(error){if(active())status.textContent=error.message;}
   finally{working=false;refresh();}
  };
  return {input,label:container};
 }

 function drawMedia(){
  previews.replaceChildren(...media.map((entry,index)=>{
   const item=node('li');
   const label=designation(entry,index);
   const img=node('img','',{src:entry.dataUrl,alt:label,loading:'lazy'});
   const remove=node('button','Entfernen',{type:'button',class:'ghost','aria-label':label+' entfernen'});
   remove.onclick=()=>{if(working)return;media.splice(index,1);clearReview();drawMedia();status.textContent='';refresh();};
   item.append(img,node('span',label),remove);
   return item;
  }));
 }

 function clearReview(){result=null;review.hidden=true;review.replaceChildren();}
 function refresh(){
  photo.input.disabled=sketch.input.disabled=skip.disabled=working;
  analyzeButton.disabled=working||!media.length;
  for(const control of savedList.querySelectorAll('button'))control.disabled=working;
  skip.textContent=existingValues?'Vorlagen speichern und zurück':
   media.length?(kind==='board'?'Zum Entwurf · Maße selbst eingeben':'Ohne Übernahme zum Entwurf'):'Ohne Vorlage zum Entwurf';
  if(existingValues)skip.disabled=working||!media.length;
  previous.textContent=existingValues?'Zurück zum Werkstatt-Talk':'Zurück zur Auswahl';
  for(const control of review.querySelectorAll('input,button'))control.disabled=working;
  const accept=review.querySelector('button');
  if(accept&&!working){
   const checked=new Set([...review.querySelectorAll('input:checked')].map(input=>input.value));
   const connection=result?.proposals.find(item=>item.key==='shelfConnection');
   const pending=checked.has('shelfConnection')&&connection&&Object.entries(connection.requirements).some(
    ([key,measure])=>!checked.has(key)&&Number(String(existingValues?.[key]??'').replace(',','.'))!==measure);
   accept.disabled=!checked.size||!!pending;
   if(kind==='board')accept.textContent=checked.has('trayAccessory')?
    (existingValues?'Edelstahlwanne zum Entwurf hinzufügen':'Edelstahlwanne übernehmen und Entwurf öffnen'):
    'Auswahl in den Entwurf übernehmen';
   const hint=review.querySelector('[data-reference-required]');
   if(hint)hint.hidden=!pending;
  }
 }
 function setWorking(value,message){working=value;status.textContent=message;refresh();}
 function drawReview(){
  review.replaceChildren(node('h2','Analyse der Vorlage'));
  if(result.summary)review.append(node('p',result.summary));
  for (const [heading,lines] of [['Erkannt',result.recognized],['Offen',result.unknown]]) {
   if(!lines.length)continue;
   const list=node('ul');
   list.append(...lines.map(line=>node('li',line)));
   review.append(node('h3',heading),list);
  }
  if(result.proposals.length){
   review.append(node('h3','Angaben zur Übernahme'),node('p','Wähle die Angaben aus, die in deinen Entwurf sollen.'));
   for(const proposal of result.proposals){
    const row=node('label','',{class:'reference-proposal'});
    const input=node('input','',{type:'checkbox',value:proposal.key});
    if(proposal.key==='trayAccessory')input.checked=true;
    const content=node('span');
    const before=existingValues?.[proposal.key];
    const field=referenceConstructions[kind].fields[proposal.key]??{choices:{[FRAME_SHELF_SLIDING_LAP]:FRAME_SHELF_SLIDING_LABEL}};
    const current=before==null||before===''||typeof before==='number'&&!Number.isFinite(before)?'offen':
     field.choices?.[before]??String(before)+(field.choices?'':' mm');
    content.append(node('strong',proposal.label+' · '+(existingValues?current+' → ':'')+proposal.display));
    if(proposal.key==='trayAccessory')content.append(node('small','Maße des Holzbretts und Führung legst du danach unter „Projekt“ fest.'));
    for(const {source,evidence} of proposal.sources??[proposal])content.append(node('small',source+' · '+evidence));
    row.append(input,content);
    input.onchange=refresh;
    review.append(row);
    if(proposal.preview){
     const preview=node('figure');
     preview.append(node('img','',{src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(proposal.preview),
      alt:'Schnittvorschau · Rahmenfries und Ablage mit Ausklinkung über die volle Brettdicke'}),node('figcaption','Schnittvorschau aus den erkannten Maßen'));
     review.append(preview,node('p','Wähle auch die erkannte Rahmendicke und Brettdicke aus, sofern sie im Entwurf noch abweichen.',
      {class:'hint','data-reference-required':'',hidden:''}));
    }
   }
   const accept=node('button','Auswahl in den Entwurf übernehmen',{type:'button',class:'primary'});
   accept.onclick=()=>{
    const checked=new Set([...review.querySelectorAll('input:checked')].map(input=>input.value));
    if(!accept.disabled&&checked.size)return continueWith(result.proposals.filter(proposal=>checked.has(proposal.key)));
   };
   review.append(accept);
  }else review.append(node('p',existingValues
   ?'Die Analyse schlägt keine Änderungen an den eingetragenen Angaben vor.'
   :'Die Analyse hat keine Angaben gefunden, die sich eindeutig einem Eingabefeld zuordnen lassen.'));
  review.hidden=false;
 }

 analyzeButton.onclick=async()=>{
  if(working||!media.length)return;
  clearReview();
  controller=new AbortController();
  setWorking(true,'Vorlage wird analysiert …');
  try{
   const analysis=await analyze(kind,media,controller.signal,seconds=>{
    if(!active()||controller.signal.aborted)return;
    status.textContent=seconds===null?'Vorlage wird analysiert …':
     'Analysedienst ausgelastet. Automatischer neuer Versuch in '+seconds+' Sekunden. Deine Vorlagen bleiben geladen.';
   });
   if(!active()||controller.signal.aborted)return;
   result=referenceResult(kind,analysis,media);
   if(existingValues)result.proposals=result.proposals.filter(({key,value})=>
    String(existingValues[key]??'').replace(',','.')!==String(value));
   drawReview();
   status.textContent='Analyse fertig. Prüfe die Vorschläge.';
  }catch(error){if(active()&&!controller.signal.aborted)status.textContent='Analyse fehlgeschlagen: '+error.message;}
  finally{working=false;refresh();}
 };

 async function continueWith(proposals){
  if(working||!active())return;
  setWorking(true,existingValues?'Vorlagen werden gespeichert …':'Entwurf wird geöffnet …');
  try{await openDraft(proposals,media);}
  catch(error){if(active())status.textContent=error.message;}
  finally{working=false;refresh();}
 }
 skip.onclick=()=>continueWith([]);
 previous.onclick=()=>{controller?.abort();back();};
 return ()=>controller?.abort();
}
