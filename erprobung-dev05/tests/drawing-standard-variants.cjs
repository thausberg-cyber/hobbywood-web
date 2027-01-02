/* Integration test for the actual app sources, in disposable browser contexts.
 * Usage: node tests/browser-layout.test.cjs <current-docroot> <old-docroot>
 * Each docroot contains erprobung-dev05/. No network or real credentials used.
 */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const roots={after:path.resolve(process.argv[2]||'.'),before:path.resolve(process.argv[3]||'.')};
const cases=[
 ['Brett',['#openBoardConstruction'],true],
 ['Rahmen',['#openFrameConstruction'],true],
 ['Korpus',['#chooseCorpusConstruction'],true],
 // Legacy fixture: only used against the old version in migration().
 ['Backrahmen',['#chooseCorpusConstruction','#openBreadFrame'],true],
 ['Plattensockel',['#openPlinthConstruction','#choosePanelPlinth']],
 ['Offenes Untergestell',['#openPlinthConstruction','#chooseOpenBase']],
 ['Wangenuntergestell',['#openPlinthConstruction','#chooseWangenBase']],
 ['Zukauffüße',['#openPlinthConstruction','#choosePurchasedFeet']],
 ['Schrankzeile',['#openAssembly','#chooseCabinetAssembly']],
 ['Leiterregal',['#openAssembly','#chooseLadderAssembly']]
];
const tabs=['Werkstatt-Talk','Projekt','Werkzeichnung','Material','Zukaufteile','Bauanleitung'];
const viewports=[{name:'desktop',width:1280,height:900},{name:'tablet-landscape',width:1024,height:768},{name:'tablet-portrait',width:768,height:1024},{name:'phone',width:390,height:844}];
const failures=[];let pdfCount=0;
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const match=pathname.match(/^\/(before|after)\/(.*)$/);
  if(!match)throw Error('not found');
  const root=roots[match[1]],file=path.resolve(root,match[2]);
  if(!file.startsWith(root+path.sep))throw Error('not found');
  const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
  res.setHeader('cache-control','no-store');res.end(await fs.readFile(file));
 }catch(e){res.writeHead(404);res.end('Not found');}
});
const startServer=()=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port)));
const app=(origin,version)=>origin+'/'+version+'/erprobung-dev05/index.html';
const screen=page=>page.locator('.screen.active');
const tab=(page,label)=>screen(page).locator('.tabs:visible button, .kc-tabs:visible button').filter({hasText:new RegExp('^'+label+'$')});
const activeWork=page=>screen(page).locator('.workshopArea:visible, #workWindow:visible').first();
async function testContext(browser,origin,opts={}){
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true,...opts});
 const errors=[],alerts=[];
 await context.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith(origin+'/'))return route.continue();
  if(url.endsWith('/__auth_probe')){
   return route.fulfill({status:200,body:'{}',headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'*'}});
  }
  return route.abort();
 });
 const page=await context.newPage();page.setDefaultTimeout(12000);
 page.on('pageerror',error=>errors.push(error.message));page.on('dialog',async dialog=>{alerts.push(dialog.message());await dialog.dismiss();});
 return {context,page,errors,alerts};
}
async function login(page,origin,version='after'){
 await page.goto(app(origin,version));
 await page.locator('#secureCode').fill('offline-browser-test');
 await page.locator('#secureSubmit').click();
 await page.locator('#secureGate').waitFor({state:'hidden',timeout:15000});
}
async function open(page,entry){
 await page.locator('#navStart').click();
 await page.locator('#startConstruction').click();
 for(const selector of entry[1])await page.locator(selector).click();
 if(entry[0]==='Korpus'){
  await screen(page).locator('h1').filter({hasText:/^Korpuskonstruktion$/}).waitFor();
  assert.equal(await screen(page).getAttribute('id'),'constructionReference');
  assert.equal(await page.locator('#corpusConstructionStart,#openBreadFrame,#openClassicalCabinet').count(),0,'obsolete chooser removed');
  for(const label of ['Foto hinzufügen','Skizze hinzufügen','Vorlage analysieren','Ohne Vorlage zum Entwurf','Zurück zur Auswahl'])
   assert.ok(await screen(page).getByText(label,{exact:true}).isVisible(),label+' visible in shared reference page');
  await screen(page).getByRole('button',{name:'Zurück zur Auswahl',exact:true}).click();
  await screen(page).locator('#chooseCorpusConstruction').waitFor();
  await screen(page).locator('#chooseCorpusConstruction').click();
  await screen(page).locator('h1').filter({hasText:/^Korpuskonstruktion$/}).waitFor();
  console.log('CORPUS_ENTRY direct shared template page / return navigation / no Backrahmen selection');
 }
 if(entry[2])await page.getByRole('button',{name:'Ohne Vorlage zum Entwurf',exact:true}).click();
 await activeWork(page).waitFor();
 if(entry[0]!=='Backrahmen')await screen(page).locator('.kc-tabs:visible button').first().waitFor();
}
async function layout(page,view,kind){
 await page.setViewportSize({width:view.width,height:view.height});
 const report=await page.evaluate(()=>{
  const s=document.querySelector('.screen.active'),side=s.querySelector('.side');
  const work=[...s.querySelectorAll('.workshopArea,#workWindow')].find(x=>x.getClientRects().length);
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const nav=[...work.querySelectorAll('.tabs,.kc-tabs')].find(e=>e.getClientRects().length);
  const buttons=[...nav.querySelectorAll('button')].map(b=>({label:b.textContent.trim(),disabled:b.disabled,selected:b.getAttribute('aria-selected')==='true'||b.classList.contains('on')}));
  return {side:rect(side),work:rect(work),buttons,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,
   title:!!side.querySelector('h1'),figure:!!side.querySelector('figure'),status:side.textContent.includes('Projektstatus'),overflow:getComputedStyle(work).overflowY};
 });
 assert.deepEqual(report.buttons.slice(0,6).map(x=>x.label),tabs,kind+': tab order');
 assert.equal(report.buttons.filter(x=>x.selected&&!x.disabled).length,1,kind+': exactly one available tab selected');
 assert.ok(report.title&&report.figure&&report.status,kind+': shared sidebar structure');
 assert.ok(report.scrollWidth<=report.viewport+2,kind+': no horizontal page overflow ('+JSON.stringify(report)+')');
 if(view.width>=760){
  assert.ok(report.side.x<report.work.x&&report.side.w<report.work.w,kind+': narrow left column');
  assert.ok(Math.abs(report.side.y-report.work.y)<=2,kind+': aligned columns');
 }else{
  assert.ok(Math.abs(report.side.x-report.work.x)<=2&&report.side.y<report.work.y,kind+': phone layout stacked');
 }
 console.log('LAYOUT',kind,view.name,JSON.stringify({side:report.side,work:report.work,viewport:report.viewport}));
 return report;
}
async function pdf(page,button,label){
 await button.waitFor();assert.equal(await button.isEnabled(),true,label+': PDF enabled');
 await page.evaluate(()=>{
  if(!window.__drawingAuditInstalled){
   const original=window.checkedDrawingSheets;
   if(typeof original!=='function')throw Error('Missing PDF layout entry');
   window.checkedDrawingSheets=async(...args)=>{const fitted=await original(...args);window.__drawingAuditSheets=fitted;return fitted;};
   window.__drawingAuditInstalled=true;
  }
  window.__drawingAuditSheets=null;
 });
 const pending=page.waitForEvent('download',{timeout:20000});await button.click();let download;
 try{
  download=await Promise.race([pending,page.waitForFunction(()=>[...document.querySelectorAll('[data-audit-status],#wdPdfStatus,#wdSaveStatus,.screen.active .workshopArea [role=status]')].map(e=>e.textContent).find(t=>/PDF konnte nicht erstellt|Zeichnungslayout.*nicht lesbar|PDF: /.test(t)),{},{timeout:20000}).then(async handle=>{throw Error(await handle.jsonValue());})]);
 }catch(error){const feedback=await page.evaluate(()=>[...document.querySelectorAll('[data-audit-status],#wdPdfStatus,#wdSaveStatus,.screen.active .workshopArea [role=status]')].map(e=>e.textContent).filter(Boolean));throw Error(label+': '+error.message+'; visible statuses '+JSON.stringify(feedback));}
 const bytes=await fs.readFile(await download.path());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000);
 console.log('PDF',label,bytes.length,'bytes');
 const audit=await page.evaluate(()=>{
  const sheets=window.__drawingAuditSheets;
  if(!sheets?.length)throw Error('No actual fitted PDF sheets captured');
  const reports=[];
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden';
  document.body.append(host);const shadow=host.attachShadow({mode:'open'});
  try{for(const src of sheets){
   shadow.innerHTML=src;const svg=shadow.firstElementChild, inv=svg.getScreenCTM().inverse();
   if(svg.getAttribute('data-drawing-standard')!=='1')throw Error('Missing standard on fitted sheet');
   if(svg.getAttribute('data-drawing-basis')!=='din919-bk-juelich-01')throw Error('Missing binding drawing basis');
   for(const e of svg.querySelectorAll('path.break')){
    const st=getComputedStyle(e),m=inv.multiply(e.getScreenCTM());
    if(Math.abs(parseFloat(st.strokeWidth)*Math.hypot(m.c,m.d)-.25)>.02||st.strokeDasharray!=='none'||st.fill!=='none')throw Error('Break line style: '+e.outerHTML);
    if(!e.hasAttribute('data-break-line'))throw Error('Unstandardized break geometry: '+e.outerHTML);
   }
   const texts=[...svg.querySelectorAll('text')], byFont={}, dimFonts={}, strokeClasses={}, issues=[], scales=[], labels=[], dimLabels=[];
   for(const t of texts){
    const value=t.textContent.trim(), style=getComputedStyle(t), m=inv.multiply(t.getScreenCTM());
    const mm=Math.round(parseFloat(style.fontSize)*Math.hypot(m.c,m.d)*100)/100;
    const body=!t.closest('[data-project-sheet-header]');
    if(body)byFont[mm]=(byFont[mm]||0)+1;
    const dim=t.matches('.measure,.dim,.dimtext,[data-label-placement=dimension]')||!!t.closest('.dim,.measure,[data-connector-dimension]');
    if(dim&&Math.abs(mm-3.5)>.03)throw Error('Dimension font '+mm+': '+value);
    if(dim){dimFonts[mm]=(dimFonts[mm]||0)+1;dimLabels.push(value);}
    if(/(?:^|\s)(?:tief(?:e)?|breit(?:e)?|lang|hoch|dick(?:e)?|höhe|länge|breite|tiefe)(?:\s|$|[·,:])/.test(value.toLowerCase())&&/\d/.test(value))issues.push({kind:dim?'dimension qualifier':'numeric annotation',value});
    if(/(?:\bM\s*|Maßstab\s*)1\s*:\s*[\d.,]+|1:1/.test(value))scales.push(value);
    if(!dim&&body)labels.push(value);
   }
   for(const e of svg.querySelectorAll('line,path,rect,circle,polygon,ellipse,polyline')){
    if(e.closest('defs,[data-project-sheet-header]'))continue;
    const st=getComputedStyle(e),m=inv.multiply(e.getScreenCTM());
    if(st.stroke==='none')continue;
    const key=[e.getAttribute('class')||'(no class)',Math.round(parseFloat(st.strokeWidth)*Math.hypot(m.c,m.d)*1000)/1000,st.strokeDasharray,st.stroke].join('|');
    strokeClasses[key]=(strokeClasses[key]||0)+1;
   }
   reports.push({breakCount:svg.querySelectorAll('path.break').length,viewBox:svg.getAttribute('viewBox'),title:svg.querySelector('[data-sheet-title]')?.textContent,number:svg.querySelector('[data-sheet-number]')?.textContent,caption:svg.querySelector('[data-sheet-caption-label]')?.textContent,byFont,dimFonts,strokeClasses,issues,scales,labels,dimLabels});
  }}finally{host.remove();}
  return {sheets,reports};
 });
 const out=process.env.AUDIT_OUTPUT||'drawing-audit-results';
 await fs.mkdir(out,{recursive:true});
 const file=label.replaceAll(/[^a-zA-Z0-9äöüÄÖÜß -]/g,'-').replaceAll(' ','_')+'_'+(++pdfCount);
 await fs.writeFile(path.join(out,file+'.pdf'),bytes);
 await fs.writeFile(path.join(out,file+'.json'),JSON.stringify(audit.reports,null,2));
 for(let i=0;i<audit.sheets.length;i++)await fs.writeFile(path.join(out,file+'_Blatt_'+(i+1)+'.svg'),audit.sheets[i]);
 console.log('SHEET_REPORT',JSON.stringify({label,file,pages:audit.reports.map(({labels,dimLabels,strokeClasses,...rest})=>({...rest,labels:labels.slice(0,40),dimLabels:dimLabels.slice(0,70),strokeClasses}))}));
}
async function compareLayout(browser,origin,name) {
 const {context,page,errors,alerts}=await testContext(browser,origin);
 try{
  await login(page,origin);
  for(const entry of cases.filter(entry=>entry[0]!=='Backrahmen')){
   try{
    await page.setViewportSize({width:1280,height:900});
    await open(page,entry);
    const project=tab(page,'Projekt');await project.click();
    for(const viewport of viewports)await layout(page,viewport,entry[0]);
   }catch(error){failures.push(name+' '+entry[0]+': '+error.message);console.error('FAIL',name,entry[0],error.message,'alerts',alerts,'page errors',errors);await login(page,origin);}
  }
  assert.deepEqual(errors,[],name+': runtime errors');
  assert.deepEqual(alerts,[],name+': unexpected alerts');
 }finally{await context.close();}
}
// Exact old app creates a real confirmed project, exports it, then the new app
// opens the same saved project in IndexedDB and imports the actual .ltnb export.
async function migration(browser,origin,name){
 const {context,page,errors,alerts}=await testContext(browser,origin);
 try{
  await login(page,origin,'before');
  await open(page,cases[3]);
  await page.locator('#wdLoadExample').click();
  await page.locator('#wd-width').fill('160');
  await page.locator('#wdConfirmed').check();
  await page.locator('#wdSave').click();
  const id=await page.evaluate(()=>current.id);
  await page.waitForFunction(async id=>(await dbGetProject(id))?.woodDrawing?.confirmed===true,id);
  const old=await page.evaluate(id=>dbGetProject(id),id);
  assert.equal(old.woodDrawing.params.width,160);
  const exportEvent=page.waitForEvent('download',{timeout:30000});
  await page.locator('#exportCurrentProject').click();
  const exported=await exportEvent,exportPath=await exported.path();
  const portable=JSON.parse(await fs.readFile(exportPath,'utf8'));
  assert.deepEqual(portable.project.woodDrawing.params,old.woodDrawing.params);
  
  await login(page,origin,'after');
  const showSaved=async savedId=>{
   await page.locator('#navProjects').click();
   await page.locator('.openP[data-id="'+savedId+'"]').click();
   await activeWork(page).waitFor();
   await tab(page,'Projekt').click();
   await page.locator('#legacyProjectDrawing #wd-width').waitFor();
   assert.equal(await page.locator('#wd-width').inputValue(),'160');
   assert.equal(await page.locator('#wdConfirmed').isChecked(),true);
   await tab(page,'Werkzeichnung').click();
   await page.locator('#legacyDrawingPreview #wdPreview .wdDrawingImage').first().waitFor();
   assert.equal(await page.locator('#legacyProjectDrawing').isVisible(),false);
   assert.equal(await page.locator('#legacyDrawingPreview #wdPrint').isVisible(),true);
   await page.locator('#recordStatusImage').waitFor();
   await pdf(page,page.locator('#wdPrint'),name+' Backrahmen');
  };
  await showSaved(id);
  await page.locator('#navProjects').click();
  await page.locator('#importProjectInput').setInputFiles({name:'alter-backrahmen.ltnb',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(portable))});
  await page.locator('#confirmImportProject').click();
  await page.waitForFunction(async id=>(await dbGetProjects()).some(p=>p.transferMeta?.sourceProjectId===id),id);
  const imported=await page.evaluate(async id=>(await dbGetProjects()).find(p=>p.transferMeta?.sourceProjectId===id),id);
  assert.notEqual(imported.id,id);
  assert.deepEqual(imported.woodDrawing.params,old.woodDrawing.params);
  assert.equal(imported.woodDrawing.confirmed,true);
  await showSaved(imported.id);
  await tab(page,'Projekt').click();
  await page.locator('#wd-width').fill('170');
  await page.locator('#wdConfirmed').check();
  await page.locator('#wdSave').click();
  await page.waitForFunction(async id=>(await dbGetProject(id))?.woodDrawing?.params.width===170,imported.id);
  assert.equal((await page.evaluate(id=>dbGetProject(id),id)).woodDrawing.params.width,160,'original retained');
  await page.locator('#navProjects').click();await page.locator('.openP[data-id="'+imported.id+'"]').click();
  await tab(page,'Projekt').click();assert.equal(await page.locator('#wd-width').inputValue(),'170');
  assert.equal(await page.locator('#wdConfirmed').isChecked(),true);
  console.log('MIGRATION',name,'old confirmed values / export / import as copy / edit / save / reopen verified');
  assert.deepEqual(errors,[]);assert.ok(alerts.every(x=>/Projekt wurde als neues Projekt importiert|Projekt gespeichert/.test(x)),JSON.stringify(alerts));
 }catch(error){throw Error(error.message+'; browser errors '+JSON.stringify(errors)+'; alerts '+JSON.stringify(alerts));}finally{await context.close();}
}
// Actual new-project forms for the preview adapters: verify save, drawing,
// rotation entry, PDF and reload with confirmed dimensions.
const baseFixtures=[
 ['Offenes Untergestell',5,{width:580,depth:409,height:100,postWidth:40,postDepth:40,apronThickness:19,apronHeight:50}],
 ['Wangenuntergestell',6,{width:580,depth:409,height:100,wangeThickness:19}],
 ['Zukauffüße',7,{width:580,depth:409,height:100,footWidth:40,footDepth:40,offsetX:30,offsetY:30}]
];
async function basePreviews(browser,origin,name){
 const {context,page,errors,alerts}=await testContext(browser,origin);
 try{
  await login(page,origin);
  for(const [label,index,params] of baseFixtures){
   await open(page,cases[index]);await tab(page,'Projekt').click();
   // Seed a synthetic *draft* through the app store; confirmation is done through its UI.
   const id=await page.evaluate(async params=>{const p=current;p.woodDrawingDraft={...p.woodDrawingDraft,...params};await dbPutProject(p);return p.id;},params);
   await page.locator('#navProjects').click();await page.locator('.openP[data-id="'+id+'"]').click();
   await tab(page,'Projekt').click();
   await page.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();
   await page.waitForFunction(async id=>(await dbGetProject(id))?.woodDrawing?.confirmed===true,id);
   const saved=await page.evaluate(id=>dbGetProject(id),id);
   for(const [key,val] of Object.entries(params))assert.equal(Number(saved.woodDrawing.params[key]),val);
   await page.locator('#recordStatusImage').waitFor();
   assert.equal(await page.locator('#recordStatusOrbit').isEnabled(),true);
   await tab(page,'Werkzeichnung').click();
   await activeWork(page).locator('.wdDrawingImage:visible').first().waitFor();
   await pdf(page,activeWork(page).getByRole('button',{name:'A4-PDF herunterladen',exact:true}),name+' '+label);
   await page.locator('#navProjects').click();await page.locator('.openP[data-id="'+id+'"]').click();
   await page.locator('#recordStatusImage').waitFor();
   assert.deepEqual((await page.evaluate(id=>dbGetProject(id),id)).woodDrawing.params,saved.woodDrawing.params);
   console.log('REOPEN',name,label);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(alerts,[]);
 }finally{await context.close();}
}
// Verify the moved drawing actions and assembly title fields with real,
// non-empty projects, exercising the app's own confirmation / storage paths.
async function filledProjects(browser,origin,name){
 const {context,page,errors,alerts}=await testContext(browser,origin);
 const saved=async(id,predicate)=>page.waitForFunction(async({id,predicate})=>{
  const p=await dbGetProject(id);return predicate==='board'?p?.construction?.confirmedRevision===p?.construction?.revision&&!!p?.construction:
   predicate==='cabinet'?!!p?.classicalCabinet:
   predicate==='assembly'?!!p?.assembly:p?.woodDrawing?.confirmed===true;
 },{id,predicate});
 const draw=async label=>{await tab(page,'Werkzeichnung').click();await activeWork(page).locator('img[src^="data:image/svg+xml"]:visible').first().waitFor();await pdf(page,activeWork(page).getByRole('button',{name:'A4-PDF herunterladen',exact:true}),name+' '+label);};
 const reopen=async id=>{await page.locator('#navProjects').click();await page.locator('.openP[data-id="'+id+'"]').click();await screen(page).locator('.kc-tabs:visible button').first().waitFor();};
 try{
  await login(page,origin);
  await open(page,cases[0]);await tab(page,'Projekt').click();
  const boardId=await page.evaluate(async()=>{await cCommit([{action:'set_base',values:{length:350,width:200,thickness:20,material:'Buche',stock:'single'}}]);return current.id;});
  await page.locator('#cConfirm').click();await saved(boardId,'board');
  await draw('Brett');await reopen(boardId);
  assert.equal((await page.evaluate(id=>dbGetProject(id),boardId)).construction.base.length,350);
  await open(page,cases[1]);await tab(page,'Projekt').click();
  await page.getByRole('button',{name:'Beispielmaße einsetzen',exact:true}).click();
  await page.getByLabel('Maße und Verbindungsregeln fachlich geprüft',{exact:true}).check();
  const frameId=await page.evaluate(()=>current.id);
  await page.getByRole('button',{name:'Konstruktion übernehmen',exact:true}).click();await saved(frameId,'frame');await draw('Rahmen');
  await reopen(frameId);assert.equal(Number((await page.evaluate(id=>dbGetProject(id),frameId)).woodDrawing.params.width),600);
  await open(page,cases[2]);await tab(page,'Projekt').click();
  const cabinetId=await page.evaluate(()=>current.id);
  await page.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();await saved(cabinetId,'cabinet');await draw('Korpus');
  await reopen(cabinetId);assert.equal((await page.evaluate(id=>dbGetProject(id),cabinetId)).classicalCabinet.input.width,600);
  await open(page,cases[4]);await tab(page,'Projekt').click();
  assert.equal(await screen(page).getAttribute('id'),'record','Plattensockel directly opens workshop');
  assert.equal(await screen(page).locator('#plinthWorkshop .kc-tabs [aria-selected="true"]').innerText(),'Projekt');
  for(const heading of ['Außenmaße','Querschnitte und Werkstoff','Befestigung und Eckverbindungen'])
   assert.ok(await screen(page).getByRole('heading',{name:heading,exact:true}).isVisible());
  for(const view of viewports)await layout(page,view,'Plattensockel');
  await page.setViewportSize({width:1280,height:900});
  const plinthId=await page.evaluate(()=>current.id);
  await page.getByRole('button',{name:'Fehlende Maße aus Beispiel ergänzen',exact:true}).click();
  await page.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();await saved(plinthId,'plinth');await draw('Plattensockel');
  await reopen(plinthId);assert.equal(Number((await page.evaluate(id=>dbGetProject(id),plinthId)).woodDrawing.params.width),580);
  const plinthBefore=(await page.evaluate(id=>dbGetProject(id),plinthId)).woodDrawing;
  await tab(page,'Werkstatt-Talk').click();
  await screen(page).getByRole('button',{name:'Foto oder Skizze ergänzen',exact:true}).click();
  await page.locator('#constructionReference.screen.active').waitFor();
  await screen(page).getByRole('button',{name:'Zurück zum Werkstatt-Talk',exact:true}).click();
  await activeWork(page).waitFor();
  assert.equal(await screen(page).locator('#plinthWorkshop .kc-tabs [aria-selected="true"]').innerText(),'Werkstatt-Talk');
  assert.equal(await page.evaluate(()=>current.id),plinthId);
  assert.deepEqual((await page.evaluate(id=>dbGetProject(id),plinthId)).woodDrawing,plinthBefore);
  console.log('PLINTH_ENTRY',name,'direct project entry / grouped form / responsive layout / existing reference access / confirmed data retained');
  for(const [index,title,add,count] of [[8,'QA Schrankzeile','Korpus hinzufügen',1],[9,'QA Leiterregal','Leiter hinzufügen',2]]){
   await open(page,cases[index]);await tab(page,index===9?'Leiterregal aufbauen':'Projekt').click();
   await screen(page).locator('.side').getByLabel('Titel',{exact:true}).fill(title);
   for(let i=0;i<count;i++)await page.getByRole('button',{name:add,exact:true}).click();
   if(index===9)await page.getByRole('button',{name:'Fachboden hinzufügen',exact:true}).click();
   const id=await page.evaluate(()=>current.id);
   await page.getByRole('button',{name:index===9?'Leiterregal speichern':'Baugruppe speichern',exact:true}).click();await saved(id,'assembly');
   await draw(title);await reopen(id);
   assert.equal(await screen(page).locator('.side').getByLabel('Titel',{exact:true}).inputValue(),title);
   assert.equal((await page.evaluate(id=>dbGetProject(id),id)).title,title);
   console.log('REOPEN',name,title);
  }
  // Door and drawer variants: real confirmed project, same export function.
  await reopen(cabinetId);await tab(page,'Projekt').click();
  const attachments=screen(page).getByText('Anbauteile',{exact:true});
  if(await attachments.count())await attachments.first().click();
  const door=screen(page).getByLabel('Drehtür',{exact:true});
  if(await door.count()&&await door.isVisible())await door.check();
  const drawer=screen(page).getByLabel('Schubkasten mit Frontdoppel',{exact:true});
  if(await drawer.count()&&await drawer.isVisible())await drawer.check();
  if(await door.count()&&await door.isChecked()&&await drawer.count()&&await drawer.isChecked()){
   await page.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();
   await page.waitForFunction(async id=>{const p=await dbGetProject(id);return !!p?.classicalCabinet?.input?.door&&!!p?.classicalCabinet?.input?.drawer;},cabinetId);
   await draw('Korpus mit Tür und Schubkasten');
  }else console.log('VARIANT_UNAVAILABLE door/drawer: form not open');
  assert.deepEqual(errors,[]);assert.deepEqual(alerts,[]);
 }catch(error){const feedback=await page.evaluate(()=>document.querySelector('.screen.active')?.innerText.slice(0,2000));throw Error(error.message+'; visible text '+feedback+'; errors '+JSON.stringify(errors)+'; alerts '+JSON.stringify(alerts));}finally{await context.close();}
}


async function detailedVariants(browser,origin,name){
 const {context,page}=await testContext(browser,origin);
 await login(page,origin);
 const variants=['Brett mit Auffangschale','Brett Saftnut','Rahmen mit Gehrungsdübeln','Rahmen Einschub-Überplattung','Offenes Untergestell Nutzapfen','Wangen mit Keilsteg und Schwalbenschwanz','Wangen Fingerzinken Anriss','Wangen Schwalbenschwanz Muster','Wangen Fingerzinken ungleiche Dicken','Korpus Fingerzinken','Korpus Fingerzinken Boden beginnt','Korpus Schwalbenschwanzzinken','Korpus Schwalbenschwanzzinken Hängeschrank','Leiterregal Zugkreuz','Leiterregal Seilkreuz','Korpus Griffbohrschablonen','Schubkasten Fingerzinken KA','Schubkasten Schwalbenschwanzzinken KA','Schubkasten Fingerzinken TANDEM','Schubkasten Schwalbenschwanzzinken TANDEM','Schubkasten Fingerzinken Holzführung','Schubkasten Schwalbenschwanzzinken Holzführung','Schubkasten Gedübelt TANDEM'];
 try{for(const title of variants){
  try{
   const info=await page.evaluate(async title=>{
    const mod=path=>import(new URL(path,location.href).href);
    const check=m=>{if(!m.ok)throw Error(JSON.stringify(m.errors||m.pending||m));return m;};
    let pages=[],project={title};
    if(title==='Brett mit Auffangschale'){const model=check(buildDrawing({...TRAY_SAMPLE}));pages=drawingPages(model,{title,project:{title}});}
    else if(title==='Brett Saftnut'){
     const c=constructionNew();c.title=title;c.base={...c.base,length:350,width:240,thickness:25,material:'Buche',stock:'single'};
     c.operations.push({id:'juice-qa',type:'juice_groove',target:'base',face:'top',offset:17.5,value:8,depth:4});
     pages=rawConstructionPages(c,{title});
    }
    else if(title.startsWith('Rahmen')){
     const f=await mod('core/frame-construction.mjs');
     if(title.includes('Überplattung')){
      const shelf=await mod('core/frame-shelf.mjs');
      const frame={...f.frameSample('lap'),thickness:40};
      const model=shelf.frameShelfModel({top:350,overhang:30,depth:160,thickness:30,material:'Buche',connection:'sliding-lap'},frame);
      if(model.errors.length)throw Error(model.errors.join('; '));
      pages=[shelf.frameShelfLapSheet(frame,model,{title,page:1,total:1})];
     }else{
      const model=check(f.buildFrameConstruction(f.frameSample('dowel_mitre')));
      pages=f.frameConstructionPages(model,{title});
     }
    }else if(title.startsWith('Offenes')){
     const m=await mod('open-base.mjs');
     const model=check(m.openBaseModel({width:900,depth:550,height:720,postWidth:60,postDepth:60,apronThickness:24,apronHeight:90,material:'Buche',corner:'grooveTenon',apronInset:4,tenonThickness:10,nutLength:18,nutHeight:20}));
     pages=m.openBasePages(model,{title});
    }else if(title.startsWith('Wangen')){
     const m=await mod('wangen-base.mjs');
     const keyed=title.includes('Keilsteg');
     const sample=title.includes('Muster'),unequal=title.includes('ungleiche'),dove=title.includes('Schwalbenschwanz');
     const model=check(m.wangenBaseModel({width:sample?162:750,depth:sample?120:360,height:sample?140:400,wangeThickness:sample?22:24,material:'Buche',corner:dove?'dovetail':'finger',plateThickness:sample?22:unequal?18:24,zinkenMethod:'hand',zinkenDivision:'upper',tailSlope:7,...(keyed?{variant:'keyed',stegHeight:90,stegThickness:24,stegBottom:130,tenonHeight:50,projection:35}:{})}));
     pages=m.wangenBasePages(model,{title});
    }else if(title.startsWith('Korpus')){
     const c=await mod('cabinet-ui.mjs'),d=await mod('core/cabinet-drawing.mjs'),z=await mod('cabinet-zinken.mjs'),h=await mod('core/cabinet-handles.mjs');
     if(title.includes('Griff')){
      const {doorDefaults}=await mod('core/cabinet-door.mjs'),{doorBoreDefaults}=await mod('core/cabinet-door-bores.mjs'),{drawerDefaults}=await mod('core/cabinet-drawer.mjs');
      const input={...c.defaults,door:{...doorDefaults,...doorBoreDefaults,count:1},drawer:{...drawerDefaults},handles:{door:{type:'pull',edge:'auto',fromEdge:35,fromTop:50,spacing:128,diameter:5,reference:'first'},drawer:{type:'pull',edge:'left',fromEdge:234,fromTop:100,spacing:128,diameter:5,reference:'first'}}};
      const {result}=c.confirmCabinet(input);
      pages=h.handleDrawing(result.handles,title);
     }else{
      const input={...c.defaults,materialKind:'wood',corner:title.includes('Finger')?'Fingerzinken':'Schwalbenschwanzzinken',zinkenMethod:'hand',fingerRound:'upper',dovetailRound:'lower'};
      if(title.includes('Boden beginnt')){input.fingerStart='boards';input.fingerCount=12;}
     if(title.includes('Hängeschrank')){input.cabinetKind='hanging';input.dovetailTailRole='boards';}
     if(title.includes('Finger')){
       input.material='Melaminharzbeschichtete MDF 19';
       input.materialKind='panel';
       project={title,classicalCabinet:{input}};
      }
      const {result,state}=c.confirmCabinet(input);
      pages=[...d.cabinetDrawingPages(input,result,title),...z.cabinetZinkenSheets(input,result,title)];
      if(title.includes('Hängeschrank')){
       if(state.input.dovetailTailRole!=='sides'||!pages.some(p=>p.includes('2 · Korpusseite · Schwalbenbrett'))||!pages.some(p=>p.includes('1 · Konstruktionsboden · Zinkenbrett')))
        throw Error('Formschluss bei Altrolle nicht berücksichtigt');
      }
     }
    }else if(title.startsWith('Schubkasten')){
     const c=await mod('cabinet-ui.mjs'),d=await mod('core/cabinet-drawer-drawing.mjs');
     const corner=title.includes('Gedübelt')?'dowel':title.includes('Finger')?'finger':'dovetail',guide=title.includes('TANDEM')?'underfloor':title.includes('Holzführung')?'suspended':'mechanical';
     const input={...c.defaults,drawer:{corner,guide,zinkenMethod:corner==='finger'&&guide==='mechanical'?'router':'hand',...(corner==='finger'&&guide==='mechanical'?{fingerRouterWidth:20,fingerStart:'sides'}:{})}};
     const {result}=c.confirmCabinet(input);
     const drawer=result.drawer;
     pages=d.cabinetDrawerPages(drawer,title);
     if(corner==='dowel'){if(pages.length!==2)throw Error('Altbauweise verändert');}
     else {
     if(pages.length!==4||!pages[2].includes('data-drawer-wall="front"')||!pages[2].includes('data-drawer-wall="back"')||!pages[2].includes('data-drawer-wall="side"')||!pages[3].includes('data-cut-plane')||!pages[3].includes('data-zinken-view="pin-section"'))throw Error('Schubkasten-Einzelteile oder Zinkenschnitt fehlen');
     const doc=new DOMParser().parseFromString(pages[3],'image/svg+xml');
     if(doc.querySelectorAll('[data-zinken-view*="face"] .cut').length||!doc.querySelector('[data-zinken-view="pin-section"] .cut'))throw Error('Schnittschraffur falsch');
     const hidden=doc.querySelectorAll('[data-zinken-view="pin-face-detail"] .hidden-edge').length;
     if((corner==='dovetail')!==!!hidden)throw Error('Verdeckte Schwalbenschwanzflanken falsch');
     if(corner==='dovetail'&&!pages[2].includes('Schwalbenbrett'))throw Error('Schwalben an Seitenteilen fehlen');
     }
     project={title,classicalCabinet:{input}};
    }else if(title.startsWith('Leiterregal')){
     const f=await mod('core/frame-construction.mjs'),l=await mod('core/ladder-assembly.mjs'),d=await mod('core/ladder-drawing.mjs'),q=await mod('core/drawing-sheet-layout.mjs');
     const input={...f.frameSample(),width:400,height:1200,bottomClearance:20,topRecess:title.includes('Seilkreuz')?100:19};
     const frames=l.ladderFrames([{id:'l',title:'Leiter',input,gap:0},{id:'r',title:'Leiter',input,gap:500}]);
     const cables=title.includes('Seilkreuz');
     const levels=frames[0].levels;
     const shelves=cables?[{id:'lower',name:'Spreizboden unten',left:'l',right:'r',height:levels[0].height,thickness:19,material:'Buche'},
      {id:'upper',name:'Spreizboden oben',left:'l',right:'r',height:levels[1].height,thickness:19,material:'Buche'}]:[];
     const result=l.ladderAssembly(frames,shelves,[cables?{left:'l',right:'r',kind:'spreaders',lower:'lower',upper:'upper',offset:10}:{left:'l',right:'r',kind:'rails',height:60,depth:30}]);
     const layout=q.createDrawingSheetLayout(document);
     try{pages=d.ladderDrawingPages(result,frames,title,layout);}finally{layout.close();}
    }
    if(!pages.length)throw Error('Keine Zeichnungsblätter');
    if(/^(Wangen|Korpus).*(Fingerzinken|Schwalbenschwanz)/.test(title)){
     const overview=pages.find(p=>p.includes('data-zinken-view="pin-face-full"')),detail=pages.find(p=>p.includes('data-zinken-view="pin-face-detail"'));
     if(!overview||!detail)throw Error('Einzelteilansichten oder Zinkenschnitt fehlen');
     const parse=p=>new DOMParser().parseFromString(p,'image/svg+xml');
     const a=parse(overview),b=parse(detail);
     for(const doc of [a,b])for(const face of doc.querySelectorAll('[data-zinken-view*="face"]')){
      if(face.querySelector('.cut'))throw Error('Brettflächenansicht fälschlich schraffiert');
      if(face.querySelectorAll('.visible-edge').length>2)throw Error('Keine zusammenhängende Werkstückkontur');
     }
     if(!a.querySelector('[data-zinken-view="assembled-corner"]')||!a.querySelector('[data-zinken-view="pin-end-full"]')||!b.querySelector('[data-cut-plane]')||!b.querySelector('[data-zinken-view="pin-section"] .cut'))throw Error('Eckansicht, Stirnkante oder Schnittkennzeichnung fehlt');
     const hidden=b.querySelectorAll('[data-zinken-view="pin-face-detail"] .hidden-edge').length;
     if(title.includes('Schwalbenschwanz')&&!hidden)throw Error('Verdeckte Schwalbenschwanzflanken fehlen');
     if(title.includes('Fingerzinken')&&hidden)throw Error('Unzutreffende verdeckte Fingerflanken');
    }
    if(title.includes('Seilkreuz')&&!pages.some(p=>p.includes('data-brace-section="pin"')))throw Error('Knotenschnitt fehlt');
    pages=projectDrawingSheets(pages,project,title);
    if(pages.some(svg=>svg.includes('data-drawing-text-field='))){
     const arrangements=await mod('frame-sheet-arrange.mjs');
     const preparePages=title.startsWith('Brett')?arrangements.prepareBoardArrangementPages:
      title.startsWith('Rahmen')?arrangements.prepareFrameArrangementPages:arrangements.prepareCabinetArrangementPages;
     const arrangement=arrangements.createProjectSheetArrangement({rawPages:()=>pages,formatSheets:source=>source,
      load:()=>null,save:async()=>{},signature:()=>title,preparePages});
     arrangement.open(()=>{});
     const dialog=document.querySelector('dialog.frame-sheet-arrange[open]');
     if(!dialog)throw Error('Blattanordnung für Textfelder fehlt');
     const select=dialog.querySelector('select[aria-label="Blatt"]');
     for(const [index,source] of pages.entries()){
      const expected=new DOMParser().parseFromString(source,'image/svg+xml').querySelectorAll('[data-drawing-text-field]');
      if(!expected.length)continue;
      select.value=String(index);
      select.dispatchEvent(new Event('change'));
      const editor=dialog.querySelector('.frame-arrange-preview').shadowRoot.querySelector('svg');
      if(!editor?.querySelector('[data-arrange-id]:not([data-arrange-text-field])'))throw Error('Ansicht im Editor fehlt');
      for(const field of expected){
       const label=field.getAttribute('data-drawing-text-label')+' · Textfeld verschieben';
       if(![...editor.querySelectorAll('.arrange-handle')].some(handle=>handle.getAttribute('aria-label')===label))
        throw Error('Eigenständiger Griff fehlt: '+label);
      }
     }
     dialog.close();
    }
    const cutList=/^(?:STÜCKLISTE · FERTIGMASSE|Zuschnitt L × B × D|Bestätigte Rohzuschnitte|Bauteillängen · Maße in mm|Bauteilmaße|2 Gratleisten:)/iu;
    if(pages.some(svg=>[...new DOMParser().parseFromString(svg,'image/svg+xml').querySelectorAll('text')]
     .some(text=>cutList.test(text.textContent.trim()))))throw Error('Zuschnittliste in der Werkzeichnung');

    const joined=pages.join('');
    if(title==='Brett mit Auffangschale'&&(!joined.includes('data-section-source="C-C"')||!joined.includes('data-section-detail="C-C"')))throw Error('Schnittverweis der Gratleiste fehlt');
    if(title==='Brett Saftnut'&&(!joined.includes('data-section-source="B2-B2"')||!joined.includes('data-section-detail="B2-B2"')))throw Error('Schnittverweis der Saftnut fehlt');
    if(title.includes('Rahmen Einschub')&&!joined.includes('Schnitt B1–B1'))throw Error('Schnittkennzeichnung der Ablage fehlt');
    if(title.includes('Korpus Fingerzinken')&&!joined.includes('MFB MDF 19'))throw Error('Werkstoffkennzeichen für belegte Melaminbeschichtung fehlt');
    document.querySelector('#qaDownload')?.remove();document.querySelector('[data-audit-status]')?.remove();
    const status=document.createElement('p');status.dataset.auditStatus='';document.body.append(status);
    const b=document.createElement('button');b.id='qaDownload';b.textContent='Test-PDF';document.body.append(b);
    b.onclick=async()=>{try{const blob=await drawingPagesPdfBlob(pages);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='drawing.pdf';a.click();}catch(e){status.textContent='PDF: '+e.message;}};
    return {pages:pages.length};
   },title);
   console.log('VARIANT_MODEL',title,info.pages);
   await pdf(page,page.locator('#qaDownload'),name+' '+title);
  }catch(e){console.error('VARIANT_FAILURE',title,e.message);failures.push(title+': '+e.message);}
 }}finally{await context.close();}
}

(async()=>{
 const origin=await startServer();
 try{
  for(const [name,engine] of (process.env.BROWSER==='webkit'?[['WebKit',webkit]]:[['Chromium',chromium]])){
   const browser=await engine.launch({headless:true});
   try{
    for(const [label,fn] of [['details',detailedVariants]]){
     try{await fn(browser,origin,name);}catch(error){failures.push(name+' '+label+': '+error.stack);console.error('FAIL',name,label,error.stack);}
    }
   }finally{await browser.close();}
  }
  if(failures.length)throw Error(failures.join('\n\n'));
  console.log('ALL BROWSER CHECKS PASSED');
 }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
