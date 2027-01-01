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
async function checkWholeSheet(page,label){
 const oldViewport=page.viewportSize();
 const images=activeWork(page).locator('img:is(.wdDrawingImage,.wdPreview img):visible');
 await images.first().waitFor();
 for(const viewport of viewports){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await images.first().evaluate(image=>image.decode());
  const issues=await images.evaluateAll(nodes=>nodes.flatMap(image=>{
   const full=image.getBoundingClientRect(),style=getComputedStyle(image);
   const area=image.closest('.workshopArea,.workWindow');
   if(!area)return ['missing workshop'];
   const bounds=area.getBoundingClientRect();
   return style.objectFit!=='contain'||full.width<=0||full.left<bounds.left-1||full.right>bounds.right+1||full.height>area.clientHeight
    ?[image.alt+' '+JSON.stringify({fit:style.objectFit,width:full.width,height:full.height,area:area.clientHeight,left:full.left,right:full.right})]:[];
  }));
  assert.deepEqual(issues,[],label+' '+viewport.name+' · ganzes Blatt');
 }
 await page.setViewportSize(oldViewport);
 console.log('PREVIEW_FIT',label);
}

async function pdf(page,button,label){
 await checkWholeSheet(page,label);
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
  download=await Promise.race([pending,page.waitForFunction(()=>[...document.querySelectorAll('#wdPdfStatus,#wdSaveStatus,.screen.active .workshopArea [role=status]')].map(e=>e.textContent).find(t=>/PDF konnte nicht erstellt|Zeichnungslayout.*nicht lesbar|PDF: /.test(t)),{},{timeout:20000}).then(async handle=>{throw Error(await handle.jsonValue());})]);
 }catch(error){const feedback=await page.evaluate(()=>[...document.querySelectorAll('#wdPdfStatus,#wdSaveStatus,.screen.active .workshopArea [role=status]')].map(e=>e.textContent).filter(Boolean));throw Error(label+': '+error.message+'; visible statuses '+JSON.stringify(feedback));}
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
 const checkTalk=async(id,key,label,question)=>{
  await page.evaluate(async({id,key})=>{
   const project=await dbGetProject(id);
   project[key]=Array.from({length:18},(_,index)=>({role:index%2?'assistant':'user',
    text:'Prüfbeitrag '+(index+1)+' · '+('Längerer Gesprächsverlauf zur Prüfung der Position. ').repeat(9)}));
   await dbPutProject(project);
  },{id,key});
  await reopen(id);
  await tab(page,'Werkstatt-Talk').click();
  const work=activeWork(page),log=work.locator('.kc-transcript'),input=work.getByRole('textbox',{name:'Nachricht an den Werkstatt-Talk'});
  const send=work.getByRole('button',{name:label==='Brett'?'Beitrag senden':'Fachsimpeln',exact:true});
  for(const later of [false,true]){
   await input.fill(question);
   await send.scrollIntoViewIfNeeded();
   const before=await log.evaluate((el,later)=>{
    el.scrollTop=later?el.scrollHeight:Math.floor((el.scrollHeight-el.clientHeight)/3);
    return {top:el.scrollTop,area:el.closest('.workshopArea').scrollTop};
   },later);
   assert.ok(before.top>100,label+' · langer Gesprächsverlauf');
   await send.click();
   await page.waitForFunction(()=>[...document.querySelectorAll('.kc-compose textarea,#chatInput')]
    .some(input=>input.getClientRects().length&&input.value===''));
   const minCount=later?20:19;
   await page.waitForFunction(({id,key,minCount})=>dbGetProject(id).then(p=>p?.[key]?.length>=minCount&&p[key].at(-1)?.role==='assistant'),{id,key,minCount});
   await page.waitForFunction(({question,later})=>{
    const log=[...document.querySelectorAll('.kc-transcript')].find(node=>node.getClientRects().length);
    return log&&[...log.children].filter(node=>node.textContent.includes(question)).length>=(later?2:1);
   },{question,later});
   const after=await log.evaluate(el=>({top:el.scrollTop,area:el.closest('.workshopArea').scrollTop,end:el.scrollHeight-el.clientHeight-el.scrollTop}));
   assert.ok(later?after.end<4:Math.abs(before.top-after.top)<4,label+' · Gesprächsposition '+JSON.stringify({before,after,later}));
   assert.ok(Math.abs(before.area-after.area)<4,label+' · Eingabestelle '+JSON.stringify({before,after}));
  }
  console.log('TALK_POSITION',label);
 };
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
  // History fixture: an older confirmed hanging cabinet explicitly stored the wrong role.
  const legacyId=await page.evaluate(async id=>{
   const original=await dbGetProject(id),fixture=JSON.parse(JSON.stringify(original));
   fixture.id=newId();fixture.title=fixture.customTitle='QA Hängeschrank Altrolle';
   fixture.classicalCabinet.title=fixture.title;
   Object.assign(fixture.classicalCabinet.input,{cabinetKind:'hanging',mountingHeight:1800,corner:'Schwalbenschwanzzinken',
    zinkenMethod:'hand',dovetailCount:21,dovetailSlope:7,dovetailTailRole:'boards'});
   fixture.statusImage=null;
   await dbPutProject(fixture);return fixture.id;
  },cabinetId);
  const oldInput=(await page.evaluate(id=>dbGetProject(id),legacyId)).classicalCabinet.input;
  await reopen(legacyId);await tab(page,'Projekt').click();
  assert.ok(await screen(page).getByText('Schwalben an den Seitenteilen, Zinken an Ober- und Unterboden (Formschluss).',{exact:false}).isVisible());
  await draw('Hängeschrank Altrolle');
  await tab(page,'Projekt').click();
  await page.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();
  await page.waitForFunction(async id=>(await dbGetProject(id))?.classicalCabinet?.input?.dovetailTailRole==='sides',legacyId);
  await reopen(legacyId);
  const fixedInput=(await page.evaluate(id=>dbGetProject(id),legacyId)).classicalCabinet.input;
  for(const key of ['width','height','depth','thickness','dovetailCount','dovetailSlope','mountingHeight'])
   assert.equal(fixedInput[key],oldInput[key],key+' changed during role correction');
  console.log('FORMschluss',name,'saved legacy role corrected; re-opened confirmed dimensions retained');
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
  await checkTalk(boardId,'chat','Brett','Was ist noch offen?');
  await checkTalk(frameId,'frameTalkHistory','Rahmen','Welche Maße hat der Rahmen?');
  await checkTalk(cabinetId,'cabinetTalkHistory','Korpus','Plattensockel');
  await checkTalk(plinthId,'plinthTalkHistory','Plattensockel','Wie hoch ist der Sockel?');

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
   // Real UI selection and save of the two new joint types, including
   // switching the guide, preserving the confirmed dimensions and reopening.
   for(const [kind,guide,label] of [['finger','mechanical','Schubkasten Fingerzinken'],['dovetail','underfloor','Schubkasten Schwalbenschwanzzinken']]){
    await tab(page,'Projekt').click();
    const attachments=screen(page).getByText('Anbauteile',{exact:true});
    const chooser=screen(page).getByLabel('Schubkasten-Eckverbindung',{exact:true});
    if(!await chooser.isVisible())await attachments.first().click();
    await chooser.selectOption(kind);
    await screen(page).getByLabel('Schubkastenführung',{exact:true}).selectOption(guide);
    await screen(page).getByLabel('Fertigungsart Schubkastenzinken',{exact:true}).selectOption('hand');
    if(kind==='dovetail')assert.ok(await screen(page).getByText('Schwalben an den Seiten, Zinken an Vorder- und Hinterstück (Formschluss).',{exact:false}).isVisible());
    await page.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();
    await page.waitForFunction(async({id,kind,guide})=>{const d=(await dbGetProject(id))?.classicalCabinet?.input?.drawer;return d?.corner===kind&&d?.guide===guide;},{id:cabinetId,kind,guide});
    const savedInput=(await page.evaluate(id=>dbGetProject(id),cabinetId)).classicalCabinet.input;
    assert.equal(savedInput.drawer.zinkenMethod,'hand');assert.equal(savedInput.drawer.height,100);assert.equal(savedInput.width,600);
    await draw(label);
    await reopen(cabinetId);await tab(page,'Projekt').click();
    assert.deepEqual((await page.evaluate(id=>dbGetProject(id),cabinetId)).classicalCabinet.input,savedInput);
    if(!await chooser.isVisible())await attachments.first().click();
    assert.equal(await chooser.inputValue(),kind);
    assert.equal(await screen(page).getByLabel('Fertigungsart Schubkastenzinken',{exact:true}).inputValue(),'hand');
    console.log('DRAWER_JOINT',name,kind,guide,'saved / reopened');
   }

  }else console.log('VARIANT_UNAVAILABLE door/drawer: form not open');
  assert.deepEqual(errors,[]);assert.deepEqual(alerts,[]);
 }catch(error){const feedback=await page.evaluate(()=>document.querySelector('.screen.active')?.innerText.slice(0,2000));throw Error(error.message+'; visible text '+feedback+'; errors '+JSON.stringify(errors)+'; alerts '+JSON.stringify(alerts));}finally{await context.close();}
}

// Exercise the real selection, stored projects, grouping, and PDF workflow.
async function fasciaProjects(browser,origin,name){
 const {context,page,errors,alerts}=await testContext(browser,origin);
 const reopen=async id=>{await page.locator('#navProjects').click();await page.locator('.openP[data-id="'+id+'"]').click();await screen(page).locator('.kc-tabs:visible button').first().waitFor();};
 const label=(title)=>screen(page).getByLabel(title,{exact:true});
 const draw=async title=>{
  await tab(page,'Werkzeichnung').click();
  await activeWork(page).locator('img[src^="data:image/svg+xml"]:visible').first().waitFor();
  await pdf(page,activeWork(page).getByRole('button',{name:'A4-PDF herunterladen',exact:true}),name+' '+title);
  return page.evaluate(()=>window.__drawingAuditSheets);
 };
 const openFascias=async()=>{
  await screen(page).getByText('Anbauteile',{exact:true}).click();
  await screen(page).getByText('Seitliche und obere Blenden',{exact:true}).click();
 };
 const read=async id=>page.evaluate(id=>dbGetProject(id),id);
 try{
  await login(page,origin);
  await open(page,cases[2]);await tab(page,'Projekt').click();
  const id=await page.evaluate(()=>current.id);
  await openFascias();
  for(const [title,size] of [['Seitenblende links',50],['Seitenblende rechts',30],['Obere Blende',80]]){
   await label(title).check();
   await label(title+' · '+(title==='Obere Blende'?'Höhe':'Breite')+' (mm)').fill(String(size));
   await label(title+' · Werkstoff').fill('MDF');
   await label(title+' · Dekor').selectOption('white');
   await label(title+' · Befestigungsart').selectOption('cleat');
  }
  await label('Seitenblende rechts · Rücksprung ab fertiger Front (mm)').fill('8');
  await label('Drehtür').check();
  await screen(page).getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();
  await page.waitForFunction(async id=>(await dbGetProject(id))?.classicalCabinet?.input?.fascias?.top?.size===80,id);
  const old=(await read(id)).classicalCabinet.input;
  assert.equal(old.width,600);assert.equal(old.height,720);assert.equal(old.depth,429);assert.equal(old.fascias.right.setback,8);
  const sheets=await draw('Korpus mit drei Blenden');
  assert.ok(sheets.some(s=>s.includes('Gesamtzeichnung mit Blenden')));
  assert.ok(sheets.some(s=>s.includes('Seitenblende links')&&s.includes('>720</text>')));
  assert.ok(sheets.some(s=>s.includes('Obere Blende')&&s.includes('>680</text>')));
  await tab(page,'Material').click();
  let material=await activeWork(page).innerText();
  assert.ok(material.includes('720 × 50 × 19')&&material.includes('680 × 80 × 19')&&material.includes('Weiß'));
  await reopen(id);await tab(page,'Projekt').click();await openFascias();
  assert.equal(await label('Seitenblende rechts · Rücksprung ab fertiger Front (mm)').inputValue(),'8');
  assert.equal(await label('Obere Blende · Höhe (mm)').inputValue(),'80');
  assert.deepEqual((await read(id)).classicalCabinet.input,old);
  // Import actual exported file as a copy.
  const exported=page.waitForEvent('download',{timeout:30000});await page.locator('#exportCurrentProject').click();
  const portable=await fs.readFile(await (await exported).path());
  await page.locator('#navProjects').click();
  await page.locator('#importProjectInput').setInputFiles({name:'blenden.ltnb',mimeType:'application/json',buffer:portable});
  await page.locator('#confirmImportProject').click();
  await page.waitForFunction(async id=>(await dbGetProjects()).some(p=>p.transferMeta?.sourceProjectId===id),id);
  const copy=await page.evaluate(async id=>(await dbGetProjects()).find(p=>p.transferMeta?.sourceProjectId===id),id);
  assert.deepEqual(copy.classicalCabinet.input,old);
  await open(page,cases[8]);await tab(page,'Projekt').click();
  const groupId=await page.evaluate(()=>current.id);
  await label('Gespeicherter Korpus').selectOption(id);
  await screen(page).getByRole('button',{name:'Korpus hinzufügen',exact:true}).click();
  await screen(page).getByRole('button',{name:'Korpus hinzufügen',exact:true}).click();
  // Edit the second copy directly in the assembly, without modifying its source.
  await screen(page).getByRole('button',{name:'Korpus 2 bearbeiten',exact:true}).click();await openFascias();
  await label('Seitenblende rechts · Breite (mm)').fill('40');
  await screen(page).getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true}).click();
  await screen(page).getByRole('button',{name:'Baugruppe speichern',exact:true}).click();
  await page.waitForFunction(async id=>(await dbGetProject(id))?.assembly?.units?.[1]?.input?.fascias?.right?.size===40,groupId);
  const saved=(await read(groupId)).assembly;
  assert.equal(saved.units[0].input.fascias.right.size,30);
  assert.equal((await read(id)).classicalCabinet.input.fascias.right.size,30);
  await tab(page,'Material').click();material=await activeWork(page).innerText();
  assert.ok(material.includes('2 × 720 × 50 × 19')&&material.includes('690 × 80 × 19')&&material.includes('Weiß'));
  const groupSheets=await draw('Schrankzeile mit Blenden');
  assert.ok(groupSheets.some(s=>s.includes('>1.370</text>')));
  assert.ok(groupSheets.some(s=>s.includes('Korpus 2')&&s.includes('Obere Blende')&&s.includes('>690</text>')));
  await reopen(groupId);
  assert.deepEqual((await read(groupId)).assembly,saved);
  await tab(page,'Material').click();assert.ok((await activeWork(page).innerText()).includes('690 × 80 × 19'));
  assert.deepEqual(errors,[]);
  assert.ok(alerts.every(x=>/Projekt wurde als neues Projekt importiert|Projekt gespeichert/.test(x)),JSON.stringify(alerts));
  console.log('FASCIA',name,'single / import / assembly edit / grouped cuts / complete PDF / reopened');
 }catch(error){const feedback=await page.evaluate(()=>document.querySelector('.screen.active')?.innerText.slice(0,2000));throw Error(error.message+'; visible text '+feedback+'; errors '+JSON.stringify(errors)+'; alerts '+JSON.stringify(alerts));}finally{await context.close();}
}

(async()=>{
 const origin=await startServer();
 try{
  for(const [name,engine] of (process.env.BROWSER==='webkit'?[['WebKit',webkit]]:[['Chromium',chromium]])){
   const browser=await engine.launch({headless:true,executablePath:process.env.WORKSHOP_BROWSER_EXECUTABLE||undefined});
   try{
    for(const [label,fn] of [['migration',migration],['underframes',basePreviews],['filled project pages',filledProjects],['cabinet and assembly fascias',fasciaProjects]]){
     try{await fn(browser,origin,name);}catch(error){failures.push(name+' '+label+': '+error.stack);console.error('FAIL',name,label,error.stack);}
    }
   }finally{await browser.close();}
  }
  if(failures.length)throw Error(failures.join('\n\n'));
  console.log('ALL BROWSER CHECKS PASSED');
 }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
