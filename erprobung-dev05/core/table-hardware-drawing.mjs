import {drawingTextField,drawingBlock,interruptedContour,leaderLine} from './drawing-lines.mjs?v=einzelne-textfelder';

const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const text=(x,y,value,cls='')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'">'+escape(value)+'</text>';
const wood=(points,waves,pattern)=>interruptedContour(points,waves,'',{fill:'url(#'+pattern+')'});
const steel=path=>'<path d="'+path+'" class="visible-edge" style="fill:#d7dbdc"/>';
const callout=(points,label)=>leaderLine(points,'surface')+text(points.at(-1)[0]+2,points.at(-1)[1]+.9,label);
const axis=(x,y,end)=>'<line x1="'+x+'" y1="'+y+'" x2="'+x+'" y2="'+end+'" style="stroke:#333;stroke-width:.2;stroke-dasharray:3 1 .5 1"/>';
const screw=(x,face,up)=>{
 const direction=up?-1:1;
 return '<path d="M '+(x-3)+' '+face+' L '+(x+3)+' '+face+' L '+(x+1.15)+' '+(face+direction*3)+
  ' L '+(x+1.15)+' '+(face+direction*16)+' L '+x+' '+(face+direction*19)+' L '+(x-1.15)+' '+(face+direction*16)+
  ' L '+(x-1.15)+' '+(face+direction*3)+' Z" class="visible-edge" style="fill:white"/>'+
  axis(x,face-direction*4,face+direction*23);
};

export function tableHardwareDrawing(fixing){
 const item=fixing?.article,points=fixing?.points.filter(point=>point.type==='sliding')??[];
 if(!item||!points.length)return '';
 const clip=!item.pivot;
 const defs='<defs><pattern id="table-mount-board" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'+
  '<path d="M 0 0 L 0 3" style="stroke:#818181;stroke-width:.22"/></pattern>'+
  '<pattern id="table-mount-apron" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">'+
  '<path d="M 0 0 L 0 3" style="stroke:#818181;stroke-width:.22"/></pattern></defs>';
 const board=wood([[28,72],[153,72],[153,101],[28,101]],[1,3],'table-mount-board');
 const apronPoints=clip?[[49,101],[80,101],[80,119],[69,119],[69,124],[80,124],[80,154],[49,154]]:
  [[49,101],[66,101],[66,106],[80,106],[80,154],[49,154]];
 const apron=wood(apronPoints,[apronPoints.length-2],'table-mount-apron');
 const connector=steel(clip?'M 70 120 H 79 L 94 101 H 111 V 104 H 96 L 81 123 H 70 Z':
  'M 66 101 H 108 V 106 H 66 Z');
 const hardware=screw(102,106,true)+(clip?'':screw(73,101,false));
 const captions=text(28,66,'Tischplatte','heading')+text(49,162,'Querzarge','heading')+
  callout(clip?[[75,122],[99,133],[112,133]]:[[68,104],[91,126],[112,126]],clip?'Eingriff in die Zargennut':'Eingelassener Beschlag')+
  callout([[102,94],[115,66],[128,66]],'Schraube in die Platte');
 const detail=clip?[
  'Nutbreite 2,38 mm · Nuttiefe 7,94 mm.',
  'Nutbezug ab Zargenoberkante 11,11 mm.',
  'Maße aus dem Montageblatt umgerechnet.'
 ]:item.id==='osborne-929'?[
  'Ausnehmung mit Forstnerbohrer Ø 19,05 mm.',
  'Tiefe etwas größer als die Beschlagdicke 3,18 mm.',
  'Großes Auge an der Zarge, kleines an der Platte.',
  'Schrauben passend zu Platte und Zarge wählen.'
 ]:[
  'Beschlag bündig in die Zargenoberkante einlassen.',
  'Beschlagdicke 2,78 mm laut Herstellerzeichnung.',
  'Senkungen zeigen in entgegengesetzte Richtungen.'
 ];
 const link='<a href="'+escape(item.instructions)+'" target="_blank">'+text(182,147,'Montageblatt des Herstellers','heading')+'</a>';
 const source=item.pivot?item.id==='osborne-929'?'assets.osbornewood.com · 929 Instructions':'go.rockler.com · 21650a.pdf':
  'go.rockler.com · Tabletop Fastener Instructions';
 return drawingBlock('table-hardware-mount','Montagedetail · Tischplattenbeschlag',
  defs+text(28,40,'Montage im Schnitt · Schema ohne Maßstab','heading')+
  text(28,48,'Gilt für '+points.map(point=>point.id).join(', ')+' aus der Unteransicht')+
  board+apron+connector+hardware+captions+
  drawingTextField('article','Beschlag und Montagehinweise',text(182,40,item.manufacturer+' · Art. '+item.article,'heading')+
  text(182,48,points.length+' Stück · '+item.name)+
  detail.map((line,index)=>text(182,65+index*7,line)).join('')+
  text(182,108,'Lage der Schrauben und Freigang am Werkstück')+
  text(182,114,'mit dem konkreten Beschlag prüfen.')+link+text(182,154,source)));
}
