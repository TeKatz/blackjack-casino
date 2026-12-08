import {InvestigatorConnection} from './InvestigationWorkspace';
import {callerChecks,secretOpening,secretScript,isSecretCall,SHIFT_FOUR_BRIEFING_ID,TRACE_MS} from './hotlineShiftFour';
import {useEffect,useRef,useState} from 'react';
import type {Dispatch} from 'react';
import {AUTH_LOAD_MS,EMPLOYEE_NAME,HOTLINE_PASSWORD,SUPERVISOR_NUMBER,activeCase,isSupervisorCall,isFinalCall,isClosingCall,conversationClosing,supervisorConversation,customerLines} from './hotlineStory';
import type {StoryState,StoryAction} from './hotlineStory';
import {local,getIncident} from './hotlineContent';
import {FINAL_LINES,LOST_LINE,finalCaller} from './hotlineDay';
import {caseEvidence} from './hotlineEvidence';
import {LaunchProgress} from './LaunchProgress';
type Props={language:'de'|'en';story:StoryState;dispatch:Dispatch<StoryAction>;onOpenCatalogue?:()=>void;onOpenEvidence?:()=>void;onOpenArchive?:()=>void;onOpenBoard?:()=>void;onOpenMail?:()=>void};
export function HotlinePhone({language,story,dispatch,onOpenCatalogue,onOpenEvidence,onOpenArchive,onOpenBoard,onOpenMail}:Props){
 const de=language==='de';
 const [password,setPassword]=useState(''),[error,setError]=useState(false),[number,setNumber]=useState('');
 const log=useRef<HTMLDivElement>(null);
 const [revealed,setRevealed]=useState('');
 const lineKey=(story.call?.status==='connected'?(story.call.id??story.call.number)+':'+story.call.startedAt +':'+story.dialogStep+':'+story.four.secretAnswers.length+':'+(story.four.investigation?.asked.length??0)+':'+(story.pendingDiagnosis?story.pendingDiagnosis.thanked?'thanks':'submitted':'talk'):'');
 const lineReady=!lineKey||revealed===lineKey;
 useEffect(()=>{
  if(!lineKey)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timer=window.setTimeout(()=>setRevealed(lineKey),reduced?0:280);
  const el=log.current;if(el)el.scrollTo({top:el.scrollHeight,behavior:reduced?'auto':'smooth'});
  return ()=>window.clearTimeout(timer);
 },[lineKey]);
 const [ready,setReady]=useState(()=>story.loginAt!==null&&Date.now()>=story.loginAt+AUTH_LOAD_MS);
 useEffect(()=>{
  if(story.loginAt===null)return;
  const delay=Math.max(0,story.loginAt+AUTH_LOAD_MS-Date.now());
  const timer=window.setTimeout(()=>setReady(true),delay);
  return ()=>window.clearTimeout(timer);
 },[story.loginAt]);
 const login=()=>{if(password!==HOTLINE_PASSWORD){setError(true);return;}setError(false);setPassword('');dispatch({type:'login',password,now:Date.now()});};
 if(story.loginAt===null)return <div className="mh-phone-login mh-content-enter">
  <header><span className="mh-phone-brand">A</span><div><strong>ASTER Hotline</strong><small>Call Management System · 3.2</small></div></header>
  <form onSubmit={e=>{e.preventDefault();login();}}>
   <p>{de?'Bitte melden Sie sich mit Ihren persönlichen Zugangsdaten an.':'Sign in with your assigned credentials.'}</p>
   <label>{de?'Benutzername':'Username'}<input value={EMPLOYEE_NAME} readOnly autoComplete="off"/></label>
   <label>{de?'Passwort':'Password'}<input type="password" autoComplete="off" value={password} onChange={e=>{setPassword(e.target.value);setError(false);}} aria-invalid={error}/></label>
   {error&&<p role="alert" className="mh-phone-error">{de?'Das eingegebene Passwort ist ungültig.':'The password you entered is incorrect.'}</p>}
   <button type="submit">{de?'Anmelden':'Sign in'}</button>
  </form><footer>ASTER INTRANET · {de?'Geschützter Zugang':'Restricted access'}</footer>
 </div>;
 if(!ready)return <div className="mh-app-launch" role="status"><span className="mh-phone-brand">A</span><strong>{de?'Anmeldung erfolgreich':'Authentication successful'}</strong><span>{de?'Telefonzentrale wird initialisiert…':'Initializing call management…'}</span><LaunchProgress duration={AUTH_LOAD_MS}/></div>;
 if(story.day===5)return <InvestigatorConnection language={language} story={story} dispatch={dispatch} onOpenBoard={onOpenBoard} onOpenMail={onOpenMail}/>;
 const call=story.call,customer=activeCase(story),supervisor=isSupervisorCall(story),final=isFinalCall(story),closing=isClosingCall(story);
 const secret=isSecretCall(story),check=customer&&story.day===4&&story.four.archive.stage==='installed'?callerChecks[customer.id]:undefined,investigation=story.four.investigation;
 const lines=final?FINAL_LINES:closing?conversationClosing(story):supervisor?supervisorConversation(story):customerLines(story);
 const tracePending=!!check&&investigation?.traceAt!=null,traceComplete=!!check&&!!investigation?.traced,mismatch=traceComplete&&check?.address!==customer?.address;
 const locationQuestion=de?'Unser System zeigt eine andere Anschlussadresse. Können Sie Ihren aktuellen Standort bestätigen?':'Our system indicates a different connection address. Can you confirm your current location?';
 const pending=story.pendingDiagnosis,diagnosis=getIncident(pending?.id),attachments=caseEvidence(customer?.id),missing=attachments.filter(e=>!story.reviewedEvidence.includes(e.id)).length;
 const dial=()=>{if(number&&!call)dispatch({type:'dial',number,now:Date.now()});};
 return <div className="mh-phone-app mh-content-enter">
  <div className="mh-app-menu">ASTER Hotline {story.four.archive.stage==='installed'?'3.3':'3.2'} <span>{EMPLOYEE_NAME} · ONLINE</span></div>
  <div className="mh-phone-banner"><span className="mh-phone-led"/><div><strong>{de?'Interne Leitung verbunden':'Internal line connected'}</strong><small>{story.day===4&&story.four.archive.stage!=='installed'||story.day===3&&story.setup.stage!=='installed'?(de?'Kundenleitung: Installation ausstehend':'Customer line: installation pending'):story.shiftEnded?(de?'Kundenleitung: Schicht abgeschlossen / Standby':'Customer line: shift closed / standby'):story.orientationDone?(de?'Kundenleitung: Verfügbar':'Customer line: Available'):(de?'Kundenleitung: Einweisung ausstehend':'Customer line: orientation pending')}</small></div><b>OP-017</b></div>
  <div className="mh-phone-workspace">
   <div className="mh-phone-queue"><h3>{de?'Eingehende Anrufe':'Incoming calls'} <span>{story.incoming.length}</span></h3>
    {story.incoming.length===0?<div className="mh-phone-empty">{de?'Keine Anrufe in der Warteschlange.':'No calls in the queue.'}</div>:story.incoming.map(c=><div key={c.id} className="mh-phone-queue-item mh-content-enter"><strong>{c.caller}</strong><small>{c.number}</small><button type="button" disabled={!!call} onClick={()=>dispatch({type:'accept',id:c.id,now:Date.now()})}>{de?'Annehmen':'Accept'}</button></div>)}
    <h3>{de?'Aktive Verbindung':'Active connection'}</h3>
    <div className="mh-phone-call" aria-live="polite">{!call?<>{story.finalLost&&story.day===1?<div className="mh-lost-call mh-content-enter"><strong>{de?'Verbindung unterbrochen':'Connection lost'} · {finalCaller.number}</strong><p>{local(LOST_LINE,language)}</p></div>:<p>{de?'Keine aktive Verbindung.':'No active connection.'}</p>}</>:<>
      <strong>{call.direction==='outgoing'?(de?'Ausgehend':'Outgoing'):(de?'Eingehend':'Incoming')} · {call.number}</strong>
      <p key={call.status} className="mh-content-enter">{call.status==='dialing'?(de?'Verbindung wird aufgebaut…':'Connecting…'):call.status==='unavailable'?(de?'Teilnehmer nicht erreichbar.':'Extension unavailable.'):call.direction==='outgoing'&&call.number===SUPERVISOR_NUMBER?(de?'Supervisor · Verbunden':'Supervisor · Connected'):(call.caller+' · '+(de?'Verbunden':'Connected'))}</p>
      {(supervisor||customer||closing||final||secret)&&<div className="mh-phone-dialog mh-content-enter" key={call.startedAt}>
       <div className="mh-conversation-heading"><small>{supervisor||closing?(de?'Nachtschichtleitung':'Night Supervisor'):final?finalCaller.caller:secret?'Unknown':customer?.caller}</small><small>{final?finalCaller.address:customer?customer.address:''}</small></div>
       <div className="mh-conversation-log" ref={log}>{secret?<><p>{local(secretOpening,language)}</p>{story.four.secretAnswers.map((choice,i)=><div key={i}><p className="mh-operator-message"><small>{EMPLOYEE_NAME}</small>{local(secretScript[i].questions[choice],language)}</p><p className="mh-current-line">{local(secretScript[i].reply,language)}</p></div>)}</>:null}{lines.slice(0,story.dialogStep+1).map((line,i)=><p key={i} className={i===story.dialogStep?'mh-current-line':''}>{local(line,language)}</p>)}{check&&investigation?.asked.map(id=>{const q=check.questions.find(q=>q.id===id);const response=id==='location'?check.clarification:q?.reply;return response?<div key={id}><p className="mh-operator-message"><small>{EMPLOYEE_NAME}</small>{id==='location'?locationQuestion:q?local(q.question,language):''}</p><p className="mh-current-line">{local(response,language)}</p></div>:null;})}{pending&&diagnosis&&<><p className="mh-operator-message mh-content-enter"><small>{EMPLOYEE_NAME}</small>{de?'Ich ordne Ihre Meldung folgendem Eintrag zu: ':'I am referring your report under: '}{diagnosis.id} · {local(diagnosis.name,language)}. {local(diagnosis.procedure,language)}</p>{pending.thanked&&<p className="mh-current-line"><small>{customer?.caller}</small>{de?'Vielen Dank für Ihre Hilfe. Auf Wiederhören.':'Thank you for your help. Goodbye.'}</p>}</>}</div>
       {check&&!pending&&<div className="mh-investigation"><div className="mh-investigation-toolbar"><button type="button" disabled={tracePending||traceComplete} onClick={()=>dispatch({type:'trace',now:Date.now()})}>{de?'Anrufer orten':'Track Caller'}</button><button type="button" onClick={onOpenArchive}>{de?'Archiv öffnen':'Open Archive'}</button></div>{tracePending&&<div className="mh-trace-progress"><LaunchProgress duration={TRACE_MS}/><small>{de?'Anschlussdaten werden abgefragt…':'Resolving connection address…'}</small></div>}{traceComplete&&<div className={'mh-trace-result'+(mismatch?' mh-trace-mismatch':'')}><small>{de?'Ermittelte Anschlussadresse':'Resolved connection address'}</small><strong>{check.address}</strong><small>{mismatch?(de?'Abweichung zur registrierten Adresse':'Registered address mismatch'):(de?'Adresse stimmt überein':'Address matches')}</small>{mismatch&&check.clarification&&<button type="button" disabled={investigation?.asked.includes('location')} onClick={()=>dispatch({type:'ask',id:'location'})}>{de?'Standort bestätigen lassen':'Request location clarification'}</button>}</div>}<div className="mh-question-list">{check.questions.map(q=><button type="button" key={q.id} disabled={investigation?.asked.includes(q.id)} onClick={()=>dispatch({type:'ask',id:q.id})}>{local(q.question,language)}</button>)}</div></div>}{attachments.length>0&&story.receivedEvidence.includes(customer?.id??'')&&<div className="mh-call-evidence"><button type="button" onClick={onOpenEvidence}>▣ {de?'Beweismaterial öffnen':'Open evidence'} ({attachments.length})</button><small>{missing?(de?'Ungeprüfte Dateien: ':'Unreviewed files: ')+missing:(de?'Alle Dateien geprüft':'All files reviewed')}</small></div>}{secret?<div className="mh-question-list">{story.four.secretEndAt!==null?<p className="mh-live-line"><span/> {de?'Leitung aktiv …':'Line active …'}</p>:secretScript[story.four.secretAnswers.length]?.questions.map((q,i)=><button type="button" key={i} disabled={!lineReady} onClick={()=>dispatch({type:'secretAnswer',choice:i,now:Date.now()})}>{local(q,language)}</button>)}</div>:pending?<p className="mh-live-line"><span/> {de?'Gespräch wird beendet …':'Finishing call …'}</p>:final?<p className="mh-live-line"><span/> {de?'Leitung aktiv …':'Line active …'}</p>:customer&&story.dialogStep>=lines.length-1?<button type="button" className="mh-dialog-next" disabled={!lineReady||missing>0||tracePending} onClick={()=>{dispatch({type:'openCatalogue'});onOpenCatalogue?.();}}>{de?'Katalog öffnen':'Open Catalogue'}</button>:<button type="button" className="mh-dialog-next" disabled={!lineReady} onClick={()=>dispatch({type:'advance',now:Date.now()})}>{closing?(story.dialogStep===lines.length-1?(de?'Verstanden. Auf Wiederhören.':'Understood. Goodbye.'):(de?'Weiter':'Continue')):supervisor?(story.dialogStep===0?(de?'Ja, ich höre Sie.':'Yes, I can hear you.'):story.dialogStep===lines.length-1?(de?'Verstanden.':'Understood.'):(de?'Weiter':'Continue')):(de?'Weiter zuhören':'Continue listening')}</button>}
      </div>}
     </>}</div>
   </div>
   <div className="mh-phone-dialer"><h3>{de?'Nummer wählen':'Dial number'}</h3><div className="mh-phone-number"><input type="tel" inputMode="numeric" aria-label={de?'Telefonnummer':'Phone number'} value={number} maxLength={15} disabled={!!call} onChange={e=>setNumber(e.target.value.replace(/\D/g,''))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();dial();}}}/><button type="button" disabled={!number||!!call} aria-label={de?'Letzte Ziffer löschen':'Delete last digit'} onClick={()=>setNumber(n=>n.slice(0,-1))}>⌫</button></div>
    <div className="mh-phone-pad">{['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(key=><button type="button" disabled={!!call} key={key} onClick={()=>setNumber(n=>key==='C'?'':key==='⌫'?n.slice(0,-1):(n+key).slice(0,15))}>{key}</button>)}</div>
    <div className="mh-phone-actions"><button type="button" className="mh-phone-green" disabled={!number||!!call||story.shiftEnded} onClick={dial}>☎ {de?'Anrufen':'Call'}</button><button type="button" className="mh-phone-red" disabled={!call||!!customer||final||closing||call.id==='shift-three-briefing'||call.id===SHIFT_FOUR_BRIEFING_ID||story.four.secretEndAt!==null} onClick={()=>dispatch({type:'hangup'})}>{de?'Auflegen':'Hang up'}</button></div>
   </div>
  </div>
  <div className="mh-app-status">{de?'Interne Telefonanlage · Bereit':'Internal telephone exchange · Ready'}</div>
 </div>;
}
