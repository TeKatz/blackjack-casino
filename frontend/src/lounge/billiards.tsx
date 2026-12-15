import {useEffect,useRef,useState} from 'react';
import type {Application,Container,Sprite,Texture} from 'pixi.js';
import {createBallArt} from './billiardsBallArt';
import {BilliardsAudio} from './billiardsAudio';
import {clampSpin,MAX_SPIN} from './billiardsPhysics';
import {aimTrace,HEIGHT,JAWS,MAX_SPEED,POCKETS,RADIUS,RAILS,rack,respot,shot,step,STEP,WIDTH} from './billiardsPhysics';
import type {Table,Spin,Impact} from './billiardsPhysics';
import {placeBall} from './billiardsPhysics';
import {newMatch,loadMatch,storeMatch,beginStroke,noteImpact,finishStroke,legalTargets,moveCue,aiPlace,planAi} from './billiardsRules';
import type {Match,Mode,Opponent,Difficulty,Stroke,AiShot} from './billiardsRules';
import {loadCareer,persistCareer,reportCareer,mergeFacts,sameFacts,recordMatchStroke,recordTrick,cosmetics,getCosmetic,trickCount,prestigeCount} from './billiardsCareer';
import type {Career,Style} from './billiardsCareer';
import {chapters,trickLayout,trickMatch,trickSuccess} from './billiardsTricks';
import type {Trick} from './billiardsTricks';
import {BilliardsCareerView} from './billiardsCareerView';
import {cueParts,TableFinish} from './billiardsDesigns';
import {PoolArtwork} from './billiardsArtwork';


const BORDER=55, SCENE_W=WIDTH+BORDER*2,SCENE_H=HEIGHT+BORDER*2;
type Readout={shots:number;potted:number;scratches:number;moving:boolean;needsCue:boolean;fps:number;speed:number};
function read(table:Table,fps=0):Readout{return {shots:table.shots,potted:table.balls.filter(b=>b.id!==0&&b.potted).length,scratches:table.scratches,moving:table.moving,needsCue:table.needsCue,fps,speed:Math.max(0,...table.balls.map(b=>Math.hypot(b.vx,b.vy)))};}

type Language='de'|'en';
type ScreenProps={language:Language;onExit:()=>void;profileKey:string;nativeFacts?:Record<string,number>|null;masteryPoints?:number;animations?:boolean;soundEnabled?:boolean};
const modeName=(mode:Mode,de:boolean)=>mode==='eight'?'8-Ball':mode==='nine'?'9-Ball':de?'Freies Training':'Free practice';
const difficultyName=(d:Difficulty,de:boolean)=>d==='casual'?de?'Einsteiger':'Casual':d==='club'?de?'Clubspieler':'Club player':de?'Experte':'Expert';
const reasons:Record<string,[string,string]>={break:['Opening break','Anstoß'],practice:['Free practice','Freies Training'],continue:['Continue shooting','Weiter am Tisch'],miss:['Turn changes','Spielerwechsel'],scratch:['Foul · cue ball pocketed','Foul · Weiße versenkt'],'illegal-break':['Illegal break · new rack','Ungültiger Anstoß · neu aufbauen'],'wrong-first':['Foul · wrong first contact','Foul · falsche erste Kugel'],'no-rail':['Foul · no pocket or cushion','Foul · keine Tasche oder Bande'],'eight-win':['Legal black ball','Schwarze korrekt versenkt'],'eight-loss':['Illegal black ball','Schwarze regelwidrig versenkt'],'nine-win':['Legal nine ball','Neun korrekt versenkt'],'three-fouls':['Three consecutive fouls','Drei Fouls in Folge']};
export function BilliardsScreen(props:ScreenProps){
 const de=props.language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [active,setActive]=useState<Match|null>(null),[saved,setSaved]=useState(()=>loadMatch(props.profileKey));
 const [mode,setMode]=useState<Mode>('eight'),[opponent,setOpponent]=useState<Opponent>('ai'),[difficulty,setDifficulty]=useState<Difficulty>('club'),[rules,setRules]=useState(false);
 const [career,setCareer]=useState(()=>loadCareer(props.profileKey,props.nativeFacts)),careerRef=useRef(career);
 const [page,setPage]=useState<'play'|'tricks'|'style'|'stats'>('play'),[trick,setTrick]=useState<Trick|null>(null);
 const [storageError,setStorageError]=useState(false);
 const [leaving,setLeaving]=useState(false),transitionTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(transitionTimer.current!==null)window.clearTimeout(transitionTimer.current);},[]);
 const navigate=(target:typeof page)=>{
  if(target===page&&!leaving)return;
  if(transitionTimer.current!==null){window.clearTimeout(transitionTimer.current);transitionTimer.current=null;}
  if(props.animations===false||window.matchMedia('(prefers-reduced-motion: reduce)').matches){setLeaving(false);setPage(target);return;}
  setLeaving(true);
  transitionTimer.current=window.setTimeout(()=>{transitionTimer.current=null;setPage(target);setLeaving(false);},130);
 };
 const updateCareer=(change:(old:Career)=>Career)=>{
  const previous=careerRef.current,next=change(previous);if(next===previous)return;
  if(!persistCareer(props.profileKey,next)){setStorageError(true);return;}
  setStorageError(false);careerRef.current=next;setCareer(next);
  if(!sameFacts(previous.facts,next.facts))reportCareer(props.profileKey,next.facts);
 };
 useEffect(()=>{reportCareer(props.profileKey,careerRef.current.facts);},[props.profileKey]);
 useEffect(()=>{
  const previous=careerRef.current,merged=mergeFacts(previous.facts,props.nativeFacts);
  if(sameFacts(previous.facts,merged))return;
  const next={...previous,facts:merged};careerRef.current=next;setCareer(next);
  if(!persistCareer(props.profileKey,next))setStorageError(true);
 },[props.profileKey,props.nativeFacts]);
 const start=(match:Match)=>{storeMatch(props.profileKey,match);setSaved(match);setTrick(null);setActive(match);};
 const openTrick=(index:number)=>{const level=trickLayout(index);setTrick(level);setActive(trickMatch(level));};
 const exitTable=()=>{setSaved(loadMatch(props.profileKey));setActive(null);setTrick(null);};
 if(active)return <BilliardsTable key={trick?'trick-'+trick.index:active.id??active.mode} {...props} initial={active} cosmeticStyle={career.style} trick={trick} onCareer={updateCareer} onNextTrick={openTrick} onExit={exitTable}/>;
 const tabs=[{id:'play',en:'Play',de:'Spielen'},{id:'tricks',en:'Trickshot career',de:'Trickshot-Karriere'},{id:'style',en:'Collection',de:'Kollektion'},{id:'stats',en:'Statistics',de:'Statistiken'}] as const;
 return <section className="billiards-room" data-motion={props.animations!==false}>
  <header className="billiards-room-hero"><div><small>THE MIDNIGHT CLUB · DEV BUILD 0.6</small><h1>Midnight Billiards</h1><p>{tr('Take your place at the table.','Nimm Platz am Billardtisch.')}</p></div><div className="billiards-hero-art"><PoolArtwork kind="hero" design="emerald"/></div></header>
  <nav className="billiards-room-tabs" aria-label={tr('Pool room pages','Billardraum-Bereiche')}>{tabs.map((tab,i)=><button key={tab.id} aria-pressed={page===tab.id} onClick={()=>navigate(tab.id)}><span aria-hidden="true">{['◈','◎','✦','▥'][i]}</span>{tab[de?'de':'en']}</button>)}<span>{prestigeCount(career.facts)}/50 Prestige · {trickCount(career.facts)}/50 {tr('career','Karriere')} · {props.masteryPoints??0} MP</span></nav>
  {storageError&&<p role="alert" className="billiards-storage-error">{tr('Career could not be saved. Check available local storage.','Karriere konnte nicht gespeichert werden. Prüfe den lokalen Speicher.')}</p>}
  <div key={page} className="billiards-page-transition" data-leaving={leaving}>{page==='play'?<div className="billiards-room-layout"><div className="billiards-room-modes">{(['eight','nine','practice'] as const).map(v=><button type="button" className="billiards-mode-card" key={v} aria-pressed={mode===v} onClick={()=>{setMode(v);setRules(false);}}><span className="billiards-mode-art"><PoolArtwork kind="mode" design={v}/></span><div><strong>{modeName(v,de)}</strong><small>{v==='eight'?tr('Solids, stripes and the final black ball.','Volle, Halbe und die entscheidende Schwarze.'):v==='nine'?tr('Lowest ball first. Pocket the nine to win.','Niedrigste Kugel zuerst. Die Neun entscheidet.'):tr('Arrange any ball and practise your shots.','Kugeln frei platzieren und Stöße trainieren.')}</small></div><span>→</span></button>)}</div>
  <article className="billiards-room-config"><small>{tr('YOUR TABLE','DEIN TISCH')}</small><h2>{modeName(mode,de)}</h2>{mode!=='practice'&&<><div className="billiards-room-option"><span>{tr('Opponent','Gegner')}</span><div>{(['ai','local'] as const).map(v=><button key={v} aria-pressed={opponent===v} onClick={()=>setOpponent(v)}>{v==='ai'?tr('Computer','Computer'):tr('Local 2 players','Lokal · 2 Spieler')}</button>)}</div></div>{opponent==='ai'&&<div className="billiards-room-option"><span>{tr('Difficulty','Schwierigkeit')}</span><div>{(['casual','club','expert'] as const).map(v=><button key={v} aria-pressed={difficulty===v} onClick={()=>setDifficulty(v)}>{difficultyName(v,de)}</button>)}</div></div>}</>}
  <button className="billiards-room-primary" onClick={()=>{if(saved&&saved.winner===null&&!window.confirm(tr('Replace your saved table?','Gespeicherten Tisch ersetzen?')))return;start(newMatch(mode,opponent,difficulty));}}>{tr('Open table','Tisch eröffnen')} →</button>
  {saved&&<button onClick={()=>start(saved)}>{tr('Resume saved table','Gespeicherten Tisch fortsetzen')} · {modeName(saved.mode,de)}</button>}
  <button onClick={()=>setRules(!rules)}>{rules?tr('Hide rules','Regeln ausblenden'):tr('Pool room rules','Billardregeln')}</button>
  {rules&&<p className="billiards-rules">{mode==='practice'?tr('Pick a ball in the editor and click a free position on the table. No fouls or turn limits.','Wähle eine Kugel im Editor und klicke auf einen freien Platz. Keine Fouls oder Zuglimits.'):mode==='eight'?tr('House rules: the break is open; first legal pot after the break assigns groups. Hit your group first and pot or reach a cushion. Call the pocket for the 8 after clearing your group. Early or wrong-pocket 8 loses; an 8 on the break is spotted. On the break, any first object contact is enough; no pot or four-cushion requirement. Fouls give ball in hand without reracking.','Hausregeln: offener Anstoß; erster legaler Treffer danach bestimmt die Gruppe. Eigene Gruppe zuerst treffen, danach Tasche oder Bande. Nach Abräumen die Tasche für die 8 ansagen. Frühe oder falsch versenkte 8 verliert; beim Anstoß wird sie wieder aufgelegt. Beim Anstoß genügt der erste Kontakt mit einer beliebigen Objektkugel; keine Pflicht zum Versenken oder vier Bandenkontakten. Fouls geben freie Lage ohne Neuaufbau.'):tr('House rules: hit the lowest remaining number first. Any legal pot keeps your turn; a legal 9 wins. Fouls give ball in hand, a fouled 9 is spotted, three consecutive fouls lose. The break must hit the 1 first, but no pot or four-cushion requirement applies. Fouls do not rerack. No push-out.','Hausregeln: niedrigste verbleibende Nummer zuerst treffen. Jede legale versenkte Kugel hält den Zug, die legale 9 gewinnt. Fouls geben freie Lage, die 9 wird bei Foul wieder aufgelegt, drei Fouls in Folge verlieren. Beim Anstoß muss die 1 zuerst getroffen werden; Versenken oder vier Bandenkontakte sind nicht vorgeschrieben. Kein Neuaufbau bei Foul. Kein Push-out.')}</p>}
  </article></div>:<BilliardsCareerView page={page} language={props.language} career={career} masteryPoints={props.masteryPoints??0} onTrick={openTrick} onStyle={(kind,id)=>updateCareer(old=>{const item=cosmetics[kind].find(x=>x.id===id);return item?.unlock(old.facts)?{...old,style:{...old.style,[kind]:id}}:old;})}/>}</div>
  <footer className="billiards-room-footer"><span>{tr('Offline · No stakes · Saves after every completed shot','Offline · Keine Einsätze · Speichert nach jedem abgeschlossenen Stoß')}</span><button onClick={props.onExit}>← Chill Lounge</button></footer>
 </section>;
}
function BilliardsTable({language,onExit,profileKey,initial,cosmeticStyle,trick,onCareer,onNextTrick,animations=true,soundEnabled=true}:ScreenProps&{initial:Match;cosmeticStyle:Style;trick:Trick|null;onCareer:(change:(old:Career)=>Career)=>void;onNextTrick:(index:number)=>void}){

 const tr=(en:string,de:string)=>language==='de'?de:en;
 const holder=useRef<HTMLDivElement>(null),match=useRef(initial),table=useRef(initial.table),angle=useRef(0),powerRef=useRef(initial.breaking?1:.72),guideRef=useRef(true);
 const [power,setPower]=useState(initial.breaking?100:72),[guide,setGuide]=useState(true),[info,setInfo]=useState(()=>read(table.current)),[renderState,setRenderState]=useState<'loading'|'ready'|'error'>('loading');
 const wheelCarry=useRef(0);
 const [generation,setGeneration]=useState(0),[spin,setSpin]=useState<Spin>({x:0,y:0}),[striking,setStriking]=useState(false);
 const spinRef=useRef<Spin>({x:0,y:0}),motion=useRef(animations),audio=useRef<BilliardsAudio|null>(null);
 const queued=useRef<(AiShot&{time:number;duration:number})|null>(null);
 const stroke=useRef<Stroke|null>(null),called=useRef<number|null>(null),editor=useRef<number|null>(null);
 const [call,setCall]=useState<number|null>(null),[edit,setEdit]=useState<number|null>(null),[revision,setRevision]=useState(0),[aiThinking,setAiThinking]=useState(false);
 const aiClock=useRef(0),trickDone=useRef<'success'|'failed'|null>(null);
 const [trickResult,setTrickResult]=useState<'success'|'failed'|null>(null);
 const sync=()=>{setInfo(read(table.current));setRevision(n=>n+1);};
 const save=()=>{if(!trick)storeMatch(profileKey,match.current);};
 const isAi=()=>match.current.mode!=='practice'&&match.current.opponent==='ai'&&match.current.turn===1;
 const requiresCall=()=>match.current.mode==='eight'&&!match.current.breaking&&legalTargets(match.current).join(',')==='8';
 const choosePocket=(index:number|null)=>{called.current=index;setCall(index);};
 const chooseEdit=(id:number|null)=>{editor.current=id;setEdit(id);};
 const begin=(q:AiShot)=>{
  const state=table.current,record=beginStroke(match.current,q.called);
  if(!shot(state,q.angle,q.power,q.spin))return false;
  stroke.current=record;audio.current?.play('cue',q.power*MAX_SPEED,state.balls[0].x);sync();return true;
 };
 const schedule=(q:AiShot)=>{
  angle.current=q.angle;powerRef.current=q.power;setPower(Math.round(q.power*100));changeSpin(q.spin.x,q.spin.y);
  if(!motion.current){begin(q);return;}
  queued.current={...q,time:0,duration:.19};setStriking(true);
 };
 const conclude=()=>{
  const record=stroke.current;if(!record)return;stroke.current=null;
  if(trick){
   const success=trickSuccess(trick,match.current,record);
   trickDone.current=success?'success':'failed';setTrickResult(trickDone.current);
   if(success)onCareer(old=>recordTrick(old,trick.index));
  }else{
   const player=match.current.turn;
   finishStroke(match.current,record);table.current=match.current.table;
   onCareer(old=>recordMatchStroke(old,match.current,record,player));
  }
  choosePocket(null);aiClock.current=0;setAiThinking(false);save();sync();
 };
 const changeSpin=(x:number,y:number)=>{const next=clampSpin(x,y);spinRef.current=next;setSpin(next);};
 useEffect(()=>{motion.current=animations;},[animations]);
 useEffect(()=>{const a=new BilliardsAudio();audio.current=a;return()=>{a.dispose();audio.current=null;};},[]);
 useEffect(()=>{audio.current?.setEnabled(soundEnabled);},[soundEnabled]);
 const fire=()=>{
  const state=table.current,current=match.current;
  if(renderState!=='ready'||state.moving||state.needsCue||queued.current||trickDone.current||current.winner!==null||isAi()||editor.current!==null||state.balls.every(b=>b.id===0||b.potted)||requiresCall()&&called.current===null)return;
  audio.current?.arm();schedule({angle:angle.current,power:powerRef.current,spin:{...spinRef.current},called:called.current});
 };
 const reset=()=>{
  queued.current=null;stroke.current=null;setStriking(false);setAiThinking(false);aiClock.current=0;
  const old=match.current;trickDone.current=null;setTrickResult(null);match.current=trick?trickMatch(trick):newMatch(old.mode,old.opponent,old.difficulty);table.current=match.current.table;
  angle.current=0;wheelCarry.current=0;powerRef.current=match.current.breaking?1:.72;setPower(Math.round(powerRef.current*100));choosePocket(null);chooseEdit(null);changeSpin(0,0);save();sync();
 };
 const cueAgain=()=>{if(!trick&&match.current.mode==='practice'&&respot(table.current)){save();sync();}};
 useEffect(()=>{
  const host=holder.current;if(!host)return;
  let cancelled=false,app:Application|undefined,observer:ResizeObserver|undefined,removeInput:(()=>void)|undefined;const textures:Texture[]=[];
  const launch=async()=>{
   try{
    const {Application,Container,Graphics,Sprite,Texture}=await import('pixi.js');
    if(cancelled)return;
    const instance=new Application();
    await instance.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,preference:'webgl'});
    if(cancelled){instance.destroy(true,{children:true});return;}
    app=instance;host.appendChild(instance.canvas);instance.canvas.setAttribute('aria-label','Pool table');instance.canvas.tabIndex=0;
    const root=new Container(),board=new Container();instance.stage.addChild(root);root.addChild(board);board.position.set(BORDER,BORDER);
    const art=new Graphics();board.addChild(art);
    const hex=(v:string)=>Number.parseInt(v.slice(1),16);
    const tableColors=getCosmetic('table',cosmeticStyle.table).colors.map(hex),finish=TableFinish[cosmeticStyle.table]??TableFinish.emerald,segments=cueParts(cosmeticStyle.cue);
    art.roundRect(-51,-51,WIDTH+102,HEIGHT+102,36).fill(0x171310);
    art.roundRect(-47,-47,WIDTH+94,HEIGHT+94,finish.radius).fill(finish.frame).stroke({color:finish.metal,width:2});
    art.roundRect(-39,-39,WIDTH+78,HEIGHT+78,25).fill(tableColors[2]);
    art.roundRect(-32,-32,WIDTH+64,HEIGHT+64,Math.max(4,finish.radius-12)).fill(finish.inset).stroke({color:finish.metal,width:1.5});
    // Distinct construction details on the rails, outside the collision bed.
    for(const y of [-43,HEIGHT+43]){
     if(cosmeticStyle.table==='royal'){for(let x=45;x<WIDTH-25;x+=55){art.roundRect(x-13,y-5,26,10,2).fill(finish.metal);art.rect(x-9,y-2,18,4).fill(finish.frame);}}
     else if(cosmeticStyle.table==='wine'){for(let x=35;x<WIDTH-30;x+=32){art.moveTo(x-9,y).lineTo(x,y-5).lineTo(x+9,y).lineTo(x,y+5).closePath().stroke({color:finish.metal,width:1.2});}}
     else if(cosmeticStyle.table.startsWith('slate')){for(let x=40;x<WIDTH-30;x+=80){art.rect(x,y-2,42,4).fill(0x88afda);art.rect(x,y-2,42,1).fill(0xd0edff);}}
     else{art.moveTo(35,y).lineTo(WIDTH-35,y).stroke({color:finish.metal,width:1.1});}
    }
    for(const x of [-39,WIDTH+39])for(const y of [65,HEIGHT-65])art.roundRect(x-5,y-14,10,28,2).fill(finish.metal).stroke({color:finish.inset,width:1});
    art.roundRect(-16,-16,WIDTH+32,HEIGHT+32,14).fill(0x123a31);
    // Procedural lacquer and felt; generated once, no external artwork.
    for(let i=0;i<20;i++){const y=-46+i*1.05;art.moveTo(-26,y).lineTo(WIDTH+26,y).stroke({color:i%3===0?0xd4a16a:0x1b1410,width:.65,alpha:.15});art.moveTo(-26,HEIGHT-y).lineTo(WIDTH+26,HEIGHT-y).stroke({color:0xe9bc81,width:.5,alpha:.12});}
    art.rect(0,0,WIDTH,HEIGHT).fill(tableColors[0]);
    for(let i=0;i<36;i++){const inset=i*3;art.roundRect(inset,inset,WIDTH-inset*2,HEIGHT-inset*2,Math.min(16,inset)).fill({color:tableColors[1],alpha:.017});}
    let seed=127;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<2400;i++){const x=random()*WIDTH,y=random()*HEIGHT;art.rect(x,y,1+random()*1.7,.5).fill({color:i%2?0xa9ccb0:0x071f19,alpha:.07});}
    for(const x of [WIDTH*.27,WIDTH*.73])for(let i=14;i>0;i--)art.ellipse(x,HEIGHT*.46,i*18,i*13).fill({color:0xa8d8ae,alpha:.008});
    art.moveTo(WIDTH*.25,7).lineTo(WIDTH*.25,HEIGHT-7).stroke({color:0xd6e3cc,width:1,alpha:.22});
    for(const x of [WIDTH*.25,WIDTH*.73])art.circle(x,HEIGHT/2,2.4).fill({color:0xf2edd7,alpha:.52});
    for(const r of RAILS){
     if(r.axis==='y'){
      const y=r.at===0?-14:HEIGHT;
      art.rect(r.lo,y,r.hi-r.lo,14).fill(tableColors[0]);
      art.moveTo(r.lo,r.at).lineTo(r.hi,r.at).stroke({color:tableColors[1],width:3});
     }else{
      const x=r.at===0?-14:WIDTH;
      art.rect(x,r.lo,14,r.hi-r.lo).fill(tableColors[0]);
      art.moveTo(r.at,r.lo).lineTo(r.at,r.hi).stroke({color:tableColors[1],width:3});
     }
    }
    for(const j of JAWS)art.circle(j.x,j.y,j.r+1).fill(0x144336).stroke({color:0x679875,width:1});
    for(const p of POCKETS){art.circle(p.x,p.y,p.r+5).fill(0x35271b).stroke({color:0xb28b56,width:2});art.circle(p.x,p.y,p.r+1).fill(0x142522).stroke({color:0x604c35,width:2});art.circle(p.x,p.y,p.r-3).fill(0x030907);art.ellipse(p.x,p.y+5,p.r-7,(p.r-7)*.8).fill(0x0b1612);}
    // The bright nose is drawn on the exact analytic rail; the shadow lies
    // on the cushion side, never inside the playable field.
    for(const r of RAILS){
     const x1=r.axis==='x'?r.at:r.lo,y1=r.axis==='x'?r.lo:r.at,x2=r.axis==='x'?r.at:r.hi,y2=r.axis==='x'?r.hi:r.at;
     art.moveTo(x1-r.nx*5,y1-r.ny*5).lineTo(x2-r.nx*5,y2-r.ny*5).stroke({color:0x071410,width:9,alpha:.85});
     art.moveTo(x1-r.nx*1.5,y1-r.ny*1.5).lineTo(x2-r.nx*1.5,y2-r.ny*1.5).stroke({color:0x0b1614,width:4});
     art.moveTo(x1,y1).lineTo(x2,y2).stroke({color:0xe9ebca,width:1.7,alpha:.95});
    }
    for(const j of JAWS)art.circle(j.x,j.y,j.r).fill(finish.inset).stroke({color:0xe9ebca,width:1.3,alpha:.9});
    const diamond=(x:number,y:number)=>art.moveTo(x,y-4).lineTo(x+4,y).lineTo(x,y+4).lineTo(x-4,y).closePath().fill(0xe4c99c);
    for(let k=1;k<8;k++)if(k!==4){diamond(WIDTH*k/8,-28);diamond(WIDTH*k/8,HEIGHT+28);}
    for(let k=1;k<4;k++){diamond(-28,HEIGHT*k/4);diamond(WIDTH+28,HEIGHT*k/4);}
    const aim=new Graphics(),cueArt=new Graphics(),ornaments=new Graphics();board.addChild(ornaments,aim);
    const isSlate=cosmeticStyle.table.startsWith('slate'),ascendant=cosmeticStyle.table==='slate-animated',reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let decorTime=0,decorElapsed=1;
    const decorate=(time:number)=>{
     ornaments.clear();if(!isSlate)return;
     // All luminous components live on the outer frame. They never alter physics.
     for(const y of [-43,HEIGHT+43]){
      for(let i=0;i<12;i++){
       const x=44+i*80,pulse=.36+.64*(.5+.5*Math.sin(time*1.65-i*.65+(y>0?Math.PI:0)));
       ornaments.roundRect(x,y-3,42,6,2).fill({color:0x25445d,alpha:.96});
       ornaments.roundRect(x+2,y-2,38,4,1).fill({color:ascendant?0x72d9ed:0x87b8dd,alpha:pulse});
       if(ascendant)ornaments.rect(x+2,y-1,38,1).fill({color:0xe9f9ff,alpha:pulse});
      }
     }
     if(ascendant){
      for(const x of [-43,WIDTH+43])for(const y of [125,250,375]){
       ornaments.circle(x,y,10).fill(0x121b2c).stroke({color:0x779bc2,width:1.4});
       ornaments.circle(x,y,7).stroke({color:0x72d9ed,width:1.2,alpha:.65});
       const phase=time*.9+y*.025+(x>0?Math.PI:0),dx=Math.cos(phase)*5,dy=Math.sin(phase)*5;
       ornaments.moveTo(x+dx,y+dy).lineTo(x-dy*.6,y+dx*.6).lineTo(x-dx,y-dy).lineTo(x+dy*.6,y-dx*.6).closePath().fill(0xc3e6fb);
       ornaments.circle(x,y,2).fill(0xf3ddff);
      }
      for(const y of [-44,HEIGHT+44])for(const x of [WIDTH*.25,WIDTH*.75]){
       ornaments.roundRect(x-25,y-7,50,14,4).fill(0x101d2c).stroke({color:0x8db6ce,width:1});
       for(let j=0;j<7;j++)ornaments.rect(x-20+j*6,y-2,4,4).fill({color:j%2?0xa9a3f4:0x82e0eb,alpha:.28+.7*(.5+.5*Math.sin(time*3-j*.9))});
      }
     }
    };
    decorate(0);
    const sprites=new Map<number,{root:Container;ball:Sprite;texture:Texture;art:ReturnType<typeof createBallArt>;age:number;wasPotted:boolean;glint:InstanceType<typeof Graphics>}>();
    for(let id=0;id<=15;id++){
     const root=new Container(),shadow=new Graphics(),ballArt=createBallArt(id,cosmeticStyle.balls),texture=Texture.from(ballArt.canvas),ball=new Sprite(texture);
     shadow.ellipse(3,5,RADIUS*1.08,RADIUS*.92).fill({color:0x071c17,alpha:.28});shadow.ellipse(1.7,2.4,RADIUS*.92,RADIUS*.82).fill({color:0x071c17,alpha:.32});
     textures.push(texture);ball.anchor.set(.5);ball.width=ball.height=RADIUS*2.08;
     const glint=new Graphics();
     if(cosmeticStyle.balls==='aurora'&&id!==0){
      glint.moveTo(-2,0).lineTo(2,0).stroke({color:0xffffff,width:.9});
      glint.moveTo(0,-2).lineTo(0,2).stroke({color:0xd9fbff,width:.9});
     }
     glint.visible=false;root.addChild(shadow,ball,glint);root.visible=false;board.addChild(root);sprites.set(id,{root,ball,texture,art:ballArt,age:0,wasPotted:false,glint});
    }
    board.addChild(cueArt);
    const resize=()=>{const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight);instance.renderer.resize(width,height);const scale=Math.min(width/SCENE_W,height/SCENE_H);root.scale.set(scale);root.position.set((width-SCENE_W*scale)/2,(height-SCENE_H*scale)/2);};
    observer=new ResizeObserver(resize);observer.observe(host);resize();
    const point=(e:MouseEvent)=>{const rect=instance.canvas.getBoundingClientRect();return {x:(e.clientX-rect.left-root.x)/root.scale.x-BORDER,y:(e.clientY-rect.top-root.y)/root.scale.y-BORDER};};
    const aimAt=(e:PointerEvent)=>{const state=table.current,ball=state.balls.find(b=>b.id===0);if(state.moving||queued.current||trickDone.current||!ball||ball.potted||isAi()||match.current.ballInHand||editor.current!==null||match.current.winner!==null)return;const p=point(e);if(p.x<0||p.x>WIDTH||p.y<0||p.y>HEIGHT)return;if(Math.hypot(p.x-ball.x,p.y-ball.y)>3)angle.current=Math.atan2(p.y-ball.y,p.x-ball.x);};
    const pointerDown=(e:PointerEvent)=>{
     instance.canvas.focus({preventScroll:true});audio.current?.arm();
     const current=match.current,state=table.current,p=point(e);
     if(state.moving||queued.current||trickDone.current||isAi()||current.winner!==null)return;
     if(current.ballInHand){if(moveCue(current,p.x,p.y)){save();sync();}return;}
     if(editor.current!==null&&!trick&&current.mode==='practice'){if(placeBall(state,editor.current,p.x,p.y)){chooseEdit(null);save();sync();}return;}
     if(requiresCall()){const index=POCKETS.findIndex(k=>Math.hypot(k.x-p.x,k.y-p.y)<k.r+10);if(index>=0){choosePocket(index);return;}}
     aimAt(e);
    };
    const wheel=(e:WheelEvent)=>{
     const p=point(e);if(p.x<0||p.x>WIDTH||p.y<0||p.y>HEIGHT||e.ctrlKey)return;
     e.preventDefault();
     const current=match.current,state=table.current;
     if(state.moving||state.needsCue||queued.current||trickDone.current||isAi()||current.ballInHand||editor.current!==null||current.winner!==null){wheelCarry.current=0;return;}
     const delta=e.deltaMode===1?e.deltaY*(100/3):e.deltaMode===2?e.deltaY*100:e.deltaY;
     if(!Number.isFinite(delta)||delta===0)return;
     if(Math.sign(delta)!==Math.sign(wheelCarry.current))wheelCarry.current=0;
     wheelCarry.current+=delta;
     const ticks=Math.trunc(wheelCarry.current/100);if(!ticks)return;
     wheelCarry.current-=ticks*100;
     const next=Math.max(3,Math.min(100,Math.round(powerRef.current*100)-ticks*(e.shiftKey?1:3)));
     powerRef.current=next/100;setPower(next);
    };
    instance.canvas.addEventListener('pointermove',aimAt);instance.canvas.addEventListener('pointerdown',pointerDown);instance.canvas.addEventListener('wheel',wheel,{passive:false});
    removeInput=()=>{instance.canvas.removeEventListener('pointermove',aimAt);instance.canvas.removeEventListener('pointerdown',pointerDown);instance.canvas.removeEventListener('wheel',wheel);};
    let accumulator=0,lastRead=0,frames=0,elapsed=0,lastArt=0,lastTable=table.current;
    const impacts:Impact[]=[];
    instance.ticker.maxFPS=144;
    instance.ticker.add(ticker=>{
     const seconds=Math.min(.05,Math.max(0,ticker.deltaMS/1000)),state=table.current;
     accumulator+=seconds;frames++;elapsed+=seconds;
     const animateDecor=motion.current&&!reduced.matches;
     decorTime=animateDecor?decorTime+seconds:0;decorElapsed+=seconds;
     if(isSlate&&decorElapsed>=1/30){decorate(decorTime);decorElapsed=0;}
     if(lastTable!==state){lastTable=state;for(const node of sprites.values()){node.age=0;node.wasPotted=false;node.root.visible=false;}}
     const pending=queued.current;
     if(pending){pending.time+=seconds;if(pending.time>=pending.duration){queued.current=null;setStriking(false);begin(pending);}}
     if(!state.moving&&!queued.current&&match.current.winner===null&&isAi()){
      if(aiClock.current===0)setAiThinking(true);
      aiClock.current+=seconds;
      if(aiClock.current>=.75){aiClock.current=0;setAiThinking(false);
       if(match.current.ballInHand&&!aiPlace(match.current)){return;}
       save();const q=planAi(match.current);choosePocket(q.called);schedule(q);
      }
     }
     impacts.length=0;
     while(accumulator>=STEP){step(state,STEP,e=>{if(stroke.current)noteImpact(stroke.current,e);if(impacts.length<128)impacts.push(e);});accumulator-=STEP;}
     if(stroke.current&&!state.moving){conclude();if(table.current!==state)return;}
     impacts.sort((a,b)=>b.speed-a.speed);
     for(const e of impacts.filter(e=>e.kind==='pocket'))audio.current?.play('pocket',e.speed,e.x);
     for(const e of impacts.filter(e=>e.kind!=='pocket').slice(0,3))audio.current?.play(e.kind,e.speed,e.x);
     lastArt+=seconds;const updateArt=lastArt>=1/60;if(updateArt)lastArt=0;
     for(const b of state.balls){
      const node=sprites.get(b.id)!;if(updateArt&&node.art.paint(b.orientation))node.texture.source.update();
      const glintPhase=decorTime*1.4+b.id*.67;
      node.glint.visible=cosmeticStyle.balls==='aurora'&&b.id!==0&&!b.potted&&animateDecor;
      if(node.glint.visible){node.glint.position.set(Math.cos(glintPhase)*RADIUS*.56,-RADIUS*.5+Math.sin(glintPhase)*RADIUS*.17);node.glint.alpha=.12+.48*(.5+.5*Math.sin(glintPhase));}
      if(b.potted){
       if(!node.wasPotted){node.age=0;node.wasPotted=true;}
       node.age+=seconds;const progress=motion.current?Math.min(1,node.age/.30):1,ease=progress*progress;
       node.root.visible=progress<1;node.root.alpha=1-progress*.85;node.root.scale.set(1-progress*.68);
       node.root.position.set(b.x+((b.pocket?.x??b.x)-b.x)*ease,b.y+((b.pocket?.y??b.y)-b.y)*ease);
      }else{node.wasPotted=false;node.age=0;node.root.visible=true;node.root.alpha=1;node.root.scale.set(1);node.root.position.set(b.x,b.y);}
     }
     aim.clear();cueArt.clear();
     if(trick&&!trickDone.current){if(trick.zone){const z=trick.zone;aim.circle(z.x,z.y,z.r).fill({color:0x65d4b8,alpha:.10}).stroke({color:0x9be8c7,width:1.7,alpha:.9});aim.moveTo(z.x-4,z.y).lineTo(z.x+4,z.y).stroke({color:0xb6f4dd,width:1});aim.moveTo(z.x,z.y-4).lineTo(z.x,z.y+4).stroke({color:0xb6f4dd,width:1});}const p=POCKETS[trick.pocket];aim.circle(p.x,p.y,p.r+8).stroke({color:0xf0cd88,width:3,alpha:.95});const target=state.balls.find(b=>b.id===trick.target);if(target&&!target.potted)aim.circle(target.x,target.y,RADIUS+5).stroke({color:0xf0cd88,width:1.5,alpha:.8});}
     if(requiresCall()&&called.current!==null&&!state.moving&&match.current.winner===null){const p=POCKETS[called.current];aim.circle(p.x,p.y,p.r+8).stroke({color:0xf0cd88,width:3,alpha:.95});}
     const white=state.balls.find(b=>b.id===0);
     if(white&&!white.potted&&!state.moving&&!trickDone.current&&!match.current.ballInHand&&editor.current===null&&match.current.winner===null&&(!isAi()||queued.current)){
      const vx=Math.cos(angle.current),vy=Math.sin(angle.current),trace=aimTrace(state,angle.current);
      if(guideRef.current&&trace&&!queued.current&&!isAi()){
       const fullLength=Math.hypot(trace.x-white.x,trace.y-white.y),length=trick&&trick.index>=10?Math.min(fullLength,105):fullLength;
       for(let d=RADIUS+3;d<length;d+=14){const end=Math.min(d+7,length);aim.moveTo(white.x+vx*d,white.y+vy*d).lineTo(white.x+vx*end,white.y+vy*end).stroke({color:0xf7eed3,width:1.7,alpha:.7});}
       if(!trick||trick.index<10)aim.circle(trace.x,trace.y,RADIUS).stroke({color:0xf0e3c2,width:1.3,alpha:.6});
       if((!trick||trick.index<3)&&trace.object&&trace.nx!==undefined&&trace.ny!==undefined)aim.moveTo(trace.object.x,trace.object.y).lineTo(trace.object.x+trace.nx*95,trace.object.y+trace.ny*95).stroke({color:0xe9c887,width:2,alpha:.65});
      }
      const q=queued.current,progress=q?Math.min(1,q.time/q.duration):0;
      const offset=q?RADIUS+2+(1-progress*progress)*(8+q.power*42):RADIUS+9+powerRef.current*34;
      const side=(q?.spin.x??spinRef.current.x)*RADIUS*.8,startX=white.x-vx*offset-vy*side,startY=white.y-vy*offset+vx*side;
      // The visible cue is clipped conceptually to the table region by limiting its length.
      let length=190;
      for(const [p,v,lo,hi] of [[startX,-vx,-BORDER+7,WIDTH+BORDER-7],[startY,-vy,-BORDER+7,HEIGHT+BORDER-7]])if(Math.abs(v)>1e-6)length=Math.min(length,Math.max(0,((v>0?hi:lo)-p)/v));
      if(length>0){
       for(const part of segments){
        const from=Math.min(length,part.from*190),to=Math.min(length,part.to*190);if(to<=from)continue;
        cueArt.moveTo(startX-vx*from,startY-vy*from).lineTo(startX-vx*to,startY-vy*to).stroke({color:0x100d0b,width:part.width+2,alpha:.72});
        cueArt.moveTo(startX-vx*from,startY-vy*from).lineTo(startX-vx*to,startY-vy*to).stroke({color:part.color,width:part.width});
        if(to-from>5)cueArt.moveTo(startX-vx*from-vy*part.width*.22,startY-vy*from+vx*part.width*.22).lineTo(startX-vx*to-vy*part.width*.22,startY-vy*to+vx*part.width*.22).stroke({color:0xffffff,width:.7,alpha:.35});
       }
       if(cosmeticStyle.cue==='astral'&&length>108){const light=Math.min(length-8,112+(decorTime*30)%65),t=animateDecor?light:Math.min(length-8,144);cueArt.moveTo(startX-vx*t,startY-vy*t).lineTo(startX-vx*(t+8),startY-vy*(t+8)).stroke({color:0xc2f4ff,width:2.4,alpha:.85});}
      }
     }
     lastRead+=seconds;
     if(lastRead>=.18){setInfo(read(state,Math.round(frames/Math.max(elapsed,.001))));lastRead=0;frames=0;elapsed=0;}
    });
    setRenderState('ready');
   }catch{if(!cancelled)setRenderState('error');}
  };
  void launch();
  return()=>{cancelled=true;removeInput?.();observer?.disconnect();if(app)app.destroy(true,{children:true});for(const texture of textures)texture.destroy(true);};
 },[generation]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onExit();return;}
   if(e.target instanceof HTMLElement&&(e.target.matches('button,input,select,textarea')||e.target.isContentEditable))return;
   if(e.key===' '){e.preventDefault();if(!e.repeat)fire();}
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!table.current.moving&&!queued.current&&!trickDone.current&&!isAi()&&!match.current.ballInHand&&editor.current===null&&match.current.winner===null)angle.current+=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.002:.014);}
  };
  window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
 },[onExit,renderState,info.fps,revision]);
 const current=match.current,practice=current.mode==='practice'&&!trick,total=trick?current.table.balls.length-1:current.mode==='nine'?9:15,ai=isAi(),locked=info.moving||striking||ai||current.winner!==null||trickResult!==null;
 const playerName=(p:number)=>p===0?tr('Player 1','Spieler 1'):current.opponent==='ai'?difficultyName(current.difficulty,language==='de'):tr('Player 2','Spieler 2');
 const groupName=(g:string|null)=>g==='solids'?tr('Solids','Volle'):g==='stripes'?tr('Stripes','Halbe'):tr('Open table','Offener Tisch');
 const status=reasons[current.reason]?.[language==='de'?1:0]??'';
 return <section className="billiards-screen" data-motion={animations} data-billiards-render={renderState} data-mode={current.mode}>
  <header className="billiards-title"><div><small>THE MIDNIGHT CLUB · DEV BUILD 0.6</small><h1>Midnight Billiards</h1><p>{trick?tr('Trickshot career','Trickshot-Karriere')+' · '+(trick.index+1)+'/50':modeName(current.mode,language==='de')+' · '+(practice?tr('Training','Training'):current.opponent==='ai'?difficultyName(current.difficulty,language==='de'):tr('Local match','Lokale Partie'))}</p></div><div className="billiards-live"><i data-moving={info.moving}/><span>{current.winner!==null?tr('Match finished','Partie beendet'):aiThinking?tr('Opponent is aiming','Gegner zielt'):info.moving?tr('Balls in motion','Kugeln in Bewegung'):current.ballInHand?tr('Ball in hand · place cue','Freie Lage · Weiße platzieren'):info.needsCue?tr('Cue ball scratched','Spielkugel versenkt'):info.potted===total?tr('Table cleared','Tisch abgeräumt'):tr('Ready to shoot','Bereit zum Stoß')}</span></div></header>
  <div className="billiards-layout">
   <div className="billiards-table-card"><div className="billiards-table-top"><span>9 FT · POOL</span><strong>{trick?chapters[trick.chapter][language]:practice?tr('Practice table','Trainingstisch'):playerName(current.turn)+' · '+status}</strong><span>{total} + 1</span></div><div ref={holder} className="billiards-canvas"/>
   {trickResult&&trick&&<div className="billiards-end" role="dialog" aria-modal="true"><div><span className="billiards-end-emblem">{trickResult==='success'?'★':'↻'}</span><small>{tr('TRICKSHOT','TRICKSHOT')} {trick.index+1}</small><h2>{trickResult==='success'?tr('Beautiful shot!','Schöner Stoß!'):tr('Try again','Neuer Versuch')}</h2><p>{trickResult==='success'?tr('The objective is complete.','Das Ziel wurde erreicht.'):tr('The required pocket, exact rail count, single pot or final cue zone did not match.','Tasche, exakte Bandenzahl, Einzelversenkung oder Zielzone stimmen nicht.')}</p>{trickResult==='success'&&trick.index<49&&<button className="billiards-strike" onClick={()=>onNextTrick(trick.index+1)}>{tr('Next trickshot','Nächster Trickshot')} →</button>}<button onClick={reset}>{tr('Retry','Wiederholen')}</button><button onClick={onExit}>{tr('Career map','Karriereübersicht')}</button></div></div>}
   {current.winner!==null&&<div className="billiards-end" role="dialog" aria-modal="true"><div><span className="billiards-end-emblem">{current.mode==='eight'?'8':'9'}</span><small>{tr('MATCH COMPLETE','PARTIE BEENDET')}</small><h2>{playerName(current.winner)} {tr('wins','gewinnt')}</h2><p>{status} · {current.turns} {tr('shots','Stöße')}</p><button className="billiards-strike" onClick={reset}>{tr('Rematch','Revanche')}</button><button onClick={onExit}>{tr('Pool room','Billardraum')}</button></div></div>}
   {renderState!=='ready'&&<div className="billiards-loading" role="status">{renderState==='loading'?tr('Preparing the table…','Tisch wird vorbereitet…'):<><strong>{tr('WebGL renderer could not start.','WebGL-Renderer konnte nicht starten.')}</strong><button onClick={()=>{setRenderState('loading');setGeneration(v=>v+1);}}>{tr('Retry','Erneut versuchen')}</button></>}</div>}
   <div className="billiards-table-bottom"><span>{tr('Mouse: aim · Wheel: power · Shift: fine adjustment','Maus: zielen · Mausrad: Stärke · Shift: Feinjustierung')}</span><span>{tr('Space: shoot','Leertaste: stoßen')}</span></div></div>
   <aside className="billiards-controls">
    <article className="billiards-card"><small>{trick?tr('SHOT OBJECTIVE','STOSSZIEL'):practice?tr('PRACTICE SESSION','TRAININGSEINHEIT'):tr('MATCH SCORECARD','PARTIEÜBERSICHT')}</small>{trick&&<><h3 className="billiards-trick-title">{chapters[trick.chapter][language]} · {trick.index+1}</h3><p className="billiards-trick-goal">{chapters[trick.chapter].desc[language==='de'?1:0]} {trick.control==='draw'?tr('Draw recommended.','Rückläufer empfohlen.'):trick.control==='follow'?tr('Follow recommended.','Nachläufer empfohlen.'):''}</p><p className="billiards-target">{tr('Target','Zielkugel')}: {trick.target} · {tr('Gold pocket','Goldene Tasche')} · {tr('One shot','Ein Stoß')}</p><p className="billiards-target">{tr('First contact','Erster Kontakt')}: {trick.first} · {tr('Cue cushions before contact','Banden vor Kontakt')}: {trick.minRails} · {tr('No other ball may fall','Keine weitere Kugel versenken')}{trick.zone?' · '+tr('Stop in green zone','Stopp in grüner Zone'):''}</p>{trick.index>=3&&<small className="billiards-wheel-hint">{trick.index>=10?tr('Short aim guide only','Nur kurze Zielhilfe'):tr('No object-ball prediction','Keine Objektkugel-Vorschau')}</small>}</>}{!practice&&!trick&&<div className="billiards-players">{([0,1] as const).map(p=><div key={p} data-active={current.turn===p}><strong>{playerName(p)}</strong><small>{current.mode==='eight'?groupName(current.groups[p]):tr('Fouls: ','Fouls: ')+current.fouls[p]+'/3'}</small>{current.mode==='eight'&&current.groups[p]&&<span>{current.table.balls.filter(b=>!b.potted&&(current.groups[p]==='solids'?b.id>=1&&b.id<=7:b.id>=9&&b.id<=15)).length} {tr('left','übrig')}</span>}</div>)}</div>}{!practice&&!trick&&<p className="billiards-target">{tr('Legal first contact','Erster legaler Kontakt')}: {current.breaking&&current.mode==='eight'?tr('Any object ball','Beliebige Objektkugel'):legalTargets(current).join(' · ')||'—'}</p>}<div className="billiards-count"><strong>{info.potted}<em>/{total}</em></strong><span>{tr('Balls pocketed','Versenkte Kugeln')}</span></div><div className="billiards-meter"><i style={{width:(info.potted/total*100)+'%'}}/></div><div className="billiards-stats"><div><span>{tr('Shots','Stöße')}</span><b>{info.shots}</b></div><div><span>{tr('Scratches','Weiße versenkt')}</span><b>{info.scratches}</b></div></div></article>
    <article className="billiards-card"><small>{tr('CUE CONTROL','QUEUE-STEUERUNG')}</small><fieldset className="billiards-aim-controls" disabled={locked||current.ballInHand||edit!==null}><label className="billiards-power"><span>{tr('Shot power','Stoßstärke')}</span><strong>{power}%</strong><input type="range" min="3" max="100" value={power} onChange={e=>{const n=Number(e.target.value);powerRef.current=n/100;setPower(n);}}/></label><small className="billiards-wheel-hint">{tr('Wheel ±3% · Shift + wheel ±1%','Mausrad ±3 % · Shift + Mausrad ±1 %')}</small><div className="billiards-presets">{[25,50,75,100].map(n=><button type="button" key={n} aria-pressed={power===n} onClick={()=>{setPower(n);powerRef.current=n/100;}}>{n}%</button>)}</div><div className="billiards-spin"><div className="billiards-spin-ball" role="img" aria-label={tr('Cue tip offset','Queue-Treffpunkt')} onPointerDown={e=>{if(info.moving||striking)return;const r=e.currentTarget.getBoundingClientRect();changeSpin((e.clientX-r.left-r.width/2)/(r.width/2),(r.top+r.height/2-e.clientY)/(r.height/2));}}><i style={{left:(50+spin.x*50)+'%',top:(50-spin.y*50)+'%'}}/></div><div className="billiards-spin-controls"><label>{tr('Side spin','Seiteneffet')}<input aria-label={tr('Side spin','Seiteneffet')} type="range" min={-MAX_SPIN} max={MAX_SPIN} step=".01" value={spin.x} disabled={info.moving||striking} onChange={e=>changeSpin(Number(e.target.value),spin.y)}/></label><label>{tr('Follow / draw','Nach- / Rückläufer')}<input aria-label={tr('Follow or draw','Nach- oder Rückläufer')} type="range" min={-MAX_SPIN} max={MAX_SPIN} step=".01" value={spin.y} disabled={info.moving||striking} onChange={e=>changeSpin(spin.x,Number(e.target.value))}/></label><button type="button" disabled={striking} onClick={()=>changeSpin(0,0)}>{tr('Center tip','Zentrieren')}</button></div></div><label className="billiards-toggle"><input type="checkbox" checked={guide} onChange={e=>{guideRef.current=e.target.checked;setGuide(e.target.checked);}}/>{tr('Aim guide','Zielhilfe')}</label>{requiresCall()&&<div className="billiards-call"><small>{tr('Call pocket for the 8','Tasche für die 8 ansagen')}</small><div>{POCKETS.map((_,i)=><button type="button" key={i} aria-pressed={call===i} title={(language==='de'?['Oben links','Oben Mitte','Oben rechts','Unten links','Unten Mitte','Unten rechts']:['Top left','Top middle','Top right','Bottom left','Bottom middle','Bottom right'])[i]} aria-label={(language==='de'?['Oben links','Oben Mitte','Oben rechts','Unten links','Unten Mitte','Unten rechts']:['Top left','Top middle','Top right','Bottom left','Bottom middle','Bottom right'])[i]} onClick={()=>choosePocket(i)}>{['↖','↑','↗','↙','↓','↘'][i]}</button>)}</div></div>}
    <button className="billiards-strike" type="button" disabled={renderState!=='ready'||info.needsCue||info.potted===total||requiresCall()&&call===null} onClick={fire}>{tr('STRIKE','STOSS AUSFÜHREN')} →</button></fieldset>
    {current.ballInHand&&<p className="billiards-placement">{ai?tr('Opponent is placing the cue ball.','Gegner platziert die Weiße.'):tr('Click a free spot on the felt to place the cue ball.','Klicke auf eine freie Stelle auf dem Tuch, um die Weiße zu platzieren.')}</p>}
    {practice&&info.needsCue&&<button type="button" disabled={info.moving} onClick={cueAgain}>{tr('Respot cue ball','Weiße neu platzieren')}</button>}
    {practice&&<div className="billiards-editor"><label>{tr('Place ball','Kugel platzieren')}<select disabled={locked} value={edit===null?'':String(edit)} onChange={e=>chooseEdit(e.target.value===''?null:Number(e.target.value))}><option value="">{tr('Aim mode','Zielmodus')}</option>{current.table.balls.map(b=><option key={b.id} value={b.id}>{b.id===0?tr('Cue ball','Weiße'):b.id}{b.potted?' · '+tr('pocketed','versenkt'):''}</option>)}</select></label>{edit!==null&&<small>{tr('Click a free position on the table.','Klicke auf eine freie Position auf dem Tisch.')}</small>}</div>}
    {trick&&<button type="button" onClick={reset}>{tr('Reset trickshot','Trickshot neu starten')}</button>}{practice&&<button type="button" onClick={reset}>{tr('Rack again','Kugeln neu aufbauen')}</button>}<button type="button" onClick={onExit}>{trick?tr('Career map','Karriereübersicht'):tr('Pool room','Billardraum')}</button></article>
    <article className="billiards-card billiards-debug"><small>PHYSICS LAB · V0.6</small><div><span>{tr('Fixed simulation','Feste Simulation')}</span><b>240 Hz</b></div><div><span>Render FPS</span><b>{info.fps||'—'}</b></div><div><span>{tr('Peak ball speed','Max. Kugeltempo')}</span><b>{Math.round(info.speed/MAX_SPEED*100)}%</b></div><p>{tr('Spin, sliding-to-rolling friction and impact-aware cushions.','Effet, Gleit- und Rollreibung sowie spinabhängige Banden.')}</p></article>
   </aside>
  </div>
 </section>;
}
