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
  page.on('dialog',dialog=>{if(!dialog.message().includes('importiert'))errors.push(dialog.message());return dialog.accept();});
  await page.route('**/*',async route=>{
   const url=route.request().url();
   if(new URL(url).pathname==='/core/ladder-drawing.mjs'&&url.startsWith(origin+'/')){
    const source=await fs.readFile(path.join(root,'core','ladder-drawing.mjs'),'utf8');
    const original='function sheet(title,subtitle,body,number,total){';
    assert.ok(source.includes(original));
    return route.fulfill({contentType:'text/javascript',body:source.replace(original,original+`
     if(globalThis.testLadderLayoutFailure&&subtitle==='Gesamtübersicht')
      body+=Array.from({length:18},(_,i)=>'<line x1="220" x2="263" y1="'+(147+i)+'" y2="'+(147+i)+'" class="dim"/>').join('')
       +'<text x="240" y="156" text-anchor="middle" data-label-placement="dimension">1234</text>';
    `)});
   }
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
  const scales=await page.evaluate(async()=>{
   const {denominators,normalizeChoice,requireDenominator}=await import('./core/drawing-scales.mjs');
   const {buildFrameConstruction,frameSample}=await import('./core/frame-construction.mjs');
   const oldFrame={...frameSample(),width:450,height:2000,viewScale:'16'};
   const updatedFrame=buildFrameConstruction(oldFrame);
   const largeFrame=buildFrameConstruction({...frameSample(),width:2500,height:4100});
   const html=label=>`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210"><text x="12" y="40">${label}</text></svg>`;
   let rejected='';
   try{await checkedDrawingSheets([html('Vorderansicht · M 1:16')]);}catch(error){rejected=error.message;}
   let tooLarge='';
   try{requireDenominator(51);}catch(error){tooLarge=error.message;}
   const migrated=constructionNew();
   migrated.viewScale='100';
   const normalized=constructionValidate(migrated);
   return {denominators,rejected,tooLarge,legacy:normalizeChoice('1:12,5'),frameScale:updatedFrame.scale,largeFrameScale:largeFrame.scale,
    oldFrameUnchanged:oldFrame.viewScale==='16'&&oldFrame.height===2000,
    choice:normalized.viewScale,options:Object.keys(DRAWING_SCALES)};
  });
  assert.deepEqual(scales.denominators,[1,2,5,10,20,50]);
  assert.match(scales.rejected,/Maßstab 1:16/);
  assert.match(scales.tooLarge,/1:50/);
  assert.equal(scales.legacy,'20');
  assert.equal(scales.choice,'auto');
  assert.equal(scales.frameScale,.05);
  assert.equal(scales.largeFrameScale,.02);
  assert.equal(scales.oldFrameUnchanged,true);
  assert.deepEqual(scales.options.sort(),['1','10','2','20','5','50','auto']);

  const headingSpacing=await page.evaluate(async()=>{
   const {reviewDrawingPages,prepareDrawingPages}=await import('./core/drawing-sheet-layout.mjs?v=einzelne-textfelder');
   const {createProjectSheetArrangement}=await import('./frame-sheet-arrange.mjs?v=einzelne-textfelder');
   const make=(w,h)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
    <rect x="7" y="6" width="${w-14}" height="${h-12}" fill="none" stroke="#111"/>
    <line x1="7" x2="${w-7}" y1="26" y2="26" stroke="#111"/>
    <g data-project-sheet-header=""><text x="12" y="14">Titel</text></g>
    <g data-drawing-block="view" data-drawing-block-label="Ansicht">
     <rect x="30" y="60" width="70" height="45" fill="none" stroke="#111"/>
     <text x="48" y="115" data-label-placement="dimension">100</text>
    </g></svg>`;
   const source=[make(297,210),make(210,297)];
   const root=svg=>new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
   const shift=svg=>root(svg).querySelector('[data-drawing-block="view"]').getAttribute('transform');
   const compact=reviewDrawingPages(document,source);
   const tight=reviewDrawingPages(document,[source[0].replace('y="60"','y="31"')]);
   const obstacle=source[0].replace('<g data-drawing-block=',`<line data-arrange-fixed="" x1="24" x2="105" y1="58" y2="58" stroke="#111"/><g data-drawing-block=`);
   const guarded=reviewDrawingPages(document,[obstacle]);
   const positions={'cabinet-1-view':{sheet:0,x:0,y:8}};
   let value={positions,signature:'same'};
   const arrangement=createProjectSheetArrangement({rawPages:()=>[source[0]],formatSheets:pages=>pages,
    load:()=>value,signature:()=>'same',save:async next=>{value=next;}});
   const savedPage=arrangement.pages().pages[0];
   const legacy=root(prepareDrawingPages(document,[savedPage])[0]);
   value=null;
   arrangement.open(()=>{});
   const dialog=document.querySelector('dialog.frame-sheet-arrange[open]');
   const editor=dialog.querySelector('.frame-arrange-preview').shadowRoot.querySelector('svg');
   const editShift=editor.querySelector('[data-drawing-block="view"]').getAttribute('transform');
   editor.querySelector('[aria-label="Ansicht verschieben"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}));
   await [...dialog.querySelectorAll('button')].find(button=>button.textContent==='Anordnung übernehmen').onclick();
   const saved=root(prepareDrawingPages(document,arrangement.pages().pages)[0]);
   const savedShift=saved.querySelector('[data-drawing-block="view"]').getAttribute('transform');
   const savedMove=saved.querySelector('[data-arrange-id]').getAttribute('transform');
   return {savedShift,savedMove,shifts:compact.sheets.map(sheet=>shift(sheet.svg)),tight:shift(tight.sheets[0].svg),
    guarded:shift(guarded.sheets[0].svg),legacy:legacy.querySelector('[data-arrange-id]').getAttribute('transform'),
    fixed:root(compact.sheets[0].svg).querySelector('svg > rect').getAttribute('y'), editShift,
    same:prepareDrawingPages(document,source).every((svg,i)=>svg===compact.sheets[i].svg)};
  });
  assert.deepEqual(headingSpacing.shifts,['translate(0 -28)','translate(0 -28)']);
  assert.equal(headingSpacing.fixed,'6');
  assert.equal(headingSpacing.same,true);
  assert.equal(headingSpacing.tight,null);
  assert.equal(headingSpacing.guarded,null);
  assert.equal(headingSpacing.legacy,'translate(0 8)');
  assert.equal(headingSpacing.editShift,headingSpacing.shifts[0]);
  assert.equal(headingSpacing.savedShift,headingSpacing.editShift);
  assert.equal(headingSpacing.savedMove,'translate(0 1)');

  const placement=await page.evaluate(async()=>{
   const {reviewDrawingPages,drawingSheetPreview,prepareDrawingPages}=await import('./core/drawing-sheet-layout.mjs?v=einzelne-textfelder');
   const sheet=(first,last,orientation)=>`<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">
    <g transform="${orientation}">
     ${Array.from({length:last-first+1},(_,i)=>`<line x1="30" x2="70" y1="${first+i}" y2="${first+i}" class="dim"/>`).join('')}
     <text x="50" y="42" text-anchor="middle" data-label-placement="dimension" style="font:3.5px Arial">100</text>
    </g></svg>`;
   const recoverable=[sheet(34,43,''),sheet(34,43,'rotate(-90 50 42)')];
   const fitted=prepareDrawingPages(document,recoverable);
   const overlap=reviewDrawingPages(document,[sheet(32,50,'')]);
   const preview=drawingSheetPreview(document,overlap.sheets[0]);
   const exported=prepareDrawingPages(document,overlap.pages);
   let exportIssue='';
   try{prepareDrawingPages(document,[sheet(32,50,'').replace('x="50"','x="4000"')]);}catch(error){exportIssue=error.message;}
   return {
    fitted:fitted.map(svg=>new DOMParser().parseFromString(svg,'image/svg+xml').querySelector('text').outerHTML),
    warning:preview.textContent,visible:!!preview.querySelector('img'),
    marked:overlap.sheets[0].svg.includes('data-layout-conflict'),same:exported[0]===overlap.sheets[0].svg,exportIssue
   };
  });
  assert.equal(placement.fitted.length,2);
  for(const label of placement.fitted)assert.match(label,/transform="translate\([^)]*[1-5][^)]*\)">100<\/text>/);
  assert.equal(placement.warning,'');
  assert.equal(placement.visible,true);
  assert.equal(placement.marked,false);
  assert.equal(placement.same,true);
  assert.match(placement.exportIssue,/Blatt 1: Maßzahl „100“ liegt außerhalb/);

  const compact=await page.evaluate(async()=>{
   const {frameSample}=await import('./core/frame-construction.mjs');
   const {ladderFrames,ladderAssembly}=await import('./core/ladder-assembly.mjs');
   const {ladderDrawingPages}=await import('./core/ladder-drawing.mjs');
   const {createDrawingSheetLayout}=await import('./core/drawing-sheet-layout.mjs?v=einzelne-textfelder');
   const input={...frameSample(),width:450,height:2000,horizontalWidth:50,bottomClearance:20,topRecess:20,
    members:Array.from({length:5},()=>({kind:'traverse',direction:'horizontal',width:50,thickness:30,autoSpace:true,joint:'butt'}))};
   const frames=ladderFrames([0,600,1000,600].map((gap,index)=>({id:String(index),title:'Leiter',input,gap})));
   const levels=frames[0].levels.map(level=>level.height).sort((a,b)=>a-b);
   const shelves=[0,5,2,1,3,4,6].map((level,index)=>({id:'s'+(index+1),left:'0',right:'3',height:levels[level],
    thickness:19,material:'Buche'}));
   const result=ladderAssembly(frames,shelves,[{kind:'spreaders',left:'1',right:'2',lower:'s3',upper:'s5',offset:20}]);
   const layout=createDrawingSheetLayout(document);
   let pages;
   try{pages=ladderDrawingPages(result,frames,'Leiterregal',layout);}finally{layout.close();}
   const parser=new DOMParser();
   const drawings=pages.map(svg=>parser.parseFromString(svg,'image/svg+xml'));
   const view=drawings[0].querySelector('[data-drawing-block="ladder-front"]');
   const plan=drawings[0].querySelector('[data-drawing-block="ladder-plan"]');
   const rear=drawings.map(svg=>svg.querySelector('[data-drawing-block="brace-view"]')).find(Boolean);
   const label=[...rear.querySelectorAll('text')].find(text=>text.textContent.startsWith('Fachboden 3'));
   const heights=[...rear.querySelectorAll('rect.visible-edge')].slice(2).map(rect=>Number(rect.getAttribute('y'))+Number(rect.getAttribute('height')));
   const {createProjectSheetArrangement}=await import('./frame-sheet-arrange.mjs?v=einzelne-textfelder');
   const design=structuredClone(result.dimensions);
   let stored;
   const arrangement=createProjectSheetArrangement({
    rawPages:()=>pages,formatSheets:source=>projectDrawingSheets(source,{title:'Leiterregal'}),
    signature:()=>'v3',load:()=>stored,save:async value=>{stored=value;}
   });
   function getBlock(svg,key){
    return svg.querySelector('[data-drawing-block="'+key+'"]');
   }
   function blockOnPage(svg,key){
    return getBlock(svg,key).closest('[data-arrange-id]');
   }
   const boreSheet=drawings.findIndex(svg=>getBlock(svg,'ladder-bore-data'));
   function openBorePage(){
    arrangement.open(()=>{});
    const editor=document.querySelector('dialog.frame-sheet-arrange[open]');
    const select=editor.querySelector('select[aria-label="Blatt"]');
    select.value=String(boreSheet);
    select.dispatchEvent(new Event('change'));
    return editor;
   }
   const editor=openBorePage();
   const svg=editor.querySelector('.frame-arrange-preview').shadowRoot.querySelector('svg');
   const names=['ladder-profile','ladder-rear-post','ladder-bore-data','ladder-cut-data','ladder-levels'];
   const independent=new Set(names.map(key=>blockOnPage(svg,key).dataset.arrangeId)).size;
   const bore=blockOnPage(svg,'ladder-bore-data'),side=blockOnPage(svg,'ladder-profile');
   const textHandle=svg.querySelector('[aria-label="Stiftbohrungen · Textfeld verschieben"]');
   textHandle.focus();
   textHandle.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}));
   const xAfterMove=bore.getAttribute('transform');
   const sideAfterMove=side.getAttribute('transform');
   await [...editor.querySelectorAll('button')].find(button=>button.textContent==='Anordnung übernehmen').onclick();
   assertSaved();
   function assertSaved(){
    if(!stored?.positions[bore.dataset.arrangeId])throw Error('Das verschobene Textfeld wurde nicht gespeichert.');
   }
   const reopened=openBorePage();
   const editSvg=reopened.querySelector('.frame-arrange-preview').shadowRoot.querySelector('svg');
   const positionAfterReopen=blockOnPage(editSvg,'ladder-bore-data').getAttribute('transform');
   reopened.close();
   const arranged=arrangement.pages().pages;
   const arrangedPdf=await drawingPagesPdfBlob(arranged);
   const containsCutList=arranged.some(svg=>/Zuschnitt L × B × D|ladder-cuts/u.test(svg));
   const previewPosition=blockOnPage(parser.parseFromString(arranged[boreSheet],'image/svg+xml'),'ladder-bore-data').getAttribute('transform');
   // A previous arrangement moved the whole view. Give its new parts that same offset.
   stored={signature:'v2',positions:{[side.dataset.arrangeId]:{sheet:boreSheet,x:0,y:2}}};
   const migrated=parser.parseFromString(arrangement.pages().pages[boreSheet],'image/svg+xml');
   const migratedPosition=blockOnPage(migrated,'ladder-bore-data').getAttribute('transform');

   return {width:result.dimensions[0],front:view.querySelector('text').getAttribute('y'),
    plan:plan.querySelector('text.heading')?.getAttribute('y'),
    lowerLabel:Number(label.getAttribute('y')),lowerShelf:Math.max(...heights),
    rearScale:rear.querySelector('text').textContent,rearHeight:Number(rear.querySelector('rect.visible-edge').getAttribute('height')),
    pdf:arrangedPdf.size,containsCutList,independent,xAfterMove,sideAfterMove,positionAfterReopen,previewPosition,migratedPosition,
    sameDimensions:JSON.stringify(result.dimensions)===JSON.stringify(design)};
  });
  assert.equal(compact.width,2320);
  assert.equal(compact.front,'34');
  assert.equal(compact.plan,'34');
  assert.ok(compact.lowerLabel>compact.lowerShelf);
  assert.match(compact.rearScale,/M 1:20$/);
  assert.equal(compact.rearHeight,100);
  assert.ok(compact.pdf>0);
  assert.equal(compact.independent,5);
  assert.equal(compact.containsCutList,false);
  assert.equal(compact.xAfterMove,'translate(5 0)');
  assert.equal(compact.sideAfterMove,null);
  assert.equal(compact.positionAfterReopen,compact.xAfterMove);
  assert.equal(compact.previewPosition,compact.xAfterMove);
  assert.equal(compact.migratedPosition,'translate(0 2)');
  assert.equal(compact.sameDimensions,true);

  const pathToTop=process.argv[2];
  if(!pathToTop)throw Error('Usage: node tests/table-assembly-browser.cjs tabletop.ltnb [pdf-output]');
  const projects=page.getByRole('button',{name:'Meine Projekte',exact:true});
  await projects.click();
  await page.locator('#importProjectInput').setInputFiles(pathToTop);
  await page.locator('#confirmImportProject').click();
  const topCard=page.locator('.projectCard').filter({hasText:'Tischplatte 01'});
  await topCard.waitFor();
  await page.evaluate(async()=>{
   resetProject('Untergestell');
   current.title='Wangenuntergestell Prüfstand';
   const params={kind:'wangen-base-v1',heightBasis:'overall',width:'1200',height:'700',depth:'760',wangeThickness:'35',material:'Ahorn'};
   current.woodDrawing={type:params.kind,params,confirmed:true};
   current.woodDrawingDraft=params;
   await dbPutProject(current);
   resetProject('Untergestell');
   current.title='Zargengestell Prüfstand';
   const openBase={kind:'open-base-v1',width:'1200',height:'700',depth:'760',postWidth:'60',postDepth:'45',
    apronThickness:'20',apronHeight:'80',material:'Ahorn'};
   current.woodDrawing={type:openBase.kind,params:openBase,confirmed:true};
   current.woodDrawingDraft=openBase;
   await dbPutProject(current);
   resetProject('Rahmen');
   const {frameSample}=await import('./core/frame-construction.mjs');
   const frame={...frameSample(),width:450,height:1800,bottomClearance:20,topRecess:100};
   current.title='Leiterrahmen Prüfstand';
   current.woodDrawing={type:frame.kind,params:frame,confirmed:true};
   current.woodDrawingDraft=frame;
   await dbPutProject(current);
  });
  await page.locator('#createCollection').click();
  await page.locator('#collectionName').fill('Möbel für die Werkstatt');
  await page.locator('#saveCollection').click();
  const collection=page.locator('.collectionCard').filter({hasText:'Möbel für die Werkstatt'});
  const createInCollection=async()=>{
   await collection.waitFor().catch(async error=>{
    throw Error(errors.join(' · ')+' '+(await page.locator('#collectionStatus').innerText())+' '+(await page.locator('#projectList').innerText())+' '+error.message);
   });
   if(!await collection.evaluate(node=>node.open))await collection.locator('summary').click();
   await collection.getByRole('button',{name:'Baugruppe in dieser Sammlung anlegen',exact:true}).click();
  };
  await createInCollection();
  await page.getByRole('button',{name:/^Tisch Gespeicherte Tischplatte/}).click();
  const editor=page.locator('#assemblyEditor');
  const tabs=async()=>{await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).waitFor();return editor.getByRole('tab').allTextContents();};
  assert.deepEqual(await tabs(),['Tisch zusammenstellen','Werkzeichnung','Zuschnittliste','Zukaufteile']);
  const top=editor.getByRole('combobox',{name:'Tischplatte aus „Meine Projekte“',exact:true});
  const base=editor.getByRole('combobox',{name:'Untergestell aus „Meine Projekte“',exact:true});
  await top.selectOption({label:'Tischplatte 01'}).catch(error=>{throw Error(errors.join(' · ')+' '+error.message);});
  await base.selectOption({label:'Wangenuntergestell Prüfstand'});
  await editor.getByText('Überstand links 150 mm · rechts 150 mm · vorn 120 mm · hinten 120 mm',{exact:true}).waitFor();
  await editor.getByRole('combobox',{name:'Anordnung',exact:true}).selectOption('manual');
  const left=editor.getByLabel('Überstand links (mm)',{exact:true}),front=editor.getByLabel('Überstand vorn (mm)',{exact:true});
  await left.fill('120');await left.blur();
  await front.fill('100');await front.blur();
  await editor.getByText('Überstand links 120 mm · rechts 180 mm · vorn 100 mm · hinten 140 mm',{exact:true}).waitFor();
  await editor.getByLabel('Titel',{exact:true}).fill('Tisch mit Platte 01');
  await editor.getByRole('button',{name:'Tisch speichern',exact:true}).click();
  await editor.getByText('Tisch gespeichert.',{exact:true}).waitFor();
  const saved=await page.evaluate(()=>current.assembly);
  assert.equal(await page.evaluate(()=>current.collectionId),await collection.getAttribute('data-collection-id'));
  assert.equal(saved.top.title,'Tischplatte 01');
  assert.equal(saved.top.revision,44);
  assert.equal(saved.base.title,'Wangenuntergestell Prüfstand');

  await page.reload();
  await signIn();
  await projects.click();
  if(!await collection.evaluate(node=>node.open))await collection.locator('summary').click();
  const table=page.locator('.projectCard').filter({hasText:'Tisch mit Platte 01'});
  await table.getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  await editor.getByText('Überstand links 120 mm · rechts 180 mm · vorn 100 mm · hinten 140 mm',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>current.assembly),saved);
  await editor.getByRole('tab',{name:'Zuschnittliste',exact:true}).click();
  assert.ok(await editor.getByText('2 × Hirnleiste · 1000 × 60 × 30 mm · Ahorn',{exact:true}).isVisible());
  assert.ok(await editor.getByText('2 × Wange · 700 × 760 × 35 mm · Ahorn',{exact:true}).isVisible());
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  const pdf=editor.getByRole('button',{name:'A4-PDF herunterladen',exact:true});
  if(!await pdf.isEnabled())throw Error(await editor.locator('.composerActions + [role=status]').innerText());
  const sheets=await editor.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)));
  assert.equal(sheets.length,1);
  assert.match(sheets[0],/table-front/);
  assert.match(sheets[0],/Links 120 mm · rechts 180 mm/);
  assert.match(sheets[0],/Vorn 100 mm · hinten 140 mm/);
  assert.match(sheets[0],/>730<\/text>/);
  await editor.getByRole('tab',{name:'Tisch zusammenstellen',exact:true}).click();
  await base.selectOption({label:'Zargengestell Prüfstand'});
  await editor.getByText('Überstand links 120 mm · rechts 180 mm · vorn 100 mm · hinten 140 mm',{exact:true}).waitFor();
  await editor.getByLabel('Befestigungsart',{exact:true}).selectOption('hardware');
  const fixed=editor.getByRole('group',{name:'Vorderes Paar'});
  const sliding=editor.getByRole('group',{name:'Hinteres Paar'});
  const distanceA=editor.getByLabel('A ab Innenfläche der Querzarge (mm)',{exact:true});
  const distanceB=editor.getByLabel('B ab Innenfläche der Längszarge (mm)',{exact:true});
  await distanceA.fill('12,5');
  await distanceB.fill('100');
  assert.ok(await editor.getByRole('button',{name:'Tisch speichern',exact:true}).isEnabled());
  await fixed.getByLabel('Punktart',{exact:true}).selectOption('fixed');
  await sliding.getByLabel('Punktart',{exact:true}).selectOption('sliding');
  await sliding.getByLabel('Gleitrichtung',{exact:true}).selectOption('y');
  const osborne=editor.getByRole('button',{name:'Beschlag Osborne Wood Products 929 übernehmen',exact:true});
  await osborne.waitFor();
  assert.equal(await page.evaluate(()=>current.assembly.fixing?.catalogId),undefined);
  assert.ok(await editor.getByRole('link',{name:'Montageblatt (PDF)',exact:true}).first().isVisible());
  await osborne.click();
  await editor.getByText('Übernommen · Osborne Wood Products · Achterverbinder · Art. 929',{exact:true}).waitFor();
  await editor.getByRole('button',{name:'Tisch speichern',exact:true}).click();
  await editor.getByText('Tisch gespeichert.',{exact:true}).waitFor();
  const savedFixing=await page.evaluate(()=>current.assembly.fixing);
  assert.equal(savedFixing.catalogId,'osborne-929');
  assert.deepEqual(await page.evaluate(()=>current.purchasedParts.map(({supplier,product,quantity})=>[supplier,product,quantity])),
   [['Osborne Wood Products','929','2 Stück']]);
  await editor.getByRole('tab',{name:'Zukaufteile',exact:true}).click();
  await editor.getByText('Osborne Wood Products · Art. 929 · 2 Stück',{exact:true}).waitFor();
  assert.deepEqual(savedFixing.pattern,{reference:'aprons',inset:'12,5',along:'100',
   front:{type:'fixed',direction:''},rear:{type:'sliding',direction:'y'}});
  // Reload the equivalent of a legacy layout after removing the cut-list block
  // and its now empty sheet. Existing A/B geometry and project inputs are real.
  await page.evaluate(async()=>{
   await dbPutProject({...current,purchasedParts:[],assemblySheetArrangement:{
    signature:JSON.stringify(current.assembly),originalCount:3,positions:{},anchors:{},extraSheets:0,
    hiddenSheets:[1],excludedKeys:['table-cuts-1/1']
   }});
  });
  await projects.click();
  await table.getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  assert.equal(await sliding.getByLabel('Gleitrichtung',{exact:true}).inputValue(),'y');
  assert.equal(await distanceA.inputValue(),'12,5');
  assert.equal(await distanceB.inputValue(),'100');
  assert.deepEqual(await page.evaluate(async()=> (await dbGetProject(current.id)).purchasedParts.map(({supplier,product,quantity})=>[supplier,product,quantity])),
   [['Osborne Wood Products','929','2 Stück']]);
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  if(!await pdf.isEnabled())throw Error(await editor.locator('.composerActions + [role=status]').innerText());
  const fixingSheets=await editor.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)));
  assert.equal(fixingSheets.length,3);
  assert.match(fixingSheets[0],/Befestigungspaare siehe Unteransicht/);
  assert.match(fixingSheets[1],/data-table-fixing-point="F1L"/);
  assert.match(fixingSheets[1],/data-table-fixing-point="G2R"/);
  assert.match(fixingSheets[1],/data-table-fixing-dimension="A"/);
  assert.match(fixingSheets[1],/>A 12,5</);
  assert.match(fixingSheets[1],/data-table-fixing-dimension="B"/);
  assert.match(fixingSheets[1],/>B 100</);
  assert.equal(fixingSheets.join('').match(/data-table-fixing-dimension=/g).length,2);
  assert.match(fixingSheets[1],/data-table-fixing-point="F1R"/);
  assert.match(fixingSheets[1],/data-table-fixing-point="G2L"/);
  assert.match(fixingSheets[1],/>rechtwinklig</);
  assert.match(fixingSheets[1],/Osborne Wood Products · Art. 929/);
  assert.match(fixingSheets[2],/table-hardware-mount/);
  assert.match(fixingSheets[2],/2 Stück · Achterverbinder/);
  assert.match(fixingSheets[2],/Forstnerbohrer Ø 19,05 mm/);
  assert.match(fixingSheets[2],/Großes Auge an der Zarge/);
  await editor.getByRole('button',{name:'Blatt anordnen',exact:true}).click();
  const arrange=page.getByRole('dialog',{name:'Blatt anordnen'});
  await arrange.getByRole('button',{name:'Leeres A4-Blatt hinzufügen',exact:true}).click();
  await arrange.getByRole('button',{name:'Leeres Blatt entfernen',exact:true}).click();
  await arrange.getByRole('button',{name:'Leeres A4-Blatt hinzufügen',exact:true}).click();
  await arrange.getByRole('combobox',{name:'Blatt',exact:true}).selectOption({label:'Blatt 2'});
  await arrange.getByRole('button',{name:'Hinweise zur Befestigung · Textfeld verschieben',exact:true}).click();
  await arrange.getByRole('combobox',{name:'Zielblatt',exact:true}).selectOption({label:'Blatt 4'});
  await arrange.getByRole('button',{name:'Auf anderes Blatt verschieben',exact:true}).click();
  await arrange.getByRole('button',{name:'Anordnung übernehmen',exact:true}).click();
  await arrange.waitFor({state:'hidden'});
  const movedTextSheets=await editor.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)));
  assert.equal(movedTextSheets.length,4);
  assert.match(movedTextSheets[1],/data-table-fixing-dimension="A"/);
  assert.match(movedTextSheets[1],/data-table-fixing-dimension="B"/);
  assert.doesNotMatch(movedTextSheets[1],/data-drawing-text-field="fixing-method"/);
  assert.match(movedTextSheets[3],/data-drawing-text-field="fixing-method"/);
  assert.doesNotMatch(movedTextSheets[3],/data-table-fixing-dimension/);
  assert.equal(await pdf.isEnabled(),true);
  const [download]=await Promise.all([page.waitForEvent('download'),pdf.click()]);
  if(process.argv[3])await download.saveAs(process.argv[3]);
  await projects.click();
  await table.getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  const reopenedTextSheets=await editor.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)));
  assert.match(reopenedTextSheets[3],/data-drawing-text-field="fixing-method"/);
  assert.match(reopenedTextSheets[1],/data-table-fixing-dimension="B"/);
  await projects.click();
  await createInCollection();
  await page.locator('#chooseLadderAssembly').click();
  assert.deepEqual(await tabs(),['Leiterregal aufbauen','Werkzeichnung','Zuschnittliste']);
  const add=editor.getByRole('button',{name:'Leiter hinzufügen',exact:true});
  for(let i=0;i<4;i++)await add.click();
  const gaps=editor.getByLabel('Lichter Abstand zur linken Leiter (mm)',{exact:true});
  for(const [index,value] of ['600','1300','600'].entries())await gaps.nth(index).fill(value);
  await editor.getByRole('button',{name:'Fachboden hinzufügen',exact:true}).click();
  await editor.getByRole('button',{name:'Fachboden hinzufügen',exact:true}).click();
  await editor.getByLabel('Titel',{exact:true}).fill('Leiterregal Prüfstand');
  await editor.getByRole('button',{name:'Leiterregal speichern',exact:true}).click();
  await editor.getByText('Leiterregal gespeichert.',{exact:true}).waitFor();
  const bookcase=await page.evaluate(()=>({assembly:current.assembly,collection:current.collectionId}));
  assert.equal(bookcase.collection,await collection.getAttribute('data-collection-id'));
  assert.equal(bookcase.assembly.frames.length,4);
  assert.equal(bookcase.assembly.shelves.length,2);
  assert.deepEqual(bookcase.assembly.frames.map(frame=>frame.input.topRecess),[100,100,100,100]);
  await editor.getByRole('tab',{name:'Zuschnittliste',exact:true}).click();
  assert.ok(await editor.getByText('Zuordnung zu Leitern, Fachböden und Zugkreuzen',{exact:true}).isVisible());
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  const ladderSheets=await editor.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>decodeURIComponent(img.src)));
  assert.equal(ladderSheets.length,4);
  assert.ok(ladderSheets.some(sheet=>/<text[^>]+data-label-placement="dimension"[^>]*>100<\/text>/.test(sheet)));
  assert.equal(await pdf.isEnabled(),true);
  const [ladderPdf]=await Promise.all([page.waitForEvent('download'),pdf.click()]);
  assert.match(ladderPdf.suggestedFilename(),/-Leiterregal-A4\.pdf$/);
  assert.equal((await fs.readFile(await ladderPdf.path())).subarray(0,5).toString(),'%PDF-');
  if(process.argv[4])await ladderPdf.saveAs(process.argv[4]);
  await projects.click();
  await collection.locator('.projectCard').filter({hasText:'Leiterregal Prüfstand'}).getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true}).click();
  assert.deepEqual(await tabs(),['Leiterregal aufbauen','Werkzeichnung','Zuschnittliste']);
  assert.deepEqual(await page.evaluate(()=>current.assembly),bookcase.assembly);
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  assert.equal(await editor.locator('img.wdDrawingImage:visible').count(),ladderSheets.length);
  assert.equal(await pdf.isEnabled(),true);
  await page.evaluate(()=>{globalThis.testLadderLayoutFailure=true;});
  await projects.click();
  const savedLadder=collection.locator('.projectCard').filter({hasText:'Leiterregal Prüfstand'})
   .getByRole('button',{name:'Öffnen & weiterarbeiten',exact:true});
  await savedLadder.click();
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  assert.equal(await editor.getByText(/Maßzahl „1234“/).count(),0);
  const displayed=await editor.locator('img.wdDrawingImage:visible').evaluateAll(imgs=>imgs.map(img=>img.alt));
  assert.deepEqual(displayed,['Werkzeichnung · Blatt 1','Werkzeichnung · Blatt 2','Werkzeichnung · Blatt 3','Werkzeichnung · Blatt 4']);
  assert.equal(await pdf.isEnabled(),true);
  assert.equal(await editor.getByRole('button',{name:'Blatt anordnen',exact:true}).isEnabled(),true);
  assert.deepEqual(await page.evaluate(()=>current.assembly),bookcase.assembly);

  const [overlapPdf]=await Promise.all([page.waitForEvent('download'),pdf.click()]);
  assert.equal((await fs.readFile(await overlapPdf.path())).subarray(0,5).toString(),'%PDF-');
  await page.evaluate(()=>{globalThis.testLadderLayoutFailure=false;});
  await projects.click();
  await savedLadder.click();
  await editor.getByRole('tab',{name:'Werkzeichnung',exact:true}).click();
  assert.equal(await editor.locator('img.wdDrawingImage:visible').count(),ladderSheets.length);
  assert.equal(await pdf.isEnabled(),true);
  const [restoredPdf]=await Promise.all([page.waitForEvent('download'),pdf.click()]);
  assert.equal((await fs.readFile(await restoredPdf.path())).subarray(0,5).toString(),'%PDF-');
  console.log('Überlappende Maßzahl 1234 bleibt ohne Warnhinweis in der Vorschau. A4-Export auch mit der Überlappung geprüft.');
  await projects.click();
  await page.locator('#newAssemblyFromProjects').click();
  await page.locator('#chooseCabinetAssembly').click();
  await editor.getByRole('button',{name:'Korpus hinzufügen',exact:true}).waitFor();
  assert.ok(await editor.getByRole('tab',{name:'Projekt',exact:true}).isEnabled());
  assert.deepEqual(errors,[]);
  console.log('Leiterregal in einer Sammlung angelegt, gespeichert und wieder geöffnet. Zuschnittliste und PDF geprüft, Schrankzeile separat geöffnet.');
  console.log('Tischplatte importiert und mit Untergestell kombiniert. Überstände, Wiederöffnen, Zuschnittliste und A4-PDF geprüft.');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
