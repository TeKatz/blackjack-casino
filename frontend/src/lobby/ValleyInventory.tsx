import {useEffect,useRef,useMemo,useState} from 'react';
import {frameCanvas,type Workspace} from './valleyAssets';
import {makeDefaultAsset} from './valleyWorld';
import type {ItemDef,Stack} from './valleyFarmBridge';
const defaults=new Map<string,ReturnType<typeof makeDefaultAsset>>();
function itemArt(id:string,workspace:Workspace){
 const slot='prop-icon-'+id,a=workspace.assets.find(a=>a.id===slot);
 if(a)return a;
 let art=defaults.get(slot);if(!art){art=makeDefaultAsset(slot);defaults.set(slot,art);}
 return art;
}
export function ItemIcon({id,workspace}:{id:string;workspace:Workspace}){
 const ref=useRef<HTMLCanvasElement>(null),art=useMemo(()=>itemArt(id,workspace),[id,workspace]);
 useEffect(()=>{const c=ref.current?.getContext('2d');if(!c)return;c.clearRect(0,0,art.w,art.h);c.imageSmoothingEnabled=false;c.drawImage(frameCanvas(art,0),0,0);},[art]);
 return <canvas className="valley-item-icon" ref={ref} width={art.w} height={art.h} aria-hidden="true"/>;
}
export function stackAt(items:readonly Stack[],index:number,fixed:boolean):Stack|undefined{
 return fixed?items.find(s=>s.slot===index):items[index];
}
type Props={items:readonly Stack[];capacity:number;catalog:readonly ItemDef[];language:'de'|'en';workspace:Workspace;selected:string;selectedSlot?:number;onSelect:(s:Stack|undefined,index:number)=>void;disabled?:boolean;hotbar?:boolean;fixed?:boolean;onMove?:(from:number,to:number,id:string)=>void;onQuickTransfer?:(s:Stack)=>void};
export function InventorySlots({items,capacity,catalog,language,workspace,selected,selectedSlot,onSelect,disabled=false,hotbar=false,fixed=false,onMove,onQuickTransfer}:Props){
 const drag=useRef<number|null>(null),[over,setOver]=useState<number|null>(null);
 const de=language==='de';
 function endDrag(){drag.current=null;setOver(null);}
 return <div className={hotbar?'valley-hotbar':'valley-inventory-grid'}>
  {Array.from({length:capacity},(_,i)=>{
   const s=stackAt(items,i,fixed),def=s?catalog.find(d=>d.id===s.id):undefined,name=def?(de?def.de:def.en):de?'Leer':'Empty';
   const active=fixed?i===selectedSlot:!!s&&s.id===selected;
   const details=[def?.energy?('+'+def.energy+' '+(de?'Energie':'energy')):'',def?.sellPrice?(def.sellPrice+' M'):'',def?.growthDays&&s?.id.startsWith('seed-')?(def.growthDays+' '+(de?'Gießtage':'watered days')):''].filter(Boolean).join(' · ');
   return <button type="button" className={'valley-inventory-slot'+(over===i?' valley-slot-drop':'')} key={i} data-valley-slot={i} data-valley-item={s?.id??''} aria-label={name+(s?' · '+s.count:'')+(details?' · '+details:'')} aria-pressed={active} disabled={disabled||(!s&&!fixed)} draggable={!!s&&!!onMove&&!disabled}
    onDragStart={e=>{if(!s||!onMove||disabled){e.preventDefault();return;}drag.current=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','valley-slot:'+i);}}
    onDragOver={e=>{if(onMove&&drag.current!==null&&!disabled){e.preventDefault();e.dataTransfer.dropEffect='move';setOver(i);}}}
    onDragLeave={()=>setOver(v=>v===i?null:v)} onDragEnd={endDrag}
    onDrop={e=>{e.preventDefault();const from=drag.current,source=from===null?undefined:stackAt(items,from,fixed);endDrag();if(from!==null&&from!==i&&source&&!disabled)onMove?.(from,i,source.id);}}
    onKeyDown={e=>{if(!s||!onMove||!e.altKey||disabled)return;const delta=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-6:e.key==='ArrowDown'?6:0;if(delta&&i+delta>=0&&i+delta<capacity){e.preventDefault();e.stopPropagation();onMove(i,i+delta,s.id);}}}
    onContextMenu={e=>{if(s&&onQuickTransfer&&!disabled){e.preventDefault();onQuickTransfer(s);}}}
    onClick={e=>{if(s&&e.shiftKey&&onQuickTransfer)onQuickTransfer(s);else onSelect(s,i);}}>
    {hotbar&&<small className="valley-slot-key">{(i+1)%10}</small>}
    {s&&<><ItemIcon id={s.id} workspace={workspace}/>{s.count>1&&<span className="valley-stack-count">{s.count}</span>}<span className="valley-slot-tooltip" aria-hidden="true"><b>{name} ×{s.count}</b>{details&&<small>{details}</small>}</span></>}
   </button>;
  })}
 </div>;
}
