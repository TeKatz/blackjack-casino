import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {crops,cropNames,drawValley,initialPlots,nextDay,cameraOrigin,pickPlot,tendPlot,walkable,worldCollisions,nearestWalkable,type CropKind,type Plot} from './valleyWorld';
import {ValleyAssetLab,useValleyWorkspace} from './ValleyAssetLab';
import {place} from './valleyAssets';
import './valley.css';

export function valleyLobbyMode(language:'de'|'en'){
 return {id:'midnight-valley',title:'Midnight Valley',category:language==='de'?'Cozy Farming':'Cozy farming',description:language==='de'?'Deine kleine Farm. Säen, gießen und die Ruhe genießen. Pixel-Prototyp.':'Your little farm. Plant, water and enjoy the quiet. Pixel prototype.',enabled:true,secondary:false};
}
export function ValleyTileArt(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const c=ref.current?.getContext('2d');if(!c)return;
  drawValley(c,224,126,{x:9,z:7.8,hour:15,time:0,rain:false,motion:false,plots:initialPlots(),player:{x:7.5,z:9,moving:false,direction:Math.PI/2},selected:null});
 },[]);
 return <canvas ref={ref} width={224} height={126} className="valley-tile-art" aria-hidden="true"/>;
}
type Tool='seed'|'water'|'harvest';
export function ValleyScreen({language,motionEnabled,onBack}:{language:'de'|'en';motionEnabled:boolean;onBack:()=>void}){
 const de=language==='de',canvas=useRef<HTMLCanvasElement>(null);
 const [plots,setPlots]=useState(initialPlots),[tool,setTool]=useState<Tool>('water'),[kind,setKind]=useState<CropKind>('carrot');
 const [day,setDay]=useState(1),[hour,setHour]=useState(9),[rain,setRain]=useState(false),[harvest,setHarvest]=useState(0);
 const [zoom,setZoom]=useState(3),[follow,setFollow]=useState(true),[selected,setSelected]=useState<{x:number;z:number}|null>(null);
 const [notice,setNotice]=useState('');
 const lab=useValleyWorkspace();
 const [showCollision,setShowCollision]=useState(false);
 const collisionRects=useMemo(()=>worldCollisions(lab.workspace,plots),[lab.workspace,plots]);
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
 const toggleLab=()=>{if(labOpen)dockEditor();setLabOpen(o=>!o);setPlacing(false);setRemoving(false);};
 const player=useRef({x:6.5,z:8.5,moving:false,direction:Math.PI/2}),camera=useRef({x:9,z:9}),keys=useRef(new Set<string>());
 const rendered=useRef<{origin:[number,number];w:number;h:number}|null>(null);
 const view=useRef({plots,hour,rain,zoom,follow,selected,motionEnabled,workspace:lab.workspace,collisionRects,showCollision:labOpen&&showCollision});view.current={plots,hour,rain,zoom,follow,selected,motionEnabled,workspace:lab.workspace,collisionRects,showCollision:labOpen&&showCollision};
 useEffect(()=>{const p=player.current;if(!walkable(p.x,p.z,collisionRects)){const safe=nearestWalkable(p.x,p.z,collisionRects);if(safe){[p.x,p.z]=safe;}else setNotice(de?'Keine freie Fläche mehr. Bitte Kollisionen korrigieren.':'No walkable area. Adjust collision shapes.');}},[collisionRects,de]);
 const tr=(en:string,ger:string)=>de?ger:en;
 function usePlot(p:Plot){
  const r=tendPlot(p,tool,kind);
  if(r.plot===p){setNotice(tr('Choose an empty bed, a plant to water, or a ripe crop to harvest.','Wähle ein freies Beet, eine Pflanze zum Gießen oder eine reife Pflanze zur Ernte.'));return;}
  setPlots(old=>old.map(q=>q.x===p.x&&q.z===p.z?r.plot:q));
  if(r.harvested)setHarvest(n=>n+1);
  setNotice(r.harvested?tr('Harvested!','Geerntet!'):tool==='water'?tr('Watered.','Gegossen.'):tr('Seed planted.','Saat gepflanzt.'));
 }
 useEffect(()=>{
  const el=canvas.current;if(!el)return;const ctx=el.getContext('2d');if(!ctx)return;
  let raf=0,last=0;
  const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if((e.target as HTMLElement|null)?.closest('input,select,textarea,[contenteditable=true]'))return;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.current.add(k);}};
  const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase());
  const blur=()=>keys.current.clear();
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  const frame=(now:number)=>{
   const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
   const s=view.current,p=player.current,k=keys.current,cam=camera.current;
   const sx=Number(k.has('d'))-Number(k.has('a')),sy=Number(k.has('s'))-Number(k.has('w'));
   const norm=Math.max(1,Math.hypot(sx,sy)),dx=sx/norm*dt*2.7,dz=sy/norm*dt*2.7;
   const oldX=p.x,oldZ=p.z;if(sx||sy){p.direction=Math.atan2(sy,sx);if(walkable(p.x+dx,p.z,s.collisionRects))p.x+=dx;if(walkable(p.x,p.z+dz,s.collisionRects))p.z+=dz;}p.moving=p.x!==oldX||p.z!==oldZ;
   if(s.follow){cam.x+=(p.x-cam.x)*Math.min(1,dt*4);cam.z+=(p.z-cam.z)*Math.min(1,dt*4);}
   else{const ax=Number(k.has('arrowright'))-Number(k.has('arrowleft')),ay=Number(k.has('arrowdown'))-Number(k.has('arrowup'));cam.x=Math.max(0,Math.min(18,cam.x+ax*dt*3));cam.z=Math.max(0,Math.min(18,cam.z+ay*dt*3));}
   const bounds=el.parentElement!.getBoundingClientRect();
   const w=Math.max(1,Math.floor(bounds.width/s.zoom)),h=Math.max(1,Math.floor(bounds.height/s.zoom));
   if(el.width!==w||el.height!==h||el.style.width!==w*s.zoom+'px'){el.width=w;el.height=h;el.style.width=w*s.zoom+'px';el.style.height=h*s.zoom+'px';}
   const origin=cameraOrigin(cam.x,cam.z,w,h);
   drawValley(ctx,w,h,{x:cam.x,z:cam.z,hour:s.hour,time:now/1000,rain:s.rain,motion:s.motionEnabled,plots:s.plots,player:p,selected:s.plots.find(q=>q.x===s.selected?.x&&q.z===s.selected?.z)??null,workspace:s.workspace,collisionOverlay:s.showCollision?s.collisionRects:undefined});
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
  if(labOpen&&(placing||removing)){
   const x=Math.floor((px+frame.origin[0])/16),y=Math.floor((py+frame.origin[1])/16);
   lab.change(w=>place(w,removing?null:assetId,x,y));e.currentTarget.focus();return;
  }
  const p=pickPlot(plots,frame.origin,px,py);
  if(p){setSelected({x:p.x,z:p.z});usePlot(p);}
  e.currentTarget.focus();
 }
 function advance(){setPlots(old=>nextDay(rain?old.map(p=>({...p,wet:!!p.kind})):old));setDay(n=>n+1);setHour(8);setNotice(tr('A new morning. Watered plants have grown.','Ein neuer Morgen. Gegossene Pflanzen sind gewachsen.'));}
 return <section className="valley-screen" aria-label="Midnight Valley">
  <header className="valley-header"><button data-valley-back onClick={onBack}>‹ {tr('Lobby','Lobby')}</button><div><small>{tr('PIXEL PROTOTYPE · ORIGINAL ART','PIXEL-PROTOTYP · EIGENE GRAFIKEN')}</small><h1>Midnight Valley</h1></div><button type="button" data-valley-lab-toggle aria-pressed={labOpen} onClick={toggleLab}>⚙ Asset Lab</button><div className="valley-day"><strong>{tr('Day','Tag')} {day} · {String(hour).padStart(2,'0')}:00</strong><small>{tr('Harvest','Ernte')}: {harvest}</small></div></header>
  <div className={"valley-play"+(labOpen&&!detached?" valley-lab-open":"")}><div className="valley-viewport"><canvas ref={canvas} tabIndex={0} aria-label={tr('Pixel farm; WASD to walk. Click a garden bed to use the selected tool.','Pixel-Farm; WASD zum Laufen. Klicke ein Beet mit dem gewählten Werkzeug.')} onPointerDown={clickBed}/></div>
   <aside className="valley-panel">{labOpen&&!detached?<div ref={dock} className="valley-dock"/>:<>{detached&&<div className="valley-detached-info"><h2>Asset Lab</h2><p>{tr('Editor open in a separate window.','Editor in einem separaten Fenster geöffnet.')}</p><button onClick={dockEditor}>{tr('Dock editor','Editor andocken')}</button></div>}<h2>{tr('Farm journal','Farmtagebuch')}</h2><p>{tr('Choose a tool, then click a bed. Water crops and start a new day to grow them.','Werkzeug wählen, dann ein Beet anklicken. Gieße Pflanzen und starte den nächsten Tag, damit sie wachsen.')}</p>
   <div className="valley-tools">{(['seed','water','harvest'] as const).map((t,i)=><button key={t} aria-pressed={tool===t} onClick={()=>setTool(t)}>{['♧','◈','✿'][i]} {de?['Säen','Gießen','Ernten'][i]:['Plant','Water','Harvest'][i]}</button>)}</div>
   <label>{tr('Seeds','Samen')}<select value={kind} onChange={e=>{setKind(e.target.value as CropKind);setTool('seed');}}>{crops.map(k=><option key={k} value={k}>{cropNames[k][de?1:0]}</option>)}</select></label>
   <div className="valley-count">{plots.filter(p=>p.kind&&p.stage===4).length} {tr('ripe','reif')} · {plots.filter(p=>p.kind&&p.wet).length} {tr('watered','gegossen')}</div>
   <button className="valley-next" onClick={advance}>{tr('Next morning','Nächster Morgen')} ›</button>
   <hr/><h2>{tr('Atmosphere','Atmosphäre')}</h2><label>{tr('Time of day','Tageszeit')} <input type="range" min="0" max="23" value={hour} onChange={e=>setHour(Number(e.target.value))}/></label>
   <label>{tr('Camera zoom','Kamera-Zoom')} <input type="range" min="2" max="5" step="1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label>
   <button aria-pressed={rain} onClick={()=>setRain(r=>!r)}>{rain?tr('Rain on','Regen an'):tr('Rain off','Regen aus')}</button>
   <button aria-pressed={follow} onClick={()=>setFollow(f=>!f)}>{follow?tr('Camera follows','Kamera folgt'):tr('Free camera','Freie Kamera')}</button>
   </>}</aside></div>
  {labOpen&&createPortal(<><div className="valley-window-toolbar"><button type="button" disabled={opening} onClick={detached?dockEditor:detachEditor}>{detached?tr('Dock in game','Im Spiel andocken'):opening?tr('Opening…','Öffne…'):tr('Separate window ↗','Separates Fenster ↗')}</button></div><ValleyAssetLab language={language} workspace={lab.workspace} change={lab.change} status={lab.status} setStatus={lab.setStatus} reset={lab.reset} restoreAsset={lab.restoreAsset} selected={assetId} setSelected={setAssetId} placing={placing} setPlacing={setPlacing} removing={removing} setRemoving={setRemoving} showCollision={showCollision} setShowCollision={setShowCollision} ready={lab.ready}/></>,portal)}
  <footer className="valley-footer"><span>WASD · {tr('Walk','Laufen')}　↑↓←→ · {tr('Free camera','Freie Kamera')}　{tr('Click bed','Beet anklicken')}</span><span role="status">{labOpen&&(placing||removing)?tr('Click a map tile to place/remove decoration.','Klicke auf ein Feld zum Platzieren/Entfernen.'):notice||tr('Prototype: session only, no casino rewards.','Prototyp: nur Sitzung, keine Casino-Belohnungen.')}</span></footer>
 </section>;
}
