// Interior T-joint planning, in millimetres. No implicit tool or wedge dimensions.
export const interiorJointTypes=Object.freeze({
 'IV-01':'Rundholzdübel','IV-02':'Flachdübel','IV-03':'Nut und angearbeitete Feder',
 'IV-04':'Falsche Feder','IV-05':'Durchgestemmte Zapfen','IV-06':'Eingenutet'
});
const require=(v,m)=>{if(!v)throw Error(m)};
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const nonnegative=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export const solidWoodOnlyInteriorJoints=Object.freeze(['IV-03','IV-05','IV-06']);
export function interiorJointAllowed(type,faceMaterialKind,edgeMaterialKind){
 return Object.hasOwn(interiorJointTypes,type)&&['wood','technicalWood','panel'].includes(faceMaterialKind)&&['wood','technicalWood','panel'].includes(edgeMaterialKind)&&(!solidWoodOnlyInteriorJoints.includes(type)||['wood','technicalWood'].includes(faceMaterialKind)&&['wood','technicalWood'].includes(edgeMaterialKind));
}
export function recommendedBiscuitSize(faceThickness,edgeThickness){
 require(positive(faceThickness)&&positive(edgeThickness),'Materialdicken erforderlich');
 const t=Math.min(faceThickness,edgeThickness);return t<10?null:t<13?0:t<16?10:20;
}
export function planInteriorJoint({type,faceThickness,edgeThickness,length,faceMaterialKind,edgeMaterialKind,spec={}}){
 require(Object.hasOwn(interiorJointTypes,type)&&[faceThickness,edgeThickness,length].every(positive),'Innenanschluss: Typ und Maße erforderlich');
 require(spec&&typeof spec==='object'&&!Array.isArray(spec),'Anschlussdaten ungültig');
 const {wedged=false,nailed=false}=spec;
 require(typeof wedged==='boolean'&&typeof nailed==='boolean'&&(!wedged||type==='IV-05')&&(!nailed||type==='IV-06'),'Zusatzsicherung passt nicht zur Verbindung');
 const operations=[],materials=[],steps=[],pending=[];
 const biscuitSize=type==='IV-02'?recommendedBiscuitSize(faceThickness,edgeThickness):null;
 if(faceMaterialKind!==undefined||edgeMaterialKind!==undefined){
  require(interiorJointAllowed(type,faceMaterialKind,edgeMaterialKind),'Innenverbindung '+type+': nur bei geeigneten Werkstoffen; IV-03, IV-05 und IV-06 ausschließlich natürliches oder technisches Massivholz auf beiden Seiten.');
 }else pending.push('Werkstoffe beider Anschlussbauteile vor Auswahl prüfen.');
 const add=(part,kind,data)=>operations.push({part,kind,...data});
 const intervals=(count,width,margin)=>{
  require(Number.isInteger(count)&&count>=1&&count<=40&&positive(width)&&nonnegative(margin)&&length>=width+2*margin,'Verbinder passen nicht in Anschlusslänge');
  const step=count===1?0:(length-2*margin-width)/(count-1);
  require(count===1||step>=width,'Verbinder überschneiden sich');
  return Array.from({length:count},(_,i)=>count===1?length/2:margin+width/2+i*step);
 };
 if(type==='IV-01'){
  const {diameter=6,dowelLength=30,count=3,margin=20}=spec;
  const faceDepth=2*faceThickness/3,faceEmbed=faceDepth-2,edgeDepth=dowelLength-faceEmbed;
  require(positive(diameter)&&positive(dowelLength)&&diameter<=Math.min(faceThickness,edgeThickness)/2&&faceEmbed>0&&edgeDepth>0,'Dübelabmessungen passen nicht');
  for(const center of intervals(count,diameter,margin)){
   add('face','drill',{center,diameter,depth:faceDepth,embed:faceEmbed,glueSpace:2});
   add('edge','drill',{center,diameter,depth:edgeDepth,embed:edgeDepth,glueSpace:0});
  }
  materials.push({name:'Rundholzdübel',quantity:count,diameter,length:dowelLength});
  steps.push('Dübel in Kante einleimen; anschließend mit Flächenbohrungen zusammenfügen.');
 }else if(type==='IV-02'){
  const {connectorWidth,connectorLength,connectorThickness,slotLength,slotWidth,edgeDepth,count=2,margin=20}=spec;
  if(biscuitSize===null)pending.push('Unter 10 mm keine standardisierte Flachdübelgröße.');
  if([connectorWidth,connectorLength,connectorThickness,slotLength,slotWidth,edgeDepth].some(v=>v===undefined))pending.push('Formfeder- und Werkzeugmaße festlegen.');
  else{
   require([connectorWidth,connectorLength,connectorThickness,slotLength,slotWidth,edgeDepth].every(positive),'Flachdübelmaße ungültig');
   const faceDepth=connectorWidth-edgeDepth+2;
   require(edgeDepth<connectorWidth&&faceDepth<faceThickness&&slotLength>=connectorLength&&slotWidth>=connectorThickness&&slotWidth<edgeThickness,'Flachdübel passt nicht');
   for(const center of intervals(count,slotLength,margin)){
    add('face','slot-envelope',{center,length:slotLength,width:slotWidth,depth:faceDepth,glueSpace:2});
    add('edge','slot-envelope',{center,length:slotLength,width:slotWidth,depth:edgeDepth});
   }
   materials.push({name:'Flachdübel',quantity:count,length:connectorLength,width:connectorWidth,thickness:connectorThickness});
   pending.push('Exakte Werkzeugkontur prüfen.');
  }
  steps.push('Formfedern in Kante einleimen.');
 }else if(type==='IV-03'||type==='IV-04'||type==='IV-06'){
  const housed=type==='IV-06',loose=type==='IV-04';
  const width=housed?edgeThickness:spec.federThickness,faceDepth=housed?faceThickness/3:spec.faceInsertion,edgeDepth=loose?spec.edgeInsertion:0;
  if(!housed&&[width,faceDepth,...(loose?[edgeDepth]:[])].some(v=>v===undefined))pending.push('Nut- und Federmaße festlegen.');
  else{
   require(positive(width)&&positive(faceDepth)&&faceDepth<faceThickness&&(housed||width<edgeThickness)&&(!loose||positive(edgeDepth)),'Nut- oder Federmaße ungültig');
   add('face','groove',{width,depth:faceDepth,length});
   add('edge',housed?'insertion':loose?'groove':'integral-tongue',{width,depth:loose?edgeDepth:faceDepth,length});
   if(loose)materials.push({name:'Falsche Feder',quantity:1,length,width:faceDepth+edgeDepth,thickness:width});
  }
  if(housed){
   const vorholz=1.5*edgeThickness;
   if(spec.vorholz===undefined)pending.push('Vorholz am aufnehmenden Bauteil prüfen.');
   else require(nonnegative(spec.vorholz)&&spec.vorholz>=vorholz,'Vorholz kleiner als 1,5 × Einsatzdicke');
   if(nailed){
    // Fasten through the outer face of the receiver into the inserted board.
    const {nailLength,nailDiameter=1.5,nailCount=spec.count??3,nailMargin=spec.margin??20,dowelDiameter=6}=spec;
    const angle=8,rad=angle*Math.PI/180,maxLength=3*edgeThickness;
    require(positive(nailDiameter)&&nailDiameter<=1.5,'Nageldurchmesser maximal 1,5 mm');
    const positions=intervals(nailCount,dowelDiameter,nailMargin);
    const lengthKnown=nailLength!==undefined;
    if(lengthKnown)require(positive(nailLength)&&nailLength<=maxLength&&nailLength*Math.cos(rad)>faceThickness-faceDepth,'Nagellänge unzulässig oder kein Eingriff in Einsatzbrett');
    else pending.push('Handelsübliche Nagellänge innerhalb der Obergrenze wählen.');
    for(const [i,center] of positions.entries()){
      const tilt=i%2===0?angle:-angle;
      if(lengthKnown){const end=center+Math.sin(tilt*Math.PI/180)*nailLength;require(end-nailDiameter/2>=0&&end+nailDiameter/2<=length,'Nagel tritt an Stirnkante aus');}
      add('face','nail',{center,diameter:nailDiameter,length:nailLength??null,maxLength,angle:tilt,axis:'along-joint',entry:'outer-face'});
    }
    materials.push({name:'Nägel',quantity:nailCount,diameter:nailDiameter,length:nailLength??null,maxLength});
    steps.push('Von außen mit wechselnder Neigung von ca. 8° schwalbenschwanzförmig vernageln.');
   }
  }
  if(type==='IV-03')steps.push('Bauteil von hinten einschieben; Rückwand erst danach montieren.');
  if(loose)steps.push('Feder in Boden einleimen; Mittelwand von vorne einschieben.');
  if(housed)steps.push('Bauteil in die Nut einsetzen.');
 }else{
  const ratio=length/edgeThickness,lower=Math.floor((ratio-1)/2)*2+1,upper=Math.ceil((ratio-1)/2)*2+1;
  const {round='nearest',count=Math.max(3,round==='lower'?lower:round==='upper'?upper:ratio-lower<=upper-ratio?lower:upper),tenonThickness=edgeThickness,projection=0}=spec;
  require(['lower','upper','nearest'].includes(round)&&Number.isInteger(count)&&count>=3&&count<=79&&count%2===1&&positive(tenonThickness)&&tenonThickness<=edgeThickness&&nonnegative(projection),'Zapfenteilung oder Querschnitt ungültig');
  const pitch=length/count,tenonLength=faceThickness+projection;
  require(pitch>0,'Zapfenbreite ungültig');
  if(spec.vorholz===undefined)pending.push('Vorholz am aufnehmenden Bauteil > 30 mm prüfen.');
  else require(positive(spec.vorholz)&&spec.vorholz>30,'Vorholz muss größer als 30 mm sein');
  for(let i=1;i<count;i+=2){
   const center=(i+0.5)*pitch;
   add('edge','tenon',{center,width:pitch,thickness:tenonThickness,length:tenonLength});
   add('face','through-mortise',{center,width:pitch,thickness:tenonThickness,depth:faceThickness,outerFlare:wedged?'individual':0});
   if(wedged)add('edge','saw-kerf',{center,depth:0.75*tenonLength,width:spec.kerfWidth??null});
  }
  if(wedged){
   if(spec.kerfWidth!==undefined)require(positive(spec.kerfWidth)&&spec.kerfWidth<tenonThickness,'Sägeschlitz ungültig');
   materials.push({name:'Dünner Holzkeil',quantity:(count-1)/2,dimensions:'individuell'});
   pending.push('Keildicke, Keilneigung und Lochaufweitung individuell abstimmen; keine feste Maßregel.');
   steps.push('Zapfenloch nach außen leicht erweitern. Zapfen mit Feinsäge auf ¾ der Länge einschneiden. Nach Einsetzen dünnen Holzkeil eintreiben; nicht übermäßig spreizen.');
  }
  steps.unshift('Zapfen anarbeiten, Löcher durchstemmen und Verbindung einpassen.');
 }
 return {type,name:interiorJointTypes[type],faceThickness,edgeThickness,length,wedged,nailed,biscuitSize,operations,materials,steps,pending,geometry:'planning-only',fabricationReleased:false};
}
