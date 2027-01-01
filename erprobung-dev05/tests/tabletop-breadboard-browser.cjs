const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))throw Error('Invalid path');
  const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png'};
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
  res.end(await fs.readFile(file));
 }catch{res.writeHead(404).end();}
});

async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=process.env.DRAWING_BROWSER==='webkit'?await webkit.launch({executablePath:webkit.executablePath()}):
  await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:768},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(origin+'/'))return route.continue();
   if(url.endsWith('/__auth_probe'))return route.fulfill({status:200,json:{},
    headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
   return route.abort();
  });
  const signIn=async()=>{
   await page.locator('#secureCode').fill('local-test');
   await page.locator('#secureSubmit').click();
   await page.locator('#secureGate').waitFor({state:'hidden'});
  };
  await page.goto(origin+'/index.html');
  await signIn();
  page.setDefaultTimeout(12000);
  const projects=page.getByRole('button',{name:'Meine Projekte',exact:true});
  await projects.click();
  const file=process.argv[2];
  if(!file)throw Error('Usage: node tests/tabletop-breadboard-browser.cjs project.ltnb [pdf-output]');
  const {project:original}=JSON.parse(await fs.readFile(file,'utf8'));
  await page.locator('#importProjectInput').setInputFiles(file);
  await page.locator('#confirmImportProject').click();
  const card=page.locator('.projectCard').filter({hasText:'Tischplatte 01'});
  await card.getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  const workshop=page.locator('#boardWorkshop');
  await workshop.getByText('Werkzeichnung',{exact:true}).click();
  const pdf=workshop.getByRole('button',{name:'A4-PDF herunterladen',exact:true});
  assert.equal(await pdf.isDisabled(),true);
  const snapshot=await page.evaluate(()=>{
   const c=current.construction,o=constructionCompute(c);
   const other=constructionCompute({...c,base:{...c.base,grainReference:'axis',grain:'length'}});
   return {construction:c,ready:o.ready,parts:o.parts,axisParts:other.parts};
  });
  assert.deepEqual(snapshot.construction.base,original.construction.base);
  assert.deepEqual(snapshot.construction.parts,original.construction.parts);
  assert.deepEqual(snapshot.construction.operations,original.construction.operations);
  assert.equal(snapshot.construction.revision,44);
  assert.equal(snapshot.construction.confirmedRevision,null);
  assert.equal(snapshot.ready,true);
  assert.deepEqual(snapshot.parts,snapshot.axisParts);
  assert.deepEqual(snapshot.parts.filter(row=>row.name==='Hirnleiste').map(row=>[row.length,row.width,row.thickness]),
   [[1000,60,30],[1000,60,30]]);
  await workshop.getByText('Projekt',{exact:true}).click();
  assert.equal(await workshop.locator('select[data-c-field="grainReference"]').inputValue(),'parallel');
  assert.equal(await workshop.locator('select[data-c-field="grainEdge"]').inputValue(),'A');
  const confirm=workshop.getByRole('button',{name:'Konstruktion prüfen und übernehmen',exact:true});
  await confirm.click();
  await page.waitForFunction(()=>current.construction.confirmedRevision===current.construction.revision);
  await workshop.getByText('Werkzeichnung',{exact:true}).click();
  assert.equal(await pdf.isEnabled(),true);
  const pages=await workshop.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)));
  assert.equal(pages.length,2);
  for(const sheet of pages){
   assert.match(sheet,/data-sheet-description=""[^>]*>[^<]*Stand 44<\/text>/);
   assert.doesNotMatch(sheet,/Stand 0\b/);
  }
  const descriptions=await page.evaluate(()=>{
   const raw='<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"/>';
   const subtitle=(project,stand=null)=>{
    const [sheet]=projectDrawingSheets([raw],project,'Prüfblatt',stand);
    return new DOMParser().parseFromString(sheet,'image/svg+xml').querySelector('[data-sheet-description]')?.textContent;
   };
   const head={...current.construction,revision:45,base:{...current.construction.base,length:1600}};
   return {
    updated:subtitle({...current,construction:head}),
    userText:subtitle({...current,customDescription:'Eigene Beschreibung',construction:head}),
    cabinet:subtitle({classicalCabinet:{revision:7},customDescription:'Korpus aus Buche'}),
    assembly:subtitle({mode:'Baugruppe'},9),
    draft:subtitle({plinthRevision:3,woodDrawingDraft:{width:520},woodDrawing:{params:{width:500}}})
   };
  });
  assert.match(descriptions.updated,/1600 × 1000 × 30 mm.*Stand 45/);
  assert.equal(descriptions.userText,'Eigene Beschreibung · Stand 45');
  assert.equal(descriptions.cabinet,'Korpus aus Buche · Stand 7');
  assert.equal(descriptions.assembly,'Stand 9');
  assert.equal(descriptions.draft,undefined);
  assert.match(pages[0],/L1–L1 · Blatt 2/);
  assert.match(pages[0],/parallel zu Kante A/);
  assert.match(pages[1],/L1–L1 · HIRNLEISTEN/);
  const [download]=await Promise.all([page.waitForEvent('download'),pdf.click()]);
  if(process.argv[3])await download.saveAs(process.argv[3]);
  console.log('Original importiert, Faserbezug und Maße beibehalten, zwei Hirnleisten und A4-PDF geprüft.');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
