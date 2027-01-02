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
  const id=await page.evaluate(async()=>{
   await openPlinthWorkshop(null,'project','wangen-base-v1');
   const params={kind:'wangen-base-v1',heightBasis:'overall',rodHeightBasis:'standing-surface',
    width:'430',height:'490',depth:'400',wangeThickness:'18',variant:'round',rodJoint:'socket',
    rodDiameter:'30',rodFront:'200',rodHeight:'115',rodSocketDepth:'12',
    withRails:'yes',railHeight:'30',grooveWidth:'8',grooveDepth:'5',footLength:'60',reliefDepth:'4'};
   current.woodDrawingDraft=params;
   current.woodDrawing={type:params.kind,params,confirmed:true};
   await dbPutProject(current);
   return current.id;
  });
  const reopen=async()=>{
   await page.reload();
   await signIn();
   await page.locator('#navProjects').click();
   await page.locator('.projectCard[data-id="'+id+'"]').getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  };
  const workshop=page.locator('#plinthWorkshop');
  const drawing=workshop.getByText('Werkzeichnung',{exact:true});
  const svg=async()=>workshop.locator('img.wdDrawingImage').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)).join(''));
  const arrange=async()=>{
   await workshop.getByRole('button',{name:'Blatt anordnen',exact:true}).click();
   const dialog=page.getByRole('dialog',{name:'Blatt anordnen'});
   await dialog.waitFor();
   return dialog;
  };
  const choose=async(dialog,label)=>dialog.getByRole('combobox',{name:'Zeichnungselement',exact:true}).selectOption({label});
  const exclude=async(dialog,label)=>{
   await choose(dialog,label);
   await dialog.getByRole('button',{name:'Zeichnungselement entfernen',exact:true}).click();
  };
  const save=async dialog=>{
   await dialog.getByRole('button',{name:'Anordnung übernehmen',exact:true}).click();
   await dialog.waitFor({state:'hidden'});
  };

  await reopen();
  await drawing.click();
  const original=await svg();
  const version=await page.locator('html').getAttribute('data-app-version');
  const headers=async()=>workshop.locator('img.wdDrawingImage').evaluateAll(imgs=>imgs.map(img=>{
   const source=decodeURIComponent(img.src.slice(img.src.indexOf(',')+1));
   const page=new DOMParser().parseFromString(source,'image/svg+xml');
   return ['version','number'].map(name=>page.querySelector('[data-sheet-'+name+']')?.textContent);
  }));
  assert.deepEqual(await headers(),[[version,'1/2'],[version,'2/2']]);
  const portrait=await page.evaluate(()=>{
   const raw='<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297"/>';
   const [sheet]=projectDrawingSheets([raw],{title:'Sehr langer Projekttitel '.repeat(20)});
   const svg=new DOMParser().parseFromString(sheet,'image/svg+xml').documentElement;
   document.body.append(svg);
   try{
    const title=svg.querySelector('[data-sheet-title]'),version=svg.querySelector('[data-sheet-version]');
    return {title:title.textContent,version:version.textContent,clear:title.getBBox().x+title.getBBox().width<version.getBBox().x};
   }finally{svg.remove();}
  });
  assert.equal(portrait.version,version);
  assert.match(portrait.title,/…$/);
  assert.equal(portrait.clear,true);
  assert.match(original,/data-drawing-block="front"/);
  let dialog=await arrange();
  await exclude(dialog,'Vorderansicht');
  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  assert.equal(await svg(),original);

  dialog=await arrange();
  await exclude(dialog,'Vorderansicht');
  await dialog.getByRole('combobox',{name:'Blatt',exact:true}).selectOption({label:'Blatt 2'});
  await exclude(dialog,'Bohrbild Rundsteg');
  await exclude(dialog,'Anschluss des Rundstegs');
  await save(dialog);
  const reduced=await svg();
  assert.deepEqual(await headers(),[[version,'1/2'],[version,'2/2']]);
  for(const key of ['front','round-rod-bore','round-rod-joint-section'])
   assert.doesNotMatch(reduced,new RegExp('data-drawing-block="'+key+'"'));
  assert.doesNotMatch(reduced,/data-section-source="C-C"/);
  assert.match(reduced,/data-drawing-block="side"/);
  assert.equal(await page.evaluate(()=>current.plinthSheetArrangement.excludedKeys.length),3);
  assert.equal(await page.evaluate(()=>current.woodDrawing.params.rodDiameter),'30');

  await reopen();
  await drawing.click();
  assert.equal(await svg(),reduced);
  await workshop.getByText('Projekt',{exact:true}).click();
  const rail=workshop.getByLabel('Nutleistenhöhe (mm)',{exact:true});
  await rail.fill('35');
  await rail.blur();
  await drawing.click();
  assert.doesNotMatch(await svg(),/data-drawing-block="(?:front|round-rod-bore|round-rod-joint-section)"/);
  assert.match(await svg(),/Wangenhöhe einschließlich Feder · 460 mm/);
  const pdf=workshop.getByRole('button',{name:'A4-PDF herunterladen',exact:true});
  const [download]=await Promise.all([page.waitForEvent('download'),pdf.click()]);
  if(process.argv[2])await download.saveAs(process.argv[2]);

  dialog=await arrange();
  const restored=dialog.getByRole('combobox',{name:'Entferntes Zeichnungselement',exact:true});
  for(const label of ['Vorderansicht','Bohrbild Rundsteg','Anschluss des Rundstegs']){
   await restored.selectOption({label});
   await dialog.getByRole('button',{name:'Element wieder anzeigen',exact:true}).click();
  }
  await save(dialog);
  assert.match(await svg(),/data-drawing-block="front"/);
  assert.match(await svg(),/data-drawing-block="round-rod-bore"/);
  assert.match(await svg(),/data-section-source="C-C"/);
  assert.equal(await page.evaluate(()=>current.plinthSheetArrangement),null);

  // The selector remains usable on a one-sheet drawing, with no transfer target.
  await workshop.getByText('Projekt',{exact:true}).click();
  const options=label=>workshop.locator('label.wdField').filter({has:page.getByText(label,{exact:true})}).locator('select');
  await options('Ausführung').selectOption({label:'Ohne Steg'});
  await options('Wangenunterkanten').selectOption({label:'Ohne Nutleisten'});
  await drawing.click();
  dialog=await arrange();
  assert.equal(await dialog.getByRole('combobox',{name:'Zeichnungselement',exact:true}).isVisible(),true);
  assert.equal(await dialog.getByRole('button',{name:'Auf anderes Blatt verschieben',exact:true}).isVisible(),false);
  await exclude(dialog,'Vorderansicht');
  await save(dialog);
  assert.doesNotMatch(await svg(),/data-drawing-block="front"/);
  assert.deepEqual(errors,[]);
  console.log('Zeichnungselemente entfernt, über Maßänderung und Wiederöffnen erhalten, A4-PDF exportiert und Elemente wiederhergestellt.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
