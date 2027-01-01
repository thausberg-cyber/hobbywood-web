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
  await page.evaluate(async()=>{
   window.prompt=()=>{throw Error('Das Formular darf keinen Browserdialog verwenden.');};
   resetProject('Eigenes Projekt');
   current.title='Korpus links';
   await dbPutProject(current);
  });
  const projects=page.getByRole('button',{name:'Meine Projekte',exact:true});
  await projects.click();
  const open=page.getByRole('button',{name:'Sammlung anlegen',exact:true});
  const name=page.getByLabel('Name der Sammlung',{exact:true});
  const save=page.getByRole('button',{name:'Sammlung speichern',exact:true});
  const status=page.locator('#collectionStatus');
  await open.click();
  assert.equal(await open.getAttribute('aria-expanded'),'true');
  assert.equal(await name.evaluate(input=>input===document.activeElement),true);
  await name.fill('  ');
  await save.click();
  assert.equal(await status.textContent(),'Bitte einen Namen für die Sammlung eingeben.');
  await name.fill('Küche');
  await save.click();
  await name.waitFor({state:'hidden'});
  assert.equal(await status.textContent(),'Sammlung „Küche“ angelegt.');
  assert.equal(await open.getAttribute('aria-expanded'),'false');
  const folder=page.locator('.collectionCard').filter({hasText:'Küche'});
  assert.equal(await folder.getByText('Noch keine Projekte in dieser Sammlung.').isVisible(),true);

  await open.click();
  await name.fill('küche');
  await save.click();
  await page.getByText('Diese Sammlung gibt es bereits.',{exact:true}).waitFor();
  assert.equal(await folder.count(),1);
  await page.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await name.waitFor({state:'hidden'});

  await page.getByLabel('Ablage für Korpus links',{exact:true}).selectOption({label:'Küche'});
  await folder.getByText('Korpus links',{exact:true}).waitFor();
  await page.reload();
  await signIn();
  await projects.click();
  await folder.locator('summary').waitFor();
  await folder.locator('summary').click();
  await folder.getByText('Korpus links',{exact:true}).waitFor();
  assert.equal(await page.evaluate(async()=>(await dbGetCollections()).length),1);
  assert.deepEqual(errors,[]);
  console.log('Sammlung ohne Browserdialog angelegt, doppelte Namen geprüft, Projekt zugeordnet und nach Neuladen wiedergefunden.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
