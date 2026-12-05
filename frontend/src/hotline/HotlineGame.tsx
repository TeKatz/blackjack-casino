import {useCallback,useEffect,useState} from 'react';
import {HotlineBoot} from './HotlineBoot';
import {HotlineDesktop} from './HotlineDesktop';
type Language='de'|'en';
export function HotlineGame({language,onBack}:{language:Language;onBack:()=>void}){
 const de=language==='de';
 const [page,setPage]=useState<'menu'|'boot'|'desktop'>('menu');
 const [session,setSession]=useState(0);
 useEffect(()=>{if(page!=='menu')return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onBack();}};window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);},[page,onBack]);
 const start=()=>setPage('boot');
 const completeBoot=useCallback(()=>{setSession(s=>s+1);setPage('desktop');},[]);
 const cancelBoot=useCallback(()=>setPage('menu'),[]);
 return <>
 {session>0&&<HotlineDesktop key={session} language={language} visible={page==='desktop'} onBack={()=>setPage('menu')}/>}
 {page==='boot'&&<HotlineBoot language={language} onComplete={completeBoot} onCancel={cancelBoot}/>}
 {page==='menu'&&<main className="mh-main-menu" aria-label="Midnight Hotline">
  <div className="mh-menu-art" aria-hidden="true"><div className="mh-menu-monitor"><div className="mh-menu-screen"><i/><span>ASTER</span><small>RESPONSE SERVICES</small><b>23:48</b><em>LINE STANDBY</em></div><div className="mh-menu-monitor-led"/></div><div className="mh-menu-phone"><div/><i/><span/></div><div className="mh-menu-desk"/></div>
  <div className="mh-menu-copy"><div className="mh-menu-eyebrow"><span/> ASTER RESPONSE SERVICES / 2004</div><h1>Midnight<span>Hotline</span></h1><p>{de?'Manche Anrufe bleiben besser unbeantwortet.':'Some calls are better left unanswered.'}</p>
   <nav aria-label={de?'Hauptmenü':'Main menu'}>
    <button type="button" onClick={start}><span>01</span>{de?'Neue Schicht':'New shift'}<b>›</b></button>
    <button type="button" disabled={!session} onClick={()=>setPage('desktop')}><span>02</span>{de?'Fortsetzen':'Continue'}<b>›</b></button>
    <button type="button" onClick={onBack}><span>03</span>{de?'Zur Casino-Lobby':'Return to casino'}<b>›</b></button>
   </nav>
   <small className="mh-menu-note">{de?'Desktop-Prototyp · Story folgt':'Desktop prototype · Story coming later'}{session>0&&(de?' · Aktive Schicht im Speicher':' · Active shift in memory')}</small>
  </div><footer><span>INTERNAL OPERATIONS / NIGHT DIVISION</span><span>PROTOTYPE 0.4</span></footer>
 </main>}
 </>;
}
