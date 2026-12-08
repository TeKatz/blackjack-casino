import {HotlineGame} from '../hotline/HotlineGame';
import {HotlineTileArt,hotlineLobbyMode,HOTLINE_MODE_ID} from '../hotline/HotlineDesktop';
import {PokerScreen} from './PokerScreen';
import {GambitScreen} from './GambitScreen';
import {ValleyScreen,ValleyTileArt,valleyLobbyMode} from './ValleyScreen';
import {GambitTileArt} from './GambitArt';
import {finishModeBoot} from '../boot/finishModeBoot';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import { createRoot } from 'react-dom/client';
import {PlayerPortrait,CosmeticTitle,VaultIcon} from './Cosmetics';
import {localizedSudokuTitleName} from './sudokuTitleLocalization';
import {ModernNews} from './ModernNews';
import {ExitPrompt} from './ExitPrompt';
import {NavIcon} from './NavIcon';
import './rouletteTile.css';
import {ArcadeMenu} from './ArcadeMenu';
import {ARCADE_MODE_ID,arcadeLobbyMode} from './arcadeCatalog';
import { LobbyAmbient } from './LobbyAmbient';
import {LobbyGridArt} from './LobbyGridArt';
import {ValleyAccessPrompt} from './ValleyAccessPrompt';
import {EditorialHome} from './EditorialHome';
import {LobbyModeArt} from './LobbyModeArt';
import {useLobbyFilterMotion} from './LobbyFilterMotion';
import {BankrollCounter,DailyClaimFlight,isConfirmedDailyClaim} from './DailyClaimEffects';
import type {PendingDailyClaim,DailyClaimReceipt} from './DailyClaimEffects';
import {stableLobbyTiles} from './lobbyTiles';
import {GameLibrary} from './GameLibrary';
import {readLibraryPreferences,writeLibraryPreferences,rememberLibrarySelection} from './gameLibraryModel';
import type {LibraryPreferences} from './gameLibraryModel';
import { ModernShop } from './ModernShop';
import { ModernScratchcards } from './ModernScratchcards';
import {onScratchcardMessages,previewScratchcards} from './scratchcardsBridge';
import type {ScratchcardSnapshot} from './scratchcardsBridge';
import { ModernChallenges } from './ModernChallenges';
import { ModernStatistics } from './ModernStatistics';
import { ModernAccount,PrestigeMark } from './ModernAccount';
import { ModernHistory } from './ModernHistory';
import { ModernVault } from './ModernVault';
import { ModernAlbum } from './ModernAlbum';
import {previewAlbum} from './albumBridge';
import type {AlbumSnapshot,AlbumResult,AlbumRarity} from './albumBridge';
import { ModernSeasons } from './ModernSeasons';
import { ModernUpdates } from './ModernUpdates';
import {fallbackUpdates,onUpdateSnapshot} from './updatesBridge';
import type {LobbyUpdatesSnapshot} from './updatesBridge';
import { onRecordsMessage, previewChallenges, previewStatistics, previewAccount, previewHistory, previewVault, previewSeasons } from './recordsBridge';
import type { ChallengesSnapshot, StatisticsSnapshot, AccountSnapshot, PrestigeOutcome, HistorySnapshot, VaultSnapshot, VaultReward, SeasonsSnapshot, RecordsPage } from './recordsBridge';
import { onShopMessages, previewShop } from './shopBridge';
import type { ShopSnapshot } from './shopBridge';
import { embeddedLobby, fallbackLobby, lobbyCommand, onLobbyEmpireCredits, onLobbySnapshot, renamePlayer } from './lobbyBridge';
import type { LobbyMode, LobbySnapshot } from './lobbyBridge';
import './lobby.css';
import {SunsetLobbyArt} from './LobbyDashboard';
import './lobbyDashboard.css';
import './editorialHome.css';
import '../layout/qhd.css';

type Filter = 'all'|'tables'|'slots'|'adventure'|'relax'|'empire'|'collections'|'scratchcards'|'shop'|'stats'|'season'|'challenges'|'vault'|'daily'|'profile';
const artOrder = ['blackjack','roulette','texas-holdem','kniffel','chill-lounge','casino-empire','midnight-reels',
  'neon-vault','nine-lives','midnight-manor','indian-ruby','midnight-merge','midnight-valley',ARCADE_MODE_ID,'midnight-gambit','midnight-descent',HOTLINE_MODE_ID];
const categoryById: Record<string, string> = {
  'texas-holdem':'TABLE GAMES',blackjack:'TABLE GAMES',roulette:'TABLE GAMES · HIGH LIMIT',kniffel:'TABLE GAMES','chill-lounge':'RELAXED',
  'casino-empire':'EMPIRE','midnight-reels':'SLOTS','neon-vault':'SLOTS',
  'nine-lives':'SLOTS','midnight-manor':'SLOTS','indian-ruby':'SLOTS','midnight-merge':'CASINO RESTORATION',
  'arcade-games':'ARCADE CHALLENGES',
  'midnight-valley':'COZY FARMING · PROTOTYPE',
  'midnight-gambit':'DECKBUILDING ROGUELITE',
  'midnight-descent':'ACTION ROGUELITE',
};
const navigation: {id: Filter; en: string; de: string}[] = [
  {id:'all',en:'Home',de:'Startseite'}, {id:'tables',en:'Table Games',de:'Tischspiele'},
  {id:'slots',en:'Slots',de:'Slots'},
  {id:'relax',en:'Relaxed',de:'Entspannt'},
  {id:'adventure',en:'Adventure',de:'Abenteuer'},
  {id:'empire',en:'Empire',de:'Empire'},
  {id:'collections',en:'Collections',de:'Sammlungen'},
  {id:'scratchcards',en:'Scratchcards',de:'Rubbellose'},
  {id:'shop',en:'Shop',de:'Shop'}, {id:'stats',en:'Statistics',de:'Statistik'},
  // Remain accessible when the compact viewport hides the topbar and overview widgets.
  {id:'season',en:'Season Pass',de:'Saisonpass'},
  {id:'challenges',en:'Challenges',de:'Aufgaben'},
  {id:'vault',en:'Vault',de:'Tresor'},
  {id:'daily',en:'Daily Login',de:'Täglicher Login'},
  {id:'profile',en:'Player Profile',de:'Spielerprofil'},
];
function percent(n: number): string { return Math.round(n * 100) + '%'; }
function Progress({value, tone = 'green'}:{value:number; tone?:'green'|'gold'}) {
  return <div className={'lobby-meter '+tone} role="progressbar" aria-valuemin={0}
    aria-valuemax={100} aria-valuenow={Math.round(value*100)}>
      <span style={{width: percent(value)}}/>
    </div>;
}
function EmpireCreditsCounter({value}:{value:string}) {
  const [credits,setCredits]=useState(value);
  useEffect(()=>setCredits(value),[value]);
  useEffect(()=>onLobbyEmpireCredits(setCredits),[]);
  return <strong>{credits}</strong>;
}

function GameTile({ mode, hidden, language, motionEnabled, onOpen, onSecondary }:{
  mode:LobbyMode; hidden:boolean; language:'de'|'en'; motionEnabled:boolean;
  onOpen:(id:string)=>void; onSecondary:(id:string)=>void;
}) {
  const move=(event:ReactPointerEvent<HTMLElement>)=>{
    if(!motionEnabled||event.pointerType==='touch')return;
    const card=event.currentTarget,rect=card.getBoundingClientRect();
    const x=Math.max(-1,Math.min(1,(event.clientX-rect.left)/Math.max(rect.width,1)*2-1));
    const y=Math.max(-1,Math.min(1,(event.clientY-rect.top)/Math.max(rect.height,1)*2-1));
    card.style.setProperty('--motion-x',(x*6).toFixed(2)+'px');
    card.style.setProperty('--motion-y',(y*5).toFixed(2)+'px');
  };
  const leave=(event:ReactPointerEvent<HTMLElement>)=>{
    event.currentTarget.style.setProperty('--motion-x','0px');
    event.currentTarget.style.setProperty('--motion-y','0px');
  };
  return <article hidden={hidden} data-lobby-id={mode.id} className={'lobby-game game-'+mode.id+
      (mode.enabled?'':' unavailable')} onPointerMove={move} onPointerLeave={leave}>
    {mode.id==='midnight-valley'&&<div className="valley-construction-label" data-valley-construction>⚒ Under Construction</div>}
    <div className="game-art-window" data-mode-art={mode.id} aria-hidden="true">
      {mode.id==='midnight-gambit'&&<GambitTileArt/>}
      {mode.id==='midnight-valley'&&<ValleyTileArt/>}
      {mode.id===HOTLINE_MODE_ID&&<HotlineTileArt/>}
      {mode.id==='indian-ruby'&&<SunsetLobbyArt/>}
      {mode.id==='texas-holdem'&&<div className="poker-tile-art"><span className="poker-card"><b>A</b>♠</span><span className="poker-card red"><b>K</b>♥</span><span className="poker-card"><b>Q</b>♣</span></div>}
      {mode.id==='roulette'&&<LobbyModeArt id={mode.id} format="tile"/>}
      {mode.id===ARCADE_MODE_ID&&<div className="arcade-tile-scene">
        <span className="arcade-tile-spark one"/><span className="arcade-tile-spark two"/>
        <span className="arcade-tile-spark three"/>
        <span className="arcade-tile-machine"><span>✦</span></span>
      </div>}
    </div>
    <div className="game-info">
      <div className="game-category">{mode.id==='midnight-descent'?(language==='de'?'ACTION-ROGUELITE · NEUES FENSTER':'ACTION ROGUELITE · NEW WINDOW'):(categoryById[mode.id] || mode.category.toUpperCase())}</div>
      <h3>{mode.title}</h3>
      <p>{mode.description}</p>
      <div className="game-actions">
        <button type="button" className="lobby-gold-button" disabled={!mode.enabled}
          onClick={()=>onOpen(mode.id)}>
          <span aria-hidden="true">{mode.id==='casino-empire'||mode.id==='midnight-descent'?'↗':'▶'}</span>
          {mode.id==='midnight-descent'?(language==='de'?'Öffnen':'Open'):mode.id==='casino-empire'? (language==='de'?'Öffnen':'Enter') :
            (language==='de'?'Spielen':'Play')}
        </button>
        {mode.secondary && <button className="lobby-secondary" type="button"
          onClick={()=>onSecondary(mode.id)} disabled={!mode.enabled}
          title={language==='de'?'Neues Fenster':'New window'} aria-label="New window">↗</button>}
      </div>
    </div>
  </article>;
}
function DailyLogin({data,onClaim,onToggle,expanded}:{data:LobbySnapshot;onClaim:()=>void;onToggle:()=>void;expanded:boolean}) {
  const de = data.language==='de';
  const daily = data.dailyLogin;
  return <section className="lobby-daily dashboard-daily" aria-label={de?'Tägliche Belohnungen':'Daily rewards'}>
    <div className="daily-header">
      
      <span className="lobby-eyebrow">✦ {de?'DEIN MIDNIGHT CLUB':'THE MIDNIGHT CLUB'}</span>
      <h2>{de?'Täglicher Login':'Daily Login'}</h2>
      <p>{de?'Eine kleine Belohnung für deinen Besuch. Ohne Verlust von Serien: Die nächste Belohnung wartet auf dich.':
        'A little something for stopping by. No streaks, no pressure. Your next reward always waits.'}</p>
    </div>
    <div className="daily-visual" aria-hidden="true">
      <div className="daily-visual-copy">
        <span>{de?'DEIN HEUTIGER BONUS':'TODAY AT THE CLUB'}</span>
        <strong>{daily.canClaim?daily.activeReward:(de?'Bis morgen':'See you tomorrow')}</strong>
      </div>
    </div>
    <div className="daily-cycle-heading">
      <strong>{de?'7-Tage-Belohnungen':'7-day rewards'}</strong>
      <span>{daily.totalClaims} {de?'Besuche belohnt':'claims earned'}</span>
    </div>
    <div className="daily-rewards" data-expanded={expanded}>
      {daily.rewards.map(reward=>{
        const completed = reward.day <= daily.cycleCompletedSteps;
        const active = daily.canClaim && reward.day === daily.activeStep;
        const claimedToday = daily.claimedToday && reward.day === daily.activeStep;
        return <div key={reward.day} hidden={!expanded&&reward.day!==daily.activeStep&&reward.day!==daily.nextStep} data-daily-reward-day={reward.day} className={'daily-reward '+(active?'current ':completed?'claimed ':'upcoming ')+(reward.pack?'has-pack':'')}
          aria-current={active?'step':undefined}>
          <span className="daily-reward-top">
            <b>{de?'Tag':'Day'} {reward.day}</b>
            <span aria-hidden="true">{completed?'✓':active?'✦':reward.pack?'◆':'◇'}</span>
          </span>
          <strong className="daily-reward-bankroll">{reward.bankroll}</strong>
          <small>◆ {reward.coins} {de?'Münzen':'coins'}</small>
          {reward.pack&&<span className="daily-pack">{reward.pack} {de?'Paket':'pack'}</span>}
          <span className="daily-reward-state">
            {active?(de?'ABHOLBEREIT':'READY'):claimedToday?(de?'HEUTE ERHALTEN':'CLAIMED TODAY'):
              completed?(de?'ERHALTEN':'CLAIMED'):(de?'ALS NÄCHSTES':'UP NEXT')}
          </span>
        </div>;
      })}
    </div>
    <button className="dashboard-link daily-expand" type="button" aria-expanded={expanded} onClick={onToggle}>{expanded?(de?"Weniger anzeigen":"Show less"):(de?"Alle 7 Belohnungen":"All 7 rewards")} {expanded?"⌃":"⌄"}</button>
    <div className="daily-footer">
      <p>{daily.canClaim?
        (de?'Tag '+daily.activeStep+' wartet auf dich.':'Day '+daily.activeStep+' is ready for you.'):
        (de?'Für heute bereits abgeholt. Nächste Belohnung: '+daily.nextReward:
          'Claimed today. Next visit: '+daily.nextReward)}</p>
      <button type="button" className={'daily-claim '+(daily.canClaim?'ready':'claimed')}
        onClick={onClaim} disabled={!daily.canClaim}>
        <span aria-hidden="true">{daily.canClaim?'✦':'✓'}</span>
        {daily.canClaim?(de?'BELOHNUNG ABHOLEN':'CLAIM REWARD'):
          (de?'HEUTE ABGEHOLT':'CLAIMED TODAY')}
      </button>
    </div>
  </section>;
}
function LobbyApp() {
  const [data,setData] = useState<LobbySnapshot>(fallbackLobby);
  const [shop,setShop] = useState<ShopSnapshot>(previewShop);
  const [scratchcards,setScratchcards] = useState<ScratchcardSnapshot>(previewScratchcards);
  const [recordsVisible,setRecordsVisible] = useState<RecordsPage|null>(null);
  const [challenges,setChallenges] = useState<ChallengesSnapshot>(previewChallenges);
  const [statistics,setStatistics] = useState<StatisticsSnapshot>(previewStatistics);
  const [account,setAccount] = useState<AccountSnapshot>(previewAccount);
  const [history,setHistory] = useState<HistorySnapshot>(previewHistory);
  const [vault,setVault] = useState<VaultSnapshot>(previewVault);
  const [album,setAlbum] = useState<AlbumSnapshot>(previewAlbum);
  const [albumResult,setAlbumResult] = useState<AlbumResult|null>(null);
  const [vaultReward,setVaultReward] = useState<VaultReward|null>(null);
  const [vaultNotice,setVaultNotice] = useState<string|null>(null);
  const [seasons,setSeasons] = useState<SeasonsSnapshot>(previewSeasons);
  const [challengesLoaded,setChallengesLoaded] = useState(!embeddedLobby);
  const [statisticsLoaded,setStatisticsLoaded] = useState(!embeddedLobby);
  const [accountLoaded,setAccountLoaded] = useState(!embeddedLobby);
  const [historyLoaded,setHistoryLoaded] = useState(!embeddedLobby);
  const [vaultLoaded,setVaultLoaded] = useState(!embeddedLobby);
  const [albumLoaded,setAlbumLoaded] = useState(!embeddedLobby);
  const [seasonsLoaded,setSeasonsLoaded] = useState(!embeddedLobby);
  const [recordsPending,setRecordsPending] = useState<string|null>(null);
  const [profilePrestigeResult,setProfilePrestigeResult] = useState<PrestigeOutcome|null>(null);
  const [shopVisible,setShopVisible] = useState(false);
  const [scratchcardsVisible,setScratchcardsVisible] = useState(false);
  const [scratchcardsLoaded,setScratchcardsLoaded] = useState(!embeddedLobby);
  const [scratchcardsPending,setScratchcardsPending] = useState<'buy'|'collect'|null>(null);
  const [scratchcardsNotice,setScratchcardsNotice] = useState<{success:boolean;message:string}|null>(null);
  const [shopLoaded,setShopLoaded] = useState(!embeddedLobby);
  const [shopPending,setShopPending] = useState<string|null>(null);
  const [shopNotice,setShopNotice] = useState<{success:boolean;message:string}|null>(null);
  const [filter,setFilter] = useState<Filter>('all');
  const [libraryPreferences,setLibraryPreferences]=useState(readLibraryPreferences);
  const libraryRef=useRef(libraryPreferences);
  const changeLibrary=(value:LibraryPreferences)=>{
    libraryRef.current=value;
    writeLibraryPreferences(value);
    setLibraryPreferences(value);
  };
  const rememberSelection=(id:string)=>changeLibrary(rememberLibrarySelection(libraryRef.current,id));
  const pendingClaim=useRef<(PendingDailyClaim & {sentAt:number})|null>(null);
  const [claimReceipt,setClaimReceipt]=useState<DailyClaimReceipt|null>(null);
  const navScroll=useRef<HTMLDivElement>(null);
  const navMarker=useRef<HTMLDivElement>(null);
  const [arcadeOpen,setArcadeOpen] = useState(false);
  const [pokerOpen,setPokerOpen]=useState(false);
  const [gambitOpen,setGambitOpen]=useState(false);
  const [valleyOpen,setValleyOpen]=useState(false);
  const [hotlineOpen,setHotlineOpen]=useState(false);
  const [valleyAccessOpen,setValleyAccessOpen]=useState(false);
  const [gambitResume,setGambitResume]=useState(false);
  const [updates,setUpdates] = useState<LobbyUpdatesSnapshot>(fallbackUpdates);
  const [updatesOpen,setUpdatesOpen] = useState(false);
  const [exitOpen,setExitOpen] = useState(false);
  const [newsOpen,setNewsOpen]=useState(false);
  const [newsShown,setNewsShown]=useState(false);
  const [settingsOpen,setSettingsOpen] = useState(false);
  const [dailyOpen,setDailyOpen] = useState(false);
  const [lowMotion,setLowMotion] = useState(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const {gridRef,requestFilter,cancelFilterMotion}=useLobbyFilterMotion(
    filter,setFilter,!lowMotion && data.animationsEnabled);

  const [nativeSnapshotReceived,setNativeSnapshotReceived] = useState(!embeddedLobby);
  const [nativePreviewNotice,setNativePreviewNotice] = useState<string|null>(null);
  useLayoutEffect(()=>{
    const parent=navScroll.current,marker=navMarker.current;
    if(!parent||!marker)return;
    const sync=()=>{
      const selected=parent.querySelector<HTMLElement>('.lobby-nav-item[aria-current="page"]');
      if(!selected){marker.style.opacity='0';return;}
      // offsetTop is in the scrolling content coordinate system.
      marker.style.height=selected.offsetHeight+'px';
      marker.style.transform='translate3d(0,'+selected.offsetTop+'px,0)';
      marker.style.opacity='1';
      marker.dataset.ready='true';
    };
    sync();
    const resize=new ResizeObserver(sync);
    resize.observe(parent);
    return ()=>resize.disconnect();
  },[filter,recordsVisible,shopVisible,scratchcardsVisible,arcadeOpen,nativeSnapshotReceived]);
  useEffect(()=>{
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const listener = () => setLowMotion(media.matches);
    media.addEventListener('change',listener);
    return ()=>media.removeEventListener('change',listener);
  },[]);
  useEffect(()=>{
    const stop = onRecordsMessage(message=>{
      if(message.type==='lobby.records.show'){
        setRecordsVisible(message.data.page);setShopVisible(false);setScratchcardsVisible(false);lobbyCommand('lobby.scratchcards.close');setDailyOpen(false);setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);
      }else if(message.type==='lobby.records.snapshot'){
        if(message.data.page==='challenges'){setChallenges(message.data.snapshot);setChallengesLoaded(true);}
        else if(message.data.page==='statistics'){setStatistics(message.data.snapshot);setStatisticsLoaded(true);}
        else if(message.data.page==='profile'){setAccount(message.data.snapshot);setAccountLoaded(true);}
        else if(message.data.page==='history'){setHistory(message.data.snapshot);setHistoryLoaded(true);}
        else if(message.data.page==='vault'){setVault(message.data.snapshot);setVaultLoaded(true);}
        else if(message.data.page==='album'){setAlbum(message.data.snapshot);setAlbumLoaded(true);}
        else {setSeasons(message.data.snapshot);setSeasonsLoaded(true);}
      }else if(message.type==='lobby.album.result'){
        // The native reply includes the durable opening receipt. Consume it
        // directly so slow/invalid full archive snapshots cannot strand a
        // committed pack on the "breaking seal" screen.
        if(message.data.pending!==undefined)
          setAlbum(previous=>({...previous,pending:message.data.pending!}));
        setAlbumResult(message.data);
      }else if(message.type==='lobby.records.vault.result'){
        setRecordsPending(null);
        setVaultNotice(message.data.message);
        if(message.data.success)setVaultReward(message.data.reward);
      }else if(message.type==='lobby.profile.prestige.result'){
        setRecordsPending(null);setProfilePrestigeResult(message.data);
      }else if(message.type==='lobby.records.result'){
        setRecordsPending(null);
        setShopNotice({success:message.data.success,message:message.data.message});
      }
    });
    return stop;
  },[]);
  useEffect(()=>{
    const stop = onShopMessages(message=>{
      if(message.type==='lobby.shop.snapshot'){setShop(message.data);setShopLoaded(true);}
      else if(message.type==='lobby.shop.result'){
        setShopPending(null);
        setShopNotice({success:message.data.success,message:message.data.message});
      }
      else if(message.type==='lobby.shop.show'){setShopVisible(true);setRecordsVisible(null);setScratchcardsVisible(false);lobbyCommand('lobby.scratchcards.close');setDailyOpen(false);setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);}
      else if(message.type==='lobby.shop.hide'){setShopVisible(false);}
    });
    return stop;
  },[]);
  useEffect(()=>{
    return onScratchcardMessages(message=>{
      if(message.type==='lobby.scratchcards.snapshot'){
        setScratchcards(message.data);
        setScratchcardsLoaded(true);
      }else{
        setScratchcardsPending(null);
        setScratchcardsNotice(message.data.success?null:
          {success:false,message:message.data.message});
      }
    });
  },[]);
  useEffect(()=>onUpdateSnapshot(setUpdates),[]);
  // Native window-close actions reuse this already-mounted React surface.
  // No second WebView2 controller is needed while the lobby is visible.
  useEffect(()=>{
    const host=window.chrome?.webview;
    const onHostMessage=(event:MessageEvent)=>{
      const value:unknown=event.data;
      if(value&&typeof value==='object'
        &&(value as {type?:unknown}).type==='lobby.exit.show')setExitOpen(true);
    };
    host?.addEventListener('message',onHostMessage);
    return()=>host?.removeEventListener('message',onHostMessage);
  },[]);
  useEffect(()=>{
    // The native WebView2 host starts hidden. Hidden webviews can suspend
    // requestAnimationFrame indefinitely, so a frame-based ready handshake
    // would deadlock the lobby and leave the old WPF fallback visible.
    const stop = onLobbySnapshot(snapshot=>{
      const pending=pendingClaim.current;
      if(isConfirmedDailyClaim(pending,snapshot.dailyLogin)){
        setClaimReceipt({id:snapshot.dailyLogin.totalClaims,day:pending!.day,
          before:pending!.bankrollValue,after:snapshot.bankrollValue??null});
        pendingClaim.current=null;
      }
      setData(snapshot);
      setNativeSnapshotReceived(true);
    });
    lobbyCommand('lobby.ready');
    return stop;
  },[]);
  useEffect(()=>{
    // Announce readiness only after React committed the real player snapshot.
    // This effect does not depend on visibility, timers or animation frames.
    if (nativeSnapshotReceived) { finishModeBoot(); lobbyCommand('lobby.ui-ready'); }
  },[nativeSnapshotReceived]);
  useEffect(()=>{
    document.documentElement.lang=data.language;
    document.title='Blackjack Casino · Lobby';
  },[data.language]);
  useEffect(()=>{
    // NativePreview describes capabilities, not whether the editorial News is
    // shown. The native host requests it only for the first ready lobby.
    if(nativeSnapshotReceived&&data.showStartupNews===true&&!newsShown){
      setNewsShown(true);
      setNewsOpen(true);
    }
  },[nativeSnapshotReceived,data.showStartupNews,newsShown]);
  const de = data.language==='de';
  const nativePreview = data.nativePreview===true;
  const previewUnavailable = () => setNativePreviewNotice(de
    ? 'Diese Funktion ist noch nicht mit der NativeShell-Vorschau verbunden. Spielstände werden nicht verändert.'
    : 'This feature is not connected to the NativeShell preview yet. Player data has not changed.');
  const closeRecords = () => {
    setRecordsVisible(null);setRecordsPending(null);setShopNotice(null);setVaultReward(null);setVaultNotice(null);setAlbumResult(null);setProfilePrestigeResult(null);
    lobbyCommand('lobby.records.close');
  };
  const openRecords = (page:RecordsPage) => {
    setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);
    if(scratchcardsVisible)closeScratchcards();
    if(shopVisible)closeShop();
    setRecordsVisible(page);setDailyOpen(false);setShopNotice(null);setRecordsPending(null);setProfilePrestigeResult(null);
    if(page==='vault'){setVaultReward(null);setVaultNotice(null);}
    if(page==='album')setAlbumResult(null);
    if(page==='challenges')setChallengesLoaded(!embeddedLobby);
    else if(page==='statistics')setStatisticsLoaded(!embeddedLobby);
    else if(page==='profile')setAccountLoaded(!embeddedLobby);
    else if(page==='history')setHistoryLoaded(!embeddedLobby);
    else if(page==='vault')setVaultLoaded(!embeddedLobby);
    else if(page==='album')setAlbumLoaded(!embeddedLobby);
    else setSeasonsLoaded(!embeddedLobby);
    lobbyCommand('lobby.records.open',page);
  };
  const closeScratchcards = () => {
    setScratchcardsVisible(false);
    setScratchcardsPending(null);
    setScratchcardsNotice(null);
    lobbyCommand('lobby.scratchcards.close');
  };
  const openScratchcards = () => {
    if(shopVisible)closeShop();
    if(recordsVisible)closeRecords();
    setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);
    setDailyOpen(false);
    setScratchcardsVisible(true);
    setScratchcardsLoaded(!embeddedLobby);
    setScratchcardsNotice(null);
    lobbyCommand('lobby.scratchcards.open');
  };
  const buyScratchcard = (gameId:string) => {
    if(scratchcardsPending || !embeddedLobby)return;
    setScratchcardsPending('buy');
    setScratchcardsNotice(null);
    lobbyCommand('lobby.scratchcards.buy',crypto.randomUUID(),gameId);
  };
  const collectScratchcard = (id:string) => {
    if(scratchcardsPending || !embeddedLobby)return;
    setScratchcardsPending('collect');
    lobbyCommand('lobby.scratchcards.collect',id);
  };
  const openShop = () => {
    setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);
    if(scratchcardsVisible)closeScratchcards();
    if(recordsVisible)closeRecords();
    setShopNotice(null);
    setShopVisible(true);setShopLoaded(!embeddedLobby);setDailyOpen(false);
    lobbyCommand('lobby.shop.open');
  };
  const closeShop = () => {
    setShopVisible(false);setShopNotice(null);setShopPending(null);
    lobbyCommand('lobby.shop.close');
  };
  const launchMode = (id:string,resume=false)=>{
    cancelFilterMotion();
    if(scratchcardsVisible)closeScratchcards();
    if(nativePreview&&id!==ARCADE_MODE_ID&&id!==HOTLINE_MODE_ID&&id!=='midnight-valley'&&!data.modes.some(mode=>mode.id===id&&mode.enabled)){
      previewUnavailable();return;
    }
    if(shopVisible)closeShop();
    if(recordsVisible)closeRecords();
    if(id===ARCADE_MODE_ID||id===HOTLINE_MODE_ID||id==='midnight-valley'||data.modes.some(mode=>mode.id===id&&mode.enabled))rememberSelection(id);
    setValleyOpen(false);setHotlineOpen(false);
    if(id===HOTLINE_MODE_ID){setDailyOpen(false);setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);setHotlineOpen(true);return;}
    if(id==='midnight-valley'){setDailyOpen(false);setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);setValleyOpen(true);return;}
    if(id==='roulette'&&!embeddedLobby){window.location.href='./roulette.html';return;}
    if(id===ARCADE_MODE_ID){
      setDailyOpen(false);setFilter('all');setArcadeOpen(true);
      return;
    }
    setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);
    if(id==='midnight-gambit'){setDailyOpen(false);setGambitResume(resume);setGambitOpen(true);return;}
    if(id==='texas-holdem'){setDailyOpen(false);setPokerOpen(true);return;}
    lobbyCommand('lobby.open',id);
  };
  const openMode=(id:string,resume=false)=>{
    if(id==='midnight-valley'){setValleyAccessOpen(true);return;}
    launchMode(id,resume);
  };
  const openSecondary = (id:string)=>{
    if(id==='midnight-valley'){setValleyAccessOpen(true);return;}
    if(nativePreview&&!data.modes.some(mode=>mode.id===id&&mode.secondary)){previewUnavailable();return;}
    if(data.modes.some(mode=>mode.id===id&&mode.enabled&&mode.secondary))rememberSelection(id);
    lobbyCommand('lobby.open-secondary',id);
  };
  const openProgression = (id:string)=>{
    if(scratchcardsVisible)closeScratchcards();
    if(id==='Cosmetic Shop'){openShop();return;}
    if(id==="Collector's Album"||id==='Album'){openRecords('album');return;}
    if(id==='Challenges'||id==='Statistics'||id==='Season Pass'){
      openRecords(id==='Challenges'?'challenges':id==='Season Pass'?'season':'statistics');return;
    }
    if(shopVisible)closeShop();
    if(recordsVisible)closeRecords();
    lobbyCommand('lobby.progression',id);
  };
  const chooseNav = (id:Filter)=>{
    cancelFilterMotion();
    setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);
    if(id==='scratchcards'){openScratchcards();return;}
    if(scratchcardsVisible)closeScratchcards();
    if(id==='collections') {openProgression("Collector's Album");return;}
    if(id==='shop') {openShop();return;}
    if(shopVisible)closeShop();
    if(recordsVisible)closeRecords();
    if(id==='stats') {openProgression('Statistics');return;}
    if(id==='season') {openProgression('Season Pass');return;}
    if(id==='challenges') {openProgression('Challenges');return;}
    if(id==='vault') {openRecords('vault');return;}
    if(id==='daily') {setDailyOpen(true);setFilter('daily');return;}
    if(id==='profile') {openRecords('profile');return;}
    setDailyOpen(false);
    if(id==='all'||filter==='all'||filter==='daily')setFilter(id);
    else requestFilter(id);
  };
  const openUpdates = () => {
    setSettingsOpen(false);
    setUpdatesOpen(true);
    lobbyCommand('lobby.updates.open');
  };
  const cancelExit=()=>{
    setExitOpen(false);
    lobbyCommand('lobby.exit.cancel');
  };
  const confirmExit=()=>{
    setExitOpen(false);
    lobbyCommand('lobby.exit');
  };
  const closeUpdates = () => {
    if(updates.busy)return;
    setUpdatesOpen(false);
    lobbyCommand('lobby.updates.close');
  };
  // Arcade is a local selection screen; it does not issue an unknown native game route.
  // Preserve the artwork DOM and its Pixi scene objects while a subpage is
  // open. Hiding instead of unmounting prevents delayed icon reconstruction.
  const lobbyContentVisible=recordsVisible===null&&!shopVisible&&!scratchcardsVisible&&!arcadeOpen&&!pokerOpen&&!gambitOpen&&!valleyOpen&&!hotlineOpen;
  useEffect(()=>{
    if(!lobbyContentVisible)cancelFilterMotion();
  },[lobbyContentVisible]);
  const claimDaily=()=>{
    if(!data.dailyLogin.canClaim)return;
    const previous=pendingClaim.current;
    // A missing/failed native reply must never lock the claim button forever.
    if(previous&&previous.totalClaims===data.dailyLogin.totalClaims &&
      Date.now()-previous.sentAt<1600)return;
    pendingClaim.current={totalClaims:data.dailyLogin.totalClaims,
      day:data.dailyLogin.activeStep,bankrollValue:data.bankrollValue??null,
      sentAt:Date.now()};
    lobbyCommand('lobby.daily.claim');
  };
  // Keep the same keyed tile elements across category changes; their PixiJS
  // sprites and first-frame readiness must not reset when returning to Lobby.
  const allModes=[...data.modes.filter(x=>x.id!==ARCADE_MODE_ID&&x.id!=='midnight-valley'&&x.id!==HOTLINE_MODE_ID),arcadeLobbyMode(data.language),valleyLobbyMode(data.language),hotlineLobbyMode(data.language)];
  const modes = stableLobbyTiles(
    allModes,
    filter,artOrder);
  const hasVisibleModes=modes.some(({visible})=>visible);
  const home=filter==='all';
  const dailyPage=filter==='daily';
  const catalogVisible=lobbyContentVisible&&!home&&!dailyPage;
  const category= navigation.find(n=>n.id===filter);
  const library=<GameLibrary modes={allModes} language={data.language} preferences={libraryPreferences}
    onChange={changeLibrary} onOpen={openMode} active={lobbyContentVisible&&!dailyPage}/>;
  if(embeddedLobby&&!nativeSnapshotReceived){
    return <div className="casino-lobby-shell native-lobby-boot" role="status" aria-live="polite">
      <div className="native-lobby-loading">THE MIDNIGHT CLUB · {data.language==='de'?'Lade Spielerdaten…':'Loading player data…'}</div>
    </div>;
  }
  return <><div className="casino-lobby-shell" data-reduced={lowMotion || !data.animationsEnabled} style={gambitOpen||valleyOpen||hotlineOpen?{display:"none"}:undefined}>
    {nativePreviewNotice&&<div className="native-preview-notice" role="status">
      <strong>{de?'NativeShell-Vorschau':'NativeShell Preview'}</strong>
      <span>{nativePreviewNotice}</span>
      <button type="button" onClick={()=>setNativePreviewNotice(null)}
        aria-label={de?'Hinweis schließen':'Dismiss notice'}>×</button>
    </div>}
    <LobbyAmbient motionEnabled={!lowMotion && data.animationsEnabled}/>
    <DailyClaimFlight receipt={claimReceipt} enabled={!lowMotion && data.animationsEnabled}/>
    <header className="lobby-topbar">
      <button className="lobby-brand" type="button"
        onPointerDown={event=>{if(event.pointerType!=='touch')event.preventDefault();}}
        onClick={event=>{cancelFilterMotion();if(event.detail>0)event.currentTarget.blur();if(shopVisible)closeShop();if(recordsVisible)closeRecords();if(scratchcardsVisible)closeScratchcards();setGambitOpen(false);setPokerOpen(false);setArcadeOpen(false);setDailyOpen(false);setFilter('all');}}>
        <span className="brand-spade" aria-hidden="true">♠</span>
        <span><b>BLACKJACK CASINO</b><i>THE MIDNIGHT CLUB</i></span>
      </button>
      <div className="lobby-top-status">
        <button className="header-widget header-compact" onClick={()=>openProgression('Challenges')}>
          <span className="header-emoji">♛</span><span><small>{de?'AUFGABEN':'CHALLENGES'}</small>
          <b>{data.challengeCompleted} / {data.challengeTotal} · {percent(data.challengeOverallFraction)}</b><Progress value={data.challengeOverallFraction}/></span>
        </button>
        <button className="header-widget header-compact" onClick={()=>openProgression("Collector's Album")}>
          <span className="header-emoji">▤</span><span><small>ALBUM</small><b>{data.albumOwned} / {data.albumTotal}</b></span>
        </button>
        <button className="header-widget profile-widget" onClick={()=>openRecords('profile')}>
          <PlayerPortrait portrait={data.portraitVariant} frame={data.frameVariant}/><span><b>{data.displayName}</b>
          <small>LV {data.level} · ◆ {data.coins}</small><em><CosmeticTitle variant={data.titleVariant}>{localizedSudokuTitleName(data.title,data.language)}</CosmeticTitle></em></span>
          {data.prestige>0&&<PrestigeMark prestige={data.prestige} size="compact"/>}
        </button>
        <button className="header-widget vault-widget" onClick={()=>openRecords('vault')}>
          <VaultIcon tier={data.vaultTier}/><span>
            <small>VAULT · {data.vaultTier}</small><b>{data.vaultAmount} / {data.vaultCapacity}</b>
            <Progress value={data.vaultFraction} tone="gold"/></span>
        </button>
      </div>
      <div className="lobby-finances">
        <span><small>BANKROLL</small><BankrollCounter value={data.bankroll}
          numeric={data.bankrollValue} receipt={claimReceipt}
          enabled={!lowMotion && data.animationsEnabled}/></span>
        {data.showEmpireBalance&&<span className="empire-wallet"><small>EMPIRE CREDITS</small><EmpireCreditsCounter value={data.empireCredits}/></span>}
      </div>
      <button type="button" className="lobby-exit" onClick={()=>setExitOpen(true)}>
        ↪ <span>{de?'Beenden':'Exit'}</span>
      </button>
    </header>
    <div className={'lobby-body '+(lobbyContentVisible?'dashboard-layout dashboard-collapsed editorial-layout '+(home?'editorial-home-layout ':dailyPage?'editorial-daily-layout ':'editorial-category-layout '):'')+(scratchcardsVisible?'scratch-active':shopVisible?'shop-active':recordsVisible||pokerOpen||gambitOpen?'records-active':arcadeOpen?'arcade-active':'')}>
      <nav className="lobby-nav editorial-nav" aria-label={de?'Casino-Navigation':'Casino navigation'}>
        <div className="lobby-nav-scroll" ref={navScroll}>
        <div ref={navMarker} className="lobby-nav-selection-track" aria-hidden="true"/>
        {navigation.map(n=><button type="button" key={n.id}
          aria-current={(scratchcardsVisible?n.id==='scratchcards':shopVisible?n.id==='shop':recordsVisible?n.id===(recordsVisible==='challenges'?'challenges':recordsVisible==='statistics'?'stats':recordsVisible==='history'?'profile':recordsVisible==='vault'?'vault':recordsVisible==='album'?'collections':recordsVisible==='season'?'season':'profile'):n.id===filter)?'page':undefined}
          className={'lobby-nav-item '+((scratchcardsVisible?n.id==='scratchcards':shopVisible?n.id==='shop':recordsVisible?n.id===(recordsVisible==='challenges'?'challenges':recordsVisible==='statistics'?'stats':recordsVisible==='vault'?'vault':recordsVisible==='album'?'collections':recordsVisible==='season'?'season':'profile'):n.id===filter)?'selected':'')+(n.id==='daily'?' daily-nav':'')+(n.id==='collections'?' nav-section-start':'')}
          onClick={()=>chooseNav(n.id)}>
          <NavIcon name={n.id}/>
          <span className="lobby-nav-label" title={de?n.de:n.en}>{de?n.de:n.en}</span>
          {((n.id==='challenges'&&data.challengesReady>0)||
            (n.id==='collections'&&data.albumPacksReady>0))&&
            <span className="nav-ready" aria-label={
              (n.id==='collections'
                ?(de?'Ungeöffnete Packs: ':'Unopened packs: ')
                :(de?'Abholbereite Belohnungen: ':'Claimable rewards: '))+
              (n.id==='collections'?data.albumPacksReady:data.challengesReady)}>
              +{Math.min(99,n.id==='collections'?data.albumPacksReady:data.challengesReady)}
            </span>}
        </button>)}
        <button className="lobby-nav-item editorial-news-nav" type="button" onClick={()=>setNewsOpen(true)}><NavIcon name="news"/><span className="lobby-nav-label">News</span></button>
        <div className="editorial-nav-ornament" aria-hidden="true"><i/><span>◆</span><i/></div>
        </div>
        <button type="button" className="lobby-updates-entry lobby-settings-entry" data-testid="lobby-settings-entry"
          aria-haspopup="dialog" aria-expanded={settingsOpen}
          onClick={()=>{setUpdatesOpen(false);setSettingsOpen(true);}}>
          <NavIcon name="settings"/>
          <span>{de?'Einstellungen':'Settings'}</span>
        </button>
        <button type="button" className="lobby-updates-entry" data-testid="lobby-updates-entry"
          aria-haspopup="dialog" aria-expanded={updatesOpen}
          onClick={openUpdates}>
          <NavIcon name="updates"/>
          <span>{de?'Updates':'Updates'}</span>
          {updates.updateAvailable&&<span className="lobby-updates-dot" aria-label={de?'Update verfügbar':'Update available'}/>}
        </button>
      </nav>
      {recordsVisible==='challenges'?<ModernChallenges data={challenges}
        language={data.language} loaded={challengesLoaded} pending={recordsPending}
        onBack={()=>{closeRecords();setFilter('all');}}
        onClaim={id=>{setRecordsPending(id);lobbyCommand('lobby.records.claim',id);}}
        onClaimAll={()=>{setRecordsPending('all');lobbyCommand('lobby.records.claim-all');}}/>:
      recordsVisible==='statistics'?<ModernStatistics data={statistics}
        language={data.language} loaded={statisticsLoaded}
        onBack={()=>{closeRecords();setFilter('all');}}/>:
      recordsVisible==='profile'?<ModernAccount data={account} loaded={accountLoaded} pending={recordsPending}
        notice={shopNotice} prestigeOutcome={profilePrestigeResult}
        motionEnabled={!lowMotion&&data.animationsEnabled}
        language={data.language} onBack={()=>{closeRecords();setFilter('all');}}
        onRoute={route=>route==='shop'?openShop():route==='album'?openProgression("Collector's Album"):
          openRecords(route as RecordsPage)}
        onRename={name=>{setRecordsPending('rename');renamePlayer(name);}}
        onEquip={id=>{setRecordsPending(id);lobbyCommand('lobby.profile.equip',id);}}
        onPrestige={()=>{setRecordsPending('prestige');lobbyCommand('lobby.profile.prestige');}}
        onExport={()=>{setRecordsPending('export');lobbyCommand('lobby.profile.export');}}
        onFolder={()=>{setRecordsPending('folder');lobbyCommand('lobby.profile.folder');}}/>:
      recordsVisible==='history'?<ModernHistory data={history} loaded={historyLoaded}
        language={data.language} onBack={()=>{closeRecords();setFilter('all');}}/>:
      recordsVisible==='album'?<ModernAlbum data={album} loaded={albumLoaded}
        language={data.language} animate={!lowMotion&&data.animationsEnabled}
        soundEnabled={data.albumSoundEnabled} result={albumResult}
        onBack={()=>{closeRecords();setFilter('all');}}
        onOpen={(rarity:AlbumRarity)=>lobbyCommand('lobby.album.open',rarity)}
        onComplete={id=>lobbyCommand('lobby.album.complete',id)}
        onClaim={id=>lobbyCommand('lobby.album.claim',id)}
        onShop={openShop}/>:
      recordsVisible==='vault'?<ModernVault data={vault} loaded={vaultLoaded}
        language={data.language} pending={recordsPending==='vault'} reward={vaultReward} notice={vaultNotice}
        onBack={()=>{closeRecords();setFilter('all');}}
        onOpen={()=>{setRecordsPending('vault');lobbyCommand('lobby.records.vault.open');}}
        onAlbum={()=>openProgression("Collector's Album")}/>:
      recordsVisible==='season'?<ModernSeasons data={seasons} loaded={seasonsLoaded}
        language={data.language} pending={recordsPending} onBack={()=>{closeRecords();setFilter('all');}}
        onActivate={id=>{setRecordsPending(id);lobbyCommand('lobby.records.season.activate',id);}}/>:
      shopVisible?<ModernShop shop={shop} loaded={shopLoaded} language={data.language} pending={shopPending}
        motionEnabled={!lowMotion && data.animationsEnabled}
        onBack={()=>{closeShop();setFilter('all');}}
        onCosmetic={id=>{setShopPending(id);lobbyCommand('lobby.shop.action',id);}}
        onPack={rarity=>{setShopPending(rarity);lobbyCommand('lobby.shop.pack',rarity);}}
        onAlbum={()=>openProgression("Collector's Album")}/>:
      scratchcardsVisible?<ModernScratchcards data={scratchcards} loaded={scratchcardsLoaded}
        embedded={embeddedLobby} language={data.language} motionEnabled={!lowMotion&&data.animationsEnabled} pending={scratchcardsPending}
        notice={scratchcardsNotice}
        onBack={()=>{closeScratchcards();setFilter('all');}}
        onBuy={buyScratchcard} onCollect={collectScratchcard}/>:

      pokerOpen?<PokerScreen language={data.language} onBack={()=>setPokerOpen(false)}/>:
      arcadeOpen?<ArcadeMenu language={data.language} onBack={()=>setArcadeOpen(false)}/>:null}
      <main className={'lobby-main editorial-main '+(home?'editorial-home-main':dailyPage?'editorial-daily-main':'editorial-category-main')} style={{display:lobbyContentVisible?undefined:'none'}}>
        {home&&lobbyContentVisible&&<EditorialHome data={data} modes={allModes} recent={libraryPreferences.recent}
          motionEnabled={!lowMotion&&data.animationsEnabled} library={library}
          onOpen={openMode} onCategory={chooseNav} onProfile={()=>openRecords('profile')}
          onDaily={()=>chooseNav('daily')} onClaim={claimDaily} onChallenges={()=>openRecords('challenges')}/>}
        {dailyPage&&lobbyContentVisible&&<div className="editorial-daily-page">
          <header className="editorial-page-heading"><div><small>THE MIDNIGHT CLUB · REWARDS</small><h1>{de?'Täglicher Login':'Daily Login'}</h1></div>
          <button type="button" className="dashboard-link" onClick={()=>chooseNav('all')}>← {de?'Startseite':'Home'}</button></header>
          <DailyLogin data={data} onClaim={claimDaily} expanded={dailyOpen} onToggle={()=>setDailyOpen(x=>!x)}/>
        </div>}
        {!home&&!dailyPage&&<header className="editorial-page-heading">
          <div><small>THE MIDNIGHT CLUB · COLLECTION</small><h1>{de?category?.de:category?.en}</h1>
          <p>{de?'Wähle dein nächstes Spiel.':'Choose your next experience.'}</p></div>
          {library}<button type="button" className="dashboard-link" onClick={()=>chooseNav('all')}>← {de?'Startseite':'Home'}</button>
        </header>}
        <section ref={gridRef} className={'lobby-game-grid filtered editorial-catalog '+(!catalogVisible?'editorial-catalog-hidden':'')}
          aria-label={de?'Spiele und Aktivitäten':'Games and activities'} aria-hidden={!catalogVisible}>
          {modes.map(({mode,visible})=><GameTile key={mode.id} mode={mode}
            hidden={home||dailyPage||!visible} language={data.language}
            motionEnabled={!lowMotion && data.animationsEnabled}
            onOpen={openMode} onSecondary={openSecondary}/>)}
          <LobbyGridArt motionEnabled={!lowMotion&&data.animationsEnabled} active={catalogVisible}/>
          {!hasVisibleModes&&<p className="empty-mode">{de?'Keine Spiele in dieser Kategorie.':'No games in this category.'}</p>}
        </section>
        {!embeddedLobby&&!home&&<small className="browser-note">Browser preview · navigation requires the Windows client.</small>}
      </main>
    </div>
    {newsOpen&&<ModernNews entries={data.news?.length?data.news:(fallbackLobby.news??[])}
      installedVersion={data.installedVersion??updates.installedVersion}
      releaseSpecific={!!data.news?.length&&data.newsReleaseSpecific===true}
      language={data.language} motionEnabled={!lowMotion&&data.animationsEnabled}
      onClose={()=>setNewsOpen(false)}/>} 
    {settingsOpen&&<div className="lobby-updates-backdrop">
      <section className="lobby-updates-panel lobby-settings-panel" role="dialog" aria-modal="true"
        aria-label={de?'Casino-Einstellungen':'Casino settings'}>
        <header className="lobby-updates-header">
          <div><small>THE MIDNIGHT CLUB</small>
            <h2>{de?'Einstellungen':'Settings'}</h2>
            <p>{de?'Musik, Sprache und Casino-Anzeige verwalten.':'Manage language, music and the shared casino display.'}</p>
          </div>
          <button type="button" className="lobby-updates-close" aria-label={de?'Schließen':'Close'}
            onClick={()=>setSettingsOpen(false)}>×</button>
        </header>
        <label className="lobby-settings-language">
          <span>{de?'Sprache':'Language'}</span>
          <select data-testid="lobby-language-select" value={data.language}
            onChange={e=>lobbyCommand('lobby.language.set',e.target.value)}>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
          </select>
        </label>

        <label className="lobby-settings-check">
          <input type="checkbox" data-testid="lobby-music-enabled" checked={data.musicEnabled}
            onChange={e=>lobbyCommand('lobby.settings.music',String(e.target.checked))}/>
          <span>{de?'Hintergrundmusik':'Background music'}</span>
        </label>
        <label className="lobby-settings-volume">
          <span>{de?'Musiklautstärke':'Music volume'}: <strong>{Math.round(data.musicVolume*100)}%</strong></span>
          <input type="range" data-testid="lobby-music-volume" min={0} max={32} step={2}
            value={Math.round(data.musicVolume*100)}
            onChange={e=>lobbyCommand('lobby.settings.volume',e.target.value)}/>
        </label>
        <label className="lobby-settings-check">
          <input type="checkbox" data-testid="lobby-empire-balance" checked={data.showEmpireBalance}
            onChange={e=>lobbyCommand('lobby.settings.empire',String(e.target.checked))}/>
          <span>{de?'Empire-Guthaben in der Kopfzeile anzeigen':'Show Empire balance in header'}</span>
        </label>
        <button type="button" onClick={()=>lobbyCommand('lobby.settings.fullscreen')}>
          {de?'Vollbild umschalten (F11)':'Toggle fullscreen (F11)'}
        </button>
        <details className="lobby-asset-credits">
          <summary>{de?'Grafik-Credits und Lizenzen':'Artwork credits and licenses'}</summary>
          <p>Midnight Valley · Pixemith Free Pixel UI Pack — Pixemith (pixemith.com), CC0 1.0.</p>
          <p>{de?'Originalpaket: ArslanEren-Dev auf itch.io. Die Lizenzdatei liegt bei den lokalen Spielassets.':'Original pack: ArslanEren-Dev on itch.io. The license is included with the local game assets.'}</p>
        </details>
      </section>
    </div>}
    {updatesOpen&&<ModernUpdates state={updates} language={data.language}
      onClose={closeUpdates} onChannel={value=>lobbyCommand('lobby.updates.channel.set',value)}
      onCheck={()=>lobbyCommand('lobby.updates.check')}
      onInstall={()=>lobbyCommand('lobby.updates.install')}/>}
    {valleyAccessOpen&&<ValleyAccessPrompt language={data.language} onCancel={()=>setValleyAccessOpen(false)} onUnlock={()=>{setValleyAccessOpen(false);launchMode('midnight-valley');}}/>}
    {exitOpen&&<ExitPrompt language={data.language} onStay={cancelExit} onExit={confirmExit}/>}
    {shopNotice&&<div role="status" className={'shop-notice '+(shopNotice.success?'success':'error')}>
      <span>{shopNotice.message}</span>
      <button type="button" onClick={()=>setShopNotice(null)} aria-label="Dismiss message">×</button>
    </div>}
  </div>{hotlineOpen&&<HotlineGame language={data.language} onBack={()=>setHotlineOpen(false)}/>}{valleyOpen&&<ValleyScreen language={data.language} motionEnabled={!lowMotion&&data.animationsEnabled} onBack={()=>setValleyOpen(false)}/>}{gambitOpen&&<div className="gambit-fullscreen"><GambitScreen resumeOnOpen={gambitResume} language={data.language} motionEnabled={!lowMotion&&data.animationsEnabled} masterMusic={data.musicEnabled} masterVolume={data.musicVolume} onBack={()=>{setGambitOpen(false);lobbyCommand('lobby.refresh');}}/></div>}</>;
}

createRoot(document.getElementById('root')!).render(<LobbyApp/>);
