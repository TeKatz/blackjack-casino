import {useCallback,useEffect,useState} from 'react';
import {HotlineBoot} from './HotlineBoot';
import {HotlineDesktop} from './HotlineDesktop';
import {ShiftTransition,WorkstationLogin} from './HotlineShiftTransition';
import {freshDesktop,listSaves,readSave,restoreDesktop,writeSave} from './hotlineSave';
import type {DesktopSnapshot,SlotId} from './hotlineSave';
type Language='de'|'en';
type Session={slot:SlotId;initial:DesktopSnapshot};
export function HotlineGame({language,onBack}:{language:Language;onBack:()=>void}){
 const de=language==='de';
 const [page,setPage]=useState<'menu'|'boot'|'desktop'|'transition'|'dayBoot'|'dayLogin'>('menu');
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
 const nextDay=useCallback((snapshot:DesktopSnapshot)=>{setSession(current=>current?{slot:current.slot,initial:snapshot}:current);setPage('transition');},[]);
 const completeTransition=useCallback(()=>setPage('dayBoot'),[]);
 const completeDayBoot=useCallback(()=>setPage('dayLogin'),[]);
 // The previous desktop flushes on unmount. Commit the new-day checkpoint after that cleanup.
 useEffect(()=>{if(page==='transition'&&session)writeSave(session.slot,session.initial);},[page,session]);
 const enterDay=()=>{if(session){const checkpoint=readSave(session.slot);const initial=checkpoint&&checkpoint.desktop.story.day===session.initial.story.day?restoreDesktop(checkpoint):session.initial;setSession({...session,initial});writeSave(session.slot,initial);setPage('desktop');}};
 const load=(slot:SlotId)=>{const saved=readSave(slot);if(!saved){refresh();return;}const initial=restoreDesktop(saved);setSession({slot,initial});setPage(initial.story.day>=2&&initial.story.loginAt===null?'dayLogin':'desktop');};
 return <>
 {page==='desktop'&&session&&<HotlineDesktop key={session.slot+':'+session.initial.story.day} onNextDay={nextDay} slot={session.slot} initial={session.initial} language={language} onBack={backToMenu}/>}
 {page==='transition'&&<ShiftTransition day={session?.initial.story.day??2} language={language} onComplete={completeTransition}/>}
 {page==='dayBoot'&&<HotlineBoot language={language} onComplete={completeDayBoot} onCancel={backToMenu}/>}
 {page==='dayLogin'&&session&&<WorkstationLogin language={language} onLogin={enterDay}/>}
 {page==='boot'&&<HotlineBoot language={language} onComplete={completeBoot} onCancel={cancelBoot}/>}
 {page==='menu'&&<main className="mh-main-menu" aria-label="ASTER: Night Shift">
  <div className="mh-menu-art" aria-hidden="true"><div className="mh-menu-monitor"><div className="mh-menu-screen"><i/><span>ASTER</span><small>RESPONSE SERVICES</small><b>23:48</b><em>LINE STANDBY</em></div><div className="mh-menu-monitor-led"/></div><div className="mh-menu-phone"><div/><i/><span/></div><div className="mh-menu-desk"/></div>
  <div className="mh-menu-copy"><div className="mh-menu-eyebrow"><span/> ASTER RESPONSE SERVICES / 2004</div><h1>ASTER: <span>Night Shift</span></h1><p>{de?'Manche Anrufe bleiben besser unbeantwortet.':'Some calls are better left unanswered.'}</p>
   {panel==='main'?<nav key="main" className="mh-menu-panel" aria-label={de?'Hauptmenü':'Main menu'}>
    <button type="button" onClick={()=>{refresh();setPanel('new');}}><span>01</span>{de?'Neue Schicht':'New shift'}<b>›</b></button>
    <button type="button" disabled={!latest} onClick={()=>latest&&load(latest.slot)}><span>02</span>{de?'Fortsetzen':'Continue'}<b>›</b></button>
    <button type="button" onClick={()=>{refresh();setPanel('load');}}><span>03</span>{de?'Spielstände':'Saved games'}<b>›</b></button>
    <button type="button" onClick={onBack}><span>04</span>{de?'Zur Casino-Lobby':'Return to casino'}<b>›</b></button>
   </nav>:<div key={panel} className="mh-menu-panel mh-slot-panel"><h2>{panel==='new'?(de?'Neue Schicht – Speicherplatz':'New shift – save slot'):(de?'Spielstand laden':'Load saved game')}</h2>
   {saves.map(({slot,save})=><button type="button" key={slot} className="mh-slot" disabled={panel==='load'&&!save} onClick={()=>panel==='load'?load(slot):save?setOverwrite(slot):start(slot)}><span className="mh-slot-number">0{slot}</span><span><strong>{de?'Speicherplatz':'Slot'} {slot} · {save?((de?'Nachtschicht 0':'Night shift 0')+save.desktop.story.day):(de?'Leer':'Empty')}</strong><small>{save?(de?'Fälle: ':'Cases: ')+save.desktop.story.records.length+' · '+(save.desktop.story.day===5?(save.desktop.story.shiftEnded?(de?'Ermittlungen abgeschlossen':'Investigation complete'):(de?'Ermittlungsunterstützung':'Investigation support')):save.desktop.story.orientationDone?(save.desktop.story.day===3?(save.desktop.story.setup.stage==='installed'?(de?'Analyse verfügbar':'Analysis available'):(de?'Software-Einweisung':'Software briefing')):save.desktop.story.day===2?(de?'Erweiterte Freigabe':'Expanded clearance'):(de?'Kundenleitung aktiv':'Customer line active')):(de?'Einweisung':'Orientation')):(de?'Keine gespeicherte Schicht':'No saved shift')}</small>{save&&<small>{new Date(save.savedAt).toLocaleString(de?'de-DE':'en-GB')}</small>}</span><b>›</b></button>)}
   {overwrite!==null&&<div className="mh-slot-confirm" role="alert"><p>{de?'Speicherplatz '+overwrite+' überschreiben? Der bisherige Spielstand geht verloren.':'Overwrite slot '+overwrite+'? The existing save will be lost.'}</p><button type="button" onClick={()=>start(overwrite)}>{de?'Überschreiben':'Overwrite'}</button><button type="button" onClick={()=>setOverwrite(null)}>{de?'Abbrechen':'Cancel'}</button></div>}
   <button type="button" className="mh-slot-back" onClick={()=>{setOverwrite(null);setPanel('main');}}>← {de?'Zurück':'Back'}</button></div>}
   <small className="mh-menu-note">{de?'Nachtschichten 01–05 · Automatische Speicherung':'Night shifts 01–05 · Autosave'}</small>
  </div><footer><span>INTERNAL OPERATIONS / NIGHT DIVISION</span><span>PROTOTYPE 0.14</span></footer>
 </main>}
 </>;
}
