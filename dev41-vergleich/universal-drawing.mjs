import {draftView} from './universal-geometry.mjs';
// Pure SVG output; geometry remains in mm. Screen scaling is not print scale.
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const fmt = x => Number(x.toFixed(2)).toLocaleString('de-DE',{maximumFractionDigits:2});
export function renderDraft(parts,{title='Planungszeichnung',view='Seitenansicht'}={}){
 const data=draftView(parts);
 if(!data.bounds)return {...data,svg:null};
 const {minX,maxX,minY,maxY}=data.bounds;
 const w=maxX-minX,h=maxY-minY,span=Math.max(w,h);
 const margin=span*.18,fs=span*.035,sw=span*.002;
 const X=x=>x-minX+margin,Y=y=>maxY-y+margin*2;
 const W=w+margin*2,H=h+margin*4;
 const line=(x1,y1,x2,y2)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" />';
 const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" stroke="none" fill="#222">'+esc(t)+'</text>';
 let body='';
 for(const [i,p] of data.profiles.entries()){
  const points=p.polygon.map(([x,y])=>X(x)+','+Y(y)).join(' ');
  body+='<polygon points="'+points+'" fill="#fff" fill-opacity=".7"/>';
  const cx=p.polygon.reduce((s,q)=>s+q[0],0)/p.polygon.length,cy=p.polygon.reduce((s,q)=>s+q[1],0)/p.polygon.length;
  body+=label(X(cx),Y(cy),i+1);
 }
 const left=X(minX),right=X(maxX),top=Y(maxY),bottom=Y(minY),dy=bottom+margin*.48,dx=right+margin*.48,tick=fs*.3;
 body+=line(left,bottom,left,dy+tick)+line(right,bottom,right,dy+tick)+line(left,dy,right,dy)+line(left-tick,dy+tick,left+tick,dy-tick)+line(right-tick,dy+tick,right+tick,dy-tick)+label((left+right)/2,dy-fs*.25,fmt(w));
 body+=line(right,top,dx+tick,top)+line(right,bottom,dx+tick,bottom)+line(dx,top,dx,bottom)+line(dx-tick,top+tick,dx+tick,top-tick)+line(dx-tick,bottom+tick,dx+tick,bottom-tick);
 body+='<g transform="translate('+(dx+fs)+','+((top+bottom)/2)+') rotate(-90)">'+label(0,0,fmt(h))+'</g>';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(title)+'"><rect width="100%" height="100%" fill="white"/><g stroke="#222" stroke-width="'+sw+'" fill="none" font-family="sans-serif" font-size="'+fs+'">'+label(W/2,margin*.5,title)+label(W/2,margin,view+' · Maße in mm')+label(W/2,margin*1.35,'ENTWURF · keine Fertigungsfreigabe')+body+label(W/2,H-margin*.22,'Bildschirmansicht · kein Druckmaßstab')+'</g></svg>';
 return {...data,svg,legend:data.profiles.map((p,i)=>({number:i+1,id:p.id,name:p.name})),dimensions:{width:w,height:h},manufacturingApproved:false};
}
