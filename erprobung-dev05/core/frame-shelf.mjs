const number = value=>String(value??'').trim()===''?NaN:Number(String(value).replace(',','.'));
const format = value=>value.toLocaleString('de-DE',{maximumFractionDigits:2});
const escape = value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const validDimension = (value,min)=>Number.isFinite(value)&&value>=min&&value<=10000;

export const FRAME_SHELF_FIXING_QUESTIONS={
 fixing:'Wie möchtest du das Ablagebrett befestigen?',
 wallFixing:'Wie möchtest du den Rahmen an der Wand befestigen?'
};

export function frameShelfModel(raw, frame) {
 if (raw==null) return null;
 const suppliedThickness=String(raw.thickness??'').trim();
 const shelf={
  top:number(raw.top),overhang:number(raw.overhang),depth:number(raw.depth),
  thickness:suppliedThickness?number(suppliedThickness):frame.thickness,
  material:String(raw.material??'').trim()||String(frame.material??'').trim(),
  fixing:String(raw.fixing??'').trim(),wallFixing:String(raw.wallFixing??'').trim()
 };
 const errors=[];
 for (const [key,label,min] of [
  ['top','Oberkante ab Rahmenunterkante',.001],['overhang','Seitlicher Überstand je Seite',0],
  ['depth','Tiefe ab Rahmenvorderfläche',.001],['thickness','Brettdicke',.001]
 ]) {
  if (!validDimension(shelf[key],min))
   errors.push('Ablagebrett · '+label+': Maß in mm '+(min?'größer 0':'ab 0')+' eingeben.');
 }
 const validTop=validDimension(shelf.top,.001),validThickness=validDimension(shelf.thickness,.001);
 if (validTop&&(shelf.top>frame.height||validThickness&&shelf.top<shelf.thickness))
  errors.push('Ablagebrett muss mit seiner gesamten Dicke zwischen Rahmenunterkante und Rahmenoberkante liegen.');
 if (shelf.material.length>300) errors.push('Ablagebrett · Werkstoffbezeichnung zu lang.');
 if(shelf.fixing.length>240||shelf.wallFixing.length>240)errors.push('Ablagebrett · Befestigung mit höchstens 240 Zeichen je Angabe beschreiben.');
 return {...shelf,width:frame.width+2*shelf.overhang,errors};
}

export function frameShelfPart(shelf) {
 return {id:'frame-shelf',name:'Ablagebrett',quantity:1,length:shelf.width,width:shelf.depth,
  thickness:shelf.thickness,material:shelf.material,note:'Überstand je Seite '+format(shelf.overhang)+' mm.'};
}

export function frameShelfSolid(shelf, frameDepth) {
 return {
  id:'frame-shelf',origin:[-shelf.overhang,shelf.top-shelf.thickness,frameDepth],previewColor:[204,164,110],
  solid:{axis:'Y',uvAxes:['X','Z'],layers:[{low:0,high:shelf.thickness,
   cells:[[[0,0],[shelf.width,0],[shelf.width,shelf.depth],[0,shelf.depth]]]}]}
 };
}

export function frameShelfSheet(frame,shelf,{title,status,page,total}) {
 const scale=[1,2,2.5,5,10,15,20,25,30,40,50,100,200,500].find(
  denominator=>shelf.width/denominator<=104&&frame.height/denominator<=94&&
   (frame.thickness+shelf.depth)/denominator<=86
 );
 const s=1/scale;
 const x=38,y=50,bottom=y+frame.height*s,top=bottom-shelf.top*s;
 const frameLeft=x+shelf.overhang*s,frameWidth=frame.width*s;
 const v=frame.verticalWidth*s,b=frame.horizontalWidth*s;
 const upper=y+(frame.topRecess||0)*s,lower=bottom-(frame.bottomClearance||0)*s;
 const side=183,front=side+frame.thickness*s,thickness=shelf.thickness*s;
 const material=shelf.material.length>72?shelf.material.slice(0,69)+'…':shelf.material;
 const note=value=>value.length>125?value.slice(0,122)+'…':value||'offen';
 const n=v=>Number(v.toFixed(5));
 const rect=(x,y,w,h,cls='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${cls}"/>`;
 const line=(x,y,X,Y,cls='')=>`<path d="M${n(x)} ${n(y)}L${n(X)} ${n(Y)}" class="${cls}"/>`;
 const text=(x,y,value,cls='',anchor='start')=>`<text x="${n(x)}" y="${n(y)}" class="${cls}" text-anchor="${anchor}">${escape(value)}</text>`;
 const dh=(from,to,measureY,referenceY,label)=>
  line(from,referenceY,from,measureY+1,'dim')+line(to,referenceY,to,measureY+1,'dim')+
  line(from,measureY,to,measureY,'dim')+line(from-1,measureY-1,from+1,measureY+1,'dim')+
  line(to-1,measureY-1,to+1,measureY+1,'dim')+text((from+to)/2,measureY-1.6,label,'measure','middle');
 const dv=(from,to,measureX,referenceX,label)=>
  line(referenceX,from,measureX-1,from,'dim')+line(referenceX,to,measureX-1,to,'dim')+
  line(measureX,from,measureX,to,'dim')+line(measureX-1,from-1,measureX+1,from+1,'dim')+
  line(measureX-1,to-1,measureX+1,to+1,'dim')+
  `<text class="measure" text-anchor="middle" transform="translate(${n(measureX-1.5)} ${n((from+to)/2)}) rotate(-90)">${escape(label)}</text>`;
 const frameOutline=`<path class="wood" d="M${n(frameLeft)} ${n(y)}H${n(frameLeft+v)}V${n(upper)}
  H${n(frameLeft+frameWidth-v)}V${n(y)}H${n(frameLeft+frameWidth)}V${n(bottom)}H${n(frameLeft+frameWidth-v)}
  V${n(lower)}H${n(frameLeft+v)}V${n(bottom)}H${n(frameLeft)}Z"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" role="img" aria-label="Rahmen mit Ablagebrett" data-frame-shelf="true">
 <style>text{font-family:Arial,sans-serif;font-size:3px;fill:#25372e}.title{font-size:4px;font-weight:bold}.small{font-size:2.6px}
 rect,path{fill:none;stroke:#25372e;stroke-width:.22}.wood{fill:#f4efe4}.shelf{fill:#eadcc0}
 .dim{stroke:#5e6b63;stroke-width:.13}.measure{font-size:2.65px;paint-order:stroke;stroke:white;stroke-width:.5px}</style>
 <rect width="297" height="210" style="fill:white;stroke:none"/>${rect(7,6,283,198)}
 ${text(12,14,'look, talk ’n build · '+title,'title')}${text(12,21,'Anbauteil · Ablagebrett')}${line(7,26,290,26)}
 ${text(x,36,'Vorderansicht')}${text(side,36,'Ansicht von rechts · Vorderseite rechts')}
 ${frameOutline}${rect(frameLeft+v,upper+b,frameWidth-2*v,lower-upper-2*b)}
 ${rect(x,top,shelf.width*s,thickness,'shelf')}
 ${rect(side,y,frame.thickness*s,frame.height*s,'wood')}${rect(front,top,shelf.depth*s,thickness,'shelf')}
 ${dv(top,bottom,26,x,'OK '+format(shelf.top))}
 ${dh(x,x+shelf.width*s,bottom+12,bottom,'Ablagebreite '+format(shelf.width))}
 ${dh(front,front+shelf.depth*s,bottom+12,bottom,'Tiefe '+format(shelf.depth))}
 ${text(12,169,'Ablagebrett · '+format(shelf.width)+' × '+format(shelf.depth)+' × '+format(shelf.thickness)+' mm · '+material)}
 ${text(12,176,'Oberkante ab Rahmenunterkante '+format(shelf.top)+' mm · Überstand links und rechts je '+format(shelf.overhang)+' mm.')}
 ${text(12,182,'Anschluss Ablagebrett: '+note(shelf.fixing),'small')}
 ${text(12,188,'Wandbefestigung Rahmen: '+note(shelf.wallFixing),'small')}
 ${line(7,192,290,192)}${text(12,198,'Maße in mm · M 1:'+format(scale)+' · Druck 100 %','small')}
 ${text(284,198,status+' · '+page+'/'+total,'small','end')}</svg>`;
}
