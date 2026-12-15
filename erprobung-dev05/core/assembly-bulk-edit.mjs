import {handleSettings} from './cabinet-handles.mjs?v=griffposition-je-tuer';

export function applyAssemblyBulkEdit(assembly,{material='',materialKind='',handleType='keep',worktopMaterial=''}={}){
 const next=structuredClone(assembly);
 const wood=material.trim(),plate=worktopMaterial.trim();
 if(!next.units?.length)throw Error('Füge zuerst Korpusse zur Baugruppe hinzu.');
 if(!wood&&!plate&&handleType==='keep')throw Error('Wähle mindestens eine gemeinsame Änderung.');
 if(materialKind&&!wood)throw Error('Die Werkstoffgruppe zusammen mit einem Werkstoff festlegen.');
 if(materialKind&&!['wood','technicalWood','panel'].includes(materialKind))throw Error('Werkstoffgruppe prüfen.');
 if(!['keep','knob','pull','none'].includes(handleType))throw Error('Griffart prüfen.');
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
  if(plate&&input.worktop){input.worktop.material=plate;plates++;}
 }
 if(wood&&next.plinth)next.plinth.material=wood;
 if(plate){
  if(next.worktop){next.worktop.material=plate;plates++;}
  for(const section of next.worktops??[]){section.material=plate;plates++;}
  if(!plates)throw Error('In der Baugruppe ist noch keine Arbeitsplatte vorhanden. Lege sie unter „Gemeinsame Anbauteile“ oder an einem Korpus an.');
 }
 if(handleType!=='keep'&&!fronts)throw Error('In der Baugruppe gibt es keine Drehtür oder Schubkastenfront für Griffe.');
 return {assembly:next,affected:{units:next.units.length,fronts,plates}};
}
