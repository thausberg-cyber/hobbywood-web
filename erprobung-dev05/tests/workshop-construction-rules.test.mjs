import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyWorkshopConstructionRules,classicFingerDivision,workshopKnowledge} from '../core/workshop-construction-rules.mjs';

test('Texteingabe wird mit den verbindlichen Regeln an die Analyse übergeben',()=>{
 const knowledge=workshopKnowledge('Ein Hocker mit Fingerzinken.');
 assert.match(knowledge,/^Ein Hocker mit Fingerzinken\./);
 assert.match(knowledge,/L × B × D/);
 assert.match(knowledge,/Fugenbreite durch Brettdicke/);
 assert.match(knowledge,/bestätigte Teilung/);
});

test('Allgemeine Faserrichtungsfrage entfällt, eine konkrete Bauteilfrage bleibt erhalten',()=>{
 const standard='Faserrichtung der einzelnen Leimholzplatten; für die Maßzuordnung gilt noch nicht sicher: direction_basis: unknown.';
 const detail='Soll die Faserrichtung der Sitzplatte parallel zum Rundsteg laufen?';
 const initial={unknown:[standard,detail],recognized:['Sitzplatte 430 × 400 × 18 mm'],
  next_request:{type:'question',prompt:standard},enough_information:false};
 const result=applyWorkshopConstructionRules(initial,'Die Angaben sind übernommen.\n\n'+standard);
 assert.deepEqual(result.analysis.unknown,[detail]);
 assert.equal(result.analysis.next_request.prompt,detail);
 assert.deepEqual(result.analysis.recognized,initial.recognized);
 assert.equal(result.reply,'Die Angaben sind übernommen.');
 assert.equal(initial.unknown.length,2);
});

test('Klassische Teilung verwendet die wirksame Fugenbreite und eine ungerade Teilzahl',()=>{
 assert.deepEqual(classicFingerDivision(400,18),{count:21,step:400/21});
 assert.deepEqual(classicFingerDivision(400,18,'upper'),{count:23,step:400/23});
 assert.equal(classicFingerDivision(undefined,18),null);
});
