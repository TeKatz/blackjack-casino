import {PairBar,usePair} from '../lobby/PairBar';
import {LegionScreen} from './legion';
import {BounceScreen} from './bounce';
import {gameTitle} from '../gameIdentity';
import {PuzzleStudioScreen} from './PuzzleStudioScreen';
import {NonogramScreen} from './NonogramScreen';
import {isStudioReply,issueStudioIntent} from './puzzleStudioBridge';
import type {StudioIntent} from './puzzleStudioBridge';
import {finishModeBoot} from '../boot/finishModeBoot';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { isLoungeId, readLoungeSnapshot, sendLoungeCommand } from './bridge';
import type { LoungeId, LoungeSnapshot } from './bridge';
import { SudokuScreen } from './sudoku';
import { SolitaireScreen } from './solitaire';
import { WordSearchScreen } from './wordSearch';
import { MemoryScreen } from './memory';
import { JigsawScreen } from './jigsaw';
import { AdventureScreen } from './adventure';
import { TowerDefenseScreen } from './towerDefense';
import { MinesweeperScreen } from './minesweeper';
import { isSudokuReply, issueSudokuIntent } from './sudokuBridge';
import type { SudokuIntent } from './sudokuBridge';
import { isSolitaireReply, issueSolitaireIntent } from './solitaireBridge';
import type { SolitaireIntent } from './solitaireBridge';
import { isWordSearchReply, issueWordSearchIntent } from './wordSearchBridge';
import type { WordSearchIntent } from './wordSearchBridge';
import { isMemoryReply, issueMemoryIntent } from './memoryBridge';
import type { MemoryIntent } from './memoryBridge';
import { isJigsawReply, issueJigsawIntent } from './jigsawBridge';
import type { JigsawIntent } from './jigsawBridge';
import { isTaleReply, issueTaleIntent } from './adventureBridge';
import type { TaleIntent } from './adventureBridge';
import {isTowerReply,issueTowerIntent} from './towerDefenseBridge';
import type {TowerIntent} from './towerDefenseBridge';
import {isSweepReply,issueSweepIntent} from './minesweeperBridge';
import type {SweepIntent} from './minesweeperBridge';
import {LoungePreview} from './LoungePreview';
import {MasteryPanel} from './mastery';
import {ChessScreen,useChessCommands} from './chess';
import {JewelsScreen,useJewelCommands} from './jewels';
import {retainJewelSnapshot} from './jewelsBridge';
import {SingularityScreen} from './singularity';
import './singularity.css';
import {BilliardsScreen} from './billiards';
import './billiards.css';
import {PinballScreen} from './pinball';
import './pinball.css';
import './lounge.css';
import '../layout/qhd.css';
import './loungeQhd.css';
import './livingGallery.css';
import {galleryPage, galleryFormat, GALLERY_CAPACITY} from './livingGallery';

type Language = 'de' | 'en';
type Filter = 'all' | 'puzzles' | 'cards' | 'stories' | 'strategy' | 'development';
type Localized = { en: string; de: string };
type GalleryId = LoungeId | 'singularity' | 'billiards' | 'pinball' | 'bounce' | 'legion';
type GameInfo = { id: GalleryId; category: Exclude<Filter,'all'>; title: Localized; subtitle: Localized;
  description: Localized; icon: string; decoration: string; };
const bounceGame:GameInfo={id:'bounce',category:'strategy',title:gameTitle('bounce'),subtitle:{en:'Chase the perfect rebound',de:'Finde den perfekten Winkel'},description:{en:'Clear the golden targets and catch the ball for another shot.',de:'Triff alle goldenen Ziele und fange die Kugel für einen weiteren Schuss.'},icon:'●',decoration:'AIM · BOUNCE · MASTER'};
const legionGame:GameInfo={id:'legion',category:'development',title:{en:'Midnight Legion',de:'Midnight Legion'},subtitle:{en:'Storm the Frost Pass',de:'Stürme den Frostpass'},description:{en:'Lead an army through moving blades and multiplier gates to the final battle.',de:'Führe deine Armee durch Multiplikatortore und vorbei an Sägen bis zur Endschlacht.'},icon:'⚔',decoration:'DEV · 3D · LEGION'};
const singularityGame: GameInfo = {id:'singularity',category:'development',title:gameTitle('singularity'),subtitle:{en:'Consume an entire galaxy',de:'Verschlinge eine ganze Galaxie'},description:{en:'Grow a black hole by absorbing a finite galaxy of 10⁶⁰ mass units. Developer prototype.',de:'Lass ein Schwarzes Loch wachsen, indem du eine endliche Galaxie mit 10⁶⁰ Masseneinheiten absorbierst. Entwickler-Prototyp.'},icon:'◉',decoration:'DEV · GRAVITY · GROWTH'};
const pinballGame:GameInfo={id:'pinball',category:'strategy',title:gameTitle('pinball'),subtitle:{en:'Keep the ball alive',de:'Halte die Kugel im Spiel'},description:{en:'Three unique machines with mechanical flippers, boosters, portals and stellar novas. Earn challenges and Lounge Mastery.',de:'Drei eigenständige Flipper mit Boostern, Portalen und Sternen-Novas. Sammle Challenges und Lounge Mastery.'},icon:'◉',decoration:'FLIP · REBOUND · MASTER'};
const billiardsGame:GameInfo={id:'billiards',category:'strategy',title:gameTitle('billiards'),subtitle:{en:'The perfect angle',de:'Der perfekte Winkel'},description:{en:'Play 8-ball, 9-ball, free practice and 50 precision trickshots. Collect exclusive cues, tables and ball sets.',de:'Spiele 8-Ball, 9-Ball, freies Training und 50 präzise Trickshots. Sammle exklusive Queues, Tische und Kugelsets.'},icon:'⑧',decoration:'AIM · STRIKE · MASTER'};
const catalog: GameInfo[] = [
  {id:'jewels',category:'puzzles',title:gameTitle('jewels'),subtitle:{en:'Every match shines',de:'Jedes Match funkelt'},description:{en:'Follow the Royal Journey from the Royal Collection into the Lost Dynasty. Master 100 varied levels.',de:'Folge der Royal Journey von der Royal Collection in die Lost Dynasty und meistere 100 abwechslungsreiche Level.'},icon:'◆',decoration:'MATCH · SHINE · CASCADE'},
  {id:'chess',category:'strategy',title:gameTitle('chess'),subtitle:{en:'Think ahead',de:'Denke voraus'},description:{en:'Play classic chess against four levels of offline AI. Your match is saved after every move.',de:'Spiele klassisches Schach gegen vier Offline-KI-Stufen. Jeder Zug wird gespeichert.'},icon:'♞',decoration:'THINK · PLAN · PLAY'},
  { id:'sudoku', category:'puzzles', title:gameTitle('sudoku'),
    subtitle:{en:'The quiet grid',de:'Das stille Raster'},
    description:{en:'Six difficulties, daily puzzles and a saved game for every quiet moment.',
      de:'Sechs Schwierigkeitsgrade, Tagesrätsel und gespeicherte Partien für jede ruhige Minute.'},
    icon:'▦',decoration:'1  ·  9  ·  3' },
  { id:'solitaire', category:'cards', title:gameTitle('solitaire'),
    subtitle:{en:'A well-played hand',de:'Ein ruhiges Kartenspiel'},
    description:{en:'Klondike, FreeCell, Spider, Pyramid, Golf and TriPeaks. Your deals stay saved.',
      de:'Klondike, FreeCell, Spider, Pyramid, Golf und TriPeaks. Deine Partien bleiben gespeichert.'},
    icon:'♠',decoration:'A  ♠  K  ♥' },
  { id:'word-search',category:'puzzles',title:gameTitle('word-search'),
    subtitle:{en:'Find your words',de:'Finde deine Wörter'},
    description:{en:'Explore themed letter grids without a countdown. Continue your last puzzle anytime.',
      de:'Entdecke Themenrätsel ohne Zeitdruck. Dein letztes Rätsel lässt sich jederzeit fortsetzen.'},
    icon:'⌕',decoration:'W  O  R  D' },
  { id:'memory',category:'cards',title:gameTitle('memory'),
    subtitle:{en:'A little recollection',de:'Eine kleine Erinnerung'},
    description:{en:'Turn cards, uncover pairs and build your streak. Every match at your pace.',
      de:'Decke Karten auf, finde Paare und baue deine Serie aus. Ganz in deinem Tempo.'},
    icon:'◈',decoration:'◇  ◆  ◇  ◆' },
  { id:'jigsaw',category:'puzzles',title:gameTitle('jigsaw'),
    subtitle:{en:'Piece by piece',de:'Stück für Stück'},
    description:{en:'Pick a scene and a piece count. Leave and return to the same unfinished picture.',
      de:'Wähle Motiv und Teilezahl. Ein begonnenes Bild wartet beim nächsten Besuch auf dich.'},
    icon:'✧',decoration:'◪  ◩  ◰' },
  { id:'tales-backroom',category:'stories',title:gameTitle('tales-backroom'),
    subtitle:{en:'A story behind the door',de:'Geschichten hinter der Tür'},
    description:{en:'Create a character, roll the d20 and follow a branching tabletop adventure.',
      de:'Erstelle deinen Charakter, wirf den W20 und erlebe verzweigte Pen-&-Paper-Abenteuer.'},
    icon:'✦',decoration:'D20  ·  STORY' },
  { id:'tower-defense',category:'strategy',title:gameTitle('tower-defense'),
    subtitle:{en:'Hold the midnight line',de:'Verteidige die Mitternachtsfeste'},
    description:{en:'Build towers, upgrade defences and face fifteen enemy waves. A strategy game at your own pace.',
      de:'Errichte Türme, verbessere deine Verteidigung und überstehe 15 Gegnerwellen. Strategie in deinem Tempo.'},
    icon:'♜',decoration:'DEFEND  ·  UPGRADE  ·  SURVIVE' },
  { id:'minesweeper',category:'strategy',title:gameTitle('minesweeper'),
    subtitle:{en:'Chart the unknown',de:'Kartiere die Dunkelheit'},
    description:{en:'Reveal a nocturnal minefield, mark hazards and use one Echo Scan to read the stars.',
      de:'Decke ein nächtliches Minenfeld auf, markiere Gefahren und nutze einen Echo-Scan, um die Sterne zu lesen.'},
    icon:'✺',decoration:'OBSERVE  ·  MARK  ·  SURVIVE' },
  {id:'nonograms',category:'puzzles',title:gameTitle('nonograms'),subtitle:{en:'Pictures in the numbers',de:'Bilder aus Zahlen'},description:{en:'Twenty-five uniquely solvable pictures from 5×5 to 25×25. Mark, reveal and collect completed motifs.',de:'25 eindeutig lösbare Bilder von 5×5 bis 25×25. Markiere Felder und sammle gelöste Motive.'},icon:'▦',decoration:'PIXELS · LOGIC'},
  {id:'mahjong',category:'puzzles',title:gameTitle('mahjong'),subtitle:{en:'The quiet tile garden',de:'Der stille Steingarten'},description:{en:'Thirty solvable layered layouts. Match free tiles, request a hint or undo the last pair.',de:'30 lösbare Layouts mit mehreren Ebenen. Finde freie Paare, nutze Hinweise oder nimm ein Paar zurück.'},icon:'◇',decoration:'TILES · PAIRS'},
  billiardsGame,
  pinballGame,
  bounceGame,
];
const words = {
 en: {club:'THE MIDNIGHT CLUB',back:'← Casino lobby',kicker:'A QUIETER CORNER',
 title:'Your time, your pace.',intro:'Take a seat away from the casino floor. Thirteen distinct ways to unwind, all available offline.',
 all:'All activities',puzzles:'Puzzles',cards:'Cards & memory',stories:'Adventures',strategy:'Strategy',
 play:'ENTER GAME',continued:'Your progress is preserved',loading:'Opening your lounge…',
 foot:'THE CHILL LOUNGE',note:'No entry fees. No rush. Save states and rewards stay with your existing profile.',
 version:'LOCAL · OFFLINE'},
 de: {club:'THE MIDNIGHT CLUB',back:'← Casino-Lobby',kicker:'EINE RUHIGERE ECKE',
 title:'Deine Zeit. Dein Tempo.',intro:'Eine kleine Auszeit vom Casino. Dreizehn unterschiedliche Spiele, vollständig offline verfügbar.',
 all:'Alle Aktivitäten',puzzles:'Rätsel',cards:'Karten & Memory',stories:'Abenteuer',strategy:'Strategie',
 play:'SPIEL ÖFFNEN',continued:'Dein Fortschritt bleibt gespeichert',loading:'Deine Lounge wird geöffnet…',
 foot:'THE CHILL LOUNGE',note:'Keine Einsätze. Kein Zeitdruck. Spielstände und Belohnungen bleiben erhalten.',
 version:'LOKAL · OFFLINE'},
};
function App() {
 const pair=usePair();
 const flippers=useMemo<[string,string]|undefined>(()=>pair?.mode==='pinball'?[pair.players[0].input,pair.players[1].input]:undefined,
  [pair?.mode,pair?.players[0].input,pair?.players[1].input]);
 const exitPinball=()=>flippers?sendLoungeCommand('lounge.close'):setPinballOpen(false);
 const [snapshot,setSnapshot]=useState<LoungeSnapshot|null>(null);
 const [singularityOpen,setSingularityOpen]=useState(false);
 const [billiardsOpen,setBilliardsOpen]=useState(false);
 const [pinballOpen,setPinballOpen]=useState(false);
 const [filter,setFilter]=useState<Filter>('all');
 const [page,setPage]=useState(0);
 const [featured,setFeatured]=useState<GalleryId>(()=>{
   try {const saved=localStorage.getItem('lounge.gallery.featured');return (saved==='singularity'||catalog.some(g=>g.id===saved))?saved as GalleryId:'chess';} catch {return 'chess';}
 });
 function chooseFeatured(id:GalleryId){setFeatured(id);setPage(0);try{localStorage.setItem('lounge.gallery.featured',id);}catch{/* preference is optional */}}
 const [masteryOpen,setMasteryOpen]=useState(false);
 const [masteryGain,setMasteryGain]=useState(0);
 const lastMastery=useRef<number|null>(null);
 useEffect(()=>{
  const total=snapshot?.mastery?.total;
  if(total===undefined)return;
  const previous=lastMastery.current;lastMastery.current=total;
  if(previous!==null&&total>previous)setMasteryGain(total-previous);
 },[snapshot?.mastery?.total]);
 useEffect(()=>{
  if(!masteryGain)return;
  const id=window.setTimeout(()=>setMasteryGain(0),4500);
  return()=>window.clearTimeout(id);
 },[masteryGain]);
 const [pending,setPending]=useState<string|null>(null);
 const [sudokuError,setSudokuError]=useState('');
 const [solitairePending,setSolitairePending]=useState<string|null>(null);
 const [solitaireError,setSolitaireError]=useState('');
 const [wordSearchPending,setWordSearchPending]=useState<string|null>(null);
 const [wordSearchError,setWordSearchError]=useState('');
 const [memoryPending,setMemoryPending]=useState<string|null>(null);
 const [memoryError,setMemoryError]=useState('');
 const [jigsawPending,setJigsawPending]=useState<string|null>(null);
 const [jigsawError,setJigsawError]=useState('');
 const [adventurePending,setAdventurePending]=useState<string|null>(null);
 const [adventureError,setAdventureError]=useState('');
 const [towerDefensePending,setTowerDefensePending]=useState<string|null>(null);
 const [towerDefenseError,setTowerDefenseError]=useState('');
 const [sweepPending,setSweepPending]=useState<string|null>(null);
 const [sweepError,setSweepError]=useState('');
 const [studioPending,setStudioPending]=useState<string|null>(null);
 const [studioError,setStudioError]=useState('');
 const studioPendingRef=useRef<string|null>(null);
 const studioSnapshotRef=useRef<LoungeSnapshot|null>(null);
 const [studioAck,setStudioAck]=useState(0);
 const signalled=useRef(false);
 useEffect(()=>{
   const webview=window.chrome?.webview;
   const handler=(event:MessageEvent)=>{
     const incoming=readLoungeSnapshot(event.data);
     if (incoming) {
       studioSnapshotRef.current=incoming;
       setSnapshot(previous=>({...incoming,jewels:retainJewelSnapshot(previous?.jewels,incoming.jewels)??null}));
       // Clear the stale-revision notice only after a valid authoritative frame arrives.
       if(incoming.towerDefense)
         setTowerDefenseError(previous=>previous==='Defence changed. Refreshing.'?'':previous);
     }
     const msg:unknown=event.data;
     if(msg&&typeof msg==='object'&&'type' in msg&&msg.type==='lounge.puzzle-studio.result'&&'data' in msg&&isStudioReply(msg.data)){
       const reply=msg.data;
       if(studioPendingRef.current===reply.requestId){
         studioPendingRef.current=null;setStudioError(reply.success?'':reply.message);setStudioPending(null);
         setStudioAck(n=>n+1);
       }
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.tower-defense.result'
       &&'data' in msg&&isTowerReply(msg.data)){
       const reply=msg.data;
       setTowerDefensePending(prev=>prev===reply.requestId?null:prev);
       setTowerDefenseError(reply.success?'':reply.message);
       if(!reply.success && reply.message==='Defence changed. Refreshing.')
         sendLoungeCommand('lounge.ready');
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.minesweeper.result'
       &&'data' in msg&&isSweepReply(msg.data)){
       const reply=msg.data;
       setSweepPending(prev=>prev===reply.requestId?null:prev);
       setSweepError(reply.success?'':reply.message);
       if(!reply.success&&reply.message==='Field changed. Refreshing.')
         sendLoungeCommand('lounge.ready');
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.sudoku.result'
       &&'data' in msg&&isSudokuReply(msg.data)){
       const reply=msg.data;
       setPending(prev=>prev===reply.requestId?null:prev);
       if(!reply.success)setSudokuError(reply.message);
       else setSudokuError('');
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.solitaire.result'
       &&'data' in msg&&isSolitaireReply(msg.data)){
       const reply=msg.data;
       setSolitairePending(prev=>prev===reply.requestId?null:prev);
       setSolitaireError(reply.success?'':reply.message);
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.word-search.result'
       &&'data' in msg&&isWordSearchReply(msg.data)){
       const reply=msg.data;
       setWordSearchPending(prev=>prev===reply.requestId?null:prev);
       setWordSearchError(reply.success?'':reply.message);
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.memory.result'
       &&'data' in msg&&isMemoryReply(msg.data)){
       const reply=msg.data;
       setMemoryPending(prev=>prev===reply.requestId?null:prev);
       setMemoryError(reply.success?'':reply.message);
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.jigsaw.result'
       &&'data' in msg&&isJigsawReply(msg.data)){
       const reply=msg.data;
       setJigsawPending(prev=>prev===reply.requestId?null:prev);
       setJigsawError(reply.success?'':reply.message);
     }
     if(msg&&typeof msg==='object'&&!Array.isArray(msg)
       &&'type' in msg&&msg.type==='lounge.adventure.result'
       &&'data' in msg&&isTaleReply(msg.data)){
       const reply=msg.data;
       setAdventurePending(prev=>prev===reply.requestId?null:prev);
       setAdventureError(reply.success?'':reply.message);
     }
   };
   webview?.addEventListener('message',handler);
   sendLoungeCommand('lounge.ready');
   return()=>webview?.removeEventListener('message',handler);
 },[]);
 useEffect(()=>{
   if (snapshot && !signalled.current) {
     signalled.current=true;
     finishModeBoot();
      sendLoungeCommand('lounge.ui-ready');
   }
 },[snapshot]);
 useEffect(()=>{
  if(!pending&&!solitairePending&&!wordSearchPending&&!memoryPending&&!jigsawPending&&!adventurePending&&!towerDefensePending&&!sweepPending&&!studioPending)return;
  const id=window.setTimeout(()=>{
   const message=snapshot?.language==='de'?'Bestätigung fehlt. Der aktuelle Spielstand wird neu geladen.':'Confirmation missing. Refreshing the saved game.';
   if(pending){setPending(null);setSudokuError(message);}
   if(solitairePending){setSolitairePending(null);setSolitaireError(message);}
   if(wordSearchPending){setWordSearchPending(null);setWordSearchError(message);}
   if(memoryPending){setMemoryPending(null);setMemoryError(message);}
   if(jigsawPending){setJigsawPending(null);setJigsawError(message);}
   if(adventurePending){setAdventurePending(null);setAdventureError(message);}
   if(towerDefensePending){setTowerDefensePending(null);setTowerDefenseError(message);}
   if(sweepPending){setSweepPending(null);setSweepError(message);}
   if(studioPending&&studioPendingRef.current===studioPending){studioPendingRef.current=null;setStudioPending(null);setStudioError(message);setStudioAck(n=>n+1);}
   sendLoungeCommand('lounge.ready');
  },8000);
  return()=>window.clearTimeout(id);
 },[pending,solitairePending,wordSearchPending,memoryPending,jigsawPending,adventurePending,towerDefensePending,sweepPending,studioPending,snapshot?.language]);
 const language:Language=snapshot?.language??'en', t=words[language];
 const chessCommands=useChessCommands(snapshot?.chess??null,language);
 const jewelCommands=useJewelCommands(snapshot?.jewels??null,language,snapshot?.animationsEnabled??true,snapshot?.soundEnabled??true);
 const singularityKey=snapshot?.singularityProfileKey;
 const bounceKey=snapshot?.bounceProfileKey;
 const [bounceProfile,setBounceProfile]=useState<string|null>(null);
 const showingBounce=!!bounceKey&&bounceProfile===bounceKey&&!snapshot?.boardOnly;
 useEffect(()=>{if(!bounceKey||snapshot?.boardOnly||bounceProfile!==bounceKey)setBounceProfile(null);},[bounceKey,snapshot?.boardOnly,bounceProfile]);
 const [legionOwner,setLegionOwner]=useState<string|null>(null);
 const showingLegion=!!singularityKey&&legionOwner===singularityKey&&!snapshot?.boardOnly;
 useEffect(()=>{if(!showingLegion)setLegionOwner(null);},[showingLegion]);
 const showingSingularity=singularityOpen&&!!singularityKey&&!snapshot?.boardOnly;
 const pinballKey=snapshot?.pinballProfileKey;
 const showingPinball=(pinballOpen||!!flippers)&&!!pinballKey&&!snapshot?.boardOnly;
 useEffect(()=>{if(!pinballKey||snapshot?.boardOnly)setPinballOpen(false);},[pinballKey,snapshot?.boardOnly]);
 const billiardsKey=snapshot?.billiardsProfileKey;
 const showingBilliards=billiardsOpen&&!!billiardsKey&&!snapshot?.boardOnly;
 useEffect(()=>{if(!billiardsKey||snapshot?.boardOnly)setBilliardsOpen(false);},[billiardsKey,snapshot?.boardOnly]);
 const showingOverview=!!snapshot&&!showingLegion&&!showingBounce&&!showingSingularity&&!showingBilliards&&!showingPinball&&!snapshot.jewels&&!snapshot.chess&&!snapshot.sudoku&&!snapshot.solitaire
   &&!snapshot.wordSearch&&!snapshot.memory&&!snapshot.jigsaw&&!snapshot.adventure
   &&!snapshot.towerDefense&&!snapshot.minesweeper&&!snapshot.studio;
 const availableCatalog=useMemo(()=>{const regular=catalog.filter(game=>(game.id!=='bounce'||(!!bounceKey&&!snapshot?.boardOnly))&&(game.id!=='billiards'||!!billiardsKey)&&(game.id!=='pinball'||!!pinballKey));return singularityKey&&!snapshot?.boardOnly?[...regular,singularityGame,legionGame]:regular;},[bounceKey,billiardsKey,pinballKey,singularityKey,snapshot?.boardOnly]);
 const effectiveFeatured=catalog.some(game=>game.id===featured)?featured:'chess';
 const effectiveFilter=filter==='development'&&!singularityKey?'all':filter;
 const filtered=useMemo(()=>availableCatalog.filter(game=>effectiveFilter==='all'||game.category===effectiveFilter),[effectiveFilter,availableCatalog]);
 const visible=galleryPage(filtered,effectiveFeatured,page);
 const pages=Math.max(1,Math.ceil(filtered.length/GALLERY_CAPACITY));
 const statusMap=useMemo(()=>new Map<GalleryId,string|null>((snapshot?.games??[]).map(game=>[game.id,game.status] as const)),[snapshot]);
 const groups: {id:Filter;name:string}[]=[
   {id:'all',name:t.all},{id:'puzzles',name:t.puzzles},
   {id:'cards',name:t.cards},{id:'stories',name:t.stories},{id:'strategy',name:t.strategy},
   ...(singularityKey?[{id:'development' as const,name:language==='de'?'Entwicklung · DEV':'Development · DEV'}]:[]),
 ];
 function open(id:GalleryId) {
   if(id==='legion'){
     if(showingOverview&&singularityKey&&!snapshot?.boardOnly&&!masteryOpen)setLegionOwner(singularityKey);
     return;
   }
   if(id==='bounce'){
     if(showingOverview&&bounceKey&&!snapshot?.boardOnly&&!masteryOpen)setBounceProfile(bounceKey);
     return;
   }
   if(id==='pinball'){if(showingOverview&&pinballKey&&!snapshot?.boardOnly&&!masteryOpen)setPinballOpen(true);return;} if(id==='billiards'){if(showingOverview&&billiardsKey&&!snapshot?.boardOnly&&!masteryOpen)setBilliardsOpen(true);return;} if(id==='singularity'){if(showingOverview&&singularityKey)setSingularityOpen(true);return;} if(snapshot && isLoungeId(id))sendLoungeCommand('lounge.open',id); }
 function studioCommand(intent:StudioIntent):boolean{
   // Use the last received native revision, not the last rendered revision.
   const latest=studioSnapshotRef.current;
   if(!latest?.studio||!latest.studioSession||latest.studioRevision===undefined||studioPendingRef.current)return false;
   setStudioError('');
   const request=issueStudioIntent(latest.studioSession,latest.studioRevision,intent);
   studioPendingRef.current=request;setStudioPending(request);
   return true;
 }
 function towerDefenseCommand(intent:TowerIntent){
   if(!snapshot||(towerDefensePending&&intent.action!=='tower.exit')||!snapshot.towerDefense)return;
   setTowerDefenseError('');
   setTowerDefensePending(issueTowerIntent(snapshot.towerDefenseSession,snapshot.towerDefenseRevision,intent));
 }
 function sweepCommand(intent:SweepIntent){
   if(!snapshot||!snapshot.minesweeper||(sweepPending&&intent.action!=='mine.exit'))return;
   setSweepError('');
   setSweepPending(issueSweepIntent(snapshot.minesweeperSession,snapshot.minesweeperRevision,intent));
 }
 function command(intent:SudokuIntent) {
   if(!snapshot||pending||!snapshot.sudoku)return;
   setSudokuError('');
   setPending(issueSudokuIntent(snapshot.session,snapshot.revision,intent));
 }
 function solitaireCommand(intent:SolitaireIntent){
   if(!snapshot||solitairePending||!snapshot.solitaire)return;
   setSolitaireError('');
   setSolitairePending(issueSolitaireIntent(snapshot.solitaireSession,snapshot.solitaireRevision,intent));
 }
 function wordSearchCommand(intent:WordSearchIntent){
   if(!snapshot||wordSearchPending||!snapshot.wordSearch)return;
   setWordSearchError('');
   setWordSearchPending(issueWordSearchIntent(snapshot.wordSearchSession,snapshot.wordSearchRevision,intent));
 }
 function adventureCommand(intent:TaleIntent){
   if(!snapshot||adventurePending||!snapshot.adventure)return;
   setAdventureError('');
   setAdventurePending(issueTaleIntent(snapshot.adventureSession,snapshot.adventureRevision,intent));
 }
 function jigsawCommand(intent:JigsawIntent){
   if(!snapshot||jigsawPending||!snapshot.jigsaw)return;
   setJigsawError('');
   setJigsawPending(issueJigsawIntent(snapshot.jigsawSession,snapshot.jigsawRevision,intent));
 }
 function memoryCommand(intent:MemoryIntent){
   if(!snapshot||memoryPending||!snapshot.memory)return;
   setMemoryError('');
   setMemoryPending(issueMemoryIntent(snapshot.memorySession,snapshot.memoryRevision,intent));
 }
 if(showingLegion)return <LegionScreen de={language==='de'} motion={snapshot?.animationsEnabled??true} exit={()=>setLegionOwner(null)}/>;
 return <main className={"chill-shell"+(snapshot?.boardOnly?" board-only":"")+(snapshot?.towerDefense?" bastion-open":"")+(snapshot?.minesweeper?" sweep-open":"")+(snapshot?.chess?" chess-open":"")+(snapshot?.jewels?" jewels-open":"")+(showingSingularity?" singularity-open":"")+(showingBilliards?" billiards-open":"")+(showingPinball?" pinball-open":"")+(showingOverview?(masteryOpen?" mastery-open":" chill-home"):"")+(snapshot?.memory?.screen==='library'?" memory-library-open":"")+(snapshot?.jigsaw?.screen==="game"?" jigsaw-open":"")+(snapshot?.studio?.mode==="mahjong"&&snapshot.studio.screen==="game"?" mahjong-open":"")+(snapshot?.studio?.mode==="nonograms"?" nonogram-open":"")+(snapshot?.studio?.mode==="nonograms"&&snapshot.studio.screen==="game"&&snapshot.studio.size>=20?" nonogram-dense":"")} data-pending={!!(pending||solitairePending||wordSearchPending||memoryPending||jigsawPending||adventurePending||towerDefensePending||sweepPending)} data-motion={snapshot?.animationsEnabled??true}>
   <div className="chill-sparkles" aria-hidden="true"/>
   <header className="chill-header">
     <div className="chill-mark" aria-hidden="true">✦</div>
     <div className="chill-brand"><span>{t.club}</span><strong>Chill Lounge</strong></div>
     <span className="chill-local">{t.version}</span>
     {masteryOpen&&showingOverview&&snapshot?.mastery&&<div className="mastery-header-balances"><span>{language==='de'?'Lifetime':'Lifetime'} <b>{snapshot.mastery.total.toLocaleString(language)} MP</b></span><span>{language==='de'?'Verfügbar':'Available'} <b>{snapshot.mastery.available.toLocaleString(language)} MP</b></span></div>}
     {masteryGain>0&&!showingOverview&&<span className="mastery-gain" role="status">✦ +{masteryGain.toLocaleString(language)} MP</span>}
     {showingBounce ? <button className="chill-exit" onClick={()=>setBounceProfile(null)}>← Chill Lounge</button>
       : showingPinball ? <button className="chill-exit" onClick={exitPinball}>← Chill Lounge</button>
       : showingBilliards ? <button className="chill-exit" onClick={()=>setBilliardsOpen(false)}>← Chill Lounge</button>
       : showingSingularity ? <button className="chill-exit" onClick={()=>setSingularityOpen(false)}>← Chill Lounge</button>
       : snapshot?.jewels ? <button className="chill-exit" disabled={jewelCommands.pending} onClick={()=>jewelCommands.send(snapshot.jewels?.screen==='game'?'jewels.menu':'jewels.exit')}>{snapshot.jewels.screen==='game'?(language==='de'?'← Raumauswahl':'← Room selection'):'← Chill Lounge'}</button>
       : snapshot?.chess ? <button className="chill-exit" disabled={chessCommands.pending} onClick={()=>chessCommands.send(snapshot.chess?.screen==='game'?'chess.menu':'chess.exit')}>{snapshot.chess.screen==='game'?(language==='de'?'← Schachmenü':'← Chess menu'):'← Chill Lounge'}</button>
       : masteryOpen&&showingOverview ? <button className="chill-exit" onClick={()=>setMasteryOpen(false)}>← Chill Lounge</button>
       : snapshot?.studio ? <button className="chill-exit" aria-disabled={!!studioPending} onClick={()=>studioCommand({action:snapshot.studio?.screen==='game'?'studio.menu':'studio.exit'})}>{snapshot.studio.screen==='game'?(language==='de'?'← Levelauswahl':'← Level selection'):'← Chill Lounge'}</button>
       : snapshot?.minesweeper
       ? <button className="chill-exit" disabled={!!sweepPending}
           onClick={()=>sweepCommand({action:snapshot.minesweeper?.screen==='menu'?'mine.exit':'mine.menu'})}>
           {snapshot.minesweeper.screen==='menu'?'← Chill Lounge':
            (language==='de'?'← Feldauswahl':'← Field selection')}</button>
       : snapshot?.towerDefense
       ? <button className="chill-exit"
           onClick={()=>towerDefenseCommand({action:snapshot.towerDefense?.screen==='menu'?'tower.exit':'tower.menu'})}>
             {snapshot.towerDefense.screen==='menu'?'← Chill Lounge':(language==='de'?'← Kartenauswahl':'← Map selection')}</button>
       : snapshot?.adventure
       ? <button className="chill-exit" disabled={!!adventurePending||snapshot.adventure.screen==='encounter'}
           onClick={()=>adventureCommand({action:snapshot.adventure?.screen==='library'?'adventure.exit':
             snapshot.adventure?.screen==='board'?'adventure.board.close':'adventure.back'})}>
           {snapshot.adventure.screen==='library'?'← Chill Lounge':
             snapshot.adventure.screen==='board'?(language==='de'?'← Zur Geschichte':'← Back to story'):
             snapshot.adventure.screen==='encounter'?(language==='de'?'Tabletop-Begegnung':'Tabletop encounter'):
             (language==='de'?'← Abenteuer':'← Adventure library')}</button>
       : snapshot?.jigsaw
       ? <button className="chill-exit" disabled={!!jigsawPending}
           onClick={()=>jigsawCommand({action:snapshot.jigsaw?.screen==='library'?'jigsaw.exit':'jigsaw.back'})}>
           {snapshot.jigsaw.screen==='library'?'← Chill Lounge':'← Puzzle-Studio'}</button>
       : snapshot?.memory
       ? <button className="chill-exit" disabled={!!memoryPending}
           onClick={()=>memoryCommand({action:snapshot.memory?.screen==='library'?'memory.exit':'memory.back'})}>
           {snapshot.memory.screen==='library'?'← Chill Lounge'
             :(language==='de'?'← Memory-Auswahl':'← Memory cabinet')}</button>
       : snapshot?.wordSearch
       ? <button className="chill-exit" disabled={!!wordSearchPending}
           onClick={()=>wordSearchCommand({action:snapshot.wordSearch?.screen==='game'?'word-search.back':'word-search.exit'})}>
           {snapshot.wordSearch.screen==='game'
             ? (language==='de'?'← Wortsuche-Auswahl':'← Word Search library')
             : '← Chill Lounge'}</button>
       : snapshot?.solitaire
       ? <button className="chill-exit" disabled={!!solitairePending}
           onClick={()=>solitaireCommand({action:snapshot.solitaire?.screen==='game'?'solitaire.back':'solitaire.exit'})}>
           {snapshot.solitaire.screen==='game'
             ? (language==='de'?'← Solitaire-Auswahl':'← Solitaire cabinet')
             : '← Chill Lounge'}</button>
       : snapshot?.sudoku
       ? <button className="chill-exit" disabled={!!pending}
           onClick={()=>command({action:snapshot.sudoku?.variant?'sudoku.variant.back':
             snapshot.sudoku?.screen==='game'?'sudoku.back':'sudoku.exit'})}>
           {snapshot.sudoku.variant
             ? (language==='de'?'← Varianten-Auswahl':'← Variant selection')
             : snapshot.sudoku.screen==='game'
             ? (language==='de'?'← Sudoku-Auswahl':'← Sudoku library')
             : (language==='de'?'← Chill Lounge':'← Chill Lounge')}</button>
       : <button className="chill-exit" onClick={()=>sendLoungeCommand('lounge.close')}>{t.back}</button>}
   </header>
   <div className="chill-content">
    {showingBounce&&bounceKey ? <BounceScreen key={bounceKey} owner={bounceKey} native={snapshot?.bounceFacts} points={snapshot?.mastery?.games.find(g=>g.id==='bounce')?.points??0} de={language==='de'} motion={snapshot?.animationsEnabled??true}/>
      : showingPinball&&pinballKey ? <PinballScreen key={pinballKey} profileKey={pinballKey} nativeFacts={snapshot?.pinballFacts} masteryPoints={snapshot?.mastery?.games.find(g=>g.id==='pinball')?.points??0} language={language} soundEnabled={snapshot?.soundEnabled??true} animations={snapshot?.animationsEnabled??true} teamInputs={flippers} onExit={exitPinball}/>
      : showingBilliards&&billiardsKey ? <BilliardsScreen key={billiardsKey} profileKey={billiardsKey} nativeFacts={snapshot?.billiardsFacts} masteryPoints={snapshot?.mastery?.games.find(g=>g.id==='billiards')?.points??0} language={language} animations={snapshot?.animationsEnabled??true} soundEnabled={snapshot?.soundEnabled??true} onExit={()=>setBilliardsOpen(false)}/>
      : showingSingularity&&singularityKey ? <SingularityScreen key={singularityKey} profileKey={singularityKey} language={language} animations={snapshot?.animationsEnabled??true}/>
      : snapshot?.jewels ? <JewelsScreen key={snapshot.jewels.session} state={snapshot.jewels} language={language} commands={jewelCommands} animations={snapshot.animationsEnabled}/>
      : snapshot?.chess ? <ChessScreen key={snapshot.chess.session} state={snapshot.chess} language={language} commands={chessCommands} animations={snapshot.animationsEnabled}/>
      : snapshot?.studio ? (snapshot.studio.mode==='nonograms'?<NonogramScreen state={snapshot.studio} language={language} pending={!!studioPending} acknowledged={studioAck} error={studioError} command={studioCommand}/>:<PuzzleStudioScreen state={snapshot.studio} language={language} pending={!!studioPending} error={studioError} command={studioCommand}/>)
      : snapshot?.minesweeper
      ? <MinesweeperScreen state={snapshot.minesweeper} language={language} pending={!!sweepPending}
          error={sweepError} command={sweepCommand} animations={snapshot.animationsEnabled}
          soundEnabled={snapshot.soundEnabled}/>
      : snapshot?.towerDefense
      ? <TowerDefenseScreen state={snapshot.towerDefense} language={language} pending={!!towerDefensePending}
          error={towerDefenseError} command={towerDefenseCommand} animations={snapshot.animationsEnabled} soundEnabled={snapshot.soundEnabled}/>
      : snapshot?.adventure
      ? <AdventureScreen state={snapshot.boardOnly&&snapshot.adventure.run?.board?{...snapshot.adventure,screen:'board'}:snapshot.adventure} language={language} pending={!!adventurePending}
          error={adventureError} command={adventureCommand} animations={snapshot.animationsEnabled}/>
      : snapshot?.jigsaw
      ? <JigsawScreen state={snapshot.jigsaw} language={language} pending={!!jigsawPending} soundEnabled={snapshot.soundEnabled}
          error={jigsawError} command={jigsawCommand} animations={snapshot.animationsEnabled}/>
      : snapshot?.memory
      ? <MemoryScreen state={snapshot.memory} language={language} pending={!!memoryPending}
          error={memoryError} command={memoryCommand} animations={snapshot.animationsEnabled}/>
      : snapshot?.wordSearch
      ? <WordSearchScreen state={snapshot.wordSearch} language={language} pending={!!wordSearchPending}
          error={wordSearchError} command={wordSearchCommand} animations={snapshot.animationsEnabled}/>
      : snapshot?.solitaire
      ? <SolitaireScreen state={snapshot.solitaire} language={language} pending={!!solitairePending}
          error={solitaireError} command={solitaireCommand}/>
      : snapshot?.sudoku
      ? <SudokuScreen key="sudoku" state={snapshot.sudoku} language={language}
          pending={!!pending} error={sudokuError} command={command}/>
      : masteryOpen&&snapshot?.mastery ? <MasteryPanel data={snapshot.mastery} language={language} session={snapshot.session}/>
      : <>
     <section className="chill-hero" aria-labelledby="chill-title">
       <div className="chill-hero-copy">
         <p className="chill-kicker">{t.kicker}</p>
         <h1 id="chill-title">{t.title}</h1>
         <p className="chill-intro">{availableCatalog.length+(language==='de'?' Aktivitäten · Offline spielbar':' activities · Play offline')}</p>
       </div>
       <button className="mastery-entry" type="button" disabled={!snapshot?.mastery} onClick={()=>setMasteryOpen(true)}>
         <span aria-hidden="true">✦</span><span><strong>Lounge Mastery</strong><small>{(snapshot?.mastery?.available??0).toLocaleString(language)} MP · {language==='de'?'Karriere & Umtausch':'Career & Exchange'}</small></span><span aria-hidden="true">→</span>
       </button>
     </section>
     <div className="chill-filter" role="group" aria-label={language==='de'?'Aktivitäten filtern':'Filter activities'}>
       {groups.map(group=><button key={group.id} data-gallery-filter={group.id} className={effectiveFilter===group.id?'selected':''}
         aria-pressed={effectiveFilter===group.id} onClick={()=>{setFilter(group.id);setPage(0);}}>{group.name}</button>)}
       <div className="gallery-tools">
         {effectiveFilter==='all'&&<label className="gallery-feature-select">{language==='de'?'Highlight':'Featured'} <select aria-label={language==='de'?'Highlight wählen':'Choose featured game'} value={effectiveFeatured} onChange={e=>chooseFeatured(e.target.value as GalleryId)}>{catalog.map(g=><option key={g.id} value={g.id}>{g.title[language]}</option>)}</select></label>}
         {pages>1&&<div className="gallery-pagination"><button type="button" aria-label={language==='de'?'Vorherige Seite':'Previous page'} disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>←</button><span aria-live="polite">{page+1} / {pages}</span><button type="button" aria-label={language==='de'?'Nächste Seite':'Next page'} disabled={page>=pages-1} onClick={()=>setPage(p=>Math.min(pages-1,p+1))}>→</button></div>}
       </div>
     </div>
     <section className="chill-grid living-gallery" data-filter={effectiveFilter} data-mosaic={visible.length===11||visible.length===GALLERY_CAPACITY} aria-label={t.all}>
       {visible.map((game,index)=><button key={game.id} type="button" className={'chill-card chill-'+game.id+' gallery-'+galleryFormat(index,visible.length)}
         onClick={()=>open(game.id)} disabled={!snapshot}
         title={game.title[language]+' — '+game.description[language]}
         onPointerMove={e=>{if(snapshot?.animationsEnabled===false||e.pointerType==='touch'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--glow-x',`${(e.clientX-r.left)/r.width*100}%`);e.currentTarget.style.setProperty('--glow-y',`${(e.clientY-r.top)/r.height*100}%`);}}
         onPointerLeave={e=>{e.currentTarget.style.removeProperty('--glow-x');e.currentTarget.style.removeProperty('--glow-y');}}
         style={{animationDelay: String(index*30)+'ms'}}>
         <span className="chill-card-art" aria-hidden="true">
           <span className="chill-decoration">{game.decoration}</span>
           <LoungePreview id={game.id} format={galleryFormat(index,visible.length)}/>
         </span>
         <span className="chill-card-body">
           <span className="chill-card-category">{groups.find(g=>g.id===game.category)?.name}</span>
           <strong>{game.title[language]}</strong>
           <em>{game.subtitle[language]}</em>
           <span className="chill-description">{game.description[language]}</span>
           <span className="chill-card-bottom">
             <span>{game.category==='development'?(language==='de'?'DEV · Prototyp':'DEV · Prototype'):statusMap.get(game.id) || t.continued}</span>
             <b>{t.play} <span aria-hidden="true">→</span></b>
           </span>
         </span>
       </button>)}
     </section>
     <footer className="chill-footer"><strong>{t.foot}</strong><span>{t.note}</span></footer>
     </>}
   </div>
   {!snapshot && <div className="chill-loading" role="status">{t.loading}</div>}
 </main>;
}
createRoot(document.getElementById('root')!).render(<><PairBar/><App/></>);
