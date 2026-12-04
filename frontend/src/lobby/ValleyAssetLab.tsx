import {useEffect,useRef,useState} from 'react';
import {animationFrame,blankAsset,emptyWorkspace,exportWorkspace,frameCanvas,importPng,MAX_WORKSPACE_BYTES,paintPixel,parseWorkspace,putAsset,removeAsset,slotIds,STORAGE_KEY,validateWorkspace,validId,type PixelAsset,type Workspace} from './valleyAssets';
import {makeDefaultAsset} from './valleyWorld';

export function useValleyWorkspace(){
 const [initial]=useState(()=>{
  try{const raw=localStorage.getItem(STORAGE_KEY);return {workspace:raw?parseWorkspace(raw):emptyWorkspace(),local:!!raw,error:''};}
  catch{return {workspace:emptyWorkspace(),local:true,error:'Local workspace could not be loaded. Export or import a backup before replacing it.'};}
 });
 const [workspace,setWorkspace]=useState(initial.workspace),[status,setStatus]=useState(initial.error);
 const ref=useRef(workspace),local=useRef(initial.local),approved=useRef(emptyWorkspace());
 useEffect(()=>{
  let active=true;
  fetch('./valley/approved.json').then(r=>{if(!r.ok)throw Error('Approved assets unavailable');return r.text();}).then(raw=>{
   if(!active)return;const w=parseWorkspace(raw);approved.current=w;if(!local.current){ref.current=w;setWorkspace(w);}
  }).catch(()=>{if(active&&!local.current)setStatus('Approved assets unavailable; using built-in art.');});
  return()=>{active=false;};
 },[]);
 function change(fn:(w:Workspace)=>Workspace){
  try{
   const next=fn(ref.current);if(next===ref.current)return true;validateWorkspace(next);const raw=JSON.stringify(next);
   if(raw.length>MAX_WORKSPACE_BYTES)throw Error('Workspace size limit reached');
   ref.current=next;local.current=true;setWorkspace(next);
   try{localStorage.setItem(STORAGE_KEY,raw);setStatus('');}catch{setStatus('Local storage full or unavailable. Export a backup before closing the game.');}
   return true;
  }catch(e){setStatus(e instanceof Error?e.message:'Invalid change');return false;}
 }
 function reset(){change(()=>approved.current);}
 return {workspace,change,status,setStatus,reset};
}
type Props={language:'de'|'en';workspace:Workspace;change:(fn:(w:Workspace)=>Workspace)=>boolean;status:string;setStatus:(s:string)=>void;reset:()=>void;selected:string;setSelected:(s:string)=>void;placing:boolean;setPlacing:(b:boolean)=>void;removing:boolean;setRemoving:(b:boolean)=>void};
export function ValleyAssetLab(p:Props){
 const de=p.language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [target,setTarget]=useState('tree'),[name,setName]=useState('flower'),[w,setW]=useState(16),[h,setH]=useState(24);
 const [frame,setFrame]=useState(0),[color,setColor]=useState('#e9c574'),[erase,setErase]=useState(false),[playing,setPlaying]=useState(true);
 const [sheet,setSheet]=useState(false),[busy,setBusy]=useState(false),[undo,setUndo]=useState<PixelAsset|null>(null);
 const edit=useRef<HTMLCanvasElement>(null),preview=useRef<HTMLCanvasElement>(null);
 const current=p.workspace.assets.find(a=>a.id===p.selected),index=current?Math.min(frame,current.frames.length-1):0;
 const stroke=useRef<PixelAsset|null>(null);
 function select(id:string){p.setSelected(id);setFrame(0);setUndo(null);p.setPlacing(false);p.setRemoving(false);}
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
  const draw=(now:number)=>{c.clearRect(0,0,current.w,current.h);c.drawImage(frameCanvas(current,playing?animationFrame(current,now/1000,true):index),0,0);if(playing)raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
 },[current,index,playing]);
 function paint(e:React.PointerEvent<HTMLCanvasElement>){
  if(!current)return;const rect=e.currentTarget.getBoundingClientRect();
  const x=Math.floor((e.clientX-rect.left)*current.w/rect.width),y=Math.floor((e.clientY-rect.top)*current.h/rect.height);
  p.change(old=>{const a=old.assets.find(a=>a.id===current.id);if(!a)return old;const next=paintPixel(a,index,x,y,erase?null:color);return next===a?old:putAsset(old,next);});
 }
 async function loadPng(file:File){
  if(!current||busy)return;setBusy(true);
  try{const imported=await importPng(file,current,sheet);setUndo(current);if(update(imported))setFrame(0);}
  catch(e){p.setStatus(e instanceof Error?e.message:'Import failed');}finally{setBusy(false);}
 }
 async function loadBundle(file:File){
  if(busy)return;setBusy(true);
  try{if(file.size>MAX_WORKSPACE_BYTES)throw Error('Workspace too large');const next=parseWorkspace(await file.text());
   if(p.workspace.assets.length&&!window.confirm(tr('Replace the current workspace? Export a backup first if needed.','Aktuellen Arbeitsstand ersetzen? Sichere bei Bedarf zuerst einen Export.')))return;
   if(p.change(()=>next))select(next.assets[0]?.id??'');
  }catch(e){p.setStatus(e instanceof Error?e.message:'Import failed');}finally{setBusy(false);}
 }
 function download(){
  try{const blob=new Blob([exportWorkspace(p.workspace)],{type:'application/json'});const url=URL.createObjectURL(blob);
   const a=document.createElement('a');a.href=url;a.download='midnight-valley-assets-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
   p.setStatus(tr('Export requested. Check the saved file before closing.','Export ausgelöst. Prüfe die gespeicherte Datei vor dem Schließen.'));
  }catch(e){p.setStatus(e instanceof Error?e.message:'Export failed');}
 }
 function frameChange(frames:string[],next:number){if(!current)return;setUndo(current);if(update({...current,frames}))setFrame(next);}
 return <div className="valley-lab">
  <h2>{tr('Asset Lab','Asset Lab')}</h2><p>{tr('Local drafts only. Edits appear in the farm immediately.','Nur lokale Entwürfe. Änderungen erscheinen direkt auf der Farm.')}</p>
  <div className="valley-lab-actions"><button disabled={busy} onClick={download}>{tr('Export all','Alles exportieren')}</button><label className="valley-file">{tr('Import bundle (replace)','Paket laden (ersetzen)')}<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadBundle(f);}}/></label></div>
  <small>{p.workspace.assets.length} {tr('assets','Assets')} · {p.workspace.placements.length} {tr('placements','Platzierungen')}</small>
  <label>{tr('Existing game asset','Vorhandenes Spielasset')}<select value={target} onChange={e=>setTarget(e.target.value)}>{slotIds.map(id=><option key={id}>{id}</option>)}</select></label>
  <button disabled={busy} onClick={()=>add(target)}>{tr('Edit original / override','Original bearbeiten / ersetzen')}</button>
  <div className="valley-lab-create"><label>{tr('New decoration','Neue Dekoration')}<input value={name} onChange={e=>setName(e.target.value)} maxLength={40}/></label>
   <div className="valley-lab-actions"><label>W<input type="number" min={1} max={96} value={w} onChange={e=>setW(Math.max(1,Math.min(96,Math.floor(Number(e.target.value)||1))))}/></label><label>H<input type="number" min={1} max={96} value={h} onChange={e=>setH(Math.max(1,Math.min(96,Math.floor(Number(e.target.value)||1))))}/></label></div>
   <button disabled={busy} onClick={()=>add('prop-'+name.trim().toLowerCase().replace(/[^a-z0-9-]+/g,'-'),true)}>{tr('Create blank sprite','Leeres Sprite erstellen')}</button></div>
  <label>{tr('Workspace asset','Arbeitsasset')}<select value={current?.id??''} onChange={e=>select(e.target.value)}><option value="">{tr('Choose…','Wählen…')}</option>{p.workspace.assets.map(a=><option key={a.id}>{a.id}</option>)}</select></label>
  {current&&<>
   <div className="valley-lab-pixels"><canvas ref={edit} width={current.w} height={current.h} style={{aspectRatio:current.w+'/'+current.h,width:"min(100%, "+Math.min(240,240*current.w/current.h)+"px)"}} aria-label={tr('Pixel drawing surface','Pixel-Zeichenfläche')} onPointerDown={e=>{if(busy)return;e.currentTarget.setPointerCapture(e.pointerId);stroke.current=current;setUndo(current);paint(e);}} onPointerMove={e=>{if(!busy&&stroke.current&&e.currentTarget.hasPointerCapture(e.pointerId))paint(e);}} onPointerUp={()=>{stroke.current=null;}} onPointerCancel={()=>{stroke.current=null;}} onLostPointerCapture={()=>{stroke.current=null;}}/></div>
   <div className="valley-lab-actions"><input aria-label={tr('Brush color','Pinselfarbe')} type="color" value={color} onChange={e=>{setColor(e.target.value);setErase(false);}}/><button aria-pressed={erase} onClick={()=>setErase(e=>!e)}>{tr('Erase','Radierer')}</button><button disabled={!undo||busy} onClick={()=>{if(undo&&update(undo)){setUndo(null);setFrame(f=>Math.min(f,undo.frames.length-1));}}}>{tr('Undo','Rückgängig')}</button></div>
   <label className="valley-file">{tr('Import PNG','PNG importieren')}<input type="file" accept="image/png,.png" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadPng(f);}}/></label>
   <label className="valley-lab-check"><input type="checkbox" checked={sheet} onChange={e=>setSheet(e.target.checked)}/>{tr('Sheet: use current frame dimensions','Spritesheet: aktuelle Framegröße verwenden')}</label>
   <div className="valley-lab-actions"><label>Anchor X<input type="number" min={0} max={current.w} value={current.ax} disabled={current.id.startsWith('terrain-')} onChange={e=>update({...current,ax:Math.max(0,Math.min(current.w,Math.floor(Number(e.target.value)||0)))})}/></label><label>Anchor Y<input type="number" min={0} max={current.h} value={current.ay} disabled={current.id.startsWith('terrain-')} onChange={e=>update({...current,ay:Math.max(0,Math.min(current.h,Math.floor(Number(e.target.value)||0)))})}/></label></div>
   <div className="valley-lab-animation"><canvas ref={preview} width={current.w} height={current.h} style={{aspectRatio:current.w+'/'+current.h}}/><div><strong>{tr('Animation','Animation')}</strong><button aria-pressed={playing} onClick={()=>setPlaying(v=>!v)}>{playing?'Pause':tr('Play','Abspielen')}</button></div></div>
   <label>FPS: {current.fps}<input type="range" min={1} max={20} value={current.fps} onChange={e=>update({...current,fps:Number(e.target.value)})}/></label>
   <label>{tr('Frame','Frame')} {index+1}/{current.frames.length}<input type="range" min={0} max={Math.max(0,current.frames.length-1)} value={index} disabled={current.frames.length===1} onChange={e=>setFrame(Number(e.target.value))}/></label>
   <div className="valley-lab-actions"><button disabled={busy||current.frames.length>=16} onClick={()=>frameChange([...current.frames.slice(0,index+1),current.frames[index],...current.frames.slice(index+1)],index+1)}>{tr('Duplicate frame','Frame kopieren')}</button><button disabled={busy||current.frames.length===1} onClick={()=>frameChange(current.frames.filter((_,i)=>i!==index),Math.max(0,index-1))}>{tr('Delete frame','Frame löschen')}</button></div>
   {current.id.startsWith('prop-')&&<div className="valley-lab-actions"><button aria-pressed={p.placing} onClick={()=>{p.setPlacing(!p.placing);p.setRemoving(false);}}>{tr('Place on farm','Auf Farm platzieren')}</button><button aria-pressed={p.removing} onClick={()=>{p.setRemoving(!p.removing);p.setPlacing(false);}}>{tr('Remove placement','Platzierung löschen')}</button></div>}
   <button disabled={busy} onClick={()=>{if(window.confirm(tr('Remove this asset and its placements?','Dieses Asset und seine Platzierungen entfernen?'))){p.change(old=>removeAsset(old,current.id));select('');}}}>{tr('Remove asset / restore original','Asset entfernen / Original wiederherstellen')}</button>
  </>}
  <button disabled={busy} onClick={()=>{if(window.confirm(tr('Reset all local changes to the approved version?','Alle lokalen Änderungen auf die freigegebene Version zurücksetzen?'))){p.reset();select('');}}}>{tr('Reset workspace','Arbeitsstand zurücksetzen')}</button>
  {p.status&&<p role="status" className="valley-lab-status">{p.status}</p>}
 </div>;
}
