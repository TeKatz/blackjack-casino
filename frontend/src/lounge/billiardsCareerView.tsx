import {useState} from 'react';
import {PoolArtwork} from './billiardsArtwork';
import {cosmetics,hasTrick,trickCount,wins,hasPrestige,prestigeCount} from './billiardsCareer';
import type {Career,Style} from './billiardsCareer';
import {chapters,trickLayout} from './billiardsTricks';
export function BilliardsCareerView({page,language,career,masteryPoints,onTrick,onStyle}:{page:'tricks'|'style'|'stats';language:'en'|'de';career:Career;masteryPoints:number;onTrick:(i:number)=>void;onStyle:(kind:keyof Style,id:string)=>void}){
 const de=language==='de',tr=(en:string,ger:string)=>de?ger:en,f=career.facts;
 const [chapter,setChapter]=useState(0),[kind,setKind]=useState<keyof Style>('cue');
 const completed=trickCount(f),prestige=prestigeCount(f),totalWins=wins(f);
 if(page==='tricks'){
  const group=chapters[chapter],start=chapter*10;
  return <section className="billiards-career-page"><header><div><small>TRICKSHOT COLLECTION</small><h2>{tr('The fifty shots','Die fünfzig Stöße')}</h2></div><strong>{prestige} / 50 ✦ Prestige</strong></header>
   <div className="billiards-chapters">{chapters.map((c,i)=><button key={i} aria-pressed={chapter===i} onClick={()=>setChapter(i)}><small>0{i+1}</small><strong>{c[language]}</strong><span>{Array.from({length:10},(_,j)=>hasPrestige(f,i*10+j)).filter(Boolean).length}/10</span></button>)}</div>
   <p>{group.desc[de?1:0]} {tr('Prestige clears unlock animated cosmetics. Previously earned MP and clears stay intact. First-ever clears award MP.','Prestige-Abschlüsse schalten animierte Kosmetik frei. Bisherige MP und Abschlüsse bleiben erhalten. Nur erstmalige Abschlüsse geben MP.')}</p>
   <div className="billiards-levels" key={chapter}>{Array.from({length:10},(_,j)=>start+j).map(i=><button key={i} className="billiards-level" data-complete={hasPrestige(f,i)} data-legacy={hasTrick(f,i)&&!hasPrestige(f,i)} onClick={()=>onTrick(i)}><div className="billiards-level-art"><PoolArtwork kind="trick" design={String(i)} layout={trickLayout(i)}/></div><div className="billiards-level-number"><small>{tr('SHOT','STOSS')}</small><strong>{String(i+1).padStart(2,'0')}</strong></div><span>{hasPrestige(f,i)?'✦':hasTrick(f,i)?tr('Upgrade','Aufwerten'):tr('Play','Spielen')}</span><em>{hasPrestige(f,i)?tr('Prestige clear','Prestige gelöst'):hasTrick(f,i)?tr('Prestige · MP earned','Prestige · MP erhalten'):(30+15*chapter)+' MP'}</em></button>)}</div>
  </section>;
 }
 if(page==='style'){
  const labels={cue:tr('Cues','Queues'),table:tr('Tables','Tische'),balls:tr('Ball sets','Kugelsets')};
  return <section className="billiards-career-page"><header><div><small>THE PRIVATE COLLECTION</small><h2>{tr('Make it yours','Mach es zu deinem Spiel')}</h2></div><strong>{Object.values(cosmetics).flat().filter(item=>item.unlock(f)) .length}/{Object.values(cosmetics).flat().length} {tr('unlocked','freigeschaltet')}</strong></header>
   <div className="billiards-style-tabs">{(['cue','table','balls'] as const).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>setKind(k)}>{labels[k]}</button>)}</div>
   <div className="billiards-collection" key={kind}>{cosmetics[kind].map(item=>{const unlocked=item.unlock(f),active=career.style[kind]===item.id;
    return <article key={item.id} data-equipped={active} data-prestige={item.prestige===true} data-design={item.id}><div className="billiards-showroom-art"><PoolArtwork kind={kind} design={item.id}/>{item.prestige&&<div className="billiards-prestige-glimmer" aria-hidden="true"><i/><i/><i/></div>}<span className="billiards-showroom-label">{active?tr('EQUIPPED','AUSGERÜSTET'):unlocked?tr('AVAILABLE','VERFÜGBAR'):tr('CAREER UNLOCK','KARRIERE-UNLOCK')}</span></div><h3>{item.name}</h3>{item.prestige&&<small className="billiards-prestige-tag">✦ {tr('Animated prestige','Animiertes Prestige')}</small>}<p>{item.requirement[de?1:0]}</p><button disabled={!unlocked||active} onClick={()=>onStyle(kind,item.id)}>{active?tr('Equipped','Ausgerüstet'):unlocked?tr('Equip','Auswählen'):tr('Locked','Gesperrt')}</button></article>;
   })}</div>
  </section>;
 }
 const stats:[string,number|string][]=[
 [tr('AI matches','KI-Partien'),f.matches],[tr('Victories','Siege'),totalWins],[tr('Losses','Niederlagen'),Math.max(0,f.matches-totalWins)],[tr('Win rate','Siegquote'),f.matches?Math.round(totalWins/f.matches*100)+'%':'—'],
 ['8-Ball · '+tr('wins','Siege'),f['eight-wins']],['9-Ball · '+tr('wins','Siege'),f['nine-wins']],[tr('Shots','Stöße'),f.shots],[tr('Potting rate','Trefferquote'),f.shots?Math.round(f['scoring-shots']/f.shots*100)+'%':'—'],
 [tr('Balls pocketed','Kugeln versenkt'),f.pots],[tr('Best visit','Beste Aufnahme'),f['best-run']],[tr('Fouls','Fouls'),f.fouls],[tr('Local matches','Lokale Partien'),f['local-matches']],
 [tr('Casual wins','Einsteigersiege'),f['casual-wins']],[tr('Club wins','Clubspielersiege'),f['club-wins']],[tr('Expert wins','Expertensiege'),f['expert-wins']],[tr('Trickshots / Prestige','Trickshots / Prestige'),completed+'/50 · '+prestige+'/50']
 ];
 return <section className="billiards-career-page"><header><div><small>PLAYER RECORD</small><h2>{tr('Your career','Deine Karriere')}</h2></div><strong>{masteryPoints.toLocaleString(language)} MP</strong></header><div className="billiards-career-stats">{stats.map(([label,value])=><article key={label}><span>{label}</span><strong>{typeof value==='number'?value.toLocaleString(language):value}</strong></article>)}</div><p>{tr('Match statistics count your own shots against AI. Local matches and trickshots are tracked separately.','Partiestatistiken zählen deine eigenen Stöße gegen die KI. Lokale Partien und Trickshots werden separat erfasst.')}</p></section>;
}
