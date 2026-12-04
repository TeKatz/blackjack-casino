import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {frameCanvas,type Workspace} from './valleyAssets';
import {makeDefaultAsset} from './valleyWorld';
import {portraitSlot,type DialogueView} from './valleyDialogue';
type Action='dialogue-next'|'dialogue-choice'|'dialogue-leave';
const portraits=new Map<string,ReturnType<typeof makeDefaultAsset>>();
function Portrait({dialogue,workspace}:{dialogue:DialogueView;workspace:Workspace}){
 const ref=useRef<HTMLCanvasElement>(null);
 useLayoutEffect(()=>{
  const slot=portraitSlot(dialogue);
  let art=workspace.assets.find(a=>a.id===slot)??workspace.assets.find(a=>a.id===dialogue.speaker.portrait);
  if(!art){art=portraits.get(slot);if(!art){art=makeDefaultAsset(slot);portraits.set(slot,art);}}
  const el=ref.current,c=el?.getContext('2d');if(!el||!c)return;
  el.width=art.w;el.height=art.h;c.imageSmoothingEnabled=false;c.clearRect(0,0,art.w,art.h);c.drawImage(frameCanvas(art,0),0,0);
 },[dialogue.speaker.portrait,dialogue.emotion,workspace]);
 return <canvas className="valley-dialogue-portrait" ref={ref} aria-hidden="true"/>;
}
export function ValleyDialoguePanel({dialogue,language,motion,workspace,pending,error,onAction,onReload,onBack,notice}:{dialogue:DialogueView;language:'de'|'en';motion:boolean;workspace:Workspace;pending:boolean;error:string;onAction:(action:Action,item?:string)=>boolean;onReload:()=>void;onBack:()=>void;notice?:string}){
 const tr=(en:string,de:string)=>language==='de'?de:en;
 const key=dialogue.scene+':'+dialogue.node+':'+language,text=dialogue.text[language],letters=Array.from(text);
 const animate=motion&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const [reveal,setReveal]=useState({key,count:animate?0:letters.length});
 const count=reveal.key===key?reveal.count:0,complete=!animate||count>=letters.length;
 const root=useRef<HTMLDivElement>(null),line=useRef<HTMLDivElement>(null),blocked=useRef(false);
 useLayoutEffect(()=>{setReveal({key,count:animate?0:letters.length});blocked.current=false;if(line.current)line.current.scrollTop=0;root.current?.focus();},[key,animate]);
 useEffect(()=>{root.current?.focus();},[]);
 useEffect(()=>{
  if(!animate||complete)return;
  const timer=window.setInterval(()=>setReveal(v=>v.key===key?{key,count:Math.min(letters.length,v.count+2)}:v),32);
  return()=>window.clearInterval(timer);
 },[key,animate,complete,letters.length]);
 useEffect(()=>{if(!pending)blocked.current=false;},[pending]);
 const revealAll=()=>setReveal({key,count:letters.length});
 const submit=(action:Action,item?:string)=>{if(pending||error||blocked.current)return;blocked.current=true;if(!onAction(action,item))blocked.current=false;};
 function advance(){if(!complete){revealAll();return;}if(dialogue.canContinue)submit('dialogue-next');}
 return <div className="valley-dialogue-shade" onPointerDown={e=>e.stopPropagation()}>
  <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={tr('Conversation','Gespräch')+' · '+dialogue.speaker.name[language]} className="valley-dialogue-panel" data-valley-dialogue={dialogue.scene} data-valley-dialogue-node={dialogue.node}
   onKeyDown={e=>{
    if(e.key==='Tab'){const buttons=Array.from(root.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]);if(buttons.length){const index=buttons.indexOf(document.activeElement as HTMLButtonElement);if(index===-1||!e.shiftKey&&index===buttons.length-1||e.shiftKey&&index===0){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}}return;}
    e.stopPropagation();
    if(e.repeat){e.preventDefault();return;}
    if(e.key==='Escape'){e.preventDefault();submit('dialogue-leave');}
    else if((e.key==='Enter'||e.key===' ')&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();advance();}
    else if(/^[1-4]$/.test(e.key)&&complete){const c=dialogue.choices[Number(e.key)-1];if(c){e.preventDefault();submit('dialogue-choice',c.id);}}
   }}>
   <div className="valley-dialogue-top"><small>{tr('Conversation · time paused','Gespräch · Zeit pausiert')}</small><button data-valley-dialogue-save onClick={onBack} disabled={pending}>{tr('Save & lobby','Speichern & Lobby')}</button><button data-valley-dialogue-leave onClick={()=>submit('dialogue-leave')} disabled={pending||!!error}>{tr('Leave conversation','Gespräch verlassen')}</button></div>
   <div className="valley-dialogue-body">
    <div className="valley-dialogue-face"><Portrait dialogue={dialogue} workspace={workspace}/><strong data-valley-speaker>{dialogue.speaker.name[language]}</strong></div>
    <div className="valley-dialogue-line" ref={line} onClick={revealAll} ><span className="valley-dialogue-sr">{text}</span>
     <span aria-hidden="true">{complete?text:letters.slice(0,count).join('')}<span className="valley-dialogue-unrevealed">{complete?'':letters.slice(count).join('')}</span></span>
    </div>
   </div>
   <div className="valley-dialogue-actions">
    {Array.from({length:4},(_,i)=>{const c=dialogue.choices[i];return <button key={i} className={'valley-dialogue-choice'+(!c||!complete?' valley-dialogue-hidden':'')} data-valley-choice={c?.id} aria-hidden={!c||!complete} disabled={!c||!complete||pending||!!error} tabIndex={!c||!complete?-1:0} onClick={()=>c&&submit('dialogue-choice',c.id)}>{c&&<><span>{i+1}</span> {c.text[language]}</>}</button>;})}
   </div>
   <div className="valley-dialogue-bottom"><small role="status">{error||notice|| (pending?tr('Saving…','Speichere…'):complete?tr('Take your time.','Lass dir Zeit.'):tr('Click the text or press Enter to reveal.','Klicke den Text an oder drücke Enter zum Aufdecken.'))}</small>
    {error?<button onClick={onReload}>{tr('Reload saved game','Spielstand neu laden')}</button>:<button data-valley-dialogue-next disabled={pending||complete&&!dialogue.canContinue} onClick={advance}>{!complete?tr('Show text','Text anzeigen'):dialogue.ends?tr('Finish','Beenden'):tr('Continue','Weiter')}</button>}
   </div>
  </div>
 </div>;
}
