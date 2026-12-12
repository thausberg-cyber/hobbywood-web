import {interruptedContour,technicalLineStyles} from './drawing-lines.mjs';
// Draw the actual calculated local section. Physical SVG units are mm.
const fmt=v=>Number(v.toFixed(2)).toLocaleString('de-DE',{maximumFractionDigits:2});
const n=v=>Number(v.toFixed(6));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function mitreSectionSvg(j){
 if(!j||j.fabricationReleased!==false||j.geometry!=='envelope-only'||!Array.isArray(j.axisXY)||!j.crossSections||!Array.isArray(j.spans))throw Error('Geprüfter Gehrungsanschluss erforderlich');
 const t=j.mitreWidth/Math.SQRT2,k=j.axisXY[0];
 const pts=[...j.crossSections.a,...j.crossSections.b];
 if(!Number.isFinite(t)||t<=0||!Number.isFinite(k)||!pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))throw Error('Ungültiger Schnitt');
 const leg=Math.max(t+12,...pts.flat())+4, ox=12,oy=26, width=Math.max(142,leg+40),height=Math.max(100,oy+leg+30);
 const P=([x,y])=>[n(ox+x),n(oy+y)];
 const poly=(ps,cls)=>'<polygon class="'+cls+'" points="'+ps.map(p=>P(p).join(',')).join(' ')+'"/>';
 const line=(a,b,cls='dim')=>{const [x1,y1]=P(a),[x2,y2]=P(b);return '<line class="'+cls+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>'};
 const label=(x,y,s,cls='')=>'<text class="'+cls+'" x="'+n(x)+'" y="'+n(y)+'">'+esc(s)+'</text>';
 let b=interruptedContour([[0,0],[leg,0],[leg,t],[t,t]].map(P),[1],'wood')
  +interruptedContour([[0,0],[t,t],[t,leg],[0,leg]].map(P),[2],'wood');
 b+=poly(j.crossSections.a,'envelope')+poly(j.crossSections.b,'envelope');
 b+=line([0,0],[t,t],'seam');
 b+=line([k-2,k],[k+2,k],'axis')+line([k,k-2],[k,k+2],'axis');
 // Separate diagonal dimension line, shifted towards upper-left from the seam.
 const off=4/Math.SQRT2;
 const from=j.type==='G-02'?t:0;
 const distance=j.type==='G-02'?(j.axisFromInnerTip??(t-k)*Math.SQRT2):j.axisFromOuterTip;
 b+=line([from,from],[from-off,from+off])+line([k,k],[k-off,k+off])+line([from-off,from+off],[k-off,k+off]);
 b+=label(ox+(from+k)/2-off-2,oy+(from+k)/2+off+2,fmt(distance),'dimtext');
 b+=line([0,-3],[0,-9])+line([t,-3],[t,-9])+line([0,-7],[t,-7]);
 b+=label(ox+t/2-3,oy-8,fmt(t),'dimtext');
 const y=oy+leg+5;
 b+=label(5,7,j.type+' – '+j.name)+label(5,12,'Schnitt 1:1 bei Ausdruck in tatsächlicher Größe (100 %)','small');
 b+=label(5,y,'Position: '+(j.type==='G-02'?'⅓ ab Innenspitze':j.positionRule==='half-material'?'½ Materialdicke':'⅔ ab Außenspitze')+' · Achsabstand entlang Gehrung: '+fmt(distance)+' mm','small');
 b+=label(5,y+5,'Werkzeugbreite: '+fmt(j.toolWidth)+' · Tiefen A/B: '+fmt(j.embedA)+' / '+fmt(j.embedB)+' mm','small');
 b+=label(5,y+10,'Restholz A/B: '+fmt(j.webA)+' / '+fmt(j.webB)+' mm · Mindestwert: '+fmt(j.minimumWeb)+' mm','small');
 b+=label(5,y+15,'Gestrichelt: Werkzeughülle, keine exakte Fräskontur. Keine Fertigungsfreigabe.','small');
 b+='<line class="dim" x1="'+(width-55)+'" y1="'+(height-4)+'" x2="'+(width-5)+'" y2="'+(height-4)+'"/>'+label(width-55,height-6,'Kontrollmaß 50 mm','small');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+n(width)+'mm" height="'+n(height)+'mm" viewBox="0 0 '+n(width)+' '+n(height)+'"><style>text{font-family:Arial,sans-serif;font-size:3.4px;fill:#111}.small,.dimtext{font-size:2.7px}.wood{fill:#fff;stroke:#111;stroke-width:.35}.envelope{fill:#dce8f0;stroke:#385c70;stroke-width:.3;stroke-dasharray:1.2 .7}.seam{stroke:#111;stroke-width:.35}.dim,.axis{stroke:#111;stroke-width:.2}'+technicalLineStyles+'</style>'+b+'</svg>';
}
