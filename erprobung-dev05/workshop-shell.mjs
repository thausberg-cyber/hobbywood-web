// Shared presentation only. Construction models and persistence belong to adapters.
export const WORKSHOP_TABS=Object.freeze([['talk','Werkstatt-Talk'],['project','Projekt'],['drawing','Werkzeichnung'],['material','Material'],['purchase','Zukaufteile'],['guide','Bauanleitung']].map(Object.freeze));
export function workshopTabState(available,requested){
 const keys=WORKSHOP_TABS.map(([k])=>k).filter(k=>available[k]===true);
 return {selected:keys.includes(requested)?requested:keys[0]??null,enabled:keys};
}
export function workshopElement(tag,attrs={},children=[]){const x=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(k==='text')x.textContent=v;else if(k==='class')x.className=v;else x.setAttribute(k,v);for(const c of children)x.append(c);return x;}
export function workshopShell(root,{version,summary,status,preview,talkBox,projectPane,output,materialPane,exit,transcript,proposalBox,question,send,available,initial='talk',onSelect=()=>{},composer=null,purchasePane=null,guidePane=null}){
 const el=workshopElement;root.classList.add('workshop-shell');
 const style=el('style');style.textContent=`
 .workshop-shell .kc-tabs{display:flex;gap:6px;overflow-x:auto;position:sticky;top:76px;background:#f5f4ef;z-index:5;padding:6px 0}
 .workshop-shell .kc-tabs button{white-space:nowrap;margin:0;padding:9px 13px;width:auto}
 .workshop-shell .kc-tabs button[aria-selected=true]{background:#183327;color:white}
 .workshop-shell .kc-summary{font-weight:600;margin:6px 0}
 .workshop-shell .kc-talk-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px;align-items:start}
 .workshop-shell .kc-talk-grid[hidden],.workshop-shell [hidden]{display:none!important}
 .workshop-shell .kc-transcript{height:clamp(170px,33vh,440px);overflow-y:auto;overscroll-behavior:contain;padding:4px}
 .workshop-shell .kc-message{padding:9px 12px;border-radius:10px;margin:6px 0;background:#f1f3ef}
 .workshop-shell .kc-message p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}
 .workshop-shell .kc-user{background:#e8eee8;margin-left:10%}
 .workshop-shell .kc-compose{display:flex;align-items:end;gap:8px;position:sticky;bottom:0;background:white;padding:8px 0}
 .workshop-shell .kc-compose textarea{min-height:56px;max-height:110px;margin:0;flex:1}
 .workshop-shell .kc-compose button{width:auto;margin:0}
 .workshop-shell .kc-proposal{max-height:30vh;overflow-y:auto}
 .workshop-shell details{margin:8px 0}
 .workshop-shell summary{cursor:pointer;font-weight:600}
 .workshop-shell .kc-preview canvas{display:block;margin:auto}
 .workshop-shell .kc-project-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
 @media(max-width:700px){.workshop-shell .kc-talk-grid{grid-template-columns:1fr}.workshop-shell .kc-preview{display:none}.workshop-shell .kc-tabs{top:60px}}
 `;
 const talkPane=el('div',{class:'kc-talk-grid'}),nav=el('div',{class:'kc-tabs',role:'tablist'}),tabButtons={};
 const panes={talk:talkPane,project:projectPane,drawing:output,material:materialPane,...(purchasePane?{purchase:purchasePane}:{}),...(guidePane?{guide:guidePane}:{})};
 let selected=initial;
 function select(key){const flags=available();const state=workshopTabState(Object.fromEntries(Object.keys(panes).map(k=>[k,flags[k]===true])),key);selected=state.selected;
 for(const [k,button] of Object.entries(tabButtons)){button.disabled=!state.enabled.includes(k);button.setAttribute('aria-selected',String(k===selected));}
 for(const [k,p] of Object.entries(panes))p.hidden=k!==selected;
 onSelect(selected);return selected;}
 for(const [key,label] of WORKSHOP_TABS){const button=el('button',{class:'ghost',type:'button',role:'tab',text:label});tabButtons[key]=button;button.onclick=()=>select(key);nav.append(button);}
 transcript.className='kc-transcript';proposalBox.className='kc-proposal';question.setAttribute('aria-label','Nachricht an den Werkstatt-Talk');
 talkBox.append(transcript,proposalBox,composer||el('div',{class:'kc-compose'},[question,send]));
 talkPane.append(talkBox,el('div',{class:'card kc-preview-wrap'},[el('strong',{text:'Aktueller Projektstand'}),preview,el('p',{class:'hint',text:'Planungsentwurf · keine Fertigungsfreigabe'})]));
 root.replaceChildren(style,el('div',{class:'eyebrow',text:version}),summary,nav,status,talkPane,projectPane,output,materialPane,...[purchasePane,guidePane].filter(Boolean),exit);
 return {select,refresh:()=>select(selected),get selected(){return selected;}};
}
