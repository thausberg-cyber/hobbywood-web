import {oddZinkenCount} from './zinken-teilung.mjs';

export const workshopConstructionRules=[
 'Verbindliche Konstruktionsregeln für dieses Projekt:',
 'Maßfolge für Holzbauteile: L × B × D. L ist bei Massivholz und Leimholz das Maß in Faserrichtung, auch wenn es kürzer als B ist. Bei mehrlagigen Werkstoffen den festgelegten Richtungsbezug (z. B. Mittellage) verwenden. Nicht erneut nach der allgemeinen Maßkonvention fragen.',
 'Klassische Zinkenteilung: wirksame Fugenbreite durch Brettdicke teilen, für die Teilzahl die nächstkleinere oder nächstgrößere ungerade Zahl verwenden und Fugenbreite durch diese Teilzahl teilen. Teilfelder und einzelne Zinken unterscheiden. Ohne Auswahl die kleinere ungerade Teilzahl als Vorschlag berechnen. Eine bestätigte Teilung oder eindeutig bemaßte abweichende Skizze hat Vorrang.',
 'Vor jeder Rückfrage Beschreibung, bestätigte Angaben, frühere Antworten und bemaßte Skizzen abgleichen. Bereits beantwortete oder zurückgestellte Punkte nicht wiederholen. Kein Maß aus einem Foto schätzen. Bei einem Widerspruch die zwei konkreten Werte und ihren Bezug nennen. Pro Schritt höchstens eine notwendige Rückfrage stellen.',
 'Bei einer Maßskizze einen vollständig bemaßten rechteckigen Rohzuschnitt als eigene Maßzeile erfassen, zum Beispiel „2 × Regalboden 600 × 270 × 18“. In value steht das erste Maß. Den Bauteilnamen und eine Stückzahl nur aus der Vorlage übernehmen. Gesamtmaße, Zinken, Bohrungen und andere Bearbeitungen getrennt erfassen.',
 'Ein direkt bestätigtes Bauteilmaß durch keine rechnerische Annahme ersetzen. Außenmaße und Zuschnittmaße unterscheiden. Bei einem durchgezinkten Bauteil gehört der übergreifende Zinken zum Rohzuschnitt.'
].join('\n');

export function workshopKnowledge(knowledge){
 return [String(knowledge??'').trim(),workshopConstructionRules].filter(Boolean).join('\n\n');
}

function asksGeneralGrainConvention(question){
 const text=String(question??'').trim().replace(/[.?!]+$/u,'');
 return /^(?:Faserrichtung der einzelnen Leimholzplatten; für die Maßzuordnung gilt noch nicht sicher: direction_basis: unknown|(?:Welches Maß|Welche Maßangabe) (?:steht|läuft|liegt) (?:bei (?:den )?(?:Massivholz-|Leimholz)?(?:Brettern|Platten) )?(?:in Faserrichtung|für die Faserrichtung)|(?:Läuft|Liegt) das erste (?:Maß|Längenmaß) (?:bei (?:den )?(?:Brettern|Platten|Leimholzplatten) )?in Faserrichtung)$/iu.test(text);
}

export function applyWorkshopConstructionRules(analysis,reply){
 if(!Array.isArray(analysis?.unknown))return {analysis,reply};
 const hidden=analysis.unknown.filter(asksGeneralGrainConvention);
 if(analysis.next_request?.type==='question'&&asksGeneralGrainConvention(analysis.next_request.prompt)){
  hidden.push(analysis.next_request.prompt);
 }
 if(!hidden.length)return {analysis,reply};
 const unknown=analysis.unknown.filter(question=>!asksGeneralGrainConvention(question));
 const next=analysis.next_request;
 const next_request=next?.type==='question'&&asksGeneralGrainConvention(next.prompt)?
  (unknown.length?{...next,prompt:unknown[0]}:{type:'done',prompt:''}):next;
 return {analysis:{...analysis,unknown,next_request,enough_information:unknown.length===0},
  reply:typeof reply==='string'?reply.split('\n').filter(line=>!asksGeneralGrainConvention(line)).join('\n').trim():reply};
}

export function classicFingerDivision(span,thickness,rounding='lower'){
 if(!Number.isFinite(span)||!Number.isFinite(thickness)||span<=0||thickness<=0)return null;
 const ratio=span/thickness;
 if(ratio<3||ratio>79)return null;
 const count=oddZinkenCount(ratio,rounding);
 return {count,step:span/count};
}
