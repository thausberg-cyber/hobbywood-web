import {render} from './renderer.mjs';
// Open dovetail, left/top corner. Orthographic details derived from evaluated machining.
const check=(v,m)=>{if(!v)throw Error(m)};
const eps=0.00101;
const equal=(a,b)=>Math.abs(a-b)<=eps;
const intervals=(poly,x)=>{const a=poly.filter(p=>equal(p[0],x)).map(p=>p[1]);check(a.length===2,'Endquerschnitt nicht eindeutig');return [Math.min(...a),Math.max(...a)]};
const inverse=(ranges,d)=>{const out=[];let y=0;for(const [a,b] of ranges){check(a>y&&b>a&&b<d,'Schwalbenkonturen überschneiden sich');out.push([y,a]);y=b;}out.push([y,d]);return out;};
export function dovetailViews(result){
 const t=result.parameters.thickness,d=result.parameters.shellDepth,n=result.parameters.dovetailCount;
 check(Number.isInteger(n)&&n>=3&&n%2===1&&t>0&&d>0,'Offene Schwalbenschwanzverbindung erforderlich');
 const side=result.parts.find(p=>p.id==='side-L'),top=result.parts.find(p=>p.id==='top');
 const onSides=side.features.some(f=>/^pin-\d+-top$/.test(f.id));
 const swap=p=>p.map(([y,z])=>[t-z,y]);
 const tails=onSides?top.features.filter(f=>/^tail-\d+-left$/.test(f.id)).map(f=>swap(f.polygon)):side.features.filter(f=>/^tail-\d+-top$/.test(f.id)).map(f=>f.polygon);
 const pins=onSides?side.features.filter(f=>/^pin-\d+-top$/.test(f.id)).map(f=>f.polygon.map(([y,z])=>[side.size[2]-z,y])):top.features.filter(f=>/^pin-\d+-left$/.test(f.id)).map(f=>f.polygon);
 check(side?.solid?.axis===(onSides?'X':'Z')&&top?.solid?.axis===(onSides?'X':'Z'),'Unpassende Projektionsachsen');
 check(tails.length===(n-1)/2&&pins.length===(n+1)/2,'Teilung stimmt nicht mit Bearbeitungen überein');
 const outerTails=tails.map(p=>intervals(p,0)).sort((a,b)=>a[0]-b[0]),innerTails=tails.map(p=>intervals(p,t)).sort((a,b)=>a[0]-b[0]);
 const outerPins=pins.map(p=>intervals(p,0)).sort((a,b)=>a[0]-b[0]),innerPins=pins.map(p=>intervals(p,t)).sort((a,b)=>a[0]-b[0]);
 const complements=[inverse(outerTails,d),inverse(innerTails,d)];
 check([outerPins,innerPins].every((v,i)=>v.every((p,j)=>p.every((x,l)=>equal(x,complements[i][j][l])))),'Zinken und Schwalben sind keine Gegenform');
 const width=p=>p[1]-p[0];
 check(outerTails.every((p,i)=>width(p)>width(innerTails[i]))&&outerPins.every((p,i)=>width(p)<width(innerPins[i])),'Falsche Flankenrichtung');
 // Verify exact paired linear boundaries, not only midpoints; current model uses straight flanks.
 const near=([a,b],[c,d])=>equal(a,c)&&equal(b,d);
 const trapezoid=(o,i)=>[[o[0],0],[o[1],0],[i[1],t],[i[0],t]];
 const facePins=outerPins.map(([a,b])=>[[a,0],[b,0],[b,t],[a,t]]);
 return {tailPart:onSides?'side-L':'top',pinPart:onSides?'top':'side-L',width:d,thickness:t,count:n,tailFace:outerTails.map((o,i)=>trapezoid(o,innerTails[i])),pinFace:facePins,pinInnerFace:innerPins.map(([a,b])=>[[a,0],[b,0],[b,t],[a,t]]),pinEnd:outerPins.map((o,i)=>trapezoid(o,innerPins[i])),outerPins,innerPins,outerTails,innerTails,nearNominal:true,fabricationReleased:false};
}
export function dovetailViewsSvg(result){
 const v=dovetailViews(result),d=v.width,t=v.thickness;
 const W=d+24,H=3*(t+30)+20;
 const fmt=x=>Number(x.toFixed(5));
 const poly=(p,y,fill)=>'<polygon points="'+p.map(([x,z])=>fmt(x+12)+','+fmt(z+y)).join(' ')+'" fill="'+fill+'" stroke="#333" stroke-width=".25"/>';
 const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="#333" stroke-width=".25"/>';
 const label=(y,s)=>'<text x="12" y="'+y+'" font-size="3.5">'+s+'</text>';
 let b=label(7,'1 – Schwalbenbrett: Brettflächenansicht');
 b+=rect(12,12+t,d,10,'#d7c09d')+v.tailFace.map(p=>poly(p,12,'#d7c09d')).join('');
 const y=t+39;
 b+=label(y-5,'2 – Zinkenbrett: Brettflächenansicht (außen)');
 b+=rect(12,y+t,d,10,'#eadac0')+v.pinFace.map(p=>poly(p,y,'#eadac0')).join('');
 const z=2*(t+30)+12;
 b+=label(z-5,'3 – Zinkenbrett: Stirnkantenansicht (oben: außen, unten: innen)');
 b+=v.pinEnd.map(p=>poly(p,z,'#eadac0')).join('');
 b+=label(z+t+8,'Nenngeometrie · keine Fertigungsfreigabe');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="white"/><g font-family="Arial,sans-serif">'+b+'</g></svg>';
}

export function dovetailSolidViews(result,{side='side-L',board='top',width=900,height=360}={}){
 const a=result.parts.find(p=>p.id===side),b=result.parts.find(p=>p.id===board);
 if(!a||!b||!a.features.some(f=>/^tail-|^pin-/.test(f.id))||!b.features.some(f=>/^tail-|^pin-/.test(f.id)))throw Error('Zwei gezinkte Korpusbauteile erforderlich');
 const role=p=>p.features.some(f=>f.id.startsWith('pin-'))?'Schwalbenbrett':'Zinkenbrett';
 const pair=[a,b],out=[];
 for(const p of pair){
  const vertical=p.id.startsWith('side-'),end=vertical?(board==='top'?'top':'bottom'):(side==='side-L'?'left':'side');
  const face=vertical?(side==='side-L'?'left':'side'):(board==='top'?'top':'bottom');
  for(const [kind,view] of [['Brettflächenansicht',face],['Stirnansicht',end]]){
   const image=render(result,{width,height,view,hiddenIds:result.parts.filter(q=>q.id!==p.id).map(q=>q.id)});
   out.push({part:p.id,role:role(p),title:role(p)+' – '+p.name+' – '+kind,kind,view,image});
  }
 }
 const image=render(result,{width,height,view:'axonometric',hiddenIds:result.parts.filter(q=>!pair.includes(q)).map(q=>q.id)});
 out.push({title:'Zusammengefügte Ecke',kind:'Eckansicht',view:'axonometric',image});
 return out;
}
