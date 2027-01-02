import {requireDenominator} from './drawing-scales.mjs?v=massstabsreihe';
import {drawingBlock,extensionLine,materialDesignation,technicalLineStyles} from './drawing-lines.mjs';

import {confirmedTalkWork} from './confirmed-talk.mjs';
export {confirmedTalkWork};

const number='[0-9]+(?:[.,][0-9]+)?';
const rowPattern=new RegExp('^(.*?)[ \\t|:]+('+number+')\\s*[×x]\\s*('+number+')\\s*[×x]\\s*('+number+')(?:\\s*mm)?$','iu');
const decimal=value=>Number(String(value).replace(',','.'));
const valid=value=>Number.isFinite(value)&&value>0&&value<=100000;
const directionLabels={fiber:'Faserrichtung',middle_layer:'Mittellage',surface:'Decklage',neutral:'richtungsneutral',unknown:'offen'};
const directions=new Map(Object.entries(directionLabels).map(([key,label])=>[label.toLowerCase(),key]));
const envelope=/^(?:außenmaße?|gesamt(?:maß(?:e)?|höhe|breite|tiefe|länge|dicke)|projektmaße?|lichte (?:maße?|weite)|außenabmessungen)\b/iu;
const id=name=>name.normalize('NFC').trim().toLocaleLowerCase('de');
const format=value=>String(value).replace('.',',');
const escape=value=>String(value??'').replace(/[<>&"']/g,ch=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[ch]));
const short=(value,length)=>value.length>length?value.slice(0,length-1)+'…':value;

function parseRow(text,known={}){
 const [main,material='',direction='']=String(text).split('|').map(value=>value.trim());
 const match=main.match(rowPattern);
 if(!match)return null;
 const prefix=match[1].trim();
 const quantity=prefix.match(/^(\d+)\s*[×x]\s*(.+)$/iu);
 const part=(quantity?.[2]??prefix).trim();
 const dims=match.slice(2).map(decimal);
 const qty=quantity?Number(quantity[1]):known.quantity??null;
 if(!part||!dims.every(valid)||(qty!=null&&(!Number.isInteger(qty)||qty<1||qty>9999)))return null;
 const rawMaterial=material||known.material||'';
 const direction_basis=directions.get(direction.toLowerCase())??(directionLabels[known.direction_basis]?known.direction_basis:
  /(?:massivholz|leimholz)/iu.test(rawMaterial)?'fiber':'unknown');
 if(direction&&!directions.has(direction.toLowerCase()))return null;
 return {part,qty,length_mm:dims[0],width_mm:dims[1],thickness_mm:dims[2],material:rawMaterial,direction_basis};
}

function confirmedSketchRows(project){
 return (project.sketches||[]).filter(sketch=>sketch.confirmedAt).flatMap(sketch=>
  (sketch.analysis?.dimensions||[]).filter(dimension=>dimension.confidence==='certain'&&String(dimension.unit).toLowerCase()==='mm')
   .map(dimension=>{
    const row=parseRow(dimension.label,dimension);
    return row&&!envelope.test(row.part)&&row.length_mm===decimal(dimension.value)?row:null;
   }).filter(Boolean));
}

export function acceptsConfirmedParts(project){
 return !!project?.id&&!['assembly','construction','classicalCabinet','woodDrawing','woodDrawingDraft','woodDrawingChoosing'].some(key=>project[key])&&project.drawingEntry!=='construction';
}

export function confirmedPartModel(project){
 if(!acceptsConfirmedParts(project))return null;
 const sketchRows=confirmedSketchRows(project);
 const manual=typeof project.confirmedPartText==='string'?project.confirmedPartText:'';
 const manualRows=manual.split(/\r?\n/u).map(line=>parseRow(line)).filter(Boolean);
 const talkRows=confirmedTalkWork(project).parts;
 if(!sketchRows.length&&!manualRows.length&&!talkRows.length)return null;
 const manuallyConfirmed=new Set(manualRows.map(row=>id(row.part)));
 const rows=[...[...sketchRows,...talkRows].filter(row=>!manuallyConfirmed.has(id(row.part))),...manualRows];
 const parts=new Map(),notes=[];
 for(const row of rows){
  const key=id(row.part);
  if(!parts.has(key))parts.set(key,[]);
  const group=parts.get(key);
  if(!group.some(existing=>JSON.stringify(existing)===JSON.stringify(row)))group.push(row);
 }
 const cuts=[];
 for(const group of parts.values()){
  const first=group[0];
  const unique=key=>[...new Set(group.map(row=>row[key]).filter(value=>value!=null&&value!==''&&value!=='unknown'))];
  if(['length_mm','width_mm','thickness_mm','material','qty','direction_basis'].some(key=>unique(key).length>1)){
   notes.push(first.part+' · bestätigte Angaben widersprechen sich. Bitte die gültige Position unter „Bauteilmaße bestätigen“ festlegen.');
   continue;
  }
  const row={...first,...Object.fromEntries(['material','qty','direction_basis'].map(key=>[key,unique(key)[0]??first[key]]))};
  cuts.push({...row,qty:row.qty??'offen',material:materialDesignation(row.material)||'offen',
   note:'Bestätigtes Rohmaß. Bearbeitungen gesondert klären.'});
 }
 return {cuts,notes:[...notes,...(project.analysis?.unknown||[])]};
}

export function confirmedPartDraft(project){
 if(typeof project.confirmedPartText==='string')return project.confirmedPartText;
 const inputs=[project.knowledge,...(project.chat||[]).filter(message=>message.role==='user').map(message=>message.text)];
 const candidates=inputs.flatMap(value=>String(value??'').split(/\r?\n/u)).map(value=>value.replace(/^\s*[-•]\s+/u,'').trim())
  .filter(line=>{
   const row=parseRow(line);
   return row&&row.part.length<=70&&!envelope.test(row.part)&&!/[.?!]/u.test(row.part);
  });
 return [...new Set(candidates)].join('\n');
}

export function checkedPartText(value){
 const lines=String(value).split(/\r?\n/u).map(line=>line.trim()).filter(Boolean);
 const rows=lines.map(line=>parseRow(line));
 const bad=rows.indexOf(null);
 if(bad!==-1)throw Error('Zeile '+(bad+1)+' braucht einen Bauteilnamen und L × B × D in mm.');
 const keys=rows.map(row=>id(row.part));
 if(new Set(keys).size!==keys.length)throw Error('Gib unterschiedlichen Bauteilen eindeutige Namen. Gleiche Teile kannst du über die Stückzahl angeben.');
 return lines.join('\n');
}

const line=(x,y,u,v)=>'<line class="dim" x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"/>';
const text=(x,y,label,dim=false)=>'<text x="'+x+'" y="'+y+'"'+(dim?' class="measure"':'')+'>'+escape(label)+'</text>';
function partBlock(row,x,y){
 const scale=requireDenominator(Math.max(row.length_mm/102,row.width_mm/46));
 const w=row.length_mm/scale,h=row.width_mm/scale;
 const originX=x+20,originY=y+24;
 const x2=originX+w,y2=originY+h,dx=originX-8,dy=originY-6;
 const widthLine=extensionLine([originX,originY],[originX,dy])+extensionLine([x2,originY],[x2,dy])+line(originX,dy,x2,dy);
 const heightLine=extensionLine([originX,originY],[dx,originY])+extensionLine([originX,y2],[dx,y2])+line(dx,originY,dx,y2);
 const tick=(a,b)=>line(a-.7,b+.7,a+.7,b-.7);
 return drawingBlock('stock-'+Array.from(id(row.part),character=>character.codePointAt(0).toString(16)).join('-'),escape(short(row.part,45)),
  text(x,y,short(row.part,38)+' · Rohzuschnitt · M 1:'+scale)
   +text(x,y+6,(row.qty==='offen'?'Stückzahl offen':row.qty+' ×')+' · '+short(row.material,28)+' · D '+format(row.thickness_mm)+' · '+directionLabels[row.direction_basis])
   +'<rect class="visible-edge" x="'+originX+'" y="'+originY+'" width="'+w+'" height="'+h+'"/>'
   +widthLine+tick(originX,dy)+tick(x2,dy)+text(originX+1,dy-2,format(row.length_mm),true)
   +heightLine+tick(dx,originY)+tick(dx,y2)
   +'<text class="measure" transform="translate('+(dx-2)+' '+(originY+h/2)+') rotate(-90)" text-anchor="middle">'+escape(format(row.width_mm))+'</text>');
}

export function confirmedPartSheets(model){
 const pages=[];
 for(let i=0;i<model.cuts.length;i+=4){
  const pieces=model.cuts.slice(i,i+4);
  pages.push('<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">'
   +'<style>'+technicalLineStyles+'.dim{stroke:#181818;stroke-width:.25;fill:none}text{font:3.5px Arial,sans-serif}</style>'
   +'<rect class="visible-edge" x="6" y="6" width="285" height="198"/>'
   +pieces.map((piece,index)=>partBlock(piece,13+142*(index%2),34+84*Math.floor(index/2))).join('')+'</svg>');
 }
 return pages;
}
