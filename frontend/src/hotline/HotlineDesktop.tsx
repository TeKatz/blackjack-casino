import type {ClueSearch} from './investigationRegistry';
import {investigationAppAvailable} from './investigationBriefing';
import {InvestigationRegisters} from './InvestigationRegisters';
import type {RegisterTarget} from './InvestigationRegisters';
import {InvestigationBoard} from './InvestigationWorkspace';
import {IncidentArchive} from './HotlineArchiveApp';
import {ARCHIVE_INSTALLER,CLUE_ID} from './hotlineShiftFour';
import {useEffect,useLayoutEffect,useReducer,useRef,useState} from 'react';
import {HotlinePhone} from './HotlinePhone';
import {initialStory,storyReducer,unreadMail,nextStoryDeadline} from './hotlineStory';
import type {PointerEvent as ReactPointerEvent} from 'react';
import type {LobbyMode} from '../lobby/lobbyBridge';
import {CompanyWallpaper,Inbox,Calculator,Paint} from './HotlinePrograms';
import {fitWindow,moveWindow,resizeWindow,windowSize,resizeEdges} from './windowGeometry';
import type {WindowRect,Workspace,ResizeEdge} from './windowGeometry';
import {appLaunchDelay,appLaunchText,showsLaunchBar} from './hotlineTiming';
import {IncidentCatalogue,CaseFiles,NewsBrowser} from './HotlineCaseApps';
import {usePhoneRing} from './usePhoneRing';
import {freshDesktop,writeSave,createPicture,movePicture,trashPicture,prepareNextDay,restartShiftFive} from './hotlineSave';
import type {DesktopSnapshot,SavedWindow,SlotId,Stroke,PaintFile} from './hotlineSave';
import {PaintFileArt,RecycleBin} from './HotlineFiles';
import {EvidenceAnalysis,EvidenceSetup} from './HotlineEvidenceApp';
import {INSTALLER_NAME} from './hotlineEvidence';
import {LaunchProgress} from './LaunchProgress';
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
 {id:'news',de:'Nachrichten',en:'News',titleDe:'ASTER News',titleEn:'ASTER News',bodyDe:'',bodyEn:''},
 {id:'trash',de:'Papierkorb',en:'Recycle bin',titleDe:'Papierkorb',titleEn:'Recycle bin',bodyDe:'Der Papierkorb ist leer.',bodyEn:'The recycle bin is empty.'},
 {id:'setup',de:INSTALLER_NAME,en:INSTALLER_NAME,titleDe:'ASTER Setup',titleEn:'ASTER Setup',bodyDe:'',bodyEn:''},
 {id:'evidence',de:'Evidence Analysis',en:'Evidence Analysis',titleDe:'ASTER Evidence Analysis',titleEn:'ASTER Evidence Analysis',bodyDe:'',bodyEn:''},
 {id:'archiveSetup',de:ARCHIVE_INSTALLER,en:ARCHIVE_INSTALLER,titleDe:'ASTER Archive Setup',titleEn:'ASTER Archive Setup',bodyDe:'',bodyEn:''},
 {id:'persons',de:'Personenregister',en:'Criminal Records',titleDe:'ASTER Criminal Records',titleEn:'ASTER Criminal Records',bodyDe:'',bodyEn:''},
 {id:'vehicles',de:'Fahrzeugregister',en:'Vehicle Records',titleDe:'ASTER Vehicle Records',titleEn:'ASTER Vehicle Records',bodyDe:'',bodyEn:''},
 {id:'investigation',de:'Investigation Board',en:'Investigation Board',titleDe:'ASTER Investigation Workspace',titleEn:'ASTER Investigation Workspace',bodyDe:'',bodyEn:''},
 {id:'archive',de:'Vorfallarchiv',en:'Incident Archive',titleDe:'ASTER Incident Archive',titleEn:'ASTER Incident Archive',bodyDe:'',bodyEn:''},
] as const;
type AppId=typeof apps[number]['id'];
type DeskWindow=SavedWindow&{loading:boolean};
type Gesture={id:AppId;pointerId:number;edge:ResizeEdge|'move';rect:WindowRect;startX:number;startY:number};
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
 (id==='setup'||id==='archiveSetup')?<><path d="M7 5h24l10 10v28H7z" fill="#d5e0ed"/><path d="M31 5v10h10" fill="none"/><rect x="12" y="22" width="24" height="14" rx="2" fill="#527eae"/><path d="m18 29 6 4 7-8" fill="none" stroke="#fff" strokeWidth="3"/></>:
 id==='persons'?<><rect x="5" y="7" width="38" height="34" rx="2" fill="#d6e0e9"/><circle cx="15" cy="19" r="5" fill="#7896ad"/><path d="M8 32q7-13 14 0M26 16h12m-12 6h12m-12 6h9" fill="none" strokeWidth="3"/></>:
 id==='vehicles'?<><path d="M5 24l5-12h28l5 12v13H5z" fill="#92a6b0"/><path d="M13 15h22l4 9H9z" fill="#ddebf1"/><circle cx="12" cy="37" r="4"/><circle cx="36" cy="37" r="4"/><path d="M17 29h14" stroke="#f3ead4" strokeWidth="3"/></>:
 id==='investigation'?<><rect x="5" y="6" width="38" height="36" rx="2" fill="#d3c4a0"/><path d="M12 14h10v10H12zM28 25h8v9h-8zM22 19l10 10" fill="#eef1e6"/></>:
 id==='archive'?<><rect x="5" y="7" width="38" height="34" rx="2" fill="#8b9fad"/><rect x="9" y="12" width="30" height="9" fill="#e2e8de"/><rect x="9" y="26" width="30" height="9" fill="#e2e8de"/><path d="M20 17h8m-8 14h8" stroke="#466477" strokeWidth="3"/></>:
 id==='evidence'?<><rect x="3" y="8" width="42" height="32" rx="3" fill="#a7b8bf"/><rect x="7" y="12" width="34" height="24" fill="#183a38"/><path d="M9 24h6l4-8 5 16 5-11 4 3h7" fill="none" stroke="#a6dda9" strokeWidth="2"/></>:
 id==='news'?<><rect x="4" y="7" width="36" height="33" rx="3" fill="#dbe7ee"/><path d="M9 13h26v7H9z" fill="#6b9dc0"/><path d="M9 25h11v10H9z" fill="#91b5cc"/><path d="M24 25h11m-11 5h11m-11 5h11" stroke="#647b8d"/><path d="M40 14h5v24q0 4-5 2z" fill="#a5b7c1"/></>:
 <><path d="m9 13 4 30h22l4-30z" fill="#cedce2"/><ellipse cx="24" cy="13" rx="17" ry="5" fill="#ecf4f7"/><path d="M18 21l2 15m10-15-2 15" stroke="#7595a2"/><path d="m20 6 1-3h6l1 3" fill="#9fb4be"/></>}
 </svg>;
}
export function HotlineTileArt(){return <div className="mh-tile-art" aria-hidden="true"><div className="mh-tile-monitor"><div className="mh-tile-screen"><AppIcon id="phone"/><span>ASTER / 2004</span></div></div></div>}
export function HotlineDesktop({language,onBack,visible=true,initial,slot,onNextDay}:{language:Language;onBack:()=>void;visible?:boolean;initial?:DesktopSnapshot;slot?:SlotId;onNextDay?:(snapshot:DesktopSnapshot)=>void}){
 const de=language==='de', desktop=useRef<HTMLDivElement>(null);
 const [windows,setWindows]=useState<DeskWindow[]>(()=>initial?.windows.map(w=>({...w,loading:false}))??[]);
 const [active,setActive]=useState<AppId|null>(initial?.active??null),[start,setStart]=useState(false),[restartConfirm,setRestartConfirm]=useState(false),[notes,setNotes]=useState(initial?.notes??'');
 const [pictures,setPictures]=useState<PaintFile[]>(initial?.pictures??[]);
 const [strokes,setStrokes]=useState<Stroke[]>(initial?.strokes??[]);
 const [story,dispatch]=useReducer(storyReducer,initial?.story??initialStory());
 const [mailTarget,setMailTarget]=useState<RegisterTarget|undefined>(undefined),[personTarget,setPersonTarget]=useState<RegisterTarget|undefined>(undefined),[vehicleTarget,setVehicleTarget]=useState<RegisterTarget|undefined>(undefined),[evidenceTarget,setEvidenceTarget]=useState<RegisterTarget|undefined>(undefined),[archiveTarget,setArchiveTarget]=useState<RegisterTarget|undefined>(undefined);
 const [saveError,setSaveError]=useState(false);
 const saveRef=useRef<DesktopSnapshot>(initial??freshDesktop());
 const closeTimers=useRef(new Map<AppId,number>());
 const [closing,setClosing]=useState<AppId[]>([]);
 const [minimizing,setMinimizing]=useState<AppId[]>([]);
 const [leaving,setLeaving]=useState(false);
 const exitTimer=useRef<number|undefined>(undefined);
 const visibleApps=apps.filter(a=>(['investigation','persons','vehicles'].includes(a.id))?story.day===5&&investigationAppAvailable(story.investigation,a.id):a.id==='archive'?story.day>=4&&story.four.archive.stage==='installed':a.id==='archiveSetup'?story.day===4&&['downloaded','welcome','license','directory','installing','complete'].includes(story.four.archive.stage):a.id==='evidence'?story.setup.stage==='installed':a.id==='setup'?['downloaded','welcome','license','directory','installing','complete'].includes(story.setup.stage):true);
 const unread=unreadMail(story);
 const ringing=story.incoming.length>0;
 const {unlockRing,soundEnabled,toggleSound}=usePhoneRing(ringing&&visible&&!leaving,initial?.soundEnabled??true,story.finalLost&&story.day===1,story.day===5&&story.investigation.connected&&!story.investigation.report&&visible&&!leaving,story.day===5&&visible&&!leaving?unread:0);
 // Keep a current committed snapshot for immediate menu/exit flushes and pagehide.
 useLayoutEffect(()=>{saveRef.current={pictures,story,windows:windows.filter(w=>!closing.includes(w.id)).map(({loading,...w})=>({...w,min:w.min||minimizing.includes(w.id)})),active,notes,strokes,soundEnabled};},[story,windows,active,notes,strokes,soundEnabled,closing,minimizing,pictures]);
 const persist=()=>{if(slot!==undefined)setSaveError(!writeSave(slot,saveRef.current));};
 // Story events are saved immediately; high-frequency drawing/dragging is coalesced.
 useEffect(()=>{persist();},[story,soundEnabled,slot]);
 useEffect(()=>{if(slot===undefined)return;const timer=window.setTimeout(persist,250);return ()=>window.clearTimeout(timer);},[windows,active,notes,strokes,closing,minimizing,slot,pictures]);
 useEffect(()=>{if(slot===undefined)return;const flush=()=>{writeSave(slot,saveRef.current);};const timer=window.setInterval(flush,4000);window.addEventListener('pagehide',flush);window.addEventListener('beforeunload',flush);return ()=>{window.clearInterval(timer);window.removeEventListener('pagehide',flush);window.removeEventListener('beforeunload',flush);flush();};},[slot]);
 const leave=()=>{if(exitTimer.current!==undefined)return;setLeaving(true);const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;exitTimer.current=window.setTimeout(()=>{persist();onBack();},reduced?0:180);};
 useEffect(()=>()=>{if(exitTimer.current!==undefined)window.clearTimeout(exitTimer.current);for(const timer of closeTimers.current.values())window.clearTimeout(timer);closeTimers.current.clear();},[]);
 const advancingDay=useRef(false);
 useEffect(()=>{if(pictures.filter(p=>!p.trashed).length>=3&&!story.paintWarning)dispatch({type:'paintWarning'});},[pictures,story.paintWarning]);
 const restartInvestigation=()=>{if(story.day!==5||!onNextDay||advancingDay.current||exitTimer.current!==undefined)return;advancingDay.current=true;setRestartConfirm(false);setStart(false);setLeaving(true);exitTimer.current=window.setTimeout(()=>onNextDay(restartShiftFive(saveRef.current)),350);};
 const shutdown=()=>{
  if(advancingDay.current||exitTimer.current!==undefined)return;
  if(story.day===2&&story.mysteryAt!==null)return;
  if(story.day===5||!story.shiftEnded||!onNextDay){leave();return;}
  advancingDay.current=true;setStart(false);setLeaving(true);
  exitTimer.current=window.setTimeout(()=>{if(slot!==undefined)writeSave(slot,saveRef.current);onNextDay(prepareNextDay(saveRef.current));},350);
 };
 const deadline=nextStoryDeadline(story);
 useEffect(()=>{
  if(deadline===null)return;
  const timer=window.setTimeout(()=>dispatch({type:'tick',now:Date.now()}),Math.max(1,deadline-Date.now()+1));
  return ()=>window.clearTimeout(timer);
 },[deadline]);
 const gesture=useRef<Gesture|null>(null);
 const launchTimers=useRef(new Map<AppId,number>());
 // Timers are tied to window lifetime, not focus or the current menu.
 useEffect(()=>{
  const timers=launchTimers.current;
  for(const [id,timer] of timers){if(!windows.some(w=>w.id===id&&w.loading)){window.clearTimeout(timer);timers.delete(id);}}
  for(const w of windows){if(!w.loading||timers.has(w.id))continue;
   const id=w.id;
   const timer=window.setTimeout(()=>{timers.delete(id);setWindows(old=>old.map(item=>item.id===id?{...item,loading:false}:item));},appLaunchDelay(id));
   timers.set(id,timer);
  }
 },[windows]);
 useEffect(()=>()=>{const timers=launchTimers.current;for(const timer of timers.values())window.clearTimeout(timer);timers.clear();},[]);
 const workspace=():Workspace=>{const el=desktop.current;return {width:Math.max(1,el?.clientWidth||window.innerWidth),height:Math.max(1,(el?.clientHeight||window.innerHeight)-34)};};
 const open=(id:AppId)=>{if(['investigation','persons','vehicles'].includes(id)&&(story.day!==5||!investigationAppAvailable(story.investigation,id)))return;if(id==='archive'&&(story.day<4||story.four.archive.stage!=='installed'))return;if(id==='archiveSetup'&&(story.day!==4||story.four.archive.stage==='locked'||story.four.archive.stage==='installed'))return;if(id==='evidence'&&story.setup.stage!=='installed')return;if(id==='setup'&&story.setup.stage==='locked')return;const pending=closeTimers.current.get(id);if(pending!==undefined){window.clearTimeout(pending);closeTimers.current.delete(id);}setClosing(old=>old.filter(x=>x!==id));setMinimizing(old=>old.filter(x=>x!==id));setStart(false);setActive(id);const bounds=workspace();setWindows(old=>{
  const found=old.find(w=>w.id===id);const size=windowSize(id);
  return [...old.filter(w=>w.id!==id),found?{...found,min:false}:{id,...fitWindow({x:140+old.length*22,y:42+old.length*22,...size},bounds,id),min:false,max:false,loading:showsLaunchBar(id)}];
 });};
 const openPerson=(id:string)=>{setPersonTarget({id,key:Date.now()});open('persons');};
 const openVehicle=(id:string)=>{setVehicleTarget({id,key:Date.now()});open('vehicles');};
 const searchRegister=(s:ClueSearch)=>{const target={id:'',key:Date.now(),query:s.query,plate:s.plate,cases:s.cases};if(s.kind==='person'){setPersonTarget(target);open('persons');}else{setVehicleTarget(target);open('vehicles');}};
 const openEvidence=(id:string)=>{setEvidenceTarget({id,key:Date.now()});open('evidence');};
 const focus=(id:AppId)=>{setActive(id);setWindows(old=>{const w=old.find(x=>x.id===id);return w&&old.at(-1)?.id!==id?[...old.filter(x=>x.id!==id),w]:old;});};
 const animateOut=(id:AppId,kind:'close'|'min')=>{
  if(closeTimers.current.has(id))return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(kind==='close')setClosing(old=>[...old,id]);else setMinimizing(old=>[...old,id]);
  setActive(old=>old===id?null:old);
  const timer=window.setTimeout(()=>{
   closeTimers.current.delete(id);
   if(kind==='close'){const launch=launchTimers.current.get(id);if(launch!==undefined){window.clearTimeout(launch);launchTimers.current.delete(id);}setWindows(old=>old.filter(w=>w.id!==id));setClosing(old=>old.filter(x=>x!==id));}
   else{setWindows(old=>old.map(w=>w.id===id?{...w,min:true}:w));setMinimizing(old=>old.filter(x=>x!==id));}
  },reduced?0:150);
  closeTimers.current.set(id,timer);
 };
 const close=(id:AppId)=>animateOut(id,'close');
 const toggle=(id:AppId,key:'min'|'max')=>{if(key==='min'){animateOut(id,'min');return;}setWindows(old=>old.map(w=>w.id===id?{...w,max:!w.max}:w));};
 useEffect(()=>{if(!visible)return;const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(start)setStart(false);else leave();}};window.addEventListener('keydown',handler,true);return ()=>window.removeEventListener('keydown',handler,true);},[start,onBack,visible]);
 useEffect(()=>{const el=desktop.current;if(!el||!visible)return;const fit=()=>{if(!el.clientWidth||!el.clientHeight)return;const bounds={width:el.clientWidth,height:Math.max(1,el.clientHeight-34)};setWindows(old=>old.map(w=>({...w,...fitWindow(w,bounds,w.id)})));setPictures(old=>old.map(f=>({...f,x:Math.max(0,Math.min(bounds.width-94,f.x)),y:Math.max(0,Math.min(bounds.height-78,f.y))})));};fit();const observer=new ResizeObserver(fit);observer.observe(el);return ()=>{observer.disconnect();gesture.current=null;};},[visible]);
 const begin=(e:ReactPointerEvent<HTMLElement>,w:DeskWindow,edge:ResizeEdge|'move')=>{
  if(w.max||e.button!==0||gesture.current||(edge==='move'&&(e.target as Element).closest('button')))return;
  e.preventDefault();e.stopPropagation();focus(w.id);
  gesture.current={id:w.id,pointerId:e.pointerId,edge,rect:{x:w.x,y:w.y,width:w.width,height:w.height},startX:e.clientX,startY:e.clientY};
  e.currentTarget.setPointerCapture(e.pointerId);
 };
 const move=(e:ReactPointerEvent<HTMLElement>)=>{const g=gesture.current;if(!g||g.pointerId!==e.pointerId)return;const dx=e.clientX-g.startX,dy=e.clientY-g.startY,bounds=workspace();const rect=g.edge==='move'?moveWindow(g.rect,dx,dy,bounds,g.id):resizeWindow(g.rect,g.edge,dx,dy,bounds,g.id);setWindows(old=>old.map(w=>w.id===g.id?{...w,...rect}:w));};
 const finish=(e:ReactPointerEvent<HTMLElement>)=>{if(gesture.current?.pointerId===e.pointerId)gesture.current=null;};
 const pictureDrag=useRef<{id:string;pointer:number;dx:number;dy:number}|null>(null);
 const [draggingPicture,setDraggingPicture]=useState<string|null>(null);
 const pictureDown=(e:ReactPointerEvent<HTMLButtonElement>,file:PaintFile)=>{if(e.button!==0)return;e.stopPropagation();const bounds=desktop.current?.getBoundingClientRect();if(!bounds)return;pictureDrag.current={id:file.id,pointer:e.pointerId,dx:e.clientX-bounds.left-file.x,dy:e.clientY-bounds.top-file.y};setDraggingPicture(file.id);e.currentTarget.setPointerCapture(e.pointerId);};
 const pictureMove=(e:ReactPointerEvent<HTMLButtonElement>)=>{const drag=pictureDrag.current,b=desktop.current?.getBoundingClientRect();if(!drag||drag.pointer!==e.pointerId||!b)return;setPictures(old=>movePicture(old,drag.id,e.clientX-b.left-drag.dx,e.clientY-b.top-drag.dy,workspace()));};
 const pictureUp=(e:ReactPointerEvent<HTMLButtonElement>,cancel=false)=>{const drag=pictureDrag.current;if(!drag||drag.pointer!==e.pointerId)return;pictureDrag.current=null;setDraggingPicture(null);if(!cancel){const trash=desktop.current?.querySelector('[data-mh-trash]')?.getBoundingClientRect();if(trash&&e.clientX>=trash.left&&e.clientX<=trash.right&&e.clientY>=trash.top&&e.clientY<=trash.bottom)setPictures(old=>trashPicture(old,drag.id));}};
 const openPicture=(file:PaintFile)=>{if(file.id===CLUE_ID){open('trash');return;}setStrokes(file.strokes.map(s=>({...s,points:s.points.map(p=>({...p}))})));open('paint');};
 const label=(a:typeof apps[number])=>de?a.de:a.en;
 return <main className={"mh-desktop"+(leaving?" mh-desktop-leaving":"")} ref={desktop} aria-label="Midnight Hotline" hidden={!visible} onPointerDownCapture={unlockRing} onKeyDownCapture={unlockRing}>
  <CompanyWallpaper/>
  <div className="mh-icons">{visibleApps.map(a=><button key={a.id} data-mh-trash={a.id==='trash'?'true':undefined} className={"mh-shortcut"+(a.id==='trash'&&draggingPicture?' mh-trash-target':'')+(a.id==="mail"&&unread>0?" mh-shortcut-unread":"")+(a.id==="phone"&&ringing?" mh-shortcut-ringing":"")} type="button" onClick={()=>open(a.id)}><AppIcon id={a.id}/>{a.id==="mail"&&unread>0&&<b className="mh-mail-badge" aria-label={unread+(de?" ungelesene Nachrichten":" unread messages")}>{unread}</b>}{a.id==="phone"&&ringing&&<b className="mh-ring-badge" aria-label={de?"Eingehender Anruf":"Incoming call"}>!</b>}<span>{label(a)}</span></button>)}</div>
  {pictures.filter(f=>!f.trashed).map(f=><button type="button" className={'mh-picture-shortcut'+(draggingPicture===f.id?' mh-picture-dragging':'')} key={f.id} style={{left:f.x,top:f.y}} title={f.name} aria-label={f.name} onPointerDown={e=>pictureDown(e,f)} onPointerMove={pictureMove} onPointerUp={e=>pictureUp(e)} onPointerCancel={e=>pictureUp(e,true)} onLostPointerCapture={e=>pictureUp(e,true)} onDoubleClick={()=>openPicture(f)} onKeyDown={e=>{if(e.key==='Enter')openPicture(f);if(e.key==='Delete')setPictures(old=>trashPicture(old,f.id));}}><PaintFileArt file={f}/><span>{f.name}.bmp</span></button>)}
  {apps.map(a=>{const w=windows.find(x=>x.id===a.id);if(!w)return null;const i=windows.indexOf(w);return <section key={w.id} hidden={w.min} aria-busy={w.loading} className={'mh-window mh-window-'+w.id+(w.loading?' mh-window-loading':'')+(w.max?' mh-max':'')+(active===w.id?' mh-focused':'')+(closing.includes(w.id)||minimizing.includes(w.id)?' mh-window-exiting':'')} style={w.max?{zIndex:10+i}:{left:w.x,top:w.y,width:w.width,height:w.height,zIndex:10+i}} onPointerDown={()=>focus(w.id)} aria-label={de?a.titleDe:a.titleEn}>
   <header className="mh-titlebar" onPointerDown={e=>begin(e,w,'move')} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} onDoubleClick={e=>{if(!(e.target as Element).closest('button'))toggle(w.id,'max');}}><AppIcon id={w.id}/><strong>{de?a.titleDe:a.titleEn}</strong><button type="button" aria-label={de?'Minimieren':'Minimize'} onClick={()=>toggle(w.id,'min')}>_</button><button type="button" aria-label={de?'Maximieren / Wiederherstellen':'Maximize / Restore'} onClick={()=>toggle(w.id,'max')}>{w.max?'❐':'□'}</button><button type="button" className="mh-close" aria-label={de?'Schließen':'Close'} onClick={()=>close(w.id)}>×</button></header>
   <div className={'mh-window-content'+(['phone','mail','calculator','paint','catalog','cases','news','trash','setup','evidence','archiveSetup','archive','investigation','persons','vehicles'].includes(w.id)?' mh-program-content':'')}>{w.loading?<div className="mh-app-launch" role="status"><AppIcon id={w.id}/><strong>{de?a.titleDe:a.titleEn}</strong><span>{appLaunchText(w.id,language)}</span><LaunchProgress duration={appLaunchDelay(w.id)}/></div>:w.id==='phone'?<HotlinePhone language={language} story={story} dispatch={dispatch} onOpenCatalogue={()=>open('catalog')} onOpenEvidence={()=>open('evidence')} onOpenArchive={()=>open('archive')} onOpenBoard={()=>open('investigation')} onOpenMail={()=>open('mail')}/>:w.id==='catalog'?<IncidentCatalogue language={language} story={story} dispatch={dispatch} onSubmitted={()=>open('phone')}/>:w.id==='cases'?<CaseFiles language={language} story={story}/>:w.id==='news'?<NewsBrowser language={language} story={story}/>:w.id==='mail'?<Inbox language={language} story={story} dispatch={dispatch} onDownload={()=>open('setup')} onArchiveDownload={()=>open('archiveSetup')} target={mailTarget} onOpenEvidence={openEvidence} onSearch={searchRegister}/>:w.id==='persons'||w.id==='vehicles'?<InvestigationRegisters kind={w.id==='persons'?'person':'vehicle'} language={language} story={story} dispatch={dispatch} target={w.id==='persons'?personTarget:vehicleTarget} onPerson={openPerson} onVehicle={openVehicle}/>:w.id==='investigation'?<InvestigationBoard language={language} story={story} dispatch={dispatch} onFeedback={()=>open('phone')} onSearch={searchRegister} onSource={clue=>{const id=clue.recordId;if(clue.source==='person')openPerson(id);else if(clue.source==='vehicle')openVehicle(id);else if(clue.source==='evidence')openEvidence(id);else if(clue.source==='archive'){setArchiveTarget({id,key:Date.now()});open('archive');}else{setMailTarget({id,key:Date.now()});open('mail');}}}/>:w.id==='archive'?<IncidentArchive language={language} story={story} dispatch={dispatch} target={archiveTarget}/>:w.id==='archiveSetup'?<EvidenceSetup archive language={language} story={story} dispatch={dispatch} onFinish={()=>close('archiveSetup')}/>:w.id==='setup'?<EvidenceSetup language={language} story={story} dispatch={dispatch} onFinish={()=>{close('setup');}}/>:w.id==='evidence'?<EvidenceAnalysis language={language} story={story} dispatch={dispatch} target={evidenceTarget} onSearch={searchRegister} visible={visible&&!w.min&&!leaving&&!closing.includes(w.id)&&!minimizing.includes(w.id)}/>:w.id==='calculator'?<Calculator language={language}/>:w.id==='paint'?<Paint language={language} strokes={strokes} setStrokes={setStrokes} onSave={(name)=>setPictures(old=>createPicture(old,name,strokes,workspace()))}/>:w.id==='trash'?<RecycleBin language={language} files={pictures.filter(f=>f.trashed)} onRestore={id=>setPictures(old=>trashPicture(old,id,false))} onDelete={id=>setPictures(old=>old.filter(f=>f.id!==id))} onEmpty={()=>setPictures(old=>old.filter(f=>!f.trashed))}/>:w.id==='notes'?<textarea aria-label={de?'Notizen':'Notes'} value={notes} onChange={e=>setNotes(e.target.value)}/>:<><AppIcon id={w.id}/><p>{de?a.bodyDe:a.bodyEn}</p></>}</div><footer className="mh-window-status">{w.loading?(de?'Anwendung wird gestartet…':'Starting application…'):(de?'Bereit':'Ready')}</footer>
   {!w.max&&resizeEdges.map(edge=><div key={edge} className={'mh-resize-handle mh-resize-'+edge} data-resize-edge={edge} aria-hidden="true" onPointerDown={e=>begin(e,w,edge)} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}/>)}
  </section>})}
  {start&&<aside className="mh-start-menu"><header>ASTER Workstation <small>ASTER Response Services · 2004</small></header>{visibleApps.map(a=><button type="button" key={a.id} onClick={()=>open(a.id)}><AppIcon id={a.id}/>{label(a)}</button>)}{story.day===5&&onNextDay&&<><button type="button" onClick={()=>setRestartConfirm(v=>!v)}>{de?'Schicht 5 neu beginnen':'Restart shift 5'}</button>{restartConfirm&&<div className="mh-restart-confirm" role="alert"><p>{de?'Nur die Ermittlungen dieser Schicht werden zurückgesetzt. Frühere Schichten, Programme, Notizen und Desktop-Dateien bleiben erhalten.':'Only this shift’s investigation will be reset. Previous shifts, programs, notes and desktop files remain.'}</p><button type="button" onClick={restartInvestigation}>{de?'Neustart bestätigen':'Confirm restart'}</button><button type="button" onClick={()=>setRestartConfirm(false)}>{de?'Abbrechen':'Cancel'}</button></div>}</>}<button type="button" className="mh-logoff" disabled={story.day===2&&story.mysteryAt!==null} onClick={shutdown}>{de?'Herunterfahren und abmelden':'Shut down and sign out'}</button><button type="button" onClick={leave}>{de?'Zum Hauptmenü':'Return to main menu'}</button></aside>}
  <footer className="mh-taskbar"><button className="mh-start" type="button" aria-expanded={start} onClick={()=>setStart(x=>!x)}><span aria-hidden="true">✦</span> {de?'Start':'Start'}</button><div className="mh-tasks">{apps.map(a=>windows.find(w=>w.id===a.id)).filter((w):w is DeskWindow=>!!w).map(w=><button type="button" key={w.id} className={active===w.id&&!w.min?'mh-task-active':''} onClick={()=>{if(active===w.id&&!w.min)toggle(w.id,'min');else open(w.id);}}><AppIcon id={w.id}/>{label(apps.find(a=>a.id===w.id)!)}{w.id==='mail'&&unread>0&&<span className="mh-task-unread">{unread}</span>}{w.id==='phone'&&ringing&&<span className="mh-task-unread">!</span>}{w.loading&&<span className="mh-task-loading" aria-label={de?'Wird geladen':'Loading'}>⌛</span>}</button>)}</div><div className="mh-tray"><span title={de?'ASTER Intranet verbunden':'ASTER intranet connected'}>▣</span><button type="button" className={'mh-tray-mail'+(unread?' mh-tray-unread':'')} onClick={()=>open('mail')} aria-label={de?'Posteingang: '+unread+' ungelesen':'Inbox: '+unread+' unread'} title={de?'Posteingang':'Inbox'}>✉{unread>0&&<sup>{unread}</sup>}</button>{ringing&&<button type="button" className="mh-tray-ring" onClick={()=>open('phone')} aria-label={de?'Eingehender Anruf':'Incoming call'}>☎</button>}<button type="button" className="mh-sound-toggle" aria-pressed={soundEnabled} onClick={toggleSound} title={de?'Desktop-Ton umschalten':'Toggle desktop audio'} aria-label={de?'Desktop-Ton umschalten':'Toggle desktop audio'}>{soundEnabled?'♪':'×♪'}</button>{slot!==undefined&&<span className={'mh-save-indicator'+(saveError?' mh-save-error':'')} role="status" title={saveError?(de?'Speichern fehlgeschlagen':'Save failed'):(de?'Automatische Speicherung aktiv':'Autosave active')}>{saveError?'!':'▣'}</span>}<time title={de?'Nachtschicht '+story.day:'Night shift '+story.day}>{story.day===1?'23:48':'23:00'}</time><button type="button" onClick={leave} title={de?'Zum Hauptmenü':'Return to main menu'} aria-label={de?'Zum Hauptmenü':'Return to main menu'}>⏻</button></div></footer>
 </main>;
}
