import {useEffect,useState} from 'react';
export function ShiftTransition({language,onComplete,day=2}:{language:'de'|'en';onComplete:()=>void;day?:1|2|3|4|5}){
 const de=language==='de',[phase,setPhase]=useState(0);
 useEffect(()=>{const timers=[window.setTimeout(()=>setPhase(1),2000),window.setTimeout(()=>setPhase(2),4200),window.setTimeout(onComplete,7900)];return()=>timers.forEach(t=>window.clearTimeout(t));},[onComplete]);
 return <main className="mh-shift-transition" aria-label={de?'Schichtwechsel':'Shift transition'}>{phase===0?<div key="logout" className="mh-shift-card"><small>ASTER WORKSTATION 2004</small><span className="mh-power-glyph">⏻</span><p>{de?'Benutzersitzung wird beendet …':'Signing out …'}</p></div>:phase===1?null:<div key={day} className="mh-shift-card"><small>{de?'0'+(day+3)+'. OKTOBER 2004':'0'+(day+3)+' OCTOBER 2004'}</small><h1>{(de?'Tag 0':'Day 0')+day}</h1><p>{de?'Nachtschicht · 23:00':'Night shift · 23:00'}</p></div>}</main>;
}
export function WorkstationLogin({language,onLogin}:{language:'de'|'en';onLogin:()=>void}){
 const de=language==='de';
 return <main className="mh-workstation-login"><div className="mh-ws-header">ASTER Workstation <small>2004</small></div><div className="mh-ws-account"><div className="mh-ws-avatar">A</div><div><h2>Alex Morgan</h2><p>{de?'Autorisierter Mitarbeiter':'Authorized employee'}</p><button type="button" onClick={onLogin}>{de?'Anmelden':'Sign in'} ›</button></div></div><footer>ASTER RESPONSE SERVICES · {de?'Interner Arbeitsplatz':'Internal workstation'}</footer></main>;
}
