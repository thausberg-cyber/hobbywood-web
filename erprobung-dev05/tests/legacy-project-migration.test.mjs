import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const readFn=name=>{
 const start=source.indexOf('async function '+name+'(');
 assert.notEqual(start,-1,name);
 const end=source.indexOf('\nasync function ',start+1);
 assert.ok(end>start,name);
 return source.slice(start,end);
};
const fixture=(id,width)=>({id,classicalCabinet:{revision:1,input:{width,height:720,depth:429}}});
function harness(rows,seed=[],failId=null,changeDuringMigration=false){
 const legacy=JSON.stringify(rows),db=new Map(seed.map(p=>[p.id,structuredClone(p)]));
 let raw=legacy;
 const messages=[];
 const context=vm.createContext({
  localStorage:{getItem:()=>raw,removeItem:()=>{raw=null;},setItem:(_,v)=>{raw=v;}},
  LEGACY_STORAGE:'legacy',PROJECT_STORE:'projects',
  console:{warn:(...args)=>messages.push(args)},
  // The actual migration is evaluated with the same storage insertion contract.
  // Fake DB write transactions only model request ordering and completion; browser
  // integration separately tests the native IndexedDB implementation.
  openDb:async()=>({close(){},transaction(){
   const tx={error:null,objectStore(){return {
    getKey(id){const req={};queueMicrotask(()=>{req.result=db.has(id)?id:undefined;req.onsuccess();if(req.result!==undefined)queueMicrotask(()=>tx.oncomplete());});return req;},
    add(project){queueMicrotask(()=>{if(project.id===failId){tx.error=Error('simulated quota');tx.onabort();return;}db.set(project.id,structuredClone(project));if(changeDuringMigration)raw='[{"id":"other-tab"}]';tx.oncomplete();});}
   };}};return tx;
  }}),
  projectForStorage:async p=>structuredClone(p),
  dbPutProject:async p=>{if(p.id===failId)throw Error('simulated storage error');db.set(p.id,structuredClone(p));if(changeDuringMigration)raw='[{"id":"other-tab"}]';},
  structuredClone,queueMicrotask
 });
 vm.runInContext('let projectWriteQueue=Promise.resolve();'+(source.includes('async function dbInsertLegacyProject(')?readFn('dbInsertLegacyProject'):'')+'\n'+readFn('migrateLegacyProjects'),context);
 return {run:()=>vm.runInContext('migrateLegacyProjects()',context),db,raw:()=>raw,messages};
}
test('legacy migration must never overwrite a confirmed current project with the same ID',async()=>{
 const current=fixture('existing',640),older=fixture('existing',600),h=harness([older],[current]);
 await h.run();assert.deepEqual(h.db.get('existing'),current);assert.deepEqual(JSON.parse(h.raw()),[older]);
});
test('failed legacy write keeps that project for recovery; successful records move once',async()=>{
 const good=fixture('good',600),failed=fixture('bad',610),h=harness([good,failed],[],'bad');
 await h.run();assert.deepEqual(h.db.get('good'),good);assert.equal(h.db.has('bad'),false);assert.deepEqual(JSON.parse(h.raw()),[failed]);
});
test('successful legacy migration clears source only after commit',async()=>{
 const good=fixture('good',600),h=harness([good]);
 await h.run();assert.deepEqual(h.db.get('good'),good);assert.equal(h.raw(),null);
});
test('legacy source changed during migration is not overwritten or deleted',async()=>{
 const h=harness([fixture('good',600)],[],null,true);
 await h.run();assert.equal(h.raw(),'[{"id":"other-tab"}]');
});
