import {arrowTip, drawingBlock, extensionLine, technicalLineStyles} from './drawing-lines.mjs';
import {classicFingerDivision} from './workshop-construction-rules.mjs';

const millimetres=value=>Number.isFinite(value)&&value>0;
const format=value=>String(Number(value.toFixed(2))).replace('.',',');
const normalize=text=>String(text??'').trim().normalize('NFC');
const escape=text=>String(text??'').replace(/[<>&"']/g,ch=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[ch]));
const combinedRodQuestion=/Bohrungsgröße und (?:die )?genaue Keilgeometrie für den Buchen-Rundstab/giu;
const separateRodQuestion='Bohrungsgröße für den Buchen-Rundstab';

export function ulmerHockerTalkState(project,analysis,reply){
 if(!ulmerHockerModel({...project,analysis})||!analysis.deferred?.some(item=>/keil/i.test(item.question||'')))return {analysis,reply};
 const separate=value=>String(value??'').replace(combinedRodQuestion,separateRodQuestion);
 return {
  analysis:{...analysis,unknown:(analysis.unknown||[]).map(separate),
   next_request:analysis.next_request?.type==='question'?{...analysis.next_request,prompt:separate(analysis.next_request.prompt)}:analysis.next_request},
  reply:typeof reply==='string'?separate(reply):reply
 };
}

const labels={
 width:'Gesamtbreite',height:'Gesamthöhe',depth:'Tiefe',thickness:'Plattenstärke',
 rodDiameter:'Stegdurchmesser',rodLength:'Steglänge',rodHeight:'Stegmitte über Boden',
 recessMargin:'Randmaß untere Aussparung',recessDepth:'Tiefe untere Aussparung'
};

function labelledValues(dimensions,label){
 return [...new Set(dimensions.filter(d=>normalize(d.label)===label&&
  d.confidence==='certain'&&d.unit==='mm'&&millimetres(d.value)).map(d=>d.value))];
}

function partDimensions(dimensions,name){
 const expression=new RegExp('^'+name+'\\s+(\\d+(?:[,.]\\d+)?)\\s*[×x]\\s*(\\d+(?:[,.]\\d+)?)\\s*[×x]\\s*(\\d+(?:[,.]\\d+)?)(?:\\s*mm)?$','iu');
 const rows=dimensions.filter(d=>d.confidence==='certain'&&d.unit==='mm')
  .map(d=>normalize(d.label).match(expression)).filter(Boolean)
  .map(match=>match.slice(1).map(text=>Number(text.replace(',','.')))).filter(row=>row.every(millimetres));
 const distinct=[...new Map(rows.map(row=>[row.join('x'),row])).values()];
 return distinct.length===1?distinct[0]:null;
}

export function ulmerHockerModel(project){
 if(project?.construction||project?.assembly||project?.woodDrawing||project?.woodDrawingDraft||
    project?.woodDrawingChoosing||project?.drawingEntry==='construction')return null;
 const sketches=(project?.sketches||[]).filter(s=>s.confirmedAt&&
  /^Ulmer[\s-]+Hocker\b/iu.test(normalize(s.analysis?.title)));
 if(!sketches.length)return null;

 const dimensions=sketches.flatMap(s=>s.analysis.dimensions||[]);
 const measurements=Object.fromEntries(Object.entries(labels).map(([key,label])=>{
  const values=labelledValues(dimensions,label);
  return [key,values.length===1?values[0]:null];
 }));
 const {width,height,depth,thickness,rodDiameter,rodLength:sourceRodLength,rodHeight,recessMargin,recessDepth}=measurements;
 const seat=partDimensions(dimensions,'Sitzplatte'),side=partDimensions(dimensions,'Seitenplatte');
 const batten=partDimensions(dimensions,'Buchenleiste');
 const facts=(project.analysis?.recognized||[]).map(normalize);
 const panelMaterial=facts.find(s=>/^Plattenmaterial:\s*.+/iu.test(s))?.replace(/^Plattenmaterial:\s*/iu,'');
 const notes=[];
 const configured=project.ulmerDetailDecisions||{};
 const rodFlush=configured.steg==='buendig'&&width>2*thickness;
 const rodLength=rodFlush?width:sourceRodLength;
 const recessInBatten=configured.aussparung==='buche'&&Boolean(batten);
 const rodOffset=Number(configured.stegachse);
 const rodDepth=rodDiameter>0&&Number.isFinite(rodOffset)&&rodOffset>=rodDiameter/2&&rodOffset<=depth-rodDiameter/2?rodOffset:null;
 const deferredKeil=(project.analysis?.deferred||[]).some(item=>/keil/i.test(item.question||''));
 const rodThrough=facts.some(text=>/rundsta[br].*(?:durch beide Seitenplatten|durchgehend)/iu.test(text));
 const openQuestionLabels=new Map((project.analysis?.unknown||[]).map(question=>[question,deferredKeil?question.replace(combinedRodQuestion,separateRodQuestion):question]));
 const fits=(row,parts)=>row&&parts.every((value,i)=>millimetres(value)&&row[i]===value);
 const measuredParts=Boolean(width>2*thickness&&height>thickness&&fits(seat,[width,depth,thickness])&&fits(side,[height,depth,thickness]));
 const recess=Boolean(recessMargin&&recessDepth&&depth>2*recessMargin&&height>recessDepth);
 const revisedEnvelope=Object.entries({Außenbreite:width,Außenhöhe:height,Tiefe:depth,Plattendicke:thickness}).some(([label,value])=>
  facts.some(text=>{
   const match=text.match(new RegExp('^(?:Fertige? )?'+label+'(?: vom Boden bis zur Oberkante der Sitzplatte)?:\\s*(\\d+(?:[.,]\\d+)?)\\s*mm','iu'));
   return match&&Number(match[1].replace(',','.'))!==value;
  }));
 const ready=measuredParts&&!revisedEnvelope;
 if(!ready)notes.push('Außenmaße und Plattenzuschnitte in den bestätigten Angaben stimmen nicht eindeutig überein. Bitte die Maßskizze abgleichen.');
 const cuts=ready?[[1,'Sitzplatte',seat,panelMaterial],[2,'Seitenplatte',side,panelMaterial],
  ...(recessInBatten?[[2,'Buchen-Nutleiste',batten,'Buche']]:[])].map(([qty,part,dims,material])=>({
  part,qty,length_mm:dims[0],width_mm:dims[1],thickness_mm:dims[2],material:material||'Werkstoff klären',
  direction_basis:'fiber',note:'Bestätigter Rohzuschnitt.'
 })):[];
 const fingerValues=labelledValues(dimensions,'Fingerzinken-Teilmaß');
 const fields=facts.map(text=>text.match(/(\p{L}+|\d+) gleiche Teilfelder zu je (\d+(?:[,.]\d+)?)\s*mm/iu)).find(Boolean);
 const division=['lower','upper'].includes(configured.zinken)?classicFingerDivision(depth,thickness,configured.zinken):null;
 const fingerReady=!!division;
 const boundaries=division?Array.from({length:division.count+1},(_,i)=>i===division.count?depth:i*division.step):[];
 if(fingerReady)notes.push('Fingerzinken · '+division.count+' gleiche Teilfelder à '+format(division.step)+' mm; Anriss von der Vorderkante.');
 else if(fingerValues.length)notes.push('Fingerzinken · Teilmaße der bestätigten Skizze '+fingerValues.map(format).join(' / ')+' mm.');
 if(fields&&!fingerReady)notes.push('Fingerzinken · Werkstatt-Talk '+fields[1]+' gleiche Felder à '+fields[2]+' mm. Gültige Einteilung und Randfelder abgleichen.');
 else if(!fingerValues.length&&!fingerReady){
  const division=classicFingerDivision(depth,thickness);
  notes.push(division?'Fingerzinken · klassischer Vorschlag '+division.count+' Teilfelder à '+format(division.step)+' mm. Randfelder offen.':'Fingerzinken · vollständige Einteilung und Randfelder offen.');
 }
 const clearWidth=width&&thickness?width-2*thickness:null;
 if(!rodFlush&&rodLength&&clearWidth>0&&rodThrough&&rodLength<width){
  notes.push('Rundsteg · '+format(rodLength)+' mm Länge bei '+format(clearWidth)+' mm lichter Weite. Durch beide Seiten bis außen wären '+format(width)+' mm erforderlich. Einbindetiefe und Ausführung klären.');
 }
 if(rodDiameter&&rodHeight)notes.push('Rundsteg · Ø '+format(rodDiameter)+' mm, Achse '+format(rodHeight)+' mm über Boden.'
  +(rodDepth===null?' Tiefenlage offen.':' Achse '+format(rodDepth)+' mm ab Vorderkante.')+' Bohrungsmaß klären.');
 if(rodFlush)notes.push('Rundsteg · außen bündiger Durchgang bestätigt, Gesamtlänge '+format(rodLength)+' mm.');
 if(deferredKeil)notes.push('Keilgeometrie · zur späteren Klärung vorgemerkt.');
 if(batten)notes.push('2 Buchenleisten · '+batten.map(format).join(' × ')+' mm.'
  +(recessInBatten?' Mittige Aussparung in der Leistenunterkante.':' Einbaulage zur mittigen Aussparung abgleichen.'));
 if(recess)notes.push('Seitenprofil laut Skizze · Aussparung '+format(recessDepth)+' mm, je '+format(recessMargin)+' mm Rand.');
 return {width,height,depth,thickness,rodDiameter,rodLength,rodHeight,clearWidth,batten,fingerValues,
  fields:fields?.slice(1),recessDepth,recessMargin,recess,recessInBatten,ready,cuts,notes,openQuestionLabels,
  rodFlush,rodDepth,fingerReady,boundaries,division};
}

const line=(x,y,u,v,cls='visible-edge')=>'<line class="'+cls+'" x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"/>';
const rect=(x,y,w,h,cls='visible-edge')=>'<rect class="'+cls+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
const text=(x,y,content,options={})=>'<text x="'+x+'" y="'+y+'" text-anchor="'+(options.anchor||'start')+'"'+
 (options.dimension?' class="measure"':'')+'>'+escape(content)+'</text>';
function horizontal(x1,x2,partY,y,value){
 return extensionLine([x1,partY],[x1,y])+extensionLine([x2,partY],[x2,y])+line(x1,y,x2,y,'dim')
  +arrowTip([x1,y],[x2,y])+arrowTip([x2,y],[x1,y])+text((x1+x2)/2,y-2,format(value),{anchor:'middle',dimension:true});
}
function vertical(y1,y2,partX,x,value){
 return extensionLine([partX,y1],[x,y1])+extensionLine([partX,y2],[x,y2])+line(x,y1,x,y2,'dim')
  +arrowTip([x,y1],[x,y2])+arrowTip([x,y2],[x,y1])+text(x-3,(y1+y2)/2,format(value),{anchor:'end',dimension:true});
}

export function ulmerHockerSheet(model,title){
 if(!model.ready)return null;
 const {width,height,depth,thickness,recess,recessMargin,recessDepth}=model;
 const span=Math.max(width,depth,height);
 const scale=[5,10,20,50,100].find(factor=>span/factor<=102);
 if(!scale)return null;
 const w=width/scale,d=depth/scale,h=height/scale,t=thickness/scale;
 const a=32,b=131,y=50,bottom=y+h;
 const opening=recess?recessDepth/scale:0,margin=recess?recessMargin/scale:0;
 const sideContour=recess?'<path class="visible-edge" d="M '+b+' '+y+' L '+(b+d)+' '+y+
  ' L '+(b+d)+' '+bottom+' L '+(b+d-margin)+' '+bottom+' L '+(b+d-margin)+' '+(bottom-opening)+
  ' L '+(b+margin)+' '+(bottom-opening)+' L '+(b+margin)+' '+bottom+' L '+b+' '+bottom+' Z"/>'
  :rect(b,y,d,h);
 const rodAxis=model.rodHeight?bottom-model.rodHeight/scale:null;
 const r=model.rodDiameter?model.rodDiameter/scale/2:null;
 const rodDrawn=rodAxis!==null&&r&&model.rodFlush;
 const rodFront=rodDrawn?
  line(a+t,rodAxis-r,a+w-t,rodAxis-r)+line(a+t,rodAxis+r,a+w-t,rodAxis+r)
  +line(a-2,rodAxis,a+w+2,rodAxis,'axis')
  +vertical(rodAxis,bottom,a+t,60,model.rodHeight):'';
 const rodSide=rodDrawn&&model.rodDepth!==null?
  '<circle class="visible-edge" cx="'+(b+d-model.rodDepth/scale)+'" cy="'+rodAxis+'" r="'+r+'"/>'
  +horizontal(b+d-model.rodDepth/scale,b+d,rodAxis,rodAxis+11,model.rodDepth):'';
 const front=rect(a,y,w,t)+line(a,y+t,a,bottom)+line(a,bottom,a+t,bottom)+line(a+t,bottom,a+t,y+t)
  +line(a+w,y+t,a+w,bottom)+line(a+w,bottom,a+w-t,bottom)+line(a+w-t,bottom,a+w-t,y+t)+rodFront
  +(model.recessInBatten?line(a,bottom-model.batten[1]/scale,a+t,bottom-model.batten[1]/scale)
   +line(a+w-t,bottom-model.batten[1]/scale,a+w,bottom-model.batten[1]/scale):'');
 const battenJoint=model.recessInBatten?line(b,bottom-model.batten[1]/scale,b+d,bottom-model.batten[1]/scale):'';
 const sideJoint=model.fingerReady?model.boundaries.slice(0,-1).map((edge,i)=>{
  const left=b+d-model.boundaries[i+1]/scale,right=b+d-edge/scale;
  return (i%2===0?line(left,y+t,right,y+t):'')+(i>0?line(right,y,right,y+t):'');
 }).join(''):line(b,y+t,b+d,y+t,'hidden-edge');
 const pageTitle=escape(Array.from(String(title||'Ulmer Hocker')).slice(0,65).join(''));
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Ulmer Hocker · A4-Planungszeichnung">'
  +'<style>'+technicalLineStyles+'.dim{stroke:#181818;stroke-width:.25;fill:none}text{font:3.5px Arial,sans-serif;fill:#181818}.header{font-weight:bold;font-size:5px}</style>'
  +rect(6,6,285,198)+line(6,25,291,25,'dim')
  +'<g data-project-sheet-header=""><text class="header" x="12" y="15">'+pageTitle+'</text>'+text(284,15,'1/1',{anchor:'end'})
  +text(12,21,'Planungszeichnung · Maße in mm · Bearbeitungen offen')+'</g>'
  +drawingBlock('ulmer-front','Vorderansicht',text(a,33,'Vorderansicht · M 1:'+scale)+front
   +horizontal(a,a+w,y,43,width)+vertical(y,bottom,a,19,height))
  +drawingBlock('ulmer-side','Seitenansicht von rechts',text(b,33,'Ansicht von rechts · M 1:'+scale)+text(b+d+7,51,'Vorderseite rechts')+sideContour
   +sideJoint+battenJoint+rodSide+horizontal(b,b+d,y,43,depth))
  +drawingBlock('ulmer-stock','Bestätigte Plattenzuschnitte',text(12,165,'Bestätigte Rohzuschnitte · L × B × D · L in Faserrichtung')
   +model.cuts.map((row,i)=>text(12,173+i*6,row.qty+' × '+row.part+' · '+
    [row.length_mm,row.width_mm,row.thickness_mm].map(format).join(' × ')+' · '+row.material)).join('')
   +text(12,190,recess?'Aussparung laut Skizze '+format(recessDepth)+' mm · Rand beidseits '+format(recessMargin)+' mm':'Aussparung und Randmaße offen.'))
  +drawingBlock('ulmer-open','Offene Bearbeitungen',text(158,165,'Offene Bearbeitungen · Bezugswerte aus dem Projekt')
   +text(158,173,model.fingerReady?'Fingerzinken · '+model.division.count+' Felder à '+format(model.division.step)+' · Anrissblatt':model.fingerValues.length?'Fingerzinken · Skizze '+model.fingerValues.map(format).join(' / ')+' mm'+
    (model.fields?' · Talk '+model.fields[1]+' mm je Feld':''):'Fingerzinkenteilung offen.')
   +text(158,179,model.rodDiameter&&model.rodLength&&model.rodHeight?
    'Rundsteg · Ø '+format(model.rodDiameter)+' · L '+format(model.rodLength)+' · Achshöhe '+format(model.rodHeight):'Rundsteg · Einbaumaße abgleichen.')
   +text(158,185,model.batten?'2 × Buchenleiste · '+model.batten.map(format).join(' × ')+(model.recessInBatten?' · Aussparung in Leiste':' · Einbau offen'):'Buchenleisten · Maße und Einbau abgleichen.')
   +text(158,191,'Ausführung vor der Bearbeitung klären.'))
  +'</svg>';
}

export function ulmerHockerSheets(model,title){
 const overview=ulmerHockerSheet(model,title);
 if(!overview)return [];
 if(!model.fingerReady)return [overview];
 const scale=[2,5,10,20,50,100].find(factor=>model.depth/factor<=212);
 if(!scale)return [overview];
 const origin=37,baseline=75,height=model.thickness/scale;
 const row=(top,seat)=>{
  const left=model.boundaries.map(value=>origin+value/scale);
  const reachesEnd=seat;
  let profile=line(origin,top+(reachesEnd?0:height),origin,top+height*2);
  for(let i=0;i<left.length-1;i++){
   const filled=(i%2===0)===seat;
   profile+=line(left[i],top+(filled?0:height),left[i+1],top+(filled?0:height));
   if(i>0)profile+=line(left[i],top,left[i],top+height);
  }
  profile+=line(left.at(-1),top+(reachesEnd?0:height),left.at(-1),top+height*2)+line(origin,top+height*2,left.at(-1),top+height*2);
  return profile;
 };
 const columns=model.boundaries.map((value,i)=>{
  const x=14+(i%11)*24,y=153+Math.floor(i/11)*10;
  return text(x,y,(i===0?'Bez.':String(i))+'   '+format(value));
 }).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">'
  +'<style>'+technicalLineStyles+'.dim{stroke:#181818;stroke-width:.25;fill:none}text{font:3.5px Arial,sans-serif}</style>'
  +rect(6,6,285,198)+line(6,25,291,25,'dim')
  +drawingBlock('ulmer-zinken','Fingerzinken und Anrissmaße',
   text(14,35,'Fingerzinken an beiden Ecken · M 1:'+scale)
   +text(14,42,'Vor-Teiler '+format(model.depth/model.thickness)+' · '+model.division.count+' gleich breite Teilfelder à '+format(model.division.step)+' · Lücken der Seitenplatte an beiden Enden')
   +horizontal(origin,origin+model.depth/scale,baseline,58,model.depth)
   +text(14,69,'Sitzplatte')+row(baseline,true)
   +text(14,105,'Seitenplatte')+row(111,false)
   +text(14,139,'Anriss ab der Vorderkante · alle Übergänge in mm')+columns)
  +'</svg>';
 return [overview,svg];
}
