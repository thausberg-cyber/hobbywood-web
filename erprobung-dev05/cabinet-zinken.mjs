import {zinkenTeilung} from './core/zinken-teilung.mjs';
import {dovetailViews} from './core/dovetail-views.mjs';
import {technicalLineStyles} from './core/drawing-lines.mjs?v=blattanordnung';
import {baseDrawing} from './open-base.mjs?v=wangen-und-fuesse';
import {zinkenMethodOptions,zinkenDetail} from './wangen-corners.mjs?v=korpus-zinken';

export const cabinetZinkenKind=corner=>corner==='Fingerzinken'?'finger':corner==='Schwalbenschwanzzinken'?'dovetail':null;
export const cabinetZinkenMethods=corner=>zinkenMethodOptions(cabinetZinkenKind(corner));
export const cabinetZinkenMethodIssue=input=>cabinetZinkenKind(input.corner)&&!cabinetZinkenMethods(input.corner).some(([method])=>method===input.zinkenMethod)
 ?'Bitte unter „Projekt → Fertigungsart“ die Fertigungsart der Zinken wählen.':'';

export function cabinetZinkenSheet(input,result,title){
 const kind=cabinetZinkenKind(input.corner);
 if(!kind)return null;
 const {shellDepth:depth,thickness}=result.parameters;
 const dovetail=kind==='dovetail';
 let count,pitch,tails,pins,tailsOnSides=false;
 if(dovetail){
  const view=dovetailViews(result);
  tailsOnSides=view.tailPart==='side-L';
  count=view.count;pitch=result.parameters.dovetailPitch;
  const strips=(outer,inner)=>outer.map((edge,i)=>({outer:edge,inner:inner[i]}));
  tails=strips(view.outerTails,view.innerTails);pins=strips(view.outerPins,view.innerPins);
 }else{
  count=result.parameters.fingerCount;pitch=result.parameters.fingerPitch;
  const sections=zinkenTeilung(depth,count),sideStarts=(input.fingerStart??'sides')==='sides';
  pins=sections.filter((_,i)=>(i%2===0)===sideStarts);
  tails=sections.filter((_,i)=>(i%2===0)!==sideStarts);
 }
 const board=tailsOnSides?'Korpusseite':'Konstruktionsboden',side=tailsOnSides?'Konstruktionsboden':'Korpusseite';
 const detail=zinkenDetail({depth,wangeThickness:thickness},{
  kind,method:input.zinkenMethod,thickness,count,pitch,tails,pins,inputs:{tailCount:tails.length,tailSlope:input.dovetailSlope??7},
  captions:{tails:board+' · '+(dovetail?'Schwalben':'Fingerzinken'),pins:side+' · '+(dovetail?'Zinken':'Gegenform'),
   end:'Stirnansicht · '+side,tailNote:'Brettflächenansicht · '+board,pinNote:'Außenansicht · '+side,
   extra:'Teilung für Ober- und Unterboden'}
 });
 const {rect,line,text}=baseDrawing;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><defs>'+
  '<pattern id="cabinet-zinken-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><path d="M0 2.5L2.5 0" stroke="#777" stroke-width=".15"/></pattern></defs><style>'+
  technicalLineStyles+'text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.cut{fill:url(#cabinet-zinken-hatch);stroke:#181818;stroke-width:.35}.measure{paint-order:stroke;stroke:white;stroke-width:.55}</style>'+
  rect(6,6,285,198,'border')+line(6,26,291,26,'border')+text(12,14,title,'heading')+detail+'</svg>';
}
