const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:3});
const escape=value=>String(value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const text=(x,y,value)=>`<text x="${x}" y="${y}">${escape(value)}</text>`;
const rect=(x,y,width,height,kind='')=>`<rect class="${kind}" x="${x}" y="${y}" width="${width}" height="${height}"/>`;

export function cabinetDoorSheet(input,door,title){
 const [x0,x1,z0,z1]=door.outer;
 const s=1/[1,2,5,10,20,50,100].find(n=>input.width/n<=117&&input.height/n<=115);
 const X=v=>21+v*s,Y=v=>47+(input.height-v)*s;
 const right=door.settings.hingeSide==='right',border=right?door.opening.right:door.opening.left;
 const frame=rect(X(0),Y(input.height),input.width*s,input.height*s);
 const opening=rect(X(door.opening.x0),Y(door.opening.z1),(door.opening.x1-door.opening.x0)*s,(door.opening.z1-door.opening.z0)*s,'opening');
 const front=rect(X(x0),Y(z1),door.width*s,door.height*s,'wood');
 const band=X(right?x1:x0),grip=X(right?x0:x1),mid=Y((z0+z1)/2);
 const swing=`<path class="opening" d="M ${band} ${mid} L ${grip} ${Y(z1)} M ${band} ${mid} L ${grip} ${Y(z0)}"/>`;
 const b=right?border.start:border.end, px=v=>212+(v-b)*Math.min(1,38/door.thickness,42/(border.end-border.start));
 const ps=px(b+1)-px(b),py=v=>98+(input.depth-v)*ps;
 const cut=(a,b,y0,y1,kind)=>rect(px(a),py(y1),(b-a)*ps,(y1-y0)*ps,kind);
 const end=right?Math.max(x0,b-28):Math.min(x1,b+28);
 const lip=right?x1:x0;
 const section=cut(border.start,border.end,input.depth-31,input.depth,'wood');
 let leaf=cut(Math.min(end,lip),Math.max(end,lip),door.yBack,door.yFront,'door');
 if(door.tongue){
  const inner=right?door.inner[1]:door.inner[0];
  leaf+=cut(Math.min(end,inner),Math.max(end,inner),door.tongue[1],door.yBack,'door');
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
 <style>text{font:4px Arial;fill:#222}rect,path{fill:none;stroke:#222;stroke-width:.35}.wood{fill:#f4efe5}.door{fill:#e2d3bb}.opening{stroke-dasharray:1.3 1.3}</style>
 ${rect(6,6,285,198)}${text(12,15,title)}${text(12,24,door.name+' · '+door.hand)}
 ${text(21,38,'Vorderansicht mit geschlossener Tür · M 1:'+Math.round(1/s))}${frame}${opening}${front}${swing}
 ${text(160,38,'Horizontalschnitt an der Bandseite (Ausschnitt)')}${section}${leaf}
 ${text(160,144,'Türblatt B × H × D: '+[door.width,door.height,door.thickness].map(de).join(' × ')+' mm')}
 ${text(160,152,'Lichte Öffnung: '+[door.opening.x1-door.opening.x0,door.opening.z1-door.opening.z0].map(de).join(' × ')+' mm')}
 ${door.tongue?text(160,160,'Falztiefe '+de(door.settings.rabbetDepth)+' mm · Falzluft '+de(door.settings.gap)+' mm je Kante'):''}
 ${door.tongue?text(160,168,'Falz am Band '+de(right?x1-door.inner[1]:door.inner[0]-x0)+' mm · Frontfuge '+de(door.settings.rabbetReveal)+' mm'):text(160,160,'Fuge '+de(door.settings.gap)+' mm je Kante')}
 ${door.tongue?text(160,176,'Falzbreiten l / r / u / o: '+[door.inner[0]-x0,x1-door.inner[1],door.inner[2]-z0,z1-door.inner[3]].map(de).join(' / ')+' mm'):''}
 ${text(12,190,'Beschlagplanung: '+door.hinge.name+' '+door.hinge.id+' · Topf Ø 35 mm · Tiefe '+de(door.hinge.cupDepth)+' mm')}
 ${text(12,198,'Planungsentwurf · Montageplatte, Bandanzahl und Bohrpositionen nach Herstellerplanung prüfen.')}
 </svg>`;
}
