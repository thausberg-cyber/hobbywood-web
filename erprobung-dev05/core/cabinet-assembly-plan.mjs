import {decorColors,decorFor} from './preview-decor.mjs?v=bauhaus-dekore';

const fmt=value=>Number(value).toLocaleString('de-DE',{maximumFractionDigits:1});
const xml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
const rgb=values=>'rgb('+values.join(',')+')';

// Dimensioned plan of the currently supported straight cabinet run. Coordinates
// come from cabinetAssembly; this view does not introduce a second layout model.
export function cabinetAssemblyPlanSvg(settings,result){
 const modules=result.modules,standing=modules.map((module,i)=>({module,unit:settings.units[i],index:i+1})).filter(item=>item.module.mountingHeight==null);
 const hanging=modules.map((module,i)=>({module,unit:settings.units[i],index:i+1})).filter(item=>item.module.mountingHeight!=null);
 const plates=result.parts.filter(part=>part.id.endsWith('cabinet-worktop')&&part.max);
 const left=Math.min(0,...plates.map(part=>part.origin[0])),right=Math.max(result.width,...plates.map(part=>part.max[0]));
 const minY=Math.min(result.wallY,...modules.map(module=>module.rear),...plates.map(part=>part.origin[1]));
 const maxY=Math.max(...modules.map(module=>module.finishedFront),...plates.map(part=>part.max[1]));
 const scale=Math.min(.8,Math.max(.22,960/Math.max(1,right-left)));
 const margin=64,width=Math.max(760,2*margin+(right-left)*scale+75);
 const x0=margin+(width-(2*margin+(right-left)*scale+75))/2;
 const x=value=>x0+(value-left)*scale;
 const depth=(maxY-minY)*scale;
 const body=[];
 const line=(x1,y1,x2,y2,stroke='#59645d',thickness=1)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${thickness}"/>`;
 const label=(x,y,text,anchor='middle',size=12)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="#18241e">${xml(text)}</text>`;
 const dimension=(a,b,y,text)=>{
  if(b-a<20)return label((a+b)/2,y-5,text);
  return line(a,y,b,y)+line(a,y-5,a,y+5)+line(b,y-5,b,y+5)+label((a+b)/2,y-6,text);
 };
 function row(items,top,heading,includePlates){
  body.push(label(x0,top-44,heading,'start',16));
  const y=value=>top+(value-minY)*scale;
  const frontEdge=items.length?Math.max(...items.map(({module})=>module.finishedFront)):maxY;
  if(includePlates)for(const part of plates){
   const px=x(part.origin[0]),py=y(part.origin[1]);
   body.push(`<rect x="${px}" y="${py}" width="${(part.max[0]-part.origin[0])*scale}" height="${(part.max[1]-part.origin[1])*scale}" fill="#e2e8e4" stroke="#5d6963" stroke-width="1.5" stroke-dasharray="5 3"/>`);
  }
  for(const {module,unit,index} of items){
   const bx=x(module.x),by=y(module.rear),bw=module.width*scale,bh=(module.front-module.rear)*scale;
   const decor=decorFor({previewDecor:unit.input.previewDecor,previewMaterial:unit.input.material});
   const fill=rgb(decorColors[decor]??[225,215,196]);
   body.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${fill}" fill-opacity="0.82" stroke="#293b31" stroke-width="1.5"/>`);
   if(bw>36&&bh>26)body.push(label(bx+bw/2,by+Math.max(18,bh/2-2),index+'. '+(module.mountingHeight!=null?'Hänge':'Korpus'), 'middle',11));
   if(bw>70&&bh>42)body.push(label(bx+bw/2,by+Math.max(34,bh/2+13),'T '+fmt(module.front-module.rear),'middle',11));
   if(module.mountingHeight!=null&&bw>75&&bh>65)body.push(label(bx+bw/2,by+bh-9,'OK '+fmt(module.mountingHeight),'middle',10));
   body.push(dimension(bx,bx+bw,top+depth+39,fmt(module.width)));
  }
  body.push(`<line x1="${x(0)}" y1="${y(result.wallY)}" x2="${x(result.width)}" y2="${y(result.wallY)}" stroke="#28493a" stroke-width="2" stroke-dasharray="6 3"/>`,
   label(x0,y(result.wallY)-7,'Wand','start',11));
  body.push(line(x(0),y(frontEdge)+7,x(result.width),y(frontEdge)+7,'#8e9992',1.5),
   label(x(result.width),y(frontEdge)+22,'fertige Vorderkante','end',11));
  body.push(dimension(x(0),x(result.width),top-18,'Gesamtbreite '+fmt(result.width)+' mm'));
  if(items.length){
   const dx=x(right)+17;
   body.push(line(dx,top,dx,top+depth)+line(dx-5,top,dx+5,top)+line(dx-5,top+depth,dx+5,top+depth),
    label(dx+9,top+depth/2,'T '+fmt(maxY-minY),'start',11));
  }
  if(includePlates&&plates.length){
   body.push(label(x0,top+depth+63,'Gestrichelt: Arbeitsplatte mit Überständen','start',11));
   plates.forEach((part,i)=>body.push(label(x0,top+depth+81+17*i,
    'Arbeitsplatte '+(i+1)+': '+fmt(part.max[0]-part.origin[0])+' × '+fmt(part.max[1]-part.origin[1])+' mm (B × T)','start',11)));
  }
  if(!items.length)body.push(label(x0,top+25,'Keine Korpusse in dieser Ebene','start',12));
 }
 const firstTop=76;
 row(standing,firstTop,'Stehende Korpusse · Draufsicht',true);
 const secondTop=firstTop+depth+121+plates.length*17;
 if(hanging.length)row(hanging,secondTop,'Hängeschränke · Draufsicht (gleiche Breitenachse)',false);
 const height=(hanging.length?secondTop:firstTop)+depth+85+(hanging.length?0:plates.length*17);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}" height="${Math.ceil(height)}" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}" role="img" aria-label="Bemaßte Draufsicht der Baugruppe"><rect width="100%" height="100%" fill="#fafaf7"/><g font-family="Arial, sans-serif">${body.join('')}</g></svg>`;
}
