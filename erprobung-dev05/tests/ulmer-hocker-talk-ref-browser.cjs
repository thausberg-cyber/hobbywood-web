/* Pass the private project export with the reference confirmed in Talk by path. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const projectFile=process.argv[2];
if(!projectFile)throw Error('Usage: node tests/ulmer-hocker-talk-ref-browser.cjs project.ltnb [pdf-output]');
const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))throw Error('invalid path');
  const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png'};
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
  res.end(await fs.readFile(file));
 }catch{res.writeHead(404).end();}
});

async function run(){
 const {project}=JSON.parse(await fs.readFile(projectFile,'utf8'));
 const {ulmerHockerModel}=await import('../core/ulmer-hocker.mjs');
 const original=ulmerHockerModel(project);
 assert.equal(project.sketches.length,0);
 assert.equal(original.rodLength,430);
 assert.equal(original.rodHeight,115);
 assert.equal(original.rodDepth,null);
 assert.equal(original.classicFromTalk,true);
 assert.equal(original.division,null);
 assert.deepEqual(original.cuts.map(part=>part.length_mm),[430,490]);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1240,height:980},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  let finishTalk,startTalk;
  const awaitingTalk=new Promise(resolve=>{startTalk=resolve;});
  const releaseTalk=new Promise(resolve=>{finishTalk=resolve;});
  await page.route('**/*',async route=>{
   const url=route.request().url();
   if(url.startsWith(origin+'/'))return route.continue();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   if(url.endsWith('/__auth_probe'))return route.fulfill({status:200,json:{},headers});
   if(url.endsWith('/talk')){
    startTalk();
    await releaseTalk;
    return route.fulfill({status:200,headers,json:{analysis:project.analysis,
     workshopDialogueMode:'dev41-free-talk-v1',reply:'Prüfantwort am aktuellen Gesprächsstand.'}});
   }
   return route.abort();
  });
  await page.goto(origin+'/index.html');
  await page.locator('#secureCode').fill('local-test');
  await page.locator('#secureSubmit').click();
  await page.locator('#secureGate').waitFor({state:'hidden'});
  await page.locator('#navProjects').click();
  await page.locator('#importProjectInput').setInputFiles(projectFile);
  await page.locator('#confirmImportProject').click();
  await page.locator('#projects .projectCard').filter({hasText:'Ulmer Hocker'}).getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  await page.locator('#record.active').waitFor();
  await page.locator('#chatInput').fill('Bitte zeige mir den bestätigten Projektstand.');
  await page.locator('#sendChat').scrollIntoViewIfNeeded();
  const window=page.locator('#workWindow');
  await window.evaluate(el=>{el.scrollTop=Math.min(1100,el.scrollHeight-el.clientHeight);});
  const before=await window.evaluate(el=>el.scrollTop);
  assert.ok(before>300,'Die Probe muss im langen Gespräch unterhalb des Anfangs stattfinden.');
  await page.locator('#sendChat').click();
  await Promise.race([awaitingTalk,page.waitForTimeout(6000).then(()=>{throw Error('Talk request missing: '+JSON.stringify(errors));})]);
  const during=await window.evaluate(el=>el.scrollTop);
  assert.ok(Math.abs(during-before)<5,JSON.stringify({before,during}));
  finishTalk();
  await page.getByText('Prüfantwort am aktuellen Gesprächsstand.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Beitrag senden',exact:true}).waitFor();
  const after=await window.evaluate(el=>el.scrollTop);
  assert.ok(Math.abs(after-before)<5,JSON.stringify({before,after}));
  await page.locator('.tab[data-pane=woodDrawingPane]').click();
  const preview=page.locator('.stockDrawingPreview img');
  assert.equal(await preview.count(),1);
  assert.match(await page.locator('#woodDrawingBox').innerText(),/Bitte 21 oder 23 Teilfelder/);
  assert.match(await page.locator('#woodDrawingBox').innerText(),/Fußaussparung.*R20.*offen/);
  const initialPage=decodeURIComponent(await preview.first().getAttribute('src'));
  assert.ok(initialPage.includes('490 × 400 × 18'));
  assert.ok(initialPage.includes('Rundsteg · Ø 30 · L 430'));
  await page.getByText('Ulmer Hocker – Ausführung festlegen',{exact:true}).click();
  await page.getByLabel('Fingerzinkenteilung',{exact:true}).selectOption({label:'23 Teilfelder · 17,39 mm'});
  await page.getByLabel('Stegachse ab Vorderkante (mm)',{exact:true}).fill('200');
  await page.getByRole('button',{name:'Ausführung bestätigen',exact:true}).click();
  await page.waitForFunction(()=>current.ulmerDetailDecisions?.zinken==='upper');
  assert.equal(await preview.count(),2);
  for(const viewport of [{width:1240,height:980},{width:1024,height:768},{width:768,height:1024}]){
   await page.setViewportSize(viewport);
   const fit=await preview.first().evaluate(img=>{
    const a=img.getBoundingClientRect(),b=img.closest('.workWindow').getBoundingClientRect();
    const available=img.closest('.workWindow').clientHeight;
    return img.complete&&img.naturalWidth>0&&a.left>=b.left-1&&a.right<=b.right+1&&a.height<available;
   });
   assert.equal(fit,true,'Das vollständige Blatt muss in die Vorschau passen: '+JSON.stringify(viewport));
  }
  const sources=(await preview.evaluateAll(images=>images.map(img=>decodeURIComponent(img.getAttribute('src'))))).join('');
  for(const value of ['23 gleich breite Teilfelder','17,39','430','200','115','Kontur offen'])assert.ok(sources.includes(value),value);
  await page.locator('.tab[data-pane=material]').click();
  assert.match(await page.locator('#materialBox').innerText(),/Seitenplatte.*490 mm.*400 mm.*18 mm/s);
  assert.match(await page.locator('#materialBox').innerText(),/Rundsteg · Ø 30 × 430 mm/);
  await page.locator('.tab[data-pane=woodDrawingPane]').click();
  await page.locator('[data-ulmer-pdf]').click();
  await page.getByText('PDF öffnen oder speichern',{exact:true}).waitFor({timeout:30000});
  if(process.argv[3]){
   const [download]=await Promise.all([page.waitForEvent('download'),page.getByText('PDF öffnen oder speichern',{exact:true}).click()]);
   await download.saveAs(process.argv[3]);
  }
  assert.deepEqual(errors,[]);
  console.log('Neuer iPad-Export ohne bestätigten Skizzeneintrag: Talk-Position, vollständige Ansicht, Rohzuschnitt und Ausgabe mit gewählter klassischer Teilung geprüft.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
