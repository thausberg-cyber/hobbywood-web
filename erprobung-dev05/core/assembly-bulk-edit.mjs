import {handleSettings} from './cabinet-handles.mjs?v=griffposition-je-tuer';
import {decorColors} from './preview-decor.mjs?v=bauhaus-dekore';

export function applyAssemblyBulkEdit(assembly,{material='',materialKind='',handleType='keep',worktopMaterial='',decor='',worktopDecor='',doorMaterial='',doorDecor='',drawerMaterial='',drawerDecor='',plinthMaterial='',plinthDecor=''}={}){
 const next=structuredClone(assembly);
 const wood=material.trim(),plate=worktopMaterial.trim(),doorWood=doorMaterial.trim(),drawerWood=drawerMaterial.trim(),plinthWood=plinthMaterial.trim();
 if(!next.units?.length)throw Error('Füge zuerst Korpusse zur Baugruppe hinzu.');
 if(!wood&&!materialKind&&!plate&&!doorWood&&!drawerWood&&!plinthWood&&handleType==='keep'&&!decor&&!worktopDecor&&!doorDecor&&!drawerDecor&&!plinthDecor)throw Error('Wähle mindestens eine gemeinsame Änderung.');
 if(materialKind&&!['wood','technicalWood','panel'].includes(materialKind))throw Error('Werkstoffgruppe prüfen.');
 if(!['keep','knob','pull','none'].includes(handleType))throw Error('Griffart prüfen.');
 for(const [name,value] of [['Korpus',decor],['Tür',doorDecor],['Schubkastenfront',drawerDecor],['Sockel',plinthDecor]])
  if(value&&value!=='auto'&&!Object.hasOwn(decorColors,value))throw Error(name+'dekor prüfen.');
 if(worktopDecor&&worktopDecor!=='auto'&&!Object.hasOwn(decorColors,worktopDecor))throw Error('Arbeitsplattendekor prüfen.');
 let fronts=0,plates=0,doors=0,drawers=0,plinths=0;
 for(const unit of next.units){
  const input=unit.input;
  if(wood)input.material=wood;
  if(materialKind)input.materialKind=materialKind;
  if(decor)input.previewDecor=decor==='auto'?null:decor;
  else if(wood&&input.previewDecor==null)input.previewDecor='raw';
  if((doorWood||doorDecor)&&input.door){
   if(doorWood){input.door.material=doorWood;delete input.door.leafMaterials;}
   if(doorDecor)input.door.previewDecor=doorDecor==='auto'?null:doorDecor;
   else if(doorWood&&input.door.previewDecor==null)input.door.previewDecor='raw';
   doors++;
  }
  if((drawerWood||drawerDecor)&&input.drawer){
   if(drawerWood)input.drawer.frontMaterial=drawerWood;
   if(drawerDecor)input.drawer.previewDecor=drawerDecor==='auto'?null:drawerDecor;
   else if(drawerWood&&input.drawer.previewDecor==null)input.drawer.previewDecor='raw';
   drawers++;
  }
  if((plinthWood||plinthDecor)&&input.plinth){
   if(plinthWood)input.plinth.material=plinthWood;
   if(plinthDecor)input.plinth.previewDecor=plinthDecor==='auto'?null:plinthDecor;
   else if(plinthWood&&input.plinth.previewDecor==null)input.plinth.previewDecor='raw';
   plinths++;
  }
  if(handleType!=='keep'){
   input.handles={...input.handles};
   for(const key of ['door','drawer']){
    if(!input[key])continue;
    fronts++;
    if(handleType==='none'){
     delete input.handles[key];if(key==='door')delete input.handles.doorLeaves;
     continue;
    }
    const settings=handleSettings(input.handles,key);
    input.handles[key]={...settings,type:handleType,reference:'first'};
   }
   if(!Object.keys(input.handles).length)delete input.handles;
  }
  if((plate||worktopDecor)&&input.worktop){
   if(plate)input.worktop.material=plate;
   if(worktopDecor)input.worktop.previewDecor=worktopDecor==='auto'?null:worktopDecor;
   else if(input.worktop.previewDecor==null)input.worktop.previewDecor='raw';
   plates++;
  }
 }
 if((plinthWood||plinthDecor)&&next.plinth){
  if(plinthWood)next.plinth.material=plinthWood;
  if(plinthDecor)next.plinth.previewDecor=plinthDecor==='auto'?null:plinthDecor;
  else if(next.plinth.previewDecor==null)next.plinth.previewDecor='raw';
  plinths++;
 }
 if((doorWood||doorDecor)&&!doors)throw Error('In der Baugruppe ist keine Drehtür vorhanden.');
 if((drawerWood||drawerDecor)&&!drawers)throw Error('In der Baugruppe ist kein Schubkastenfrontdoppel vorhanden.');
 if((plinthWood||plinthDecor)&&!plinths)throw Error('In der Baugruppe ist kein Sockel vorhanden.');
 if(plate){
  if(next.worktop){next.worktop.material=plate;if(!worktopDecor&&next.worktop.previewDecor==null)next.worktop.previewDecor='raw';plates++;}
  for(const section of next.worktops??[]){section.material=plate;if(!worktopDecor&&section.previewDecor==null)section.previewDecor='raw';plates++;}
  if(!plates)throw Error('In der Baugruppe ist noch keine Arbeitsplatte vorhanden. Lege sie unter „Gemeinsame Anbauteile“ oder an einem Korpus an.');
 }
 if(worktopDecor){
  if(next.worktop){next.worktop.previewDecor=worktopDecor==='auto'?null:worktopDecor;if(!plate)plates++;}
  for(const section of next.worktops??[]){section.previewDecor=worktopDecor==='auto'?null:worktopDecor;if(!plate)plates++;}
 }
 if(worktopDecor&&!plates)throw Error('In der Baugruppe ist noch keine Arbeitsplatte vorhanden.');
 if(handleType!=='keep'&&!fronts)throw Error('In der Baugruppe gibt es keine Drehtür oder Schubkastenfront für Griffe.');
 return {assembly:next,affected:{units:next.units.length,fronts,plates,doors,drawers,plinths}};
}
