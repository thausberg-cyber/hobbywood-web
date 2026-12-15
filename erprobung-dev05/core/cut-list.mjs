export function groupCuts(cuts){
 const grouped=new Map();
 for(const cut of cuts){
  const material=cut.material?.trim()??'';
  const decor=cut.decor??'';
  const key=JSON.stringify([cut.dimensions,material.toLocaleLowerCase('de-DE'),decor]);
  if(!grouped.has(key))grouped.set(key,{material,decor,dimensions:cut.dimensions,quantity:0,names:new Map()});
  const group=grouped.get(key),quantity=cut.quantity??1;
  group.quantity+=quantity;
  group.names.set(cut.name,(group.names.get(cut.name)??0)+quantity);
 }
 return [...grouped.values()].map(group=>({...group,names:[...group.names]}));
}
