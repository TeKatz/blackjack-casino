import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {Application,Graphics} from 'pixi.js';
import {GambitPortrait} from './GambitPortrait';
import {GambitArrowButton} from './GambitArrowButton';
import {Health} from './GambitHud';
import {Icon,themes} from './GambitArt';
import type {Achievement,Career} from './GambitLegacyPanel';
import {masteryLevel,achievementStatus} from './GambitLegacyPanel';
type Language='en'|'de';
type Hero={id:number;name:string;nameDe:string};
type Campaign={hero:number;act:number;room:number;rooms:number;health:number;maxHealth:number;gold:number;victories:number;location:string};
type MenuPage='trials'|'mastery'|'history'|'achievements'|'codex'|'settings'|'credits';
type Props={onStory?:()=>void;language:Language;motion:boolean;paused:boolean;heroes:Hero[];career?:Career;achievements:Achievement[];campaign?:Campaign;record?:string;busy:boolean;audioBlocked:boolean;onContinue:()=>void;onNew:()=>void;onOpen:(page:MenuPage)=>void;onBack:()=>void};
const scenes=['/gambit/pixel-pack/forest-road.png','/gambit/pixel-pack/mist-forest.png','/gambit/pixel-pack/treasure-hoard.png','/gambit/pixel-pack/lava-cavern.png'];
const colors=[0xe9c98d,0x93d7b4,0xc3a9ff,0xefb46f];
/** Transparent, bounded Pixi layer; DOM retains all controls and readable text. */
function MenuAtmosphere({enabled,paused,hero}:{enabled:boolean;paused:boolean;hero:number}){
 const host=useRef<HTMLDivElement>(null),latest=useRef({paused,hero});latest.current={paused,hero};
 useEffect(()=>{
  if(!enabled)return;
  const el=host.current,parent=el?.parentElement;if(!el||!parent)return;
  const app=new Application();let cancelled=false,initialized=false,disposed=false,observer:ResizeObserver|undefined,tick:(()=>void)|undefined;
  const pointer={x:0,y:0},smooth={x:0,y:0};
  const move=(e:PointerEvent)=>{const r=parent.getBoundingClientRect();pointer.x=(e.clientX-r.left)/Math.max(1,r.width)-.5;pointer.y=(e.clientY-r.top)/Math.max(1,r.height)-.5;};
  const leave=()=>{pointer.x=0;pointer.y=0;};
  const cleanup=()=>{if(!initialized||disposed)return;disposed=true;observer?.disconnect();if(tick)app.ticker.remove(tick);app.destroy({removeView:true},{children:true,texture:false,textureSource:false});};
  async function start(){
   try{
    await app.init({width:Math.max(1,el!.clientWidth),height:Math.max(1,el!.clientHeight),resolution:Math.min(window.devicePixelRatio||1,1.5),autoDensity:true,backgroundAlpha:0,antialias:false,preference:'webgl'});
    initialized=true;if(cancelled){cleanup();return;}
    const particles=new Graphics(),halo=new Graphics();app.stage.addChild(halo,particles);el!.appendChild(app.canvas);
    let w=0,h=0,elapsed=0;
    const resize=()=>{if(cancelled)return;const x=Math.max(1,el!.clientWidth),y=Math.max(1,el!.clientHeight);if(x===w&&y===h)return;w=x;h=y;app.renderer.resize(w,h);};resize();observer=new ResizeObserver(resize);observer.observe(el!);
    tick=()=>{if(cancelled||latest.current.paused||document.hidden)return;
     const dt=Math.min(40,app.ticker.deltaMS);elapsed+=dt;smooth.x+=(pointer.x-smooth.x)*.055;smooth.y+=(pointer.y-smooth.y)*.055;
     parent!.style.setProperty('--menu-parallax-x',smooth.x*22+'px');parent!.style.setProperty('--menu-parallax-y',smooth.y*15+'px');
     const color=colors[latest.current.hero]??colors[0],cx=w*.73+smooth.x*32,cy=h*.43+smooth.y*22,r=Math.min(w,h)*.25;
     halo.clear();for(let i=0;i<3;i++){const angle=elapsed*.00012*(i%2?-1:1)+i;halo.circle(cx,cy,r*(.72+i*.2)).stroke({color,width:1,alpha:.09+i*.025});for(let j=0;j<8;j++){const a=angle+j*Math.PI/4,rr=r*(.72+i*.2);halo.circle(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr,1.4).fill({color,alpha:.45});}}
     particles.clear();for(let i=0;i<56;i++){const layer=1+i%3,x=((i*137.51)%997)/997*w+Math.sin(elapsed*.0003+i)*18+smooth.x*layer*17,y=((i*79.17-elapsed*(.009+layer*.007))%Math.max(1,h)+h)%h,alpha=(.18+.32*(.5+.5*Math.sin(i+elapsed*.001)))*layer/3;particles.circle(x,y,.7+layer*.5).fill({color,alpha});}
    };tick();app.render();app.ticker.add(tick);
   }catch{cleanup();}
  }
  parent.addEventListener('pointermove',move);parent.addEventListener('pointerleave',leave);void start();
  return()=>{cancelled=true;parent.removeEventListener('pointermove',move);parent.removeEventListener('pointerleave',leave);parent.style.removeProperty('--menu-parallax-x');parent.style.removeProperty('--menu-parallax-y');cleanup();};
 },[enabled]);
 return <div className="gambit-menu-atmosphere" ref={host} aria-hidden="true"/>;
}
export function GambitMenu({onStory,language,motion,paused,heroes,career,achievements,campaign,record,busy,audioBlocked,onContinue,onNew,onOpen,onBack}:Props){
 const t=(en:string,de:string)=>language==='de'?de:en,n=(h:Hero|undefined)=>h?(language==='de'?h.nameDe:h.name):'—';
 const [page,setPage]=useState(0),[hover,setHover]=useState<string|null>(null);
 const slides=campaign?heroes.length+1:heroes.length,visible=Math.min(page,Math.max(0,slides-1)),showCampaign=!!campaign&&visible===0,hero=showCampaign?heroes.find(h=>h.id===campaign.hero):heroes[visible-(campaign?1:0)]??heroes[0],id=hero?.id??0,theme=themes[id]??themes[0],xp=(career?.mastery.slice(id*3,id*3+3)??[]).reduce((sum,m)=>sum+m.xp,0);
 const setSlide=(d:number)=>setPage((visible+d+Math.max(1,slides))%Math.max(1,slides));
 const progress=achievements.filter(a=>achievementStatus(a)!=='progress').length;
 const actions:{page:MenuPage;icon:string;title:string;description:string;meta?:string}[]=[
 {page:'trials',icon:'blade',title:t('Challenges','Herausforderungen'),description:t('Test your limits','Prüfe deine Grenzen')},
 {page:'mastery',icon:'shield',title:t('Class mastery','Klassenmeisterschaft'),description:t('Discover your paths','Entdecke deine Pfade'),meta:(career?.totalXp??0)+' XP'},
 {page:'history',icon:'map',title:t('Campaign history','Kampagnenhistorie'),description:t('Remember past journeys','Erinnere dich an frühere Reisen'),meta:String(career?.finished??0)},
 {page:'achievements',icon:'crown',title:t('Achievements','Erfolge'),description:t('Collect your legacy','Sammle dein Vermächtnis'),meta:progress+'/'+achievements.length},
 {page:'codex',icon:'cards',title:t('Codex','Kodex'),description:t('Explore the archive','Erkunde das Archiv')},
 {page:'settings',icon:'spark',title:t('Settings','Einstellungen'),description:t('Shape the experience','Passe das Erlebnis an')},
 {page:'credits',icon:'heart',title:t('Credits','Mitwirkende'),description:t('Behind the gates','Hinter den Toren')}
 ];
 const activeAction=actions.find(a=>a.page===hover);
 return <section className="gambit-main-menu gambit-menu-overhaul" data-menu-motion={motion?'on':'off'} style={{'--showcase-accent':theme.light} as CSSProperties}>
 <div className="gambit-menu-landscapes" aria-hidden="true">{scenes.map((src,i)=><div key={src} className={'gambit-menu-landscape'+(i===id?' visible':'')} style={{backgroundImage:'url('+src+')'}}/>)}</div><div className="gambit-menu-vignette" aria-hidden="true"/><MenuAtmosphere enabled={motion} paused={paused} hero={id}/>
 <div className="gambit-menu-content gambit-menu-overhaul-content"><div className="gambit-menu-kicker"><span/>THE MIDNIGHT CLUB PRESENTS<span/></div><h1>Midnight <em>Gambit</em></h1><p>{t('Beyond the velvet gates, fate awaits.','Hinter den Samttoren wartet das Schicksal.')}</p>
 <nav className="gambit-menu-primary-actions" aria-label={t('Main menu','Hauptmenü')}><button type="button" className="gambit-menu-continue" disabled={!campaign||busy} onClick={onContinue}><Icon kind="map"/><span><b>{t('Continue campaign','Kampagne fortsetzen')}</b><small>{campaign?n(heroes.find(h=>h.id===campaign.hero))+' · '+t('Act','Akt')+' '+campaign.act+' · '+t('Room','Raum')+' '+campaign.room+'/'+campaign.rooms:t('No active campaign','Keine aktive Kampagne')}</small></span><i aria-hidden="true">›</i></button><button type="button" className="gambit-menu-new" disabled={busy} onClick={onNew}><Icon kind="blade"/><span><b>{t('New campaign','Neue Kampagne')}</b><small>{t('Begin a new journey','Beginne eine neue Reise')}</small></span><i aria-hidden="true">›</i></button>
 {onStory&&<button type="button" className="gambit-menu-stories" data-gambit-story-entry disabled={busy} onClick={onStory}><Icon kind="cards"/><span><b>{t('Stories','Geschichten')}</b><small>{t('Explore narrative campaigns','Entdecke die Story-Kampagnen')}</small></span><svg className="gambit-story-entry-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5 16 12 9 19"/></svg></button>}</nav>
 <div className="gambit-menu-section-label">{t('YOUR LEGACY','DEIN VERMÄCHTNIS')}</div><nav className="gambit-menu-links" aria-label={t('Archive and options','Archiv und Optionen')} onPointerLeave={()=>setHover(null)}>{actions.map(a=><button type="button" key={a.page} data-gambit-menu-page={a.page} onPointerEnter={()=>setHover(a.page)} onFocus={()=>setHover(a.page)} onBlur={()=>setHover(null)} onClick={()=>onOpen(a.page)}><Icon kind={a.icon}/><span>{a.title}</span>{a.meta&&<small>{a.meta}</small>}</button>)}</nav><div className="gambit-menu-hint" aria-hidden="true">{activeAction?.description??t('Choose your next path','Wähle deinen nächsten Pfad')}</div>
 {record&&<div className="gambit-menu-record"><p>{record}</p><button disabled={busy} onClick={onContinue}>{t('Review last campaign','Letzte Kampagne ansehen')}</button></div>}{audioBlocked&&<p role="status">{t('Click to enable audio.','Zum Aktivieren des Tons klicken.')}</p>}<button type="button" className="gambit-menu-exit" onClick={onBack}>‹ {t('Return to casino','Zurück zum Casino')}</button></div>
 <aside className="gambit-menu-feature" aria-label={t('Champion showcase','Heldenübersicht')}><div className="gambit-menu-feature-heading"><small>{showCampaign?t('ACTIVE CAMPAIGN','AKTIVE KAMPAGNE'):t('THE CHOSEN','DIE AUSERWÄHLTEN')}</small><span>{String(visible+1).padStart(2,'0')} / {String(Math.max(1,slides)).padStart(2,'0')}</span></div><div className="gambit-menu-hero-stage" key={String(showCampaign)+id}><div className="gambit-showcase-sigil" aria-hidden="true"/><div className="gambit-menu-hero-art"><GambitPortrait hero={id}/></div><div className="gambit-menu-hero-shadow" aria-hidden="true"/></div><div className="gambit-menu-hero-info" key={'info'+String(showCampaign)+id}><small>{showCampaign?campaign.location:theme[language]}</small><h2>{n(hero)}</h2>{showCampaign?<><Health value={campaign.health} max={campaign.maxHealth}/><div className="gambit-menu-run-progress" aria-label={t('Campaign room progress','Kampagnenraumfortschritt')}>{Array.from({length:campaign.rooms},(_,i)=><i key={i} className={i<campaign.room?'done':''}/>)}</div><div className="gambit-menu-feature-stats"><span><Icon kind="map"/>{t('Act','Akt')} {campaign.act}/3 · {t('Room','Raum')} {campaign.room}/{campaign.rooms}</span><span><Icon kind="coin"/>{campaign.gold}</span><span><Icon kind="blade"/>{campaign.victories}</span></div></>:<><div className="gambit-menu-feature-stats"><span><Icon kind="shield"/>{t('Level','Stufe')} {masteryLevel(xp)}</span><span><Icon kind="spark"/>{xp} XP</span></div><button type="button" className="gambit-menu-mastery-link" onClick={()=>onOpen('mastery')}>{t('View class mastery','Klassenmeisterschaft ansehen')} ›</button></>}</div><div className="gambit-menu-carousel"><GambitArrowButton direction="previous" size="regular" disabled={slides<2} onClick={()=>setSlide(-1)} label={t('Previous showcase','Vorherige Ansicht')}/><div className="gambit-menu-dots" role="group" aria-label={t('Showcase slides','Ansichten')}>{Array.from({length:slides},(_,i)=><button type="button" key={i} aria-pressed={visible===i} aria-label={campaign&&i===0?t('Active campaign','Aktive Kampagne'):n(heroes[i-(campaign?1:0)])} onClick={()=>setPage(i)}/>)}</div><GambitArrowButton direction="next" size="regular" disabled={slides<2} onClick={()=>setSlide(1)} label={t('Next showcase','Nächste Ansicht')}/></div></aside></section>;
}
