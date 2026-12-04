import {useEffect,useRef,useMemo} from 'react';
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
export function InventorySlots({items,capacity,catalog,language,workspace,selected,onSelect,disabled=false,hotbar=false}:{items:readonly Stack[];capacity:number;catalog:readonly ItemDef[];language:'de'|'en';workspace:Workspace;selected:string;onSelect:(s:Stack)=>void;disabled?:boolean;hotbar?:boolean}){
 return <div className={hotbar?'valley-hotbar':'valley-inventory-grid'}>
  {Array.from({length:capacity},(_,i)=>{
   const s=items[i],def=s?catalog.find(d=>d.id===s.id):undefined,name=def?(language==='de'?def.de:def.en):language==='de'?'Leer':'Empty';
   return <button type="button" className="valley-inventory-slot" key={i} title={name+(s?' · '+s.count:'')} aria-label={name+(s?' '+s.count:'')} aria-pressed={!!s&&s.id===selected} disabled={disabled||!s} onClick={()=>s&&onSelect(s)}>
    {hotbar&&<small className="valley-slot-key">{(i+1)%10}</small>}
    {s&&<><ItemIcon id={s.id} workspace={workspace}/>{s.count>1&&<span className="valley-stack-count">{s.count}</span>}</>}
   </button>;
  })}
 </div>;
}
