import {useRef,useState} from 'react';
import {Modal} from './Modal';

// Offline development access gate, not an authentication/security boundary.
const expectedDigest='bede649d3b3ecaf50354dd47c77f3bb67d706dc13a14ae97ce5e33d05858458e';
export async function verifyValleyAccess(value:string):Promise<boolean>{
 if(!/^\d{4}$/.test(value))return false;
 try{
  const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(result),b=>b.toString(16).padStart(2,'0')).join('')===expectedDigest;
 }catch{return false;}
}
export function ValleyAccessPrompt({language,onCancel,onUnlock}:{language:'de'|'en';onCancel:()=>void;onUnlock:()=>void}){
 const de=language==='de',[value,setValue]=useState(''),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 const attempt=useRef(0);
 const cancel=()=>{attempt.current++;onCancel();};
 const submit=async()=>{
  if(busy)return;const id=++attempt.current;setBusy(true);setError(false);
  const ok=await verifyValleyAccess(value);
  if(id!==attempt.current)return;
  if(ok){setValue('');onUnlock();return;}
  setBusy(false);setError(true);setValue('');
 };
 return <Modal className="valley-access-modal" label="Midnight Valley · Under Construction" onClose={cancel}>
  <form className="valley-access-panel" onSubmit={e=>{e.preventDefault();void submit();}}>
   <small>⚒ UNDER CONSTRUCTION</small><h2>Midnight Valley</h2>
   <p>{de?'Dieser Spielmodus befindet sich in Entwicklung. Zum Starten ist das Entwicklerpasswort erforderlich.':'This game is under development. Enter the developer password to launch.'}</p>
   <label>{de?'Entwicklerpasswort':'Developer password'}
    <input data-valley-access-input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={value}
     disabled={busy} onChange={e=>{setValue(e.target.value.replace(/\D/g,'').slice(0,4));setError(false);}} autoFocus aria-invalid={error}/>
   </label>
   {error&&<p role="alert" data-valley-access-error>{de?'Falsches Passwort.':'Incorrect password.'}</p>}
   <div className="valley-access-actions"><button type="button" className="dashboard-link" onClick={cancel}>{de?'Abbrechen':'Cancel'}</button>
    <button data-valley-access-submit className="lobby-gold-button" type="submit" disabled={busy||value.length!==4}>{de?'Starten':'Launch'}</button></div>
  </form>
 </Modal>;
}
