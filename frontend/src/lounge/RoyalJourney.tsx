import {useState,useMemo} from 'react';
import type {CSSProperties,FormEvent} from 'react';
import {jewelColorGoals,completedLevel} from './jewelsBridge';
import type {JewelLevel,JewelState} from './jewelsBridge';
import {ShapePreview,ObstacleMark,shapeNames,terrainNames} from './jewelMechanics';
import type {JewelObstacle} from './jewelMechanics';
import {gemArt,gemNames} from './royalJewelsArt';

type Language='en'|'de';
type Room={id:number;name:string;chapter:number;levels:JewelLevel[]};
type Chapter={id:number;name:string;rooms:Room[]};
export const journeyPageSize=10;
const roomColors=['#78bc91','#d77c90','#86b5e5','#ba9ade','#e6c27a','#d7bb8b','#91a3ba','#f3be58','#55b8ac','#d4a0b7'];
const roomGems=[1,2,3,4,5,0,3,5,1,4];
export function journeyIndex(levels:JewelLevel[]):Chapter[]{
 const chapters:Chapter[]=[];
 for(const level of levels){
  let chapter=chapters[chapters.length-1];
  if(!chapter||chapter.id!==level.chapter){chapter={id:level.chapter,name:level.chapterName,rooms:[]};chapters.push(chapter);}
  let room=chapter.rooms[chapter.rooms.length-1];
  if(!room||room.id!==level.room){room={id:level.room,name:level.roomName,chapter:chapter.id,levels:[]};chapter.rooms.push(room);}
  room.levels.push(level);
 }
 return chapters;
}
export function journeyPoints(count:number){
 const columns=Math.max(1,Math.ceil(count/2));
 return Array.from({length:count},(_,i)=>{
  const row=Math.floor(i/columns),column=row===0?i%columns:columns-1-i%columns;
  return {x:columns===1?50:12+76*column/(columns-1),y:count===1?50:row===0?28:72};
 });
}
const integer=(n:number)=>n.toLocaleString();
const layoutLabel=(level:JewelLevel,language:Language)=>level.layoutName||shapeNames[level.shape][language==='de'?1:0];
function LevelGoals({level,language}:{level:JewelLevel;language:Language}){
 const de=language==='de';
 const obstacles:[JewelObstacle,number][]=[['frost',level.frostGoal],['chains',level.chainGoal],['marble',level.marbleGoal],['seals',level.sealGoal],['treasure',level.treasureGoal]];
 return <div className="journey-goals">
 {level.score>0&&<div><span className="journey-goal-symbol">✦</span><span>{de?'Punkte':'Score'}</span><b>{integer(level.score)}</b></div>}
 {jewelColorGoals(level).filter(g=>g.goal>0).map(({color,goal:n})=><div key={color}><img src={gemArt[color]} alt=""/><span>{gemNames[color][de?1:0]}</span><b>{n}</b></div>)}
 {obstacles.filter(([,n])=>n>0).map(([kind,n])=><div key={kind}><ObstacleMark kind={kind}/><span>{terrainNames[kind][de?1:0]}</span><b>{n}</b></div>)}
 </div>;
}
export function RoyalJourney({state:s,language,busy,onStart,onResume}:{state:JewelState;language:Language;busy:boolean;onStart:(level:number,cozy?:boolean)=>void;onResume:()=>void}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en;
 const index=useMemo(()=>journeyIndex(s.levels),[s.levels]);
 const initial=s.levels[Math.max(0,Math.min(s.levels.length-1,s.unlocked-1))];
 const [chapterId,setChapterId]=useState(initial.chapter),[roomId,setRoomId]=useState(initial.room);
 const [selectedId,setSelectedId]=useState(initial.number),[page,setPage]=useState(Math.floor((initial.number-(index.find(c=>c.id===initial.chapter)?.rooms.find(r=>r.id===initial.room)?.levels[0].number??initial.number))/journeyPageSize));
 const [cozy,setCozy]=useState(false);
 const [quick,setQuick]=useState(false),[jump,setJump]=useState(''),[jumpError,setJumpError]=useState(false);
 const chapter=index.find(c=>c.id===chapterId)??index[0],room=chapter.rooms.find(r=>r.id===roomId)??chapter.rooms[0];
 const pageCount=Math.ceil(room.levels.length/journeyPageSize),currentPage=Math.max(0,Math.min(page,pageCount-1));
 const visible=room.levels.slice(currentPage*journeyPageSize,(currentPage+1)*journeyPageSize);
 const selected=visible.find(v=>v.number===selectedId)??visible.find(v=>v.number===s.unlocked)??visible[0];
 const roomStars=room.levels.reduce((sum,v)=>sum+s.stars[v.number-1],0),chapterStars=chapter.rooms.flatMap(r=>r.levels).reduce((sum,v)=>sum+s.stars[v.number-1],0);
 const points=journeyPoints(visible.length),accent=roomColors[(room.id-1)%roomColors.length];
 function goTo(level:JewelLevel){
  const nextChapter=index.find(c=>c.id===level.chapter)!;
  const nextRoom=nextChapter.rooms.find(r=>r.id===level.room)!;
  setChapterId(level.chapter);setRoomId(level.room);
  setPage(Math.floor(nextRoom.levels.findIndex(v=>v.number===level.number)/journeyPageSize));setSelectedId(level.number);setJumpError(false);
 }
 function chooseRoom(next:Room){
  const unlocked=next.levels.find(v=>v.number===s.unlocked);
  goTo(unlocked??next.levels[0]);
 }
 function changeChapter(id:number){
  const next=index.find(c=>c.id===id);if(!next)return;
  chooseRoom(next.rooms.find(r=>r.levels.some(v=>v.number===s.unlocked))??next.rooms[0]);
 }
 function changePage(next:number){
  const target=room.levels[next*journeyPageSize];if(target)goTo(target);
 }
 function jumpTo(e:FormEvent){
  e.preventDefault();const n=Number(jump);
  if(!Number.isSafeInteger(n)||n<1||n>s.levels.length){setJumpError(true);return;}
  goTo(s.levels[n-1]);setJump('');
 }
 const segment=(i:number)=>{const a=points[i],b=points[i+1];if(a.y===b.y)return `M${a.x*10} ${a.y*6} L${b.x*10} ${b.y*6}`;const edge=a.x>50?975:25;return `M${a.x*10} ${a.y*6} C${edge} ${a.y*6},${edge} ${b.y*6},${b.x*10} ${b.y*6}`;};
 return <div className="jewel-menu jewel-journey" data-campaign-chapter={chapter.id} style={{'--journey-accent':accent} as CSSProperties}>
  <section className="jewel-journey-stage">
   <div className="journey-stage-heading"><div><small>{l('CHAPTER','KAPITEL')} {String(chapter.id).padStart(2,'0')} · {chapter.name}</small><h2>{room.name}</h2><p>{chapter.id===2?l('Discover the lost halls, ancient treasures and the legacy of the dynasty.','Entdecke vergessene Hallen, antike Schätze und das Vermächtnis der Dynastie.'):l('Follow the gilded path. Every jewel brings you closer to the next chamber.','Folge dem goldenen Pfad. Jedes Level bringt dich der nächsten Kammer näher.')}</p></div><img src={gemArt[roomGems[(room.id-1)%roomGems.length]]} alt=""/></div>
   <div className="journey-map-plate" data-journey-map data-room={room.id}>
    <svg className="journey-map-background" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
     <defs><pattern id="journey-damask" width="70" height="70" patternUnits="userSpaceOnUse"><path d="M35 2L68 35 35 68 2 35Z M35 13L57 35 35 57 13 35Z" fill="none" stroke="#dac18b" strokeOpacity=".07"/></pattern><linearGradient id="journey-path-gold" x2="1" y2="1"><stop stopColor="#f8e0a7"/><stop offset="1" stopColor="#ae8647"/></linearGradient></defs>
     <rect x="14" y="14" width="972" height="572" rx="14" fill="url(#journey-damask)" stroke="#ae915d" strokeOpacity=".65" strokeWidth="2"/>
     <rect x="24" y="24" width="952" height="552" rx="9" fill="none" stroke="#ae915d" strokeOpacity=".26"/>
     <path d="M50 95V50H95M905 50H950V95M50 505V550H95M905 550H950V505" stroke="#e0c58a" strokeOpacity=".55" fill="none" strokeWidth="3"/>
     {chapter.id===2&&<g opacity=".22" stroke="var(--journey-accent)" fill="none" strokeWidth="2"><path d="M52 170V62H150M850 62H948V170M52 430V538H150M850 538H948V430"/><path d="M370 330L500 218 630 330H370ZM410 330V375H590V330M440 375V330M480 375V330M520 375V330M560 375V330"/><circle cx="500" cy="200" r="20"/><path d="M500 164V150M464 200H450M536 200H550M475 175L465 165M525 175L535 165"/></g>}
     <g opacity=".24" stroke="var(--journey-accent)" fill="none"><path d="M500 20L520 42 500 64 480 42Z M500 536L520 558 500 580 480 558Z"/><circle cx="500" cy="300" r="95" strokeWidth="2"/><circle cx="500" cy="300" r="80" strokeDasharray="3 8"/><path d="M500 226L574 300 500 374 426 300Z"/></g>
     {visible.slice(0,-1).map((v,i)=><g key={v.number}><path d={segment(i)} stroke="#061711" strokeWidth="18" strokeLinecap="round" fill="none"/><path d={segment(i)} stroke={visible[i+1].number<=s.unlocked?'url(#journey-path-gold)':'#827754'} strokeWidth={visible[i+1].number<=s.unlocked?5:3} strokeDasharray={visible[i+1].number<=s.unlocked?undefined:'6 10'} strokeLinecap="round" fill="none"/></g>)}
    </svg>
    <div className="journey-map-label">{l('ROYAL JOURNEY','ROYAL JOURNEY')} · {String(room.id).padStart(2,'0')}</div>
    {visible.map((v,i)=>{
      const locked=v.number>s.unlocked,stars=s.stars[v.number-1],current=v.number===s.unlocked,final=v.number===room.levels[room.levels.length-1].number;
      return <button type="button" className="jewel-map-node" key={v.number} data-map-level={v.number} data-locked={locked} data-current={current} data-completed={completedLevel(s,v.number)} data-cozy-completed={stars===0&&s.cozyCompleted?.[v.number-1]===true} data-final={final} aria-pressed={selected.number===v.number} aria-label={`Level ${v.number}: ${v.name}, ${locked?l('locked','gesperrt'):`${stars}/3 ${l('stars','Sterne')}`}`} onClick={()=>setSelectedId(v.number)} style={{left:points[i].x+'%',top:points[i].y+'%'}}>
       <span className="journey-node-medallion">{final&&<span className="journey-node-crown" aria-hidden="true">♛</span>}<strong>{String(v.number).padStart(2,'0')}</strong>{locked&&<svg className="journey-node-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="currentColor" strokeWidth="2"/></svg>}</span>
       <span className="journey-node-stars" aria-hidden="true">{stars===0&&s.cozyCompleted?.[v.number-1]?'✓ ∞':'★'.repeat(stars)+'☆'.repeat(3-stars)}</span>
       {current&&!locked&&<span className="journey-node-next">{l('NEXT','WEITER')}</span>}
      </button>;
    })}
    <div className="journey-map-caption"><span>{room.levels.filter(v=>completedLevel(s,v.number)).length}/{room.levels.length} {l('completed','abgeschlossen')}</span><span>{roomStars}/{room.levels.length*3} ★</span></div>
   </div>
   <div className="journey-stage-foot"><button type="button" disabled={currentPage===0} onClick={()=>changePage(currentPage-1)}>← {l('Previous','Zurück')}</button><span>{visible[0].number}–{visible[visible.length-1].number} · {currentPage+1}/{pageCount}</span><button type="button" disabled={currentPage+1>=pageCount} onClick={()=>changePage(currentPage+1)}>{l('Next','Weiter')} →</button></div>
  </section>
  <div className="jewel-menu-panel journey-menu-panel">
   <div className="jewel-menu-top"><h2>{l('Campaign','Kampagne')}</h2><span className="jewel-collection-progress" aria-label={l('Stars collected','Gesammelte Sterne')}>{s.stars.reduce((a,b)=>a+b,0)} / {s.levels.length*3} <i aria-hidden="true">★</i></span></div>
   <button className="jewel-primary jewel-resume" disabled={!s.hasSaved||busy} onClick={onResume}>{l('Continue game','Spiel fortsetzen')} →</button>
   <div className="journey-section-label"><span>01</span>{l('Choose a chapter & room','Kapitel & Raum wählen')}</div>
   <div className="journey-chapter-select"><label htmlFor="journey-chapter">{l('Chapter','Kapitel')}</label><select id="journey-chapter" value={chapter.id} onChange={e=>changeChapter(Number(e.target.value))}>{index.map(v=><option key={v.id} value={v.id}>{String(v.id).padStart(2,'0')} · {v.name}</option>)}</select><small>{chapterStars}/{chapter.rooms.reduce((n,r)=>n+r.levels.length*3,0)} ★</small></div>
   <div className="jewel-chapters journey-room-select" aria-label={l('Campaign rooms','Kampagnenräume')} style={{gridTemplateColumns:`repeat(${Math.min(5,chapter.rooms.length)},minmax(0,1fr))`}}>
    {chapter.rooms.map((r,i)=><button type="button" key={r.id} data-journey-room={r.id} data-active={room.id===r.id} aria-pressed={room.id===r.id} onClick={()=>chooseRoom(r)} title={r.name}><img src={gemArt[roomGems[(r.id-1)%roomGems.length]]} alt=""/><span>{String(i+1).padStart(2,'0')}</span><small>{r.levels.reduce((n,v)=>n+s.stars[v.number-1],0)}/{r.levels.length*3} ★</small></button>)}
   </div>
   <div className="journey-section-label"><span>02</span>{l('Choose a level','Level wählen')}</div>
   <div className="journey-view-switch"><button type="button" data-journey-view="map" aria-pressed={!quick} onClick={()=>setQuick(false)}>{l('Map','Karte')}</button><button type="button" data-journey-view="quick" aria-pressed={quick} onClick={()=>setQuick(true)}>{l('Quick navigation','Schnellnavigation')}</button></div>
   <div className="journey-section-label"><span>03</span>{l('Play style','Spielweise')}</div>
   <button type="button" className="jewel-cozy-toggle" data-cozy-toggle aria-label={l('Toggle Cozy Mode','Cozy Mode umschalten')} aria-pressed={cozy} onClick={()=>setCozy(!cozy)} disabled={busy}><span className="jewel-cozy-symbol">∞</span><span><strong>{cozy?'Cozy Mode':l('Regular mode','Regulärer Modus')}</strong><small>{cozy?l('Unlimited moves · no stars or records','Unbegrenzte Züge · keine Sterne oder Rekorde'):l('Limited moves · earn stars & prestige','Begrenzte Züge · Sterne & Prestige verdienen')}</small></span><span className="journey-cozy-switch-label">Cozy</span><i aria-hidden="true"/></button>
   {quick?<div className="jewel-level-grid">{visible.map(v=><button type="button" className="jewel-level" key={v.number} data-level={v.number} data-room={v.room} data-completed={completedLevel(s,v.number)} data-cozy-completed={s.stars[v.number-1]===0&&s.cozyCompleted?.[v.number-1]===true} disabled={v.number>s.unlocked||busy} onClick={()=>onStart(v.number,cozy)} title={v.name}><div className="jewel-level-no">{String(v.number).padStart(2,'0')}</div><div className="jewel-level-info"><strong>{v.name}</strong><span>{cozy?'∞':v.moves} {l('moves','Züge')} · {layoutLabel(v,language)}</span><span className="jewel-stars">{s.stars[v.number-1]===0&&s.cozyCompleted?.[v.number-1]?'✓ ∞':'★'.repeat(s.stars[v.number-1])+'☆'.repeat(3-s.stars[v.number-1])}</span></div><ShapePreview mask={v.mask}/></button>)}</div>:
    <div className="journey-level-detail" data-selected-level={selected.number}>
     <div className="journey-detail-heading"><div><small>LEVEL {String(selected.number).padStart(3,'0')}</small><h3>{selected.name}</h3><span>{layoutLabel(selected,language)} · {cozy?'∞':selected.moves} {l('moves','Züge')}</span></div><ShapePreview mask={selected.mask}/></div>
     <div className="journey-detail-meta"><span className="jewel-stars">{s.cozyCompleted?.[selected.number-1]&&s.stars[selected.number-1]===0?'✓ ∞ · ':''}{'★'.repeat(s.stars[selected.number-1])+'☆'.repeat(3-s.stars[selected.number-1])}</span><span>{l('Best','Rekord')}: {integer(s.bestScores[selected.number-1])}</span></div>
     <div className="journey-palette" aria-label={l('Available jewel colors','Verfügbare Edelsteinfarben')}>{selected.palette.map(c=><img key={c} src={gemArt[c]} alt={gemNames[c][de?1:0]}/>)}</div>
     <div className="journey-detail-goal-slot"><LevelGoals level={selected} language={language}/></div>
     <button className="jewel-primary jewel-start-selected" disabled={selected.number>s.unlocked||busy} onClick={()=>onStart(selected.number,cozy)}>{selected.number>s.unlocked?l('Locked','Gesperrt'):cozy?l('Play Cozy','Cozy spielen'):completedLevel(s,selected.number)?l('Replay level','Level erneut spielen'):l('Play level','Level spielen')} {selected.number>s.unlocked?'':'→'}</button>
    </div>}
   <form className="journey-jump" onSubmit={jumpTo}><label htmlFor="journey-level-jump">{l('Jump to level','Zu Level springen')}</label><input id="journey-level-jump" type="number" min="1" max={s.levels.length} value={jump} onChange={e=>{setJump(e.target.value);setJumpError(false);}} placeholder={`1–${s.levels.length}`} aria-invalid={jumpError}/><button type="submit">{l('Go','Los')}</button></form>
   <p className="journey-jump-status" role="status">{jumpError?l('Choose an existing level.','Wähle ein vorhandenes Level.'):''}</p>
   <button className="journey-frontier" type="button" onClick={()=>goTo(s.levels[s.unlocked-1])}>{l('Return to current level','Zum aktuellen Level')} · {s.unlocked} ↗</button>
  </div>
 </div>;
}
