import {useMemo,useState} from 'react';
import type {ChallengeStatus,ChallengesSnapshot,ChallengeEntry} from './recordsBridge';
import './records.css';
import {arcadeGames} from './arcadeCatalog';
import './grandCareer.css';
import {portraitPath} from './Cosmetics';

type Props={
  data:ChallengesSnapshot;loaded:boolean;language:'en'|'de';pending:string|null;
  onBack:()=>void;onClaim:(id:string)=>void;onClaimAll:()=>void;
};
const statuses:{id:ChallengeStatus;en:string;de:string}[]=[
  {id:'all',en:'All',de:'Alle'},
  {id:'ready',en:'Ready to claim',de:'Abholbereit'},
  {id:'progress',en:'In progress',de:'In Arbeit'},
  {id:'claimed',en:'Claimed',de:'Abgeholt'},
  {id:'unclaimed',en:'Unclaimed',de:'Nicht abgeholt'},
];
const categoryIcons:Record<string,string>={
  'Civic Horizon':'▥','Velvet Billiards':'⑧','Pinball Works':'◉','Bounce':'●',
  Frankenstein:'ϟ',Roulette:'◉','Sunset Ruby':'♦','Casino Empire':'♛',Scratchcards:'▧','Legacy achievements':'⚔','Midnight Gambit':'♠','Collection Album':'▤',Mastery:'♕',
  Blackjack:'♠',"Texas Hold'em":'♣','Midnight Reels':'▣','The Hollow Manor':'☽','Neon Vault':'◇','Nine Lives':'●',
  'Fivefold Dice':'⚄',Sudoku:'▦','Word Search':'⌕',Memory:'✦',Solitaire:'♣',
  Jigsaw:'◈','Arcade Games':'✦','Midnight Merge':'♛','Iron Bastion':'♜','Minefield':'✺','Chess':'♞','Royal Jewels':'💎','Mahjong Garden':'▦','Nonograms':'▧',Adventure:'⚔',Lifetime:'♜',Prestige:'♕',
};
const groups=[
  {id:'casino',de:'Casino-Spiele',en:'Casino games',categories:['Blackjack','Roulette',"Texas Hold'em",'Fivefold Dice','Midnight Reels','The Hollow Manor','Neon Vault','Nine Lives','Sunset Ruby','Frankenstein','Scratchcards']},
  {id:'lounge',de:'Chill Lounge',en:'Chill Lounge',categories:['Sudoku','Word Search','Memory','Jigsaw','Solitaire','Iron Bastion','Minefield','Chess','Royal Jewels','Mahjong Garden','Nonograms','Velvet Billiards','Pinball Works','Bounce','Adventure']},
  {id:'worlds',de:'Spielwelten & Arcade',en:'Worlds & arcade',categories:['Midnight Merge','Casino Empire','Midnight Gambit','Civic Horizon','Legacy achievements','Arcade Games']},
  {id:'profile',de:'Sammlung & Meisterschaft',en:'Collection & mastery',categories:['Collection Album','Mastery','Lifetime','Prestige']},
] as const;
const labelCategory=(category:string,de:boolean)=>category==='Solitaire'?'Solitaire Collection':de?({'Lifetime':'Lebenszeit','Word Search':'Wortsuche','Collection Album':'Sammelalbum','Scratchcards':'Rubbellose','Mastery':'Meisterschaft'} as Record<string,string>)[category]??category:category;
const entryCategory=(entry:ChallengeEntry)=>entry.isAdventure?'Adventure':entry.category;
const rewardName=(entry:ChallengeEntry,de:boolean)=>({Title:de?'Exklusiver Titel':'Exclusive title',Frame:de?'Exklusiver Rahmen':'Exclusive frame',Portrait:de?'Exklusives Porträt':'Exclusive portrait',CardSet:de?'Exklusives Kartenset':'Exclusive card set',DiceSet:de?'Exklusiver Würfelskin':'Exclusive dice set'}[entry.cosmeticRewardKind??'Portrait']);
const pct=(v:number)=>Math.round(Math.max(0,Math.min(1,v))*100);
function Card({entry,de,pending,onClaim}:{
  entry:ChallengeEntry;de:boolean;pending:boolean;onClaim:(id:string)=>void;
}){
  const ready=entry.canClaim;
  const label=entry.claimed?(entry.automaticallyAwarded?(de?'Vergeben':'Awarded'):(de?'Abgeholt':'Claimed'))
    :ready?(de?'Bereit':'Ready'):(de?'In Arbeit':'In progress');
  return <article data-challenge-id={entry.id}
    className={'record-challenge '+(ready?'record-ready ':entry.claimed?'record-claimed ':'')+(entry.isEndgame?'record-endgame':'')}>
    <header className="record-challenge-head">
      <span>{categoryIcons[entryCategory(entry)]||'✦'} &nbsp; {labelCategory(entryCategory(entry),de)}</span>
      <span className={'challenge-state '+(ready?'ready':entry.claimed?'claimed':'')}>{entry.isEndgame?'✧ ENDGAME · ':''}{label}</span>
    </header>
    <h3>{entry.name}</h3>
    <p className="challenge-description">{entry.description}</p>
    <div className="challenge-progress">
      <div><span>{de?'Fortschritt':'Progress'}</span><strong>{entry.progressLabel} / {entry.goalLabel}</strong></div>
      <div className="challenge-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={pct(entry.fraction)}><span style={{width:pct(entry.fraction)+'%'}}/></div>
    </div>
    <footer className="challenge-reward">
      <div>
        <strong>◆ {entry.coinReward.toLocaleString('en-US')}</strong>
        {entry.pack&&<small>+ {entry.pack} {de?'Paket':'pack'}</small>}
        {entry.cosmeticReward&&<span className="challenge-portrait-reward">
          {(!entry.cosmeticRewardKind||entry.cosmeticRewardKind==='Portrait')&&entry.cosmeticRewardVariant&&<img src={portraitPath(entry.cosmeticRewardVariant)} alt="" loading="lazy"/>}
          <small>+ {rewardName(entry,de)}: {entry.cosmeticReward}</small>
        </span>}
        {entry.automaticallyAwarded&&<small>{de?'Automatisch beim Puzzeln vergeben':'Automatically awarded in Jigsaw Puzzle'}</small>}
      </div>
      <button type="button" disabled={!ready||pending} onClick={()=>onClaim(entry.id)}
        className={'record-claim '+(ready?'available':'')} aria-label={label+': '+entry.name}>
        {pending?'…':ready?(de?'Abholen':'Claim'):entry.claimed?'✓ '+(de?'Erhalten':'Claimed'):'—'}
      </button>
    </footer>
  </article>;
}
export function ModernChallenges({data,loaded,language,pending,onBack,onClaim,onClaimAll}:Props){
  const de=language==='de';
  const [category,setCategory]=useState('All');
  const [status,setStatus]=useState<ChallengeStatus>('all');
  const [query,setQuery]=useState('');
  const [scope,setScope]=useState('all');
  const [sort,setSort]=useState('progress');
  const [masteryOnly,setMasteryOnly]=useState(false);
  const [exclusiveOnly,setExclusiveOnly]=useState(false);
  const categoryCounts=useMemo(()=>{
    const result=new Map<string,{total:number;complete:number;ready:number}>();
    for(const entry of data.entries){const key=entryCategory(entry);const count=result.get(key)??{total:0,complete:0,ready:0};
      count.total++;if(entry.complete)count.complete++;if(entry.canClaim)count.ready++;result.set(key,count);}
    return result;
  },[data.entries]);
  const [masteryGame,setMasteryGame]=useState('');
  const [page,setPage]=useState(0);
  const all=useMemo(()=>{
    const text=query.trim().toLocaleLowerCase();
    const group=groups.find(g=>g.id===scope);
    return data.entries.filter(e=>(category==='All'||entryCategory(e)===category)
      &&(!masteryGame||e.id.startsWith('arcade-'+masteryGame+'-'))
      &&(!group||group.categories.some(c=>c===entryCategory(e)))
      &&(!masteryOnly||e.isEndgame)&&(!exclusiveOnly||!!e.cosmeticReward)
      &&(!text||(e.name+' '+e.description+' '+e.category+(e.isEndgame?' endgame':'')).toLocaleLowerCase().includes(text))
      &&(status==='all'||status==='ready'&&e.canClaim||status==='progress'&&!e.complete&&!e.claimed
        ||status==='claimed'&&e.claimed||status==='unclaimed'&&!e.claimed))
      .sort((a,b)=>(a.claimed?2:a.canClaim?0:1)-(b.claimed?2:b.canClaim?0:1)
        ||(sort==='reward'?b.coinReward-a.coinReward:sort==='progress'?b.fraction-a.fraction:0)
        ||entryCategory(a).localeCompare(entryCategory(b))||a.name.localeCompare(b.name));
  },[data.entries,category,status,query,scope,sort,masteryOnly,exclusiveOnly,masteryGame]);
  const pageSize=12;
  const maxPage=Math.max(0,Math.ceil(all.length/pageSize)-1);
  const current=Math.min(page,maxPage);
  const shown=all.slice(current*pageSize,(current+1)*pageSize);
  const resetPage=()=>setPage(0);
  if(!loaded)return <main className="record-page" aria-label="Challenges" aria-busy="true">
    <div className="record-page-scroll">
      <button className="shop-back" type="button" onClick={onBack}>‹ {de?'Zurück zur Lobby':'Back to lobby'}</button>
      <p className="record-empty" role="status">{de?'Aufgaben werden geladen…':'Loading your challenges…'}</p>
    </div>
  </main>;
  return <main className="record-page" aria-label={de?'Challenges':'Challenges'}>
    <div className="record-page-scroll">
      <header className="record-hero challenge-hero">
        <div className="record-hero-copy">
          <button className="shop-back" type="button" onClick={onBack}>‹ {de?'Zurück zur Lobby':'Back to lobby'}</button>
          <span className="shop-section-label">THE MIDNIGHT CLUB · YOUR ACHIEVEMENTS</span>
          <h1>{de?'Jede Nacht zählt.':'Make every night count.'}</h1>
          <p>{de?'Neue Meilensteine, seltene Belohnungen und große Ziele in all deinen Spielen.':
            'Every table, every game, every milestone. Your rewards are waiting.'}</p>
        </div>
        <div className="record-hero-symbol" aria-hidden="true">♛</div>
        <div className="record-hero-side">
          <span>{de?'BEREIT ZUM ABHOLEN':'READY TO CLAIM'}</span>
          <strong>{data.ready}</strong>
          <small>◆ {data.readyCoins.toLocaleString('en-US')} {de?'Münzen verfügbar':'coins available'}</small>
        </div>
      </header>
      <div className="record-summary">
        <div><span>{de?'ERFOLGE':'ALL CHALLENGES'}</span><strong>{data.total}</strong></div>
        <div><span>{de?'ABGESCHLOSSEN':'COMPLETED'}</span><strong>{data.complete}</strong></div>
        <div><span>{de?'BELOHNUNGEN ERHALTEN':'REWARDS CLAIMED'}</span><strong>{data.claimed}</strong></div>
        <div><span>{de?'GESAMTFORTSCHRITT':'COMPLETION'}</span>
          <strong>{data.total?Math.round(data.complete/data.total*100):0}%</strong></div>
      </div>
      {loaded&&<details className="career-mastery">
        <summary>{de?'Spiel-Meisterschaften':'Game mastery'} <small>{de?'Fortschritt aus echten Challenges':'Progress from actual challenges'}</small></summary>
        <div className="career-grid">
          {[...Array.from(categoryCounts).filter(([id])=>!['Lifetime','Prestige','Mastery','Collection Album','Arcade Games'].includes(id)).map(([id,count])=>({id,name:labelCategory(id,de),count,arcade:false})),
            ...arcadeGames.map(game=>{const entries=data.entries.filter(e=>e.id.startsWith('arcade-'+game.id+'-'));return {id:game.id,name:game.name,arcade:true,count:{total:entries.length,complete:entries.filter(e=>e.complete).length,ready:entries.filter(e=>e.canClaim).length}};}).filter(g=>g.count.total>0)]
            .map(({id,name,count,arcade})=>{const progress=count.total?count.complete/count.total:0;const rank=progress===1?6:Math.floor(progress*6);
              return <button key={id} type="button" className="career-mastery-card" onClick={()=>{setScope('all');setCategory(arcade?'Arcade Games':id);setMasteryGame(arcade?id:'');setQuery('');setStatus('all');setMasteryOnly(false);setExclusiveOnly(false);resetPage();}}>
                <strong>{name}</strong><span>{['I','II','III','IV','V','VI','VII'][rank]} · {count.complete}/{count.total}</span>
                <div className="challenge-progress-track"><span style={{width:Math.round(progress*100)+'%'}}/></div>
                <small>{count.ready>0?'✦ '+count.ready+' '+(de?'abholbereit':'ready'):Math.round(progress*100)+'%'}</small>
              </button>})}
        </div>
      </details>}
      <section className="record-filters" aria-label={de?'Challenges filtern':'Challenge filters'}>
        <div className="record-filter-title">
          <div><span className="shop-section-label">YOUR CHALLENGE BOARD</span>
            <h2>{de?'Deine Aufgaben':'The Challenge Board'}</h2></div>
          <button type="button" className="record-claim-all" disabled={!loaded||data.ready===0||pending!==null}
            onClick={onClaimAll}>✦ {de?'Alle abholen':'Claim all'} · ◆ {data.readyCoins.toLocaleString('en-US')}</button>
        </div>
        <p className="record-help">{de?
          '„Alle abholen“ berücksichtigt auch Aufgaben außerhalb deiner aktuellen Filter.':
          'Claim all includes every ready reward, even those hidden by your filters.'}</p>
        <div className="record-challenge-scopes" aria-label={de?'Spielbereiche':'Game groups'}>
          {[{id:'all',de:'Alle Bereiche',en:'All areas'},...groups].map(group=>
            <button type="button" className={'record-category '+(scope===group.id?'active':'')} key={group.id}
              aria-pressed={scope===group.id} onClick={()=>{setScope(group.id);setCategory('All');setMasteryGame('');resetPage();}}>
              {de?group.de:group.en}</button>)}
        </div>
        <div className="record-category-list record-challenge-categories">
          {['All',...new Set(['Adventure',...data.categories])].filter(c=>c==='All'||scope==='all'||
            groups.find(g=>g.id===scope)?.categories.some(k=>k===c)).map(c=>{
              const count=categoryCounts.get(c);
              return <button type="button" key={c} data-challenge-category={c} aria-pressed={category===c}
                className={'record-category '+(category===c?'active':'')}
                onClick={()=>{setCategory(c);setMasteryGame('');resetPage();}}>
                <span aria-hidden="true">{categoryIcons[c]||'✦'}</span> {c==='All'?(de?'Alle Spiele':'All games'):labelCategory(c,de)}
                {count&&<small>{count.complete}/{count.total}{count.ready>0?' · ✦ '+count.ready:''}</small>}
              </button>;
          })}
        </div>
        <div className="record-filter-bottom">
          <label className="record-search"><span className="sr-only">{de?'Aufgaben suchen':'Search challenges'}</span>
            <span aria-hidden="true">⌕</span><input type="search" value={query} onChange={e=>{setQuery(e.target.value);resetPage();}}
              placeholder={de?'Aufgaben durchsuchen…':'Search challenges…'}/></label>
          <label className="record-select">{de?'Status':'Status'}<select value={status}
            onChange={e=>{setStatus(e.target.value as ChallengeStatus);resetPage();}}>
            {statuses.map(s=><option key={s.id} value={s.id}>{de?s.de:s.en}</option>)}
          </select></label>
          <label className="record-select">{de?'Sortierung':'Sort by'}<select value={sort} onChange={e=>{setSort(e.target.value);resetPage();}}>
            <option value="progress">{de?'Fortschritt':'Progress'}</option><option value="reward">{de?'Belohnung':'Reward'}</option><option value="name">{de?'Kategorie & Name':'Category & name'}</option>
          </select></label>
          <button type="button" className="record-reset" onClick={()=>{setCategory('All');setMasteryGame('');setScope('all');setQuery('');setStatus('all');setSort('progress');setMasteryOnly(false);setExclusiveOnly(false);setPage(0);}}>
            {de?'Zurücksetzen':'Reset filters'}</button>
        </div>
        <div className="record-challenge-special"><label><input type="checkbox" checked={masteryOnly} onChange={e=>{setMasteryOnly(e.target.checked);resetPage();}}/> {de?'Nur Endgame':'Endgame only'}</label><label><input type="checkbox" checked={exclusiveOnly} onChange={e=>{setExclusiveOnly(e.target.checked);resetPage();}}/> {de?'Exklusive Belohnungen':'Exclusive rewards'}</label></div>
      </section>
      <div className="record-list-head"><h2>{de?'Meilensteine':'Milestones'}</h2>
        <span>{all.length} {de?'Ergebnisse':'results'}</span></div>
      {
      all.length===0?<p className="record-empty">{de?'Keine passenden Aufgaben gefunden.':'No challenges match those filters.'}</p>:
      <section className="record-challenge-grid">
        {shown.map(entry=><Card key={entry.id} entry={entry} de={de}
          pending={pending===entry.id||pending==='all'} onClaim={onClaim}/>)}
      </section>}
      {all.length>pageSize&&<nav className="record-pagination" aria-label="Challenge pages">
        <span>{de?'Seite':'Page'} {current+1} / {maxPage+1}</span>
        <button type="button" disabled={current===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>
          ‹ {de?'Zurück':'Previous'}</button>
        <button type="button" disabled={current>=maxPage} onClick={()=>setPage(p=>Math.min(maxPage,p+1))}>
          {de?'Weiter':'Next'} ›</button>
      </nav>}
    </div>
  </main>;
}
