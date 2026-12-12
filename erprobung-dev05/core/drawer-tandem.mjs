const catalogue='https://publications.blum.com/2026/catalogue/de/';
const nominalLengths=[600,550,520,500,480,450,420,400,380,350,320,300,270,250];
export function tandemRunner(depth){
 const index=nominalLengths.findIndex(n=>n+3<=depth+1e-6);
 const nominal=nominalLengths[index];
 if(!nominal)throw Error('Für die Unterflurführung werden mindestens 253 mm nutzbare Einbautiefe benötigt.');
 return {kind:'underfloor',name:'Blum TANDEM 560H · BLUMOTION',id:'560H'+nominal+'0B',
  nominal,nextNominal:nominalLengths[index-1],length:nominal-10,minimumDepth:nominal+3,clearance:5,height:36,
  below:14,above:7,insetBottom:13,railWidth:21,coupling:'T51.1700.04',
  docs:[['Blum · Führung und Kupplungen',catalogue+'446/'],['Blum · Einbaumaße und Schubkastenbearbeitung',catalogue+'447/'],
   ['Blum · Befestigung der Führungen',catalogue+'476/']]};
}
