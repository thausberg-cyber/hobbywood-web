import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedTalkWork} from '../core/confirmed-talk.mjs';
import {confirmedPartModel,confirmedPartSheets} from '../core/confirmed-parts.mjs';

const user=text=>({role:'user',text});
test('freier Werkstatt-Talk liefert bestätigte Rohzuschnitte in die allgemeine Werkzeichnung',()=>{
 const project={id:'regal',chat:[user('Sollen zwei Seitenwangen 741 × 291 × 19 mm verwendet werden?\nDeine Antwort: ja'),
  user('Welche Maße hat der Fachboden?\nDeine Antwort: 612 × 274,5 × 19')],
  analysis:{recognized:['Seitenwangen: 2 Stück, 741 × 291 × 19 mm aus Eiche-Leimholz.',
   'Fachboden: 612 × 274,5 × 19 mm.', 'Rückwand: 700 × 620 × 8 mm.']}};
 const model=confirmedPartModel(project);
 assert.deepEqual(model.cuts.map(part=>[part.part,part.length_mm,part.width_mm]),[
  ['Seitenwangen',741,291],['Fachboden',612,274.5]
 ]);
 const [sheet]=confirmedPartSheets(model);
 for(const value of ['741','291','612','274,5'])assert.ok(sheet.includes(value),value);
 assert.equal(sheet.includes('Rückwand'),false);
});
test('nach bestätigter Änderung hat eine frühere Zahl keinen Vorrang',()=>{
 const project={id:'regal',chat:[user('Fachboden 620 × 260 × 18'),user('Fachboden 635 × 260 × 18')],
  analysis:{recognized:['Fachboden: 620 × 260 × 18 mm.']}};
 assert.equal(confirmedTalkWork(project).parts[0].length_mm,635);
});
test('bestätigte Maße bleiben bei einer später unvollständigen Talk-Antwort erhalten',()=>{
 const project={id:'regal',chat:[user('Regalboden 620 × 260 × 18')],analysis:{recognized:[]}};
 const confirmedTalkParts=confirmedTalkWork(project).parts;
 const next={...project,confirmedTalkParts,chat:[...project.chat,user('Welche Holzart eignet sich?')]};
 assert.equal(confirmedPartModel(next).cuts[0].length_mm,620);
});
