import {useState} from 'react';
import type {ReactNode} from 'react';
import type {LobbyMode,LobbySnapshot} from './lobbyBridge';
import {RubySymbolArt} from '../indianRuby/SymbolArt';
import {GambitTileArt} from './GambitArt';
import {NavIcon} from './NavIcon';

export function SunsetLobbyArt(){
 return <div className="dashboard-ruby-art" aria-hidden="true"><div className="dashboard-ruby-sun"/><div className="dashboard-ruby-land"/><div className="dashboard-ruby-gem"><RubySymbolArt symbol="Ruby"/></div><span className="dashboard-ruby-spark">✦</span></div>;
}
export function featuredModes(modes:readonly LobbyMode[]){
 const available=modes.filter(m=>m.enabled);
 const ordered=['indian-ruby','midnight-gambit','midnight-descent'].flatMap(id=>available.filter(m=>m.id===id));
 return ordered.length?ordered:available.slice(0,1);
}
export function continueModes(modes:readonly LobbyMode[],recent:readonly string[],gambitResume:boolean){
 const ids=[...new Set([...(gambitResume?['midnight-gambit']:[]),...recent])];
 return ids.flatMap(id=>modes.filter(m=>m.id===id&&m.enabled)).slice(0,2);
}
export function FeaturedGame({modes,language,onOpen}:{modes:readonly LobbyMode[];language:'de'|'en';onOpen:(id:string)=>void}){
 const de=language==='de',items=featuredModes(modes),[index,setIndex]=useState(0);
 if(!items.length)return null;
 const current=index%items.length,mode=items[current];
 return <section className={'dashboard-feature feature-'+mode.id} aria-label={de?'Empfohlenes Spiel':'Featured game'}>
  <div className="dashboard-feature-art" aria-hidden="true">{mode.id==='indian-ruby'?<SunsetLobbyArt/>:mode.id==='midnight-gambit'?<GambitTileArt/>:<div className="dashboard-feature-fallback"/>}</div>
  <div className="dashboard-feature-copy"><small>✦ {de?'EMPFOHLEN':'FEATURED'} · {mode.category}</small><h2>{mode.title}</h2><p>{mode.description}</p></div>
  <div className="dashboard-feature-controls"><button type="button" className="lobby-gold-button" onClick={()=>onOpen(mode.id)}>▶ {de?'Jetzt spielen':'Play now'}</button>{items.length>1&&<div className="dashboard-pager" aria-label={de?'Empfehlungen':'Featured games'}><button type="button" className="dashboard-link" aria-label={de?'Vorheriges Spiel':'Previous game'} onClick={()=>setIndex((current+items.length-1)%items.length)}>‹</button><span>{current+1}/{items.length}</span><button type="button" className="dashboard-link" aria-label={de?'Nächstes Spiel':'Next game'} onClick={()=>setIndex((current+1)%items.length)}>›</button></div>}</div>
 </section>;
}
export function DashboardRail({data,modes,recent,onOpen,onClose,onChallenges,onNews,children}:{data:LobbySnapshot;modes:readonly LobbyMode[];recent:readonly string[];onOpen:(id:string,resume?:boolean)=>void;onClose:()=>void;onChallenges:()=>void;onNews:()=>void;children:ReactNode}){
 const de=data.language==='de',resume=continueModes(modes,recent,!!data.gambitResume),news=data.news??[],[newsIndex,setNewsIndex]=useState(0);
 const index=news.length?newsIndex%news.length:0,note=news[index];
 const challengeRows=data.dashboardChallenges??(data.challengeName&&data.challengeCompleted<data.challengeTotal?[{id:'next',name:data.challengeName,fraction:data.challengeFraction}]:[]);
 return <aside className="dashboard-rail" aria-label={de?'Casino-Dashboard':'Casino dashboard'}>
  <div className="dashboard-rail-heading"><span>THE MIDNIGHT CLUB</span><button type="button" className="dashboard-link" onClick={onClose} aria-label={de?'Dashboard ausblenden':'Hide dashboard'}>« {de?'Ausblenden':'Hide'}</button></div>
  {children}
  <section className="dashboard-widget dashboard-continue"><header><NavIcon name="all"/><h2>{de?'Weiterspielen':'Continue playing'}</h2></header>
   {resume.length?resume.map(m=>{const active=m.id==='midnight-gambit'&&data.gambitResume===true;return <div key={m.id} className="dashboard-resume-row"><div className={'dashboard-resume-art resume-'+m.id} aria-hidden="true">{m.id==='indian-ruby'?<SunsetLobbyArt/>:m.id==='midnight-gambit'?<GambitTileArt/>:<span>◆</span>}</div><div><strong>{m.title}</strong><small>{active?(de?'Kampagne aktiv':'Campaign in progress'):(de?'Zuletzt ausgewählt':'Recently selected')}</small></div><button type="button" className="lobby-gold-button" onClick={()=>onOpen(m.id,active)}>▶ {active?(de?'Fortsetzen':'Continue'):(de?'Öffnen':'Open')}</button></div>;}):<p>{de?'Deine zuletzt gewählten Spiele erscheinen hier.':'Your recent games will appear here.'}</p>}
  </section>
  <section className="dashboard-widget dashboard-challenges"><header><NavIcon name="challenges"/><h2>{de?'Aufgaben':'Challenges'}</h2><small>{data.challengeCompleted}/{data.challengeTotal}</small></header>
   <div className="dashboard-progress" role="progressbar" aria-label={de?'Gesamtfortschritt':'Overall progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(data.challengeOverallFraction*100)}><span style={{width:data.challengeOverallFraction*100+'%'}}/></div>
   {challengeRows.map(c=><div className="dashboard-challenge-row" key={c.id}><span aria-hidden="true">◇</span><span>{c.name}</span><b>{Math.round(c.fraction*100)}%</b></div>)}
   {data.challengesReady>0&&<p className="dashboard-ready">✦ {data.challengesReady} {de?'Belohnungen verfügbar':'rewards available'}</p>}
   <button type="button" className="dashboard-link dashboard-widget-link" onClick={onChallenges}>{de?'Alle Aufgaben ansehen':'View all challenges'} →</button>
  </section>
  <section className="dashboard-widget dashboard-news"><header><NavIcon name="news"/><h2>News</h2><button type="button" className="dashboard-link" onClick={onNews}>{de?'Alle News':'View all'} →</button></header>
   {note?<><div className="dashboard-news-story"><div className="dashboard-news-art" aria-hidden="true"/><div><small>{data.newsReleaseSpecific?(data.installedVersion??'UPDATE'):'THE MIDNIGHT CLUB'}</small><h3>{de?(note.titleDe??note.title):note.title}</h3><p>{de?(note.descriptionDe??note.description):note.description}</p></div></div>{news.length>1&&<div className="dashboard-pager"><button type="button" className="dashboard-link" onClick={()=>setNewsIndex((index+news.length-1)%news.length)} aria-label={de?'Vorherige Meldung':'Previous news'}>‹</button><span>{index+1}/{news.length}</span><button type="button" className="dashboard-link" onClick={()=>setNewsIndex((index+1)%news.length)} aria-label={de?'Nächste Meldung':'Next news'}>›</button></div>}</>:<p>{de?'Keine aktuellen Meldungen.':'No current news.'}</p>}
  </section>
 </aside>;
}
