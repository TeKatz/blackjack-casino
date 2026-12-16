import {Modal} from './Modal';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {albumArtStyle,albumAtlasUrl} from './albumArt';
import {rarityOrder} from './albumBridge';
import type {AlbumOpening,AlbumRarity,AlbumResult,AlbumSnapshot} from './albumBridge';
import './album.css';
import './albumPolish.css';
import './grandCareer.css';
import './albumOpening.css';
import {playAlbumCue,stopAlbumAudio} from './albumAudio';
import {albumRevealDelay,albumRevealSound,packRuptureTime} from './albumCinema';

type Props={
 data:AlbumSnapshot;loaded:boolean;language:'en'|'de';animate:boolean;soundEnabled:boolean;result:AlbumResult|null;
 onBack:()=>void;onOpen:(rarity:AlbumRarity)=>void;onComplete:(id:string)=>void;
 onClaim:(id:string)=>void;onShop:()=>void;
};
type Phase='browse'|'stage'|'await'|'rupture'|'reveal'|'summary'|'finished';
const rarityColors:Record<AlbumRarity,string>={
 Common:'#adbec6',Uncommon:'#77deb2',Rare:'#7cbdfa',Epic:'#d2a1ff',Legendary:'#f5d58d',
};
const rarityTitle=(rarity:AlbumRarity,de:boolean)=>de?({
 Common:'Gewöhnlich',Uncommon:'Ungewöhnlich',Rare:'Selten',Epic:'Episch',Legendary:'Legendär',
}[rarity]):rarity;
type CardView={id:string;name:string;rarity:AlbumRarity;owned:boolean;theme:string;
 ultraRare:boolean;badge?:string};
function CardArtwork({id}:{id:string}){
 return <div className="album-card-illustration" style={albumArtStyle(id)} aria-hidden="true"/>;
}
function CollectionCard({card,index,onInspect,de}:{
 card:CardView;index?:number;onInspect?:()=>void;de:boolean;
}){
 const style={'--card-rarity':rarityColors[card.rarity]} as CSSProperties;
 const inner=<>
  <div className="album-card-image-wrap">
    {card.owned?<CardArtwork id={card.id}/>:<span className="album-card-unknown" aria-hidden="true">♠</span>}
    <span className="album-card-foil" aria-hidden="true"/>
  </div>
  <div className="album-card-details"><small>{card.ultraRare?'ULTRA RARE':card.rarity.toUpperCase()}</small>
    <strong>{card.owned?card.name:(de?'Unentdeckt':'Undiscovered')}</strong>
    {card.badge&&<b className="album-card-badge">{card.badge}</b>}</div>
  {index!==undefined&&<span className="album-card-index">#{index.toString().padStart(2,'0')}</span>}
 </>;
 return onInspect?<button type="button" className={'album-collection-card '+(!card.owned?'is-missing ':'')+(card.ultraRare?'is-ultra ':'')+(card.owned&&card.rarity==='Epic'?'is-epic ':'')+(card.owned&&card.rarity==='Legendary'?'is-legendary':'')}
 style={style} onClick={onInspect} aria-label={card.owned?card.name:(de?'Unentdeckte Karte':'Undiscovered card')}>
  {inner}</button>:
  <div className={'album-collection-card '+(card.ultraRare?'is-ultra':'')} style={style}>{inner}</div>;
}
function FoilBurst({count}:{count:number}){
 return <span aria-hidden="true" className="album-confetti">
  {Array.from({length:count},(_,i)=><i key={i} style={{
   '--angle':(i*137.5)+'deg','--flight':(46+i*31%38)+'cqw','--lag':(i*47%130)+'ms'
  } as CSSProperties}/>)}
 </span>;
}

function AlbumBooster({label,de}:{label:string;de:boolean}){
 return <div className="album-booster" aria-hidden="true">
  {['top','body'].map(part=><div key={part} className={'album-wrapper '+part}>
   <small>THE MIDNIGHT CLUB</small>
   <div className="album-medallion">♠</div>
   <strong>{label}</strong>
   <em>◆　{de?'FÜNF KARTEN':'FIVE CARDS'}　◆</em>
  </div>)}
  <span className="album-zip"/>
  <FoilBurst count={32}/>
 </div>;
}
export function ModernAlbum({data,loaded,language,animate,soundEnabled,result,onBack,onOpen,onComplete,onClaim,onShop}:Props){
 const de=language==='de';
 const cinematic=animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const [themeId,setThemeId]=useState('velvet-table');
 const [filter,setFilter]=useState<'all'|'owned'|'missing'>('all');
 const [query,setQuery]=useState('');
 const [allThemes,setAllThemes]=useState(false);
 const [favoriteOnly,setFavoriteOnly]=useState(false);
 const [cardRarity,setCardRarity]=useState<AlbumRarity|'all'>('all');
 const [favorites,setFavorites]=useState<string[]>(()=>{try{const raw:unknown=JSON.parse(localStorage.getItem('midnight.album.favorites.v1')||'[]');return Array.isArray(raw)?raw.filter((x):x is string=>typeof x==='string'&&x.length<=100).slice(0,136):[];}catch{return [];}});
 const toggleFavorite=(id:string)=>setFavorites(prev=>{const next=prev.includes(id)?prev.filter(x=>x!==id):[...prev,id].slice(0,136);try{localStorage.setItem('midnight.album.favorites.v1',JSON.stringify(next));}catch{}return next;});
 const [rarity,setRarity]=useState<AlbumRarity>('Common');
 const [phase,setPhase]=useState<Phase>('browse');
 const [revealed,setRevealed]=useState(0);
 const [skipped,setSkipped]=useState(false);
 const audio=useRef(soundEnabled);
 const [busy,setBusy]=useState(false);
 const [unresponsive,setUnresponsive]=useState(false);
 const [batchRemaining,setBatchRemaining]=useState(0);
 const [displayOpening,setDisplayOpening]=useState<AlbumOpening|null>(null);
 const [inspectorId,setInspectorId]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const artReady=useRef(false);
 const revealSuspended=useRef(false);
 const claimPending=useRef<string|null>(null);
 const [claimedId,setClaimedId]=useState<string|null>(null);
 const autoCompleteReceipt=useRef<string|null>(null);
 const [completionFailed,setCompletionFailed]=useState(false);
 const themes=data.themes;
 const theme=themes.find(t=>t.id===themeId)??themes[0];
 const currentPack=data.packs.find(p=>p.rarity===rarity);
 const opening=data.pending??displayOpening;
 const openActive=phase!=='browse';
 const fullTitle=theme?.ultraRare?'ULTRA RARE COLLECTION':'THE COLLECTOR ARCHIVE';
 const activeCard=inspectorId?themes.flatMap(t=>t.cards.map(c=>({card:c,theme:t}))).find(x=>x.card.id===inspectorId):undefined;
 const visibleCards=useMemo(()=>(allThemes||favoriteOnly?themes:theme?[theme]:[]).flatMap(t=>t.cards.map(card=>({card,theme:t}))).filter(({card:c,theme:t})=>
 (filter==='all'||(filter==='owned'?c.owned:!c.owned))&&(!favoriteOnly||(c.owned&&favorites.includes(c.id)))&&
 (cardRarity==='all'||c.rarity===cardRarity)&&(!query.trim()||(c.name+' '+t.name+' '+c.rarity).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),
 [theme,themes,filter,query,allThemes,favoriteOnly,favorites,cardRarity]);
 const showing=phase==='reveal'||phase==='summary'||phase==='finished';
 const featured=showing&&revealed?opening?.cards[revealed-1]:undefined;
 const instant=!cinematic||skipped;
 useEffect(()=>{
  audio.current=soundEnabled;
  if(!openActive||!soundEnabled)stopAlbumAudio();
 },[soundEnabled,openActive]);
 useEffect(()=>()=>stopAlbumAudio(),[]);
 const selectedPackCount=data.pending?0:(currentPack?.owned??0);
 // Completion only clears the committed native receipt; it does not credit
 // any rewards a second time.

 // A persisted receipt is the only source of revealed cards. Returning from
 // another page or restarting the application resumes the same five results.
 useEffect(()=>{
  if(!data.pending)return;
  setSkipped(false);
  artReady.current=false;
  setDisplayOpening(data.pending);
  setRarity(data.pending.rarity);
  autoCompleteReceipt.current=null;
  setCompletionFailed(false);
  setRevealed(0);
  setBusy(false);
  // Decode the exact original illustrated atlases before the first flip.
  // A slow PNG must never flash a blank face during the cinematic reveal.
  if(!revealSuspended.current)setPhase('await');
  setUnresponsive(false);
  const urls=Array.from(new Set(data.pending.cards.map(card=>albumAtlasUrl(card.id)).filter(
   (url):url is string=>url!==null)));
  const images=urls.map(url=>{const img=new Image();img.src=url;return img;});
  let cancelled=false;
  let advanced=false;
  const markReady=()=>{
   if(cancelled||advanced)return;
   advanced=true;
   artReady.current=true;
   if(!revealSuspended.current)setPhase(cinematic?'rupture':'reveal');
  };
  const timeout=window.setTimeout(markReady,4000);
  void Promise.all(images.map(img=>img.decode().catch(()=>{}))).then(()=>{
   if(cancelled)return;
   window.clearTimeout(timeout);
   markReady();
  });
  return()=>{cancelled=true;window.clearTimeout(timeout);};
 },[data.pending?.id]);
 useEffect(()=>{
  if(phase!=='rupture'||!data.pending)return;
  if(cinematic)playAlbumCue('crack',audio.current,rarity);
  const timer=window.setTimeout(()=>setPhase('reveal'),packRuptureTime(cinematic));
  return()=>window.clearTimeout(timer);
 },[phase,data.pending?.id,cinematic,rarity]);
 useEffect(()=>{
  if(phase!=='reveal'||!data.pending)return;
  if(revealed>=data.pending.cards.length){setPhase('summary');return;}
  if(!cinematic){setRevealed(data.pending.cards.length);return;}
  if(revealed===0)playAlbumCue('deal',audio.current,rarity);
  const card=data.pending.cards[revealed];
  const extra=albumRevealDelay(revealed,card,cinematic);
  const timer=window.setTimeout(()=>{
   playAlbumCue(albumRevealSound(card),audio.current,card.rarity,revealed);
   setRevealed(v=>Math.min(v+1,data.pending!.cards.length));
  },extra);
  return()=>window.clearTimeout(timer);
 },[phase,revealed,data.pending?.id,cinematic,rarity]);
 // Every pack, whether single or from Open All, completes its receipt
 // automatically. The ID guard prevents duplicate native commands from
 // rerenders or snapshot updates; an error needs an explicit retry.
 useEffect(()=>{
  if(phase!=='summary'||!data.pending||revealed<5||busy||completionFailed
    ||revealSuspended.current||autoCompleteReceipt.current===data.pending.id)return;
  const receipt=data.pending.id;
  const timer=window.setTimeout(()=>{
   if(autoCompleteReceipt.current===receipt||revealSuspended.current)return;
   autoCompleteReceipt.current=receipt;
   setBusy(true);
   onComplete(receipt);
  },instant?50:featured?.ultraRare?1300:850);
  return()=>window.clearTimeout(timer);
 },[phase,data.pending?.id,revealed,busy,completionFailed,instant,featured?.ultraRare,onComplete]);
 useEffect(()=>{
  if(!result)return;
  setUnresponsive(false);
  setNotice(result.message);
  if(result.operation==='claim'){claimPending.current=null;setClaimedId(null);return;}
  if(!result.success){setBusy(false);setBatchRemaining(0);
   if(result.operation==='complete')setCompletionFailed(true);
   if(result.operation==='open'&&!data.pending&&!revealSuspended.current)setPhase('stage');
   return;
  }
  if(result.operation==='open'){setBusy(false);return;}
  if(revealSuspended.current){setBusy(false);return;}
  if(batchRemaining<=1)playAlbumCue('finish',audio.current,rarity);
  // C# has now durably cleared the receipt. React may request the next pack.
  setBusy(false);
  if(batchRemaining>1){
   setBatchRemaining(n=>Math.max(0,n-1));
   setPhase('await');
   setRevealed(0);
   const next=rarity;
   const timer=window.setTimeout(()=>{if(revealSuspended.current)return;setBusy(true);playAlbumCue('seal',audio.current,next);onOpen(next);},cinematic?450:30);
   return()=>window.clearTimeout(timer);
  }
  setBatchRemaining(0);
  setPhase('finished');
 },[result]);
 useEffect(()=>{
  const listener=(event:KeyboardEvent)=>{
   if(event.key!=='Escape')return;
   if(inspectorId){setInspectorId(null);event.stopPropagation();}
   else if(openActive){revealSuspended.current=true;setPhase('browse');setBatchRemaining(0);event.stopPropagation();}
  };
  window.addEventListener('keydown',listener);
  return()=>window.removeEventListener('keydown',listener);
 },[inspectorId,openActive]);
 function stagePack(r:AlbumRarity){
  revealSuspended.current=false;
  setSkipped(false);
  setRevealed(0);
  setNotice(null);
  setRarity(r);
  if(data.pending){
   setDisplayOpening(data.pending);
   setPhase(artReady.current?(cinematic?'rupture':'reveal'):'await');
  }else{
   setPhase('stage');
  }
 }
 function startPack(all:boolean){
  if(busy||data.pending||selectedPackCount<=0)return;
  setBatchRemaining(all?selectedPackCount:0);
  setRevealed(0);
  setBusy(true);
  if(!revealSuspended.current)setPhase('await');
  setNotice(null);
  setUnresponsive(false);
  playAlbumCue('seal',soundEnabled,rarity);
  onOpen(rarity);
 }
 // A lost browser reply must never look like an inert button. Do not
 // retry an opening automatically: it may already be durably committed.
 useEffect(()=>{
  if(phase!=='await'||data.pending||unresponsive)return;
  const timeout=window.setTimeout(()=>{
   setUnresponsive(true);
   setBusy(false);
   setNotice(de
    ?'Keine Rückmeldung zur Packöffnung. Die Karten können bereits gespeichert sein. Zur Sammlung zurückkehren und das Pack erneut aufrufen.'
    :'No response to the pack opening. Cards may already be saved. Return to the collection and resume the pack.');
  },8000);
  return()=>window.clearTimeout(timeout);
 },[phase,data.pending,unresponsive,de]);
 function retryFinishPack(){
  if(!data.pending||busy||revealed<5)return;
  setCompletionFailed(false);
  autoCompleteReceipt.current=data.pending.id;
  setBusy(true);
  onComplete(data.pending.id);
 }
 const stageHeader=phase==='stage'?(de?'Versiegeltes Pack':'Sealed collector pack'):
  phase==='await'?(de?'Das Pack wird vorbereitet…':'Preparing your pack…'):
  phase==='rupture'?(de?'Das Siegel bricht':'Breaking the seal'):
  phase==='reveal'?(de?'Die Karten erscheinen…':'The cards emerge…'):
  phase==='finished'?(de?'Zum Album hinzugefügt':'Collection updated'):(de?'Deine fünf Karten':'Your five cards');
 return <main className={'record-page album-page'+(openActive?' opening-active':'')}><div className="record-page-scroll">
  <header className="record-hero album-hero"><div className="record-hero-copy">
   <button type="button" className="shop-back" onClick={onBack}>{de?'‹ Zur Lobby':'‹ Back to lobby'}</button>
   <span className="shop-eyebrow">THE MIDNIGHT CLUB / COLLECTOR'S ARCHIVE</span>
   <h1>{de?'Das Sammleralbum':'The Collector’s Album'}</h1>
   <p>{de?'136 originale Illustrationen. 16 Themen. Jedes gefundene Motiv erzählt seine eigene Geschichte.':
     '136 original illustrations across 16 themed collections. Every find tells its own story.'}</p>
  </div><div className="record-hero-side"><span>{de?'ENTDECKTE KARTEN':'DISCOVERED CARDS'}</span>
   <strong>{data.ownedCards} <small>/ {data.totalCards||136}</small></strong><small>{data.completedThemes}/16 {de?'Themen abgeschlossen':'themes complete'}</small>
  </div></header>
  {!loaded?<p role="status" className="record-empty">{de?'Sammlung wird geladen…':'Loading your collection…'}</p>:<>
  <div className="album-stats">
   <div><span>{de?'Karten':'Cards'}</span><b>{data.ownedCards}/{data.totalCards}</b></div>
   <div><span>{de?'Geöffnete Packs':'Packs opened'}</span><b>{data.packsOpened.toLocaleString(language)}</b></div>
   <div><span>{de?'Duplikatpunkte':'Duplicate points'}</span><b>{data.duplicatePoints}/{data.duplicatePackCost}</b></div>
   <div><span>{de?'Kosmetikmünzen':'Cosmetic coins'}</span><b>◆ {data.coins}</b></div>
  </div>
  <section className="album-packs" aria-label={de?'Kartenpakete':'Card packs'}>
   <div className="album-section-caption"><div><span className="shop-eyebrow">THE SEALED COLLECTION</span>
   <h2>{de?'Deine Kartenpakete':'Your card packs'}</h2></div>
   <button type="button" className="record-reset" onClick={onShop}>{de?'Neue Packs kaufen':'Buy more packs'} ↗</button></div>
   {data.pending&&<button className="album-resume-banner" type="button" onClick={()=>stagePack(data.pending!.rarity)}>
    ✦ {de?'Eine gespeicherte Öffnung wartet auf dich – mit denselben fünf Karten. Fortsetzen.':
     'A saved pack reveal is waiting. Resume the same five cards.'}</button>}
   <div className="album-pack-strip">
   {data.packs.map(p=><button type="button" key={p.rarity} data-pack-rarity={p.rarity}
    className={'album-pack-choice '+(p.owned>0||data.pending?.rarity===p.rarity?'available':'')}
    style={{'--card-rarity':rarityColors[p.rarity]} as CSSProperties}
    disabled={!!data.pending&&data.pending.rarity!==p.rarity||p.owned===0&&data.pending?.rarity!==p.rarity}
    onClick={()=>stagePack(p.rarity)}>
    <span className="album-pack-glyph">♠</span><span className="album-pack-label">{rarityTitle(p.rarity,de)}</span>
    <b>{data.pending?.rarity===p.rarity?(de?'FORTSETZEN':'RESUME'):p.owned+' ×'}</b>
    <small>{de?'Garantiert':'Guaranteed'} ≥ {p.guaranteed}</small>
   </button>)}
   </div>
   <div className="album-duplicate-meter"><span>{de?'Duplikate werden zu neuen Packs':'Duplicates recycle into fresh packs'}</span>
     <div role="progressbar" aria-valuenow={data.duplicatePoints} aria-valuemin={0} aria-valuemax={data.duplicatePackCost}
      aria-label="Duplicate points"><i style={{width:100*data.duplicatePoints/data.duplicatePackCost+'%'}}/></div>
     <strong>{data.duplicatePoints} / {data.duplicatePackCost}</strong></div>
  </section>
  <section className="album-library">
   <aside className="album-themes" aria-label={de?'Sammlungsthemen':'Collection themes'}>
    <h2>{de?'Kollektionen':'Collections'}</h2>
    {themes.map(t=><button type="button" key={t.id} data-theme-id={t.id} aria-current={t.id===theme?.id?'true':undefined}
    className={'album-theme-item '+(t.id===theme?.id?'selected ':'')+(t.ultraRare?'ultra ':'')+(t.owned===t.total?'completed':'')}
    style={{'--theme-accent':t.accent} as CSSProperties} onClick={()=>{setThemeId(t.id);setAllThemes(false);setFavoriteOnly(false);setFilter('all');setCardRarity('all');setQuery('');}}>
    <span className="album-theme-symbol">{t.symbol}</span><span className="album-theme-name">{t.name}
     <small>{t.owned===t.total?(de?'✓ VOLLSTÄNDIG':'✓ COMPLETE'):t.ultraRare?'ULTRA RARE':'COLLECTION'}</small></span><strong>{t.owned}/{t.total}</strong></button>)}
   </aside>
   <div className="album-gallery">
   {theme&&<><header className="album-gallery-header" style={{'--theme-accent':theme.accent} as CSSProperties}>
    <div><span className="shop-eyebrow">{fullTitle}</span>
    <h2><span aria-hidden="true">{theme.symbol}</span> {favoriteOnly?(de?'Meine Lieblingskarten':'My favorite cards'):allThemes?(de?'Alle Kollektionen':'All collections'):theme.name}</h2>
    <p>{theme.owned}/{theme.total} {de?'Karten entdeckt':'cards discovered'}</p></div>
    <div className="album-theme-progress" role="progressbar" aria-valuemin={0} aria-valuemax={theme.total}
     aria-valuenow={theme.owned}><span style={{width:(theme.owned/theme.total)*100+'%'}}/></div>
   </header>
   <div className="album-extra-filters"><label><input type="checkbox" checked={allThemes} onChange={e=>setAllThemes(e.target.checked)}/> {de?'Alle Kollektionen':'All collections'}</label><label><input type="checkbox" checked={favoriteOnly} onChange={e=>{setFavoriteOnly(e.target.checked);setFilter('all');}}/> ★ {de?'Lieblingskarten':'Favorites'}</label><label>{de?'Seltenheit':'Rarity'} <select value={cardRarity} onChange={e=>setCardRarity(e.target.value as AlbumRarity|'all')}><option value="all">{de?'Alle':'All'}</option>{rarityOrder.map(r=><option key={r} value={r}>{rarityTitle(r,de)}</option>)}</select></label></div>
   <div className="album-gallery-tools"><div className="record-category-list">
   {(['all','owned','missing'] as const).map(k=><button className={'record-category '+(filter===k?'active':'')}
    key={k} onClick={()=>setFilter(k)} type="button">{k==='all'?(de?'Alle':'All'):k==='owned'?(de?'Gefunden':'Owned'):(de?'Fehlend':'Missing')}</button>)}</div>
    <label className="record-search"><span className="sr-only">{de?'Karten suchen':'Search cards'}</span>
     <span aria-hidden="true">⌕</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)}
      placeholder={de?'Motiv suchen…':'Search card titles…'}/></label></div>
   <div className={'album-card-grid '+(theme.ultraRare?'ultra':'')} data-album-theme={theme.id}>
    {visibleCards.map(({card,theme:source})=><CollectionCard key={card.id} de={de} index={card.number}
      card={{...card,theme:source.name,ultraRare:source.ultraRare,badge:card.owned&&favorites.includes(card.id)?'★':undefined}}
      onInspect={()=>card.owned&&setInspectorId(card.id)}/>)}
   </div>
   {visibleCards.length===0&&<p className="record-empty">{de?'Keine passenden Karten.':'No cards match the filter.'}</p>}
   <div className="album-theme-reward" style={{'--theme-accent':theme.accent} as CSSProperties}>
    <div><span className="shop-eyebrow">{de?'KOLLEKTIONSBONUS':'THEME COMPLETION REWARD'}</span>
      <h3>{theme.rewardCoins.toLocaleString(language)} ◆ · {theme.rewardBankroll} · {theme.rewardPack} Pack</h3>
      <p>{theme.rewardClaimed?(de?'Belohnung erhalten.':'Reward claimed.'):
       theme.rewardReady?(de?'Vollständiges Set! Deine Belohnung ist bereit.':'Full set! Your reward is ready.'):
       (de?'Sammle alle Karten dieses Themas.':'Collect all cards in this theme.')}</p></div>
    <button type="button" className="record-claim-all" disabled={!theme.rewardReady||claimedId!==null}
     onClick={()=>{claimPending.current=theme.id;setClaimedId(theme.id);onClaim(theme.id);}}>
     {theme.rewardClaimed?'✓':claimedId===theme.id?'…':de?'BELOHNUNG ABHOLEN':'CLAIM REWARD'}</button>
   </div></>}
   </div>
  </section>
  {notice&&<p className="album-notice" role="status">{notice}</p>}
  </>}
  {loaded&&openActive&&<div className="album-opening-scrim" role="dialog" aria-modal="true" aria-label={stageHeader}>
   <div className={'album-opening-panel phase-'+phase+
    (instant&&showing?' is-instant':'')+(!cinematic?' is-still':'')}
    data-opening-id={opening?.id}
    style={{'--card-rarity':rarityColors[rarity],
     '--light':featured?.ultraRare?'#ffc9fc':rarityColors[featured?.rarity??rarity]} as CSSProperties}>
    <button type="button" className="album-opening-exit" onClick={()=>{revealSuspended.current=true;setPhase('browse');setBatchRemaining(0);}}>
     {de?'‹ Zum Album':'‹ Back to album'}</button>
    <div className="album-opening-intro">
     <span>THE MIDNIGHT CLUB　◆　{rarityTitle(rarity,de).toUpperCase()}</span>
     <h2>{stageHeader}</h2>
     {phase==='stage'&&<p>{selectedPackCount} {de?'versiegelt · 5 Karten pro Pack':'sealed · 5 cards per pack'}</p>}
     {showing&&<div className="album-reveal-banner">
      {Array.from({length:5},(_,i)=><i key={i} className={i<revealed?'lit':''}/>)}
      <span>{revealed} / 5</span>
      {batchRemaining>1&&<span> · {batchRemaining} {de?'Packs übrig':'packs left'}</span>}
     </div>}
    </div>
    <div className="album-arena">
     <div className="album-halo" aria-hidden="true"/>
     {!showing&&<AlbumBooster label={rarityTitle(rarity,de)} de={de}/>}
     {(showing||phase==='rupture')&&<div className="album-reveal-grid" aria-label={de?'Pack-Ergebnisse':'Pack results'}>
      {opening?.cards.map((card,i)=>{
       const visible=i<revealed;
       const accent=card.ultraRare?'#ffc9fc':rarityColors[card.rarity];
       const special=card.ultraRare||card.rarity==='Legendary'||card.rarity==='Epic';
       return <div key={opening.id+'-'+i} className={'album-reveal-slot'+(visible?' flipped':'')+
        (card.ultraRare?' ultra':'')+(special?' premium':'')}
        style={{'--ink':accent,'--offset':2-i,'--order':i} as CSSProperties}>
        <div className="album-reveal-inner">
         <div className="album-reveal-back" aria-hidden="true"><span>♠</span></div>
         <div className="album-reveal-front" aria-hidden={!visible}>
          <CollectionCard card={{id:card.id,name:card.name,rarity:card.rarity,owned:true,
           theme:card.theme,ultraRare:card.ultraRare}} de={de}/>
         </div>
        </div>
        {visible&&<>
         <span className={'album-reveal-result '+(card.isNew?'is-new':'is-duplicate')} data-testid="album-reveal-result">
          {card.isNew?(de?'NEU':'NEW'):(de?'DUPLIKAT':'DUPLICATE')+' +'+card.duplicatePoints}
         </span>
         {cinematic&&!skipped&&special&&<FoilBurst count={card.ultraRare?28:16}/>}
        </>}
       </div>;
      })}
     </div>}
    </div>
    <div className="album-caption">
     {featured&&revealed<5&&<div className="album-reveal-spotlight" key={revealed}
      data-testid="album-reveal-spotlight" role="status">
      <span>{featured.ultraRare?'✦ ULTRA RARE ✦':rarityTitle(featured.rarity,de)}</span>
      <strong>{featured.name}</strong>
     </div>}
     {opening&&showing&&revealed===5&&<div className="album-opening-summary" role="status">
      <span><strong>{opening.newCards}</strong> {de?'neue Karten':'new cards'}</span>
      <span><strong>+{opening.pointsEarned}</strong> {de?'Duplikatpunkte':'duplicate points'}</span>
      <span><strong>+{opening.packsEarned}</strong> {de?'Bonus-Packs':'bonus packs'}</span>
     </div>}
    </div>
    <div className="album-opening-actions">
      {phase==='stage'&&<>
       <button type="button" className="album-opening-primary" disabled={busy||selectedPackCount<=0}
        onClick={()=>startPack(false)}>{de?'EIN PACK ÖFFNEN':'OPEN ONE PACK'}</button>
       {selectedPackCount>1&&<button type="button" className="album-opening-secondary"
        disabled={busy} onClick={()=>startPack(true)}>
        {de?`ALLE ${selectedPackCount} PACKS ÖFFNEN`:`OPEN ALL ${selectedPackCount} PACKS`}</button>}
      </>}
      {(phase==='await'||phase==='rupture')&&<p role="status">{unresponsive
       ?(de?'Du kannst sicher zum Album zurückkehren.':'You can safely return to the collection.')
       :(de?'Pack wird geöffnet…':'Opening pack…')}</p>}
     {phase==='reveal'&&<button type="button" className="album-opening-secondary"
      onClick={()=>{stopAlbumAudio();setSkipped(true);setRevealed(5);}}>{de?'ALLE AUFDECKEN':'REVEAL ALL NOW'}</button>}
     {phase==='summary'&&!completionFailed&&<p className="album-collect-status" role="status">
      {de?'Karten werden automatisch eingesammelt…':'Collecting cards automatically…'}</p>}
    {phase==='summary'&&completionFailed&&<button type="button" className="album-opening-primary"
      disabled={busy||!data.pending} onClick={retryFinishPack}>
      {de?'EINSAMMELN ERNEUT VERSUCHEN':'RETRY COLLECTION'}</button>}
     {phase==='summary'&&batchRemaining>1&&<button type="button" className="album-opening-secondary"
      onClick={()=>setBatchRemaining(1)}>{de?'Nach diesem Pack stoppen':'Stop after this pack'}</button>}
     {phase==='finished'&&<>
      <button type="button" className="album-opening-primary" onClick={()=>setPhase('browse')}>
       {de?'ZUR SAMMLUNG':'BACK TO COLLECTION'}</button>
      {(currentPack?.owned??0)>0&&<button type="button" className="album-opening-secondary"
       onClick={()=>{stagePack(rarity);setDisplayOpening(null);}}>{de?'WEITERES PACK ÖFFNEN':'OPEN ANOTHER PACK'}</button>}
     </>}
    </div>
    {notice&&<p className="album-opening-notice" role="status">{notice}</p>}
   </div>
  </div>}
  {inspectorId&&activeCard?.card.owned&&<Modal className="album-inspector-backdrop" label={activeCard.card.name} onClose={()=>setInspectorId(null)}>
   <div className="album-inspector" onClick={e=>e.stopPropagation()}>
    <button type="button" className="album-inspector-close" onClick={()=>setInspectorId(null)}
     aria-label={de?'Schließen':'Close'}>×</button>
    <div className="album-inspector-art">
     <CollectionCard de={de} card={{...activeCard.card,theme:activeCard.theme.name,ultraRare:activeCard.theme.ultraRare}}/>
    </div>
    <div className="album-inspector-lore"><span className="shop-eyebrow">THE MIDNIGHT CLUB · ARCHIVE ENTRY</span>
     <h2>{activeCard.card.name}</h2><strong>{activeCard.theme.name} · {activeCard.card.rarity}</strong>
     <button type="button" className="record-category" aria-pressed={favorites.includes(activeCard.card.id)} onClick={()=>toggleFavorite(activeCard.card.id)}>{favorites.includes(activeCard.card.id)?(de?'★ Favorit entfernen':'★ Remove favorite'):(de?'☆ Als Favorit speichern':'☆ Save favorite')}</button>
     <p>{activeCard.card.lore|| (de?'Dieser Eintrag ist noch versiegelt.':'This archive entry remains sealed.')}</p>
     <button type="button" className="record-reset" onClick={()=>setInspectorId(null)}>
      {de?'Zurück zum Album':'Return to album'}</button>
    </div>
   </div>
  </Modal>}
 </div></main>;
}
