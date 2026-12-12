import {workshopElement as el} from './workshop-shell.mjs?v=full-talk';
import {cabinetAssembly,assemblyDefaults,cabinetPlinthDefaults,worktopDefaults} from './core/cabinet-assembly.mjs?v=hochschrank';
import {render} from './core/renderer.mjs';

const de=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2});
const size=values=>values.map(de).join(' × ')+' mm';

export function paintAssembly(canvas,result,width,height,view='cabinetFront'){
 canvas.width=width;canvas.height=height;
 const image=render(result,{width,height,view});
 canvas.getContext('2d').putImageData(new ImageData(image.pixels,width,height),0,0);
}

export function mountAssembly(root,{project,sources,confirmCabinet,mountCabinet,save}){
 const draft=structuredClone(project.assembly??assemblyDefaults);
 const name=el('input',{type:'text'});
 name.value=project.title||'Neue Baugruppe';
 const source=el('select',{'aria-label':'Gespeicherter Korpus'});
 for(const p of sources)source.append(el('option',{value:p.id,text:(p.customTitle||p.title)+' · '+size([p.classicalCabinet.input.width,p.classicalCabinet.input.height,p.classicalCabinet.input.depth])}));
 const add=el('button',{class:'secondary',type:'button',text:'Korpus hinzufügen'});
 const rows=el('div'),attachmentBox=el('div',{class:'card'}),output=el('div');
 const overview=el('div'),editor=el('div',{hidden:''});
 const status=el('p',{class:'hint',role:'status'}),keep=el('button',{class:'primary',type:'button',text:'Baugruppe speichern'});
 const field=(label,control)=>el('label',{class:'field',text:label},[control]);
 const number=(value,label,onInput)=>{
  const input=el('input',{type:'number',step:'any',min:'0','aria-label':label});
  input.value=value;
  input.oninput=()=>{onInput(input.valueAsNumber);preview();};
  return input;
 };
 let latest=null,busy=false;
 add.disabled=!sources.length;
 add.onclick=()=>{
  const p=sources.find(p=>p.id===source.value);
  if(!p)return;
  draft.units.push({title:p.customTitle||p.title||'Korpus',revision:p.classicalCabinet.revision,
   input:structuredClone(p.classicalCabinet.input),gap:0});
  drawRows();preview();
 };
 function rowsButton(label,action){
  const button=el('button',{class:'ghost small',type:'button',text:label});
  button.onclick=()=>{action();drawRows();preview();};
  return button;
 }
 function editUnit(unit,i){
  if(busy)return;
  overview.hidden=true;editor.hidden=false;
  const panel=el('div'),heading=el('h2',{text:'Korpus '+(i+1)+' · '+unit.title});
  editor.replaceChildren(heading,panel);
  function close(){
   editor.hidden=true;editor.replaceChildren();overview.hidden=false;
   drawRows();preview();
   rows.children[i]?.querySelector('button')?.focus();
  }
  mountCabinet(panel,{
   load:()=>({input:structuredClone(unit.input),revision:unit.revision,title:unit.title}),
   initial:'project',backLabel:'Zurück zur Baugruppe',back:close,active:()=>!editor.hidden&&panel.isConnected,
   save:async state=>{
    unit.input=state.input;unit.revision=state.revision;
    close();
    if(latest)status.textContent='Korpus '+(i+1)+' übernommen. Speichere die Baugruppe, um die Änderungen zu behalten.';
   }
  });
  heading.scrollIntoView({block:'start'});
 }
 function drawRows(){
  rows.replaceChildren(...draft.units.map((unit,i)=>{
   const move=direction=>{
    const j=i+direction;
    [draft.units[i],draft.units[j]]=[draft.units[j],draft.units[i]];
   };
   const earlier=rowsButton('Nach links',()=>move(-1)),later=rowsButton('Nach rechts',()=>move(1));
   earlier.disabled=i===0;later.disabled=i===draft.units.length-1;
   const duplicate=el('button',{class:'secondary small',type:'button',text:'Korpus duplizieren'});
   duplicate.onclick=()=>{
    draft.units.splice(i+1,0,{...structuredClone(unit),gap:0});
    drawRows();preview();
    rows.children[i+1]?.querySelector('input[type="number"]')?.focus();
    if(latest)status.textContent=unit.title+' als Korpus '+(i+2)+' eingefügt. Speichere die Baugruppe, um die Kopie zu behalten.';
   };
   const edit=el('button',{class:'secondary small',type:'button',text:'Korpus bearbeiten','aria-label':'Korpus '+(i+1)+' bearbeiten'});
   edit.onclick=()=>editUnit(unit,i);
   const controls=[edit,duplicate,earlier,later,rowsButton('Entfernen',()=>draft.units.splice(i,1))];
   const doorFields=[];
   if(unit.input.door&&(unit.input.door.count??1)===1){
    const hinge=el('select',{'aria-label':'Türanschlag Korpus '+(i+1)},[
     el('option',{value:'left',text:'DIN links'}),el('option',{value:'right',text:'DIN rechts'})
    ]);
    hinge.value=unit.input.door.hingeSide??'left';
    hinge.onchange=()=>{
     unit.input.door={...unit.input.door,hingeSide:hinge.value};
     preview();
    };
    doorFields.push(field('Türanschlag',hinge));
   }
   return el('div',{class:'card'},[
    el('h3',{text:(i+1)+'. '+unit.title}),el('p',{class:'hint',text:'Projektstand '+unit.revision}),
    ...doorFields,
    ...(i?[field('Abstand zum linken Korpus (mm)',number(unit.gap,'Abstand vor Korpus '+(i+1),n=>{unit.gap=n;}))]:[]),
    el('div',{class:'miniActions'},controls)
   ]);
  }));
 }
 function attachment(key,label,defaults,fields){
  const checkbox=el('input',{type:'checkbox'}),controls=el('div',{class:'kc-project-grid'});
  const values={...defaults,...draft[key]};
  checkbox.checked=!!draft[key];controls.hidden=!checkbox.checked;
  checkbox.onchange=()=>{
   draft[key]=checkbox.checked?{...values}:null;
   controls.hidden=!checkbox.checked;
   preview();
  };
  for(const [id,title] of fields)controls.append(field(title,number(values[id],title,n=>{
   values[id]=n;if(draft[key])draft[key][id]=n;
  })));
  const material=el('input',{type:'text',placeholder:'Werkstoff des ersten Korpus'});
  material.value=values.material??'';
  material.oninput=()=>{values.material=material.value;if(draft[key])draft[key].material=material.value;preview();};
  controls.append(field('Werkstoff · '+label,material));
  attachmentBox.append(el('label',{class:'field'},[checkbox,' '+label]),controls);
 }
 attachment('plinth','Durchgehender Sockel',cabinetPlinthDefaults,[['height','Sockelhöhe (mm)'],['inset','Umlaufender Rücksprung (mm)']]);
 attachment('worktop','Durchgehende Arbeitsplatte',worktopDefaults,[['thickness','Plattendicke (mm)'],['left','Überstand links (mm)'],
  ['right','Überstand rechts (mm)'],['rear','Überstand hinten (mm)'],['front','Überstand vor der fertigen Front (mm)']]);

 function preview(){
  latest=null;output.replaceChildren();keep.disabled=true;
  try{
   latest=cabinetAssembly(draft,confirmCabinet);
   const canvas=el('canvas',{'aria-label':'Räumliche Gesamtansicht'});
   canvas.style.cssText='max-width:100%;height:auto;';
   paintAssembly(canvas,latest,800,400);
   const bounds=size([latest.extentWidth,latest.height,latest.extentDepth]);
   output.append(el('div',{class:'card'},[el('h2',{text:'Gesamtansicht'}),
    el('p',{text:'Gesamtmaß · '+bounds+' (B × H × T)'}),canvas]));
   const list=el('details',{class:'card',open:''},[el('summary',{text:'Gemeinsame Zuschnittliste'})]);
   const cuts=(title,parts)=>[el('h3',{text:title}),el('ul',{},parts.map(p=>el('li',{text:p.name+' · '+size(p.dimensions)+(p.material?' · '+p.material:'')})))];
   for(const [i,m] of latest.modules.entries())list.append(...cuts((i+1)+'. '+m.title,m.cuts));
   if(latest.cuts.length)list.append(...cuts('Durchgehende Anbauteile',latest.cuts));
   output.append(list);
   status.textContent=draft.worktop||draft.plinth?'Einzelne Sockel oder Platten werden in der Baugruppe durch das entsprechende durchgehende Teil ersetzt.':'';
   keep.disabled=busy;
  }catch(error){status.textContent=error.message;}
 }
 keep.onclick=async()=>{
  if(!latest||busy)return;
  const title=name.value.trim()||'Neue Baugruppe',snapshot=structuredClone(draft),result=latest;
  busy=true;keep.disabled=true;
  try{
   const thumb=document.createElement('canvas');
   paintAssembly(thumb,result,360,260);
   await save({title,assembly:snapshot,thumbnail:thumb.toDataURL('image/png'),
    summary:result.modules.length+' Korpusse · '+size([result.extentWidth,result.height,result.extentDepth])+' (B × H × T)'});
   status.textContent='Baugruppe gespeichert.';
  }catch(error){status.textContent='Speichern: '+error.message;}
  finally{busy=false;keep.disabled=!latest;}
 };
 overview.replaceChildren(el('h1',{text:'Baugruppen zusammenstellen'}),field('Name der Baugruppe',name),
  el('div',{class:'card'},[field('Korpus aus „Meine Projekte“',source),add,
   ...(!sources.length?[el('p',{class:'hint',text:'Speichere zuerst einen klassischen Korpus unter „Meine Projekte“. Daten bereits gespeicherter Korpusse werden als Projektstand übernommen.'})]:
    [el('p',{class:'hint',text:'Korpusse werden an der fertigen Vorderkante ausgerichtet. Mit „Korpus duplizieren“ setzt du eine Kopie direkt rechts neben das gewählte Element.'})]),rows]),
  attachmentBox,status,keep,output);
 root.replaceChildren(overview,editor);
 drawRows();preview();
}
