import {handleSettings} from './cabinet-handles.mjs?v=griffposition-je-tuer';

export function applyAssemblyBulkEdit(assembly,{material='',materialKind='',handleType='keep',worktopMaterial='',decor='',worktopDecor=''}={}){
 const next=structuredClone(assembly);
 const wood=material.trim(),plate=worktopMaterial.trim();
 if(!next.units?.length)throw Error('Füge zuerst Korpusse zur Baugruppe hinzu.');
 if(!wood&&!plate&&handleType==='keep'&&!decor&&!worktopDecor)throw Error('Wähle mindestens eine gemeinsame Änderung.');
 if(materialKind&&!wood)throw Error('Die Werkstoffgruppe zusammen mit einem Werkstoff festlegen.');
 if(materialKind&&!['wood','technicalWood','panel'].includes(materialKind))throw Error('Werkstoffgruppe prüfen.');
 if(!['keep','knob','pull','none'].includes(handleType))throw Error('Griffart prüfen.');
 if(decor&&!['auto','uLight','oak','dark','sage'].includes(decor))throw Error('Korpusdekor prüfen.');
 if(worktopDecor&&!['auto','stone','concrete','terrazzo','slate'].includes(worktopDecor))throw Error('Arbeitsplattendekor prüfen.');
 let fronts=0,plates=0;
 for(const unit of next.units){
  const input=unit.input;
  if(wood){
   input.material=wood;
   if(materialKind)input.materialKind=materialKind;
   if(input.door){input.door.material=wood;delete input.door.leafMaterials;}
   if(input.drawer)input.drawer.frontMaterial=wood;
   if(input.plinth)input.plinth.material=wood;
  }
  if(wood||decor)input.previewDecor=decor&&decor!=='auto'?decor:null;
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
  if((plate||worktopDecor)&&input.worktop){if(plate)input.worktop.material=plate;input.worktop.previewDecor=worktopDecor&&worktopDecor!=='auto'?worktopDecor:null;plates++;}
 }
 if(wood&&next.plinth)next.plinth.material=wood;
 if(plate){
  if(next.worktop){next.worktop.material=plate;if(!worktopDecor)next.worktop.previewDecor=null;plates++;}
  for(const section of next.worktops??[]){section.material=plate;if(!worktopDecor)section.previewDecor=null;plates++;}
  if(!plates)throw Error('In der Baugruppe ist noch keine Arbeitsplatte vorhanden. Lege sie unter „Gemeinsame Anbauteile“ oder an einem Korpus an.');
 }
 if(worktopDecor){
  if(next.worktop){next.worktop.previewDecor=worktopDecor==='auto'?null:worktopDecor;if(!plate)plates++;}
  for(const section of next.worktops??[]){section.previewDecor=worktopDecor==='auto'?null:worktopDecor;if(!plate)plates++;}
 }
 if(worktopDecor&&!plates)throw Error('In der Baugruppe ist noch keine Arbeitsplatte vorhanden.');
 if(handleType!=='keep'&&!fronts)throw Error('In der Baugruppe gibt es keine Drehtür oder Schubkastenfront für Griffe.');
 return {assembly:next,affected:{units:next.units.length,fronts,plates}};
}
