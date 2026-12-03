import {useEffect,useRef,useState} from 'react';
import {GambitPortrait} from './GambitPortrait';
import {Icon,themes} from './GambitArt';
import {unitName} from './gambitAssets';
import type {CSSProperties} from 'react';
import './gambit-story.css';

type Copy = {de:string;en:string};
export type Ledger = {
 page:string;line:{speaker:string;de:string;en:string;options:Copy[]}|null;ending:number;
 career:{starts:number;opened:number;recorded:number;retries:number;activeSeconds:number;bestVictories:number[]};
};
type Props = {
 language:'de'|'en';ledger:Ledger;view:'menu'|'setup'|'play';busy:boolean;
 run:{hero:number;act:number;room:number;phase:string}|null;
 heroes:{id:number;name:string;nameDe:string}[];hero:number;setHero:(id:number)=>void;
 start:()=>void;resume:()=>void;menu:()=>void;send:(action:string,value?:number)=>void;
 children?:React.ReactNode;
};
// Existing packaged unit atlases; narrative NPCs have no dedicated story art yet.
const npcUnits:Record<string,number>={mara:13,dealer:24,merchant:4,clock:26,prince:28,nils:1};
export function ledgerScene(page:string,act:number){
 if(page.startsWith('S00')||page.startsWith('S08')||!page||page==='complete')return '/gambit/pixel-pack/treasure-hoard.png';
 if(page.startsWith('S02.shrine')||page.startsWith('S02.choice'))return '/gambit/pixel-pack/mist-forest.png';
 if(page.startsWith('S03')||page.startsWith('S04'))return page.startsWith('S04')?'/gambit/scenes/act-2.png':'/gambit/pixel-pack/treasure-hoard.png';
 if(page.startsWith('S05'))return '/gambit/scenes/act-2.png';
 if(page.startsWith('S06')||page.startsWith('S07'))return '/gambit/scenes/act-3-wide.png';
 return '/gambit/scenes/act-'+Math.max(1,Math.min(3,act))+'.png';
}
function LedgerActor({hero,enemy,side,speaking,label}:{hero:number;enemy?:number;side:'left'|'right';speaking:boolean;label:string}){
 return <div className={'ledger-actor '+side+(speaking?' speaking':' listening')} data-ledger-actor={side} data-ledger-unit={unitName(hero,enemy)} data-speaking={speaking?'true':'false'} aria-hidden="true"><div className="ledger-actor-aura"/><div className="ledger-actor-shadow"/><div className="ledger-actor-sprite"><GambitPortrait hero={hero} enemy={enemy}/></div><span className="ledger-actor-label">{label}</span></div>;
}
const cast:Record<string,Copy> = {
 mara:{de:'Mara Venn',en:'Mara Venn'},you:{de:'Du',en:'You'},dealer:{de:'Der erste Dealer',en:'The First Dealer'},
 merchant:{de:'Händler',en:'Merchant'},clock:{de:'Der Uhrenkaiser',en:'The Clock Emperor'},
 prince:{de:'Der Mitternachtsfürst',en:'The Midnight Prince'},nils:{de:'Nils Venn',en:'Nils Venn'}
};
export function LedgerPanel({language,ledger,view,busy,run,heroes,hero,setHero,start,resume,menu,send,children}:Props){
 const de=language==='de',t=(en:string,ger:string)=>de?ger:en;
 const {page,line,career}=ledger;
 const name=t('The Last Hand Ledger','Das Buch der letzten Hand');
 const heading=useRef<HTMLHeadingElement>(null);
 const [previous,setPrevious]=useState<{text:string;speaker:string}|null>(null),[repeat,setRepeat]=useState(false);
 const last=useRef<{text:string;speaker:string}|null>(null);
 useEffect(()=>{
   setRepeat(false);setPrevious(last.current);last.current=line?{text:line[language],speaker:line.speaker}:null;
 },[page,view,language,line?.de]);
 useEffect(()=>{if(!busy)heading.current?.focus();},[page,view,busy]);
 const displayedSpeaker=repeat&&previous?previous.speaker:line?.speaker??'scene';
 const speaker=cast[displayedSpeaker]?.[language];
 const title=view==='menu'?name:view==='setup'?t('Choose your champion','Wähle deinen Helden'):
   displayedSpeaker==='chapter'?(repeat?previous?.text:line?.[language])??name:speaker??(line?t('Narration','Erzählung'):name);
 const active=run&&page!=='complete',selectedHero=view==='setup'?hero:run?.hero??hero;
 const heroName=heroes.find(h=>h.id===selectedHero),heroLabel=heroName?(de?heroName.nameDe:heroName.name):t('Champion','Held');
 const isDialogue=view==='play',npc=isDialogue?npcUnits[displayedSpeaker]:undefined;
 const chapter=page.startsWith('S08')||page==='complete'?3:page.startsWith('S06')||page.startsWith('S07')?3:page.startsWith('S04')||page.startsWith('S05')?2:run?.act??1;
 const places=de?['Samtkatakomben','Goldruinen','Astralhof']:['Velvet Catacombs','Gilded Ruins','Astral Court'];
 const location=page.startsWith('S00')||page.startsWith('S08')||!page||page==='complete'?(page.startsWith('S08')||page==='complete'?t('The club · Dawn','Der Club · Morgengrauen'):t('The club · After closing','Der Club · Nach Geschäftsschluss')):places[chapter-1]??name;
 const background=ledgerScene(page,chapter),isChapter=isDialogue&&displayedSpeaker==='chapter',showHero=!isChapter;
 const showMotif=isDialogue&&!isChapter&&displayedSpeaker==='scene';
 const motif=page.startsWith('S08')?'morning':page.startsWith('S07')?'book':page.startsWith('S05')?'clock':page.startsWith('S03.receipt')||page.startsWith('S03.kept')?'receipt':page.startsWith('S04')?'list':'chip';
 return <section className={'ledger-panel ledger-cinematic ledger-'+motif+(isChapter?' ledger-chapter':'')} data-ledger-page={page} data-ledger-view={view} data-ledger-speaker={displayedSpeaker} data-ledger-hero={selectedHero} style={{'--ledger-accent':themes[selectedHero]?.light??themes[0].light} as CSSProperties}>
 <div className="ledger-background" key={background} style={{backgroundImage:'url('+background+')'}} aria-hidden="true"/>
 <div className="ledger-vignette" aria-hidden="true"/>
 <div className="ledger-ambient" aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{left:((i*37+7)%100)+'%',top:((i*61+13)%86)+'%',animationDelay:-(i%9)*.8+'s',animationDuration:5+i%5+'s'}}/>)}</div>
 <div className="ledger-location"><span><Icon kind="map"/>{location}</span><small>{t('THE LAST HAND LEDGER','DAS BUCH DER LETZTEN HAND')}{isDialogue?' · '+t('CHAPTER','KAPITEL')+' '+chapter+'/3':''}</small></div>
 <div className="ledger-stage" data-ledger-stage>
 {showHero&&<LedgerActor hero={selectedHero} side="left" speaking={isDialogue?displayedSpeaker==='you':true} label={heroLabel}/>}
 {npc!==undefined&&<LedgerActor key={displayedSpeaker} hero={selectedHero} enemy={npc} side="right" speaking label={speaker??''}/>}
 {showMotif&&<div className="ledger-illustration" aria-hidden="true"><i/><b/></div>}
 {isChapter&&<div className="ledger-chapter-title" aria-hidden="true"><Icon kind="cards"/><small>{t('CHAPTER','KAPITEL')} {chapter}/3</small><strong>{title}</strong></div>}
 </div>
 <article className="ledger-dialogue">
 <div className="ledger-dialogue-header"><h1 ref={heading} tabIndex={-1}>{title}</h1><small>{view==='play'?isChapter?t('Chapter','Kapitel'):line?.options.length===1?t('Dialogue','Dialog'):line?t('Decision','Entscheidung'):t('Story','Geschichte'):t('Midnight Gambit · Story','Midnight Gambit · Geschichte')}</small></div>
 {view==='menu'?<>
 <p>{t('After closing, a black chip rolls across table seven. Beneath it lies a debt with a name that is wearing thin.','Nach Geschäftsschluss rollt ein schwarzer Jeton über Tisch sieben. Darunter liegt ein Schuldschein mit einem Namen, der verblasst.')}</p>
 {active?<button disabled={busy} data-ledger-resume onClick={resume}>{t('Continue story','Geschichte fortsetzen')} · {places[run.act-1]} · {run.room}</button>:
 <button disabled={busy} data-ledger-new onClick={start}>{t('Begin story','Geschichte beginnen')}</button>}
 {career.starts>0&&<details><summary>{t('Story career','Story-Karriere')}</summary>
 <p>{t('Completed stories','Abgeschlossene Geschichten')} · {career.opened+career.recorded}<br/>{t('Ledger opened','Buch geöffnet')} · {career.opened}<br/>{t('Names recorded','Namen ausgetragen')} · {career.recorded}<br/>{t('Battle retries','Kampf-Wiederholungen')} · {career.retries}<br/>{t('Active battle time','Aktive Kampfzeit')} · {Math.floor(career.activeSeconds/60)} min</p>
 {heroes.map(h=><div key={h.id}>{de?h.nameDe:h.name} · {career.bestVictories[h.id]} {t('battles won','gewonnene Kämpfe')}</div>)}</details>}</>:
 view==='setup'?<><div className="ledger-heroes">{heroes.map(h=><button type="button" key={h.id} data-ledger-hero-choice={h.id} onClick={()=>setHero(h.id)} aria-pressed={hero===h.id}><GambitPortrait hero={h.id} portrait/>{hero===h.id?'✓ ':''}{de?h.nameDe:h.name}</button>)}</div><button disabled={busy} data-ledger-start onClick={()=>send('start')}>{t('Begin story','Geschichte beginnen')}</button></>:
 line?<>{displayedSpeaker!=='chapter'&&<p className="ledger-line" data-ledger-line aria-live="polite">{repeat?previous?.text:line[language]}</p>}
 {children}<div className="ledger-actions">{repeat?<button onClick={()=>setRepeat(false)}>{t('Current line','Aktuelle Zeile')}</button>:line.options.map((o,i)=><button key={page+i} disabled={busy} onClick={()=>send('line',i)}><span className="ledger-choice-marker" aria-hidden="true">{line.options.length>1?String(i+1).padStart(2,'0'):'✦'}</span><span>{o[language]}</span><Icon kind="spark"/></button>)}</div>
 <div className="ledger-quiet">{previous&&!repeat&&<button disabled={busy} onClick={()=>setRepeat(true)}>{t('Repeat last line','Letzte Zeile wiederholen')}</button>}
 {['S00.chairs','S00.mara','S00.who','S00.paper','S00.brother','S00.forget'].includes(page)&&<button disabled={busy} data-ledger-skip onClick={()=>send('skip')}>{t('Skip intro','Intro überspringen')}</button>}</div></>:
 run?.phase==='lost'?<><p>{t('The table won’t take a second stake. But it hasn’t struck you from the ledger yet.','Der Tisch nimmt keinen zweiten Einsatz. Aber er hat dich auch noch nicht aus dem Buch gestrichen.')}</p><button disabled={busy} onClick={()=>send('retry')}>{t('Retry battle','Kampf erneut versuchen')}</button><button onClick={menu}>{t('Story menu','Zum Storymenü')}</button></>:
 <><p>{t('Names restored','Namen zurückgebracht')} · {ledger.ending===0?t('The ledger is open','Das Buch ist offen'):t('An archive with a witness','Ein Archiv mit Zeugin')}</p><button onClick={menu}>{t('Story menu','Zum Storymenü')}</button></>}
 </article></section>;
}
