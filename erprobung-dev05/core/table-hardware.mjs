const catalogue=[
 {id:'rockler-21650',manufacturer:'Rockler',article:'21650',name:'Achterverbinder',
  recessWidth:17.46,screwLength:15.875,pivot:true,
  product:'https://www.rockler.com/desk-top-fasteners',
  instructions:'https://go.rockler.com/tech/21650a.pdf',
  mounting:'In die Zargenoberkante eingelassen. An großen Platten an den Querzargen anordnen.',
  spacing:304.8},
 {id:'osborne-929',manufacturer:'Osborne Wood Products',article:'929',name:'Achterverbinder',
  recessWidth:19.05,pivot:true,
  product:'https://www.osbornewood.com/products/sold-as-a-set-of-sixteen-figure-eight-fasteners',
  instructions:'https://assets.osbornewood.com/general/929-Instructions.pdf?v=1731963049',
  mounting:'In die Zargenoberkante eingelassen. Schrauben passend zu Platte und Zarge wählen.'},
 {id:'rockler-34215',manufacturer:'Rockler',article:'34215',name:'Z-Clip für Zargennut',
  recessWidth:7.9375,screwLength:15.875,direction:'x',grain:'width',spacing:254,
  product:'https://www.rockler.com/table-top-fasteners',
  instructions:'https://go.rockler.com/tech/tabletop-fastener-instructions.pdf',
  mounting:'Der Clip greift in eine Nut in der Seitenfläche der Zarge.'}
];

export function tableHardwareArticle(id){
 return catalogue.find(item=>item.id===id)??null;
}

export function tableHardwareSuggestions({fixing,plate,top}){
 if(fixing?.method!=='hardware'||fixing.reference!=='aprons')return [];
 const sliding=fixing.points.filter(point=>point.type==='sliding');
 if(!sliding.length)return [];
 const thickness=plate.top-plate.bottom;
 return catalogue.filter(item=>fixing.ref.memberWidth>item.recessWidth&&
  (!item.screwLength||thickness>item.screwLength)&&
  (!item.grain||top?.grain===item.grain)&&
  (!item.direction||sliding.every(point=>point.direction===item.direction))).map(item=>{
   const checks=[item.pivot?'Drehbewegung des Beschlags am Gleitpunkt und verfügbaren Gleitweg prüfen.':
    'Eingriff in die Zargennut und verfügbaren Gleitweg prüfen.'];
   if(!item.screwLength)checks.push('Einschraubtiefe nach Schraubenwahl prüfen.');
   const distance=fixing.ref.front-fixing.ref.rear-2*fixing.along;
   if(item.spacing&&distance>item.spacing&&sliding.length===4)
    checks.push('Die Abstände der Gleitpunkte überschreiten den Richtwert im Montageblatt.');
   return {...item,checks};
  });
}

export function tableHardwareQuantity(fixing){
 const pattern=fixing?.pattern;
 return pattern?2*[pattern.front,pattern.rear].filter(pair=>pair?.type==='sliding').length:0;
}

export function mergeTableHardwarePurchases(previous,fixing){
 const parts=(previous??[]).filter(part=>part.source!=='table-top-hardware');
 const article=fixing?.method==='hardware'?tableHardwareArticle(fixing.catalogId):null;
 const quantity=tableHardwareQuantity(fixing);
 if(!article||!quantity)return parts;
 return [...parts,{id:'table-top-hardware',source:'table-top-hardware',item:article.name,
  supplier:article.manufacturer,product:article.article,quantity:quantity+' Stück',
  dimensions:'',use:'Tischplattenbefestigung · Gleitpunkte',link:article.instructions}];
}
