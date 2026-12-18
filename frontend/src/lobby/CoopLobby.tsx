import {LocalGames} from './LocalGames';
import {CoopReady} from './CoopReady';
import type {Seat} from './coopInput';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Modal} from './Modal';
import type {CSSProperties,ReactNode} from 'react';
import {finishModeBoot} from '../boot/finishModeBoot';
import {lobbyCommand} from './lobbyBridge';
import {BannerArt,MemberCardArt,boutiqueDesignName} from './BoutiqueCosmetics';
import {PlayerPortrait,portraitPath} from './Cosmetics';
import {PrestigeMark} from './ModernAccount';
import {ExitPrompt} from './ExitPrompt';
import './coop.css';

type Page='games'|'profiles'|'team'|'progress'|'ready';
type Step=Seat|'team'|'controls'|'review';
type Language='en'|'de';
type Look={name:string;color:string;portrait:string;frame:string;banner:string;card:string;title:string;input:string};
type Player={id:string;look:Look;owned:Record<'portraits'|'frames'|'banners'|'cards'|'titles',string[]>;
 level:number;prestige:number;experience:number;bankroll:number;coins:number;lifetimeXp:number;mastery:number};
type Team={id:string;revision:number;configured:boolean;level:number;experience:number;accent:string;emblem:string;first:Player;second:Player};
type Snapshot={rewards:Record<string,number>;titleNames:Record<string,string>;secondActive:boolean;team:Team|null;name:string;language:Language;soundEnabled:boolean;musicEnabled:boolean;animationsEnabled:boolean;
 colors:string[];emblems:string[];inputs:string[];request:string|null;saved:boolean;firstGoal:number;secondGoal:number};
const seats:Seat[]=['first','second'];
const steps:Step[]=['team','first','second','controls','review'];
const accent=(value:string)=>({'--duo-accent':value} as CSSProperties);
const label=(key:string,de:boolean)=>{
 const labels:Record<string,[string,string]>={
  member:['Club member','Clubmitglied'],ace:['Ace','Ass'],owl:['Night owl','Nachteule'],royal:['Royal','Hoheit'],
  split:['Split keyboard','Geteilte Tastatur'],shared:['Hot seat','Abwechselnd'],keyboard:['Keyboard & mouse','Tastatur & Maus'],pad1:['Controller 1','Controller 1'],pad2:['Controller 2','Controller 2'],
  classic:['Classic','Klassisch'],'static-sage':['Sage','Salbei'],'static-pearl':['Pearl','Perle'],'static-copper':['Copper','Kupfer'],'static-slate':['Slate','Schiefer']
 };
 return labels[key]?.[de?1:0]??key;
};
function Badge({look,large=false}:{look:Look;large?:boolean}){
 return <PlayerPortrait portrait={look.portrait} frame={look.frame} large={large}/>;
}
function Identity({player,seat,s,compact=false}:{player:Player;seat:Seat;s:Snapshot;compact?:boolean}){
 const {look,level,bankroll,prestige,experience,coins}=player,de=s.language==='de';
 const goal=seat==='first'?s.firstGoal:s.secondGoal;
 const num=(n:number)=>n.toLocaleString(de?'de-DE':'en-US');
 return <article className={'duo-id'+(compact?' duo-mini':'')} style={accent(look.color)}>
  <div className="duo-cover"><BannerArt variant={look.banner} motion={s.animationsEnabled}/></div>
  <div className="duo-person"><Badge look={look} large={!compact}/>
   <div><small>P{seat==='first'?1:2} · {s.titleNames[look.title]??label(look.title,de)}</small>
    <strong title={look.name}>{look.name||'—'}</strong>
    <span>Level {level} · P{prestige} · {num(experience)} XP</span>
    <progress aria-label={look.name+' XP'} max={goal||1} value={goal?experience:1}/>
   </div>
   {compact?<b>$ {num(bankroll)}</b>:<PrestigeMark prestige={prestige} size="compact"/>}
  </div>
  {!compact&&<><div className="duo-values">
   <div><small>Bankroll</small><b>$ {num(bankroll)}</b></div>
   <div><small>{de?'Shop-Punkte':'Shop coins'}</small><b>{num(coins)}</b></div>
   <div><small>Prestige</small><b>{prestige}</b></div>
  </div><MemberCardArt variant={look.card} name={look.name} level={level} prestige={prestige}/></>}
 </article>;
}
function Swatches({s,value,onChange}:{s:Snapshot;value:string;onChange:(color:string)=>void}){
 return <div className="duo-swatches">{s.colors.map((c,i)=><button key={c} type="button" aria-label={(s.language==='de'?'Farbe ':'Color ')+(i+1)}
   style={{background:c}} aria-pressed={value===c} onClick={()=>onChange(c)}>{value===c?'✓':''}</button>)}</div>;
}

export type CoopControls={header:ReactNode;shop:ReactNode;profiles:ReactNode;active:string;open:()=>void;offer:(category:string,solo:()=>void)=>void};
export function CoopLobby({renderCasino}:{renderCasino:(controls:CoopControls)=>ReactNode}){
 const [choice,setChoice]=useState<{category:string;solo:()=>void}|null>(null);
 const [panel,setPanel]=useState(false),[blocked,setBlocked]=useState(false);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[draft,setDraft]=useState<Team|null>(null);
 const [page,setPage]=useState<Page>('profiles'),[step,setStep]=useState<Step|null>(null);
 const [exit,setExit]=useState(false),[saving,setSaving]=useState(false),[notice,setNotice]=useState<'error'|'saved'|null>(null);
 const pending=useRef<string|null>(null),initialized=useRef(false),configured=useRef(false);
 useEffect(()=>{
  const host=window.chrome?.webview;
  function receive(event:MessageEvent){
   const msg=event.data;
   if(msg?.type==='coop.switch-blocked'){setBlocked(true);return;}
   if(msg?.type==='lobby.exit.show'){if(!configured.current)setExit(true);return;}
   if(msg?.type!=='coop.snapshot'||!msg.data)return;
   const data:Snapshot=msg.data;
   if(data.request&&data.request!==pending.current)return;
   setSnapshot(data);
   if(data.request){
    pending.current=null;setSaving(false);
    if(!data.saved){setNotice('error');return;}
    setDraft(null);setStep(null);setNotice('saved');
   }else if(!initialized.current&&data.team&&!data.team.configured){
    setDraft(data.team);setStep('team');
   }
   initialized.current=!!data.team;
   configured.current=data.team?.configured===true;
  }
  host?.addEventListener('message',receive);host?.postMessage({type:'coop.ready'});
  return ()=>host?.removeEventListener('message',receive);
 },[]);
 const loaded=!!snapshot&&!snapshot.team?.configured;
 useLayoutEffect(()=>{if(loaded){finishModeBoot();lobbyCommand('lobby.ui-ready');}},[loaded]);
 useEffect(()=>{
  if(!saving)return;
  const timer=window.setTimeout(()=>{pending.current=null;setSaving(false);setNotice('error');lobbyCommand('lobby.refresh');},8000);
  return ()=>window.clearTimeout(timer);
 },[saving]);
 if(!snapshot)return null;
 const s=snapshot,de=s.language==='de',t=(en:string,german:string)=>de?german:en;
 const manage=()=>lobbyCommand('lobby.profiles.manage');
 if(!s.team)return <main className="duo"><h1>{t('Partnership unavailable','Partnerschaft nicht verfügbar')}</h1>
   <p>{t('No data was replaced.','Es wurden keine Daten ersetzt.')}</p><button onClick={manage}>{t('Switch profile','Profil wechseln')}</button>
   <button onClick={()=>lobbyCommand('lobby.refresh')}>{t('Retry','Erneut versuchen')}</button></main>;
 const team=draft??s.team,setup=!s.team.configured;
 const names:Record<Step,string>={team:t('Partnership','Partnerschaft'),first:t('Player 1','Spieler 1'),second:t('Player 2','Spieler 2'),controls:t('Controls','Steuerung'),review:t('Your team','Euer Team')};
 const pages:Record<Page,string>={games:t('Play together','Zusammen spielen'),profiles:t('Player profiles','Spielerprofile'),team:names.team,progress:t('Team goals','Teamziele'),ready:t('Ready check','Bereitschaft')};
 function edit(next:Step){setNotice(null);setDraft(team);setStep(next);}
 function change(seat:Seat,patch:Partial<Look>){
  setDraft({...team,[seat]:{...team[seat],look:{...team[seat].look,...patch}}});
 }
 const first=team.first.look,second=team.second.look;
 const invalid=seats.some(k=>!team[k].look.name.trim())?t('Enter both names.','Gebt beide Namen ein.'):
  first.name.trim().toLowerCase()===second.name.trim().toLowerCase()?t('Choose different names.','Wählt unterschiedliche Namen.'):
  first.color===second.color?t('Choose different player colors.','Wählt unterschiedliche Spielerfarben.'):
  first.input.startsWith('pad')&&first.input===second.input?t('Choose separate controllers.','Wählt unterschiedliche Controller.'):'';
 function save(){
  if(invalid||pending.current)return;
  pending.current=crypto.randomUUID();setSaving(true);setNotice(null);
  window.chrome?.webview?.postMessage({type:'coop.save',request:pending.current,edit:{
   revision:team.revision,accent:team.accent,emblem:team.emblem,
   first:{...first,name:first.name.trim()},second:{...second,name:second.name.trim()}
  }});
 }
 const emblem=<div className="duo-crest"><b>{team.emblem}</b><small>Local Co-op</small><strong title={s.name}>{s.name}</strong><span>Level {team.level} · {team.experience} XP</span></div>;
 const pair=<div className="duo-pair">{seats.map(k=><div key={k}>
   <Identity player={team[k]} seat={k} s={s}/>
   {!step&&<button className="duo-main" onClick={()=>edit(k)}>{names[k]} · {t('Customize','Anpassen')}</button>}
 </div>)}</div>;
 function playerEditor(k:Seat){
  const player=team[k],look=player.look,w=player.owned;
  const select=(key:'title'|'frame'|'banner'|'card',title:string,values:string[])=><label>{title}
    <select value={look[key]} onChange={e=>change(k,{[key]:e.target.value})}>
    {values.map(id=><option key={id} value={id}>{key==='banner'||key==='card'?boutiqueDesignName(id):s.titleNames[id]??label(id,de)}</option>)}</select></label>;
  return <div className="duo-pair"><Identity player={player} seat={k} s={s}/>
   <div className="duo-form" style={accent(look.color)}>
    <label>{t('Display name','Anzeigename')}<input maxLength={24} value={look.name} onChange={e=>change(k,{name:e.target.value})}/></label>
    <small>{t('Player color','Spielerfarbe')}</small><Swatches s={s} value={look.color} onChange={color=>change(k,{color})}/>
    <small>Avatar</small><div className="duo-avatars">{w.portraits.map(id=><button key={id} title={id} aria-pressed={look.portrait===id}
     onClick={()=>change(k,{portrait:id})}><img alt={id} src={portraitPath(id)}/></button>)}</div>
    <div className="duo-selects">{select('frame',t('Frame','Rahmen'),w.frames)}{select('title',t('Title','Titel'),w.titles)}
    {select('banner','Banner',w.banners)}{select('card','Club Card',w.cards)}</div>
   </div></div>;
 }
 const controls=<div className="duo-form">
  <small>{t('Input preferences','Eingabepräferenzen')}</small>
  {seats.map(k=><label key={k}>{names[k]} · {team[k].look.name}
   <select value={team[k].look.input} onChange={e=>change(k,{input:e.target.value})}>
    {s.inputs.map(id=><option key={id} value={id}>{label(id,de)}</option>)}</select></label>)}
  <p>{t('Test your devices under Ready check. For a shared keyboard use F / G and Enter / Backspace. For hot seat choose Hot seat twice.','Testet die Geräte unter Bereitschaft. Bei geteilter Tastatur nutzt ihr F / G und Enter / Rücktaste. Für den Wechselmodus wählt zweimal Abwechselnd.')}</p>
 </div>;
 const teamEditor=<div className="duo-pair"><div className="duo-seal">{emblem}</div><div className="duo-form">
  <small>{t('Team emblem','Teamemblem')}</small><div className="duo-symbols">{[...s.emblems,...Object.keys(s.rewards).filter(key=>s.rewards[key]<=team.experience)].map(v=><button key={v} aria-pressed={team.emblem===v} onClick={()=>setDraft({...team,emblem:v})}>{v}</button>)}</div>
  <small>{t('Club color','Teamfarbe')}</small><Swatches s={s} value={team.accent} onChange={accent=>setDraft({...team,accent})}/>
  <p>{t('Your profile name is your team name. Rename it in Manage profiles.','Der Profilname ist euer Teamname. Ihr könnt ihn in der Profilverwaltung ändern.')}</p>
 </div></div>;
 const active:Seat=s.secondActive?'second':'first';
 const open=(tab:Page)=>{setNotice(null);setPage(tab);setPanel(true);};
 function close(){
  if(saving)return;
  setDraft(null);setStep(null);setPanel(false);setNotice(null);
 }
 const saved=s.team;
 function choose(k:Seat){
  if(k===active){open('profiles');return;}
  setBlocked(false);
  window.chrome?.webview?.postMessage({type:'coop.switch',second:k==='second'});
 }
 function seatButton(k:Seat){
  const p=saved[k],selected=k===active;
  const action=selected?t('Active','Aktiv'):t('Switch','Wechseln');
  return <button key={k} type="button" style={accent(p.look.color)} className="coop-seat" aria-pressed={selected}
    title={p.look.name+' · '+(selected?pages.profiles:t('Save and switch to this player','Speichern und zu diesem Spieler wechseln'))} onClick={()=>choose(k)}>
   <Badge look={p.look}/><span><b>{p.look.name}</b>
    <small>LV {p.level} · P{p.prestige} · $ {p.bankroll.toLocaleString(de?'de-DE':'en-US')}</small></span>
   <em>{action}</em>
  </button>;
 }
 const header=<div className="coop-strip">{seatButton('first')}
  <button className="coop-team" type="button" style={accent(saved.accent)} onClick={()=>open('team')}>
   <b>{saved.emblem} {s.name}</b><small>LV {saved.level} · {saved.experience} XP</small>
  </button>{seatButton('second')}</div>;
 const profiles=<div className="coop-members">{seats.map(k=><button type="button" key={k} style={accent(saved[k].look.color)}
  onClick={()=>{open('profiles');edit(k);}}>
  <BannerArt variant={saved[k].look.banner} motion={s.animationsEnabled}/><Badge look={saved[k].look}/>
  <span><b>{saved[k].look.name}</b><small>{names[k]} · {k===active?t('Active','Aktiv'):t('Customize','Anpassen')}</small></span>
  <span>LV {saved[k].level} · P{saved[k].prestige}<small>$ {saved[k].bankroll.toLocaleString(de?'de-DE':'en-US')}</small></span>
 </button>)}</div>;
 const shop=<div className="coop-wallet">
  <small>{t('Shopping for','Einkauf für')} · {saved[active].look.name}</small>
  {seats.map(k=><button type="button" key={k} style={accent(saved[k].look.color)} disabled={k===active}
   onClick={()=>choose(k)}>{saved[k].look.name} · ◆ {saved[k].coins.toLocaleString(de?'de-DE':'en-US')}{active===k?' ✓':''}</button>)}
 </div>;
 const goals=Object.entries(s.rewards).sort((a,b)=>a[1]-b[1]);
 const next=goals.find(([,goal])=>goal>team.experience);
 const progress=<>
  <div className="duo-row">{emblem}<div>
   <small>{next?t('Next emblem','Nächstes Emblem')+' · '+next[0]+' · '+team.experience+' / '+next[1]+' XP':t('All emblems unlocked','Alle Embleme freigeschaltet')}</small>
   {next&&<progress value={team.experience} max={next[1]}/>}
   <p>{t('One team XP for each XP earned by both players. Prestige keeps your lifetime XP.',
    'Eure Team-XP entsprechen dem niedrigeren eurer beiden Gesamt-XP-Stände. Sie bleiben beim Prestige-Aufstieg erhalten.')}</p>
  </div></div>
  <div className="duo-pair">{seats.map(k=>{
   const player=team[k];
   return <div key={k} className="duo-form" style={accent(player.look.color)}>
    <small>{player.look.name}</small><strong>{player.lifetimeXp.toLocaleString()} XP · {player.mastery.toLocaleString()} Lounge Mastery</strong>
    {next&&<span>{t('Still needed','Noch nötig')} · {Math.max(0,next[1]-player.lifetimeXp)} XP</span>}
    <span>Bankroll $ {player.bankroll.toLocaleString()} · ◆ {player.coins.toLocaleString()}</span>
   </div>;
  })}</div>
  <div className="duo-milestones">{goals.map(([icon,goal])=><button key={icon} disabled={goal>team.experience}
   aria-pressed={team.emblem===icon} onClick={()=>{edit('team');setDraft({...team,emblem:icon});}}>
    <b>{icon}</b><small>{goal} XP {goal<=team.experience?'✓':''}</small></button>)}</div>
 </>;
 const stage=step?steps.indexOf(step):0;
 const editor=<main className="duo" style={accent(team.accent)} data-motion={s.animationsEnabled}>
  <header><Identity player={team.first} seat="first" s={s} compact/>{emblem}<Identity player={team.second} seat="second" s={s} compact/></header>
  <div className="duo-frame">
   <nav><small>The Midnight Club</small>
    {step&&setup?steps.map((k,i)=><button key={k} disabled={saving||i>stage} aria-current={k===step} onClick={()=>setStep(k)}>0{i+1}　{names[k]}</button>):
    (Object.keys(pages) as Page[]).map(k=><button key={k} disabled={!!step} aria-current={page===k} onClick={()=>{setPage(k);setNotice(null);}}>{pages[k]}</button>)}
    <div className="duo-spacer"/>
    <button disabled={saving||!!step&&!setup} onClick={manage}>{t('Manage profiles','Profile verwalten')}</button>
    {setup?<button disabled={saving} onClick={()=>setExit(true)}>{t('Exit','Beenden')}</button>:
     <button className="duo-main" disabled={saving} onClick={close}>{t('Back to casino','Zurück ins Casino')}</button>}
   </nav>
   <section key={step??page}>
    <small>{step&&setup?t('Create your team','Team einrichten')+'  ·  0'+(stage+1)+' / 05':'The Midnight Club  ·  Local Co-op'}</small>
    <h1>{step?names[step]:pages[page]}</h1>
    {notice&&<p role="status">{notice==='saved'?t('Team saved.','Team gespeichert.'):t('Save failed. Reload the latest team before retrying.','Speichern fehlgeschlagen. Ladet die aktuellen Teamdaten erneut.')}
    {notice==='error'&&<button onClick={()=>{setNotice(null);initialized.current=false;setDraft(null);setStep(null);lobbyCommand('lobby.refresh');}}>{t('Reload','Neu laden')}</button>}</p>}
    {step?<fieldset disabled={saving}>
     {step==='review'?pair:step==='controls'?controls:step==='team'?teamEditor:playerEditor(step)}
     <footer>{setup&&stage>0&&<button onClick={()=>setStep(steps[stage-1])}>{t('Back','Zurück')}</button>}
      {!setup&&<button onClick={()=>{setStep(null);setDraft(null);setNotice(null);}}>{t('Cancel','Abbrechen')}</button>}
      {invalid&&<span role="alert">{invalid}</span>}
      {setup&&stage<4?<button className="duo-main" disabled={!!invalid&&step!=='team'&&step!=='first'} onClick={()=>setStep(steps[stage+1])}>{t('Continue','Weiter')}</button>:
       <button className="duo-main" disabled={!!invalid} onClick={save}>{saving?'…':setup?t('Enter the club','Club betreten'):t('Save','Speichern')}</button>}
     </footer>
    </fieldset>:page==='games'?<LocalGames players={[first,second]} de={de} sound={s.soundEnabled} motion={s.animationsEnabled}/>:page==='profiles'?pair:page==='progress'?progress:page==='ready'?
     <CoopReady first={first} second={second} de={de} active={active} configure={()=>edit('controls')}
      play={k=>{close();if(k!==active)choose(k);}}/>:<>
     <p>{t('Play any single-player game with the active player. Select the other player in the header to save and switch careers. Find local tables in Play Together.',
      'Ihr könnt alle verfügbaren Einzelspielerspiele mit dem aktiven Spieler spielen. Ein Klick auf den anderen Spieler im Header speichert euren Fortschritt und wechselt die Karriere. Lokale Tische findet ihr unter Zusammen spielen.')}</p>
     <div className="duo-pair duo-shortcuts">
      <button className="duo-main" onClick={()=>setPage('ready')}>{pages.ready} →</button>
      <button onClick={()=>setPage('progress')}>{pages.progress} · LV {team.level}</button>
     </div>
     <div className="duo-row">{emblem}<button onClick={()=>edit('team')}>{t('Edit emblem & color','Emblem & Farbe ändern')}</button></div>
     <div className="duo-row"><div>{seats.map(k=><p key={k}>{team[k].look.name} · {label(team[k].look.input,de)}</p>)}</div>
      <button onClick={()=>edit('controls')}>{names.controls}</button></div>
     <button onClick={manage}>{t('Rename team or switch profile','Team umbenennen oder Profil wechseln')}</button>
    </>}
   </section>
  </div>
  {exit&&<ExitPrompt language={s.language} onStay={()=>{setExit(false);lobbyCommand('lobby.exit.cancel');}} onExit={()=>lobbyCommand('lobby.exit')}/>}
 </main>;
 if(setup)return editor;
 return <>
  {renderCasino({header,profiles,shop,active:s.secondActive?'P2':'P1',open:()=>open('games'),offer:(category,solo)=>setChoice({category,solo})})}
  {choice&&<Modal className="coop-editor" label={pages.games} onClose={()=>setChoice(null)}>
   <main className="duo" style={accent(team.accent)}><div className="pair-select">
    <button onClick={()=>setChoice(null)}>‹ {t('Back','Zurück')}</button>
    <h1>{t('How do you want to play?','Wie möchtet ihr spielen?')}</h1>
    <button className="duo-main" onClick={()=>{setChoice(null);choice.solo();}}>{t('Single player','Einzelspieler')} · {saved[active].look.name}</button>
    <h3>{pages.games}</h3>
    <LocalGames category={choice.category} players={[first,second]} de={de} sound={s.soundEnabled} motion={s.animationsEnabled}/>
   </div></main>
  </Modal>}
  {panel&&<Modal className="coop-editor" label={pages[page]} onClose={close}>{editor}</Modal>}
  {blocked&&<Modal className="coop-warning" label={pages.profiles} onClose={()=>setBlocked(false)}>
   <p>{t('Could not switch. Finish the current action and close separate game windows first.',
    'Wechsel fehlgeschlagen. Schließt laufende Aktionen und separate Spielfenster zuerst ab.')}</p>
   <button onClick={()=>setBlocked(false)}>OK</button>
  </Modal>}
 </>;
}
