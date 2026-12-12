// Local cross section: outer tip (0,0), inner tip (t,t).
// Conservative machining envelopes; not exact tool paths.
export const mitreTypes=Object.freeze({
 'G-01':{name:'Rundholzdübel',angled:false,continuous:false},
 'G-02':{name:'Flachdübel',angled:false,continuous:false},
 'G-03':{name:'Falsche Feder',angled:false,continuous:true},
 'G-04':{name:'Winkeldübel',angled:true,continuous:false},
 'G-05':{name:'Sperrholz-Winkelfeder',angled:true,continuous:true},
 'G-06':{name:'Kunststoff-Winkelfeder',angled:true,continuous:true}
});
const check=(v,m)=>{if(!v)throw Error(m)};
const pos=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const nonneg=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export const flatDowelMitreAxis=thickness=>2*thickness/3;
export function mitreJoint({type,thickness,depth,toolWidth,embedA,embedB=embedA,minimumWeb,toolLength,count,margin,frontInset=0,rearInset=0,cutterRadius=null}={}){
 const def=mitreTypes[type];check(def,'Unbekannte Gehrungsverbindung');
 check([thickness,depth,toolWidth,embedA,embedB,minimumWeb].every(pos),'Material-, Werkzeug- und Restholzmaße erforderlich');
 check(nonneg(frontInset)&&nonneg(rearInset),'Randzonen ungültig');
 const t=thickness,h=toolWidth/2,q=Math.SQRT2,k=def.angled?t/2:flatDowelMitreAxis(t);
 const section=e=>def.angled?[[k-h,k-h],[k+h,k+h],[k+e+h,k+h],[k+e+h,k-h]]:
 [[k-h/q,k-h/q],[k+h/q,k+h/q],[k+(e+h)/q,k+(-e+h)/q],[k+(e-h)/q,k+(-e-h)/q]];
 const a=section(embedA),b=section(embedB).map(([x,y])=>[y,x]);
 const webA=Math.min(...a.flatMap(([x,y])=>[y,t-y])),webB=Math.min(...b.flatMap(([x,y])=>[x,t-x]));
 check(webA+1e-9>=minimumWeb&&webB+1e-9>=minimumWeb,'Restholz unterschritten: Gefahr des Durchbohrens / Durchfräsens');
 check(a.every(([x,y])=>x+1e-9>=y)&&b.every(([x,y])=>y+1e-9>=x),'Werkzeughülle außerhalb des Gehrungsschenkels');
 const available=depth-frontInset-rearInset;
 check(available>0,'Kein nutzbarer Bereich entlang der Gehrung');
 let spans;
 if(def.continuous){
  check(nonneg(margin)&&available>2*margin,'Feder passt nicht in nutzbare Länge');
  spans=[[rearInset+margin,depth-frontInset-margin]];
 }else{
  check(pos(toolLength)&&Number.isInteger(count)&&count>=1&&count<=100&&nonneg(margin),'Werkzeuglänge, Anzahl und Randabstand erforderlich');
  check(available>=toolLength+2*margin,'Verbinder passt nicht in nutzbare Länge');
  const first=rearInset+margin+toolLength/2,last=depth-frontInset-margin-toolLength/2,step=count===1?0:(last-first)/(count-1);
  check(count===1||step>=toolLength,'Verbinderhüllen überschneiden sich');
  spans=Array.from({length:count},(_,i)=>{const c=count===1?rearInset+available/2:first+i*step;return [c-toolLength/2,c+toolLength/2]});
 }
 const operations=[];
 // Analytic local coordinates: X/Z are cross section, Y along the joint.
 // No cutter tip or end-radius is inferred. These shapes are not subtracted from the board mesh yet.
 check(cutterRadius===null||type==='G-02'&&pos(cutterRadius),'Fräserradius nur für Formfederfräsung zulässig');
 for(const [lo,hi] of spans){
  const y=(lo+hi)/2;
  for(const [side,e,section] of [['a',embedA,a],['b',embedB,b]]){
   const mirror=v=>side==='a'?v:[v[2],v[1],v[0]];
   const mouth=[k,y,k],normal=mirror([1/q,0,-1/q]),tangent=mirror([1/q,0,1/q]);
   if(type==='G-01'){
    check(hi-lo+1e-8>=toolWidth,'Bohrungsdurchmesser überschreitet reservierte Länge');
    operations.push({side,kind:'round-bore',mouth,direction:normal,diameter:toolWidth,depth:e,end:'flat-nominal',volume:Math.PI*h*h*e});
   }else if(type==='G-02'&&cutterRadius!==null){
    const R=cutterRadius;
    check(e<=R,'Frästiefe überschreitet Radius des Scheibenfräsers');
    const chord=2*Math.sqrt(e*(2*R-e));
    check(chord<=hi-lo+1e-8,'Kreisbogenfräsung überschreitet reservierte Länge');
    const area=R*R*Math.acos((R-e)/R)-(R-e)*chord/2;
    operations.push({side,kind:'disc-slot',mouth,normal,axis:tangent,radius:R,width:toolWidth,depth:e,chord,discCenter:mouth.map((v,i)=>v+(e-R)*normal[i]),clipPlane:{point:mouth,normal},volume:area*toolWidth});
   }else if(type==='G-03'){
    const vertices=[lo,hi].map(y=>section.map(([x,z])=>[x,y,z]));
    operations.push({side,kind:'rectangular-groove',vertices,width:toolWidth,depth:e,length:hi-lo,volume:toolWidth*e*(hi-lo),end:'square-nominal'});
   }else if(type==='G-04'){
    check(hi-lo+1e-8>=toolWidth,'Winkeldübelbohrung überschreitet reservierte Länge');
    // Axis along the board, oblique entry clipped by the mitre; depth e is the full-width penetration beyond the last point of entry.
    const direction=mirror([1,0,0]),start=mouth.map((v,i)=>v-h*direction[i]),end=mouth.map((v,i)=>v+(e+h)*direction[i]);
    operations.push({side,kind:'oblique-entry-bore',mouth,direction,diameter:toolWidth,start,end,fullWidthDepth:e,clipPlane:{point:mouth,normal},volume:Math.PI*h*h*(e+h),endShape:'flat-nominal'});
   }
  }
 }
 const machiningStatus=operations.length?'analytic-nominal':'tool-profile-required';
 return {operations,machiningStatus,meshSubtraction:false,type,name:def.name,positionRule:def.angled?'half-material':'two-thirds-mitre',mitreWidth:t*q,axisFromOuterTip:k*q,axisFromInnerTip:(t-k)*q,axisXY:[k,k],toolWidth,embedA,embedB,webA,webB,minimumWeb,spans,crossSections:{a,b},geometry:'envelope-only',fabricationReleased:false};
}
