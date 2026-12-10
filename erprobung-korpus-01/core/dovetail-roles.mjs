// The structural role is explicit; this is not a load capacity calculation.
export function dovetailRoles({kind,tailRole}={}){
 const rules={standing:{tails:'boards',pins:'sides'},hanging:{tails:'sides',pins:'boards'},drawer:{tails:'sides',pins:'ends'},uFrame:{tails:'boards',pins:'sides'}};
 const r=rules[kind];if(!r)throw Error('Konstruktionsart und Zugrichtung klären');
 if(tailRole===undefined)return {...r,kind,basis:'construction-proposal',strengthVerified:false};
 if(![r.tails,r.pins].includes(tailRole))throw Error('Schwalbenbauteil passt nicht zur Konstruktion');
 return {kind,tails:tailRole,pins:tailRole===r.tails?r.pins:r.tails,basis:'explicit-selection',strengthVerified:false};
}
