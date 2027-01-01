import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {workshopShell,workshopVersion,WORKSHOP_TABS} from '../workshop-shell.mjs';
import {openBaseModel,openBasePages,openBasePreviewParts} from '../open-base.mjs';
import {wangenBaseModel,wangenBasePages,wangenBasePreviewParts} from '../wangen-base.mjs';
import {purchasedFeetModel,purchasedFeetPages,purchasedFeetPreviewParts} from '../purchased-feet.mjs';
import {sockelModel,sockelNew,plinthPreviewParts} from '../plinth-ui.mjs';
import {render} from '../core/renderer.mjs';

const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('dev05-Detailschritt stammt aus einer gemeinsamen Versionsangabe',()=>{
 const label=source.match(/<html [^>]*data-app-version="(0\.10\.0-dev05\.\d{3})"/)?.[1];
 assert.ok(label);
 const document={documentElement:{dataset:{appVersion:label}}};
 assert.equal(workshopVersion('Rahmen',document),label+' · Rahmen');
 assert.equal(workshopVersion('Untergestell',document),label+' · Untergestell');
 assert.equal(workshopVersion(undefined,document),label);
 assert.match(source,/const APP_VERSION=document\.documentElement\.dataset\.appVersion/);
});

// Minimal DOM for exercising node reparenting, tab state and input identity.
// Viewport, CSS and native browser interaction require a separate browser test.
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.parentNode=null;this.hidden=false;this.attrs={};this.scrollTop=0;this.className='';this.classList={add:n=>this.className+=' '+n};}
 setAttribute(k,v){this.attrs[k]=v;if(k==='hidden')this.hidden=true;}
 append(...nodes){for(const node of nodes){node.parentNode?.remove(node);this.children.push(node);node.parentNode=this;}}
 remove(node){this.children.splice(this.children.indexOf(node),1);node.parentNode=null;}
 prepend(node){node.parentNode?.remove(node);this.children.unshift(node);node.parentNode=this;}
 replaceChildren(...nodes){for(const node of [...this.children])this.remove(node);this.append(...nodes);}
 contains(node){return this===node||this.children.some(c=>c.contains(node));}
 closest(selector){return this.className.split(/\s+/).includes(selector.slice(1))?this:this.parentNode?.closest(selector)||null;}
}
const document={createElement:tag=>new Element(tag)};
globalThis.document=document;
const el=()=>new Element('div');
test('common tabs preserve availability, correct selected pane and scroll',()=>{
 const area=el(),root=el();area.className='workshopArea';area.append(root);
 const panes={projectPane:el(),output:el(),materialPane:el(),purchasePane:el()};
 let valid=true;
 const shell=workshopShell(root,{section:'Untergestell',...panes,initial:'project',available:()=>({project:true,drawing:valid,material:valid,purchase:true})});
 shell.refresh();
 const buttons=root.children.find(x=>x.attrs.role==='tablist').children;
 assert.deepEqual(buttons.map(b=>b.textContent),WORKSHOP_TABS.map(([,label])=>label));
 assert.equal(buttons[0].disabled,true);assert.equal(buttons[5].disabled,true);
 assert.equal(panes.projectPane.hidden,false);
 area.scrollTop=250; shell.select('drawing');
 assert.equal(area.scrollTop,0); assert.equal(panes.output.hidden,false);assert.equal(panes.projectPane.hidden,true);
 area.scrollTop=100;shell.refresh();assert.equal(area.scrollTop,100);
 valid=false;shell.refresh();assert.equal(shell.selected,'project');assert.equal(buttons[2].disabled,true);assert.equal(panes.output.hidden,true);
});
test('Backrahmen preserves input and PDF button nodes when separating the two tabs',()=>{
 const ids=Object.fromEntries(['legacyProjectDrawing','legacyDrawingPreview','woodDrawingBox','woodDrawingPane','wdPrint','wdOpenPreview','wdPreview'].map(k=>[k,el()]));
 const input=el();input.value='150';const handler=()=>true;ids.wdPrint.onclick=handler;
 ids.woodDrawingPane.append(ids.woodDrawingBox,ids.legacyDrawingPreview);
 ids.woodDrawingBox.append(input,ids.wdPrint,ids.wdOpenPreview,ids.wdPreview);
 const ctx=vm.createContext({document,$:s=>ids[s.slice(1)]});
 vm.runInContext(source.slice(source.indexOf('function resetLegacyDrawingLayout()'),source.indexOf('function wdRender(){')),ctx);
 ctx.mountBreadDrawingLayout(ids.woodDrawingBox);
 assert.equal(ids.legacyProjectDrawing.contains(input),true);
 assert.equal(ids.legacyDrawingPreview.contains(ids.wdPrint),true);
 assert.equal(ids.wdPrint.onclick,handler);assert.equal(input.value,'150');
 assert.equal(ids.legacyProjectDrawing.hidden,false);assert.equal(ids.legacyDrawingPreview.hidden,false);
 ctx.resetLegacyDrawingLayout();
 assert.equal(ids.woodDrawingPane.contains(input),true);assert.equal(ids.legacyDrawingPreview.children.length,0);
 assert.equal(ids.legacyProjectDrawing.hidden,true);assert.equal(ids.legacyDrawingPreview.hidden,true);
});
test('Backrahmen: preview uses the existing confirmed geometry without modifying data',()=>{
 const constants=source.slice(source.indexOf('const FRAME_DEFAULTS='),source.indexOf('function refreshBreadStatusImage('));
 const ctx=vm.createContext({FREE_EDGE_RULE:{size:3},drawingNumber:x=>x===''?NaN:Number(x)});
 vm.runInContext(constants+'\nthis.defaults=FRAME_DEFAULTS;',ctx);
 const old={...ctx.defaults,width:160,depth:260};const copy=JSON.stringify(old);
 const model=ctx.buildFrameDrawing(old);assert.equal(model.ok,true,model.errors.join('; '));
 const parts=ctx.breadFramePreviewParts(model);
 assert.equal(parts.length,4);assert.equal(parts[0].size[0],160);assert.equal(parts[2].size[1],220);
 assert.equal(JSON.stringify(old),copy);assert.equal(ctx.breadFramePreviewParts({ok:false}).length,0);
 assert.equal(render({parts},{width:480,height:300}).pixels.length,480*300*4);
});
const cases=[
 ['Offenes Untergestell',openBaseModel,openBasePreviewParts,openBasePages,{width:580,depth:409,height:100,postWidth:40,postDepth:40,apronThickness:19,apronHeight:50},8],
 ['Wangenuntergestell',wangenBaseModel,wangenBasePreviewParts,wangenBasePages,{width:580,depth:409,height:100,wangeThickness:19},2],
 ['Zukauffüße',purchasedFeetModel,purchasedFeetPreviewParts,purchasedFeetPages,{width:580,depth:409,height:100,footWidth:40,footDepth:40,offsetX:30,offsetY:30},4]
];
for(const [name,build,preview,pages,input,count] of cases)test(name+': geometry and drawing survive preview change',()=>{
 const original=JSON.stringify(input);const model=build(input);assert.equal(model.ok,true,model.errors.join('; '));
 const modelBefore=JSON.stringify(model),drawing=pages(model),parts=preview(model);
 assert.equal(parts.length,count);assert.equal(preview({ok:false}).length,0);
 assert.equal(render({parts},{width:480,height:300}).pixels.length,480*300*4);
 assert.ok(drawing.length);assert.deepEqual(pages(model),drawing);
 assert.equal(JSON.stringify(model),modelBefore);assert.equal(JSON.stringify(input),original);
});
test('Plattensockel uses its existing preview parts and no alternate model',()=>{
 const input={...sockelNew(),width:580,depth:409,height:100,thickness:19,material:'Eiche',rearInset:20,blockWidth:45,blockDepth:35,blockHeight:20,blockChamfer:3,clearance:0.5,blockMaterial:'Buche',frontCount:1,rearCount:1,frontSize:'10',rearSize:'20'};
 const model=sockelModel(input);assert.equal(model.ok,true,model.errors.join('; '));
 const original=JSON.stringify(model),parts=plinthPreviewParts(model);
 assert.ok(parts.length);assert.equal(render({parts},{width:480,height:300}).pixels.length,480*300*4);
 assert.equal(JSON.stringify(model),original);
});
test('Assembly tabs are supplied by the construction type',async()=>{
 const {assemblyWorkspace}=await import('../assembly-workspace.mjs');
 for(const [type,setup] of [['Schrankzeile'],['Leiterregal','Leiterregal aufbauen'],['Tisch','Tisch zusammenstellen']]){
  const labels=setup?[['project',setup],['drawing','Werkzeichnung'],['material','Zuschnittliste']]:undefined;
  const root=el(),name=el(),status=el(),summary=el(),keep=el(),saveStatus=el(),projectPane=el(),materialPane=el();
  name.value='Gespeicherter Titel';const workspace=assemblyWorkspace(root,{
   type,tabs:labels,title:()=>name.value,summary,status,saveStatus,keep,back:()=>{},projectPane,materialPane,projectName:name,
   drawingPages:()=>[],formatSheets:x=>x,arrangementSignature:()=>'',loadArrangement:()=>null,saveArrangement:()=>{},download:()=>{}
  });
  const [sidebar,area]=root.children[0].children;
  workspace.updateTitle();workspace.refresh(null,null,'axonometric');
  assert.equal(sidebar.children[1].textContent,name.value);
  assert.equal(sidebar.children[2].tagName,'figure');assert.equal(sidebar.children[2].hidden,false);
  assert.equal(sidebar.children[3],summary);assert.equal(sidebar.children[4].contains(name),true);
  assert.equal(sidebar.children[5].contains(status),true);assert.equal(sidebar.children[5].contains(keep),true);
  const tabs=area.children[0].children.find(x=>x.attrs.role==='tablist').children;
  assert.deepEqual(tabs.map(b=>b.textContent),(labels??WORKSHOP_TABS).map(([,label])=>label));
  assert.deepEqual(tabs.map(b=>b.disabled),setup?[false,true,true]:[true,false,true,true,true,true]);
  assert.equal(projectPane.hidden,false);
 }
});
