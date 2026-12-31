/* Pass the private, unmodified .ltnb export by path. The fixture is never committed. */
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const projectFile=process.argv[2];
if(!projectFile)throw Error('Usage: node tests/ulmer-hocker-browser.cjs /path/to/Ulmer_Hocker.ltnb [pdf-output]');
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
 const {project:original}=JSON.parse(await fs.readFile(projectFile,'utf8'));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:768},acceptDownloads:true});
  const pagesErrors=[],network=[];
  page.on('pageerror',error=>pagesErrors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(origin+'/'))return route.continue();
   if(url.endsWith('/__auth_probe'))return route.fulfill({status:200,json:{},
    headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
   network.push(url);return route.abort();
  });
  await page.goto(origin+'/index.html');
  await page.locator('#secureCode').fill('local-test');
  await page.locator('#secureSubmit').click();
  await page.locator('#secureGate').waitFor({state:'hidden'});
  await page.locator('#navProjects').click();
  await page.locator('#importProjectInput').setInputFiles(projectFile);
  await page.locator('#confirmImportProject').click();
  const open=async()=>{
   await page.locator('#projects .projectCard').filter({hasText:'Ulmer Hocker'}).getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
   await page.locator('#record.active').waitFor();
  };
  await open();
  assert.match(await page.locator('#editableOpen').innerText(),/Bohrungsgröße für den Buchen-Rundstab/);
  const draft=async()=>{
   await page.locator('.tab[data-pane=woodDrawingPane]').click();
   const svg=await page.getByAltText('A4-Planungszeichnung Ulmer Hocker').getAttribute('src');
   assert.match(decodeURIComponent(svg),/490 × 400 × 18/);
   assert.doesNotMatch(decodeURIComponent(svg),/472 × 400 × 18/);
   const preview=await page.locator('#woodDrawingBox').innerText();
   for(const detail of ['47 / 34 mm','80 mm','394 mm lichter Weite','Ø 30 mm','115 mm','späteren Klärung'])assert.ok(preview.includes(detail),detail);
   await page.locator('.tab[data-pane=material]').click();
   const material=page.locator('#materialBox');
   const side=await material.getByRole('row').filter({hasText:'Seitenplatte'}).innerText();
   assert.match(side,/490 mm.*400 mm.*18 mm/s);
   assert.match(await material.innerText(),/Sitzplatte.*430 mm.*400 mm.*18 mm/s);
   assert.equal(await material.getByRole('row').filter({hasText:/Buchen|Rundsteg/}).count(),0);
  };
  await draft();
  await page.locator('#saveProject').click();
  await page.locator('#navProjects').click();
  await open();
  await draft();
  await page.locator('.tab[data-pane=woodDrawingPane]').click();
  await page.locator('[data-ulmer-pdf]').click();
  await page.getByText('PDF öffnen oder speichern',{exact:true}).waitFor({timeout:30000});
  if(process.argv[3]){
   const [download]=await Promise.all([page.waitForEvent('download'),page.getByText('PDF öffnen oder speichern',{exact:true}).click()]);
   await download.saveAs(process.argv[3]);
  }
  const persisted=await page.evaluate(()=>dbGetProject(current.id));
  assert.deepEqual(persisted.analysis,original.analysis);
  assert.deepEqual(persisted.photos.map(photo=>photo.dataUrl),original.photos.map(photo=>photo.dataUrl));
  const {ulmerHockerModel,ulmerHockerTalkState}=await import('../core/ulmer-hocker.mjs');
  const conflicting=structuredClone(original);
  conflicting.analysis.recognized.push('Fertige Außenbreite: 450 mm');
  assert.equal(ulmerHockerModel(conflicting).cuts.length,0);
  const oldQuestion=original.analysis.unknown[0];
  const filtered=ulmerHockerTalkState(original,original.analysis,'Nächster offener Punkt: '+oldQuestion);
  assert.equal(filtered.analysis.unknown[0],'Bohrungsgröße für den Buchen-Rundstab');
  assert.doesNotMatch(filtered.reply,/Keilgeometrie/);
  assert.deepEqual(persisted.sketches.map(s=>s.analysis),original.sketches.map(s=>s.analysis));
  assert.deepEqual(pagesErrors,[]);
  assert.deepEqual(network,[]);
  console.log('Originalimport, Talk, Werkzeichnung, Zuschnitt, Speichern/Wiederöffnen und A4-PDF geprüft.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
