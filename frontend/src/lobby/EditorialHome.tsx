import {useEffect,useState} from 'react';
import type {ReactNode,PointerEvent as ReactPointerEvent} from 'react';
import {arcadeLobbyMode,ARCADE_MODE_ID} from './arcadeCatalog';
import {PremiumTileLayers} from './PremiumTileLayers';
import type {LobbyMode,LobbySnapshot} from './lobbyBridge';
import {LobbyHero} from './LobbyHero';
import {LobbyModeArt,hasLobbyModeArt} from './LobbyModeArt';
import type {LobbyArtFormat} from './LobbyModeArt';
import {PlayerPortrait} from './Cosmetics';
import {memberCardStyle} from './BoutiqueCosmetics';
import {PrestigeMark} from './ModernAccount';
import {NavIcon} from './NavIcon';

type Destination='tables'|'slots'|'adventure'|'empire'|'relax';
type Props={data:LobbySnapshot;modes:readonly LobbyMode[];recent:readonly string[];motionEnabled:boolean;
 library:ReactNode;onOpen:(id:string,resume?:boolean)=>void;onCategory:(id:Destination)=>void;
 onProfile:()=>void;onDaily:()=>void;onClaim:()=>void;onChallenges:()=>void};

export function selectEditorialModes(modes:readonly LobbyMode[],recent:readonly string[],gambitResume:boolean){
 const available=new Map(modes.filter(m=>m.enabled).map(m=>[m.id,m]));
 const byIds=(ids:readonly string[])=>[...new Set(ids)].flatMap(id=>{const mode=available.get(id);return mode?[mode]:[];});
 const featured=byIds(['midnight-gambit','indian-ruby','midnight-hotline']);
 const resume=byIds([...(gambitResume?['midnight-gambit']:[]),...recent]).filter(mode=>mode.id!=='chill-lounge').slice(0,3);
 const relaxed=byIds(['chill-lounge','midnight-district','little-worlds','midnight-valley']);
 return {featured:featured.length?featured:[...available.values()].slice(0,1),resume,relaxed};
}
const destinations:{id:Destination;en:string;de:string;art:string;enSub:string;deSub:string}[]=[
 {id:'tables',en:'Table Games',de:'Tischspiele',art:'world-tables',enSub:'The classics',deSub:'Die Klassiker'},
 {id:'slots',en:'Slots',de:'Slots',art:'world-slots',enSub:'The reels',deSub:'Die Walzen'},
 {id:'adventure',en:'Adventure',de:'Abenteuer',art:'world-adventure',enSub:'Beyond the tables',deSub:'Abseits der Tische'},
 {id:'empire',en:'Empire',de:'Empire',art:'world-empire',enSub:'Build your legacy',deSub:'Dein Vermächtnis'},
];
export const FEATURE_INTERVAL_MS=10_000;

function Art({id,format='tile'}:{id:string;format?:LobbyArtFormat}){
 return <div className={'editorial-art editorial-art-'+id} aria-hidden="true">
   {hasLobbyModeArt(id)&&<LobbyModeArt id={id} format={format}/>}
 </div>;
}
function loungeParallax(event:ReactPointerEvent<HTMLElement>,enabled:boolean){
 if(!enabled||event.pointerType==='touch')return;
 const card=event.currentTarget,r=card.getBoundingClientRect();
 card.style.setProperty('--lounge-x',((event.clientX-r.left)/Math.max(1,r.width)*2-1).toFixed(3));
 card.style.setProperty('--lounge-y',((event.clientY-r.top)/Math.max(1,r.height)*2-1).toFixed(3));
}
function resetLounge(event:ReactPointerEvent<HTMLElement>){event.currentTarget.style.setProperty('--lounge-x','0');event.currentTarget.style.setProperty('--lounge-y','0');}
function SectionTitle({children,action}:{children:ReactNode;action?:ReactNode}){
 return <header className="editorial-section-title"><h2><i aria-hidden="true"/> {children}</h2><span className="editorial-title-rule" aria-hidden="true"/>{action}</header>;
}
export function EditorialHome({data,modes,recent,motionEnabled,library,onOpen,onCategory,onProfile,onDaily,onClaim,onChallenges}:Props){
 const de=data.language==='de',daily=data.dailyLogin;
 const {featured,resume,relaxed}=selectEditorialModes(modes,recent,!!data.gambitResume);
 const [featureIndex,setFeatureIndex]=useState(0);
 const index=featured.length?featureIndex%featured.length:0,spotlight=featured[index],lounge=relaxed[0];
 const [featureHovered,setFeatureHovered]=useState(false);
 const [featureFocused,setFeatureFocused]=useState(false);
 const [featureVisible,setFeatureVisible]=useState(true);
 const [autoPaused,setAutoPaused]=useState(false);
 useEffect(()=>{
  let nativeVisible=true;
  const sync=()=>setFeatureVisible(nativeVisible&&!document.hidden);
  const nativeVisibility=(event:MessageEvent)=>{
   const message=event.data;
   if(message?.type==='lobby.visibility'&&typeof message.data?.visible==='boolean'){nativeVisible=message.data.visible;sync();}
  };
  sync();document.addEventListener('visibilitychange',sync);
  window.chrome?.webview?.addEventListener('message',nativeVisibility);
  return ()=>{document.removeEventListener('visibilitychange',sync);window.chrome?.webview?.removeEventListener('message',nativeVisibility);};
 },[]);
 useEffect(()=>{
  if(!motionEnabled||autoPaused||featureHovered||featureFocused||!featureVisible||featured.length<2)return;
  const timer=window.setTimeout(()=>setFeatureIndex(value=>(value+1)%featured.length),FEATURE_INTERVAL_MS);
  return ()=>window.clearTimeout(timer);
 },[motionEnabled,autoPaused,featureHovered,featureFocused,featureVisible,featured.length,featureIndex]);
 const arcade=modes.find(mode=>mode.id===ARCADE_MODE_ID&&mode.enabled)??arcadeLobbyMode(data.language);
 return <div className="editorial-home" data-testid="editorial-home">
  <div className="editorial-top">
   <LobbyHero de={de} motionEnabled={motionEnabled}>
    {library}<button type="button" className="editorial-outline" onClick={()=>onCategory('adventure')}>{de?'Welten entdecken':'Explore worlds'} <span aria-hidden="true">→</span></button>
   </LobbyHero>
   <aside className="editorial-member" aria-label={de?'Dein Club':'Your club'}>
    <button type="button" className="editorial-profile boutique-member-surface" style={memberCardStyle(data.memberCardVariant)} data-member-card={data.memberCardVariant} onClick={onProfile}>
     <PlayerPortrait portrait={data.portraitVariant} frame={data.frameVariant}/>
     <span><small>{de?'CLUBMITGLIED':'CLUB MEMBER'}</small><strong>{data.displayName}</strong><span>LV {data.level} · {data.title}</span></span>
     {data.prestige>0&&<PrestigeMark prestige={data.prestige} size="compact"/>}<span className="editorial-chevron" aria-hidden="true">›</span>
    </button>
    <div className="editorial-daily-summary">
     <button type="button" className="editorial-member-label" onClick={onDaily}><NavIcon name="daily"/><span><strong>{de?'Täglicher Login':'Daily Login'}</strong><small>{daily.canClaim?daily.activeReward:(de?'Nächster Besuch: ':'Next visit: ')+daily.nextReward}</small></span><span className="editorial-chevron" aria-hidden="true">›</span></button>
     <div className="editorial-daily-bottom"><div className="editorial-days" aria-label={de?'7-Tage-Belohnungen':'7-day rewards'}>{daily.rewards.map(r=><span key={r.day} data-daily-reward-day={r.day} className={r.day<=daily.cycleCompletedSteps?'claimed':daily.canClaim&&r.day===daily.activeStep?'ready':''} aria-label={(de?'Tag ':'Day ')+r.day} title={(de?'Tag ':'Day ')+r.day+' · '+r.bankroll}>{r.day<=daily.cycleCompletedSteps?'✓':r.day}</span>)}</div>
      {daily.canClaim?<button type="button" className="lobby-gold-button editorial-claim" onClick={onClaim}>{de?'Abholen':'Claim'}</button>:<span className="editorial-claimed">✓ {de?'Heute erhalten':'Claimed today'}</span>}</div>
    </div>
    <button type="button" className="editorial-challenge-summary" onClick={onChallenges}>
     <NavIcon name="challenges"/><span><strong>{de?'Aufgaben':'Challenges'}</strong><small>{data.challengeCompleted} / {data.challengeTotal} · {Math.round(data.challengeOverallFraction*100)}%{data.challengesReady>0?' · +'+data.challengesReady:''}</small></span>
     <span className="editorial-mini-progress" role="progressbar" aria-label={de?'Aufgabenfortschritt':'Challenge progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(data.challengeOverallFraction*100)}><i style={{width:data.challengeOverallFraction*100+'%'}}/></span><span className="editorial-chevron" aria-hidden="true">›</span>
    </button>
   </aside>
  </div>
  <div className="editorial-middle">
   <section className="editorial-section editorial-feature-section">
    <SectionTitle>{de?'Heute im Rampenlicht':'Featured Tonight'}</SectionTitle>
    {spotlight?<article className={'editorial-feature editorial-feature-'+spotlight.id}
      onPointerEnter={()=>setFeatureHovered(true)} onPointerLeave={()=>setFeatureHovered(false)}
      onFocus={()=>setFeatureFocused(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setFeatureFocused(false);}}>
      {featured.map((mode,i)=><div key={mode.id} className={'editorial-feature-slide '+(i===index?'is-active':'')} aria-hidden={i!==index}>
        <Art id={mode.id} format="wide"/><div className="editorial-feature-copy"><small>✦ {de?'EMPFOHLEN':'FEATURED'} · {mode.category}</small><h3>{mode.title}</h3><p>{mode.description}</p><button type="button" className="lobby-gold-button" disabled={i!==index} tabIndex={i===index?0:-1} onClick={()=>onOpen(mode.id)}>▶ {de?'Jetzt spielen':'Play now'}</button></div>
      </div>)}
      {featured.length>1&&<div className="editorial-feature-pager" aria-label={de?'Empfehlungen':'Featured games'}>
       {motionEnabled&&<button type="button" className="editorial-feature-pause" aria-label={autoPaused?(de?'Automatischen Wechsel starten':'Resume autoplay'):(de?'Automatischen Wechsel pausieren':'Pause autoplay')} aria-pressed={autoPaused} onClick={()=>setAutoPaused(value=>!value)}>{autoPaused?'▶':'Ⅱ'}</button>}
       <button type="button" onClick={()=>setFeatureIndex((index+featured.length-1)%featured.length)} aria-label={de?'Vorheriges Spiel':'Previous game'}>‹</button>{featured.map((f,i)=><button type="button" key={f.id} className={i===index?'active':''} aria-pressed={i===index} aria-label={f.title} onClick={()=>setFeatureIndex(i)}>◆</button>)}<button type="button" onClick={()=>setFeatureIndex((index+1)%featured.length)} aria-label={de?'Nächstes Spiel':'Next game'}>›</button></div>}
    </article>:<div className="editorial-empty">{de?'Keine Empfehlungen verfügbar.':'No featured games available.'}</div>}
   </section>
   <section className="editorial-section editorial-resume-section">
    <SectionTitle>{de?'Weitermachen, wo du aufgehört hast':'Pick up where you left off'}</SectionTitle>
    <div className="editorial-resume-grid" style={{gridTemplateColumns:'repeat('+Math.max(1,resume.length)+',minmax(0,1fr))'}}>
     {resume.length?resume.map(mode=>{const active=mode.id==='midnight-gambit'&&!!data.gambitResume;return <article key={mode.id} className="editorial-resume-card"><Art id={mode.id} format="tile"/><div className="editorial-resume-copy"><h3>{mode.title}</h3><p>{active?(de?'Kampagne aktiv':'Campaign in progress'):(de?'Zuletzt ausgewählt':'Recently selected')}</p><button type="button" className="lobby-gold-button" onClick={()=>onOpen(mode.id,active)}>▶ {active?(de?'Fortsetzen':'Continue'):(de?'Öffnen':'Open')}</button></div></article>;}):<div className="editorial-empty"><NavIcon name="all"/><strong>{de?'Deine nächste Nacht beginnt hier.':'Your next night starts here.'}</strong><p>{de?'Zuletzt ausgewählte Spiele erscheinen hier.':'Your recent selections will appear here.'}</p><button type="button" className="editorial-outline" onClick={()=>onCategory('tables')}>{de?'Spiele entdecken':'Explore games'} →</button></div>}
    </div>
   </section>
  </div>
  <div className="editorial-bottom">
   <section className="editorial-section editorial-worlds">
    <SectionTitle>{de?'Welten entdecken':'Explore Worlds'}</SectionTitle>
    <div className="editorial-world-grid">{destinations.map(d=><button type="button" key={d.id} className="editorial-world-card" data-world={d.id} onClick={()=>onCategory(d.id)}><div className="editorial-world-surface"><Art id={d.art}/><span className="editorial-world-copy"><small>{de?d.deSub:d.enSub}</small><strong>{de?d.de:d.en}</strong><span aria-hidden="true">→</span></span></div></button>)}</div>
   </section>
   <section className="editorial-section editorial-relaxed">
    <SectionTitle action={<button type="button" className="editorial-text-link" onClick={()=>onCategory('relax')}>{de?'Alle':'All'} →</button>}>{de?'Lounge & Ruhe':'Lounge & Relaxed'}</SectionTitle>
    {lounge?<article className="editorial-lounge-card" onPointerMove={event=>loungeParallax(event,motionEnabled)} onPointerLeave={resetLounge}>
     {lounge.id==='chill-lounge'?<div className="editorial-art editorial-lounge-parallax" data-lounge-parallax data-motion={motionEnabled} aria-hidden="true"><div className="editorial-lounge-back"/><div className="editorial-lounge-front"/><PremiumTileLayers id="chill-lounge" enabled={motionEnabled}/></div>:<Art id={lounge.id} format="tile"/>}<div className="editorial-lounge-copy"><small>{de?'ZEIT FÜR DICH':'AT YOUR OWN PACE'}</small><h3>{lounge.title}</h3><p>{lounge.description}</p><button type="button" className="lobby-gold-button" onClick={()=>onOpen(lounge.id)}>▶ {de?'Öffnen':'Open'}</button></div></article>:<div className="editorial-empty"><button type="button" className="editorial-outline" onClick={()=>onCategory('relax')}>{de?'Lounge entdecken':'Explore lounge'} →</button></div>}
    {relaxed.filter(mode=>(mode.id==='midnight-district'||mode.id==='little-worlds')&&mode.id!==lounge?.id).map(mode=><article key={mode.id} className="editorial-lounge-card" data-testid={mode.id==='little-worlds'?'editorial-worlds':'editorial-district'}><Art id={mode.id} format="tile"/><div className="editorial-lounge-copy"><small>{mode.id==='little-worlds'?'FIRST LIFE · DEV 0.4':de?'DEINE STADT · SANDBOX':'YOUR CITY · SANDBOX'}</small><h3>{mode.title}</h3><p>{mode.description}</p><button type="button" className="lobby-gold-button" onClick={()=>onOpen(mode.id)}>▶ {de?'Öffnen':'Open'}</button></div></article>)}
   </section>
   <section className="editorial-section editorial-arcade">
    <SectionTitle>{de?'Arcade':'Arcade'}</SectionTitle>
    <article className="editorial-arcade-card" data-testid="editorial-arcade">
     <Art id={arcade.id} format="tile"/>
     <div className="editorial-arcade-sheen" aria-hidden="true"/>
     <div className="editorial-lounge-copy"><small>{de?'DEINE NÄCHSTE BESTLEISTUNG':'CHASE YOUR NEXT HIGH SCORE'}</small><h3>{arcade.title}</h3><p>{arcade.description}</p><button type="button" className="lobby-gold-button" onClick={()=>onOpen(arcade.id)}>▶ {de?'Spielen':'Play'}</button></div>
    </article>
   </section>
  </div>
 </div>;
}
