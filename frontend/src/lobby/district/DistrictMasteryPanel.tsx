import {useEffect,useRef,useState} from 'react';
import {isRecord} from '../../bridge/guards';
import {EARLY_LANDMARKS,METRO_SPECS} from './districtModel';
import {earlyComplete} from './districtEarlyLandmarks';
import {bridgeComplete,damComplete,hubComplete} from './districtLandmarks';
import {researchComplete} from './districtResearch';
import type {World} from './districtEconomy';
import {UiIcon} from './districtInterface';

type Achievement={id:string;name:string;germanName:string;description:string;germanDescription:string;goal:number;coins:number;xp:number;progress:number;complete:boolean;claimed:boolean;reward:string|null};
export type DistrictMasterySnapshot={owner:string;eligible:boolean;xp:number;level:number;levelStart:number;nextLevel:number;multiplier:number;capacity:number;available:number;paid:number;revision:number;cities:number;productiveSeconds:number;achievements:Achievement[]};
const numeric=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function snapshot(v:unknown):v is DistrictMasterySnapshot{
 if(!isRecord(v)||typeof v.owner!=='string'||typeof v.eligible!=='boolean'||!['xp','level','levelStart','nextLevel','multiplier','capacity','available','paid','revision','cities','productiveSeconds'].every(k=>numeric(v[k]))||!Array.isArray(v.achievements)||v.achievements.length>100)return false;
 return v.achievements.every(a=>isRecord(a)&&['id','name','germanName','description','germanDescription'].every(k=>typeof a[k]==='string')&&['goal','coins','xp','progress'].every(k=>numeric(a[k]))&&typeof a.complete==='boolean'&&typeof a.claimed==='boolean'&&(a.reward===null||typeof a.reward==='string'));
}
export function reportDistrictMastery(w:World,owner:string|undefined,busLines?:number){
 const m=w.mastery;if(!m||m.owner!==owner||w.mode!=='career')return;
 const facts:Record<string,number>={phase:Math.max(1,(w.chapter??0)+1),population:Math.floor(w.population),treasury:Math.floor(w.cash),land:w.parcels.length,flights:w.aviation?.flights??0,research:Number(researchComplete(w))};
 for(const s of EARLY_LANDMARKS)facts[s.id]=Number(earlyComplete(s.id,w.landmarkEarly?.[s.id]));
 facts['landmark-bridge']=Number(bridgeComplete(w.landmarkBridge));facts['landmark-dam']=Number(damComplete(w.landmarkDam));facts['landmark-freight-hub']=Number(hubComplete(w.landmarkHub));
 facts.landmarks=Object.keys(facts).filter(k=>k.startsWith('landmark-')).reduce((n,k)=>n+facts[k],0);
 const kinds=new Set(w.city.map(l=>l.kind));for(const spec of METRO_SPECS)facts[spec.kind]=Number(kinds.has(spec.kind));facts.metros=METRO_SPECS.reduce((n,s)=>n+facts[s.kind],0);
 if(busLines!==undefined)facts['bus-lines']=busLines;
 window.chrome?.webview?.postMessage({type:'lobby.district.observe',version:1,observation:{owner:m.owner,cityId:m.cityId,mode:w.mode,seconds:Math.floor(w.seconds),productiveSeconds:Math.floor(m.productiveSeconds),units:Math.min(Math.floor(m.units),Math.floor(m.productiveSeconds)*3),facts}});
}
export function useDistrictMastery(owner?:string){
 const [data,setData]=useState<DistrictMasterySnapshot|null>(null);
 const [pending,setPending]=useState<string|null>(null),[message,setMessage]=useState<'paid'|'claimed'|'failed'|'timeout'|null>(null),[amount,setAmount]=useState(0);
 const request=useRef<string|null>(null);
 const refresh=()=>window.chrome?.webview?.postMessage({type:'lobby.district.ready',version:1});
 useEffect(()=>{
  setData(null);request.current=null;setPending(null);setMessage(null);
  if(!owner)return;const webview=window.chrome?.webview;
  const receive=(event:MessageEvent)=>{const m:unknown=event.data;if(!isRecord(m))return;
   if(m.type==='lobby.district.snapshot'&&snapshot(m.data)&&m.data.owner===owner){const next=m.data;setData(old=>old&&old.revision>next.revision?old:next);}
   else if(m.type==='lobby.district.result'&&isRecord(m.data)&&m.data.requestId===request.current&&typeof m.data.success==='boolean'&&numeric(m.data.amount)){
    request.current=null;setPending(null);setAmount(m.data.amount);setMessage(m.data.success?(m.data.amount>0?'paid':'claimed'):'failed');
   }
  };
  webview?.addEventListener('message',receive);refresh();return()=>webview?.removeEventListener('message',receive);
 },[owner]);
 useEffect(()=>{if(!pending)return;const id=window.setTimeout(()=>{if(request.current!==pending)return;request.current=null;setPending(null);setMessage('timeout');refresh();},8000);return()=>window.clearTimeout(id);},[pending]);
 const claim=(achievement?:string)=>{if(!data?.eligible||request.current||!owner||data.owner!==owner||!window.chrome?.webview||(!achievement&&data.available<1))return;
  const requestId=crypto.randomUUID();request.current=requestId;setPending(requestId);setMessage(null);
  if(achievement)window.chrome.webview.postMessage({type:'lobby.district.achievement',version:1,claim:{owner,requestId,id:achievement}});
  else window.chrome.webview.postMessage({type:'lobby.district.claim',version:1,claim:{owner,requestId,expectedRevision:data.revision}});
 };
 return {data,pending,message,amount,refresh,claim};
}
export function DistrictMasteryPanel({mastery,language,onClose,sandbox=false}:{mastery:ReturnType<typeof useDistrictMastery>;language:'en'|'de';onClose:()=>void;sandbox?:boolean}){
 const {data,pending,message,amount,claim}=mastery,t=(en:string,de:string)=>language==='de'?de:en,fmt=(n:number)=>n.toLocaleString(language==='de'?'de-DE':'en-US'),money=(n:number)=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const [filter,setFilter]=useState<'all'|'ready'|'locked'>('all'),[page,setPage]=useState(0);
 const capacity=()=>typeof window==='undefined'?6:window.innerHeight<960||window.innerWidth<1100?4:6;
 const [pageSize,setPageSize]=useState(capacity);
 useEffect(()=>{const resize=()=>setPageSize(capacity());window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
 const done=data?.achievements.filter(a=>a.complete).length??0,ready=data?.achievements.filter(a=>a.complete&&!a.claimed).length??0;
 const filtered=data?.achievements.filter(a=>filter==='all'||filter==='ready'&&a.complete&&!a.claimed||filter==='locked'&&!a.complete)??[];
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize)),currentPage=Math.min(page,pages-1),visible=filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize);
 return <section className="district-mastery-panel" aria-label="District Mastery">
  <header className="district-mastery-header"><span className="district-mastery-crest"><UiIcon name="mega"/></span><div><small>THE MIDNIGHT CLUB · {t('CITY LEGACY','STADTVERMÄCHTNIS')}</small><h2>District Mastery</h2><p>{t('Every Career city contributes to your permanent progress.','Jede Karrierestadt trägt zu deinem dauerhaften Fortschritt bei.')}</p></div><button type="button" className="district-mastery-close" aria-label={t('Close','Schließen')} onClick={onClose}>×</button></header>
  {!data?<div className="district-mastery-unavailable"><p>{t('Connect to the native casino profile to view mastery.','Mastery benötigt das native Casino-Profil.')}</p><button type="button" onClick={mastery.refresh}>{t('Refresh','Aktualisieren')}</button></div>:<div className="district-mastery-body">
   <div className="district-mastery-overview">
    {!data.eligible&&<p className="district-mastery-warning">{t('District rewards are currently unavailable.','District-Belohnungen sind derzeit nicht verfügbar.')}</p>}
    {sandbox&&<p className="district-mastery-warning">{t('Sandbox does not earn progress or dividends. Existing Career rewards remain available.','Sandbox verdient keinen Fortschritt und keine Dividenden. Bestehende Karriere-Belohnungen bleiben verfügbar.')}</p>}
    <div className="district-mastery-level"><div><small>{t('MASTERY LEVEL','MASTERY-LEVEL')}</small><strong>{data.level}</strong></div><div><b>{fmt(data.xp)} XP · {t('Lifetime','Gesamt')}</b><progress value={Math.max(0,data.xp-data.levelStart)} max={Math.max(1,data.nextLevel-data.levelStart)}/><small>{fmt(Math.max(0,data.nextLevel-data.xp))} XP {t('to next level','bis zum nächsten Level')}</small></div><div><small>{t('Dividend multiplier','Dividendenmultiplikator')}</small><strong>×{data.multiplier.toFixed(2)}</strong></div></div>
    <div className="district-mastery-stats"><div><small>{t('Recorded cities','Erfasste Städte')}</small><strong>{data.cities}</strong></div><div><small>{t('Profitable operation','Profitabler Betrieb')}</small><strong>{fmt(Math.floor(data.productiveSeconds/60))} min</strong></div><div><small>{t('Lifetime dividends','Ausgezahlte Dividenden')}</small><strong>{money(data.paid)}</strong></div></div>
    <article className="district-mastery-dividend"><div><small>{t('AVAILABLE DIVIDENDS','VERFÜGBARE DIVIDENDEN')}</small><strong>{money(data.available)}</strong><progress value={data.available} max={data.capacity}/><small>{money(data.capacity)} {t('profile reserve limit','profilweites Reservelimit')}</small></div><button type="button" disabled={!data.eligible||!!pending||data.available<1} onClick={()=>claim()}>{pending?t('Saving…','Speichern…'):t('Transfer to Casino Bankroll','Auf Casino-Bankroll übertragen')} →</button><p>{t('Career operating surplus earns dividends. Mastery XP is never spent.','Karriere-Betriebsüberschüsse verdienen Dividenden. Mastery-XP bleiben erhalten.')}</p></article>
    {message&&<p role="status" className="district-mastery-message">{message==='paid'?t('Bankroll credited: ','Bankroll gutgeschrieben: ')+money(amount):message==='claimed'?t('Achievement reward collected.','Erfolgsbelohnung abgeholt.'):message==='timeout'?t('Confirmation missing. Balance refreshed; check your profile.','Bestätigung fehlt. Kontostand aktualisiert; prüfe dein Profil.'):t('Reward unavailable. Profile refreshed.','Belohnung nicht verfügbar. Profil aktualisiert.')}</p>}
   </div>
   <div className="district-mastery-browser">
    <div className="district-mastery-achievements-header"><div><h3>{t('District Achievements','District-Erfolge')}</h3><small>{done} / {data.achievements.length} {t('completed','abgeschlossen')} · {ready} {t('ready','abholbereit')}</small></div><div>{(['all','ready','locked'] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(0);}}>{f==='all'?t('All','Alle'):f==='ready'?t('Ready','Bereit'):t('Locked','Offen')}</button>)}</div></div>
    <div className="district-mastery-achievements" data-page-size={pageSize}>{visible.map(a=><article key={a.id} data-complete={a.complete}><div className="district-mastery-achievement-copy"><strong>{language==='de'?a.germanName:a.name}</strong><small>{language==='de'?a.germanDescription:a.description}</small></div><div className="district-mastery-achievement-progress"><progress value={Math.min(a.goal,a.progress)} max={Math.max(1,a.goal)}/><small>{fmt(Math.min(a.goal,a.progress))} / {fmt(a.goal)}</small></div><div className="district-mastery-achievement-rewards"><b>+{fmt(a.xp)} XP</b><small>+{fmt(a.coins)} {t('Shop points','Shop-Punkte')}</small>{a.reward&&<span className="district-mastery-unlock">◆ {a.reward}</span>}</div><div className="district-mastery-achievement-action">{a.claimed?<small>{t('Claimed','Abgeholt')}</small>:a.complete?<button type="button" disabled={!!pending||!data.eligible} onClick={()=>claim(a.id)}>{t('Claim','Abholen')}</button>:<small>{t('Locked','Gesperrt')}</small>}</div></article>)}{!visible.length&&<p className="district-mastery-empty">{t('No achievements in this filter.','Keine Erfolge in diesem Filter.')}</p>}</div>
    <nav className="district-mastery-pagination" aria-label={t('Achievement pages','Erfolgsseiten')}><button type="button" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>← {t('Previous','Zurück')}</button><span aria-live="polite">{t('Page','Seite')} {currentPage+1} / {pages}</span><button type="button" disabled={currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}>{t('Next','Weiter')} →</button></nav>
   </div>
  </div>}
 </section>;
}
