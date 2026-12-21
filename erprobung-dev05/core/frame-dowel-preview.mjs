const numberLabel = new Intl.NumberFormat('de-DE',{maximumFractionDigits:2});
const mm = value=>numberLabel.format(value)+' mm';
const positive = value=>Number.isFinite(value)&&value>0;

function dimension(from,to,offset,letter,angle) {
 if (from===to) return '';
 const middle=(from+to)/2, label=offset+15, sign=Math.sign(to-from);
 return `<g class="measure-line measure-${letter.toLowerCase()}">
  <path d="M${from} 0v${offset+4} M${to} 0v${offset+4} M${from} ${offset}H${to}
    m${-5*sign} -3 ${5*sign} 3 ${-5*sign} 3 M${from+5*sign} ${offset-3}l${-5*sign} 3 ${5*sign} 3"/>
  <text class="measure-letter" stroke="none" x="${middle}" y="${label}" transform="rotate(${-angle} ${middle} ${label})" text-anchor="middle">${letter}</text>
 </g>`;
}

function cornerPreview({p,def,d}, axes, invalid) {
 const x=75,y=50,right=327,bottom=228;
 const scale=Math.min(105/p.verticalWidth,105/p.horizontalWidth);
 const innerX=x+p.verticalWidth*scale,innerY=y+p.horizontalWidth*scale;
 const horizontal=p.through==='horizontal';
 const [sx,sy,angle] = def.mitre?[x,y,45]:horizontal?[x,innerY,0]:[innerX,y,90];
 const seam = def.mitre?Math.hypot(innerX-x,innerY-y):d.joiningWidth*scale;
 const shapes = def.mitre
  ? [`M${x} ${y}H${right}V${innerY}H${innerX}Z`,`M${x} ${y} ${innerX} ${innerY}V${bottom}H${x}Z`]
  : horizontal
   ? [`M${x} ${y}H${right}V${innerY}H${x}Z`,`M${x} ${innerY}H${innerX}V${bottom}H${x}Z`]
   : [`M${innerX} ${y}H${right}V${innerY}H${innerX}Z`,`M${x} ${y}H${innerX}V${bottom}H${x}Z`];
 const radius=positive(p.connectorDiameter)?p.connectorDiameter*scale/2:0;
 const half=positive(p.connectorLength)?p.connectorLength*scale/2:0;
 const bore=positive(d.boreDepth)?d.boreDepth*scale:0;
 const a=axes[0]*scale,b=axes[1]*scale;
 return `<g stroke="#273930" stroke-width="1.4" stroke-linejoin="round">
  <path d="${shapes[0]}" fill="#ebdbc3"/><path d="${shapes[1]}" fill="#f3e7d5"/>
 </g>
 <text x="18" y="${horizontal?innerY+5:25}">Außenkante</text>
 <path d="${horizontal?`M70 ${sy}H${sx}`:`M${sx} ${sy-3}V30H94`}" stroke="#526159" fill="none"/>
 <g transform="translate(${sx} ${sy}) rotate(${angle})">
  ${axes.map(axis=>{
   const pos=axis*scale;
   return `${bore&&radius?`<rect class="frame-drill ${invalid?'frame-drill-invalid':''}" x="${pos-radius}" y="${-bore}" width="${2*radius}" height="${2*bore}" data-joint-bore=""/>`:''}
    ${half&&radius?`<rect class="frame-dowel ${invalid?'frame-dowel-invalid':''}" x="${pos-radius}" y="${-half}" width="${2*radius}" height="${2*half}" data-joint-dowel=""/>`:''}
    <path d="M${pos} ${-Math.max(bore,11)-3}V${Math.max(bore,11)+3}" stroke="#526159" stroke-dasharray="4 2"/>
    <circle cx="${pos}" r="2" fill="#273930"/>`;
  }).join('')}
  <path d="M0 0h${seam}" stroke="#273930" stroke-width="1.4"/>
  <circle r="3" fill="#273930"/>
  ${Number.isFinite(a)?dimension(0,a,26,'A',angle):''}
  ${Number.isFinite(b)?dimension(a,b,26,'B',angle):''}
 </g>
 <text x="77" y="249">Aufrechter Fries</text>`;
}

function facePreview({p,def,d},axes,rows,invalid) {
 const x=64,y=61;
 const length=def.mitre?Math.hypot(p.verticalWidth,p.horizontalWidth):d.joiningWidth;
 const scale=Math.min(247/length,112/p.thickness);
 const width=length*scale,height=p.thickness*scale;
 const radius=positive(p.connectorDiameter)?p.connectorDiameter*scale/2:2;
 const c=rows[0]*scale,e=rows[1]*scale;
 return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#ebdbc3" stroke="#273930" stroke-width="1.4"/>
 <text x="${x}" y="48">Vorderfläche</text>
 <text x="${x}" y="${y+height+23}">Rückfläche</text>
 ${rows.map(row=>{
  const cy=y+row*scale;
  return `<path d="M${x} ${cy}h${width}" stroke="#526159" stroke-dasharray="5 3 1 3"/>
   ${axes.map(axis=>`<circle class="frame-drill ${invalid?'frame-drill-invalid':''}" cx="${x+axis*scale}" cy="${cy}" r="${radius}" data-joint-hole=""/>`).join('')}`;
 }).join('')}
 <g transform="translate(${x} ${y}) rotate(90)">
  ${Number.isFinite(c)?dimension(0,c,25,'C',90):''}
  ${Number.isFinite(e)?dimension(c,e,25,'D',90):''}
 </g>`;
}

export function frameDowelPreview(model) {
 const {p,def,d} = model;
 const railGeometry = [p.verticalWidth,p.horizontalWidth,p.thickness].every(value=>positive(value)&&value<=10000);
 const depth = positive(p.connectorLength)&&positive(d.boreDepth)?d.boreDepth:null;
 const sizes = positive(p.connectorDiameter)&&positive(p.connectorLength)
  ? 'Runddübel Ø '+numberLabel.format(p.connectorDiameter)+' × '+mm(p.connectorLength)+' · Bohrtiefe je Fries '+mm(depth)
  : '';
 const unavailable = message=>({corner:'',face:'',message,sizes,invalid:false});
 if (!railGeometry) return unavailable('Für die Vorschau beide Friesbreiten und die Rahmendicke eintragen.');
 if (def.mitre&&Math.abs(p.verticalWidth-p.horizontalWidth)>1e-7)
  return unavailable('Die Gehrungsvorschau benötigt gleich breite Friese.');
 if (def.butt&&!['vertical','horizontal'].includes(p.through))
  return unavailable('Bitte festlegen, welche Rahmenhölzer durchgehen.');
 const axes=(d.axes??[]).filter(positive),rows=(d.rows??[]).filter(Number.isFinite);
 const required=[p.connectorDiameter,p.connectorLength,p.connectorFirst,p.connectorCount,p.connectorRows];
 if(p.connectorCount>1)required.push(p.connectorSpacing);
 if(p.connectorRows>1)required.push(p.connectorRowSpacing);
 if(p.connectorPlacement==='manual')required.push(p.connectorFaceMargin);
 if(def.groove) required.push(p.grooveWidth,p.grooveDepth,p.grooveOffset);
 const open=required.some(value=>!positive(value));
 const errors=[...new Set([...(d.profileErrors??[]),...(d.connectorErrors??[])])];
 const invalid=!open&&errors.length>0;
 return {
  corner:cornerPreview(model,axes,invalid),
  face:facePreview(model,axes,rows,invalid),
  message:open?'Maße für die Prüfung ergänzen.':invalid?errors.join(' '):'Dübel und Bohrungen passen nach den Konstruktionsregeln in diese Ecke.',
  sizes,invalid
 };
}
