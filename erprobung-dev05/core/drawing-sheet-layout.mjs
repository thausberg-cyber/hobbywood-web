import './drawing-standard.js?v=din919-details';
// SVG coordinates are in millimetres. Measure the actual browser glyphs so
// the preview and the export use the same positions and font sizes.
const clearance=.18;
const drawingEdges='line,path,rect,circle,ellipse,polygon,polyline';
const coordinates=/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi;

function bounds(points){
 const xs=points.map(point=>point.x),ys=points.map(point=>point.y);
 return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
}

const expand=(box,amount)=>({
 left:box.left-amount,right:box.right+amount,top:box.top-amount,bottom:box.bottom+amount
});
const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const inside=(box,area)=>box.left>=area.left&&box.right<=area.right&&box.top>=area.top&&box.bottom<=area.bottom;
const moved=(box,x,y)=>({left:box.left+x,right:box.right+x,top:box.top+y,bottom:box.bottom+y});
const point=(matrix,x,y)=>({x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f});

function corners({x,y,width,height},matrix){
 return [[x,y],[x+width,y],[x+width,y+height],[x,y+height]].map(([u,v])=>point(matrix,u,v));
}

function edges(element,matrix){
 const {localName:kind}=element;
 const at=(x,y)=>point(matrix,x,y);
 if(kind==='line')return [segment(at(element.x1.baseVal.value,element.y1.baseVal.value),
  at(element.x2.baseVal.value,element.y2.baseVal.value))];
 if(kind==='rect'){
  const rim=corners(element.getBBox(),matrix);
  return rim.map((a,i)=>segment(a,rim[(i+1)%rim.length]));
 }
 if(kind==='path'&&!/[^MLZ0-9eE+.,\s-]/.test(element.getAttribute('d'))){
  const paths=element.getAttribute('d').match(/M[^M]*/g)??[];
  return paths.flatMap(path=>{
   const numbers=(path.match(coordinates)??[]).map(Number);
   const pts=[];
   for(let i=0;i<numbers.length-1;i+=2)pts.push(at(numbers[i],numbers[i+1]));
   if(path.includes('Z')&&pts.length)pts.push(pts[0]);
   return pts.slice(1).map((end,i)=>segment(pts[i],end));
  });
 }
 if(typeof element.getTotalLength!=='function')return [];
 const length=element.getTotalLength();
 const count=Math.ceil(length/.75);
 if(!count)return [];
 const step=length/count,points=[];
 for(let i=0;i<=count;i++)points.push(element.getPointAtLength(step*i));
 return points.slice(1).flatMap((b,i)=>{
  const a=points[i];
  return Math.hypot(b.x-a.x,b.y-a.y)>step+.02?[]:[segment(at(a.x,a.y),at(b.x,b.y))];
 });
}

function segment(a,b){
 return {a,b,box:expand(bounds([a,b]),.26)};
}

function crosses({a,b,box},label){
 if(!overlap(box,label))return false;
 return segmentInterval(a,b,expand(label,.25))!==null;
}

function segmentInterval(a,b,{left,right,top,bottom}){
 let from=0,to=1;
 for(const [p,q,low,high] of [[a.x,b.x,left,right],[a.y,b.y,top,bottom]]){
  const d=q-p;
  if(Math.abs(d)<1e-8){
   if(p<low||p>high)return null;
  }else{
   const first=(low-p)/d,last=(high-p)/d;
   from=Math.max(from,Math.min(first,last));
   to=Math.min(to,Math.max(first,last));
   if(from>to)return null;
  }
 }
 return [from,to];
}

function clippedEdges(element,toSheet,shadow){
 const boundary=element.closest('[clip-path]');
 const id=boundary?.getAttribute('clip-path').match(/^url\(#([^)]*)\)$/)?.[1];
 const rect=id&&shadow.getElementById(id)?.firstElementChild;
 const parts=edges(element,toSheet(element));
 if(rect?.localName!=='rect')return parts;
 const local={x:rect.x.baseVal.value,y:rect.y.baseVal.value,
  width:rect.width.baseVal.value,height:rect.height.baseVal.value};
 const clip=bounds(corners(local,toSheet(boundary)));
 return parts.flatMap(({a,b})=>{
  const interval=segmentInterval(a,b,clip);
  const position=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  return interval?[segment(position(interval[0]),position(interval[1]))]:[];
 });
}

const offsets={
 fixed:[[0,0]],
 text:[[0,0],[0,-1.2],[0,1.2],[0,-2.5],[0,2.5],[0,4],[0,-4]],
 dimension:[[0,0],[1.5,0],[-1.5,0],[0,-1.2],[0,-2.5],[3.5,0],[-3.5,0],[3.5,-1.2],[-3.5,-1.2],
  [0,-4],[3.5,-2.5],[-3.5,-2.5],[6,0],[-6,0],[6,-2.5],[-6,-2.5],[3.5,-4],[-3.5,-4]],
 marker:[[0,0],[0,-1.5],[0,1.5],[2,0],[-2,0],[0,-3],[3,-1.5],[-3,-1.5]],
 part:[[0,0],[0,-1.5],[0,1.5],[2,0],[-2,0],[4,-1.5],[-4,-1.5],[6,-3],[-6,-3],
  [9,-4],[-9,-4],[12,-5],[-12,-5],[14,0],[-14,0],[18,0],[-18,0],[20,-3],[-20,-3]]
};

const dimensionSelector='.dim,.measure,.dimtext,[data-connector-dimension],[data-label-placement=dimension]';

// Search the immediate vicinity in millimetres on paper. Keep the text
// parallel to its original direction and close to its dimension line.
const dimensionAlternatives=[];
for(let along=-6;along<=6;along++){
 for(let across=-5;across<=5;across++){
  if(along||across)dimensionAlternatives.push([along,across]);
 }
}
dimensionAlternatives.sort(([a,b],[c,d])=>Math.hypot(a,b)-Math.hypot(c,d)||a*a-c*c||b-d);

function label(text,toSheet,page,strict){
 const m=toSheet(text),rect=text.getBBox();
 const type=text.dataset.labelPlacement||(text.classList.contains('heading')?'fixed':
  text.closest('.dim,.measure,[data-connector-dimension]')?(strict?'marker':'dimension'):'text');
 const area=text.closest('[data-label-area]')?.dataset.labelArea.split(' ').map(Number)??page;
 // Keep the text box at normal font size. The ink does not cover the
 // whole typographic ascender/descender box returned by getBBox().
 const ink={...rect,x:rect.x,y:rect.y+rect.height*.12,width:rect.width,height:rect.height*.78};
 return {text,m,type,isDimension:!['fixed','part'].includes(type)&&!!text.closest(dimensionSelector),area:{left:area[0],top:area[1],right:area[2],bottom:area[3]},
  box:bounds(corners(ink,m))};
}

function place({m,type,isDimension,area,box,text},placed,geometry){
 const collides=(candidate,guard)=>!inside(guard,area)||placed.some(existing=>overlap(existing,guard))||
  geometry.some(edge=>crosses(edge,candidate));
 function tryOffsets(positions,stepX,stepY){
  for(const [along,across] of positions){
   const u=along*stepX,v=across*stepY;
   const candidate=moved(box,m.a*u+m.c*v,m.b*u+m.d*v),guard=expand(candidate,clearance);
   if(collides(candidate,guard))continue;
   if(u||v)text.setAttribute('transform',((text.getAttribute('transform')??'')+` translate(${u} ${v})`).trim());
   placed.push(guard);
   return true;
  }
  return false;
 }
 return tryOffsets(offsets[type],1,1)||
  (isDimension&&tryOffsets(dimensionAlternatives,1/Math.hypot(m.a,m.b),1/Math.hypot(m.c,m.d)));
}

function markConflicts(document,drawing,conflicts){
 for(const {box,text,isDimension} of conflicts){
  if(!isDimension)continue;
  const marker=document.createElementNS(drawing.namespaceURI,'rect');
  const outline=expand(box,.65);
  for(const [name,value] of Object.entries({
   x:outline.left,y:outline.top,width:outline.right-outline.left,height:outline.bottom-outline.top,
   'aria-hidden':'true'
  }))marker.setAttribute(name,value);
  marker.style.cssText='fill:none;stroke:#a31d24;stroke-width:.35;stroke-dasharray:1 .55;pointer-events:none';
  marker.setAttribute('data-layout-conflict',text.textContent.trim());
  drawing.append(marker);
 }
}

const dimensionQualifiers='tief(?:e)?|breit(?:e)?|lang|länge|hoch|höhe|dick(?:e)?|ablagebreite|einschubtiefe|bohrtiefe|brettdicke|friesdicke|rahmendicke';
const singleNumber='([+−-]?[0-9]+(?:[.,][0-9]+)?)';
const prefixedDimension=new RegExp('^(?:'+dimensionQualifiers+')\\s*[:=]?\\s+'+singleNumber+'(?:\\s*mm)?$','iu');
const suffixedDimension=new RegExp('^'+singleNumber+'(?:\\s*mm)?\\s+(?:'+dimensionQualifiers+')$','iu');

export function drawingMeasureText(value){
 const text=String(value).trim();
 return (prefixedDimension.exec(text)||suffixedDimension.exec(text))?.[1]??value;
}

function applyDrawingMeasureStandard(drawing){
 for(const text of drawing.querySelectorAll('text.measure, text.dim, text.dimtext, .dim text, [data-connector-dimension] text, text[data-label-placement=dimension]')){
  if(text.childElementCount)continue;
  const normalized=drawingMeasureText(text.textContent);
  if(normalized!==text.textContent)text.textContent=normalized;
 }
}

export function createDrawingSheetLayout(document){
 const host=document.createElement('div');
 host.setAttribute('aria-hidden','true');
 host.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none';
 const shadow=host.attachShadow({mode:'closed'});
 document.body.append(host);
 return {
  fit(svg){
   this.problem='';
   this.preview=null;
   this.conflicts=[];
   shadow.innerHTML=svg;
   const drawing=shadow.firstElementChild;
   globalThis.Dev05DrawingStandard.styleSheet(drawing);
   applyDrawingMeasureStandard(drawing);
   const inverse=drawing.getScreenCTM().inverse();
   const toSheet=element=>inverse.multiply(element.getScreenCTM());
   const frame=drawing.viewBox.baseVal;
   const page=[frame.x,frame.y,frame.x+frame.width,frame.y+frame.height];
   const strict=Boolean(drawing.querySelector('[data-label-area]'));
   const geometry=Array.from(drawing.querySelectorAll(drawingEdges))
    .filter(element=>!element.closest('defs')&&document.defaultView.getComputedStyle(element).stroke!=='none').flatMap(element=>clippedEdges(element,toSheet,shadow));
   const labels=Array.from(drawing.querySelectorAll('text'),element=>label(element,toSheet,page,strict));
   const placed=[],conflicts=[];
   for(const type of ['fixed','text','dimension','marker','part']){
    for(const entry of labels.filter(item=>item.type===type)){
     if(!place(entry,placed,geometry)){
      conflicts.push(entry);
      placed.push(expand(entry.box,clearance));
     }
    }
   }
   if(conflicts.length){
    this.conflicts=conflicts.map(({text,isDimension})=>({
     kind:isDimension?'Maßzahl':'Beschriftung',text:text.textContent.trim()
    }));
    this.problem=this.conflicts[0].text;
    markConflicts(document,drawing,conflicts);
    this.preview=new XMLSerializer().serializeToString(drawing);
    return null;
   }
   return new XMLSerializer().serializeToString(drawing);
  },
  close(){host.remove();}
 };
}

export function reviewDrawingPages(document,pages,arrangementIssue=''){
 const layout=createDrawingSheetLayout(document);
 try{
  const sheets=pages.map((page,index)=>{
   const number=index+1;
   let svg=null,issue='';
   try{
    svg=layout.fit(page);
    if(!svg){
     svg=layout.preview;
     issue=[...new Set(layout.conflicts.map(({kind,text})=>
      'Zeichnungslayout auf Blatt '+number+': '+kind+' „'+text+'“ lässt sich nicht lesbar platzieren.'
     ))].join(' ');
    }
   }catch(error){
    console.warn('Zeichnungslayout auf Blatt '+number,error);
    issue='Das Zeichnungslayout auf Blatt '+number+' konnte nicht geprüft werden.';
   }
   return {number,svg,issue};
  });
  return {sheets,pages,issue:[arrangementIssue,...sheets.map(sheet=>sheet.issue)].filter(Boolean).join(' ')};
 }finally{layout.close();}
}

export function drawingSheetPreview(document,{number,svg,issue},alt='Werkzeichnung · Blatt '+number){
 const sheet=document.createElement('div');
 sheet.className='wdSheet';
 if(issue){
  const warning=document.createElement('p');
  warning.className='notice';
  warning.setAttribute('role','status');
  warning.textContent=issue;
  sheet.append(warning);
 }
 if(svg){
  const image=document.createElement('img');
  image.className='wdDrawingImage';
  image.alt=alt;
  image.loading='lazy';
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  sheet.append(image);
 }
 return sheet;
}

export function prepareDrawingPages(document,pages){
 const drawing=reviewDrawingPages(document,pages);
 if(drawing.issue)throw Error(drawing.issue);
 return drawing.sheets.map(sheet=>sheet.svg);
}
