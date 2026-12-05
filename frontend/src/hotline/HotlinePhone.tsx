import {useEffect,useState} from 'react';
import type {Dispatch} from 'react';
import {AUTH_LOAD_MS,EMPLOYEE_NAME,HOTLINE_PASSWORD,SUPERVISOR_NUMBER} from './hotlineStory';
import type {StoryState,StoryAction} from './hotlineStory';
type Props={language:'de'|'en';story:StoryState;dispatch:Dispatch<StoryAction>};
export function HotlinePhone({language,story,dispatch}:Props){
 const de=language==='de';
 const [password,setPassword]=useState(''),[error,setError]=useState(false),[number,setNumber]=useState('');
 const [ready,setReady]=useState(()=>story.loginAt!==null&&Date.now()>=story.loginAt+AUTH_LOAD_MS);
 useEffect(()=>{
  if(story.loginAt===null)return;
  const delay=Math.max(0,story.loginAt+AUTH_LOAD_MS-Date.now());
  const timer=window.setTimeout(()=>setReady(true),delay);
  return ()=>window.clearTimeout(timer);
 },[story.loginAt]);
 const login=()=>{if(password!==HOTLINE_PASSWORD){setError(true);return;}setError(false);setPassword('');dispatch({type:'login',password,now:Date.now()});};
 if(story.loginAt===null)return <div className="mh-phone-login">
  <header><span className="mh-phone-brand">A</span><div><strong>ASTER Hotline</strong><small>Call Management System · 3.2</small></div></header>
  <form onSubmit={e=>{e.preventDefault();login();}}>
   <p>{de?'Bitte melden Sie sich mit Ihren persönlichen Zugangsdaten an.':'Sign in with your assigned credentials.'}</p>
   <label>{de?'Benutzername':'Username'}<input value={EMPLOYEE_NAME} readOnly autoComplete="off"/></label>
   <label>{de?'Passwort':'Password'}<input type="password" autoComplete="off" value={password} onChange={e=>{setPassword(e.target.value);setError(false);}} aria-invalid={error}/></label>
   {error&&<p role="alert" className="mh-phone-error">{de?'Das eingegebene Passwort ist ungültig.':'The password you entered is incorrect.'}</p>}
   <button type="submit">{de?'Anmelden':'Sign in'}</button>
  </form><footer>ASTER INTRANET · {de?'Geschützter Zugang':'Restricted access'}</footer>
 </div>;
 if(!ready)return <div className="mh-app-launch" role="status"><span className="mh-phone-brand">A</span><strong>{de?'Anmeldung erfolgreich':'Authentication successful'}</strong><span>{de?'Telefonzentrale wird initialisiert…':'Initializing call management…'}</span><div className="mh-launch-track"><i style={{animationDuration:AUTH_LOAD_MS+'ms'}}/></div></div>;
 const call=story.call;
 const dial=()=>{if(number&&!call)dispatch({type:'dial',number,now:Date.now()});};
 return <div className="mh-phone-app">
  <div className="mh-app-menu">ASTER Hotline 3.2 <span>{EMPLOYEE_NAME} · ONLINE</span></div>
  <div className="mh-phone-banner"><span className="mh-phone-led"/><div><strong>{de?'Interne Leitung verbunden':'Internal line connected'}</strong><small>{de?'Kundenleitung: Einweisung ausstehend':'Customer line: orientation pending'}</small></div><b>OP-017</b></div>
  <div className="mh-phone-workspace">
   <div className="mh-phone-queue"><h3>{de?'Eingehende Anrufe':'Incoming calls'} <span>{story.incoming.length}</span></h3>
    {story.incoming.length===0?<div className="mh-phone-empty">{de?'Keine Anrufe in der Warteschlange.':'No calls in the queue.'}</div>:story.incoming.map(c=><div key={c.id} className="mh-phone-queue-item"><strong>{c.caller}</strong><small>{c.number}</small><button type="button" disabled={!!call} onClick={()=>dispatch({type:'accept',id:c.id,now:Date.now()})}>{de?'Annehmen':'Accept'}</button></div>)}
    <h3>{de?'Aktive Verbindung':'Active connection'}</h3>
    <div className="mh-phone-call" role="status">{!call?<p>{de?'Keine aktive Verbindung.':'No active connection.'}</p>:<>
      <strong>{call.direction==='outgoing'?(de?'Ausgehend':'Outgoing'):(de?'Eingehend':'Incoming')} · {call.number}</strong>
      <p>{call.status==='dialing'?(de?'Verbindung wird aufgebaut…':'Connecting…'):call.status==='unavailable'?(de?'Teilnehmer nicht erreichbar.':'Extension unavailable.'):call.direction==='outgoing'&&call.number===SUPERVISOR_NUMBER?(de?'Supervisor · Verbunden':'Supervisor · Connected'):(call.caller+' · '+(de?'Verbunden':'Connected'))}</p>
      {call.status==='connected'&&call.direction==='outgoing'&&call.number===SUPERVISOR_NUMBER&&<div className="mh-phone-dialog"><small>{de?'Nachtschichtleitung':'Night Supervisor'}</small><p>{de?'Guten Abend, Morgan. Schön, dass Sie sich melden. Können Sie mich hören?':'Good evening, Morgan. Glad you called. Can you hear me?'}</p></div>}
     </>}</div>
   </div>
   <div className="mh-phone-dialer"><h3>{de?'Nummer wählen':'Dial number'}</h3><div className="mh-phone-number"><input type="tel" inputMode="numeric" aria-label={de?'Telefonnummer':'Phone number'} value={number} maxLength={15} disabled={!!call} onChange={e=>setNumber(e.target.value.replace(/\D/g,''))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();dial();}}}/><button type="button" disabled={!number||!!call} aria-label={de?'Letzte Ziffer löschen':'Delete last digit'} onClick={()=>setNumber(n=>n.slice(0,-1))}>⌫</button></div>
    <div className="mh-phone-pad">{['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(key=><button type="button" disabled={!!call} key={key} onClick={()=>setNumber(n=>key==='C'?'':key==='⌫'?n.slice(0,-1):(n+key).slice(0,15))}>{key}</button>)}</div>
    <div className="mh-phone-actions"><button type="button" className="mh-phone-green" disabled={!number||!!call} onClick={dial}>☎ {de?'Anrufen':'Call'}</button><button type="button" className="mh-phone-red" disabled={!call} onClick={()=>dispatch({type:'hangup'})}>{de?'Auflegen':'Hang up'}</button></div>
   </div>
  </div>
  <div className="mh-app-status">{de?'Interne Telefonanlage · Bereit':'Internal telephone exchange · Ready'}</div>
 </div>;
}
