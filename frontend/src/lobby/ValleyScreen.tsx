import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {drawValley,initialPlots,cameraOrigin,walkable,worldCollisions,nearestWalkable,SIZE,TILE,type WorldResource,type WorldChest} from './valleyWorld';
import {ValleyAssetLab,useValleyWorkspace} from './ValleyAssetLab';
import {place} from './valleyAssets';
import {useValleyFarm,type FarmIntent,type FarmState} from './valleyFarmBridge';
import {InventorySlots,ItemIcon} from './ValleyInventory';
import './valley.css';

export function valleyLobbyMode(language:'de'|'en'){
 return {id:'midnight-valley',title:'Midnight Valley',category:language==='de'?'Cozy Farming':'Cozy farming',description:language==='de'?'Deine Farm, dein Rhythmus. Anbauen, sammeln, gestalten und entspannen.':'Your farm, your rhythm. Grow, gather, create and relax.',enabled:true,secondary:false};
}
export function ValleyTileArt(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const c=ref.current?.getContext('2d');if(!c)return;
  drawValley(c,224,126,{x:9,z:7.8,hour:15,time:0,rain:false,motion:false,plots:initialPlots(),player:{x:7.5,z:9,moving:false,direction:Math.PI/2},selected:null});
 },[]);
 return <canvas ref={ref} width={224} height={126} className="valley-tile-art" aria-hidden="true"/>;
}
const emptyResources:WorldResource[]=[];const emptyChests:WorldChest[]=[];
export function ValleyScreen({language,motionEnabled,onBack}:{language:'de'|'en';motionEnabled:boolean;onBack:()=>void}){
 const de=language==='de',canvas=useRef<HTMLCanvasElement>(null);
 const tr=(en:string,ger:string)=>de?ger:en;
 const [selectedItem,setSelectedItem]=useState('hoe'),[inventoryOpen,setInventoryOpen]=useState(false),[chestTile,setChestTile]=useState<{x:number;z:number}|null>(null);
 const [previewHour,setPreviewHour]=useState(12),[previewRain,setPreviewRain]=useState(false),[previewEnabled,setPreviewEnabled]=useState(false);
 const player=useRef({x:6.5,z:8.5,moving:false,direction:Math.PI/2}),camera=useRef({x:9,z:9}),keys=useRef(new Set<string>());
 const fx=useRef<{x:number;z:number;until:number;kind:string;item?:string}|undefined>(undefined),leaving=useRef(false);
 const [notice,setNotice]=useState('');
 const messages:Record<string,[string,string]>={loaded:['Farm loaded.','Farm geladen.'],ok:['Saved.','Gespeichert.'],rest:['Rested. +25 energy.','Ausgeruht. Bis zu 25 Energie.'],sleep:['A new morning. Energy restored.','Ein neuer Morgen. Energie aufgefüllt.'],eat:['Energy restored.','Energie aufgefüllt.'],craft:['Crafted.','Hergestellt.'],upgrade:['Backpack expanded!','Rucksack erweitert!'],transfer:['Items moved.','Gegenstände verschoben.'],tilled:['Soil prepared.','Boden umgegraben.'],cleared:['Soil restored.','Boden wiederhergestellt.'],planted:['Seed planted.','Saat gepflanzt.'],watered:['Watered.','Gegossen.'],harvest:['Harvest collected.','Ernte eingesammelt.'],placed:['Chest placed.','Truhe platziert.'],hit:['Keep going!','Weiter so!'],collected:['Resource collected.','Ressource gesammelt.'],energy:['Not enough energy. Eat or rest.','Zu wenig Energie. Iss etwas oder ruhe dich aus.'],reach:['Move closer.','Geh näher heran.'],full:['Not enough inventory space.','Nicht genug Inventarplatz.'],missing:['Missing item.','Gegenstand fehlt.'],materials:['Not enough materials.','Nicht genug Materialien.'],tool:['Use the matching tool.','Wähle das passende Werkzeug.'],home:['Rest at the farmhouse to sleep.','Zum Schlafen geh zum Farmhaus.'],target:['Nothing to do here with this item.','Hier kannst du diesen Gegenstand nicht verwenden.'],max:['Backpack fully upgraded.','Rucksack vollständig ausgebaut.'],chest:['Open the chest with a click.','Öffne die Truhe per Klick.'],stale:['State refreshed. Try again.','Spielstand aktualisiert. Versuche es erneut.'],'save-error':['Could not save. No action was committed.','Speichern fehlgeschlagen. Die Aktion wurde nicht übernommen.'],'load-error':['Farm could not be loaded. Existing save is protected.','Farm konnte nicht geladen werden. Der bestehende Spielstand bleibt geschützt.'],timeout:['Connection interrupted. Reload the farm.','Verbindung unterbrochen. Lade die Farm neu.'],'native-only':['Use the installed Windows build for persistent gameplay.','Für den persistenten Spielmodus wird der Windows-Build benötigt.'],'not-empty':['Empty the chest first.','Leere zuerst die Truhe.'],packed:['Chest picked up.','Truhe aufgenommen.'],invalid:['Invalid action.','Ungültige Aktion.']};
 const message=(code:string)=>messages[code]?.[de?1:0]??code;
 const farm=useValleyFarm((state:FarmState)=>{player.current={x:state.x,z:state.z,direction:state.direction,moving:false};camera.current={x:state.x,z:state.z};setNotice(message('loaded'));},(reply,intent)=>{
  if(intent.action!=='tick'||!reply.success&&reply.code!=='clock')setNotice(message(reply.code));
  if(reply.success&&intent.action==='use'&&intent.x!==undefined&&intent.z!==undefined)fx.current={x:intent.x,z:intent.z,until:performance.now()/1000+.6,kind:reply.code,item:intent.item};
  if(reply.success&&intent.action==='pack-chest'){setChestTile(null);}
  if(intent.action==='checkpoint'&&leaving.current){leaving.current=false;if(reply.success)onBack();}
 });
 const state=farm.state,plots=state?.plots??[],resources=state?.objects??emptyResources,chests=state?.chests??emptyChests;
 const day=state?.day??1,minute=state?.minute??480,harvest=state?.harvest??0,energy=state?.energy??100;
 const inventory=state?.inventory??[],capacity=state?.capacity??12;
 const selectedStack=inventory.find(s=>s.id===selectedItem)??inventory[0],item=selectedStack?.id??'hand';
 const currentChest=chestTile?state?.chests.find(c=>c.x===chestTile.x&&c.z===chestTile.z):undefined;
 const [craftSeed,setCraftSeed]=useState('seed-carrot');
 const [zoom,setZoom]=useState(3),[follow,setFollow]=useState(true),[selected,setSelected]=useState<{x:number;z:number}|null>(null);
 const lab=useValleyWorkspace();
 const [showCollision,setShowCollision]=useState(false);
 const collisionRects=useMemo(()=>worldCollisions(lab.workspace,plots,resources,chests),[lab.workspace,plots,resources,chests]);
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
     doc.documentElement.lang=language;doc.title='Midnight Valley · Asset Lab';
     doc.body.className='valley-screen valley-popout';doc.body.appendChild(portal);
     attached=true;setDetached(true);setOpening(false);lab.setStatus('');
    }
    if(!attached&&++attempts>100){dockEditor();lab.setStatus(de?'Fenster konnte nicht geöffnet werden.':'Window could not be opened.');}
   }catch{if(++attempts>100){dockEditor();lab.setStatus(de?'Fenster nicht erreichbar.':'Window unavailable.');}}
  },100);
 }
 useEffect(()=>{if(labOpen&&dock.current&&!detached)dock.current.appendChild(portal);},[labOpen,detached,portal]);
 useEffect(()=>()=>{clearPopupTimer();try{popup.current?.close();}catch{/* Closed. */}portal.remove();},[portal]);
 const toggleLab=()=>{if(labOpen)dockEditor();setLabOpen(o=>!o);setPlacing(false);setRemoving(false);setPreviewEnabled(false);setInventoryOpen(false);setChestTile(null);keys.current.clear();};
 const rendered=useRef<{origin:[number,number];w:number;h:number}|null>(null);
 const hour=labOpen&&previewEnabled?previewHour:minute/60,rain=labOpen&&previewEnabled?previewRain:!!state?.rain;
 const view=useRef({plots,hour,rain,zoom,follow,selected,motionEnabled,workspace:lab.workspace,collisionRects,showCollision:labOpen&&showCollision,resources,chests,paused:inventoryOpen||!state||leaving.current});view.current={plots,hour,rain,zoom,follow,selected,motionEnabled,workspace:lab.workspace,collisionRects,showCollision:labOpen&&showCollision,resources,chests,paused:inventoryOpen||!state};
 useEffect(()=>{const p=player.current;if(!walkable(p.x,p.z,collisionRects)){const safe=nearestWalkable(p.x,p.z,collisionRects);if(safe){[p.x,p.z]=safe;}else setNotice(de?'Keine freie Fläche mehr. Bitte Kollisionen korrigieren.':'No walkable area. Adjust collision shapes.');}},[collisionRects,de]);
 function send(intent:FarmIntent){if(!farm.send(intent,player.current)){setNotice(tr('Wait for the current action or reload the farm.','Warte auf die aktuelle Aktion oder lade die Farm neu.'));return false;}return true;}
 function back(){if(!state||farm.error){onBack();return;}if(farm.pending)return;keys.current.clear();leaving.current=true;if(!send({action:'checkpoint'}))leaving.current=false;}
 const controls=useRef({inventory,labOpen,inventoryOpen,setSelectedItem,setInventoryOpen,setChestTile});controls.current={inventory,labOpen,inventoryOpen,setSelectedItem,setInventoryOpen,setChestTile};
 useEffect(()=>{const timer=window.setInterval(()=>{if(!labOpen&&!inventoryOpen&&!document.hidden&&!leaving.current)farm.send({action:'tick'},player.current);},10000);return()=>window.clearInterval(timer);},[labOpen,inventoryOpen]);
 useEffect(()=>{if(inventoryOpen)keys.current.clear();},[inventoryOpen]);
 useEffect(()=>{
  const el=canvas.current;if(!el)return;const ctx=el.getContext('2d');if(!ctx)return;
  let raf=0,last=0;
  const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if((e.target as HTMLElement|null)?.closest('input,select,textarea,[contenteditable=true]'))return;const ctl=controls.current;
   if(k==='escape'&&ctl.inventoryOpen){ctl.setInventoryOpen(false);ctl.setChestTile(null);return;}
   if(!ctl.labOpen&&k==='i'&&!e.repeat){ctl.setInventoryOpen(v=>!v);ctl.setChestTile(null);e.preventDefault();return;}
   if(!ctl.labOpen&&/^[0-9]$/.test(k)){const slot=ctl.inventory[(Number(k)+9)%10];if(slot)ctl.setSelectedItem(slot.id);e.preventDefault();return;}
   if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();if(!ctl.inventoryOpen)keys.current.add(k);}};
  const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase());
  const blur=()=>keys.current.clear();
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  const frame=(now:number)=>{
   const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
   const s=view.current,p=player.current,k=keys.current,cam=camera.current;
   const sx=Number(k.has('d'))-Number(k.has('a')),sy=Number(k.has('s'))-Number(k.has('w'));
   const norm=Math.max(1,Math.hypot(sx,sy)),dx=sx/norm*dt*2.7,dz=sy/norm*dt*2.7;
   const oldX=p.x,oldZ=p.z;if(!s.paused&&(sx||sy)){p.direction=Math.atan2(sy,sx);if(walkable(p.x+dx,p.z,s.collisionRects))p.x+=dx;if(walkable(p.x,p.z+dz,s.collisionRects))p.z+=dz;}p.moving=p.x!==oldX||p.z!==oldZ;
   if(s.follow){cam.x+=(p.x-cam.x)*Math.min(1,dt*4);cam.z+=(p.z-cam.z)*Math.min(1,dt*4);}
   else{const ax=Number(k.has('arrowright'))-Number(k.has('arrowleft')),ay=Number(k.has('arrowdown'))-Number(k.has('arrowup'));cam.x=Math.max(0,Math.min(SIZE,cam.x+ax*dt*3));cam.z=Math.max(0,Math.min(SIZE,cam.z+ay*dt*3));}
   const bounds=el.parentElement!.getBoundingClientRect();
   const w=Math.max(1,Math.floor(bounds.width/s.zoom)),h=Math.max(1,Math.floor(bounds.height/s.zoom));
   if(el.width!==w||el.height!==h||el.style.width!==w*s.zoom+'px'){el.width=w;el.height=h;el.style.width=w*s.zoom+'px';el.style.height=h*s.zoom+'px';}
   const origin=cameraOrigin(cam.x,cam.z,w,h);
   drawValley(ctx,w,h,{x:cam.x,z:cam.z,hour:s.hour,time:now/1000,rain:s.rain,motion:s.motionEnabled,plots:s.plots,player:p,selected:s.selected,workspace:s.workspace,collisionOverlay:s.showCollision?s.collisionRects:undefined,resources:s.resources,chests:s.chests,effect:fx.current});
   rendered.current={origin,w,h};
   raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);keys.current.clear();};
 },[]);
 function clickBed(e:React.PointerEvent<HTMLCanvasElement>){
  const rect=e.currentTarget.getBoundingClientRect(),frame=rendered.current;
  if(!frame||rect.width<=0||rect.height<=0)return;
  const px=(e.clientX-rect.left)*frame.w/rect.width,py=(e.clientY-rect.top)*frame.h/rect.height;
  const x=Math.floor((px+frame.origin[0])/TILE),z=Math.floor((py+frame.origin[1])/TILE);
  if(x<0||z<0||x>=SIZE||z>=SIZE)return;
  if(labOpen&&(placing||removing)){lab.change(w=>place(w,removing?null:assetId,x,z));e.currentTarget.focus();return;}
  if(labOpen||inventoryOpen||!state||farm.pending||farm.error)return;
  setSelected({x,z});
  if(Math.hypot(player.current.x-x-.5,player.current.z-z-.5)>2.25){setNotice(message('reach'));return;}
  const chest=state.chests.find(c=>c.x===x&&c.z===z);
  if(chest){setChestTile({x,z});setInventoryOpen(true);return;}
  if(lab.workspace.placements.some(p=>p.x===x&&p.y===z)){setNotice(tr('This tile has a developer decoration.','Dieses Feld enthält eine Entwickler-Dekoration.'));return;}
  if(Math.hypot(x+.5-player.current.x,z+.5-player.current.z)>.1)player.current.direction=Math.atan2(z+.5-player.current.z,x+.5-player.current.x);
  send({action:'use',x,z,item});e.currentTarget.focus();
 }
 const timeLabel=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
 const selectedDef=farm.catalog.find(d=>d.id===item),name=(id:string)=>{const d=farm.catalog.find(d=>d.id===id);return d?(de?d.de:d.en):id;};
 const hasSide=labOpen&&!detached;
 return <section className="valley-screen valley-living" aria-label="Midnight Valley">
  <header className="valley-header">
   <button data-valley-back onClick={back} disabled={farm.pending&&!!state}>‹ {tr('Lobby','Lobby')}</button>
   <div><small>LIVING FARM · 0.4</small><h1>Midnight Valley</h1></div>
   <div className="valley-header-actions"><button data-valley-inventory-toggle onClick={()=>{setInventoryOpen(v=>!v);setChestTile(null);}} disabled={!state||labOpen}>{tr('Inventory','Inventar')} (I)</button><button type="button" data-valley-lab-toggle aria-pressed={labOpen} onClick={toggleLab}>⚙ Asset Lab</button></div>
   <div className="valley-day" data-valley-day={day} data-valley-minute={minute}><strong>{rain?'☂':hour>=6&&hour<19?'☀':'☾'} {tr('Day','Tag')} {day} · {timeLabel}</strong><small>{tr('Harvest','Ernte')}: {harvest}</small></div>
  </header>
  <div className={'valley-play'+(hasSide?' valley-lab-open':' valley-full-world')}>
   <div className="valley-game-stage">
    <div className="valley-viewport"><canvas ref={canvas} tabIndex={0} aria-label={tr('Farm: WASD to walk, click nearby tile to interact.','Farm: WASD zum Laufen, nahes Feld zum Interagieren anklicken.')} onPointerDown={clickBed}/></div>
    {!state&&<div className="valley-game-message" role="status"><h2>{tr('Your farm','Deine Farm')}</h2><p>{farm.error?message(farm.error):tr('Loading saved farm…','Spielstand wird geladen…')}</p>{farm.error&&<button onClick={farm.reload}>{tr('Retry','Erneut versuchen')}</button>}</div>}
    {state&&!labOpen&&<div className="valley-game-hud">
      <div className="valley-hud-info"><div className="valley-energy"><span>{tr('Energy','Energie')} · {energy}/100</span><div role="meter" aria-label={tr('Energy','Energie')} aria-valuenow={energy} aria-valuemin={0} aria-valuemax={100}><i style={{width:energy+'%',background:energy<20?'#df8661':'#92b86f'}}/></div></div><div className="valley-hud-actions"><button data-valley-rest disabled={farm.pending||!!farm.error} onClick={()=>send({action:'rest'})}>{tr('Rest +25','Ausruhen +25')}</button><button disabled={farm.pending||!!farm.error} onClick={()=>send({action:'sleep'})}>{tr('Sleep','Schlafen')}</button><button disabled={farm.pending||!!farm.error||!selectedDef?.energy} onClick={()=>send({action:'eat',item})}>{tr('Eat','Essen')}</button></div></div>
      <InventorySlots hotbar items={inventory} capacity={10} catalog={farm.catalog} language={language} workspace={lab.workspace} selected={item} onSelect={s=>setSelectedItem(s.id)}/>
      <div className="valley-hud-selection"><span>{name(item)} · {inventory.length}/{capacity} {tr('slots','Plätze')}</span><span>{farm.pending?tr('Saving…','Speichere…'):tr('1–0 select · I inventory','1–0 wählen · I Inventar')}</span></div>
    </div>}
    {state&&farm.error&&<div className="valley-game-message"><p>{message(farm.error)}</p><button onClick={farm.reload}>{tr('Reload saved farm','Gespeicherte Farm neu laden')}</button></div>}
    {detached&&<div className="valley-detached-overlay"><button onClick={dockEditor}>{tr('Dock editor','Editor andocken')}</button></div>}
    {state&&inventoryOpen&&!labOpen&&<div className="valley-inventory-overlay" role="dialog" aria-modal="true" aria-label={tr('Inventory and crafting','Inventar und Herstellung')}>
      <div className="valley-inventory-head"><div><h2>{tr('Backpack','Rucksack')}</h2><small>{inventory.length}/{capacity} {tr('slots','Plätze')}</small></div><button data-valley-inventory-close onClick={()=>{setInventoryOpen(false);setChestTile(null);}}>{tr('Close (Esc)','Schließen (Esc)')}</button></div>
      <div className="valley-inventory-body">
       <div><InventorySlots items={inventory} capacity={capacity} catalog={farm.catalog} language={language} workspace={lab.workspace} selected={item} onSelect={s=>setSelectedItem(s.id)}/>
        <div className="valley-inventory-selected"><ItemIcon id={item} workspace={lab.workspace}/><strong>{name(item)}</strong><span>×{selectedStack?.count??0}</span></div>
        <div className="valley-inventory-actions"><button disabled={farm.pending} onClick={()=>send({action:'sort'})}>{tr('Sort','Sortieren')}</button><button disabled={farm.pending||!selectedDef?.energy} onClick={()=>send({action:'eat',item})}>{tr('Eat','Essen')}</button>{currentChest&&<button disabled={farm.pending||!selectedDef||selectedDef.maxStack===1} onClick={()=>send({action:'deposit',x:currentChest.x,z:currentChest.z,item,count:selectedStack?.count??1})}>{tr('Deposit stack','Stapel einlagern')}</button>}</div>
       </div>
       {currentChest?<div className="valley-inventory-storage"><h3>{tr('Chest','Truhe')} · {currentChest.items.length}/24</h3><p>{tr('Click a stored stack to take it.','Klicke einen gelagerten Stapel zum Entnehmen.')}</p><InventorySlots items={currentChest.items} capacity={24} catalog={farm.catalog} language={language} workspace={lab.workspace} selected="" disabled={farm.pending} onSelect={s=>send({action:'withdraw',x:currentChest.x,z:currentChest.z,item:s.id,count:s.count})}/><button disabled={farm.pending||currentChest.items.length>0} onClick={()=>send({action:'pack-chest',x:currentChest.x,z:currentChest.z})}>{tr('Pick up empty chest','Leere Truhe aufnehmen')}</button></div>:<div className="valley-inventory-storage"><h3>{tr('Workshop','Werkstatt')}</h3><button disabled={farm.pending} onClick={()=>send({action:'craft',item:'chest'})}>{tr('Craft chest · 8 wood','Truhe bauen · 8 Holz')}</button><label>{tr('Seed exchange','Saatgut-Tausch')}<select value={craftSeed} onChange={e=>setCraftSeed(e.target.value)}>{farm.catalog.filter(d=>d.id.startsWith('seed-')).map(d=><option key={d.id} value={d.id}>{de?d.de:d.en}</option>)}</select></label><button disabled={farm.pending} onClick={()=>send({action:'craft',item:craftSeed})}>{tr('3 seeds · 2 wood','3 Samen · 2 Holz')}</button><h3>{tr('Backpack upgrade','Rucksackausbau')}</h3><button disabled={farm.pending||capacity>=48} onClick={()=>send({action:'upgrade'})}>{capacity>=48?tr('Fully upgraded','Vollständig ausgebaut'):(capacity+12)+' '+tr('slots','Plätze')+' · '+(capacity)+' '+tr('wood','Holz')+' + '+(capacity/2)+' '+tr('stone','Stein')}</button></div>}
      </div>
      <p role="status">{notice}</p>
    </div>}
   </div>
   {hasSide&&<aside className="valley-panel"><div ref={dock} className="valley-dock"/></aside>}
  </div>
  {labOpen&&createPortal(<><div className="valley-window-toolbar"><button type="button" disabled={opening} onClick={detached?dockEditor:detachEditor}>{detached?tr('Dock in game','Im Spiel andocken'):opening?tr('Opening…','Öffne…'):tr('Separate window ↗','Separates Fenster ↗')}</button></div><div className="valley-preview-controls"><label className="valley-lab-check"><input type="checkbox" checked={previewEnabled} onChange={e=>setPreviewEnabled(e.target.checked)}/>{tr('Preview atmosphere only','Nur Atmosphärenvorschau')}</label><label>{tr('Preview hour','Vorschau-Stunde')}<input type="range" min="0" max="23" value={previewHour} disabled={!previewEnabled} onChange={e=>setPreviewHour(Number(e.target.value))}/></label><button disabled={!previewEnabled} aria-pressed={previewRain} onClick={()=>setPreviewRain(v=>!v)}>{tr('Preview rain','Regen-Vorschau')}</button><label>{tr('Camera zoom','Kamera-Zoom')}<input type="range" min="2" max="5" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><button aria-pressed={follow} onClick={()=>setFollow(v=>!v)}>{follow?tr('Camera follows','Kamera folgt'):tr('Free camera','Freie Kamera')}</button></div><ValleyAssetLab language={language} workspace={lab.workspace} change={lab.change} status={lab.status} setStatus={lab.setStatus} reset={lab.reset} restoreAsset={lab.restoreAsset} selected={assetId} setSelected={setAssetId} placing={placing} setPlacing={setPlacing} removing={removing} setRemoving={setRemoving} showCollision={showCollision} setShowCollision={setShowCollision} ready={lab.ready}/></>,portal)}
  <footer className="valley-footer"><span>WASD · {tr('Walk','Laufen')}　{tr('Click nearby tile','Nahes Feld anklicken')}　I · {tr('Backpack','Rucksack')}</span><span role="status">{labOpen&&(placing||removing)?tr('Click a map tile to place/remove decoration.','Klicke auf ein Feld zum Platzieren/Entfernen.'):notice||tr('Your farm, your rhythm.','Deine Farm, dein Rhythmus.')}</span></footer>
 </section>;
}
