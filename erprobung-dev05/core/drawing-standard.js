// Shared by the classic app script and the ES-module drawing generators.
// All lengths are physical paper millimetres, not model millimetres.
(function(root){
 const basis='din919-bk-juelich-01';
 const standard=Object.freeze({
  visible:.5,thin:.25,hatch:.18,measureFont:3.5,extensionGap:2,
  hiddenDash:'2 1',axisDash:'5 1 1 1',wavePitch:7,waveAmplitude:.65
 });
 const xy=p=>p.map(value=>Number(value.toFixed(5))).join(',');
 function wavePath(a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(!length)return 'M '+xy(a)+' L '+xy(b);
  const cycles=Math.max(1,Math.round(length/standard.wavePitch));
  const points=Array.from({length:cycles*16+1},(_,i)=>{
   const t=i/(cycles*16);
   const amplitude=Math.min(standard.waveAmplitude,length/10)*Math.sin(2*Math.PI*cycles*t);
   return [a[0]+dx*t-dy/length*amplitude,a[1]+dy*t+dx/length*amplitude];
  });
  return 'M '+points.map(xy).join(' L ');
 }
 const waveTail=(a,b)=>{const path=wavePath(a,b);return path.slice(path.indexOf(' L '));};
 const breakLine=(a,b)=>'<path class="break" data-break-line="" d="'+wavePath(a,b)+'" style="stroke:#181818;stroke-width:'+standard.thin+';stroke-dasharray:none;fill:none"/>';
 function interruptedContour(points,waves,fillClass,{fill,segments={},holes=[]}={}){
  const edges=points.map((a,i)=>{
   const b=points[(i+1)%points.length],wave=waves.includes(i);
   return {a,b,tail:wave?waveTail(a,b):segments[i]??(' L '+xy(b)),wave};
  });
  const start='M '+xy(points[0]);
  const holePaths=holes.map(hole=>'M '+hole.map(xy).join(' L ')+' Z');
  const paint='stroke:none'+(fill?';fill:'+fill:fillClass?'':';fill:none');
  return '<path class="'+fillClass+'" fill-rule="evenodd" style="'+paint+'" d="'+start+
   edges.map(edge=>edge.tail).join('')+' Z '+holePaths.join(' ')+'"/>'+
   edges.map(edge=>edge.wave?breakLine(edge.a,edge.b):
    '<path class="visible-edge" d="M '+xy(edge.a)+edge.tail+'"/>').join('')+
   holePaths.map(path=>'<path class="visible-edge" d="'+path+'"/>').join('');
 }
 function extensionLine(edge,measure,{overshoot=1.5,rounded=false,symmetryCut=false}={}){
  if(symmetryCut)return '';
  const dx=measure[0]-edge[0],dy=measure[1]-edge[1],length=Math.hypot(dx,dy);
  const gap=rounded?0:standard.extensionGap;
  if(!Number.isFinite(length)||length<=gap)return '';
  const point=distance=>[edge[0]+dx/length*distance,edge[1]+dy/length*distance];
  return '<path class="dim" data-dimension-extension="'+(rounded?'round':'edge')+'" d="M '+xy(point(gap))+' L '+xy(point(length+overshoot))+'"/>';
 }
 function arrowTip(tip,back,length=2.2,halfWidth=.65){
  const dx=back[0]-tip[0],dy=back[1]-tip[1],distance=Math.hypot(dx,dy);
  if(!distance)return '';
  const x=dx/distance,y=dy/distance,span=Math.min(length,distance);
  const a=[tip[0]+x*span-y*halfWidth,tip[1]+y*span+x*halfWidth];
  const b=[tip[0]+x*span+y*halfWidth,tip[1]+y*span-x*halfWidth];
  return '<path data-drawing-arrow="" d="M '+xy(tip)+' L '+xy(a)+' L '+xy(b)+' Z" style="fill:#181818;stroke:none"/>';
 }
 function leaderLine(points,target){
  const tip=points[0];
  const end=target==='edge'?arrowTip(tip,points[1]):target==='surface'?
   '<circle cx="'+tip[0]+'" cy="'+tip[1]+'" r=".55" style="fill:#181818;stroke:none"/>':'';
  return '<g data-leader-target="'+target+'"><path class="dim" d="M '+points.map(xy).join(' L ')+'"/>'+end+'</g>';
 }
 function materialDesignation(value){
  const source=String(value??'').trim();
  if(/^MFB\b/i.test(source))return source.replace(/^MFB\b/i,'MFB');
  const coating=/\bmelamin(?:harz)?beschichtet(?:e[mnrs]?)?\b/iu;
  if(!coating.test(source))return source;
  const carrier=source.replace(coating,'').replace(/^[\s,·–-]+|[\s,·–-]+$/gu,'').replace(/\s+/g,' ');
  return carrier?'MFB '+carrier:source;
 }
 const technicalLineStyles='.visible-edge{stroke:#181818;stroke-width:'+standard.visible+';fill:none}.hidden,.hidden-edge{stroke:#181818;stroke-width:'+standard.thin+';stroke-dasharray:'+standard.hiddenDash+';fill:none}.break{stroke:#181818;stroke-width:'+standard.thin+';fill:none}';
 // Apply before arranging, checking and exporting. Explicit semantics only:
 // masks, fills, hardware symbols and construction geometry remain untouched.
 function styleSheet(svg){
  if(svg.getAttribute('data-drawing-basis')===basis)return svg;
  svg.querySelector('style[data-drawing-standard-style]')?.remove();
  svg.setAttribute('data-drawing-basis',basis);
  svg.setAttribute('data-drawing-standard','1');
  const css=svg.ownerDocument.createElementNS(svg.namespaceURI,'style');
  css.setAttribute('data-drawing-standard-style','');
  css.textContent=[
   'text{fill:#181818!important}',
   'text.measure,text.dim,text.dimtext,.dim text,[data-connector-dimension] text,text[data-label-placement="dimension"]{font-family:Arial,sans-serif!important;font-size:'+standard.measureFont+'px!important;fill:#181818!important;stroke:none!important}',
   'path.break,line.break,polyline.break{stroke:#181818!important;stroke-width:'+standard.thin+'!important;stroke-dasharray:none!important;fill:none!important}',
   '.visible-edge,.visible-body,.body:not(.reference-envelope),rect.cut,circle.cut,polygon.cut,path.cut:not([data-cut-plane]){stroke:#181818!important;stroke-width:'+standard.visible+'!important}',
   '.hidden,.hidden-edge,.reference-envelope{stroke:#181818!important;stroke-width:'+standard.thin+'!important;stroke-dasharray:'+standard.hiddenDash+'!important}',
   '.axis,.section-axis,.surface-treatment-area,line.cut,[data-cut-plane]{stroke:#181818!important;stroke-width:'+standard.thin+'!important;stroke-dasharray:'+standard.axisDash+'!important}',
   'line.dim,path.dim,polyline.dim,g.dim line,g.dim path{stroke:#181818!important;stroke-width:'+standard.thin+'!important;stroke-dasharray:none!important;fill:none!important}',
   '.hatchline,pattern path{stroke-width:'+standard.hatch+'!important}'
  ].map(rule=>{const at=rule.indexOf('{');return rule.slice(0,at).split(',').map(selector=>'svg[data-drawing-standard] '+selector).join(',')+rule.slice(at);}).join('\n');
  svg.append(css);
  // A few frame projections are expressed in real millimetres then scaled.
  // Compensate their stroke and dash lengths, including nested reflections.
  for(const element of svg.querySelectorAll('.plan-edges :is(path,line,rect,circle,ellipse,polygon,polyline)')){
   let factor=1;
   for(let p=element;p&&p!==svg;p=p.parentElement){
    for(const match of (p.getAttribute('transform')||'').matchAll(/scale\(\s*([-+.\deE]+)(?:[\s,]+([-+.\deE]+))?\s*\)/g)){
     const x=Math.abs(Number(match[1])),y=Math.abs(Number(match[2]??match[1]));
     if(x>0&&Math.abs(x-y)<1e-6)factor*=x;
    }
   }
   if(Math.abs(factor-1)<1e-6)continue;
   const hidden=element.matches('.hidden,.hidden-edge'),axis=element.matches('.axis,.section-axis'),thin=hidden||axis||element.matches('.dim,.break');
   element.style.setProperty('stroke-width',String((thin?standard.thin:standard.visible)/factor),'important');
   if(hidden||axis)element.style.setProperty('stroke-dasharray',(hidden?standard.hiddenDash:standard.axisDash).split(' ').map(v=>Number(v)/factor).join(' '),'important');
  }
  return svg;
 }
 root.Dev05DrawingStandard=Object.freeze({standard,technicalLineStyles,wavePath,waveTail,breakLine,interruptedContour,extensionLine,arrowTip,leaderLine,materialDesignation,styleSheet});
})(globalThis);
