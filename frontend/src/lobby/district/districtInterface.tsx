import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';

// Shared UI timing: one bounded animation per value, no timers on unchanged values.
export function AnimatedValue({value,format,motion,reactive=false}:{value:number;format:(v:number)=>string;motion:boolean;reactive?:boolean}){
 const ref=useRef<HTMLSpanElement>(null),current=useRef(value),previous=useRef(value);
 useLayoutEffect(()=>{
  const el=ref.current;if(!el)return;
  const before=previous.current;previous.current=value;
  const from=current.current;
  if(!motion||format(from)===format(value)){current.current=value;el.textContent=format(value);return;}
  const start=performance.now();let frame=0;
  let pulse:Animation|undefined;
  if(reactive&&format(before)!==format(value)&&typeof el.animate==='function'){
   const color=value>before?'#b9efbd':'#f1bc86',rest=getComputedStyle(el).color;
   pulse=el.animate([{color,textShadow:'0 0 8px '+color+'70'},{color:rest,textShadow:'none'}],{duration:680,easing:'ease-out'});
  }
  el.textContent=format(from);
  const draw=(now:number)=>{const t=Math.min(1,(now-start)/440);current.current=from+(value-from)*(1-Math.pow(1-t,3));el.textContent=format(current.current);if(t<1)frame=requestAnimationFrame(draw);};
  frame=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(frame);pulse?.cancel();};
 },[value,format,motion,reactive]);
 return <span className="district-animated-value" ref={ref}>{format(current.current)}</span>;
}
export const percent=(n:number)=>Math.round(n)+'%';

// Retain the last visible subtree for the exit transition only. Inert immediately
// blocks pointer and keyboard interaction, independently of visual animation.
export function UiPresence({show,motion,children,className}:{show:boolean;motion:boolean;children:ReactNode;className:string}){
 const [retained,setRetained]=useState(show),last=useRef(children);
 if(show)last.current=children;
 useEffect(()=>{
  if(show){setRetained(true);return;}
  if(!motion){setRetained(false);return;}
  const id=window.setTimeout(()=>setRetained(false),260);return()=>window.clearTimeout(id);
 },[show,motion]);
 if(!show&&(!retained||!motion))return null;
 return <div className={'district-ui-presence '+className} data-visible={show} inert={!show} aria-hidden={!show}>{show?children:last.current}</div>;
}

const paths:Record<string,ReactNode>={
 locate:<><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></>,
 markers:<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
 footprints:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="12" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 19h7"/></>,
 mega:<><path d="M2 21h20M4 21V10h5v11m2 0V3h5v18m2 0V7h4v14M13.5 6v2m0 3v2m0 3v2M6.5 13v2m0 2v2M20 10v2m0 3v2"/></>,
 bus:<><rect x="5" y="3" width="14" height="16" rx="3"/><path d="M5 11h14M8 3v8M16 3v8M8 19v2M16 19v2M8 15h.01M16 15h.01"/></>,
 treasury:<><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M16 14h2"/></>,
 residents:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5"/></>,
 happiness:<><circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/></>,
 jobs:<><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12l9 3 9-3M12 12v4"/></>,
 power:<path d="m13 2-9 12h7l-1 8 10-12h-8l1-8Z"/>,
 water:<path d="M12 3C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-12Z"/>,
 residential:<><path d="m3 11 9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/></>,
 commercial:<><path d="M4 10v11h16V10M3 10l2-7h14l2 7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-6h6v6"/></>,
 airport:<><path d="M12 3v18M12 7l8 6v3l-8-3-8 3v-3zM12 18l4 3M12 18l-4 3"/></>,
 waterfront:<><path d="M3 16c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0M3 20c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0M4 13h16l-3 3H7zM12 3v10M12 4l5 6h-5"/></>,
 infrastructure:<><path d="M6 3 3 21M18 3l3 18M12 3v3m0 4v4m0 4v3"/></>,
 nature:<><path d="M12 22v-6M5 16h14l-4-5h3l-6-9-6 9h3l-4 5Z"/></>,
 industrial:<><path d="M3 21V10l7-4v7l7-4v12H3ZM17 12h4V3h-4M7 17h1m4 0h1"/></>,
 services:<><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3ZM12 8v7m-3-3h6"/></>,
 utilities:<><path d="m13 2-9 12h7l-1 8 10-12h-8l1-8Z"/></>,
 projects:<><path d="M3 21h18M5 21V8h7V3h7v18M8 12h1m-1 4h1m6-9h1m-1 5h1m-1 5h1"/></>,
 check:<path d="m5 12 5 5L20 7"/>,
 'police-station':<><path d="M12 2 4 5v7c0 5 8 10 8 10s8-5 8-10V5l-8-3Z"/><path d="m12 7 1.4 3 3.3.4-2.4 2.3.6 3.3-2.9-1.6L9 16l.6-3.3-2.4-2.3 3.4-.4L12 7Z"/></>,
 'fire-station':<path d="M12 2c1 6-5 7-5 12 0 2 1 4 2 4-1-3 3-4 3-7 4 4 6 6 3 10 6-2 7-8 3-13-1 3-2 3-2 3 1-5-4-9-4-9Z"/>,
 hospital:<><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/></>,
 school:<><path d="m2 8 10-5 10 5-10 5L2 8Zm4 2v7c4 3 8 3 12 0v-7m4-2v9"/></>,
 food:<><path d="M5 21 19 3M8 17C2 15 3 10 3 10c6 0 7 3 5 7ZM12 12c-5-2-3-7-3-7 5 1 6 4 3 7ZM9 16c3-5 9-3 9-3-1 5-5 6-9 3ZM14 10c2-5 7-4 7-4-1 5-4 6-7 4Z"/></>,
 consumer:<><rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></>,
 materials:<><path d="m3 8 9-5 9 5v8l-9 5-9-5V8Zm0 0 9 5 9-5M12 13v8M7 5.5l9 5"/></>,
 industrialGoods:<><circle cx="12" cy="12" r="3"/><path d="m9 3 1 3h4l1-3 4 2-1 3 2 3 3 1-1 4-3-1-3 3v3h-5l-1-3-3-2-3 1-2-4 3-2V8L3 6l3-3 3 1Z"/></>,
 metals:<path d="m7 4-5 8 5 8h10l5-8-5-8H7Zm0 0 5 8 5-8M2 12h20m-10 0-5 8m5-8 5 8"/>,
 technology:<><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/></>,
 chapter:<><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/></>,
 arrow:<path d="m9 6 6 6-6 6"/>
};
export function UiIcon({name}:{name:string}){return <svg className="district-ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]??paths.projects}</svg>;}
export function useReducedMotion(){
 const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{if(typeof window.matchMedia!=='function')return;const q=window.matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReduced(q.matches);q.addEventListener('change',change);change();return()=>q.removeEventListener('change',change);},[]);
 return reduced;
}

/** Visit-local history from committed simulation time, never an independent polling loop. */
export function HudHistory({value,seconds,label}:{value:number;seconds:number;label:string}){
 const [samples,setSamples]=useState<readonly {time:number;value:number}[]>([]);
 useEffect(()=>{
  if(!Number.isFinite(value)||!Number.isFinite(seconds))return;
  setSamples(old=>{
   const last=old[old.length-1];
   if(last&&seconds>=last.time&&seconds-last.time<5)return old;
   const prior=last&&seconds>=last.time?old:[];
   return [...prior.filter(p=>seconds-p.time<=120),{time:seconds,value}].slice(-25);
  });
 },[seconds,value]);
 if(samples.length<2)return <span className="district-hud-history" aria-hidden="true"/>;
 const values=samples.map(p=>p.value),lo=Math.min(...values),hi=Math.max(...values),span=hi-lo;
 const first=samples[0].time,last=samples[samples.length-1].time;
 const points=samples.map(p=>((p.time-first)/Math.max(1,last-first)*58).toFixed(2)+','+(span?16-(p.value-lo)/span*13:9).toFixed(2)).join(' ');
 return <svg className="district-hud-history" viewBox="0 0 58 18" preserveAspectRatio="none" role="img" aria-label={label}><title>{label}</title><path d={'M0 18 L'+points.replaceAll(' ',' L')+' L58 18 Z'} fill="currentColor" opacity=".14"/><polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/></svg>;
}
