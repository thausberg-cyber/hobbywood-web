const mm = value => value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function frameFillingFieldsModel(p,members,filling) {
 if(!filling?.ok||!members.length)return {fields:[],errors:[]};
 const errors=[];
 for(const m of members){
  if(Math.abs(m.thickness-p.thickness)>1e-7)errors.push(m.label+' · Für denselben Falz in allen Feldern die volle Rahmendicke verwenden.');
  if(m.width<=2*filling.beadOuter)errors.push(m.label+' · Zwei Falze bzw. Auflagen brauchen mehr Breite. Bauteil verbreitern oder Falz und Auflage verkleinern.');
 }
 if(errors.length)return {fields:[],errors};
 const clearIntervals=(start,end,bands)=>{
  let edge=start;
  const gaps=[];
  for(const [a,b] of bands.sort((left,right)=>left[0]-right[0])){
   if(a>edge)gaps.push([edge,a]);
   edge=b;
  }
  if(end>edge)gaps.push([edge,end]);
  return gaps;
 };
 const columns=clearIntervals(p.verticalWidth,p.width-p.verticalWidth,members.filter(m=>!m.horizontal).map(m=>[m.x,m.x+m.w]));
 const rows=clearIntervals(p.horizontalWidth,p.height-p.horizontalWidth,members.filter(m=>m.horizontal).map(m=>[m.y,m.y+m.h]));
 const fields=rows.reverse().flatMap(([y,Y],row)=>columns.map(([x,X],col)=>({
  mark:'F'+(row*columns.length+col+1),x,y,width:X-x,height:Y-y,
  cutWidth:X-x+2*filling.mirrorEdge,cutHeight:Y-y+2*filling.mirrorEdge,
  beadWidth:X-x+2*filling.beadOuter,beadHeight:Y-y+2*filling.beadOuter
 })));
 return {fields,errors};
}

export function frameFieldParts(fields,filling,wood) {
 const beadName=filling.fillingType==='panel'?'Halteleiste':'Glasleiste';
 const name=filling.fillingType==='mirror'?'Spiegelglas':filling.fillingLabel;
 const material=filling.fillingType==='panel'?(filling.p.panelMaterial.trim()||'Material offen'):filling.fillingType==='mirror'?'Spiegelglas':'Glas';
 const list=[];
 for(const field of fields){
  const {mark,cutWidth,cutHeight,beadWidth,beadHeight}=field;
  list.push({id:'mirror',name:mark+' · '+name,quantity:1,length:cutHeight,width:cutWidth,thickness:filling.p.mirrorThickness,material,note:'Randspiel je Kante '+mm(filling.p.sideClearance)+' mm. Vor dem Zuschnitt am fertigen Falz nachmessen.'});
  for(const [direction,length] of [['waagerecht',beadWidth],['senkrecht',beadHeight]])list.push({
   id:mark+'-bead-'+direction,name:mark+' · '+beadName+' '+direction,quantity:2,
   length,width:filling.p.beadWidth,thickness:filling.p.beadInnerThickness,material:wood,
   note:'Längste Außenkante. Beide Enden 45° auf Gehrung.'+(filling.beadType==='rebated'?' Äußere Auflage '+mm(filling.p.beadOuterWidth)+' × '+mm(filling.rearProjection)+' mm.':'')
  });
 }
 return list;
}

export function frameFieldSolids(fields,filling,thickness) {
 const color={panel:[202,179,144],glass:[178,208,210],mirror:[194,205,216]}[filling.fillingType];
 return fields.map(({mark,x,y,width,height})=>({
  id:mark,origin:[0,0,0],previewColor:color,
  solid:{axis:'Z',uvAxes:['X','Y'],layers:[{low:thickness-filling.mirrorBack,high:thickness-filling.mirrorFront,
   cells:[[[x,y],[x+width,y],[x+width,y+height],[x,y+height]]]}]}
 }));
}

export function frameFieldsSheet(fields,filling,{title,status,page,total}) {
 const text=(x,y,value)=>`<text x="${x}" y="${y}">${escape(value)}</text>`;
 const line=(y,cells)=>cells.map(([x,value])=>text(x,y,value)).join('');
 const rows=fields.map((field,i)=>{
  const y=55+i*7;
  return line(y,[[12,field.mark],[28,mm(field.width)+' × '+mm(field.height)],
   [75,mm(field.cutWidth)+' × '+mm(field.cutHeight)],[126,'2 × '+mm(field.beadWidth)],[163,'2 × '+mm(field.beadHeight)]])
   +`<path d="M12 ${y+2}H198"/>`;
 }).join('');
 const p=filling.p;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" role="img" aria-label="Füllungsfelder mit lichten Maßen und Zuschnittmaßen"><style>text{font:3mm Arial,sans-serif;fill:#25372e}path,rect{fill:none;stroke:#56655c;stroke-width:.2}</style><rect x="7" y="6" width="196" height="285"/>${text(12,15,title)}${text(12,23,'Füllungsfelder · Maße in mm')}${text(12,31,'Breite × Höhe wie in der Vorderansicht. Die Feldnummern beginnen oben links.')}${line(45,[[12,'Feld'],[28,'Lichte Öffnung'],[75,'Zuschnitt Füllung'],[126,'Leiste waagerecht'],[163,'Leiste senkrecht']])}${rows}${text(12,238,'Gemeinsames Profil je Feld')}${text(12,246,'Falz rückseitig: '+mm(p.rebateWidth)+' breit × '+mm(filling.rebateDepth)+' tief; Innenhölzer an beiden Längskanten.')}${text(12,253,'Füllungsdicke '+mm(p.mirrorThickness)+'; Randspiel '+mm(p.sideClearance)+' je Kante; Einlage vorn '+mm(p.frontPadding)+', hinten '+mm(p.backPadding)+'.')}${text(12,260,'Halteleisten '+mm(p.beadWidth)+' × '+mm(p.beadInnerThickness)+'; Längen an der langen Außenkante, Enden 45°.')}${text(12,267,'Vor Zuschnitt Falzmaße am montierten Rahmen nachmessen.')}${text(12,282,status+' · '+page+'/'+total)}</svg>`;
}
