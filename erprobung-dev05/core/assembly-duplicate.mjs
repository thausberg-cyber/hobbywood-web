export function assemblyVariant(source,{projects=[],assembly=source?.assembly,thumbnail,summary,title:variantBase,id,now=new Date().toISOString()}={}){
 if(!source?.assembly||!assembly)throw Error('Speichere die Baugruppe zuerst, bevor du eine Variante anlegst.');
 if(!id||id===source.id)throw Error('Für die Variante wird eine neue Projektkennung benötigt.');
 const base=String(variantBase||source.customTitle||source.title||'Baugruppe').trim().replace(/ \(Variante(?: \d+)?\)$/u,'');
 const used=new Set(projects.map(p=>String(p.customTitle||p.title||'').toLocaleLowerCase('de-DE')));
 let title=base+' (Variante)',number=2;
 while(used.has(title.toLocaleLowerCase('de-DE'))){title=base+' (Variante '+number+')';number++;}
 const copy=structuredClone(source);
 Object.assign(copy,{id,title,customTitle:title,createdAt:now,updatedAt:now,
  assembly:structuredClone(assembly),assemblyRevision:1,
  assemblySummary:summary??source.assemblySummary});
 if(thumbnail!==undefined)copy.statusImage=thumbnail?{revision:1,dataUrl:thumbnail,view:'assembly-front'}:null;
 else if(copy.statusImage)copy.statusImage={...copy.statusImage,revision:1};
 return copy;
}

// An already open app tab can still have the previous HTML while loading a newer editor module.
export async function duplicateAssemblyFromOpenPage(source,changes){
 const host=globalThis;
 for(const name of ['dbGetProjects','dbPutProject','updateSaved','renderProjects','openAssembly'])
  if(typeof host[name]!=='function')throw Error('Bitte die Baugruppe speichern und die App-Seite neu laden.');
 const projects=await host.dbGetProjects();
 const id=host.crypto?.randomUUID?.()??'p-'+Date.now()+'-'+Math.random().toString(16).slice(2);
 const copy=assemblyVariant(source,{projects,id,now:new Date().toISOString(),...changes});
 await host.dbPutProject(copy);
 await host.updateSaved();
 await host.renderProjects();
 await host.openAssembly(copy,copy.assembly.kind??'cabinet',copy.collectionId??null);
 return copy;
}
