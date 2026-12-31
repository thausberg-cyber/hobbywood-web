const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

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
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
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
   if(url.endsWith('/analyze'))return route.fulfill({status:200,json:{
     object:'Flurkonsole',summary:'Freier Entwurf einer Flurkonsole.',recognized:[],unknown:[],assumptions:[],
     stateVersion:2,deferralVersion:1,workshopDialogueMode:'dev41-free-talk-v1'
    },headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
   if(url.endsWith('/talk'))return route.fulfill({status:200,json:{
     reply:'Die Bauteile sind übernommen.',analysis:{object:'Flurkonsole',summary:'Bestätigte Bauteile',unknown:[],assumptions:[],
      recognized:['Seitenwange: 735 × 280 × 19 mm','Deckbrett: 920 × 300 × 19 mm','Boden: 882 × 272,5 × 19 mm'],
      stateVersion:2,deferralVersion:1},workshopDialogueMode:'dev41-free-talk-v1'
    },headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
   return route.abort();
  });
  await page.goto(origin+'/index.html');
  await page.locator('#secureCode').fill('local-test');
  await page.locator('#secureSubmit').click();
  await page.locator('#secureGate').waitFor({state:'hidden'});
  await page.locator('#startDevelop').click();
  await page.locator('#developText').fill('Eine frei geplante Flurkonsole aus Eiche-Leimholz.');
  await page.locator('#developGo').click();
  await page.locator('#record.active').waitFor();
  const dimensions=[
   'Seitenwange 735 × 280 × 19',
   'Deckbrett 920 × 300 × 19',
   'Boden 882 × 272,5 × 19'
  ].join('\n');
  await page.locator('#chatInput').fill(dimensions);
  await page.locator('#sendChat').click();
  await page.waitForFunction(()=>current.confirmedTalkParts?.length===3);
  const check=async()=>{
   await page.locator('.tab[data-pane=woodDrawingPane]').click();
   const svg=decodeURIComponent(await page.getByAltText('A4-Planungszeichnung Flurkonsole').getAttribute('src'));
   for(const value of ['735','280','920','300','882','272,5','19'])assert.ok(svg.includes(value),value);
   await page.locator('.tab[data-pane=material]').click();
   const table=page.locator('#materialBox');
   for(const [name,re] of [['Seitenwange',/735 mm.*280 mm.*19 mm/s],['Deckbrett',/920 mm.*300 mm.*19 mm/s],['Boden',/882 mm.*272,5 mm.*19 mm/s]]){
    assert.match(await table.getByRole('row').filter({hasText:name}).innerText(),re);
   }
  };
  await check();
  await page.locator('#saveProject').click();
  await page.locator('#navProjects').click();
  await page.locator('#projects .projectCard').filter({hasText:'Flurkonsole'}).getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  await page.locator('#record.active').waitFor();
  await check();
  assert.deepEqual(await page.evaluate(async()=>(await dbGetProject(current.id)).confirmedTalkParts.map(part=>part.length_mm)),[735,920,882]);
  await page.locator('.tab[data-pane=woodDrawingPane]').click();
  const download=page.waitForEvent('download');
  await page.locator('[data-parts-pdf]').click();
  const file=await download;
  if(process.argv[2])await file.saveAs(process.argv[2]);
  assert.match(file.suggestedFilename(),/Flurkonsole.*A4\.pdf/i);
  assert.deepEqual(errors,[]);
  console.log('Neue Flurkonsole: im Talk bestätigte Bauteile erzeugen Werkzeichnung, A4-PDF und Zuschnittliste auch nach Wiederöffnen.');
  const id=await page.evaluate(()=>current.id);
  await page.locator('#navProjects').click();
  const card=page.locator('.projectCard[data-id="'+id+'"]');
  const dialog=page.getByRole('dialog',{name:'Projekt löschen?'});
  await card.getByRole('button',{name:'Löschen',exact:true}).click();
  await dialog.getByText('Flurkonsole',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.ok(await card.isVisible());
  assert.ok(await page.evaluate(id=>dbGetProject(id),id));
  await card.getByRole('button',{name:'Löschen',exact:true}).click();
  await dialog.getByRole('button',{name:'Projekt löschen',exact:true}).click();
  await card.waitFor({state:'detached'});
  assert.equal(await page.evaluate(id=>dbGetProject(id),id),null);
  console.log('Löschdialog geprüft: Abbrechen erhält das Projekt; Bestätigen entfernt Karte und gespeicherten Eintrag.');

 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
