import {arrowTip, drawingBlock, extensionLine, technicalLineStyles} from './drawing-lines.mjs';
import {confirmedTalkWork} from './confirmed-talk.mjs';
import {classicFingerDivision} from './workshop-construction-rules.mjs';

const millimetres=value=>Number.isFinite(value)&&value>0;
const format=value=>String(Number(value.toFixed(2))).replace('.',',');
const normalize=text=>String(text??'').trim().normalize('NFC');
const escape=text=>String(text??'').replace(/[<>&"']/g,ch=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[ch]));
const combinedRodQuestion=/Bohrungsgröße und (?:die )?genaue Keilgeometrie für den Buchen-Rundstab/giu;
const separateRodQuestion='Bohrungsgröße für den Buchen-Rundstab';

export function ulmerHockerTalkState(project,analysis,reply){
 const model=ulmerHockerModel({...project,analysis});
 if(!model)return {analysis,reply};
 const deferred=analysis.deferred?.some(item=>/keil/i.test(item.question||''));
 const separate=value=>deferred?String(value??'').replace(combinedRodQuestion,separateRodQuestion):value;
 const wrongDivision=/(?:\b5\b|fünf) (?:gleiche )?(?:Zinken|Teilungen|Teilfelder)|47\s*mm.*33\s*mm|33\s*mm.*47\s*mm/iu;
 const hasWrongDivision=model.classicFromTalk&&typeof reply==='string'&&reply.split('\n').some(line=>wrongDivision.test(line));
 const recognized=model.classicFromTalk?(analysis.recognized||[]).filter(line=>!(/zinken|teilung/iu.test(line)&&wrongDivision.test(line))):analysis.recognized;
 const updatedReply=hasWrongDivision?
  (model.division?'Die bestätigte klassische Einteilung mit '+model.division.count+' Teilfeldern bleibt erhalten.':
   'Die klassische Zinkenteilung ist vorgemerkt. Wähle die nächstkleinere oder nächstgrößere ungerade Teilzahl in der Werkzeichnung unter „Ausführung festlegen“.'):
  (typeof reply==='string'?separate(reply):reply);
 return {
  analysis:{...analysis,recognized,unknown:(analysis.unknown||[]).map(separate),
   next_request:analysis.next_request?.type==='question'?{...analysis.next_request,prompt:separate(analysis.next_request.prompt)}:analysis.next_request},
  reply:updatedReply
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

function talkReference(project){
 const user=(project.chat||[]).filter(entry=>entry.role==='user').map(entry=>normalize(entry.text));
 const accepted=user.map(text=>text.match(/Deine Antwort:\s*(?:die )?Maße (?:von|aus) Bild\s*(\d+)\s*$/iu)).filter(Boolean);
 const indices=[...new Set(accepted.map(match=>Number(match[1])-1))];
 if(indices.length!==1||!/^Skizze:/iu.test(project.photos?.[indices[0]]?.name||''))return null;
 const facts=(project.analysis?.recognized||[]).map(normalize);
 const capture=pattern=>{
  const values=facts.map(text=>text.match(pattern)?.slice(1)).filter(Boolean);
  return new Map(values.map(value=>[JSON.stringify(value),value])).size===1?values[0]:null;
 };
 const mm=text=>Number(String(text).replace(',','.'));
 const seat=capture(/^Sitz(?:fläche|platte):\s*([\d.,]+)\s*×\s*([\d.,]+)\s*×\s*([\d.,]+)\s*mm\s*,\s*1 Stück\.?$/iu)?.map(mm);
 const side=capture(/^Seiten(?:teile|platten):\s*([\d.,]+)\s*×\s*([\d.,]+)\s*×\s*([\d.,]+)\s*mm\s*,\s*2 Stück\.?$/iu)?.map(mm);
 if(!seat||!side||!facts.some(text=>/sichtbaren,? durchgehenden Zinken/iu.test(text)))return null;
 const rod=capture(/^(?:Querstrebe|Rundsteg):\s*Rundstab\s*Ø\s*([\d.,]+)\s*mm\s*×\s*([\d.,]+)\s*mm/iu)?.map(mm);
 const confirmedRod=rod?.every(millimetres)&&
  user.some(text=>/durch beide Seitenteile durchgehen[\s\S]*Deine Antwort:\s*durchgehend und außen bündig\.?$/iu.test(text))&&
  user.some(text=>/Querstrebe[\s\S]*Deine Antwort:\s*([\d.,]+)\s*mm\.?$/iu.test(text)&&
   mm(text.match(/Deine Antwort:\s*([\d.,]+)\s*mm\.?$/iu)[1])===rod[1]);
 const rodHeight=capture(/^Bohrungsmitte der Querstrebe:\s*([\d.,]+)\s*mm über dem Boden\.?$/iu)?.map(mm)[0];
 const heightConfirmed=rodHeight&&user.some(text=>{
  const answer=text.match(/(?:Mitte der Querstrebenbohrung|Bohrlochmitte)[\s\S]*Deine Antwort:\s*([\d.,]+)(?:\s*mm)?\s*(?:bis Bohrlochmitte)?\.?$/iu);
  return answer&&mm(answer[1])===rodHeight;
 });
 const margin=capture(/^Untere Fußaussparungen beginnen beidseitig ([\d.,]+)\s*mm von der Außenkante\.?$/iu)?.map(mm)[0];
 const clearance=capture(/^Aussparungstiefe:\s*(?:etwa|ca\.)\s*([\d.,]+)\s*mm\.?$/iu)?.map(mm)[0];
 const radius=capture(/^Rundung an den Übergängen der unteren Fußaussparungen:\s*Radius ([\d.,]+)\s*mm\.?$/iu)?.map(mm)[0];
 const classic=user.some(text=>/Deine Antwort:\s*(?:die )?Zinken nach hinterlegter Regel einteilen\.?$/iu.test(text));
 return {seat,side,rodDiameter:confirmedRod?rod[0]:null,rodLength:confirmedRod?rod[1]:null,
  rodHeight:heightConfirmed?rodHeight:null,through:!!confirmedRod,margin,clearance,radius,classic};
}

function confirmedHocker(project){
 const {parts,history}=confirmedTalkWork(project);
 const records=project.analysis?.recognized??[];
 const row=pattern=>parts.find(part=>pattern.test(part.part));
 const seatRow=row(/^Sitz(?:fläche|platte)$/iu),sideRow=row(/^Seiten(?:teile|platten?)$/iu);
 if(!seatRow||!sideRow)return null;
 const battenRow=row(/^(?:Buchen[- ]?)?(?:Fuß|Nut)leisten?$/iu);
 const measures=part=>part?[part.length_mm,part.width_mm,part.thickness_mm]:null;
 const seat=measures(seatRow),side=measures(sideRow),batten=measures(battenRow);
 const choice=pattern=>[...history].reverse().map(entry=>entry.answer.match(pattern)).find(Boolean);
 const fact=pattern=>records.map(record=>String(record).match(pattern)).find(Boolean);
 const count=Number(choice(/\b(\d+)\s*(?:er[- ]Zinkenteilung|Teilfelder)\s*(?:bleib|bestätig|übernehm|verwenden|verwende|$)/iu)?.[1]);
 const bottomBatten=batten&&history.some(entry=>/von der Länge abgezogen/iu.test(entry.answer))&&
  history.some(entry=>/nur für die Seitenteile/iu.test(entry.answer))&&
  history.some(entry=>/nur ein Maß vor der unteren Ausklinkung beziehungsweise Fußleiste/iu.test(entry.answer));
 const rod=fact(/^(?:Buchen-)?Rundsteg:.*Ø\s*([\d.,]+)\s*(?:mm)?\s*×\s*([\d.,]+)\s*mm/iu);
 const rodLength=Number(choice(/(?:Rundsta[br]|Rundsteg).*?([\d.,]+)\s*mm\s*lang/iu)?.[1]?.replace(',','.'));
 const rodConfirmed=rod&&rodLength===Number(rod[2].replace(',','.'))&&history.some(entry=>/durchgebohrt.*außen bündig/iu.test(entry.answer));
 const bore=choice(/Bohrung mittig.*?(?:Mitte Bohrung|Bohrlochmitte)(.*?)\s*([\d.,]+)\s*mm([^.!?]*)/iu);
 const boreFromStand=bore&&/(?:Standfläche|\bBoden\b)/iu.test(bore[1]+bore[3]);
 const margin=fact(/Untere Ausklinkung:\s*([\d.,]+)\s*mm Randabstand/iu);
 const cut=fact(/Untere Ausklinkung:\s*([\d.,]+)\s*mm Tiefe/iu);
 const value=match=>match?Number(match[1].replace(',','.')):null;
 const showJoint=history.some(entry=>/(?:kommt|beginnt|anfang|rand).*(?:zinken|lücke|zwischenraum)/iu.test(entry.answer));
 return {seat,side,batten,material:sideRow.material||seatRow.material,
  bottomBatten:!!bottomBatten,height:side[0]+(bottomBatten?batten[1]:0),
  rodDiameter:rodConfirmed?value(rod):null,rodLength:rodConfirmed?rodLength:null,through:!!rodConfirmed,
  rodHeight:bore?Number(bore[2].replace(',','.')):null,rodDepth:bore?seat[1]/2:null,axisFromSide:!!bore&&!boreFromStand,
  count:Number.isInteger(count)?count:null,classic:Number.isInteger(count),showJoint,
  margin:value(margin),clearance:value(cut),radius:null,source:'confirmed-talk'};
}

export function ulmerHockerModel(project){
 if(project?.construction||project?.assembly||project?.woodDrawing||project?.woodDrawingDraft||
    project?.woodDrawingChoosing||project?.drawingEntry==='construction')return null;
 const sketches=(project?.sketches||[]).filter(s=>s.confirmedAt&&
  /^Ulmer[\s-]+Hocker\b/iu.test(normalize(s.analysis?.title)));
 const named=[project.title,project.customTitle,project.analysis?.object,project.knowledge].some(value=>/^Ulmer[\s-]+Hocker\b/iu.test(normalize(value)));
 const reference=!sketches.length&&named?(confirmedHocker(project)??talkReference(project)):null;
 if(!sketches.length&&!reference)return null;

 const dimensions=sketches.flatMap(s=>s.analysis.dimensions||[]);
 const measurements=Object.fromEntries(Object.entries(labels).map(([key,label])=>{
  const values=labelledValues(dimensions,label);
  return [key,values.length===1?values[0]:null];
 }));
 const seat=reference?.seat??partDimensions(dimensions,'Sitzplatte');
 const side=reference?.side??partDimensions(dimensions,'Seitenplatte');
 const {width,height,depth,thickness,rodDiameter,rodLength:sourceRodLength,rodHeight,recessMargin,recessDepth}=reference?
  {width:seat[0],height:reference.height??side[0],depth:seat[1],thickness:seat[2],rodDiameter:reference.rodDiameter,
   rodLength:reference.rodLength,rodHeight:reference.rodHeight,recessMargin:reference.margin,recessDepth:null}:measurements;
 const batten=reference?.batten??partDimensions(dimensions,'Buchenleiste');
 const rodStandHeight=rodHeight?rodHeight+(reference?.axisFromSide&&reference.bottomBatten?batten[1]:0):null;
 const facts=(project.analysis?.recognized||[]).map(normalize);
 const panelMaterial=reference?.material||facts.find(s=>/^(?:Plattenmaterial|Material):\s*.+/iu.test(s))?.replace(/^(?:Plattenmaterial|Material):\s*/iu,'').replace(/\.$/u,'');
 const notes=[];
 const configured=project.ulmerDetailDecisions||{};
 const rodFlush=(configured.steg==='buendig'||(reference?.through&&sourceRodLength===width))&&width>2*thickness;
 const rodLength=rodFlush?width:sourceRodLength;
 const recessInBatten=configured.aussparung==='buche'&&Boolean(batten);
 const rodOffset=reference?.rodDepth??(configured.stegachse==null||configured.stegachse===''?NaN:Number(configured.stegachse));
 const rodDepth=rodDiameter>0&&Number.isFinite(rodOffset)&&rodOffset>=rodDiameter/2&&rodOffset<=depth-rodDiameter/2?rodOffset:null;
 const deferredKeil=(project.analysis?.deferred||[]).some(item=>/keil/i.test(item.question||''));
 const rodThrough=facts.some(text=>/rundsta[br].*(?:durch beide Seitenplatten|durchgehend)/iu.test(text));
 const openQuestionLabels=new Map((project.analysis?.unknown||[]).map(question=>[question,deferredKeil?question.replace(combinedRodQuestion,separateRodQuestion):question]));
 const fits=(row,parts)=>row&&parts.every((value,i)=>millimetres(value)&&row[i]===value);
 const measuredParts=Boolean(width>2*thickness&&height>thickness&&fits(seat,[width,depth,thickness])&&fits(side,[height-(reference?.bottomBatten?batten[1]:0),depth,thickness]));
 const recess=Boolean(recessMargin&&recessDepth&&depth>2*recessMargin&&height>recessDepth);
 const revisedEnvelope=Object.entries({Außenbreite:width,Außenhöhe:height,Tiefe:depth,Plattendicke:thickness}).some(([label,value])=>
  facts.some(text=>{
   const match=text.match(new RegExp('^(?:Fertige? )?'+label+'(?: vom Boden bis zur Oberkante der Sitzplatte)?:\\s*(\\d+(?:[.,]\\d+)?)\\s*mm','iu'));
   return match&&Number(match[1].replace(',','.'))!==value;
  }));
 const ready=measuredParts&&!revisedEnvelope;
 if(!ready)notes.push('Außenmaße und Plattenzuschnitte in den bestätigten Angaben stimmen nicht eindeutig überein. Bitte die Maßskizze abgleichen.');
 const cuts=ready?[[1,'Sitzplatte',seat,panelMaterial],[2,'Seitenplatte',side,panelMaterial],
  ...((recessInBatten||reference?.bottomBatten)?[[2,'Buchen-Nutleiste',batten,'Buche']]:[])].map(([qty,part,dims,material])=>({
  part,qty,length_mm:dims[0],width_mm:dims[1],thickness_mm:dims[2],material:material||'Werkstoff klären',
  direction_basis:'fiber',note:'Bestätigter Rohzuschnitt.'
 })):[];
 const fingerValues=labelledValues(dimensions,'Fingerzinken-Teilmaß');
 const fields=reference?.classic?null:facts.map(text=>text.match(/(\p{L}+|\d+) gleiche Teilfelder zu je (\d+(?:[,.]\d+)?)\s*mm/iu)).find(Boolean);
 const chosen=['lower','upper'].map(direction=>classicFingerDivision(depth,thickness,direction))
  .find(item=>item&&item.count===reference?.count);
 const division=chosen??(['lower','upper'].includes(configured.zinken)?classicFingerDivision(depth,thickness,configured.zinken):null);
 const fingerReady=!!division;
 const boundaries=division?Array.from({length:division.count+1},(_,i)=>i===division.count?depth:i*division.step):[];
 if(fingerReady)notes.push('Fingerzinken · '+division.count+' gleiche Teilfelder à '+format(division.step)+' mm; Anriss von der Vorderkante.'
  +(reference?.source==='confirmed-talk'&&!reference.showJoint?' Randbelegung und Gegenstück offen.':''));
 else if(fingerValues.length)notes.push('Fingerzinken · Teilmaße der bestätigten Skizze '+fingerValues.map(format).join(' / ')+' mm.');
 if(fields&&!fingerReady)notes.push('Fingerzinken · Werkstatt-Talk '+fields[1]+' gleiche Felder à '+fields[2]+' mm. Gültige Einteilung und Randfelder abgleichen.');
 else if(!fingerValues.length&&!fingerReady){
  const division=classicFingerDivision(depth,thickness);
  const upper=classicFingerDivision(depth,thickness,'upper');
  notes.push(reference?.classic&&division&&upper?
   'Fingerzinken · klassische Regel bestätigt. Bitte '+division.count+' oder '+upper.count+' Teilfelder unter „Ausführung festlegen“ wählen.'+
    ' Die freie 47/33-mm-Aufteilung ist fachlich nicht übernommen.':
    (division?'Fingerzinken · klassischer Vorschlag '+division.count+' Teilfelder à '+format(division.step)+' mm. Randfelder offen.':'Fingerzinken · vollständige Einteilung und Randfelder offen.'));
 }
 const clearWidth=width&&thickness?width-2*thickness:null;
 if(!rodFlush&&rodLength&&clearWidth>0&&rodThrough&&rodLength<width){
  notes.push('Rundsteg · '+format(rodLength)+' mm Länge bei '+format(clearWidth)+' mm lichter Weite. Durch beide Seiten bis außen wären '+format(width)+' mm erforderlich. Einbindetiefe und Ausführung klären.');
 }
 if(rodDiameter&&rodStandHeight)notes.push('Rundsteg · Ø '+format(rodDiameter)+' mm, Achse '+format(rodStandHeight)+' mm über der Standfläche.'
  +(rodDepth===null?' Tiefenlage offen.':' Achse '+format(rodDepth)+' mm ab Vorderkante.')+' Bohrungsmaß klären.');
 if(rodFlush)notes.push('Rundsteg · außen bündiger Durchgang bestätigt, Gesamtlänge '+format(rodLength)+' mm.');
 if(deferredKeil)notes.push('Keilgeometrie · zur späteren Klärung vorgemerkt.');
 if(batten)notes.push('2 Buchenleisten · '+batten.map(format).join(' × ')+' mm.'
  +(recessInBatten?' Mittige Aussparung in der Leistenunterkante.':' Anschlussprofil und Zuordnung der Aussparung abgleichen.'));
 if(recess)notes.push('Seitenprofil laut Skizze · Aussparung '+format(recessDepth)+' mm, je '+format(recessMargin)+' mm Rand.');
 if(reference&&(millimetres(reference.margin)||millimetres(reference.clearance)||millimetres(reference.radius))){
  const details=[millimetres(reference.margin)?'je '+format(reference.margin)+' mm Rand':'',
   reference.source==='confirmed-talk'&&millimetres(reference.margin)?format(depth-2*reference.margin)+' mm lichte Breite':'',
   millimetres(reference.clearance)?(reference.source==='confirmed-talk'?'':'ca. ')+format(reference.clearance)+' mm Tiefe':'',
   millimetres(reference.radius)?'Übergang R'+format(reference.radius):''].filter(Boolean).join(' · ');
  notes.push('Fußaussparung · '+details+(reference.source==='confirmed-talk'?'. Lage im Nutleistenanschluss und Übergang offen.':'. Die genaue Tiefe und der Verlauf des Übergangs sind offen.'));
 }
 return {width,height,depth,thickness,rodDiameter,rodLength,rodHeight,rodStandHeight,clearWidth,batten,fingerValues,
  fields:fields?.slice(1),recessDepth,recessMargin,recess,recessInBatten,ready,cuts,notes,openQuestionLabels,
  rodFlush,rodDepth,fingerReady,boundaries,division,footProfileOpen:!!reference&&millimetres(reference.margin),
  nominalRecess:reference?.clearance,footRadius:reference?.radius,classicFromTalk:!!reference?.classic,
  axisFromSide:!!reference?.axisFromSide,bottomBatten:!!reference?.bottomBatten,jointEndsOpen:reference?.source==='confirmed-talk'&&!reference.showJoint};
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
  :model.footProfileOpen&&recessMargin*2<depth?
   line(b+recessMargin/scale,bottom,b,bottom)+line(b,bottom,b,y)+line(b,y,b+d,y)
    +line(b+d,y,b+d,bottom)+line(b+d,bottom,b+d-recessMargin/scale,bottom)
   :rect(b,y,d,h);
 const rodAxis=model.rodStandHeight?bottom-model.rodStandHeight/scale:null;
 const r=model.rodDiameter?model.rodDiameter/scale/2:null;
 const rodDrawn=rodAxis!==null&&r&&model.rodFlush;
 const rodFront=rodDrawn?
  line(a+t,rodAxis-r,a+w-t,rodAxis-r)+line(a+t,rodAxis+r,a+w-t,rodAxis+r)
  +line(a-2,rodAxis,a+w+2,rodAxis,'axis')
  +vertical(rodAxis,bottom,a+t,60,model.rodStandHeight):'';
 const rodSide=rodDrawn&&model.rodDepth!==null?
  '<circle class="visible-edge" cx="'+(b+d-model.rodDepth/scale)+'" cy="'+rodAxis+'" r="'+r+'"/>'
  +horizontal(b+d-model.rodDepth/scale,b+d,rodAxis,rodAxis+11,model.rodDepth):'';
 const front=rect(a,y,w,t)+line(a,y+t,a,bottom)+line(a,bottom,a+t,bottom)+line(a+t,bottom,a+t,y+t)
  +line(a+w,y+t,a+w,bottom)+line(a+w,bottom,a+w-t,bottom)+line(a+w-t,bottom,a+w-t,y+t)+rodFront
  +((model.recessInBatten||model.bottomBatten)?line(a,bottom-model.batten[1]/scale,a+t,bottom-model.batten[1]/scale)
   +line(a+w-t,bottom-model.batten[1]/scale,a+w,bottom-model.batten[1]/scale):'');
 const battenJoint=(model.recessInBatten||model.bottomBatten)?line(b,bottom-model.batten[1]/scale,b+d,bottom-model.batten[1]/scale):'';
 const sideJoint=model.fingerReady&&!model.jointEndsOpen?model.boundaries.slice(0,-1).map((edge,i)=>{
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
   +text(12,190,recess?'Aussparung laut Skizze '+format(recessDepth)+' mm · Rand beidseits '+format(recessMargin)+' mm':
    (model.footProfileOpen?'Aussparung · Rand je '+format(recessMargin)+(model.axisFromSide?' · Breite '+format(depth-2*recessMargin):'')+(model.nominalRecess?' · Tiefe '+(model.axisFromSide?'':'ca. ')+format(model.nominalRecess):'')+
     (model.footRadius?' · R'+format(model.footRadius):'')+' · Kontur offen':'Aussparung und Randmaße offen.')))
  +drawingBlock('ulmer-open','Offene Bearbeitungen',text(158,165,'Offene Bearbeitungen · Bezugswerte aus dem Projekt')
   +text(158,173,model.fingerReady?'Fingerzinken · '+model.division.count+' Felder à '+format(model.division.step)+' · Anrissblatt':model.fingerValues.length?'Fingerzinken · Skizze '+model.fingerValues.map(format).join(' / ')+' mm'+
    (model.fields?' · Talk '+model.fields[1]+' mm je Feld':''):'Fingerzinkenteilung offen.')
   +text(158,179,model.rodDiameter&&model.rodLength&&model.rodStandHeight?
    'Rundsteg · Ø '+format(model.rodDiameter)+' · L '+format(model.rodLength)+' · Achse '+format(model.rodStandHeight):'Rundsteg · Einbaumaße abgleichen.')
   +(model.batten?text(158,185,'2 × Buchenleiste · '+model.batten.map(format).join(' × ')+(model.recessInBatten?' · Aussparung in Leiste':' · Einbau offen')):'')
   +text(158,model.batten?191:185,model.rodStandHeight?'Achshöhe ab Standfläche.':'Ausführung vor der Bearbeitung klären.'))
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
   +text(14,42,'Vor-Teiler '+format(model.depth/model.thickness)+' · '+model.division.count+' gleich breite Teilfelder à '+format(model.division.step))
   +horizontal(origin,origin+model.depth/scale,baseline,58,model.depth)
   +(model.jointEndsOpen?
     text(14,103,'Teilung · Anriss ab der Vorderkante')+
     rect(origin,baseline,model.depth/scale,19)+model.boundaries.slice(1,-1).map(offset=>
      line(origin+offset/scale,baseline,origin+offset/scale,baseline+19,'dim')).join('')+
     text(14,111,'Sitz- und Seitenplatte · Randbelegung und Reihenfolge am Gegenstück offen')
     :text(14,69,'Sitzplatte')+row(baseline,true)+text(14,105,'Seitenplatte')+row(111,false))
   +text(14,139,'Anriss ab der Vorderkante · alle Übergänge in mm')+columns)
  +'</svg>';
 return [overview,svg];
}
