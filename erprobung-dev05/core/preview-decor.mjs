// Approximate previews, not manufacturer colour samples or stock information.
// Names are examples from the BAUHAUS spanboard selection, independent of the carrier material.
export const bauhausDecorOptions=[
 ['white','Weiß',[238,238,235],'uni'],['anthracite','Anthrazit',[65,69,69],'uni'],
 ['birch','Birke',[216,191,148],'wood'],['beech','Buche',[188,139,92],'wood'],
 ['beechLight','Buche Hell',[222,186,134],'wood'],['canyonWhite','Canyon White',[219,215,203],'wood'],
 ['cherry','Edelkirsche',[160,102,70],'wood'],['oakRough','Eiche Hell sägerau',[196,161,111],'wood'],
 ['alder','Erle',[192,143,98],'wood'],['ashBlack','Esche Schwarz',[68,64,61],'wood'],
 ['ashWhite','Esche Weiß',[216,213,201],'wood'],['maple','Königsahorn',[214,176,115],'wood'],
 ['macassar','Macassar',[95,67,53],'wood'],['walnut','Nussbaum',[124,82,57],'wood'],
 ['mahogany','Sapeli Mahagoni',[127,68,52],'wood'],['silverFir','Silberfichte',[200,185,158],'wood'],
 ['sonomaOak','Sonoma Eiche',[184,158,121],'wood'],['wenge','Wenge',[73,53,43],'wood']
];
export const decorColors={raw:[202,184,153],uLight:[233,233,228],stone:[174,181,180],oak:[199,155,99],concrete:[153,159,159],dark:[57,68,66],terrazzo:[217,210,197],sage:[159,175,158],slate:[76,86,90],
 ...Object.fromEntries(bauhausDecorOptions.map(([id,,color])=>[id,color]))};
export const decorNames={raw:'roh / unbehandelt',uLight:'weißes U-Dekor',stone:'Steindekor',oak:'Eiche',concrete:'Beton',dark:'dunkles Dekor',terrazzo:'Terrazzo',sage:'Salbeigrün',slate:'Schiefer',
 ...Object.fromEntries(bauhausDecorOptions.map(([id,label])=>[id,label]))};
const woodGrains=new Set(['oak',...bauhausDecorOptions.filter(option=>option[3]==='wood').map(option=>option[0])]);
export function inferDecor(material=''){
 const name=String(material).toLocaleLowerCase('de-DE');
 if(/\broh\b|unbehandelt/.test(name))return 'raw';
 if(/terrazzo/.test(name))return 'terrazzo';
 if(/schiefer|slate/.test(name))return 'slate';
 if(/beton|concrete/.test(name))return 'concrete';
 if(/stein|marmor|granit/.test(name))return 'stone';
 if(/salbei|sage/.test(name))return 'sage';
 if(/dunkel|anthrazit|schwarz/.test(name))return 'dark';
 if(/eiche|oak/.test(name))return 'oak';
 if(/u.dekor|uni.dekor|unidekor|weiß|weiss|hell/.test(name))return 'uLight';
 return null;
}
export const decorFor=(part)=>decorColors[part.previewDecor]?part.previewDecor:inferDecor(part.previewMaterial);
const fract=x=>x-Math.floor(x);
const noise=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453);
export function decorPixel(kind,x,y,z,normal){
 const top=Math.abs(normal[2])>.7,side=Math.abs(normal[0])>.7;
 const u=top?x:side?y:x,v=top?y:z;
 const n=noise(Math.floor(u/9),Math.floor(v/9));
 let delta=0;
 if(woodGrains.has(kind))delta=7*Math.sin(u*.035+3*Math.sin(v*.007))+4*Math.sin(u*.11+v*.003);
 else switch(kind){
  case 'raw': delta=4*Math.sin(u*.045+Math.sin(v*.016))+3*(n-.5);break;
  case 'stone': delta=4*(n-.5)+(Math.abs(Math.sin(u*.028+v*.017+2*Math.sin(v*.014)))>.987?25:0);break;
  case 'concrete': delta=11*(n-.5);break;
  case 'dark': delta=3*Math.sin(u*.065)+3*(n-.5);break;
  case 'terrazzo': delta=n>.89?-(16+15*noise(Math.floor(u/9)+2,Math.floor(v/9))):3*(n-.5);break;
  case 'slate': delta=5*Math.sin(u*.06+v*.11)+4*(n-.5);break;
  case 'sage': delta=2*(n-.5);break;
  default: delta=1.5*(n-.5);
 }
 return decorColors[kind].map(c=>Math.max(0,Math.min(255,c+delta)));
}
