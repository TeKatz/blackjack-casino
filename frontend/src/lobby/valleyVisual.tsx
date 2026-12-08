import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import type {Stack} from './valleyFarmBridge';
export type Gain={id:string;count:number};
export function inventoryGains(before:readonly Stack[],after:readonly Stack[]):Gain[]{
 const counts=new Map<string,number>();
 for(const s of before)counts.set(s.id,(counts.get(s.id)??0)-s.count);
 for(const s of after)counts.set(s.id,(counts.get(s.id)??0)+s.count);
 return [...counts].filter(([,n])=>n>0).map(([id,count])=>({id,count}));
}
export const uiArt=(name:string)=>'./valley/ui/'+name+'.png';
export function ValleyUiIcon({name}:{name:'gold'|'sun'|'moon'|'rain'|'key-e'}){
 return <img className="valley-ui-icon" src={uiArt(name)} alt="" aria-hidden="true" draggable={false}/>;
}
export function useAnimatedValue(value:number,motion:boolean){
 const [shown,setShown]=useState(value),ref=useRef(value);
 useEffect(()=>{
  if(!motion||window.matchMedia('(prefers-reduced-motion: reduce)').matches){ref.current=value;setShown(value);return;}
  const from=ref.current;if(from===value)return;
  let raf=0;const start=performance.now();
  function animate(now:number){const t=Math.min(1,(now-start)/320);const n=Math.round(from+(value-from)*(1-(1-t)**3));ref.current=n;setShown(n);if(t<1)raf=requestAnimationFrame(animate);}
  raf=requestAnimationFrame(animate);return()=>cancelAnimationFrame(raf);
 },[value,motion]);
 return motion?shown:value;
}

/** Retain a closing dialog just long enough for its visual exit; never retain interactive controls. */
export function ValleyDialogPresence({open,motion,children}:{open:boolean;motion:boolean;children:ReactNode}){
 const previous=useRef<ReactNode>(null),[exiting,setExiting]=useState(false);
 const animate=motion&&(typeof window==='undefined'||!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useLayoutEffect(()=>{if(open)previous.current=children;},[open,children]);
 useLayoutEffect(()=>{
  if(open){setExiting(false);return;}
  if(!animate||!previous.current){previous.current=null;setExiting(false);return;}
  setExiting(true);
  const timer=window.setTimeout(()=>{previous.current=null;setExiting(false);},160);
  return()=>window.clearTimeout(timer);
 },[open,animate]);
 if(!open&&(!animate||!exiting))return null;
 return <div className={open?'valley-dialog-presence':'valley-dialog-presence valley-dialog-leaving'} inert={!open} aria-hidden={!open||undefined}>{open?children:previous.current}</div>;
}
export function movementDirection(sx:number,sy:number,previous:number):number{
 if(!sx&&!sy)return previous;
 if(sx&&sy){
  const px=Math.cos(previous),py=Math.sin(previous);
  if(Math.abs(px)>=Math.abs(py)&&Math.sign(px)===Math.sign(sx))return sx>0?0:Math.PI;
  if(Math.abs(py)>Math.abs(px)&&Math.sign(py)===Math.sign(sy))return sy>0?Math.PI/2:-Math.PI/2;
  return sy>0?Math.PI/2:-Math.PI/2;
 }
 return Math.atan2(sy,sx);
}

export function ValleyCoinCounter({value,language,motion}:{value:number;language:'de'|'en';motion:boolean}){
 const shown=useAnimatedValue(value,motion);
 const format=(n:number)=>n.toLocaleString(language==='de'?'de-DE':'en-US')+' M';
 return <span aria-label={format(value)}>{format(shown)}</span>;
}
