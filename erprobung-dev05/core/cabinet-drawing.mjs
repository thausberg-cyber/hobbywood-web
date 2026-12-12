import {carcassLayouts} from './classical-carcass.mjs';
import {sockelPages} from './panel-plinth.mjs?v=sockel-gesamtblatt';
import {cabinetDoorSheet} from './cabinet-door-drawing.mjs?v=sockel-schnitt';

const de=value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const line=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const rect=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const text=(x,y,value)=>`<text x="${x}" y="${y}">${escape(value)}</text>`;

function frontElevation(input,result,x,y,scale){
 const {width,height,thickness}=input;
 const X=value=>x+value*scale, Y=value=>y+(height-value)*scale;
 const opening=rect(X(thickness),Y(height-thickness),(width-2*thickness)*scale,(height-2*thickness)*scale);
 const frontLine=(a,b,c,d)=>line(X(a),Y(b),X(c),Y(d));
 const layout=carcassLayouts[input.layout??'KO-01'];
 const seams=[['top',height,height-thickness],['bottom',0,thickness]].map(([edge,outer,inner])=>{
  if(layout[edge]==='mitre')return frontLine(0,outer,thickness,inner)+frontLine(width,outer,width-thickness,inner);
  if(['Fingerzinken','Schwalbenschwanzzinken'].includes(input.corner))return '';
  if(layout[edge]==='overlay')return frontLine(0,inner,thickness,inner)+frontLine(width,inner,width-thickness,inner);
  return frontLine(thickness,outer,thickness,inner)+frontLine(width-thickness,outer,width-thickness,inner);
 }).join('');
 const interior=result.parts
  .filter(part=>part.id.startsWith('interior-')||part.id.startsWith('shelf-')||['divider','stub'].includes(part.id))
  .sort((a,b)=>a.max[1]-b.max[1])
  .map(part=>`<g><title>${escape(part.name)}</title>${rect(X(part.origin[0]),Y(part.max[2]),part.size[0]*scale,part.size[2]*scale)}</g>`).join('');
 return rect(x,y,width*scale,height*scale)
  +`<defs><clipPath id="opening">${opening}</clipPath></defs><g class="interior" clip-path="url(#opening)">${interior}</g>`
  +opening+seams;
}

export function cabinetDrawingPages(input,result,title,plinth=null){
 const {width,height,depth}=input,totalHeight=plinth?.totalHeight??height;
 const fit=Math.max(width/108,depth/108,totalHeight/118);
 const denominator=[1,2,5,10,20,50,100].find(value=>value>=fit)??Math.ceil(fit);
 const s=1/denominator,front=29,side=165,top=43,bottom=top+height*s;
 const horizontal=(x,w,y)=>`<g class="dim">${line(x,y-5,x,y+2)}${line(x+w*s,y-5,x+w*s,y+2)}${line(x,y,x+w*s,y)}<text x="${x+w*s/2}" y="${y-1.6}" text-anchor="middle">${de(w)}</text></g>`;
 const vertical=`<g class="dim">${line(front-12,top,front-2,top)}${line(front-12,bottom,front-2,bottom)}${line(front-10,top,front-10,bottom)}<text transform="translate(${front-12},${(top+bottom)/2}) rotate(-90)" text-anchor="middle">${de(height)}</text></g>`;
 let base='';
 if(plinth){
  const {width:w,depth:d,height:h}=plinth.model.p;
  base=rect(front+plinth.origin[0]*s,bottom,w*s,h*s)+rect(side+(depth-plinth.origin[1]-d)*s,bottom,d*s,h*s);
 }
 let sideOutline=rect(side,top,depth*s,height*s);
 if(input.backMode==='applied'){
  const back=result.parts.find(part=>part.id==='back');
  const rearLine=side+(depth-back.max[1])*s;
  sideOutline+=line(rearLine,top,rearLine,bottom);
 }
 const page=result.door?cabinetDoorSheet(input,result.door,title,plinth):`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
 <style>text{font:4px Arial;fill:#222}rect,line{stroke:#222;stroke-width:.35;fill:none}clipPath rect,.interior rect{fill:white}.dim line{stroke-width:.2}</style>
 ${rect(6,6,285,198)}
 ${text(12,15,title)}${text(12,23,plinth?'Korpus mit Plattensockel · Gesamtzeichnung':'Korpus · Gesamtzeichnung')}
 ${text(front,35,'Vorderansicht · offener Korpus')}${text(side,35,'Seitenansicht von links')}
 ${frontElevation(input,result,front,top,s)}${sideOutline}${base}
 ${horizontal(front,width,top+totalHeight*s+10)}${horizontal(side,depth,top+totalHeight*s+10)}${vertical}
 ${plinth?text(12,184,'Gesamthöhe mit Sockel '+de(totalHeight)+' mm · Rücksprung umlaufend '+de(plinth.inset)+' mm'):''}
 ${text(12,196,'Planungsentwurf · Maßstab 1:'+denominator+' · Maße in mm')}
 </svg>`;
 return plinth?[page,...sockelPages(plinth.model,{title:title+' · Plattensockel',status:'Planungsentwurf',compact:true})]:[page];
}
