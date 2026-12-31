// Confirmed workshop inputs form the common source for all drawing adapters.
const decimal='\\d+(?:[.,]\\d+)?';
const mm=value=>Number(String(value).replace(',','.'));
const positive=value=>Number.isFinite(value)&&value>0&&value<=100000;
const triple=new RegExp('('+decimal+')\\s*[×x]\\s*('+decimal+')\\s*[×x]\\s*('+decimal+')(?![\\d.,])','giu');
const round=new RegExp('Ø\\s*('+decimal+')\\s*(?:mm)?\\s*[×x]\\s*('+decimal+')(?![\\d.,])','iu');
const fold=value=>String(value??'').normalize('NFC').toLocaleLowerCase('de');
const words=value=>fold(value).match(/[\p{L}]+/gu)??[];
function related(name,body){
 return words(name).filter(word=>word.length>=4).some(word=>words(body).some(other=>
  word===other||(word.length>=5&&other.length>=5&&(other.startsWith(word)||word.startsWith(other)))));
}
const affirmative=/^(?:ja\b|genau\b|korrekt\b|stimmt\b|bestätigt\b|übernehmen\b|nur ein maß vor\b)/iu;
const pairs=text=>String(text).split(/\n\s*\n(?=[^\n]+\nDeine Antwort:)/u).map(block=>{
 const match=block.match(/^([\s\S]*?)\nDeine Antwort:\s*([\s\S]*)$/u);
 return match?{question:match[1].trim(),answer:match[2].trim()}:{question:'',answer:block.trim()};
});
export function talkEvidence(project){
 return (project.chat??[]).flatMap((entry,index)=>entry?.role==='user'?
  pairs(entry.text).map(pair=>({...pair,index})):[]);
}
const readTriples=value=>[...String(value).matchAll(triple)].map(match=>match.slice(1).map(mm)).filter(dims=>dims.every(positive));
const equal=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
const countOf=value=>{
 const match=String(value).match(/\b(\d+)\s*(?:Stück\b|[×x]\s*(?=\p{L}))/iu);
 return match?Number(match[1]):null;
};
const materialOf=value=>String(value).match(/\b(?:Fichte|Eiche|Buche|Birke|Kiefer|Ahorn|Nussbaum|Lärche|Esche|Bambus)(?:[- ](?:Leimholz|Massivholz|Sperrholz|Multiplex))?\b|\b(?:MDF|OSB|Multiplex|Spanplatte)\b/iu)?.[0]??'';
function evidenceFor(role,dims,history){
 return [...history].reverse().find(item=>{
  const answer=item.answer,question=item.question;
  if(related(role,answer)&&readTriples(answer).some(row=>equal(row,dims)))return true;
  if(!related(role,question))return false;
  const typed=readTriples(answer);
  if(typed.length===1)return equal(typed[0],dims);
  if(!affirmative.test(answer))return false;
  const excluded=answer.match(/\baußer\s+([^,.;]+)/iu)?.[1];
  return !(excluded&&related(role,excluded))&&readTriples(question).some(row=>equal(row,dims));
 });
}
function factRows(project,history){
 const facts=Array.isArray(project.analysis?.recognized)?project.analysis.recognized:[];
 const entries=facts.filter(value=>typeof value==='string').map(value=>{
  const index=value.indexOf(':');
  return index>0?{label:value.slice(0,index).trim(),text:value.slice(index+1).trim()}:null;
 }).filter(Boolean);
 const result=[];
 for(const current of entries){
  if(/^(?:Gesamt|Außen|Projekt|lichte\s)/iu.test(current.label))continue;
  const role=current.label.split(/\s+(?:vor der|vor dem|nach der|nach dem)\b/iu)[0];
  const dims=readTriples(current.text);
  if(dims.length!==1)continue;
  const evidence=evidenceFor(role,dims[0],history);
  if(!evidence)continue;
  const companions=entries.filter(entry=>related(role,entry.label));
  const sources=[current.text,...companions.map(entry=>entry.text),evidence.question,evidence.answer];
  const material=materialOf(role)||sources.map(materialOf).find(Boolean)||'';
  const qty=sources.map(countOf).find(value=>value!==null)??null;
  const [length_mm,width_mm,thickness_mm]=dims[0];
  result.push({part:role,qty,length_mm,width_mm,thickness_mm,material,
   direction_basis:/Faserrichtung|Leimholz|Massivholz/iu.test([material,...companions.map(entry=>entry.text)].join(' '))?'fiber':'unknown',
   evidence:evidence.index});
 }
 // A standalone dimensional statement by the user is authoritative without AI formatting.
 for(const item of history){
  for(const sentence of item.answer.split(/\n|;/u)){
   const match=[...sentence.matchAll(triple)];
   if(match.length!==1)continue;
   const first=match[0],prefix=sentence.slice(0,first.index).trim().replace(/[: ]+$/u,'');
   const name=prefix.replace(/^\d+\s*[×x]\s*/u,'');
   if(!/^[\p{L}][\p{L}\s-]{1,60}$/u.test(name)||words(name).length>5||
      /^(?:Gesamt|Außen|Projekt|lichte\s)/iu.test(name))continue;
   const previous=result.find(row=>fold(row.part)===fold(name));
   if(previous&&previous.evidence>=item.index)continue;
   const dims=first.slice(1).map(mm);
   if(!dims.every(positive))continue;
   result.push({part:previous?.part??name,qty:countOf(prefix)??previous?.qty??null,
    length_mm:dims[0],width_mm:dims[1],thickness_mm:dims[2],
    material:previous?.material??'',direction_basis:previous?.direction_basis??'unknown',evidence:item.index});
  }
 }
 return result;
}
export function confirmedTalkWork(project){
 const history=talkEvidence(project);
 const rows=factRows(project,history);
 const remembered=Array.isArray(project.confirmedTalkParts)?project.confirmedTalkParts:[];
 const parts=new Map();
 for(const row of [...remembered,...rows]){
  if(typeof row?.part!=='string'||!row.part.trim()||![row.length_mm,row.width_mm,row.thickness_mm].every(positive)||
     !Number.isInteger(row.evidence)||!history.some(item=>item.index===row.evidence))continue;
  const key=fold(row.part);
  if(!parts.has(key)||row.evidence>=parts.get(key).evidence)parts.set(key,row);
 }
 return {parts:[...parts.values()],history};
}
