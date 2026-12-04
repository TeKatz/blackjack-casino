import {useEffect,useRef,useState} from 'react';
import {blankAsset,decodePixels,drawAsset,emptyWorkspace,exportWorkspace,frameCanvas,importPng,MAX_WORKSPACE_BYTES,paintStroke,floodPixel,parseWorkspace,putAsset,removeAsset,slotIds,STORAGE_KEY,DRAFT_KEY,applyDraft,draftDelta,mergeWorkspaces,collisionFromDrag,editableCollision,validateWorkspace,validId,type CollisionRect,type PixelAsset,type Workspace} from './valleyAssets';
import {makeDefaultAsset} from './valleyWorld';

export function useValleyWorkspace(){
 const [workspace,setWorkspace]=useState(emptyWorkspace),[status,setStatus]=useState(''),[ready,setReady]=useState(false);
 const ref=useRef(workspace),approved=useRef(emptyWorkspace()),loaded=useRef(false);
 useEffect(()=>{
  let active=true;
  async function load(){
   try{
    const response=await fetch('./valley/approved.json');
    if(!response.ok)throw Error('Approved assets unavailable');
    const base=parseWorkspace(await response.text());
    if(!active)return;
    const raw=localStorage.getItem(DRAFT_KEY),legacy=raw?null:localStorage.getItem(STORAGE_KEY);
    if(raw&&raw.length>MAX_WORKSPACE_BYTES)throw Error('Local draft exceeds limit');
    const next=raw?applyDraft(base,JSON.parse(raw)):legacy?mergeWorkspaces(parseWorkspace(legacy),base):base;
    approved.current=base;ref.current=next;setWorkspace(next);loaded.current=true;setReady(true);
    if(legacy){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draftDelta(base,next)));}catch{setStatus('Legacy draft retained; export a backup before closing.');}}
   }catch(e){if(active)setStatus('Workspace not loaded; stored drafts were not changed. '+(e instanceof Error?e.message:''));}
  }
  void load();return()=>{active=false;};
 },[]);
 function change(fn:(w:Workspace)=>Workspace){
  if(!loaded.current){setStatus('Workspace is not ready. Existing drafts are protected.');return false;}
  try{
   const next=fn(ref.current);if(next===ref.current)return true;validateWorkspace(next);
   const raw=JSON.stringify(next),delta=JSON.stringify(draftDelta(approved.current,next));
   if(raw.length>MAX_WORKSPACE_BYTES||delta.length>MAX_WORKSPACE_BYTES)throw Error('Workspace size limit reached');
   ref.current=next;setWorkspace(next);
   try{localStorage.setItem(DRAFT_KEY,delta);setStatus('');}catch{setStatus('Local storage full or unavailable. Export a backup before closing the game.');}
   return true;
  }catch(e){setStatus(e instanceof Error?e.message:'Invalid change');return false;}
 }
 function reset(){change(()=>approved.current);}
 function restoreAsset(id:string){return change(w=>{const a=approved.current.assets.find(a=>a.id===id);return a?putAsset(w,a):removeAsset(w,id);});}
 return {workspace,change,status,setStatus,reset,restoreAsset,ready};
}
type Props={language:'de'|'en';workspace:Workspace;change:(fn:(w:Workspace)=>Workspace)=>boolean;status:string;setStatus:(s:string)=>void;reset:()=>void;restoreAsset:(id:string)=>boolean;selected:string;setSelected:(s:string)=>void;placing:boolean;setPlacing:(b:boolean)=>void;removing:boolean;setRemoving:(b:boolean)=>void;showCollision:boolean;setShowCollision:(b:boolean)=>void;ready:boolean};
export function ValleyAssetLab(p:Props){
 const de=p.language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [target,setTarget]=useState('tree'),[name,setName]=useState('flower'),[w,setW]=useState(16),[h,setH]=useState(24);
 const [frame,setFrame]=useState(0),[color,setColor]=useState('#e9c574'),[brush,setBrush]=useState<'pen'|'erase'|'fill'|'sample'>('pen'),[playing,setPlaying]=useState(true);
 const [collisionMode,setCollisionMode]=useState(false),[dragRect,setDragRect]=useState<CollisionRect|null>(null),[replaceBatch,setReplaceBatch]=useState(false),[search,setSearch]=useState('');
 const collisionStart=useRef<{x:number;y:number}|null>(null);
 const [pixelZoom,setPixelZoom]=useState(12),[grid,setGrid]=useState(true);
 const [sheet,setSheet]=useState(false),[busy,setBusy]=useState(false),[undo,setUndo]=useState<PixelAsset|null>(null);
 const edit=useRef<HTMLCanvasElement>(null),preview=useRef<HTMLCanvasElement>(null),root=useRef<HTMLDivElement>(null);
 const editorWindow=()=>root.current?.ownerDocument.defaultView??window;
 const current=p.workspace.assets.find(a=>a.id===p.selected),index=current?Math.min(frame,current.frames.length-1):0;
 const shapes=current?editableCollision(current):[];
 const stroke=useRef<{x:number;y:number}|null>(null);
 function select(id:string){p.setSelected(id);setFrame(0);setUndo(null);setDragRect(null);collisionStart.current=null;setCollisionMode(false);p.setPlacing(false);p.setRemoving(false);}
 function update(a:PixelAsset){return p.change(old=>putAsset(old,a));}
 function add(id:string,custom=false){
  if(!validId(id)){p.setStatus(tr('Invalid asset ID','Ungültiger Asset-Name'));return;}
  if(p.workspace.assets.some(a=>a.id===id)){select(id);return;}
  if(update(custom?blankAsset(id,w,h):makeDefaultAsset(id)))select(id);
 }
 useEffect(()=>{
  const c=edit.current?.getContext('2d');if(!current||!c)return;
  c.clearRect(0,0,current.w,current.h);c.drawImage(frameCanvas(current,index),0,0);
 },[current,index]);
 useEffect(()=>{
  const c=preview.current?.getContext('2d');if(!c||!current)return;let raf=0;
  const draw=(now:number)=>{c.clearRect(0,0,current.w,current.h);if(playing)drawAsset(c,current,current.ax,current.ay,now/1000,true);else c.drawImage(frameCanvas(current,index),0,0);if(playing)raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
 },[current,index,playing]);
 function paint(e:React.PointerEvent<HTMLCanvasElement>,start=false){
  if(!current)return;const rect=e.currentTarget.getBoundingClientRect();
  const x=Math.floor((e.clientX-rect.left)*current.w/rect.width),y=Math.floor((e.clientY-rect.top)*current.h/rect.height);
  if(collisionMode){const point={x:Math.max(0,Math.min(current.w-1,x)),y:Math.max(0,Math.min(current.h-1,y))};if(start)collisionStart.current=point;if(collisionStart.current)setDragRect(collisionFromDrag(collisionStart.current,point));return;}
  if(x<0||y<0||x>=current.w||y>=current.h){stroke.current=null;return;}
  if(brush==='sample'){if(start){const bytes=decodePixels(current.frames[index]),i=(y*current.w+x)*4;if(bytes[i+3])setColor('#'+Array.from(bytes.slice(i,i+3)).map(v=>v.toString(16).padStart(2,'0')).join(''));setBrush(bytes[i+3]?'pen':'erase');}return;}
  if(brush==='fill'&&!start)return;
  const from=stroke.current??{x,y};stroke.current={x,y};
  p.change(old=>{const a=old.assets.find(a=>a.id===current.id);if(!a)return old;
   const next=brush==='fill'?floodPixel(a,index,x,y,color):paintStroke(a,index,from,{x,y},brush==='erase'?null:color);
   return next===a?old:putAsset(old,next);});
 }
 function finishCollision(e:React.PointerEvent<HTMLCanvasElement>){
  if(!current||!collisionMode||!collisionStart.current)return;
  const r=e.currentTarget.getBoundingClientRect(),to={x:Math.max(0,Math.min(current.w-1,Math.floor((e.clientX-r.left)*current.w/r.width))),y:Math.max(0,Math.min(current.h-1,Math.floor((e.clientY-r.top)*current.h/r.height)))};
  const shape=collisionFromDrag(collisionStart.current,to);collisionStart.current=null;setDragRect(null);
  if(shapes.length>=16){p.setStatus(tr('Maximum 16 rectangles per asset.','Maximal 16 Rechtecke pro Asset.'));return;}
  setUndo(current);update({...current,collision:[...shapes,shape]});
 }
 function setCollision(rects:CollisionRect[]|undefined){if(current){setUndo(current);update({...current,collision:rects});}}
 async function loadPng(file:File){
  if(!current||busy)return;setBusy(true);
  try{const imported=await importPng(file,current,sheet);setUndo(current);if(update(imported))setFrame(0);}
  catch(e){p.setStatus(e instanceof Error?e.message:'Import failed');}finally{setBusy(false);}
 }
 async function loadBundle(file:File){
  if(busy)return;setBusy(true);
  try{if(file.size>MAX_WORKSPACE_BYTES)throw Error('Workspace too large');const next=parseWorkspace(await file.text());
   const conflicts=next.assets.filter(a=>p.workspace.assets.some(b=>b.id===a.id)).length;
   if(replaceBatch&&!editorWindow().confirm(tr('Replace matching asset IDs and occupied placement tiles? Other assets remain.','Gleiche Asset-IDs und belegte Felder ersetzen? Andere Assets bleiben erhalten.')))return;
   if(p.change(old=>mergeWorkspaces(old,next,replaceBatch))){select(next.assets[0]?.id??'');p.setStatus(tr('Batch merged. Matching IDs: ','Paket integriert. Gleiche IDs: ')+conflicts+' · '+(replaceBatch?tr('incoming wins','Import hat Vorrang'):tr('local wins','Lokaler Stand hat Vorrang')));}
  }catch(e){p.setStatus(e instanceof Error?e.message:'Import failed');}finally{setBusy(false);}
 }
 function download(){
  try{const blob=new Blob([exportWorkspace(p.workspace)],{type:'application/json'});const url=URL.createObjectURL(blob);
   const doc=root.current?.ownerDocument??document;const a=doc.createElement('a');a.href=url;a.download='midnight-valley-assets-'+new Date().toISOString().slice(0,10)+'.json';doc.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
   p.setStatus(tr('Export requested. Check the saved file before closing.','Export ausgelöst. Prüfe die gespeicherte Datei vor dem Schließen.'));
  }catch(e){p.setStatus(e instanceof Error?e.message:'Export failed');}
 }
 function frameChange(frames:string[],next:number){if(!current)return;setUndo(current);if(update({...current,frames}))setFrame(next);}
 if(!p.ready)return <div ref={root} className="valley-lab"><h2>Asset Lab</h2><p role="status">{p.status||tr('Loading approved graphics and local draft…','Freigegebene Grafiken und Entwurf werden geladen…')}</p></div>;
 return <div ref={root} className="valley-lab">
  <h2>{tr('Asset Lab','Asset Lab')}</h2><p>{tr('Local drafts only. Edits appear in the farm immediately.','Nur lokale Entwürfe. Änderungen erscheinen direkt auf der Farm.')}</p>
  <div className="valley-lab-actions"><button disabled={busy} onClick={download}>{tr('Export all','Alles exportieren')}</button><label className="valley-file">{tr('Import asset batch','Asset-Paket importieren')}<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadBundle(f);}}/></label></div>
  <label className="valley-lab-check"><input type="checkbox" checked={replaceBatch} onChange={e=>setReplaceBatch(e.target.checked)}/>{tr('Overwrite matching IDs on import','Gleiche IDs beim Import überschreiben')}</label>
  <label className="valley-lab-check"><input type="checkbox" checked={p.showCollision} onChange={e=>p.setShowCollision(e.target.checked)}/>{tr('Show collisions in world','Kollisionen in der Spielwelt anzeigen')}</label>
  <small>{p.workspace.assets.length} {tr('assets','Assets')} · {p.workspace.placements.length} {tr('placements','Platzierungen')}</small>
  <label>{tr('Existing game asset','Vorhandenes Spielasset')}<select value={target} onChange={e=>setTarget(e.target.value)}>{slotIds.filter(id=>id===target||id.includes(search.toLowerCase())).map(id=><option key={id}>{id}</option>)}</select></label>
  <button data-valley-edit-original disabled={busy} onClick={()=>add(target)}>{tr('Edit original / override','Original bearbeiten / ersetzen')}</button>
  <div className="valley-lab-create"><label>{tr('New decoration','Neue Dekoration')}<input value={name} onChange={e=>setName(e.target.value)} maxLength={40}/></label>
   <div className="valley-lab-actions"><label>W<input type="number" min={1} max={96} value={w} onChange={e=>setW(Math.max(1,Math.min(96,Math.floor(Number(e.target.value)||1))))}/></label><label>H<input type="number" min={1} max={96} value={h} onChange={e=>setH(Math.max(1,Math.min(96,Math.floor(Number(e.target.value)||1))))}/></label></div>
   <button disabled={busy} onClick={()=>add('prop-'+name.trim().toLowerCase().replace(/[^a-z0-9-]+/g,'-'),true)}>{tr('Create blank sprite','Leeres Sprite erstellen')}</button></div>
  <label>{tr('Search library','Bibliothek durchsuchen')}<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="tree / crop / prop…"/></label>
  <label>{tr('Workspace asset','Arbeitsasset')}<select value={current?.id??''} onChange={e=>select(e.target.value)}><option value="">{tr('Choose…','Wählen…')}</option>{p.workspace.assets.filter(a=>a.id===p.selected||a.id.includes(search.toLowerCase())).map(a=><option key={a.id}>{a.id}</option>)}</select></label>
  {current&&<>
   <div className="valley-drawing">
    <div className="valley-lab-actions valley-zoom-tools"><strong>{tr('Canvas','Zeichenfläche')} · {current.w}×{current.h}</strong><button aria-pressed={grid} onClick={()=>setGrid(v=>!v)}>{tr('Grid','Raster')}</button></div>
    <div className="valley-lab-actions valley-zoom-tools"><button aria-label={tr('Zoom out','Verkleinern')} disabled={pixelZoom<=2} onClick={()=>setPixelZoom(v=>Math.max(2,v-2))}>−</button><input aria-label={tr('Canvas zoom','Zeichenzoom')} type="range" min={2} max={32} step={1} value={pixelZoom} onChange={e=>setPixelZoom(Number(e.target.value))}/><button data-valley-zoom-in aria-label={tr('Zoom in','Vergrößern')} disabled={pixelZoom>=32} onClick={()=>setPixelZoom(v=>Math.min(32,v+2))}>+</button><span>{pixelZoom}×</span></div>
    <div className="valley-lab-pixels" tabIndex={0} aria-label={tr('Scrollable drawing viewport','Scrollbare Zeichenfläche')}>
     <div className="valley-pixel-stage" style={{width:current.w*pixelZoom,height:current.h*pixelZoom}}>
      <canvas ref={edit} width={current.w} height={current.h} aria-label={tr('Pixel drawing surface','Pixel-Zeichenfläche')} onPointerDown={e=>{if(busy||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);stroke.current=null;if(!collisionMode&&brush!=='sample')setUndo(current);paint(e,true);}} onPointerMove={e=>{if(!busy&&e.currentTarget.hasPointerCapture(e.pointerId)&&e.buttons===1&&(collisionMode||brush!=='fill'&&brush!=='sample'))paint(e);}} onPointerUp={e=>{finishCollision(e);stroke.current=null;}} onPointerCancel={()=>{stroke.current=null;collisionStart.current=null;setDragRect(null);}} onLostPointerCapture={()=>{stroke.current=null;collisionStart.current=null;setDragRect(null);}}/>
      {collisionMode&&[...shapes,...(dragRect?[dragRect]:[])].map((r,i)=><div key={i} className="valley-collision-rect" style={{left:r.x*pixelZoom,top:r.y*pixelZoom,width:r.w*pixelZoom,height:r.h*pixelZoom}}/>)}
      {grid&&pixelZoom>=5&&<div className="valley-pixel-grid" style={{backgroundSize:pixelZoom+'px '+pixelZoom+'px'}}/>}
     </div>
    </div>
    {!current.id.startsWith('farmer-')&&<div className="valley-lab-actions"><button data-valley-collision-mode aria-pressed={collisionMode} onClick={()=>{setCollisionMode(v=>!v);p.setShowCollision(true);}}>{tr('Collision mode','Kollisionsmodus')}</button><span>{shapes.length}/16</span></div>}
    {collisionMode&&<div className="valley-collision-tools"><p>{tr('Drag rectangles on the sprite. They are shared by every animation frame.','Rechtecke auf dem Sprite ziehen. Sie gelten für alle Animationsframes.')}</p><small>{current.collision===undefined?tr('Inherited default','Geerbter Standard'):tr('Custom collision','Eigene Kollision')}</small>{shapes.map((r,i)=><div key={i} className="valley-lab-actions"><span>#{i+1} · {r.x},{r.y} · {r.w}×{r.h}</span><button onClick={()=>setCollision(shapes.filter((_,j)=>i!==j))}>{tr('Remove','Entfernen')}</button></div>)}<div className="valley-lab-actions"><button onClick={()=>setCollision([])}>{tr('No collision','Keine Kollision')}</button><button onClick={()=>setCollision(undefined)}>{tr('Restore default','Standard laden')}</button></div></div>}
    <div className="valley-lab-actions valley-brush-tools"><input aria-label={tr('Brush color','Pinselfarbe')} type="color" value={color} onChange={e=>{setColor(e.target.value);setBrush('pen');setCollisionMode(false);}}/>{(['pen','erase','fill','sample'] as const).map((b,i)=><button key={b} aria-pressed={brush===b} onClick={()=>{setBrush(b);setCollisionMode(false);}}>{(de?['Pinsel','Radierer','Füllen','Pipette']:['Pen','Eraser','Fill','Pick'])[i]}</button>)}<button disabled={!undo||busy} onClick={()=>{if(undo&&update(undo)){setUndo(null);setFrame(f=>Math.min(f,undo.frames.length-1));}}}>{tr('Undo','Rückgängig')}</button></div>
   </div>
   <label className="valley-file">{tr('Import PNG','PNG importieren')}<input type="file" accept="image/png,.png" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadPng(f);}}/></label>
   <label className="valley-lab-check"><input type="checkbox" checked={sheet} onChange={e=>setSheet(e.target.checked)}/>{tr('Sheet: use current frame dimensions','Spritesheet: aktuelle Framegröße verwenden')}</label>
   <div className="valley-lab-actions"><label>Anchor X<input type="number" min={0} max={current.w} value={current.ax} disabled={current.id.startsWith('terrain-')} onChange={e=>update({...current,ax:Math.max(0,Math.min(current.w,Math.floor(Number(e.target.value)||0)))})}/></label><label>Anchor Y<input type="number" min={0} max={current.h} value={current.ay} disabled={current.id.startsWith('terrain-')} onChange={e=>update({...current,ay:Math.max(0,Math.min(current.h,Math.floor(Number(e.target.value)||0)))})}/></label></div>
   <div className="valley-lab-animation"><canvas ref={preview} width={current.w} height={current.h} style={{aspectRatio:current.w+'/'+current.h}}/><div><strong>{tr('Animation','Animation')}</strong>{current.id==='tree'&&current.frames.length===1&&<small>{tr('Automatic wind active in world','Automatischer Wind in der Spielwelt aktiv')}</small>}<button aria-pressed={playing} onClick={()=>setPlaying(v=>!v)}>{playing?'Pause':tr('Play','Abspielen')}</button></div></div>
   <label>FPS: {current.fps}<input type="range" min={1} max={20} value={current.fps} onChange={e=>update({...current,fps:Number(e.target.value)})}/></label>
   <label>{tr('Frame','Frame')} {index+1}/{current.frames.length}<input type="range" min={0} max={Math.max(0,current.frames.length-1)} value={index} disabled={current.frames.length===1} onChange={e=>setFrame(Number(e.target.value))}/></label>
   <div className="valley-lab-actions"><button disabled={busy||current.frames.length>=16} onClick={()=>frameChange([...current.frames.slice(0,index+1),current.frames[index],...current.frames.slice(index+1)],index+1)}>{tr('Duplicate frame','Frame kopieren')}</button><button disabled={busy||current.frames.length===1} onClick={()=>frameChange(current.frames.filter((_,i)=>i!==index),Math.max(0,index-1))}>{tr('Delete frame','Frame löschen')}</button></div>
   {current.id.startsWith('prop-')&&<div className="valley-lab-actions"><button aria-pressed={p.placing} onClick={()=>{p.setPlacing(!p.placing);p.setRemoving(false);}}>{tr('Place on farm','Auf Farm platzieren')}</button><button aria-pressed={p.removing} onClick={()=>{p.setRemoving(!p.removing);p.setPlacing(false);}}>{tr('Remove placement','Platzierung löschen')}</button></div>}
   <button disabled={busy} onClick={()=>{if(editorWindow().confirm(tr('Restore the approved asset or procedural original? Local edits will be discarded.','Freigegebene Grafik oder prozedurales Original wiederherstellen? Lokale Änderungen gehen verloren.'))){if(p.restoreAsset(current.id))select('');}}}>{tr('Restore approved asset','Freigegebenes Asset laden')}</button>
   <button disabled={busy} onClick={()=>{if(editorWindow().confirm(tr('Remove this asset and its placements?','Dieses Asset und seine Platzierungen entfernen?'))){p.change(old=>removeAsset(old,current.id));select('');}}}>{tr('Remove asset / restore original','Asset entfernen / Original wiederherstellen')}</button>
  </>}
  <button disabled={busy} onClick={()=>{if(editorWindow().confirm(tr('Reset all local changes to the approved version?','Alle lokalen Änderungen auf die freigegebene Version zurücksetzen?'))){p.reset();select('');}}}>{tr('Reset workspace','Arbeitsstand zurücksetzen')}</button>
  {p.status&&<p role="status" className="valley-lab-status">{p.status}</p>}
 </div>;
}
