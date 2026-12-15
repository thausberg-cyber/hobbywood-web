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

