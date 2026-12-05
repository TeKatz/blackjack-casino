import {useEffect,useState} from 'react';
import {BOOT_DURATION,bootStages,bootStageAt} from './hotlineTiming';
export function HotlineBoot({language,onComplete,onCancel}:{language:'de'|'en';onComplete:()=>void;onCancel:()=>void}){
 const de=language==='de';
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{
  const timers=bootStages.slice(1).map(stage=>window.setTimeout(()=>setElapsed(stage.at),stage.at));
  const complete=window.setTimeout(onComplete,BOOT_DURATION);
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onCancel();}};
  window.addEventListener('keydown',key,true);
  return ()=>{timers.forEach(timer=>window.clearTimeout(timer));window.clearTimeout(complete);window.removeEventListener('keydown',key,true);};
 },[onComplete,onCancel]);
 const stage=bootStageAt(elapsed);
 return <main className="mh-boot" aria-label={de?'Systemstart':'System startup'}>
  <header><span>ASTER SYSTEMS / WORKSTATION 2004</span><span>BUILD 4.12.08</span></header>
  <div className="mh-boot-center">
   <svg className="mh-boot-mark" viewBox="0 0 140 130" aria-hidden="true"><path d="M0 125 70 0l70 125h-32L70 54 32 125z" fill="#d2e0e6"/><path d="m38 94 32-19 32 19-32 19z" fill="#92d3bc"/><circle cx="70" cy="38" r="5" fill="#fff"/></svg>
   <div className="mh-boot-brand">ASTER <span>Workstation</span></div><div className="mh-boot-edition">2004 <span>•</span> CORPORATE EDITION</div>
   <div className="mh-boot-track" role="progressbar" aria-label={de?'System wird geladen':'System loading'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={stage.progress}><i style={{width:stage.progress+'%'}}/></div>
   <div className="mh-boot-status" role="status">{de?stage.de:stage.en}</div>
   <div className="mh-boot-log" aria-hidden="true">{bootStages.filter(s=>s.at<elapsed).slice(-3).map(s=><div key={s.at}><span>OK</span> {de?s.de:s.en}</div>)}</div>
  </div>
  <footer><span>ASTER RESPONSE SERVICES © 2004</span><button type="button" onClick={onCancel}>{de?'ESC · Abbrechen':'ESC · Cancel'}</button></footer>
 </main>;
}
