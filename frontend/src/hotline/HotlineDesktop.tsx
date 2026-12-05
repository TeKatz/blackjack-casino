import {useEffect,useRef,useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import type {LobbyMode} from '../lobby/lobbyBridge';
import {CompanyWallpaper,Inbox,Calculator,Paint} from './HotlinePrograms';
import './hotline.css';

export const HOTLINE_MODE_ID='midnight-hotline';
type Language='de'|'en';
const apps=[
 {id:'phone',de:'Hotline',en:'Hotline',titleDe:'Telefonzentrale',titleEn:'Call center',bodyDe:'Keine Anrufe in der Warteschlange.',bodyEn:'No calls in the queue.'},
 {id:'catalog',de:'Katalog',en:'Catalog',titleDe:'Vorfallkatalog',titleEn:'Incident catalog',bodyDe:'Das Archiv ist noch leer.',bodyEn:'The archive is empty.'},
 {id:'cases',de:'Fallakten',en:'Case files',titleDe:'Fallakten',titleEn:'Case files',bodyDe:'Keine offenen Fälle.',bodyEn:'No open cases.'},
 {id:'mail',de:'Posteingang',en:'Inbox',titleDe:'Interne Post',titleEn:'Internal mail',bodyDe:'Keine neuen Nachrichten.',bodyEn:'No new messages.'},
 {id:'notes',de:'Notizen',en:'Notes',titleDe:'Notizblock',titleEn:'Notepad',bodyDe:'',bodyEn:''},
 {id:'calculator',de:'Rechner',en:'Calculator',titleDe:'ASTER Rechner',titleEn:'ASTER Calculator',bodyDe:'',bodyEn:''},
 {id:'paint',de:'Paint',en:'Paint',titleDe:'ASTER Paint',titleEn:'ASTER Paint',bodyDe:'',bodyEn:''},
 {id:'trash',de:'Papierkorb',en:'Recycle bin',titleDe:'Papierkorb',titleEn:'Recycle bin',bodyDe:'Der Papierkorb ist leer.',bodyEn:'The recycle bin is empty.'},
] as const;
type AppId=typeof apps[number]['id'];
type DeskWindow={id:AppId;x:number;y:number;min:boolean;max:boolean};
export function hotlineLobbyMode(language:Language):LobbyMode{
 return {id:HOTLINE_MODE_ID,title:'Midnight Hotline',category:language==='de'?'Mystery · Prototyp':'Mystery · Prototype',description:language==='de'?'Dein erster Arbeitstag an einer ungewöhnlichen Telefonzentrale.':'Your first day at an unusual call center.',enabled:true,secondary:false};
}
function AppIcon({id}:{id:AppId}){
 return <svg viewBox="0 0 48 48" aria-hidden="true" className="mh-icon-art" stroke="#30455b" strokeWidth="1.5" strokeLinejoin="round">
 {id==='phone'?<><path d="M7 25h34l4 15H3z" fill="#758da8"/><path d="M4 20Q5 6 24 6t20 14l-2 6-11-3v-6H17v6L6 26z" fill="#8fc2d9"/><circle cx="24" cy="31" r="7" fill="#e1edf0"/><circle cx="24" cy="31" r="3" fill="#54768c"/></>:
 id==='catalog'?<><path d="M8 5h31v37H8Q4 42 4 38V10Q4 5 8 5z" fill="#b9d1a0"/><path d="M11 5v37M17 14h16M17 19h12" fill="none"/><circle cx="30" cy="29" r="7" fill="#e6f4f4"/><path d="m35 34 8 8" strokeWidth="4" stroke="#536e79"/></>:
 id==='cases'?<><path d="M3 13h16l4 5h22v24H3z" fill="#c69a43"/><path d="M9 5h27v29H9z" fill="#f3f5e9"/><path d="M15 12h15m-15 5h15m-15 5h11" stroke="#7b90a3"/><path d="m3 22 42-2-6 22H3z" fill="#f4cb70"/></>:
 id==='mail'?<><rect x="4" y="12" width="40" height="28" rx="3" fill="#f3ead4"/><path d="m5 14 19 15 19-15M5 38l14-13m24 13L29 25" fill="none"/><circle cx="36" cy="10" r="8" fill="#92c6e8"/><path d="M32 10h8m-4-4v8" stroke="#fff"/></>:
 id==='notes'?<><path d="M7 4h29l5 6v34H7z" fill="#fff2b0"/><path d="M14 4v40M18 15h17M18 21h17M18 27h17M18 33h12" stroke="#9eaa8e"/><path d="m29 36 11-22 5 3-11 22-7 3z" fill="#e6a650"/></>:
 id==='calculator'?<><rect x="9" y="3" width="30" height="42" rx="4" fill="#a3afbf"/><rect x="13" y="7" width="22" height="11" fill="#d2e6b9"/>{Array.from({length:9},(_,i)=><rect key={i} x={13+i%3*8} y={22+Math.floor(i/3)*7} width="6" height="5" rx="1" fill={i===8?'#dca46c':'#f1f0e5'}/>)}</>:
 id==='paint'?<><path d="M25 5C9 5 2 17 5 29s16 16 24 11c5-3-3-8 1-12s14 1 14-9S35 5 25 5z" fill="#e1c294"/><circle cx="13" cy="17" r="4" fill="#cf6150"/><circle cx="22" cy="12" r="4" fill="#e7ce52"/><circle cx="33" cy="14" r="4" fill="#6ba775"/><circle cx="12" cy="29" r="4" fill="#729ec8"/><path d="m22 38 17-28 4 2-17 28-7 5z" fill="#835b46"/><path d="m39 10 5-6 2 3-3 5z" fill="#e2e8eb"/></>:
 <><path d="m9 13 4 30h22l4-30z" fill="#cedce2"/><ellipse cx="24" cy="13" rx="17" ry="5" fill="#ecf4f7"/><path d="M18 21l2 15m10-15-2 15" stroke="#7595a2"/><path d="m20 6 1-3h6l1 3" fill="#9fb4be"/></>}
 </svg>;
}
export function HotlineTileArt(){return <div className="mh-tile-art" aria-hidden="true"><div className="mh-tile-monitor"><div className="mh-tile-screen"><AppIcon id="phone"/><span>ASTER / 2004</span></div></div></div>}
export function HotlineDesktop({language,onBack}:{language:Language;onBack:()=>void}){
 const de=language==='de', desktop=useRef<HTMLDivElement>(null);
 const [windows,setWindows]=useState<DeskWindow[]>([]);
 const [active,setActive]=useState<AppId|null>(null),[start,setStart]=useState(false),[notes,setNotes]=useState('');
 const drag=useRef<{id:AppId;offsetX:number;offsetY:number}|null>(null);
 const open=(id:AppId)=>{setStart(false);setActive(id);setWindows(old=>{
  const found=old.find(w=>w.id===id);return [...old.filter(w=>w.id!==id),found?{...found,min:false}:{id,x:140+old.length*22,y:42+old.length*22,min:false,max:false}];
 });};
 const focus=(id:AppId)=>{setActive(id);setWindows(old=>{const w=old.find(x=>x.id===id);return w?[...old.filter(x=>x.id!==id),w]:old;});};
 const close=(id:AppId)=>{setWindows(old=>old.filter(w=>w.id!==id));setActive(old=>old===id?null:old);};
 const toggle=(id:AppId,key:'min'|'max')=>{setWindows(old=>old.map(w=>w.id===id?{...w,[key]:!w[key]}:w));if(key==='min')setActive(null);};
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(start)setStart(false);else onBack();}};window.addEventListener('keydown',handler,true);return ()=>window.removeEventListener('keydown',handler,true);},[start,onBack]);
 const begin=(e:ReactPointerEvent<HTMLElement>,w:DeskWindow)=>{
  if(w.max||e.button!==0||(e.target as HTMLElement).closest('button'))return;
  const r=e.currentTarget.parentElement?.getBoundingClientRect();if(!r)return;
  drag.current={id:w.id,offsetX:e.clientX-r.left,offsetY:e.clientY-r.top};e.currentTarget.setPointerCapture(e.pointerId);
 };
 const move=(e:ReactPointerEvent<HTMLElement>)=>{const d=drag.current,r=desktop.current?.getBoundingClientRect();if(!d||!r)return;setWindows(old=>old.map(w=>w.id===d.id?{...w,x:Math.max(0,Math.min(r.width-140,e.clientX-r.left-d.offsetX)),y:Math.max(0,Math.min(r.height-80,e.clientY-r.top-d.offsetY))}:w));};
 const label=(a:typeof apps[number])=>de?a.de:a.en;
 return <main className="mh-desktop" ref={desktop} aria-label="Midnight Hotline">
  <CompanyWallpaper/>
  <div className="mh-icons">{apps.map(a=><button key={a.id} className="mh-shortcut" type="button" onClick={()=>open(a.id)}><AppIcon id={a.id}/><span>{label(a)}</span></button>)}</div>
  {windows.map((w,i)=>{const a=apps.find(x=>x.id===w.id)!;return <section key={w.id} hidden={w.min} className={'mh-window mh-window-'+w.id+(w.max?' mh-max':'')+(active===w.id?' mh-focused':'')} style={{left:w.x,top:w.y,zIndex:10+i}} onPointerDown={()=>focus(w.id)} aria-label={de?a.titleDe:a.titleEn}>
   <header className="mh-titlebar" onPointerDown={e=>begin(e,w)} onPointerMove={move} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}><AppIcon id={w.id}/><strong>{de?a.titleDe:a.titleEn}</strong><button type="button" aria-label={de?'Minimieren':'Minimize'} onClick={()=>toggle(w.id,'min')}>_</button><button type="button" aria-label={de?'Maximieren / Wiederherstellen':'Maximize / Restore'} onClick={()=>toggle(w.id,'max')}>{w.max?'❐':'□'}</button><button type="button" className="mh-close" aria-label={de?'Schließen':'Close'} onClick={()=>close(w.id)}>×</button></header>
   <div className={'mh-window-content'+(['mail','calculator','paint'].includes(w.id)?' mh-program-content':'')}>{w.id==='mail'?<Inbox language={language}/>:w.id==='calculator'?<Calculator language={language}/>:w.id==='paint'?<Paint language={language}/>:w.id==='notes'?<textarea aria-label={de?'Notizen':'Notes'} value={notes} onChange={e=>setNotes(e.target.value)}/>:<><AppIcon id={w.id}/><p>{de?a.bodyDe:a.bodyEn}</p></>}</div><footer className="mh-window-status">{de?'Bereit':'Ready'}</footer>
  </section>})}
  {start&&<aside className="mh-start-menu"><header>ASTER Workstation <small>ASTER Response Services · 2004</small></header>{apps.map(a=><button type="button" key={a.id} onClick={()=>open(a.id)}><AppIcon id={a.id}/>{label(a)}</button>)}<button type="button" className="mh-logoff" onClick={onBack}>{de?'Abmelden – zurück zur Lobby':'Log off – return to lobby'}</button></aside>}
  <footer className="mh-taskbar"><button className="mh-start" type="button" aria-expanded={start} onClick={()=>setStart(x=>!x)}><span aria-hidden="true">✦</span> {de?'Start':'Start'}</button><div className="mh-tasks">{windows.map(w=><button type="button" key={w.id} className={active===w.id&&!w.min?'mh-task-active':''} onClick={()=>{if(active===w.id&&!w.min)toggle(w.id,'min');else open(w.id);}}><AppIcon id={w.id}/>{label(apps.find(a=>a.id===w.id)!)}</button>)}</div><div className="mh-tray"><span title={de?'ASTER Intranet verbunden':'ASTER intranet connected'}>▣</span><time>23:48</time><button type="button" onClick={onBack} title={de?'Zurück zur Lobby':'Return to lobby'} aria-label={de?'Zurück zur Lobby':'Return to lobby'}>⏻</button></div></footer>
 </main>;
}
