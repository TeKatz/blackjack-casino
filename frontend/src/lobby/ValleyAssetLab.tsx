import {ValleyCutsceneEditor} from './ValleyCutsceneEditor';
import {DRAG_TYPE,placeableId,wheelZoom,type Cutscene} from './valleyCutscenes';
import type {AreaId} from './valleyMaps';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {blankAsset,decodePixels,drawAsset,exportWorkspace,frameCanvas,importPng,MAX_WORKSPACE_BYTES,paintStroke,floodPixel,parseWorkspace,putAsset,removeAsset,slotIds,draftDelta,mergeWorkspaces,collisionFromDrag,editableCollision,validId,type CollisionRect,type PixelAsset,type Workspace} from './valleyAssets';
import {assetCategory,assetCategories,importSummary,moveFrame,selectedWorkspace,transformFrame,workspaceUsage,type AssetCategory,type WorkspaceChange} from './valleyAssetTools';
import {AssetThumbnail} from './ValleyAssetLibrary';
import {makeDefaultAsset} from './valleyWorld';

export {useValleyWorkspace} from './useValleyWorkspace';
type Props={clearWorldMarker:()=>void;area:AreaId;tile:{x:number;z:number};previewScene:(scene:Cutscene)=>void;scenePlaying:boolean;language:'de'|'en';workspace:Workspace;approved:Workspace;change:WorkspaceChange;status:string;setStatus:(s:string)=>void;reset:()=>void;restoreAsset:(id:string)=>boolean;selected:string;setSelected:(s:string)=>void;placing:boolean;setPlacing:(b:boolean)=>void;removing:boolean;setRemoving:(b:boolean)=>void;showCollision:boolean;setShowCollision:(b:boolean)=>void;ready:boolean;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;motionEnabled:boolean;detached:boolean};
export function ValleyAssetLab(p:Props){
 const de=p.language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [target,setTarget]=useState('tree'),[name,setName]=useState('flower'),[w,setW]=useState(16),[h,setH]=useState(24);
 const [frame,setFrame]=useState(0),[color,setColor]=useState('#e9c574'),[brush,setBrush]=useState<'pen'|'erase'|'fill'|'sample'>('pen'),[playing,setPlaying]=useState(p.motionEnabled);
 const [collisionMode,setCollisionMode]=useState(false),[dragRect,setDragRect]=useState<CollisionRect|null>(null),[replaceBatch,setReplaceBatch]=useState(false),[search,setSearch]=useState('');
 const [category,setCategory]=useState<AssetCategory>('all'),[modifiedOnly,setModifiedOnly]=useState(false),[onion,setOnion]=useState(false);
 const [pending,setPending]=useState<{workspace:Workspace;name:string}|null>(null);
 const strokeGroup=useRef<string|undefined>(undefined),ghost=useRef<HTMLCanvasElement>(null);
 const collisionStart=useRef<{x:number;y:number}|null>(null);
 const [pixelZoom,setPixelZoom]=useState(12),[grid,setGrid]=useState(true),[tab,setTab]=useState<'sprites'|'scenes'>('sprites');
 const drawingViewport=useRef<HTMLDivElement>(null),zoomRef=useRef(pixelZoom),zoomAnchor=useRef<{x:number;y:number;clientX:number;clientY:number}|null>(null);zoomRef.current=pixelZoom;
 const [sheet,setSheet]=useState(false),[busy,setBusy]=useState(false);
 const edit=useRef<HTMLCanvasElement>(null),preview=useRef<HTMLCanvasElement>(null),root=useRef<HTMLDivElement>(null);
 const editorWindow=()=>root.current?.ownerDocument.defaultView??window;
 const current=p.workspace.assets.find(a=>a.id===p.selected),index=current?Math.min(frame,current.frames.length-1):0;
 const shapes=current?editableCollision(current):[];
 const delta=useMemo(()=>draftDelta(p.approved,p.workspace),[p.approved,p.workspace]),usage=useMemo(()=>workspaceUsage(p.workspace),[p.workspace]);
 const changed=useMemo(()=>new Set(delta.assets.map(a=>a.id)),[delta]);
 const library=p.workspace.assets.filter(a=>a.id.includes(search.trim().toLowerCase())&&(category==='all'||assetCategory(a.id)===category)&&(!modifiedOnly||changed.has(a.id)));
 const summary=useMemo(()=>pending?importSummary(p.workspace,pending.workspace):null,[p.workspace,pending]);
 const importError=useMemo(()=>{if(!pending)return '';try{const next=mergeWorkspaces(p.workspace,pending.workspace,replaceBatch);if(JSON.stringify(next).length>MAX_WORKSPACE_BYTES)throw Error('Workspace size limit reached');return '';}catch(e){return e instanceof Error?e.message:'Import failed';}},[p.workspace,pending,replaceBatch]);
 const categoryLabels:Record<AssetCategory,[string,string]>={all:['All categories','Alle Kategorien'],terrain:['Terrain','Gelände'],buildings:['Buildings','Gebäude'],plants:['Plants','Pflanzen'],characters:['Characters','Charaktere'],portraits:['Portraits','Porträts'],icons:['Icons','Icons'],props:['Props','Dekoration']};
 const stroke=useRef<{x:number;y:number}|null>(null);
 function select(id:string){p.setSelected(id);setFrame(0);stroke.current=null;strokeGroup.current=undefined;setDragRect(null);collisionStart.current=null;setCollisionMode(false);p.setPlacing(false);p.setRemoving(false);}
 function update(a:PixelAsset){return p.change(old=>putAsset(old,a));}
 function add(id:string,custom=false){
  if(!validId(id)){p.setStatus(tr('Invalid asset ID','Ungültiger Asset-Name'));return;}
  if(p.workspace.assets.some(a=>a.id===id)){select(id);return;}
  if(update(custom?blankAsset(id,w,h):makeDefaultAsset(id)))select(id);
 }
 useEffect(()=>{
  const c=edit.current?.getContext('2d');if(!current||!c)return;
  c.clearRect(0,0,current.w,current.h);c.drawImage(frameCanvas(current,index),0,0);
  const g=ghost.current?.getContext('2d');if(g){g.clearRect(0,0,current.w,current.h);if(onion&&index>0)g.drawImage(frameCanvas(current,index-1),0,0);}
 },[current,index,onion,tab]);
 useEffect(()=>{
  const c=preview.current?.getContext('2d');if(!c||!current)return;let raf=0;
  const draw=(now:number)=>{c.clearRect(0,0,current.w,current.h);if(playing&&p.motionEnabled)drawAsset(c,current,current.ax,current.ay,now/1000,true);else c.drawImage(frameCanvas(current,index),0,0);if(playing&&p.motionEnabled)raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
 },[current,index,playing,p.motionEnabled,tab]);
 useEffect(()=>{
  const el=drawingViewport.current;if(!el||!current)return;
  const wheel=(e:WheelEvent)=>{
   if(!e.ctrlKey)return;e.preventDefault();e.stopPropagation();
   if(strokeGroup.current||collisionStart.current||busy)return;
   const next=wheelZoom(zoomRef.current,e.deltaY);if(next===zoomRef.current)return;
   const stage=edit.current?.getBoundingClientRect();if(stage&&stage.width&&stage.height)zoomAnchor.current={x:Math.max(0,Math.min(1,(e.clientX-stage.left)/stage.width)),y:Math.max(0,Math.min(1,(e.clientY-stage.top)/stage.height)),clientX:e.clientX,clientY:e.clientY};
   zoomRef.current=next;setPixelZoom(next);
  };
  el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);
 },[current?.id,tab,p.detached,busy,p.ready]);
 useLayoutEffect(()=>{const a=zoomAnchor.current,el=drawingViewport.current,stage=edit.current?.getBoundingClientRect();zoomAnchor.current=null;if(a&&el&&stage){el.scrollLeft+=stage.left+a.x*stage.width-a.clientX;el.scrollTop+=stage.top+a.y*stage.height-a.clientY;}},[pixelZoom]);
 function startDrag(e:React.DragEvent,id:string){p.clearWorldMarker();p.setPlacing(false);p.setRemoving(false);if(busy||p.scenePlaying||!placeableId(id)){e.preventDefault();return;}e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData(DRAG_TYPE,id);e.dataTransfer.setData('text/plain','midnight-valley:'+id);}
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
   return next===a?old:putAsset(old,next);},strokeGroup.current);
 }
 function finishCollision(e:React.PointerEvent<HTMLCanvasElement>){
  if(!current||!collisionMode||!collisionStart.current)return;
  const r=e.currentTarget.getBoundingClientRect(),to={x:Math.max(0,Math.min(current.w-1,Math.floor((e.clientX-r.left)*current.w/r.width))),y:Math.max(0,Math.min(current.h-1,Math.floor((e.clientY-r.top)*current.h/r.height)))};
  const shape=collisionFromDrag(collisionStart.current,to);collisionStart.current=null;setDragRect(null);
  if(shapes.length>=16){p.setStatus(tr('Maximum 16 rectangles per asset.','Maximal 16 Rechtecke pro Asset.'));return;}
  update({...current,collision:[...shapes,shape]});
 }
 function setCollision(rects:CollisionRect[]|undefined){if(current){update({...current,collision:rects});}}
 async function loadPng(file:File){
  if(!current||busy)return;setBusy(true);
  try{const imported=await importPng(file,current,sheet);if(update(imported))setFrame(0);}
  catch(e){p.setStatus(e instanceof Error?e.message:'Import failed');}finally{setBusy(false);}
 }
 async function loadBundle(file:File){
  if(busy)return;setBusy(true);
  try{if(file.size>MAX_WORKSPACE_BYTES)throw Error('Workspace too large');const next=parseWorkspace(await file.text());
   setPending({workspace:next,name:file.name});
  }catch(e){p.setStatus(e instanceof Error?e.message:'Import failed');}finally{setBusy(false);}
 }
 function saveBlob(blob:Blob,filename:string){
  const url=URL.createObjectURL(blob),doc=root.current?.ownerDocument??document,a=doc.createElement('a');
  a.href=url;a.download=filename;doc.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  p.setStatus(tr('Export requested. Check the saved file before closing.','Export ausgelöst. Prüfe die gespeicherte Datei vor dem Schließen.'));
 }
 function download(selected=false){
  try{saveBlob(new Blob([exportWorkspace(selected?selectedWorkspace(p.workspace,p.selected):p.workspace)],{type:'application/json'}),selected?p.selected+'.json':'midnight-valley-assets-'+new Date().toISOString().slice(0,10)+'.json');}
  catch(e){p.setStatus(e instanceof Error?e.message:'Export failed');}
 }
 async function downloadPng(allFrames=false){
  if(!current||busy)return;setBusy(true);
  try{const c=(root.current?.ownerDocument??document).createElement('canvas');c.width=current.w*(allFrames?current.frames.length:1);c.height=current.h;
   const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   if(allFrames)current.frames.forEach((_,i)=>ctx.drawImage(frameCanvas(current,i),i*current.w,0));else ctx.drawImage(frameCanvas(current,index),0,0);
   const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG export failed')),'image/png'));
   saveBlob(blob,current.id+(allFrames?'-sheet':'-frame-'+(index+1))+'.png');
  }catch(e){p.setStatus(e instanceof Error?e.message:'Export failed');}finally{setBusy(false);}
 }
 function applyImport(){
  if(!pending||importError)return;
  if(p.change(old=>mergeWorkspaces(old,pending.workspace,replaceBatch))){select(pending.workspace.assets[0]?.id??'');setPending(null);p.setStatus(tr('Batch applied. Undo restores the previous workspace.','Paket übernommen. Rückgängig stellt den vorherigen Arbeitsstand wieder her.'));}
 }
 function historyStep(redo=false){if(busy||p.scenePlaying||strokeGroup.current||collisionStart.current)return;p.setPlacing(false);p.setRemoving(false);if(redo)p.redo();else p.undo();}
 function clearPointer(){stroke.current=null;strokeGroup.current=undefined;collisionStart.current=null;setDragRect(null);}
 function reorder(to:number){if(current&&update(moveFrame(current,index,to)))setFrame(to);}
 useEffect(()=>{
  const doc=root.current?.ownerDocument;if(!doc)return;
  const key=(e:KeyboardEvent)=>{const el=e.target as HTMLElement|null;if(busy||strokeGroup.current||collisionStart.current||el?.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(el?.tagName??''))return;
   if((e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();e.stopPropagation();historyStep(e.key.toLowerCase()==='y'||e.shiftKey);}
  };doc.addEventListener('keydown',key);return()=>doc.removeEventListener('keydown',key);
 },[p.undo,p.redo,busy,p.detached,p.scenePlaying]);
 function frameChange(frames:string[],next:number){if(!current)return;if(update({...current,frames}))setFrame(next);}
 if(!p.ready)return <div ref={root} className="valley-lab"><h2>Asset Lab</h2><p role="status">{p.status||tr('Loading approved graphics and local draft…','Freigegebene Grafiken und Entwurf werden geladen…')}</p></div>;
 return <div ref={root} className="valley-lab valley-studio">
  <header className="valley-studio-head"><h2>{tr('Asset Lab','Asset Lab')}</h2><p>{tr('Local drafts only. Edits appear in the world immediately.','Nur lokale Entwürfe. Änderungen erscheinen direkt in der Welt.')}</p>
  <div className="valley-lab-actions"><button data-valley-undo disabled={busy||p.scenePlaying||!p.canUndo} title="Ctrl+Z" onClick={()=>historyStep()}>{tr('Undo','Rückgängig')}</button><button data-valley-redo disabled={busy||p.scenePlaying||!p.canRedo} title="Ctrl+Shift+Z / Ctrl+Y" onClick={()=>historyStep(true)}>{tr('Redo','Wiederholen')}</button></div>
  <div className="valley-workspace-usage"><span>{usage.assets}/100 {tr('assets','Assets')} · {usage.placements}/400 {tr('placements','Platzierungen')}</span><span>{(usage.bytes/1_000_000).toFixed(2)} / 3 MB</span><meter aria-label={tr('Workspace storage','Arbeitsstand-Speicher')} value={usage.bytes} max={usage.limit}/><small>{tr('Local changes','Lokale Änderungen')}: {delta.assets.length} {tr('assets','Assets')} · {delta.removedAssets.length} {tr('removed','entfernt')} · {delta.placements.length+delta.removedPlacements.length} {tr('placement edits','Platzierungsänderungen')}</small></div></header>
  {p.status&&<p role="status" className="valley-lab-status">{p.status}</p>}
  <div className="valley-lab-actions"><button aria-pressed={tab==='sprites'} disabled={p.scenePlaying} onClick={()=>setTab('sprites')}>{tr('Sprites','Sprites')}</button><button data-valley-cutscenes-tab aria-pressed={tab==='scenes'} disabled={p.scenePlaying} onClick={()=>setTab('scenes')}>Cutscenes</button></div>
  <div className="valley-world-tools"><div className="valley-lab-actions"><button data-valley-world-play aria-pressed={!p.placing&&!p.removing} disabled={p.scenePlaying} onClick={()=>{p.setPlacing(false);p.setRemoving(false);p.clearWorldMarker();}}>{tr('Play / interact','Spielen / interagieren')}</button><button data-valley-world-delete aria-pressed={p.removing} disabled={p.scenePlaying||busy} onClick={()=>{p.setRemoving(!p.removing);p.setPlacing(false);}}>{tr('Delete in world','In Welt löschen')}</button></div><small>{p.removing?tr('Click a placed sprite to remove only that instance. Esc cancels.','Klicke auf ein platziertes Sprite, um nur diese Instanz zu entfernen. Esc beendet den Modus.'):tr('Right-click a placed sprite to remove it. Undo restores the placement.','Rechtsklick auf ein platziertes Sprite entfernt es. Rückgängig stellt die Platzierung wieder her.')}</small></div>
  {tab==='scenes'&&<button disabled={busy||p.scenePlaying} onClick={()=>download()}>{tr('Export all · JSON','Alles exportieren · JSON')}</button>}
  {tab==='scenes'?<ValleyCutsceneEditor language={p.language} workspace={p.workspace} change={p.change} area={p.area} tile={p.tile} preview={p.previewScene} playing={p.scenePlaying}/>:<div className="valley-studio-body"><aside className="valley-studio-library">
  <h3>{tr('Asset library','Asset-Bibliothek')}</h3>
  <label>{tr('Search library','Bibliothek durchsuchen')}<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="tree / crop / prop…"/></label>
  <label>{tr('Category','Kategorie')}<select value={category} onChange={e=>setCategory(e.target.value as AssetCategory)}>{assetCategories.map(c=><option key={c} value={c}>{categoryLabels[c][de?1:0]}</option>)}</select></label>
  <label className="valley-lab-check"><input type="checkbox" checked={modifiedOnly} onChange={e=>setModifiedOnly(e.target.checked)}/>{tr('Local changes only','Nur lokale Änderungen')}</label>
  <div className="valley-asset-library" aria-label={tr('Workspace assets','Arbeitsassets')}>{library.map(a=><button key={a.id} disabled={busy} data-valley-asset={a.id} draggable={placeableId(a.id)&&!busy&&!p.scenePlaying} onDragStart={e=>startDrag(e,a.id)} onDragEnd={p.clearWorldMarker} aria-pressed={a.id===p.selected} title={a.id} onClick={()=>select(a.id)}><AssetThumbnail asset={a}/><span>{a.id}</span><small>{a.w}×{a.h} · {a.frames.length} F · {changed.has(a.id)?tr('Draft','Entwurf'):tr('Approved','Freigegeben')}</small></button>)}</div>
  <details className="valley-placeable-list"><summary>{tr('Placeable assets · drag into world','Platzierbare Assets · in Welt ziehen')}</summary><p>{tr('Drop an asset onto a tile. Existing decorations on that tile are replaced.','Ziehe ein Asset auf ein Feld. Vorhandene Dekoration auf diesem Feld wird ersetzt.')}</p><div className="valley-placeable-grid">{Array.from(new Set([...slotIds,...p.workspace.assets.map(a=>a.id)])).filter(id=>placeableId(id)&&id.includes(search.trim().toLowerCase())).map(id=><button type="button" key={id} draggable={!busy&&!p.scenePlaying} data-valley-drag-asset={id} onDragStart={e=>startDrag(e,id)} onDragEnd={p.clearWorldMarker} onClick={()=>add(id)}>{id}</button>)}</div></details>
  {!library.length&&<p>{tr('No matching assets. Add an original or create a sprite below.','Keine passenden Assets. Original hinzufügen oder unten ein Sprite erstellen.')}</p>}
  <label>{tr('Existing game asset','Vorhandenes Spielasset')}<select value={target} disabled={busy} onChange={e=>setTarget(e.target.value)}>{slotIds.filter(id=>id===target||id.includes(search.trim().toLowerCase())&&(category==='all'||assetCategory(id)===category)).map(id=><option key={id}>{id}</option>)}</select></label>
  <button data-valley-edit-original disabled={busy} onClick={()=>add(target)}>{tr('Edit original / override','Original bearbeiten / ersetzen')}</button>
  <details className="valley-lab-section"><summary>{tr('Create decoration','Dekoration erstellen')}</summary><div className="valley-lab-create"><label>{tr('New decoration','Neue Dekoration')}<input value={name} onChange={e=>setName(e.target.value)} maxLength={40}/></label>
   <div className="valley-lab-actions"><label>W<input type="number" min={1} max={96} value={w} onChange={e=>setW(Math.max(1,Math.min(96,Math.floor(Number(e.target.value)||1))))}/></label><label>H<input type="number" min={1} max={96} value={h} onChange={e=>setH(Math.max(1,Math.min(96,Math.floor(Number(e.target.value)||1))))}/></label></div>
   <button disabled={busy||!name.trim()} onClick={()=>add('prop-'+name.trim().toLowerCase().replace(/[^a-z0-9-]+/g,'-'),true)}>{tr('Create blank sprite','Leeres Sprite erstellen')}</button></div></details>
  <details open={!!pending||undefined} className="valley-lab-section"><summary>{tr('Packages & backup','Pakete & Sicherung')}</summary><div className="valley-section-content">
   <button disabled={busy} onClick={()=>download()}>{tr('Export all · JSON','Alles exportieren · JSON')}</button>
   <button disabled={busy||!current} onClick={()=>download(true)}>{tr('Export selected asset · JSON','Gewähltes Asset exportieren · JSON')}</button>
   <label className="valley-file">{tr('Import asset batch','Asset-Paket importieren')}<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadBundle(f);}}/></label>
   {pending&&summary&&<div className="valley-import-review" data-valley-import-review><strong>{pending.name}</strong><p>{tr('Preview only · nothing imported yet','Vorschau · noch nichts importiert')}</p><dl><dt>{tr('New assets','Neue Assets')}</dt><dd>{summary.added}</dd><dt>{tr('Changed IDs','Geänderte IDs')}</dt><dd>{summary.changed.length}</dd><dt>{tr('Identical assets','Identische Assets')}</dt><dd>{summary.unchanged}</dd><dt>{tr('Free placements','Freie Platzierungen')}</dt><dd>{summary.placements}</dd><dt>{tr('Occupied tiles','Belegte Felder')}</dt><dd>{summary.placementConflicts}</dd><dt>Cutscenes</dt><dd>{summary.scenes}</dd><dt>{tr('Scene conflicts','Szenenkonflikte')}</dt><dd>{summary.sceneConflicts}</dd></dl>
    {summary.changed.length>0&&<p className="valley-conflict-ids">{summary.changed.join(', ')}</p>}
    <label className="valley-lab-check"><input type="checkbox" checked={replaceBatch} onChange={e=>setReplaceBatch(e.target.checked)}/>{tr('Incoming entries replace matching local IDs and tiles','Import ersetzt gleiche lokale IDs und Felder')}</label>
    <p>{replaceBatch?tr('Incoming entries win. Other assets remain.','Import hat Vorrang. Andere Assets bleiben erhalten.'):tr('Local entries win. Only new IDs and free tiles are added.','Lokaler Stand hat Vorrang. Neue IDs und freie Felder werden ergänzt.')}</p>
    {importError&&<p role="alert">{importError}</p>}
    <div className="valley-lab-actions"><button data-valley-import-apply disabled={busy||!!importError} onClick={applyImport}>{tr('Apply import','Import übernehmen')}</button><button onClick={()=>setPending(null)}>{tr('Cancel','Abbrechen')}</button></div>
   </div>}
   <button disabled={busy} onClick={()=>{if(editorWindow().confirm(tr('Reset all local changes to the approved version?','Alle lokalen Änderungen auf die freigegebene Version zurücksetzen?'))){p.reset();select('');}}}>{tr('Reset workspace','Arbeitsstand zurücksetzen')}</button>
  </div></details></aside>
  <fieldset disabled={busy} className="valley-studio-editor"><legend>{current?.id??tr('Sprite editor','Sprite-Editor')}</legend>
  {!current&&<div className="valley-editor-empty"><h3>{tr('Choose your next asset','Wähle dein nächstes Asset')}</h3><p>{tr('Select a thumbnail, load a game original or create a decoration.','Wähle ein Vorschaubild, lade ein Spieloriginal oder erstelle eine Dekoration.')}</p></div>}
  {current&&<>
   <div className="valley-drawing">
    <div className="valley-lab-actions valley-zoom-tools"><strong>{tr('Canvas','Zeichenfläche')} · {current.w}×{current.h}</strong><button aria-pressed={grid} onClick={()=>setGrid(v=>!v)}>{tr('Grid','Raster')}</button><button disabled={current.frames.length<2} aria-pressed={onion} title={tr('Previous frame behind transparent pixels','Vorheriger Frame hinter transparenten Pixeln')} onClick={()=>setOnion(v=>!v)}>{tr('Onion skin','Zwiebelhaut')}</button></div>
    <div className="valley-lab-actions valley-zoom-tools"><button aria-label={tr('Zoom out','Verkleinern')} disabled={pixelZoom<=2} onClick={()=>setPixelZoom(v=>Math.max(2,v-2))}>−</button><input aria-label={tr('Canvas zoom','Zeichenzoom')} type="range" min={2} max={32} step={1} value={pixelZoom} onChange={e=>setPixelZoom(Number(e.target.value))}/><button data-valley-zoom-in aria-label={tr('Zoom in','Vergrößern')} disabled={pixelZoom>=32} onClick={()=>setPixelZoom(v=>Math.min(32,v+2))}>+</button><span data-valley-pixel-zoom={pixelZoom}>{pixelZoom}×</span></div>
    <div ref={drawingViewport} className="valley-lab-pixels" title="Ctrl + wheel" tabIndex={0} aria-label={tr('Scrollable drawing viewport','Scrollbare Zeichenfläche')}>
     <div className="valley-pixel-stage" style={{width:current.w*pixelZoom,height:current.h*pixelZoom}}>
      <canvas ref={edit} width={current.w} height={current.h} aria-label={tr('Pixel drawing surface','Pixel-Zeichenfläche')} onPointerDown={e=>{if(busy||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);stroke.current=null;strokeGroup.current=crypto.randomUUID();paint(e,true);}} onPointerMove={e=>{if(!busy&&e.currentTarget.hasPointerCapture(e.pointerId)&&e.buttons===1&&(collisionMode||brush!=='fill'&&brush!=='sample'))paint(e);}} onPointerUp={e=>{finishCollision(e);clearPointer();}} onPointerCancel={clearPointer} onLostPointerCapture={clearPointer}/>
      <canvas ref={ghost} className="valley-onion-skin" width={current.w} height={current.h} aria-hidden="true"/>
      {collisionMode&&[...shapes,...(dragRect?[dragRect]:[])].map((r,i)=><div key={i} className="valley-collision-rect" style={{left:r.x*pixelZoom,top:r.y*pixelZoom,width:r.w*pixelZoom,height:r.h*pixelZoom}}/>)}
      {grid&&pixelZoom>=5&&<div className="valley-pixel-grid" style={{backgroundSize:pixelZoom+'px '+pixelZoom+'px'}}/>}
     </div>
    </div>
    {!current.id.startsWith('farmer-')&&<div className="valley-lab-actions"><button data-valley-collision-mode aria-pressed={collisionMode} onClick={()=>{setCollisionMode(v=>!v);p.setShowCollision(true);}}>{tr('Collision mode','Kollisionsmodus')}</button><span>{shapes.length}/16</span></div>}
    {collisionMode&&<div className="valley-collision-tools"><p>{tr('Drag rectangles on the sprite. They are shared by every animation frame.','Rechtecke auf dem Sprite ziehen. Sie gelten für alle Animationsframes.')}</p><small>{current.collision===undefined?tr('Inherited default','Geerbter Standard'):tr('Custom collision','Eigene Kollision')}</small>{shapes.map((r,i)=><div key={i} className="valley-lab-actions"><span>#{i+1} · {r.x},{r.y} · {r.w}×{r.h}</span><button onClick={()=>setCollision(shapes.filter((_,j)=>i!==j))}>{tr('Remove','Entfernen')}</button></div>)}<div className="valley-lab-actions"><button onClick={()=>setCollision([])}>{tr('No collision','Keine Kollision')}</button><button onClick={()=>setCollision(undefined)}>{tr('Restore default','Standard laden')}</button></div></div>}
    <div className="valley-lab-actions valley-brush-tools"><input aria-label={tr('Brush color','Pinselfarbe')} type="color" value={color} onChange={e=>{setColor(e.target.value);setBrush('pen');setCollisionMode(false);}}/>{(['pen','erase','fill','sample'] as const).map((b,i)=><button key={b} aria-pressed={!collisionMode&&brush===b} onClick={()=>{setBrush(b);setCollisionMode(false);}}>{(de?['Pinsel','Radierer','Füllen','Pipette']:['Pen','Eraser','Fill','Pick'])[i]}</button>)}</div>
   </div>
   <details className="valley-lab-section"><summary>{tr('PNG, anchor & export','PNG, Anker & Export')}</summary><div className="valley-section-content"><label className="valley-file">{tr('Import PNG','PNG importieren')}<input type="file" accept="image/png,.png" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadPng(f);}}/></label>
   <label className="valley-lab-check"><input type="checkbox" checked={sheet} onChange={e=>setSheet(e.target.checked)}/>{tr('Sheet: use current frame dimensions','Spritesheet: aktuelle Framegröße verwenden')}</label>
   <div className="valley-lab-actions"><label>Anchor X<input type="number" min={0} max={current.w} value={current.ax} disabled={current.id.startsWith('terrain-')} onChange={e=>update({...current,ax:Math.max(0,Math.min(current.w,Math.floor(Number(e.target.value)||0)))})}/></label><label>Anchor Y<input type="number" min={0} max={current.h} value={current.ay} disabled={current.id.startsWith('terrain-')} onChange={e=>update({...current,ay:Math.max(0,Math.min(current.h,Math.floor(Number(e.target.value)||0)))})}/></label></div>
   <div className="valley-lab-actions"><button onClick={()=>void downloadPng()}>{tr('Frame PNG','Frame als PNG')}</button><button onClick={()=>void downloadPng(true)}>{tr('Spritesheet PNG','Spritesheet als PNG')}</button></div><small>{tr('PNG preserves native resolution and transparency. JSON also includes metadata and placements.','PNG bewahrt Originalauflösung und Transparenz. JSON enthält auch Metadaten und Platzierungen.')}</small></div></details>
   <h3>{tr('Animation','Animation')}</h3>
   <div className="valley-frame-timeline" aria-label={tr('Animation frames','Animationsframes')}>{current.frames.map((_,i)=><button key={i} data-valley-frame={i} aria-pressed={index===i} aria-label={tr('Frame','Frame')+' '+(i+1)} onClick={()=>{setFrame(i);setPlaying(false);}}><AssetThumbnail asset={current} frame={i}/><span>{i+1}</span></button>)}</div>
   <div className="valley-lab-animation"><canvas ref={preview} width={current.w} height={current.h} style={{aspectRatio:current.w+'/'+current.h}}/><div><strong>{tr('Frame','Frame')} {index+1}/{current.frames.length}</strong>{!p.motionEnabled&&<small>{tr('Reduced motion active','Reduzierte Bewegung aktiv')}</small>}{current.id==='tree'&&current.frames.length===1&&<small>{tr('Automatic wind active in world','Automatischer Wind in der Spielwelt aktiv')}</small>}<button disabled={!p.motionEnabled} aria-pressed={playing&&p.motionEnabled} onClick={()=>setPlaying(v=>!v)}>{playing&&p.motionEnabled?'Pause':tr('Play','Abspielen')}</button></div></div>
   <label>FPS: {current.fps}<input type="range" min={1} max={20} value={current.fps} onChange={e=>update({...current,fps:Number(e.target.value)})}/></label>
   <label>{tr('Frame','Frame')} {index+1}/{current.frames.length}<input type="range" min={0} max={Math.max(0,current.frames.length-1)} value={index} disabled={current.frames.length===1} onChange={e=>setFrame(Number(e.target.value))}/></label>
   <div className="valley-lab-actions"><button data-valley-frame-duplicate disabled={busy||current.frames.length>=16} onClick={()=>frameChange([...current.frames.slice(0,index+1),current.frames[index],...current.frames.slice(index+1)],index+1)}>{tr('Duplicate frame','Frame kopieren')}</button><button disabled={busy||current.frames.length>=16} onClick={()=>frameChange([...current.frames.slice(0,index+1),blankAsset(current.id,current.w,current.h).frames[0],...current.frames.slice(index+1)],index+1)}>{tr('Blank frame','Leerer Frame')}</button><button disabled={busy||current.frames.length===1} onClick={()=>frameChange(current.frames.filter((_,i)=>i!==index),Math.max(0,index-1))}>{tr('Delete frame','Frame löschen')}</button></div>
   <div className="valley-lab-actions"><button disabled={index===0} onClick={()=>reorder(index-1)}>{tr('Move earlier','Früher einordnen')}</button><button disabled={index===current.frames.length-1} onClick={()=>reorder(index+1)}>{tr('Move later','Später einordnen')}</button></div>
   <div className="valley-lab-actions"><button onClick={()=>update(transformFrame(current,index,'horizontal'))}>{tr('Mirror frame horizontally','Frame horizontal spiegeln')}</button><button onClick={()=>update(transformFrame(current,index,'vertical'))}>{tr('Mirror frame vertically','Frame vertikal spiegeln')}</button></div><small>{tr('Mirroring changes pixels only; anchors and collisions stay fixed.','Spiegeln ändert nur Pixel; Anker und Kollisionen bleiben fest.')}</small>
   <h3>{tr('World & asset','Welt & Asset')}</h3>
   <label className="valley-lab-check"><input type="checkbox" checked={p.showCollision} onChange={e=>p.setShowCollision(e.target.checked)}/>{tr('Show collisions in world','Kollisionen in der Spielwelt anzeigen')}</label>
   {current.id.startsWith('prop-')&&<div className="valley-lab-actions"><button aria-pressed={p.placing} onClick={()=>{p.setPlacing(!p.placing);p.setRemoving(false);}}>{tr('Place in current area','Im aktuellen Gebiet platzieren')}</button></div>}
   <button disabled={busy} onClick={()=>{if(editorWindow().confirm(tr('Restore the approved asset or procedural original? Local edits will be discarded.','Freigegebene Grafik oder prozedurales Original wiederherstellen? Lokale Änderungen gehen verloren.'))){if(p.restoreAsset(current.id))select('');}}}>{tr('Restore approved asset','Freigegebenes Asset laden')}</button>
   <button disabled={busy} onClick={()=>{if(editorWindow().confirm(tr('Remove this asset and its placements?','Dieses Asset und seine Platzierungen entfernen?'))){p.change(old=>removeAsset(old,current.id));select('');}}}>{tr('Remove asset / restore original','Asset entfernen / Original wiederherstellen')}</button>
  </>}
  </fieldset></div>}
 </div>;
}
