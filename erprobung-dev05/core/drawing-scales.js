// The app's A4 work drawings use these actual paper-to-model scales.
(function(root){
 const denominators=Object.freeze([1,2,5,10,20,50]);
 const factors=Object.freeze(denominators.map(value=>1/value));
 const tooLarge='Die Ansicht passt auch im Maßstab 1:50 nicht auf das A4-Blatt.';

 function normalizeChoice(value){
  const choice=String(value??'auto').trim()||'auto';
  const match=/^(?:1\s*:\s*)?(\d+(?:[.,]\d+)?)$/u.exec(choice);
  if(!match)return choice;
  const previous=Number(match[1].replace(',','.'));
  const next=denominators.find(value=>value>=previous);
  return next?String(next):'auto';
 }

 function requireDenominator(required){
  const denominator=denominators.find(value=>value>=required-1e-9);
  if(!Number.isFinite(required)||!denominator)throw Error(tooLarge);
  return denominator;
 }

 root.Dev05DrawingScales=Object.freeze({denominators,factors,tooLarge,normalizeChoice,requireDenominator});
})(globalThis);
