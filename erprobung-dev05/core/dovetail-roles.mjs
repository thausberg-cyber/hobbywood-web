// Zuordnung nach Zugrichtung und Formschluss, keine Tragfähigkeitsberechnung.
// Früher gespeicherte Gegenrollen dürfen die Konstruktionsregel nicht überschreiben.
export function dovetailRoles({kind,tailRole}={}){
 const rules={standing:{tails:'boards',pins:'sides'},hanging:{tails:'sides',pins:'boards'},drawer:{tails:'sides',pins:'ends'},uFrame:{tails:'boards',pins:'sides'}};
 const r=Object.hasOwn(rules,kind)?rules[kind]:null;
 if(!r)throw Error('Konstruktionsart und Zugrichtung klären');
 if(tailRole!==undefined&&![r.tails,r.pins].includes(tailRole))throw Error('Schwalbenbauteil passt nicht zur Konstruktion');
 return {...r,kind,basis:'construction-rule',legacyRoleCorrected:tailRole!==undefined&&tailRole!==r.tails,strengthVerified:false};
}
