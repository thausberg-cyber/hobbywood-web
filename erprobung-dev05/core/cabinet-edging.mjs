export const cabinetEdgeTypes=Object.freeze({
 solid:'Massivholzkante',
 thick:'Dickschichtkante',
 ironOn:'Bügelkante'
});

export const cabinetEdgeParts=Object.freeze([
 {id:'side-L',name:'Linke Seite',thicknessAxis:'X'},
 {id:'side-R',name:'Rechte Seite',thicknessAxis:'X'},
 {id:'top',name:'Oberboden',thicknessAxis:'Z'},
 {id:'bottom',name:'Unterboden',thicknessAxis:'Z'}
]);

export function usesCabinetEdging({materialKind,material}){
 return materialKind==='panel'||/(?:tischler|span)platte/iu.test(material??'');
}

export function cabinetEdges(thicknessAxis){
 const upright=thicknessAxis==='X';
 return [
  {id:'front',name:'Vorne',lengthAxis:upright?2:0},
  {id:'back',name:'Hinten',lengthAxis:upright?2:0},
  {id:upright?'top':'left',name:upright?'Oben':'Links',lengthAxis:1},
  {id:upright?'bottom':'right',name:upright?'Unten':'Rechts',lengthAxis:1}
 ];
}

export function cabinetEdging(input,parts){
 const selection={},schedule=[];
 if(!usesCabinetEdging(input))return {selection,schedule};
 for(const part of parts){
  if(part.material!=='caseMaterial'||!['X','Z'].includes(part.thicknessAxis)||
   !(cabinetEdgeParts.some(p=>p.id===part.id)||part.id.startsWith('interior-')))continue;
  const assigned=input.edgeBanding?.[part.id];
  for(const edge of cabinetEdges(part.thicknessAxis)){
   const type=assigned?.[edge.id];
   if(!Object.hasOwn(cabinetEdgeTypes,type))continue;
   (selection[part.id]??={})[edge.id]=type;
   schedule.push({
    partId:part.id,part:part.name,edge:edge.name,type,
    length:part.size[edge.lengthAxis],plateThickness:part.size['XYZ'.indexOf(part.thicknessAxis)]
   });
  }
 }
 return {selection,schedule};
}
