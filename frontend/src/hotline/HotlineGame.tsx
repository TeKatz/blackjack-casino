import {useCallback,useEffect,useState} from 'react';
import {HotlineBoot} from './HotlineBoot';
import {HotlineDesktop} from './HotlineDesktop';
import {freshDesktop,listSaves,readSave,restoreDesktop} from './hotlineSave';
import type {DesktopSnapshot,SlotId} from './hotlineSave';
type Language='de'|'en';
type Session={slot:SlotId;initial:DesktopSnapshot};
export function HotlineGame({language,onBack}:{language:Language;onBack:()=>void}){
 const de=language==='de';
 const [page,setPage]=useState<'menu'|'boot'|'desktop'>('menu');
 const [session,setSession]=useState<Session|null>(null),[pending,setPending]=useState<SlotId|null>(null);
 const [saves,setSaves]=useState(()=>listSaves());
 const [panel,setPanel]=useState<'main'|'new'|'load'>('main'),[overwrite,setOverwrite]=useState<SlotId|null>(null);
 const latest=[...saves].filter(x=>x.save!==null).sort((a,b)=>b.save!.savedAt-a.save!.savedAt)[0];
 const refresh=()=>setSaves(listSaves());
 const backToMenu=()=>{refresh();setSession(null);setPanel('main');setPage('menu');};
 useEffect(()=>{if(page!=='menu')return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(overwrite!==null)setOverwrite(null);else if(panel!=='main')setPanel('main');else onBack();}};window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);},[page,panel,overwrite,onBack]);
 const start=(slot:SlotId)=>{setPending(slot);setOverwrite(null);setPage('boot');};
 const completeBoot=useCallback(()=>{if(pending!==null){setSession({slot:pending,initial:freshDesktop()});setPage('desktop');}},[pending]);
 const cancelBoot=useCallback(()=>{setPending(null);setPage('menu');},[]);
 const load=(slot:SlotId)=>{const saved=readSave(slot);if(!saved){refresh();return;}setSession({slot,initial:restoreDesktop(saved)});setPage('desktop');};
 return <>
 {page==='desktop'&&session&&<HotlineDesktop key={session.slot} slot={session.slot} initial={session.initial} language={language} onBack={backToMenu}/>}
 {page==='boot'&&<HotlineBoot language={language} onComplete={completeBoot} onCancel={cancelBoot}/>}
 {page==='menu'&&<main className="mh-main-menu" aria-label="Midnight Hotline">
  <div className="mh-menu-art" aria-hidden="true"><div className="mh-menu-monitor"><div className="mh-menu-screen"><i/><span>ASTER</span><small>RESPONSE SERVICES</small><b>23:48</b><em>LINE STANDBY</em></div><div className="mh-menu-monitor-led"/></div><div className="mh-menu-phone"><div/><i/><span/></div><div className="mh-menu-desk"/></div>
  <div className="mh-menu-copy"><div className="mh-menu-eyebrow"><span/> ASTER RESPONSE SERVICES / 2004</div><h1>Midnight<span>Hotline</span></h1><p>{de?'Manche Anrufe bleiben besser unbeantwortet.':'Some calls are better left unanswered.'}</p>
   {panel==='main'?<nav key="main" className="mh-menu-panel" aria-label={de?'Hauptmenü':'Main menu'}>
    <button type="button" onClick={()=>{refresh();setPanel('new');}}><span>01</span>{de?'Neue Schicht':'New shift'}<b>›</b></button>
    <button type="button" disabled={!latest} onClick={()=>latest&&load(latest.slot)}><span>02</span>{de?'Fortsetzen':'Continue'}<b>›</b></button>
    <button type="button" onClick={()=>{refresh();setPanel('load');}}><span>03</span>{de?'Spielstände':'Saved games'}<b>›</b></button>
    <button type="button" onClick={onBack}><span>04</span>{de?'Zur Casino-Lobby':'Return to casino'}<b>›</b></button>
   </nav>:<div key={panel} className="mh-menu-panel mh-slot-panel"><h2>{panel==='new'?(de?'Neue Schicht – Speicherplatz':'New shift – save slot'):(de?'Spielstand laden':'Load saved game')}</h2>
   {saves.map(({slot,save})=><button type="button" key={slot} className="mh-slot" disabled={panel==='load'&&!save} onClick={()=>panel==='load'?load(slot):save?setOverwrite(slot):start(slot)}><span className="mh-slot-number">0{slot}</span><span><strong>{de?'Speicherplatz':'Slot'} {slot} · {save?(de?'Nachtschicht 01':'Night shift 01'):(de?'Leer':'Empty')}</strong><small>{save?(de?'Fälle: ':'Cases: ')+save.desktop.story.records.length+' · '+(save.desktop.story.orientationDone?(de?'Kundenleitung aktiv':'Customer line active'):(de?'Einweisung':'Orientation')):(de?'Keine gespeicherte Schicht':'No saved shift')}</small>{save&&<small>{new Date(save.savedAt).toLocaleString(de?'de-DE':'en-GB')}</small>}</span><b>›</b></button>)}
   {overwrite!==null&&<div className="mh-slot-confirm" role="alert"><p>{de?'Speicherplatz '+overwrite+' überschreiben? Der bisherige Spielstand geht verloren.':'Overwrite slot '+overwrite+'? The existing save will be lost.'}</p><button type="button" onClick={()=>start(overwrite)}>{de?'Überschreiben':'Overwrite'}</button><button type="button" onClick={()=>setOverwrite(null)}>{de?'Abbrechen':'Cancel'}</button></div>}
   <button type="button" className="mh-slot-back" onClick={()=>{setOverwrite(null);setPanel('main');}}>← {de?'Zurück':'Back'}</button></div>}
   <small className="mh-menu-note">{de?'Erste Nachtschicht · Automatische Speicherung':'First night shift · Autosave'}</small>
  </div><footer><span>INTERNAL OPERATIONS / NIGHT DIVISION</span><span>PROTOTYPE 0.7</span></footer>
 </main>}
 </>;
}
