import {workshopElement as el} from './workshop-shell.mjs?v=seitenlayout-1';
import {drawingBlock,technicalLineStyles,arrowTip} from './core/drawing-lines.mjs?v=din919-details';
import {baseDrawing,baseStatusImage,basePreviewBox,mountBaseWorkshop} from './open-base.mjs?v=seitenlayout-1';
import {cornerOptions,cornerInputLabels,cornerDefaults,zinkenMethods,zinkenMethodOptions,activeCornerFields,wangenDivisionChoices,wangenClassicDivision,wangenCorner,cornerSolidParts,cornerElevations,cornerDetail,wangenAnriss,zinkenOverview} from './wangen-corners.mjs?v=zinkenprojektion-1';

export const WANGEN_BASE_KIND='wangen-base-v1';
const name='Wangenuntergestell';
const wangenFields={width:'Außenbreite über Wangen',height:'Wangenhöhe',depth:'Wangentiefe',wangeThickness:'Wangendicke'};
const stegFields={stegHeight:'Steghöhe',stegThickness:'Stegdicke',stegBottom:'Stegunterkante ab Boden',tenonHeight:'Zapfenhöhe',projection:'Zapfenüberstand je Seite'};
const {line,rect,text,dimX,dimY,scale,mm,number}=baseDrawing;
const round=value=>Number(value.toFixed(5));
const polygon=(points,cls)=>'<polygon class="'+cls+'" points="'+points.map(pair=>pair.map(round).join(',')).join(' ')+'"/>';
const variant=model=>model.p.variant==='keyed';
const style=technicalLineStyles+'.axis,.section-axis{stroke:#181818;stroke-width:.25;stroke-dasharray:5 1 1 1;fill:none}text{font:2.7px Arial;fill:#181818}.heading{font-weight:bold;font-size:3px}.dim,.border{stroke:#181818;stroke-width:.2;fill:none}.cut{fill:url(#wange-hatch);stroke:#181818;stroke-width:.35}.keil{fill:#cab899;stroke:#181818;stroke-width:.35}.connector{fill:#e2ecf2;stroke:#385c70;stroke-width:.35;stroke-dasharray:1.2 .7}.measure{paint-order:stroke;stroke:white;stroke-width:.55}';
const sheet=(title,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">'+
 '<defs><pattern id="wange-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><path d="M0 2.5L2.5 0" stroke="#777" stroke-width=".15"/></pattern></defs>'+
 '<style>'+style+'</style>'+rect(6,6,285,198,'border')+line(6,26,291,26,'border')+text(12,14,title,'heading')+body+'</svg>';

export function wangenBaseNew(){
 return {kind:WANGEN_BASE_KIND,variant:'plain',material:'',...cornerDefaults,...Object.fromEntries(
  Object.keys({...wangenFields,...stegFields}).map(key=>[key,''])
 )};
}
export function wangenBaseModel(input){
 const p={...wangenBaseNew(),...input},errors=[];
 const keyed=variant({p});
 for(const [key,label] of Object.entries(keyed?{...wangenFields,...stegFields}:wangenFields)){
  const value=number(p[key]);
  if(!Number.isFinite(value)||value<1||value>10000){
   errors.push(label+' in mm eingeben (1 bis 10 000).');
  }else if(Math.abs(Math.round(value*100)-value*100)>1e-6){
   errors.push(label+' mit höchstens zwei Nachkommastellen eingeben.');
  }else p[key]=value;
 }
 if(errors.length)return {ok:false,errors,p};
 const {width:W,depth:D,height:H,wangeThickness:B,stegHeight:A,stegThickness:T,stegBottom:L,tenonHeight:Z,projection:P}=p;
 if(2*B>=W)errors.push('Die Außenbreite muss größer als die Dicke beider Wangen zusammen sein.');
 let corner=null;
 try{corner=wangenCorner(p);}catch(error){errors.push(error.message);}
 const clearance=H-(corner?.thickness??0);
 if(keyed){
  if(T>=D)errors.push('Die Stegdicke muss kleiner als die Wangentiefe sein.');
  if(L+A>clearance)errors.push(corner?'Der Steg reicht in die obere Platte. Steg tiefer setzen.':'Steghöhe und Bodenabstand überschreiten die Wangenhöhe.');
  if(Z>=A)errors.push('Die Zapfenhöhe muss kleiner als die Steghöhe sein.');
 }
 // The removable key is centred in the through-tenon. Its inner face bears on the wange.
 const keyThickness=keyed?Math.round(T*50)/100:0;
 const keyBottom=keyed?Math.round(T*25)/100:0;
 const keyTop=keyed?keyBottom+Z/8:0;
 const keyExtension=keyed?Math.min(8,Z/4,keyBottom*4,(clearance-L-(A+Z)/2),L+(A-Z)/2):0;
 if(keyed&&keyTop>=P)errors.push('Der Zapfenüberstand muss größer als die obere Keilöffnung ('+mm(keyTop)+' mm) sein.');
 if(keyed&&keyExtension<=0)errors.push('Oberhalb und unterhalb des Zapfens muss Platz für den Keil bleiben.');
 if(errors.length)return {ok:false,errors,p};
 const shoulderLength=round(W-2*B),stegLength=keyed?round(W+2*P):0;
 const parts=[{name:'Wange',quantity:2,length:H,width:D,thickness:B}];
 if(corner)parts.push({name:'Obere Platte',quantity:1,length:W,width:D,thickness:corner.thickness});
 if(keyed)parts.push(
  {name:'Steg mit Zapfen',quantity:1,length:stegLength,width:A,thickness:T},
  {name:'Keil',quantity:2,length:Z+2*keyExtension,width:keyTop+keyExtension/8,thickness:keyThickness}
 );
 return {ok:true,errors,p,parts,corner,shoulderLength,stegLength,keyThickness,keyBottom,keyTop,keyExtension};
}

export function wangenBasePreviewParts(model){
 if(!model.ok)return [];
 const {width:W,depth:D,height:H,wangeThickness:B,stegHeight:A,stegThickness:T,stegBottom:L,tenonHeight:Z,projection:P}=model.p;
 const slab=basePreviewBox;
 const wood=[209,171,122],steg=[223,188,144],keil=[153,114,70];
 const parts=model.corner?cornerSolidParts(model.p,model.corner):[
  slab('left',[0,0,0],[B,D,H],wood),slab('right',[W-B,0,0],[B,D,H],wood)
 ];
 if(variant(model)){
  const mid=(D-T)/2, tenonBottom=L+(A-Z)/2;
  const {keyExtension:E,keyThickness:K,keyTop:U,keyBottom:N}=model;
  parts.push(slab('bridge',[B,mid,L],[model.shoulderLength,T,A],steg));
  for(const [x,sign] of [[0,-1],[W,1]]){
   parts.push(slab('tenon-'+sign,[x+(sign<0?-P:0),mid,tenonBottom],[P,T,Z],steg));
   parts.push({id:'key-'+sign,origin:[x,D/2-K/2,tenonBottom],previewColor:keil,
    solid:{axis:'Y',uvAxes:['X','Z'],layers:[{low:0,high:K,
     cells:[[[0,-E],[sign*(N-E/8),-E],[sign*(U+E/8),Z+E],[0,Z+E]]]}]}});
  }
 }
 return parts;
}
export function wangenBaseStatusImage(model){return model.ok?baseStatusImage(wangenBasePreviewParts(model)):'';}

export function wangenBasePages(model,{title=name}={}){
 if(!model.ok)return [];
 const p=model.p,keyed=variant(model),corner=model.corner;
 const {width:W,depth:D,height:H,wangeThickness:B,stegHeight:A,stegThickness:T,stegBottom:L,tenonHeight:Z,projection:P}=p;
 const {keyThickness:K,keyTop:U,keyBottom:N,keyExtension:E}=model;
 const span=keyed?model.stegLength:W,ext=keyed?P:0;
 const den=scale(Math.max(span/128,H/70,D/59)),s=1/den,caption=' · M 1:'+den;
 const x=27+ext*s,y=44,sideX=167,planY=136;
 const views=corner?cornerElevations(p,corner,{x,y,sideX,planY,s}):{
  front:rect(x,y,B*s,H*s)+rect(x+(W-B)*s,y,B*s,H*s),
  side:rect(sideX,y,D*s,H*s),
  plan:rect(x,planY,B*s,D*s)+rect(x+(W-B)*s,planY,B*s,D*s)
 };
 let frontSteg='',endSteg='',planSteg='';
 if(keyed){
  const upper=y+(H-L-A)*s,tenon=upper+(A-Z)*s/2,midX=sideX+(D-T)*s/2,midY=planY+(D-T)*s/2;
  frontSteg=rect(x+B*s,upper,model.shoulderLength*s,A*s)+rect(x-P*s,tenon,P*s,Z*s)+rect(x+W*s,tenon,P*s,Z*s)
   +polygon([[x,tenon-E*s],[x-(U+E/8)*s,tenon-E*s],[x-(N-E/8)*s,tenon+(Z+E)*s],[x,tenon+(Z+E)*s]],'keil')
   +polygon([[x+W*s,tenon-E*s],[x+(W+U+E/8)*s,tenon-E*s],[x+(W+N-E/8)*s,tenon+(Z+E)*s],[x+W*s,tenon+(Z+E)*s]],'keil');
  endSteg=rect(midX,tenon,T*s,Z*s)+rect(sideX+(D-K)*s/2,tenon-E*s,K*s,(Z+2*E)*s,'keil')
   +line(midX,upper,midX,upper+A*s,'hidden-edge')+line(midX+T*s,upper,midX+T*s,upper+A*s,'hidden-edge');
  planSteg=(corner?'':rect(x+B*s,midY,model.shoulderLength*s,T*s))+rect(x-P*s,midY,P*s,T*s)+rect(x+W*s,midY,P*s,T*s)
   +rect(x-(U+E/8)*s,planY+(D-K)*s/2,(U+E/8)*s,K*s,'keil')+rect(x+W*s,planY+(D-K)*s/2,(U+E/8)*s,K*s,'keil');
 }
 const front=drawingBlock('front','Vorderansicht',text(x-ext*s,y-8,'Vorderansicht'+caption,'heading')+views.front+frontSteg
  +dimY(x-ext*s-8,y,y+H*s,x,H)+dimX(x,x+W*s,y+H*s+8,y+H*s,W));
 const side=drawingBlock('side','Seitenansicht von links',text(sideX,y-8,'Seitenansicht von links'+caption,'heading')+views.side+endSteg
  +dimX(sideX,sideX+D*s,y+H*s+8,y+H*s,D));
 const cutY=planY+D*s/2;
 const cutEnds=[x-ext*s-4,x+(B+Math.min(85,model.shoulderLength/2))*s];
 const cut=keyed?line(cutEnds[0],cutY,cutEnds[1],cutY,'section-axis')+cutEnds.map(at=>
  line(at,cutY-3,at,cutY,'cutmark')+arrowTip([at,cutY],[at,cutY-3])+text(at-1.6,cutY-3.5,'C','measure','end')).join(''):'';
 const top=drawingBlock('plan','Draufsicht',text(x-ext*s,planY-7,'Draufsicht'+caption,'heading')+views.plan+planSteg+cut
  +line(x,planY+D*s,x,planY+D*s+10,'dim')+line(x+B*s,planY+D*s,x+B*s,planY+D*s+10,'dim')
  +line(x,planY+D*s+8,x+B*s+9,planY+D*s+8,'dim')
  +line(x-.9,planY+D*s+8.9,x+.9,planY+D*s+7.1,'dim')
  +line(x+B*s-.9,planY+D*s+8.9,x+B*s+.9,planY+D*s+7.1,'dim')
  +text(x+B*s+2,planY+D*s+6.4,mm(B),'measure'));
 const size=part=>[part.length,part.width,part.thickness].map(mm).join(' × ')+' mm';
 const notes=drawingBlock('parts','Bauteilmaße',text(sideX,129,'Bauteilmaße','heading')
  +model.parts.map((part,i)=>text(sideX,136+i*5,part.quantity+' × '+part.name+' · '+size(part))).join('')
  +(keyed?text(sideX,155,'Steg zwischen den Wangen · '+mm(model.shoulderLength)+' mm')
   +text(sideX,160,'Stegunterkante ab Boden · '+mm(L)+' mm')
   +text(sideX,165,'Gesamtbreite über Zapfen · '+mm(span)+' mm'):text(sideX,145,'Ausführung ohne Steg.'))
  +text(sideX,keyed?174:154,corner?'Obere Platte bündig mit den Wangen.':'Gestellhöhe bis Wangenoberkante.')
  +(corner?text(sideX,keyed?180:160,corner.label):''));
 const pages=[sheet(title,front+side+top+notes)];
 if(keyed)pages.push(connectionSheet(model,title));
 if(corner){
  const anriss=wangenAnriss(p,corner);
  if(['finger','dovetail'].includes(corner.kind))pages.push(sheet(title,zinkenOverview(p,corner)));
  pages.push(sheet(title,cornerDetail(p,corner)+anriss.inline),...anriss.sheets.map(body=>sheet(title,body)));
 }
 return pages;
}

function connectionSheet(model,title){
 const {wangeThickness:B,stegThickness:T,tenonHeight:Z,projection:P,stegBottom:L,stegHeight:A,depth:D}=model.p;
 const {keyTop:U,keyBottom:N,keyExtension:E,keyThickness:K}=model;
 const den=scale(Math.max((B+P+18)/110,(Z+E+7)/81,T/70)),s=1/den;
 const x=32,y=56,outer=x+B*s,end=outer+P*s,z=y+Z*s,kTop=outer+U*s,kBottom=outer+N*s;
 const bearing=polygon([[outer,y-E*s],[outer+(U+E/8)*s,y-E*s],[outer+(N-E/8)*s,z+E*s],[outer,z+E*s]],'keil');
 const tenon=rect(x-15*s,y,(15+B)*s,Z*s,'cut')+polygon([[kTop,y],[end,y],[end,z],[kBottom,z]],'cut');
 const wange=rect(x,y-(E+7)*s,B*s,(E+7)*s,'cut')+rect(x,z,B*s,(E+7)*s,'cut');
 const b=y+(Z+E+7)*s+9;
 const joint=drawingBlock('joint','Schnitt durch den verkeilten Anschluss',text(x-15,37,'Frontalschnitt C–C · Verkeilter Anschluss · M 1:'+den,'heading')
  +wange+tenon+bearing+dimX(x,outer,b,z+(E+7)*s,B)+dimX(outer,end,b+7,z,P)
  +text(x-15,157,'Zapfenüberstand je Seite · '+mm(P)+' mm')+text(x-15,162,'Keilöffnung in Zapfenrichtung · oben '+mm(U)+' / unten '+mm(N)+' mm')
  +text(x-15,167,'Keil · Neigung 1:8, von oben eingesetzt')+text(x-15,172,'Keildicke und Schlitzbreite quer · '+mm(K)+' mm')
  +text(x-15,177,'Keilüberstand über und unter Zapfen · je '+mm(E)+' mm'));
 const faceX=178,faceY=56,fx=faceX+T*s,fz=faceY+Z*s;
 const mortise=drawingBlock('mortise','Zapfenloch in der Wange',text(faceX,37,'Zapfenloch in der Wange · M 1:'+den,'heading')
  +'<path class="cut" fill-rule="evenodd" d="M'+[faceX-7,faceY-7]+'H'+round(fx+7)+'V'+round(fz+7)+'H'+(faceX-7)+'Z M'+[faceX,faceY]+'H'+round(fx)+'V'+round(fz)+'H'+faceX+'Z"/>'
  +dimX(faceX,fx,fz+15,fz,T)+dimY(faceX-12,faceY,fz,faceX,Z)
  +text(faceX-8,157,'Durchgehend · in der Wangentiefe mittig')
  +text(faceX-8,162,'Randabstand vorn und hinten · je '+mm((D-T)/2)+' mm')
  +text(faceX-8,167,'Lochunterkante ab Boden · '+mm(L+(A-Z)/2)+' mm')
  +text(faceX-8,172,'Beide Wangen spiegelbildlich montieren.'));
 return sheet(title,joint+mortise);
}

export function mountWangenBase(root,options){
 return mountBaseWorkshop(root,options,{
  name,initialParams:wangenBaseNew,buildModel:wangenBaseModel,buildPages:wangenBasePages,statusImage:wangenBaseStatusImage,
  drawingSignature:model=>{
   const measures=Object.keys(variant(model)?{...wangenFields,...stegFields}:wangenFields).map(key=>model.p[key]);
   if(!model.corner)return JSON.stringify(measures);
   const {kind,inputs,method,direction,division}=model.corner;
   return JSON.stringify([...measures,kind,inputs,...(method?[method]:[]),...(division?[direction]:[]),
    ...(['finger','dovetail'].includes(kind)?['zinken-anriss']:[])]);
  },
  fields:({grid,field,select,setVisibility})=>{
   const steg=el('div',{},[el('h4',{text:'Steg und durchgehende Zapfen'}),grid(stegFields,Object.keys(stegFields)),
    el('p',{class:'hint',text:'Der Steg sitzt mittig zwischen Vorder- und Hinterkante der Wangen. Der Keil wird mit einer Neigung von 1:8 abgeleitet.'})]);
   const cornerFields=Object.fromEntries(Object.entries(cornerInputLabels).map(([key,label])=>[key,field(key,label)]));
   const plateHint=el('p',{class:'hint'});
   const method=select('zinkenMethod','Fertigungsart',[['','Bitte wählen'],...Object.entries(zinkenMethods)]);
   const methodInput=method.querySelector('select');
   const methodHint=el('p',{class:'hint',role:'status'});
   const division=select('zinkenDivision','Teilung festlegen',[
    ['manual','Direkte Eingabe'],...Object.entries(wangenDivisionChoices)
   ]);
   const divisionInput=division.querySelector('select');
   setVisibility(p=>{
    steg.hidden=p.variant!=='keyed';
    const selected=Object.hasOwn(cornerOptions,p.corner)?cornerOptions[p.corner]:cornerOptions.none;
    const activeFields=activeCornerFields(p),methods=zinkenMethodOptions(p.corner).map(([value])=>value);
    for(const [key,control] of Object.entries(cornerFields))control.hidden=!activeFields.includes(key);
    method.hidden=!methods.length;
    for(const option of methodInput.options)option.hidden=option.disabled=!!option.value&&!methods.includes(option.value);
    methodInput.value=methods.includes(p.zinkenMethod)?p.zinkenMethod:'';
    division.hidden=!methodInput.value;
    for(const option of divisionInput.options){
     const choice=wangenClassicDivision(p,option.value);
     if(Object.hasOwn(wangenDivisionChoices,option.value))option.textContent=wangenDivisionChoices[option.value]+(choice?' ('+choice.count+')':'');
    }
    const choice=wangenClassicDivision(p);
    methodHint.hidden=division.hidden||!choice&&!activeFields.includes('fingerCount');
    methodHint.textContent=choice?
     mm(number(p.depth))+' mm ÷ '+mm(number(p.wangeThickness))+' mm = '+mm(choice.ratio)+' · '+choice.count+' Teilfelder à '+mm(choice.pitch)+' mm':
     'Teilfelder zählen Zinken und Lücken. Das Teilungsmaß ergibt sich aus der Wangentiefe geteilt durch die Anzahl.';
    plateHint.hidden=p.corner==='none';
    plateHint.textContent=selected.mitre?'Platte vorn und hinten bündig. Für 45° erhalten Platte und Wangen dieselbe Dicke.':
     'Platte vorn und hinten bündig. Die Wangen laufen außen bis zur Plattenoberkante.';
   });
   return [select('variant','Ausführung',[['plain','Ohne Steg'],['keyed','Mit verkeiltem Steg']]),
    el('h4',{text:'Wangen und Gestellbreite'}),grid(wangenFields,Object.keys(wangenFields)),
    el('h4',{text:'Obere Platte und Eckverbindungen'}),
    select('corner','Obere Eckverbindung',Object.entries(cornerOptions).map(([value,{label}])=>[value,label])),
    plateHint,method,division,methodHint,el('div',{class:'kc-project-grid'},Object.values(cornerFields)),steg];
  },
  materialNote:model=>variant(model)?'Die Steglänge enthält beide Zapfen. Keil und Zapfenloch auf Passung abstimmen.':model.corner?'Außenmaße von Wange und Platte, jeweils einschließlich der Eckverbindung.':'Die Höhe reicht bis zur Oberkante der Wangen.'
 });
}
