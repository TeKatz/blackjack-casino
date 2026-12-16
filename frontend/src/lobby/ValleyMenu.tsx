import {useEffect,useRef,useState} from 'react';
import {subscribeWebViewMessage} from '../bridge/transport';
import {isRecord as rec} from '../bridge/guards';
import {drawValley,initialPlots} from './valleyWorld';
import {ValleyUiIcon} from './valleyVisual';
import {isArea,type AreaId} from './valleyMaps';

export type ValleyPreferences={zoom:number;motion:boolean};
export type ProfileSelection={slot:number;create:boolean};
type Profile={slot:number;status:'empty'|'saved'|'unreadable';day:number;minute:number;coins:number;area:string;hp:number};
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
export function isProfileList(v:unknown):v is Profile[]{
 return Array.isArray(v)&&v.length===5&&v.every((p,i)=>rec(p)&&p.slot===i+1&&['empty','saved','unreadable'].includes(String(p.status))&&bounded(p.day,0,1_000_000)&&bounded(p.minute,0,1439)&&bounded(p.coins,0,1e12)&&typeof p.area==='string'&&bounded(p.hp,0,100)&&(p.status!=='saved'||Number(p.day)>=1&&isArea(p.area)));
}
export function ValleySettings({language,prefs,setPrefs}:{language:'de'|'en';prefs:ValleyPreferences;setPrefs:(p:ValleyPreferences)=>void}){
 const de=language==='de';
 return <div className="valley-settings-fields">
  <label>{de?'Kamera-Zoom':'Camera zoom'} <strong>{prefs.zoom}×</strong><input type="range" min="2" max="5" step="1" value={prefs.zoom} onChange={e=>setPrefs({...prefs,zoom:Number(e.target.value)})}/></label>
  <label className="valley-settings-motion"><input type="checkbox" checked={prefs.motion} onChange={e=>setPrefs({...prefs,motion:e.target.checked})}/>{de?'Animationen (globale Einstellung hat Vorrang)':'Animations (global preference takes precedence)'}</label>
  <div className="valley-key-guide"><b>{de?'Steuerung':'Controls'}</b><span>WASD · {de?'Bewegen':'Move'}</span><span>E / {de?'Klick · Interagieren':'click · Interact'}</span><span>{de?'Mausrad':'Wheel'} / 1–0 · {de?'Werkzeuge':'Tools'}</span><span>Tab · {de?'Inventar':'Inventory'}</span><span>M · {de?'Karte':'Map'} / G · Asset Lab</span><span>Esc · {de?'Menü / Zurück':'Menu / Back'}</span></div>
 </div>;
}
export function ValleyMainMenu({language,motionEnabled,prefs,setPrefs,onSelect,onBack}:{language:'de'|'en';motionEnabled:boolean;prefs:ValleyPreferences;setPrefs:(p:ValleyPreferences)=>void;onSelect:(p:ProfileSelection)=>void;onBack:()=>void}){
 const de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [page,setPage]=useState<'main'|'load'|'new'|'settings'|'credits'>('main'),[profiles,setProfiles]=useState<Profile[]|null>(null),[error,setError]=useState(false),[refresh,setRefresh]=useState(0);
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const c=canvas.current?.getContext('2d');if(c)drawValley(c,224,160,{x:9,z:8,hour:17.5,time:0,rain:false,motion:false,plots:initialPlots(),player:{x:7.5,z:9,moving:false,direction:Math.PI/2},selected:null});},[]);
 useEffect(()=>{
  const host=window.chrome?.webview;if(!host){setError(true);return;}
  const requestId=crypto.randomUUID();setProfiles(null);setError(false);
  const timer=window.setTimeout(()=>setError(true),8000);
  const stop=subscribeWebViewMessage(event=>{const d:unknown=event.data;if(!rec(d)||d.type!=='lobby.valley.profiles'||!rec(d.data)||d.data.version!==1||d.data.requestId!==requestId||!isProfileList(d.data.profiles))return;window.clearTimeout(timer);setProfiles(d.data.profiles);setError(false);});
  host.postMessage({type:'lobby.valley.ready',version:1,requestId,operation:'list'});
  return()=>{window.clearTimeout(timer);stop();};
 },[refresh]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(page!=='main')setPage('main');else onBack();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[page,onBack]);
 const areaName=(area:string)=>({farm:tr('Moonbrook Farm','Mondbach-Farm'),village:tr('Moonbrook Village','Mondbach'),woods:tr('Moonwood','Mondwald'),home:tr('Farmhouse','Farmhaus'),shop:tr('General store','Dorfladen'),lakeside:tr('Silvermere Lake','Silbersee'),orchard:tr('Applecross Orchard','Apfelhain'),highlands:tr('Fernridge Heights','Farnhöhe'),inn:tr('Lantern Inn','Zum Laternenwirt'),workshop:tr('Timber & Iron','Holz und Eisen')}[area as AreaId]??area);
 return <section className={'valley-screen valley-visual valley-main-menu'+(motionEnabled?'':' valley-no-motion')} data-valley-main-menu>
  <canvas ref={canvas} className="valley-menu-landscape" width={224} height={160} aria-hidden="true"/>
  <div className="valley-menu-vignette"/>
  <div className="valley-menu-card valley-main-card">
   <div className="valley-menu-title"><small>THE MIDNIGHT CLUB</small><h1>Willowbrook Valley</h1><p>{tr('Your farm. Your rhythm.','Deine Farm. Dein Rhythmus.')}</p></div>
   {page==='main'?<div className="valley-main-buttons"><button data-valley-load onClick={()=>setPage('load')}>{tr('Load Game','Spiel laden')}</button><button data-valley-new onClick={()=>setPage('new')}>{tr('New Game','Neues Spiel')}</button><button onClick={()=>setPage('settings')}>{tr('Settings','Einstellungen')}</button><button onClick={()=>setPage('credits')}>Credits</button><button data-valley-lobby onClick={onBack}>{tr('Casino lobby','Casino-Lobby')}</button></div>:<>
    {page==='load'||page==='new'?<><h2>{page==='load'?tr('Load Game','Spiel laden'):tr('New Game','Neues Spiel')}</h2><p>{page==='new'?tr('Choose an empty profile. Existing saves are protected.','Wähle ein freies Profil. Bestehende Spielstände bleiben geschützt.'):tr('Choose a saved profile.','Wähle einen Spielstand.')}</p>
    {error?<><p role="status">{tr('Profiles could not be read.','Profile konnten nicht gelesen werden.')}</p><button onClick={()=>setRefresh(v=>v+1)}>{tr('Retry','Erneut versuchen')}</button></>:!profiles?<p role="status">{tr('Reading profiles…','Profile werden gelesen…')}</p>:<div className="valley-profile-list">{profiles.map(p=><button data-valley-profile={p.slot} data-valley-profile-status={p.status} key={p.slot} disabled={page==='load'?p.status!=='saved':p.status!=='empty'} onClick={()=>onSelect({slot:p.slot,create:page==='new'})}><span className="valley-profile-number">{p.slot}</span><span><b>{tr('Profile','Profil')} {p.slot}</b><small>{p.status==='saved'?tr('Day','Tag')+' '+p.day+' · '+areaName(p.area):p.status==='empty'?tr('Empty','Frei'):tr('Unreadable · protected','Nicht lesbar · geschützt')}</small></span>{p.status==='saved'&&<span className="valley-profile-coins"><ValleyUiIcon name="gold"/> {p.coins.toLocaleString(de?'de-DE':'en-US')} M</span>}</button>)}</div>}</>:page==='settings'?<><h2>{tr('Settings','Einstellungen')}</h2><ValleySettings language={language} prefs={prefs} setPrefs={setPrefs}/></>:<><h2>Credits</h2><p>Willowbrook Valley · The Midnight Club</p><p>{tr('Original world and character pixel art · Willowbrook Valley Asset Lab','Eigene Welt- und Charaktergrafiken · Willowbrook Valley Asset Lab')}</p><p>Pixemith Free Pixel UI Pack · Pixemith / ArslanEren-Dev · CC0 1.0</p><small>{tr('Original UI license included with the local game assets.','Die Original-UI-Lizenz liegt den lokalen Spielassets bei.')}</small></>}
    <button data-valley-menu-back onClick={()=>setPage('main')}>{tr('Back','Zurück')}</button></>}
  </div>
 </section>;
}
