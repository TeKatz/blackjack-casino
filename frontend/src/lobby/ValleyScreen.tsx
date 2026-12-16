import {gameName} from '../gameIdentity';
import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {drawValley,initialPlots,cameraOrigin,walkable,worldCollisions,nearestWalkable,TILE,type WorldResource,type WorldChest} from './valleyWorld';
import {ValleyAssetLab,useValleyWorkspace} from './ValleyAssetLab';
import {place,putAsset,slotIds,editableCollision,placementAtPoint} from './valleyAssets';
import {makeDefaultAsset} from './valleyWorld';
import {DRAG_TYPE,placeableId,worldDrop,eligibleScene,type Cutscene} from './valleyCutscenes';
import {useValleyCutscene,ValleyCutscenePlayback} from './ValleyCutscenePlayback';
import {areaSizes,placementArea,commerceTile,type Commerce,type Portal} from './valleyMaps';
import {useValleyFarm,type FarmIntent,type FarmState} from './valleyFarmBridge';
import {InventorySlots,ItemIcon,stackAt} from './ValleyInventory';
import {ValleyCommerce,valleyCoins} from './ValleyCommerce';
import {inventoryGains,ValleyUiIcon,ValleyCoinCounter,ValleyDialogPresence,movementDirection,type Gain} from './valleyVisual';
import './valley.css';
import './valleyVisual.css';
import {ValleyDialoguePanel} from './ValleyDialoguePanel';
import {type DialogueActor} from './valleyDialogue';
import {sampleNpcs,interactionActors,npcSignature,advanceNpcClock,resumeNpcClock} from './valleyNpcMotion';
import {interactionTarget,cycleHotbar,worldMarker,type InteractionTarget} from './valleyInteraction';
import './valleyDialogue.css';
import './valleyAssetLab.css';
import {ValleyMainMenu,ValleySettings,type ValleyPreferences,type ProfileSelection} from './ValleyMenu';
import './valleyMenu.css';

export function valleyLobbyMode(language:'de'|'en'){
 return {id:'midnight-valley',title:gameName('midnight-valley'),category:language==='de'?'Cozy Farming':'Cozy farming',description:language==='de'?'Deine Farm, dein Rhythmus. Anbauen, sammeln, gestalten und entspannen.':'Your farm, your rhythm. Grow, gather, create and relax.',enabled:true,secondary:false};
}
export function ValleyTileArt(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const c=ref.current?.getContext('2d');if(!c)return;
  drawValley(c,224,126,{x:9,z:7.8,hour:15,time:0,rain:false,motion:false,plots:initialPlots(),player:{x:7.5,z:9,moving:false,direction:Math.PI/2},selected:null});
 },[]);
 return <canvas ref={ref} width={224} height={126} className="valley-tile-art" aria-hidden="true"/>;
}
const emptyResources:WorldResource[]=[];const emptyChests:WorldChest[]=[];const emptyPlots:FarmState['plots']=[];
export function ValleyScreen({language,motionEnabled,onBack}:{language:'de'|'en';motionEnabled:boolean;onBack:()=>void}){
 const [profile,setProfile]=useState<ProfileSelection|null>(null);
 const [prefs,setPrefs]=useState<ValleyPreferences>(()=>{try{const p=JSON.parse(localStorage.getItem('midnight-valley.ui.v1')??'{}');return {zoom:[2,3,4,5].includes(p.zoom)?p.zoom:3,motion:p.motion!==false};}catch{return {zoom:3,motion:true};}});
 useEffect(()=>{try{localStorage.setItem('midnight-valley.ui.v1',JSON.stringify(prefs));}catch{/* session settings still apply */}},[prefs]);
 return profile?<ValleyGameScreen key={profile.slot} language={language} motionEnabled={motionEnabled&&prefs.motion} profile={profile} prefs={prefs} setPrefs={setPrefs} onBack={()=>setProfile(null)}/>:<ValleyMainMenu language={language} motionEnabled={motionEnabled&&prefs.motion} prefs={prefs} setPrefs={setPrefs} onSelect={setProfile} onBack={onBack}/>;
}
function ValleyGameScreen({language,motionEnabled,onBack,profile,prefs,setPrefs}:{language:'de'|'en';motionEnabled:boolean;onBack:()=>void;profile:ProfileSelection;prefs:ValleyPreferences;setPrefs:(p:ValleyPreferences)=>void}){
 const de=language==='de',canvas=useRef<HTMLCanvasElement>(null);
 const tr=(en:string,ger:string)=>de?ger:en;
 const [pause,setPause]=useState(false),[settings,setSettings]=useState(false),[mapOpen,setMapOpen]=useState(false),[sleepOpen,setSleepOpen]=useState(false);
 const [selectedSlot,setSelectedSlot]=useState(1),[inventoryOpen,setInventoryOpen]=useState(false),[chestTile,setChestTile]=useState<{x:number;z:number}|null>(null);
 const [trade,setTrade]=useState<Commerce|null>(null);
 const [previewHour,setPreviewHour]=useState(12),[previewRain,setPreviewRain]=useState(false),[previewEnabled,setPreviewEnabled]=useState(false);
 const player=useRef({x:6.5,z:8.5,moving:false,direction:Math.PI/2}),camera=useRef({x:9,z:9}),keys=useRef(new Set<string>());
 const fx=useRef<{x:number;z:number;until:number;kind:string;item?:string;gains?:Gain[]}|undefined>(undefined),leaving=useRef(false);
 const [feedback,setFeedback]=useState<{key:number;gains:Gain[];coins:number;code:string}|null>(null),feedbackTimer=useRef<number|undefined>(undefined),feedbackSerial=useRef(0);
 useEffect(()=>()=>{if(feedbackTimer.current!==undefined)window.clearTimeout(feedbackTimer.current);},[]);
 const [notice,setNotice]=useState(''),[arrival,setArrival]=useState(0),[mapTile,setMapTile]=useState({x:6,z:8});
 const transitioning=useRef(false),dialogueStarting=useRef(false);
 const [front,setFront]=useState<InteractionTarget|null>(null),[lastAction,setLastAction]=useState(''),[actionCount,setActionCount]=useState(0);
 const messages:Record<string,[string,string]>={loaded:['Farm loaded.','Farm geladen.'],ok:['Saved.','Gespeichert.'],rest:['Rested. +25 energy.','Ausgeruht. Bis zu 25 Energie.'],sleep:['A new morning. Energy restored.','Ein neuer Morgen. Energie aufgefüllt.'],eat:['Energy restored.','Energie aufgefüllt.'],craft:['Crafted.','Hergestellt.'],upgrade:['Backpack expanded!','Rucksack erweitert!'],transfer:['Items moved.','Gegenstände verschoben.'],tilled:['Soil prepared.','Boden umgegraben.'],cleared:['Soil restored.','Boden wiederhergestellt.'],planted:['Seed planted.','Saat gepflanzt.'],watered:['Watered.','Gegossen.'],harvest:['Harvest collected.','Ernte eingesammelt.'],placed:['Chest placed.','Truhe platziert.'],hit:['Keep going!','Weiter so!'],collected:['Resource collected.','Ressource gesammelt.'],energy:['Not enough energy. Eat or rest.','Zu wenig Energie. Iss etwas oder ruhe dich aus.'],reach:['Move closer.','Geh näher heran.'],full:['Not enough inventory space.','Nicht genug Inventarplatz.'],missing:['Missing item.','Gegenstand fehlt.'],materials:['Not enough materials.','Nicht genug Materialien.'],tool:['Use the matching tool.','Wähle das passende Werkzeug.'],home:['Go to your bed to sleep.','Gehe zum Bett, um zu schlafen.'],'profile-occupied':['This profile is already occupied.','Dieses Profil ist bereits belegt.'],'profile-empty':['This profile is empty.','Dieses Profil ist leer.'],target:['Nothing to do here with this item.','Hier kannst du diesen Gegenstand nicht verwenden.'],max:['Backpack fully upgraded.','Rucksack vollständig ausgebaut.'],chest:['Open the chest with a click.','Öffne die Truhe per Klick.'],stale:['State refreshed. Try again.','Spielstand aktualisiert. Versuche es erneut.'],'save-error':['Could not save. No action was committed.','Speichern fehlgeschlagen. Die Aktion wurde nicht übernommen.'],'load-error':['Farm could not be loaded. Existing save is protected.','Farm konnte nicht geladen werden. Der bestehende Spielstand bleibt geschützt.'],timeout:['Connection interrupted. Reload the farm.','Verbindung unterbrochen. Lade die Farm neu.'],'native-only':['Use the installed Windows build for persistent gameplay.','Für den persistenten Spielmodus wird der Windows-Build benötigt.'],'not-empty':['Empty the chest first.','Leere zuerst die Truhe.'],packed:['Chest picked up.','Truhe aufgenommen.'],travel:['New area reached.','Neues Gebiet erreicht.'],closed:['The store is closed (08:00–18:00).','Der Laden ist geschlossen (08:00–18:00).'],bought:['Purchase completed.','Einkauf abgeschlossen.'],sold:['Sold successfully.','Erfolgreich verkauft.'],shipped:['Added to the shipping bin.','In die Verkaufskiste gelegt.'],unshipped:['Returned to backpack.','Zurück in den Rucksack gelegt.'],coins:['Not enough Moon coins.','Nicht genug Mondtaler.'],'not-traded':['This item cannot be traded here.','Dieser Gegenstand kann hier nicht gehandelt werden.'],'wallet-full':['Wallet limit reached.','Geldbeutel-Limit erreicht.'],'moved-slot':['Inventory rearranged.','Inventar umgeordnet.'],'dialogue-open':['Conversation opened.','Gespräch begonnen.'],'dialogue-closed':['Conversation ended.','Gespräch beendet.'],'dialogue-active':['Finish or leave the conversation first.','Beende zuerst das Gespräch.'],'dialogue-stale':['Conversation updated.','Gespräch aktualisiert.'],'dialogue-unavailable':['That response is unavailable.','Diese Antwort ist nicht verfügbar.'],'dialogue-choice-required':['Choose a response.','Wähle eine Antwort.'],invalid:['Invalid action.','Ungültige Aktion.']};
 const message=(code:string)=>messages[code]?.[de?1:0]??code;
 const farm=useValleyFarm(profile.slot,profile.create,(state:FarmState)=>{transitioning.current=false;dialogueStarting.current=false;keys.current.clear();player.current={x:state.x,z:state.z,direction:state.direction,moving:false};camera.current={x:state.x,z:state.z};setTrade(null);setInventoryOpen(false);setNotice(message('loaded'));},(reply,intent,previous)=>{
  if(intent.action!=='tick'){setLastAction(reply.code);setActionCount(v=>v+1);}
  if(intent.action==='sleep'&&reply.success){setSleepOpen(false);setArrival(v=>v+1);}
  if(intent.action==='talk'){dialogueStarting.current=false;keys.current.clear();}
  if(reply.dialogue){setInventoryOpen(false);setTrade(null);setChestTile(null);keys.current.clear();}
  else if(reply.success&&intent.action.startsWith('dialogue-')){keys.current.clear();canvas.current?.focus();}
  if(intent.action==='travel'){setFeedback(null);setTrade(null);transitioning.current=false;if(reply.success&&reply.state){const next=reply.state;player.current={x:next.x,z:next.z,direction:next.direction,moving:false};camera.current={x:next.x,z:next.z};keys.current.clear();fx.current=undefined;setSelected(null);setArrival(v=>v+1);}}
  if(intent.action!=='tick'||!reply.success&&reply.code!=='clock')setNotice(message(reply.code));
  if(reply.success&&previous&&reply.state){
   const gains=inventoryGains(previous.inventory,reply.state.inventory),coins=reply.state.coins-previous.coins;
   if(intent.action==='use'&&intent.x!==undefined&&intent.z!==undefined)fx.current={x:intent.x,z:intent.z,until:performance.now()/1000+(gains.length?1.2:.6),kind:reply.code,item:intent.item,gains};
   if(intent.action==='move-slot')setSelectedSlot(i=>i===intent.x?intent.z??i:i===intent.z?intent.x??i:i);
   if(gains.length||coins||['transfer','shipped','unshipped','craft','upgrade','eat','rest','sleep'].includes(reply.code)){
    setFeedback({key:++feedbackSerial.current,gains,coins,code:reply.code});
    if(feedbackTimer.current!==undefined)window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current=window.setTimeout(()=>setFeedback(null),1900);
   }
  }
  if(reply.success&&intent.action==='pack-chest'){setChestTile(null);}
  if(intent.action==='checkpoint'&&leaving.current){leaving.current=false;if(reply.success)onBack();}
 });
 const state=farm.state,area=state?.area??'farm',map=farm.maps.find(m=>m.id===area),[width,height]=areaSizes[area];
 const plots=area==='farm'?state?.plots??emptyPlots:emptyPlots,resources=useMemo(()=>state?.objects.filter(o=>(o.area??'farm')===area)??emptyResources,[state?.objects,area]),chests=area==='farm'?state?.chests??emptyChests:emptyChests;
 const target=commerceTile(map),dialogue=farm.dialogue,actors=farm.actors;
 const miniPaths=useMemo(()=>{
  const paths:Record<string,string>={};
  if(map)for(let z=0;z<map.height;z++)for(let x=0;x<map.width;){
   const tile=map.tiles[z][x];let end=x+1;while(end<map.width&&map.tiles[z][end]===tile)end++;
   const span=end-x;paths[tile]=(paths[tile]??'')+`M${x} ${z}h${span}v1h-${span}Z`;x=end;
  }
  return Object.entries(paths);
 },[map]);

 const day=state?.day??1,minute=state?.minute??480,energy=state?.energy??100,hp=state?.hp??100;
 const npcClock=useRef({day,minute,offset:0}),liveNpcs=useRef<DialogueActor[]>([]),npcKey=useRef('');
 const fixedNpcPose=useRef<DialogueActor[]|null>(null);
 const [mapActors,setMapActors]=useState<DialogueActor[]>([]);
 const inventory=state?.inventory??[],capacity=state?.capacity??12;
 const selectedStack=stackAt(inventory,selectedSlot,true),item=selectedStack?.id??'hand';
 const currentChest=chestTile&&area==='farm'?state?.chests.find(c=>c.x===chestTile.x&&c.z===chestTile.z):undefined;
 const [craftSeed,setCraftSeed]=useState('seed-carrot');
 const [zoom,setZoom]=useState(prefs.zoom),[follow,setFollow]=useState(true),[selected,setSelected]=useState<{x:number;z:number}|null>(null);
 useEffect(()=>setZoom(prefs.zoom),[prefs.zoom]);
 const lab=useValleyWorkspace();
 const scene=useValleyCutscene(camera,mapActors,motionEnabled),sceneRunning=!!scene.run;
 const lastTrigger=useRef<{area:string;tile:string}|null>(null);
 const [dropTile,setDropTile]=useState<{x:number;z:number}|null>(null);
 const [showCollision,setShowCollision]=useState(false);
 const collisionRects=useMemo(()=>worldCollisions(lab.workspace,plots,resources,chests,map),[lab.workspace,plots,resources,chests,map]);
 const [labOpen,setLabOpen]=useState(false),[assetId,setAssetId]=useState(''),[placing,setPlacing]=useState(false),[removing,setRemoving]=useState(false);
 const [portal]=useState(()=>{const el=document.createElement('div');el.className='valley-lab-host';return el;});
 const dock=useRef<HTMLDivElement>(null),popup=useRef<Window|null>(null),popupTimer=useRef<number|null>(null);
 const [detached,setDetached]=useState(false),[opening,setOpening]=useState(false);
 const clearPopupTimer=()=>{if(popupTimer.current!==null){window.clearInterval(popupTimer.current);popupTimer.current=null;}};
 function dockEditor(){
  clearPopupTimer();const child=popup.current;popup.current=null;
  if(dock.current)dock.current.appendChild(portal);else portal.remove();
  try{child?.close();}catch{/* Already closed. */}
  setDetached(false);setOpening(false);
 }
 function detachEditor(){
  if(popup.current)return;
  const url=new URL('./valley-lab-window.html',window.location.href);
  const child=window.open(url.href,'midnight-valley-asset-lab','popup,width=1120,height=850,resizable=yes');
  if(!child){lab.setStatus(de?'Fenster blockiert. Der Editor bleibt im Spiel.':'Window blocked; editor remains in game.');return;}
  popup.current=child;setOpening(true);let attempts=0,attached=false;
  popupTimer.current=window.setInterval(()=>{
   try{
    if(child.closed){dockEditor();return;}
    if(!attached&&child.location.href===url.href&&child.document.readyState!=='loading'&&child.document.body){
     const doc=child.document;
     for(const source of document.querySelectorAll('link[rel="stylesheet"],style')){
      const clone=source.cloneNode(true) as HTMLElement;
      if(source instanceof HTMLLinkElement)clone.setAttribute('href',source.href);
      doc.head.appendChild(clone);
     }
     doc.documentElement.lang=language;doc.title='Willowbrook Valley · Asset Lab';
     doc.body.className='valley-screen valley-popout valley-visual'+(motionEnabled?'':' valley-no-motion');doc.body.appendChild(portal);
     attached=true;setDetached(true);setOpening(false);lab.setStatus('');
    }
    if(!attached&&++attempts>100){dockEditor();lab.setStatus(de?'Fenster konnte nicht geöffnet werden.':'Window could not be opened.');}
   }catch{if(++attempts>100){dockEditor();lab.setStatus(de?'Fenster nicht erreichbar.':'Window unavailable.');}}
  },100);
 }
 useEffect(()=>{if(labOpen&&dock.current&&!detached)dock.current.appendChild(portal);},[labOpen,detached,portal]);
 useEffect(()=>()=>{clearPopupTimer();try{popup.current?.close();}catch{/* Closed. */}portal.remove();},[portal]);
 const toggleLab=()=>{if(scene.active.current||dialogue||dialogueStarting.current||farm.pending||!state)return;setDropTile(null);setSelected(null);setPause(false);setSettings(false);setMapOpen(false);setSleepOpen(false);if(labOpen)dockEditor();setLabOpen(o=>!o);setPlacing(false);setRemoving(false);setPreviewEnabled(false);setInventoryOpen(false);setChestTile(null);setTrade(null);keys.current.clear();};
 const rendered=useRef<{origin:[number,number];w:number;h:number}|null>(null);
 const hour=labOpen&&previewEnabled?previewHour:minute/60,rain=labOpen&&previewEnabled?previewRain:!!state?.rain;
 const view=useRef({plots,hour,rain,zoom,follow,selected,motionEnabled,workspace:lab.workspace,collisionRects,showCollision:labOpen&&showCollision,resources,chests,paused:inventoryOpen||!!dialogue||!state||pause||mapOpen||sleepOpen||sceneRunning,area,map,day,minute,width,height,actors});view.current={plots,hour,rain,zoom,follow,selected,motionEnabled,workspace:lab.workspace,collisionRects,showCollision:labOpen&&showCollision,resources,chests,paused:inventoryOpen||!!dialogue||!state||pause||mapOpen||sleepOpen||sceneRunning,area,map,day,minute,width,height,actors};
 useEffect(()=>{const p=player.current;if(!walkable(p.x,p.z,collisionRects,area)){const safe=nearestWalkable(p.x,p.z,collisionRects,area);if(safe){[p.x,p.z]=safe;}else setNotice(de?'Keine freie Fläche mehr. Bitte Kollisionen korrigieren.':'No walkable area. Adjust collision shapes.');}},[collisionRects,de,area]);
 function moveSlot(from:number,to:number,id:string){send({action:'move-slot',x:from,z:to,item:id});}
 function send(intent:FarmIntent){if(farm.pending||farm.error)return false;if(!farm.send(intent,player.current)){setNotice(tr('Wait for the current action or reload the farm.','Warte auf die aktuelle Aktion oder lade die Farm neu.'));return false;}return true;}
 function travel(p:Portal){if(!state||farm.pending||farm.error||transitioning.current||inventoryOpen||dialogue||dialogueStarting.current)return;if(Math.hypot(player.current.x-p.x-.5,player.current.z-p.z-.5)>2.25){setNotice(message('reach'));return;}if(minute<p.opens||minute>=p.closes){setNotice(message('closed'));return;}keys.current.clear();transitioning.current=send({action:'travel',x:p.x,z:p.z,item:p.id});}

 function closeTrade(){setTrade(null);setInventoryOpen(false);setChestTile(null);}
 function openTrade(){if(!target||!state||inventoryOpen||dialogue||dialogueStarting.current||farm.pending||farm.error)return;if(Math.hypot(player.current.x-target.x-.5,player.current.z-target.z-.5)>2.25){setNotice(message('reach'));return;}keys.current.clear();if(labOpen)toggleLab();setChestTile(null);setTrade(target.kind);setInventoryOpen(true);}

 function talk(actor:DialogueActor){if(!state||inventoryOpen||dialogue||dialogueStarting.current||farm.pending||farm.error)return;if(Math.hypot(player.current.x-actor.x-.5,player.current.z-actor.z-.5)>2.25){setNotice(message('reach'));return;}keys.current.clear();if(labOpen)toggleLab();player.current.direction=Math.atan2(actor.z+.5-player.current.z,actor.x+.5-player.current.x);dialogueStarting.current=send({action:'talk',item:actor.id,x:actor.x,z:actor.z});}
 function interact(){
  if(scene.active.current)return;
  if(!state||(labOpen&&(placing||removing))||inventoryOpen||dialogue||dialogueStarting.current||transitioning.current||farm.pending||farm.error||pause||mapOpen||sleepOpen)return;
  const t=interactionTarget(player.current,map,liveNpcs.current,chests);if(!t)return;
  const event=eligibleScene(lab.workspace.cutscenes??[],scene.seen.current,area,t.field,'interact');if(lab.ready&&event){keys.current.clear();scene.start(event);return;}
  if(t.kind==='bed'){keys.current.clear();if(labOpen)toggleLab();setSleepOpen(true);return;}
  if(t.kind==='actor'){talk(t.actor);return;}
  if(t.kind==='portal'){travel(t.portal);return;}
  if(t.kind==='commerce'){openTrade();return;}
  const {x,z}=t.field;
  if(t.kind==='chest'){keys.current.clear();if(labOpen)toggleLab();setChestTile({x,z});setInventoryOpen(true);return;}
  if(lab.workspace.placements.some(p=>placementArea(p)===area&&p.x===x&&p.y===z)){setNotice(tr('This tile has a developer decoration.','Dieses Feld enthält eine Entwickler-Dekoration.'));return;}
  const collectible=resources.some(o=>o.health>0&&o.x===x&&o.z===z&&(o.kind==='apple'||o.kind==='branch'))||plots.some(p=>p.x===x&&p.z===z&&p.kind&&p.stage===4);
  send({action:'use',x,z,item:collectible?'hand':item,slot:collectible?undefined:selectedStack?.slot});
 }
 const interactRef=useRef(interact);interactRef.current=interact;
 function dialogueAction(action:'dialogue-next'|'dialogue-choice'|'dialogue-leave',item?:string){return !!dialogue&&send({action,item,dialogueScene:dialogue.scene,dialogueNode:dialogue.node});}
 function back(){if(!state||farm.error){onBack();return;}if(farm.pending)return;keys.current.clear();leaving.current=true;if(!send({action:'checkpoint'}))leaving.current=false;}
 const sceneControls=useRef({scene,labReady:lab.ready,scenes:lab.workspace.cutscenes??[],enabled:false,dropTile});sceneControls.current={scene,labReady:lab.ready,scenes:lab.workspace.cutscenes??[],enabled:!!state&&!labOpen&&!inventoryOpen&&!dialogue&&!pause&&!mapOpen&&!sleepOpen&&!farm.pending&&!farm.error,dropTile};
 function previewScene(c:Cutscene){if(!state||!labOpen||c.area!==area||dialogue||farm.pending||transitioning.current||leaving.current)return;keys.current.clear();setDropTile(null);scene.start(c,true);}
 const controls=useRef({labOpen,placing,removing,inventoryOpen,dialogue,pending:farm.pending,pause,settings,mapOpen,sleepOpen,toggleLab,state:!!state,setSelectedSlot,setInventoryOpen,setChestTile,setTrade});controls.current={labOpen,placing,removing,inventoryOpen,dialogue,pending:farm.pending,pause,settings,mapOpen,sleepOpen,toggleLab,state:!!state,setSelectedSlot,setInventoryOpen,setChestTile,setTrade};
 useEffect(()=>{const timer=window.setInterval(()=>{if(!scene.active.current&&!labOpen&&!inventoryOpen&&!dialogue&&!pause&&!mapOpen&&!sleepOpen&&!dialogueStarting.current&&!document.hidden&&!leaving.current)farm.send({action:'tick'},player.current);},10000);return()=>window.clearInterval(timer);},[labOpen,inventoryOpen,!!dialogue,pause,mapOpen,sleepOpen]);
 useEffect(()=>{keys.current.clear();if(!inventoryOpen&&!dialogue&&!pause&&!mapOpen&&!sleepOpen&&!labOpen&&state)canvas.current?.focus({preventScroll:true});},[inventoryOpen,!!dialogue,pause,mapOpen,sleepOpen,labOpen,!!state]);
 useEffect(()=>{
  const el=canvas.current;if(!el)return;const ctx=el.getContext('2d');if(!ctx)return;
  let raf=0,last=0,lastMapTile='',lastFront='';
  const viewport=el.parentElement!;let viewportWidth=viewport.clientWidth,viewportHeight=viewport.clientHeight;
  const resize=new ResizeObserver(()=>{viewportWidth=viewport.clientWidth;viewportHeight=viewport.clientHeight;});resize.observe(viewport);
  const down=(e:KeyboardEvent)=>{
   const k=e.key.toLowerCase(),ctl=controls.current,playing=sceneControls.current.scene;
   if(playing.active.current){if(e.repeat)return;if(k==='escape'){e.preventDefault();playing.stop();}else if(k==='e'&&playing.active.current.scene.actions[playing.active.current.index].kind==='text'){e.preventDefault();playing.advance();}return;}
   if(e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable=true]')&&(k!=='escape'||ctl.labOpen))return;
   if(ctl.dialogue||dialogueStarting.current)return;
   if(k==='escape'&&!e.repeat){
    e.preventDefault();keys.current.clear();
    if(ctl.sleepOpen){setSleepOpen(false);return;}
    if(ctl.mapOpen){setMapOpen(false);return;}
    if(ctl.settings){setSettings(false);return;}
    if(ctl.inventoryOpen){ctl.setInventoryOpen(false);ctl.setChestTile(null);ctl.setTrade(null);return;}
    if(ctl.labOpen){if(ctl.placing||ctl.removing){setPlacing(false);setRemoving(false);setSelected(null);setDropTile(null);el.focus({preventScroll:true});}else ctl.toggleLab();return;}
    if(ctl.state){setPause(v=>!v);el.focus({preventScroll:true});}return;
   }
   if(k==='g'&&!e.repeat&&ctl.state&&!ctl.inventoryOpen&&!ctl.mapOpen&&!ctl.sleepOpen){e.preventDefault();ctl.toggleLab();return;}
   if(k==='m'&&!e.repeat&&ctl.state&&!ctl.labOpen&&!ctl.inventoryOpen&&!ctl.pause&&!ctl.sleepOpen){e.preventDefault();keys.current.clear();setMapOpen(v=>!v);return;}
   if(ctl.pause||ctl.mapOpen||ctl.sleepOpen)return;
   if(k==='e'&&!ctl.inventoryOpen&&(!ctl.labOpen||!ctl.placing&&!ctl.removing)&&!e.repeat){e.preventDefault();interactRef.current();return;}
   if((!ctl.labOpen||e.target===el&&!ctl.placing&&!ctl.removing)&&!ctl.inventoryOpen&&/^[0-9]$/.test(k)){ctl.setSelectedSlot((Number(k)+9)%10);e.preventDefault();return;}
   if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)&&!ctl.inventoryOpen&&(!ctl.labOpen||e.target===el)){e.preventDefault();keys.current.add(k);}
  };
  const tab=(e:KeyboardEvent)=>{const ctl=controls.current;if(e.key!=='Tab'||ctl.labOpen||ctl.pause||ctl.mapOpen||ctl.sleepOpen||sceneControls.current.scene.active.current)return;e.preventDefault();e.stopPropagation();if(!ctl.dialogue&&!dialogueStarting.current&&!e.repeat&&!ctl.pending){keys.current.clear();ctl.setInventoryOpen(v=>!v);ctl.setChestTile(null);ctl.setTrade(null);}};
  const wheel=(e:WheelEvent)=>{const ctl=controls.current;if(sceneControls.current.scene.active.current||(ctl.labOpen&&(ctl.placing||ctl.removing||e.target!==el||e.ctrlKey))||ctl.inventoryOpen||ctl.pause||ctl.mapOpen||ctl.sleepOpen||ctl.dialogue||dialogueStarting.current||!(e.target instanceof Element)||!e.target.closest('.valley-living'))return;if(!e.deltaY)return;e.preventDefault();ctl.setSelectedSlot(v=>cycleHotbar(v,e.deltaY));};
  const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase());
  const blur=()=>{keys.current.clear();setDropTile(null);setSelected(null);};
  const dragEnd=()=>{setDropTile(null);setSelected(null);};
  window.addEventListener('dragend',dragEnd);
  window.addEventListener('keydown',tab,true);window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);window.addEventListener('wheel',wheel,{passive:false});
  const frame=(now:number)=>{
   const elapsed=last?Math.max(0,(now-last)/1000):0,dt=Math.min(.05,elapsed);last=now;
   const s=view.current,p=player.current,k=keys.current,cam=camera.current;
   const sx=Number(k.has('d'))-Number(k.has('a')),sy=Number(k.has('s'))-Number(k.has('w'));
   const norm=Math.max(1,Math.hypot(sx,sy)),dx=sx/norm*dt*2.7,dz=sy/norm*dt*2.7;
   const oldX=p.x,oldZ=p.z;if(!s.paused&&!sceneControls.current.scene.active.current&&!dialogueStarting.current&&!transitioning.current&&!leaving.current&&(sx||sy)){p.direction=movementDirection(sx,sy,p.direction);if(walkable(p.x+dx,p.z,s.collisionRects,s.area))p.x+=dx;if(walkable(p.x,p.z+dz,s.collisionRects,s.area))p.z+=dz;}p.moving=p.x!==oldX||p.z!==oldZ;
   if(s.follow){cam.x+=(p.x-cam.x)*Math.min(1,dt*4);cam.z+=(p.z-cam.z)*Math.min(1,dt*4);}
   else{const ax=Number(k.has('arrowright'))-Number(k.has('arrowleft')),ay=Number(k.has('arrowdown'))-Number(k.has('arrowup'));cam.x=Math.max(0,Math.min(s.width,cam.x+ax*dt*3));cam.z=Math.max(0,Math.min(s.height,cam.z+ay*dt*3));}
   const w=Math.max(1,Math.floor(viewportWidth/s.zoom)),h=Math.max(1,Math.floor(viewportHeight/s.zoom));
   if(el.width!==w)el.width=w;if(el.height!==h)el.height=h;
   const cw=w*s.zoom+'px',ch=h*s.zoom+'px',left=Math.floor((viewportWidth-w*s.zoom)/2)+'px',top=Math.floor((viewportHeight-h*s.zoom)/2)+'px';
   if(el.style.width!==cw)el.style.width=cw;if(el.style.height!==ch)el.style.height=ch;if(el.style.left!==left)el.style.left=left;if(el.style.top!==top)el.style.top=top;
   const ctlNow=controls.current,scNow=sceneControls.current;
   npcClock.current=advanceNpcClock(npcClock.current,s.day,s.minute,Math.min(.25,elapsed),!!ctlNow.state&&!s.paused&&!ctlNow.labOpen&&!scNow.scene.active.current&&!dialogueStarting.current&&!transitioning.current&&!leaving.current&&!document.hidden);
   // The route is sampled once for rendering, interaction and map markers.
   if(ctlNow.dialogue)fixedNpcPose.current=s.actors.filter(a=>!a.route);
   else if(fixedNpcPose.current){npcClock.current=resumeNpcClock(npcClock.current,s.actors,fixedNpcPose.current);fixedNpcPose.current=null;}
   const sampled=sampleNpcs(s.actors,npcClock.current.offset);
   const live=interactionActors(sampled);liveNpcs.current=live;
   const signature=npcSignature(live);if(signature!==npcKey.current){npcKey.current=signature;setMapActors(live);}
   const target=interactionTarget(p,s.map,live,s.chests);
   const targetKey=target?s.area+':'+target.kind+':'+target.field.x+':'+target.field.z+(target.kind==='actor'?':'+target.actor.id:target.kind==='portal'?':'+target.portal.id:''):'';
   if(lastFront!==targetKey){lastFront=targetKey;setFront(target);}
   const sc=sceneControls.current;
   if(sc.enabled&&sc.labReady&&!sc.scene.active.current&&!dialogueStarting.current&&!transitioning.current&&!leaving.current){
    const tile={x:Math.floor(p.x),z:Math.floor(p.z)},key=tile.x+':'+tile.z,old=lastTrigger.current;
    const enter=old?.area!==s.area,step=enter||old?.tile!==key;
    lastTrigger.current={area:s.area,tile:key};
    const event=(enter?eligibleScene(sc.scenes,sc.scene.seen.current,s.area,tile,'enter'):undefined)??(step?eligibleScene(sc.scenes,sc.scene.seen.current,s.area,tile,'tile'):undefined);
    if(event){keys.current.clear();sc.scene.start(event);}
   }
   const visual=sc.scene.active.current?sc.scene.sample(now,cam,sampled):{camera:cam,actors:sampled},display=visual.camera;
   const origin=cameraOrigin(display.x,display.z,w,h,s.area);
   const ctl=controls.current,marker=worldMarker(target?.field??null,ctl.labOpen,ctl.placing,ctl.removing,sc.dropTile,s.selected,!!sc.scene.active.current);
   const markerKey=marker?marker.field.x+':'+marker.field.z:'';
   if(el.dataset.valleyMarker!==markerKey)el.dataset.valleyMarker=markerKey;
   if(el.dataset.valleyMarkerMode!==(marker?.mode??''))el.dataset.valleyMarkerMode=marker?.mode??'';
   drawValley(ctx,w,h,{x:display.x,z:display.z,hour:s.hour,time:now/1000,rain:s.rain,motion:s.motionEnabled,plots:s.plots,player:p,selected:marker?.field??null,selectionColor:marker?.mode==='delete'?'#ff8b82':marker?.mode==='place'?'#a6e3aa':undefined,workspace:s.workspace,collisionOverlay:s.showCollision?s.collisionRects:undefined,resources:s.resources,chests:s.chests,effect:fx.current,map:s.map,minute:s.minute,actors:visual.actors});
   const tx=Math.floor(p.x),tz=Math.floor(p.z),tile=s.area+':'+tx+':'+tz;if(tile!==lastMapTile){lastMapTile=tile;setMapTile({x:tx,z:tz});}
   rendered.current={origin,w,h};
   const originKey=origin.join(':');if(el.dataset.valleyOrigin!==originKey)el.dataset.valleyOrigin=originKey;
   raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  return()=>{resize.disconnect();cancelAnimationFrame(raf);window.removeEventListener('keydown',tab,true);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);window.removeEventListener('wheel',wheel);window.removeEventListener('dragend',dragEnd);keys.current.clear();};
 },[]);
 function dragTile(e:React.DragEvent<HTMLCanvasElement>){
  const f=rendered.current;return f?worldDrop(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect(),f,area):null;
 }
 function isAssetDrag(e:React.DragEvent){return Array.from(e.dataTransfer.types).includes(DRAG_TYPE)||Array.from(e.dataTransfer.types).includes('text/plain');}
 function dragOver(e:React.DragEvent<HTMLCanvasElement>){
  if(!labOpen||!lab.ready||scene.active.current||!isAssetDrag(e))return;
  e.preventDefault();const tile=dragTile(e);e.dataTransfer.dropEffect=tile?'copy':'none';setDropTile(old=>old?.x===tile?.x&&old?.z===tile?.z?old:tile);
 }
 function dropAsset(e:React.DragEvent<HTMLCanvasElement>){
  if(!labOpen||!lab.ready||scene.active.current||!isAssetDrag(e))return;
  e.preventDefault();setDropTile(null);setSelected(null);const tile=dragTile(e),plain=e.dataTransfer.getData('text/plain'),id=e.dataTransfer.getData(DRAG_TYPE)||(plain.startsWith('midnight-valley:')?plain.slice(16):'');
  if(!tile||!placeableId(id)||!slotIds.includes(id)&&!lab.workspace.assets.some(a=>a.id===id))return;
  const placementId=id.startsWith('prop-')?id:'prop-decoration-'+id;
  if(lab.change(w=>{
   const existing=w.assets.find(a=>a.id===placementId);
   if(existing)return place(w,placementId,tile.x,tile.z,area);
   const asset=w.assets.find(a=>a.id===id)??makeDefaultAsset(id);
   const prepared=placementId===id?asset:{...asset,id:placementId,collision:editableCollision(asset)};
   return place(putAsset(w,prepared),placementId,tile.x,tile.z,area);
  })){setSelected(null);setAssetId(placementId);setPlacing(false);setRemoving(false);keys.current.clear();e.currentTarget.focus({preventScroll:true});}
 }
 function worldPoint(e:{clientX:number;clientY:number;currentTarget:HTMLCanvasElement}){
  const f=rendered.current,r=e.currentTarget.getBoundingClientRect();if(!f||r.width<=0||r.height<=0)return null;
  return {x:(e.clientX-r.left)*f.w/r.width+f.origin[0],y:(e.clientY-r.top)*f.h/r.height+f.origin[1]};
 }
 function hoveredPlacement(e:{clientX:number;clientY:number;currentTarget:HTMLCanvasElement}){
  const p=worldPoint(e);return p?placementAtPoint(lab.workspace,area,p.x,p.y,performance.now()/1000,motionEnabled):undefined;
 }
 function deleteAtPointer(e:{clientX:number;clientY:number;currentTarget:HTMLCanvasElement}){
  const found=hoveredPlacement(e);if(!found){lab.setStatus(tr('No placed decoration here.','Hier befindet sich keine platzierte Dekoration.'));return;}
  if(lab.change(w=>place(w,null,found.x,found.y,area))){
   setSelected(null);setDropTile(null);lab.setStatus(tr('Placement removed. Sprite retained in library. Undo restores it.','Platzierung entfernt. Sprite bleibt in der Bibliothek. Rückgängig stellt sie wieder her.'));
  }
 }
 function hoverWorld(e:React.PointerEvent<HTMLCanvasElement>){
  if(dropTile)setDropTile(null);
  if(!labOpen||scene.active.current||!placing&&!removing)return;
  const f=rendered.current;
  const hit=removing?hoveredPlacement(e):undefined;
  const tile=hit?{x:hit.x,z:hit.y}:removing?null:f?worldDrop(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect(),f,area):null;
  setSelected(old=>old?.x===tile?.x&&old?.z===tile?.z?old:tile);
 }
 function clickBed(e:React.PointerEvent<HTMLCanvasElement>){
  if(e.button!==0||scene.active.current)return;
  setDropTile(null);e.currentTarget.focus({preventScroll:true});
  if(labOpen&&(placing||removing)){
   if(!lab.ready||transitioning.current)return;
   if(removing){deleteAtPointer(e);return;}
   const f=rendered.current,tile=f?worldDrop(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect(),f,area):null;
   if(tile&&lab.change(w=>place(w,assetId,tile.x,tile.z,area)))setSelected(tile);
   return;
  }
  interact();
 }
 function rightClickWorld(e:React.MouseEvent<HTMLCanvasElement>){
  if(!labOpen||!lab.ready||scene.active.current||transitioning.current)return;
  e.preventDefault();e.currentTarget.focus({preventScroll:true});deleteAtPointer(e);
 }
 const timeLabel=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
 const selectedDef=farm.catalog.find(d=>d.id===item),name=(id:string)=>{const d=farm.catalog.find(d=>d.id===id);return d?(de?d.de:d.en):id;};
 const hasSide=labOpen&&!detached;
 const areaName=map?(de?map.de:map.en):'Willowbrook Valley';
 const mapArt=map&&<svg className="valley-mini-map" viewBox={`0 0 ${map.width} ${map.height}`} role="img" aria-label={tr('Area overview with exits and your position','Gebietsübersicht mit Ausgängen und deiner Position')}>
 {miniPaths.map(([t,d])=><path key={t} d={d} fill={t==='m'?'#749a55':t==='c'?'#a7a798':t==='a'?'#d0bc8d':t==='h'?'#926744':t==='k'?'#a6aaa1':t==='w'?'#477e85':t==='p'?'#b8a077':t==='b'||t==='s'?'#5e5547':t==='f'?'#bd9b70':'#6d8957'}/>)}
 {(map.landmarks??[]).map(l=><g key={l.id} data-valley-landmark={l.id}><circle cx={l.x+.5} cy={l.z+.5} r={.37} fill="#e6b987" stroke="#5d4637" strokeWidth={.12}/><title>{l[language]}</title></g>)}
 {map.portals.map(p=><rect data-valley-portal={p.id} key={p.id} x={p.x} y={p.z} width={1} height={1} fill={minute>=p.opens&&minute<p.closes?'#f4d18c':'#bc7771'}><title>{de?p.de:p.en}</title></rect>)}
 {mapActors.filter(a=>a.area===area).map(a=><circle key={a.id} data-valley-quest-available={!!a.questAvailable} data-valley-actor={a.id} cx={a.x+.5} cy={a.z+.5} r={.4} fill={a.questAvailable?'#f6cf67':'#e0ad91'}><title>{a.name[language]}</title></circle>)}
 <circle data-valley-position cx={mapTile.x+.5} cy={mapTile.z+.5} r={.65} fill="#f3f5e1" stroke="#1b3127" strokeWidth={.2}/></svg>;
 const [toast,setToast]=useState('');
 useEffect(()=>{if(!notice||notice===message('loaded')||notice===message('ok')){setToast('');return;}setToast(notice);const timer=window.setTimeout(()=>setToast(''),2400);return()=>window.clearTimeout(timer);},[notice,lastAction]);
 const meter=(label:string,value:number,health=false)=><div className={'valley-energy'+(health?' valley-health':'')}><span>{label} <b>{value}/100</b></span><div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><i style={{width:value+'%'}} data-low={value<20}/></div></div>;
 return <section className={"valley-screen valley-living valley-visual"+(motionEnabled?"":" valley-no-motion")} aria-label="Willowbrook Valley" data-valley-front={front?front.field.x+':'+front.field.z:''} data-valley-front-kind={front?.kind??''} data-valley-placements={lab.workspace.placements.length} data-valley-edit-mode={labOpen?(removing?'delete':placing?'place':'play'):'closed'} data-valley-saving={farm.pending} data-valley-profile-active={profile.slot} data-valley-last-action={lastAction} data-valley-action-count={actionCount}>
  <div className={'valley-play'+(hasSide?' valley-lab-open':' valley-full-world')}>
   <div className="valley-game-stage">
    {state&&<><div className="valley-map-routes" data-valley-area={area}><strong>{areaName}</strong>{mapArt}<button className="valley-map-expand" onClick={()=>{keys.current.clear();setMapOpen(true);}} disabled={labOpen||!!dialogue||pause||inventoryOpen||sleepOpen||mapOpen||sceneRunning}>{tr('Map','Karte')} · M</button></div>
    <div className="valley-status-hud" data-valley-day={day} data-valley-minute={minute}><div className="valley-status-row"><strong><ValleyUiIcon name={rain?'rain':hour>=6&&hour<19?'sun':'moon'}/> {tr('Day','Tag')} {day}</strong><strong>{timeLabel}</strong></div><div className="valley-status-row"><strong className="valley-wallet" data-valley-coins={state.coins}><ValleyUiIcon name="gold"/> <ValleyCoinCounter value={state.coins} language={language} motion={motionEnabled}/></strong><button className="valley-escape-key" onClick={()=>{keys.current.clear();setPause(true);}} disabled={labOpen||!!dialogue||inventoryOpen||mapOpen||sleepOpen||sceneRunning}>Esc</button></div>{meter(tr('Energy','Energie'),energy)}{meter('HP',hp,true)}</div></>}
    {arrival>0&&motionEnabled&&<div key={arrival} className="valley-area-arrival" aria-hidden="true"><span>{areaName}</span></div>}
    {front&&front.kind!=='field'&&state&&!inventoryOpen&&(!labOpen||!placing&&!removing)&&!dialogue&&!pause&&!mapOpen&&!sleepOpen&&!sceneRunning&&<div className="valley-portal-prompt"><button data-valley-interact onClick={interact} disabled={!!farm.error}><ValleyUiIcon name="key-e"/> {front.kind==='actor'?tr('Talk to','Reden mit')+' '+front.actor.name[language]:front.kind==='portal'?(minute>=front.portal.opens&&minute<front.portal.closes?front.portal[language]:tr('Closed','Geschlossen')):front.kind==='chest'?tr('Open chest','Truhe öffnen'):front.kind==='bed'?tr('Sleep','Schlafen'):front.commerce==='shop'?tr('Trade','Handeln'):tr('Shipping bin','Verkaufskiste')}</button></div>}
    <div className="valley-viewport"><canvas ref={canvas} tabIndex={0} aria-label={tr('Farm: WASD to walk, click or press E to interact with the marked tile.','Farm: WASD zum Laufen, Klick oder E zum Interagieren mit dem markierten Feld.')} onPointerDown={clickBed} onPointerMove={hoverWorld} onPointerLeave={()=>setSelected(null)} onContextMenu={rightClickWorld} onDragOver={dragOver} onDragLeave={()=>{setDropTile(null);setSelected(null);}} onDrop={dropAsset} className={dropTile?'valley-drop-active':undefined}/></div>
    {!state&&<div className="valley-game-message" role="status"><h2>{tr('Your farm','Deine Farm')}</h2><p>{farm.error?message(farm.error):tr('Loading saved farm…','Spielstand wird geladen…')}</p>{farm.error&&<><button onClick={farm.reload}>{tr('Retry','Erneut versuchen')}</button><button onClick={onBack}>{tr('Main menu','Hauptmenü')}</button></>}</div>}
    {state&&!labOpen&&!dialogue&&!pause&&!mapOpen&&!sleepOpen&&!sceneRunning&&<div className="valley-game-hud">
      <InventorySlots hotbar items={inventory} capacity={10} catalog={farm.catalog} language={language} workspace={lab.workspace} selected={item} fixed selectedSlot={selectedSlot} onSelect={(_,i)=>setSelectedSlot(i)}/>

    </div>}
    {state&&farm.error&&<div className="valley-game-message"><p>{message(farm.error)}</p><button onClick={farm.reload}>{tr('Reload saved farm','Gespeicherte Farm neu laden')}</button></div>}
    {toast&&!inventoryOpen&&!labOpen&&!dialogue&&!pause&&!mapOpen&&!sleepOpen&&!feedback&&<div className="valley-toast" role="status">{toast}</div>}
    {detached&&<div className="valley-detached-overlay"><button onClick={dockEditor}>{tr('Dock editor','Editor andocken')}</button></div>}
    {feedback&&!labOpen&&<div key={feedback.key} className="valley-action-feedback" role="status">{feedback.gains.map(g=><span key={g.id}><ItemIcon id={g.id} workspace={lab.workspace}/> +{g.count} {name(g.id)}</span>)}{feedback.coins!==0&&<span><ValleyUiIcon name="gold"/> {feedback.coins>0?'+':'−'}{valleyCoins(Math.abs(feedback.coins),language)}</span>}{!feedback.gains.length&&!feedback.coins&&<span>{message(feedback.code)}</span>}</div>}
    {scene.run&&<ValleyCutscenePlayback run={scene.run} shade={scene.shade} language={language} onNext={scene.advance} onStop={scene.stop}/>}
    {pause&&<div className="valley-modal-shade"><div className="valley-menu-card valley-pause-card" role="dialog" aria-modal="true" data-valley-pause><h2>{tr('Paused','Pausiert')}</h2><small>{tr('Profile','Profil')} {profile.slot} · {areaName}</small>{settings?<><ValleySettings language={language} prefs={prefs} setPrefs={setPrefs}/><button onClick={()=>setSettings(false)}>{tr('Back','Zurück')}</button></>:<><button data-valley-resume onClick={()=>setPause(false)}>{tr('Resume','Fortsetzen')} · Esc</button><button onClick={()=>{setPause(false);setInventoryOpen(true);}}>{tr('Inventory','Inventar')} · Tab</button><button onClick={()=>{setPause(false);setMapOpen(true);}}>{tr('Map','Karte')} · M</button><button data-valley-lab-toggle onClick={toggleLab}>Asset Lab · G</button><button onClick={()=>setSettings(true)}>{tr('Settings','Einstellungen')}</button><button data-valley-back disabled={farm.pending} onClick={back}>{tr('Save & main menu','Speichern & Hauptmenü')}</button></>}{farm.error&&<p>{message(farm.error)}</p>}</div></div>}
    {mapOpen&&<div className="valley-modal-shade valley-map-full" data-valley-full-map role="dialog" aria-modal="true"><div className="valley-map-full-card"><div className="valley-map-heading"><h2>{areaName}</h2><button onClick={()=>setMapOpen(false)}>{tr('Close','Schließen')} · M / Esc</button></div>{mapArt}<div className="valley-landmark-legend"><small>{tr('White: you · Gold: exits · Blue: water · Amber: landmarks','Weiß: Du · Gold: Ausgänge · Blau: Wasser · Bernstein: Schauplätze')}</small>{(map?.landmarks??[]).length>0&&<div>{map?.landmarks?.map(l=><span key={l.id}>◆ {l[language]}</span>)}</div>}</div></div></div>}
    {sleepOpen&&<div className="valley-modal-shade"><div className="valley-menu-card" role="dialog" aria-modal="true" data-valley-sleep><h2>{tr('Go to sleep?','Schlafen gehen?')}</h2><p>{tr('Wake up at 08:00 with full energy and health.','Um 08:00 mit voller Energie und Gesundheit aufwachen.')}</p><button data-valley-sleep-confirm disabled={farm.pending} onClick={()=>send({action:'sleep'})}>{tr('Sleep','Schlafen')}</button><button onClick={()=>setSleepOpen(false)}>{tr('Cancel','Abbrechen')}</button>{notice&&<small>{notice}</small>}</div></div>}
    {dialogue&&<ValleyDialoguePanel dialogue={dialogue} language={language} motion={motionEnabled} workspace={lab.workspace} pending={farm.pending} error={farm.error?message(farm.error):''} notice={notice===message('dialogue-open')||notice===message('loaded')?'':notice} onAction={dialogueAction} onReload={farm.reload} onBack={back}/>}
    <ValleyDialogPresence open={!!state&&inventoryOpen&&!labOpen&&!dialogue&&!pause&&!mapOpen&&!sleepOpen} motion={motionEnabled}>
    {state&&trade&&inventoryOpen&&!labOpen&&<ValleyCommerce key={trade} kind={trade} state={state} catalog={farm.catalog} workspace={lab.workspace} language={language} pending={farm.pending||!!farm.error} notice={notice} send={send} motionEnabled={motionEnabled} onClose={closeTrade}/>}
    {state&&inventoryOpen&&!trade&&!labOpen&&<div className="valley-inventory-overlay" role="dialog" aria-modal="true" aria-label={tr('Inventory and crafting','Inventar und Herstellung')}>
      <div className="valley-inventory-head"><div><h2>{tr('Backpack','Rucksack')}</h2><small>{inventory.length}/{capacity} {tr('slots','Plätze')} · {tr('Drag to arrange · Alt+arrows','Ziehen zum Sortieren · Alt+Pfeiltasten')}</small></div><button data-valley-inventory-close onClick={()=>{setInventoryOpen(false);setChestTile(null);}}>{tr('Close (Esc)','Schließen (Esc)')}</button></div>
      <div className="valley-inventory-body">
       <div><InventorySlots items={inventory} capacity={capacity} catalog={farm.catalog} language={language} workspace={lab.workspace} selected={item} fixed selectedSlot={selectedSlot} disabled={!!farm.error} onSelect={(_,i)=>setSelectedSlot(i)} onMove={moveSlot} onQuickTransfer={currentChest?s=>{if(farm.catalog.find(d=>d.id===s.id)?.maxStack!==1)send({action:"deposit",x:currentChest.x,z:currentChest.z,item:s.id,count:s.count,slot:s.slot});}:undefined}/>
        <div className="valley-inventory-selected">{selectedStack&&<ItemIcon id={item} workspace={lab.workspace}/>}<strong>{selectedStack?name(item):tr('Empty slot','Leerer Slot')}</strong>{selectedStack&&<span>×{selectedStack.count}</span>}{!!selectedDef?.sellPrice&&<small>{tr('Sale value','Verkaufswert')}: {valleyCoins(selectedDef.sellPrice,language)}</small>}{!!selectedDef?.growthDays&&item.startsWith('seed-')&&<small>{selectedDef.growthDays} {tr('watered days','Gießtage')}</small>}</div>
        <div className="valley-inventory-actions"><button disabled={!!farm.error} onClick={()=>send({action:'sort'})}>{tr('Sort','Sortieren')}</button><button disabled={!selectedDef?.energy} onClick={()=>send({action:'eat',item,slot:selectedStack?.slot})}>{tr('Eat','Essen')}</button>{currentChest&&<button disabled={!selectedDef||selectedDef.maxStack===1} onClick={()=>send({action:'deposit',x:currentChest.x,z:currentChest.z,item,count:selectedStack?.count??1,slot:selectedStack?.slot})}>{tr('Deposit stack','Stapel einlagern')}</button>}</div>
       </div>
       {currentChest?<div className="valley-inventory-storage"><h3>{tr('Chest','Truhe')} · {currentChest.items.length}/24</h3><p>{tr('Click to withdraw. Shift-click or right-click a backpack item to deposit.','Klick zum Entnehmen. Umschalt- oder Rechtsklick im Rucksack zum Einlagern.')}</p><InventorySlots items={currentChest.items} capacity={24} catalog={farm.catalog} language={language} workspace={lab.workspace} selected="" disabled={!!farm.error} onSelect={s=>{if(s)send({action:'withdraw',x:currentChest.x,z:currentChest.z,item:s.id,count:s.count});}}/><button disabled={currentChest.items.length>0} onClick={()=>send({action:'pack-chest',x:currentChest.x,z:currentChest.z})}>{tr('Pick up empty chest','Leere Truhe aufnehmen')}</button></div>:<div className="valley-inventory-storage"><h3>{tr('Workshop','Werkstatt')}</h3><button disabled={!!farm.error} onClick={()=>send({action:'craft',item:'chest'})}>{tr('Craft chest · 8 wood','Truhe bauen · 8 Holz')}</button><label>{tr('Seed exchange','Saatgut-Tausch')}<select value={craftSeed} onChange={e=>setCraftSeed(e.target.value)}>{farm.catalog.filter(d=>d.id.startsWith('seed-')).map(d=><option key={d.id} value={d.id}>{de?d.de:d.en}</option>)}</select></label><button disabled={!!farm.error} onClick={()=>send({action:'craft',item:craftSeed})}>{tr('3 seeds · 2 wood','3 Samen · 2 Holz')}</button><h3>{tr('Backpack upgrade','Rucksackausbau')}</h3><button disabled={capacity>=48} onClick={()=>send({action:'upgrade'})}>{capacity>=48?tr('Fully upgraded','Vollständig ausgebaut'):(capacity+12)+' '+tr('slots','Plätze')+' · '+(capacity)+' '+tr('wood','Holz')+' + '+(capacity/2)+' '+tr('stone','Stein')}</button></div>}
      </div>
      <p role="status">{notice}</p>
    </div>}
    </ValleyDialogPresence>
   </div>
   {hasSide&&<aside className="valley-panel"><div ref={dock} className="valley-dock"/></aside>}
  </div>
  {labOpen&&createPortal(<><div className="valley-window-toolbar"><button data-valley-lab-close onClick={toggleLab}>{tr('Close editor','Editor schließen')} · G</button><button type="button" disabled={opening} onClick={detached?dockEditor:detachEditor}>{detached?tr('Dock in game','Im Spiel andocken'):opening?tr('Opening…','Öffne…'):tr('Separate window ↗','Separates Fenster ↗')}</button></div><details className="valley-preview-controls"><summary>{tr('World preview','Weltvorschau')}</summary><div className="valley-preview-fields"><label className="valley-lab-check"><input type="checkbox" checked={previewEnabled} onChange={e=>setPreviewEnabled(e.target.checked)}/>{tr('Preview atmosphere only','Nur Atmosphärenvorschau')}</label><label>{tr('Preview hour','Vorschau-Stunde')}<input type="range" min="0" max="23" value={previewHour} disabled={!previewEnabled} onChange={e=>setPreviewHour(Number(e.target.value))}/></label><button disabled={!previewEnabled} aria-pressed={previewRain} onClick={()=>setPreviewRain(v=>!v)}>{tr('Preview rain','Regen-Vorschau')}</button><label>{tr('Camera zoom','Kamera-Zoom')}<input type="range" min="2" max="5" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><button aria-pressed={follow} onClick={()=>setFollow(v=>!v)}>{follow?tr('Camera follows','Kamera folgt'):tr('Free camera','Freie Kamera')}</button></div></details><ValleyAssetLab area={area} tile={mapTile} previewScene={previewScene} scenePlaying={sceneRunning} language={language} workspace={lab.workspace} approved={lab.approved} undo={lab.undo} redo={lab.redo} canUndo={lab.canUndo} canRedo={lab.canRedo} motionEnabled={motionEnabled} detached={detached} change={lab.change} status={lab.status} setStatus={lab.setStatus} reset={lab.reset} restoreAsset={lab.restoreAsset} selected={assetId} setSelected={setAssetId} clearWorldMarker={()=>{setDropTile(null);setSelected(null);}} placing={placing} setPlacing={v=>{setSelected(null);setDropTile(null);setPlacing(v);if(v)setRemoving(false);}} removing={removing} setRemoving={v=>{setSelected(null);setDropTile(null);setRemoving(v);if(v)setPlacing(false);}} showCollision={showCollision} setShowCollision={setShowCollision} ready={lab.ready}/></>,portal)}

 </section>;
}
