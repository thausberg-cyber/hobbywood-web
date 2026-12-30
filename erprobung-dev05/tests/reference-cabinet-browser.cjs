/* Reference cabinet migration against a real older app build.
 * Usage: node erprobung-dev05/tests/reference-cabinet-browser.cjs CURRENT_DOCROOT OLD_DOCROOT
 * BROWSER=webkit or CHROMIUM_EXECUTABLE=/usr/bin/chromium optional.
 * Disposable test project: not a user's actual exported project.
 */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const roots={after:path.resolve(process.argv[2]||'.'),before:path.resolve(process.argv[3]||'.')};
assert.notEqual(roots.after,roots.before,'Provide the older app independently');
const server=http.createServer(async(req,res)=>{
 try{
  const [,version,relative]=decodeURIComponent(new URL(req.url,'http://localhost').pathname).match(/^\/(before|after)\/(.*)$/)||[];
  const root=roots[version],file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep))throw Error('not found');
  res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
  res.setHeader('cache-control','no-store');res.end(await fs.readFile(file));
 }catch(e){res.writeHead(404);res.end('Not found');}
});
const screen=page=>page.locator('.screen.active');
const label=(page,text)=>screen(page).getByLabel(text,{exact:true});
const button=(page,text)=>screen(page).getByRole('button',{name:text,exact:true});
const tab=(page,text)=>screen(page).locator('.tabs:visible button,.kc-tabs:visible button').filter({hasText:new RegExp('^'+text+'$')});
const read=(page,id)=>page.evaluate(id=>dbGetProject(id),id);
const waitSaved=(page,id,revision)=>page.waitForFunction(async({id,revision})=>(await dbGetProject(id))?.classicalCabinet?.revision>=revision,{id,revision});
const json=x=>JSON.parse(JSON.stringify(x));
function contains(actual,expected,location='input'){
 if(expected===null||typeof expected!=='object'||Array.isArray(expected))return assert.deepEqual(actual,expected,location);
 assert.ok(actual&&typeof actual==='object',location);
 for(const [key,value] of Object.entries(expected))contains(actual[key],value,location+'.'+key);
}
async function contextFor(browser,origin){
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 const errors=[],alerts=[];await context.route('**/*',route=>{
  const url=route.request().url();
  if(url.startsWith(origin+'/'))return route.continue();
  if(url.endsWith('/__auth_probe'))return route.fulfill({status:200,body:'{}',headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'*'}});
  return route.abort();
 });
 const page=await context.newPage();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{alerts.push(d.message());await d.dismiss();});
 return {context,page,errors,alerts};
}
async function login(page,origin,version){
 await page.goto(origin+'/'+version+'/erprobung-dev05/index.html');
 await page.locator('#secureCode').fill('offline-browser-test');await page.locator('#secureSubmit').click();await page.locator('#secureGate').waitFor({state:'hidden'});
}
async function reopen(page,id){
 await page.locator('#navProjects').click();await page.locator('.openP[data-id="'+id+'"]').click();await screen(page).locator('.kc-tabs:visible button').first().waitFor();
}
async function openAttachments(page){
 const summary=screen(page).getByText('Anbauteile',{exact:true});
 if(!await label(page,'Drehtür').isVisible())await summary.click();
}
async function exportProject(page){
 const download=page.waitForEvent('download');await page.locator('#exportCurrentProject').click();return fs.readFile(await (await download).path());
}
async function derived(page,input){
 return page.evaluate(async input=>{
  const {confirmCabinet}=await import(new URL('./cabinet-ui.mjs',location.href));
  const {result}=confirmCabinet(input);
  const parts=result.parts.map(({id,origin,size})=>({id,origin,size}));
  const cuts=result.stockCuts.map(({id,dimensions,finishedDimensions,material})=>({id,dimensions,finishedDimensions,material}));
  return {parts,cuts,door:result.door?.hinge?.id,runner:result.drawer?.hardware?.length};
 },input);
}
async function pdf(page,title){ 
 await tab(page,'Werkzeichnung').click();
 await screen(page).locator('img[src^="data:image/svg+xml"]:visible').first().waitFor();
 await page.evaluate(()=>{
  if(!window.__referencePdfAudit){
   const original=window.checkedDrawingSheets;
   if(typeof original!=='function')throw Error('PDF check missing');
   window.checkedDrawingSheets=async(...args)=>{const fitted=await original(...args);window.__referencePdfSheets=fitted;return fitted};
   window.__referencePdfAudit=true;
  }
  window.__referencePdfSheets=null;
 });
 const download=page.waitForEvent('download',{timeout:30000});
 await button(page,'A4-PDF herunterladen').click();
 const file=await (await download).path(),bytes=await fs.readFile(file);
 assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000);
 const sheets=await page.evaluate(()=>window.__referencePdfSheets);
 assert.ok(sheets?.length,'checked actual PDF sheets');
 if(process.env.REFERENCE_AUDIT_DIR){
  const dir=process.env.REFERENCE_AUDIT_DIR;await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,title+'.pdf'),bytes);
  for(const [i,s] of sheets.entries())await fs.writeFile(path.join(dir,title+'-'+(i+1)+'.svg'),s);
 }
 console.log('PDF',title,sheets.length,bytes.length);return sheets;
}
// The actual drawing editor must create the arrangement, not a seeded DB value.
async function moveDrawingView(page,originSheet,id,viewLabel){
 await tab(page,'Werkzeichnung').click();
 await button(page,'Blatt anordnen').click();
 const dialog=page.getByRole('dialog',{name:'Blatt anordnen'});
 const sheet=dialog.getByLabel('Blatt',{exact:true}),item=dialog.getByLabel('Zeichnungselement',{exact:true});
 await dialog.waitFor();
 const originalCount=await sheet.locator('option').count();
 await sheet.selectOption(String(originSheet));await item.selectOption(id);
 await dialog.getByRole('button',{name:'Leeres A4-Blatt hinzufügen',exact:true}).click();
 await dialog.getByRole('button',{name:'Auf anderes Blatt verschieben',exact:true}).click();
 assert.equal(await sheet.inputValue(),String(originalCount),'view transferred to the new sheet');
 const handle=dialog.getByRole('button',{name:viewLabel+' verschieben',exact:true});
 // Move away from the border after transfer; keyboard is an actual supported UI.
 await handle.press('Shift+ArrowRight');await handle.press('Shift+ArrowDown');
 await dialog.getByRole('button',{name:'Anordnung übernehmen',exact:true}).click();
 try{await dialog.waitFor({state:'hidden',timeout:15000});}
 catch(e){throw Error('Anordnung nicht übernommen: '+await dialog.getByRole('status').innerText());}
 return originalCount;
}
async function inspectView(page,svgs,key){
 return page.evaluate(({svgs,key})=>{
  const sources=svgs??[...document.querySelectorAll('.screen.active img[src^="data:image/svg+xml"]')].filter(img=>img.getClientRects().length).map(img=>decodeURIComponent(img.getAttribute('src').split(',').slice(1).join(',')));
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden';
  const shadow=host.attachShadow({mode:'closed'});document.body.append(host);
  const found=[];
  try{sources.forEach((source,index)=>{
   const svg=new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
   shadow.replaceChildren(svg);
   for(const node of svg.querySelectorAll('[data-arrange-key]'))if(node.dataset.arrangeKey===key){
    const bounds=node.getBBox(),matrix=node.transform.baseVal.consolidate()?.matrix;
    found.push({index,count:sources.length,transform:node.getAttribute('transform'),from:node.dataset.arrangeFrom??null,
     anchor:[bounds.x+(matrix?.e??0),bounds.y+(matrix?.f??0)],
     texts:[...node.querySelectorAll('text')].map(t=>t.textContent.trim()),
     geometry:node.querySelectorAll('path,line,rect,polygon,circle,ellipse').length});
   }
  });return found;}finally{host.remove();}
 },{svgs,key});
}
async function assertMovedView(page,svgs,key,sheet,dimension){
 const views=await inspectView(page,svgs,key);
 assert.equal(views.length,1,key+' occurs exactly once in the entire drawing set');
 const view=views[0];assert.equal(view.index,sheet,key+' sheet index');
 assert.equal(view.count,sheet+1,'additional A4 sheet retained');
 assert.ok(view.from&&view.transform&&view.geometry>0,key+' translated geometry present');
 assert.ok(view.texts.includes(String(dimension)),key+' current dimension '+dimension+' not found: '+JSON.stringify(view.texts));
 return view;
}
async function assertArrangement(page,id,property,key,sheet){
 const record=await read(page,id),layout=record[property];
 assert.ok(layout,property+' in actual IndexedDB record');
 assert.equal(layout.extraSheets,1);
 assert.equal(layout.originalCount,sheet);
 const anchors=Object.values(layout.anchors??{}).filter(anchor=>anchor.key===key);
 assert.equal(anchors.length,1);assert.equal(anchors[0].sheet,sheet);
 return layout;
}
async function checkArrangement(page,{id,property,key,originSheet,viewId,viewLabel,beforeDimension,afterDimension,edit,title}){
 const sheet=await moveDrawingView(page,originSheet,viewId,viewLabel);
 const stored=await assertArrangement(page,id,property,key,sheet);
 const moved=await assertMovedView(page,null,key,sheet,beforeDimension);
 await reopen(page,id);await tab(page,'Werkzeichnung').click();
 assert.deepEqual(await assertArrangement(page,id,property,key,sheet),stored);
 assert.deepEqual(await assertMovedView(page,null,key,sheet,beforeDimension),moved);
 await edit();
 await reopen(page,id);await tab(page,'Werkzeichnung').click();
 const after=await assertArrangement(page,id,property,key,sheet);
 assert.deepEqual(after,stored,'saved original arrangement retained across dimension edit');
 const changed=await assertMovedView(page,null,key,sheet,afterDimension);
 assert.ok(!changed.texts.includes(String(beforeDimension)),key+' no obsolete width dimension remains');
 assert.ok(changed.anchor.every((v,i)=>Math.abs(v-moved.anchor[i])<=3),'visible view anchor retained within 3 mm (including label fitting): '+JSON.stringify([moved.anchor,changed.anchor]));
 assert.equal(await button(page,'A4-PDF herunterladen').isEnabled(),true,'no placement warning for this valid position');
 const exported=await pdf(page,title);
 await assertMovedView(page,exported,key,sheet,afterDimension);
 console.log('ARRANGEMENT PASS',title,JSON.stringify({key,sheet:sheet+1,before:beforeDimension,after:afterDimension,anchor:Object.values(stored.anchors)[0],transformBefore:moved.transform,transformAfter:changed.transform}));
}
// Deliberately put the view against the right drawing boundary. A subsequent
// permissible width increase must not silently shift, clip or export the view.
async function moveAssemblyViewToEdge(page,sheet){
 await button(page,'Blatt anordnen').click();
 const dialog=page.getByRole('dialog',{name:'Blatt anordnen'});
 await dialog.getByLabel('Blatt',{exact:true}).selectOption(String(sheet));
 const handle=dialog.getByRole('button',{name:'Vorderansicht verschieben',exact:true});
 await handle.focus();
 for(let i=0;i<60;i++)await page.keyboard.press('Shift+ArrowRight');
 await dialog.getByRole('button',{name:'Anordnung übernehmen',exact:true}).click();
 try{await dialog.waitFor({state:'hidden',timeout:15000});}
 catch(e){throw Error('Randposition nicht übernommen: '+await dialog.getByRole('status').innerText());}
}
async function checkAssemblyPlacementWarning(page,id){
 const record=await read(page,id),layout=record.assemblySheetArrangement;
 const sheet=layout.originalCount,key='assembly-front/1';
 await moveAssemblyViewToEdge(page,sheet);
 const edge=await assertArrangement(page,id,'assemblySheetArrangement',key,sheet);
 const edgeView=await assertMovedView(page,null,key,sheet,600);
 assert.ok(edgeView.anchor[0]>100,'view actually placed toward the right edge');
 assert.equal(await button(page,'A4-PDF herunterladen').isEnabled(),true,'edge position initially valid');
 await tab(page,'Projekt').click();
 await screen(page).getByRole('button',{name:'Korpus 1 bearbeiten',exact:true}).click();
 await label(page,'Korpusbreite (mm)').fill('600');
 await button(page,'Konstruktion prüfen und übernehmen').click();
 await button(page,'Baugruppe speichern').click();
 await page.waitForFunction(async id=>(await dbGetProject(id))?.assembly?.units?.[0]?.input?.width===600,id);
 await reopen(page,id);await tab(page,'Werkzeichnung').click();
 assert.deepEqual(await assertArrangement(page,id,'assemblySheetArrangement',key,sheet),edge,'edge placement not silently overwritten');
 await assertMovedView(page,null,key,sheet,650);
 const warning=screen(page).getByRole('status').filter({hasText:'Blatt '+(sheet+1)+' · „Vorderansicht“ passt an dieser Position nicht mehr auf das Blatt.'});
 await warning.waitFor();
 assert.equal(await button(page,'A4-PDF herunterladen').isEnabled(),false,'PDF blocked for the out-of-bounds view');
 console.log('ARRANGEMENT WARNING PASS',await warning.innerText());
 await button(page,'Blatt anordnen').click();
 const dialog=page.getByRole('dialog',{name:'Blatt anordnen'});
 await dialog.getByLabel('Blatt',{exact:true}).selectOption(String(sheet));
 const handle=dialog.getByRole('button',{name:'Vorderansicht verschieben',exact:true});
 await handle.focus();
 for(let i=0;i<4;i++)await page.keyboard.press('Shift+ArrowLeft');
 await dialog.getByRole('button',{name:'Anordnung übernehmen',exact:true}).click();
 try{await dialog.waitFor({state:'hidden',timeout:15000});}
 catch(e){throw Error('Korrigierte Position nicht übernommen: '+await dialog.getByRole('status').innerText());}
 await reopen(page,id);await tab(page,'Werkzeichnung').click();
 const corrected=await assertArrangement(page,id,'assemblySheetArrangement',key,sheet);
 assert.notDeepEqual(corrected,edge,'corrected position stored');
 assert.equal(await button(page,'A4-PDF herunterladen').isEnabled(),true,'PDF available after correction');
 await assertMovedView(page,await pdf(page,'reference-assembly-warning-corrected'),key,sheet,650);
 console.log('ARRANGEMENT WARNING RECOVERY PASS',sheet+1);
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,engine=process.env.BROWSER==='webkit'?webkit:chromium;
 const browser=await engine.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE&&engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
 const a=await contextFor(browser,origin),b=await contextFor(browser,origin);
 let phase='legacy IndexedDB migration';
 try{
  // Exercise native IndexedDB independently of the older UI. A bad locator
  // later in this suite must not mask this durability check.
  const q=b.page;await login(q,origin,'after');
  const migration=await q.evaluate(async()=>{
   const original={id:newId(),title:'QA confirmed',mode:'Korpus',photos:[],sketches:[],classicalCabinet:{revision:2,input:{width:640,height:720,depth:429}}};
   await dbPutProject(original);
   const conflict=structuredClone(original);conflict.classicalCabinet.input.width=600;
   const fresh=structuredClone(conflict);fresh.id=newId();
   const bad={...fresh,id:null};
   localStorage.setItem(LEGACY_STORAGE,JSON.stringify([conflict,fresh,bad]));
   await migrateLegacyProjects();
   const result={original:await dbGetProject(original.id),fresh:await dbGetProject(fresh.id),pending:JSON.parse(localStorage.getItem(LEGACY_STORAGE)||'[]')};
   localStorage.removeItem(LEGACY_STORAGE);await dbDeleteProject(original.id);await dbDeleteProject(fresh.id);
   return result;
  });
  assert.equal(migration.original.classicalCabinet.input.width,640);
  assert.equal(migration.fresh.classicalCabinet.input.width,600);
  assert.equal(migration.pending.length,2);
  assert.equal(migration.pending[0].classicalCabinet.input.width,600);
  assert.equal(migration.pending[1].id,null);
  console.log('LEGACY native IndexedDB: current record retained; new record moved; conflict and invalid record preserved');
  phase='legacy';const p=a.page;await login(p,origin,'before');
  await p.locator('#navStart').click();await p.locator('#startConstruction').click();await p.locator('#chooseCorpusConstruction').click();await p.locator('#openClassicalCabinet').click();
  await button(p,'Ohne Vorlage zum Entwurf').click();await tab(p,'Projekt').click();
  const id=await p.evaluate(()=>current.id);
  for(const [k,v] of [['Korpusbreite (mm)',600],['Korpushöhe (mm)',720],['Korpustiefe (mm)',429],['Materialdicke (mm)',19]])await label(p,k).fill(String(v));
  for(const [field,value] of [['Korpusanordnung','KO-02'],['Eckverbindung','Flachdübel'],['Rückwand','groove']])await screen(p).locator('xpath=.//label[normalize-space(text()[1])='+JSON.stringify(field)+']/select').selectOption(value);
  await openAttachments(p);
  for(const k of ['Plattensockel','Arbeitsplatte','Drehtür','Schubkasten mit Frontdoppel'])await label(p,k).check();
  for(const [k,v] of [['Sockelhöhe (mm)',100],['Rücksprung umlaufend (mm)',10],['Zusätzlicher Rücksprung hinten (mm)',20],['Plattendicke (mm)',30],['Überstand links (mm)',0],['Überstand rechts (mm)',0],['Überstand hinten (mm)',5],['Überstand vor der fertigen Front (mm)',20],['Frontbereich ab Korpusoberkante (mm)',200],['Höhe des Schubkastens (mm)',150]])await label(p,k).fill(String(v));
  await label(p,'Türanschlag von vorn').selectOption('left');await label(p,'Schubkastenführung').selectOption('mechanical');
  await screen(p).getByText('Griffe',{exact:true}).click();
  for(const title of ['Drehtür','Frontdoppel']){
   await label(p,title+' · Griffart').selectOption('pull');
   await label(p,title+' · Lochabstand (mm)').fill('128');
  }
  await button(p,'Konstruktion prüfen und übernehmen').click();await waitSaved(p,id,1);
  const old=await read(p,id),input=old.classicalCabinet.input;
  contains(input,{width:600,height:720,depth:429,thickness:19,layout:'KO-02',corner:'Flachdübel',backMode:'groove',plinth:{height:100,inset:10,rearInset:20},worktop:{thickness:30,left:0,right:0,rear:5,front:20},door:{hingeSide:'left',thickness:19,gap:2},drawer:{guide:'mechanical',zone:200,height:150},handles:{door:{spacing:128},drawer:{spacing:128}}});
  const oldGeometry=await derived(p,input);
  console.log('OLD confirmed revision',old.classicalCabinet.revision,JSON.stringify(input));
  const bytes=await exportProject(p);const portable=JSON.parse(bytes);assert.deepEqual(portable.project.classicalCabinet,old.classicalCabinet);
  phase='import';await login(q,origin,'after');
  await q.locator('#navProjects').click();await q.locator('#importProjectInput').setInputFiles({name:'reference-cabinet-old.ltnb',mimeType:'application/json',buffer:bytes});await q.locator('#confirmImportProject').click();
  await q.waitForFunction(async id=>(await dbGetProjects()).some(p=>p.transferMeta?.sourceProjectId===id),id);
  const imported=await q.evaluate(async id=>(await dbGetProjects()).find(p=>p.transferMeta?.sourceProjectId===id),id);
  assert.notEqual(imported.id,id);assert.deepEqual(imported.classicalCabinet,old.classicalCabinet);
  const copyId=imported.id;
  await reopen(q,copyId);
  assert.deepEqual((await read(q,copyId)).classicalCabinet,old.classicalCabinet);
  assert.deepEqual(await derived(q,input),oldGeometry,'unchanged existing component geometry and cuts');
  console.log('IMPORT complete original input/revision and geometry preserved');
  phase='new fascia';
  await tab(q,'Projekt').click();await openAttachments(q);await screen(q).getByText('Seitliche und obere Blenden',{exact:true}).click();
  await label(q,'Seitenblende links').check();await label(q,'Seitenblende links · Breite (mm)').fill('50');await label(q,'Seitenblende links · Werkstoff').fill('MDF');
  await button(q,'Konstruktion prüfen und übernehmen').click();await waitSaved(q,copyId,old.classicalCabinet.revision+1);
  const withFascia=await read(q,copyId);contains(withFascia.classicalCabinet.input,input);assert.equal(withFascia.classicalCabinet.input.fascias.left.size,50);
  const newGeometry=await derived(q,withFascia.classicalCabinet.input);
  assert.deepEqual(newGeometry.parts.filter(x=>oldGeometry.parts.some(y=>y.id===x.id)),oldGeometry.parts);
  assert.deepEqual(newGeometry.cuts.filter(x=>oldGeometry.cuts.some(y=>y.id===x.id)),oldGeometry.cuts);
  await reopen(q,copyId);assert.deepEqual((await read(q,copyId)).classicalCabinet,withFascia.classicalCabinet);
  const sheets=await pdf(q,'reference-fascia');assert.ok(sheets.some(s=>s.includes('Seitenblende links')));
  await tab(q,'Material').click();assert.ok((await screen(q).innerText()).includes('720 × 50 × 19'));
  console.log('FASCIA all legacy inputs/components preserved after actual UI confirmation and reopen');
  phase='assembly';await q.locator('#navStart').click();await q.locator('#startConstruction').click();await q.locator('#openAssembly').click();await q.locator('#chooseCabinetAssembly').click();await tab(q,'Projekt').click();
  const groupId=await q.evaluate(()=>current.id);await label(q,'Gespeicherter Korpus').selectOption(copyId);await button(q,'Korpus hinzufügen').click();await button(q,'Baugruppe speichern').click();
  await q.waitForFunction(async id=>(await dbGetProject(id))?.assembly?.units?.length===1,groupId);
  const group=await read(q,groupId);assert.deepEqual(group.assembly.units[0].input,withFascia.classicalCabinet.input);
  await reopen(q,groupId);assert.deepEqual((await read(q,groupId)).assembly,group.assembly);
  await pdf(q,'reference-assembly');assert.deepEqual((await read(q,copyId)).classicalCabinet,withFascia.classicalCabinet);
  phase='cabinet sheet arrangement';
  await reopen(q,copyId);
  await checkArrangement(q,{id:copyId,property:'cabinetSheetArrangement',key:'plan/1',originSheet:1,
   viewId:'cabinet-2-plan',viewLabel:'Draufsicht',beforeDimension:600,afterDimension:550,title:'reference-cabinet-arrangement',
   edit:async()=>{
    await tab(q,'Projekt').click();
    // Increasing to 650 mm exceeds the configured Hettich drawer width.
    // The rejection is correct, not a layout failure; do not weaken that rule.
    await label(q,'Korpusbreite (mm)').fill('650');await button(q,'Konstruktion prüfen und übernehmen').click();
    await screen(q).getByText(/Hettich empfiehlt höchstens 550 mm Schubkastenbreite/).first().waitFor();
    assert.deepEqual((await read(q,copyId)).classicalCabinet,withFascia.classicalCabinet,'rejected edit must retain confirmed geometry');
    await label(q,'Korpusbreite (mm)').fill('550');await button(q,'Konstruktion prüfen und übernehmen').click();
    await q.waitForFunction(async id=>(await dbGetProject(id))?.classicalCabinet?.input?.width===550,copyId);
    const changed=await read(q,copyId);
    assert.deepEqual(changed.classicalCabinet.input,{...withFascia.classicalCabinet.input,width:550},'only the intended cabinet width changed');
   }});
  phase='assembly sheet arrangement';
  await reopen(q,groupId);
  await checkArrangement(q,{id:groupId,property:'assemblySheetArrangement',key:'assembly-front/1',originSheet:0,
   viewId:'cabinet-1-assembly-front',viewLabel:'Vorderansicht',beforeDimension:650,afterDimension:600,title:'reference-assembly-arrangement',
   edit:async()=>{
    await tab(q,'Projekt').click();await screen(q).getByRole('button',{name:'Korpus 1 bearbeiten',exact:true}).click();
    await label(q,'Korpusbreite (mm)').fill('550');await button(q,'Konstruktion prüfen und übernehmen').click();
    await button(q,'Baugruppe speichern').click();
    await q.waitForFunction(async id=>(await dbGetProject(id))?.assembly?.units?.[0]?.input?.width===550,groupId);
    const changed=await read(q,groupId);
    assert.deepEqual(changed.assembly.units[0].input,{...group.assembly.units[0].input,width:550},'only intended assembly unit width changed');
   }});
  phase='assembly sheet placement warning';
  await checkAssemblyPlacementWarning(q,groupId);
  assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);assert.ok([...a.alerts,...b.alerts].every(x=>/Projekt wurde als neues Projekt importiert|Projekt gespeichert/.test(x)),JSON.stringify([...a.alerts,...b.alerts]));
  console.log('PASS reference cabinet migration, new fascia, drawing and assembly');
 }catch(e){
  console.error('FAIL',phase,e);
  for(const ctx of [a,b])console.error('UI',await ctx.page.locator('.screen.active').count()?await ctx.page.locator('.screen.active').innerText().catch(()=>''):'','errors',ctx.errors,'alerts',ctx.alerts);
  process.exitCode=1;
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
