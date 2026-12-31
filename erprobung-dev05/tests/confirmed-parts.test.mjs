import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkedPartText,confirmedPartModel,confirmedPartSheets} from '../core/confirmed-parts.mjs';

const dimensions=[
 {label:'2 × Seitenwange 735 × 280 × 19',value:735,unit:'mm',confidence:'certain',material:'Eiche-Leimholz',direction_basis:'fiber'},
 {label:'1 × Deckbrett 920 × 300 × 19',value:920,unit:'mm',confidence:'certain',material:'Eiche-Leimholz',direction_basis:'fiber'},
 {label:'1 × Boden 882 × 272,5 × 19',value:882,unit:'mm',confidence:'certain',material:'Eiche-Leimholz',direction_basis:'fiber'},
 {label:'1 × unbekannt 123 × 200 × 19',value:123,unit:'mm',confidence:'guess'}
];
const project={id:'cabinet-hall-console',title:'Flurkonsole',sketches:[{confirmedAt:'2026-12-31',analysis:{dimensions}}]};
test('eine andere Möbelkonstruktion verwendet dieselben bestätigten Maße in Liste und Zeichnung',()=>{
 const model=confirmedPartModel(project);
 assert.deepEqual(model.cuts.map(part=>[part.part,part.qty,part.length_mm,part.width_mm,part.thickness_mm]),[
  ['Seitenwange',2,735,280,19],['Deckbrett',1,920,300,19],['Boden',1,882,272.5,19]
 ]);
 assert.equal(model.cuts[0].direction_basis,'fiber');
 const sheets=confirmedPartSheets(model);
 assert.equal(sheets.length,1);
 for(const value of ['735','920','272,5','19','Eiche-Leimholz'])assert.match(sheets[0],new RegExp(value.replace(',','[,]')));
 assert.doesNotMatch(sheets[0],/unbekannt/);
});
test('unbestätigte Skizzen lösen keine Zuschnittmaße aus, Widersprüche sind sichtbar',()=>{
 assert.equal(confirmedPartModel({...project,sketches:[{analysis:{dimensions}}]}),null);
 const second={...dimensions[0],label:'2 × Seitenwange 715 × 280 × 19',value:715};
 const record={...project,sketches:[...project.sketches,{confirmedAt:'2026-12-31',analysis:{dimensions:[second]}}]};
 assert.deepEqual(confirmedPartModel(record).cuts.map(row=>row.part),['Deckbrett','Boden']);
 assert.match(confirmedPartModel(record).notes[0],/Seitenwange.*widersprechen/);
 const confirmedPartText=checkedPartText('2 × Seitenwange 735 × 280 × 19 | Eiche-Leimholz');
 assert.equal(confirmedPartModel({...record,confirmedPartText}).cuts.at(-1).length_mm,735);
});
test('unbekannte Stückzahl bleibt offen und Bauteilmaße behalten die Reihenfolge',()=>{
 const confirmedPartText=checkedPartText('Blende 210 × 410 × 19');
 const [row]=confirmedPartModel({...project,sketches:[],confirmedPartText}).cuts;
 assert.deepEqual([row.qty,row.length_mm,row.width_mm],['offen',210,410]);
 assert.equal(row.direction_basis,'unknown');
 assert.throws(()=>checkedPartText('Seite 400 × 300'));
});
