import {useEffect,useState} from 'react';
import {decode} from './terrain';
import {goals,landscapes,restoreProgress} from './discovery';
import type {Start} from './discovery';
import type {GameStatistics} from '../lobby/recordsBridge';

export type Selection=Start & {key?:string};
export function slots(profile?:string){
 return [0,1,2].map(index=>{
  const key=profile?'little-worlds.v1.'+profile+(index?'.'+index:''):undefined;
  try{
   const raw=key&&localStorage.getItem(key);
   if(!raw)return {key,index,invalid:false};
   if(!decode(raw,6*96*96+2))throw Error('map');
   const data=JSON.parse(raw);
   const p=restoreProgress({name:'Gaia',creative:true,seed:data.seed},data.progress);
   return {key,index,invalid:false,planet:{...p,seed:Number(data.seed)}};
  }catch{return {key,index,invalid:true};}
 });
}
export function worldStatistics(profile:string|undefined,de:boolean):GameStatistics[]{
 if(!profile)return [];
 const worlds=slots(profile).flatMap(s=>s.planet?[s.planet]:[]);
 if(!worlds.length)return [];
 const sum=(values:number[])=>String(values.reduce((a,b)=>a+b,0));
 return [{id:'little-worlds',title:'Little Worlds',category:'relaxed',positive:false,net:null,
  metrics:[
   {label:de?'Welten':'Worlds',value:String(worlds.length)},
   {label:de?'Spielziele':'Milestones',value:sum(worlds.map(p=>p.done.length))},
   {label:de?'Erforscht':'Researched',value:sum(worlds.map(p=>p.tech.length))},
   {label:de?'Artenlinien':'Lineages',value:sum(worlds.map(p=>p.best.lines))},
   {label:de?'Geburten':'Births',value:sum(worlds.map(p=>p.best.births))},
   {label:de?'Tierrekord':'Peak population',value:String(Math.max(...worlds.map(p=>p.best.animals)))}
  ]}];
}
export function Observatory({profile,de,enter,back}:{profile?:string;de:boolean;enter:(s:Selection)=>void;back:()=>void}){
 const t=(a:string,b:string)=>de?a:b;
 const [sea,tide]=useState(0);
 const [list]=useState(()=>slots(profile));
 const [slot,pick]=useState<number|null>(null),[creative,mode]=useState(false);
 const [name,rename]=useState('Gaia'),[seed,change]=useState('273');
 const cancel=()=>slot===null?back():pick(null);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();cancel();}};
  window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);
 });
 return <main className="lw lw-home">
  <button onClick={cancel}>‹ {slot===null?'Lobby':t('Zurück','Back')}</button>
  <section>
   <small>THE MIDNIGHT CLUB　 /　 RELAXED　 ·　 1.0</small>
   <h1>Little Worlds</h1>
   {slot===null?<><p>{t('Forme Kontinente. Beobachte das Leben. Entdecke neue Arten.','Shape continents. Watch life unfold. Discover new species.')}</p>
   {list.map(({index,key,planet,invalid})=><button className="lw-slot" key={index} disabled={invalid}
    onClick={()=>{if(planet)enter({key,seed:planet.seed,name:planet.name,creative:planet.creative});
     else{pick(index);rename(['Gaia','Avelon','Nivalis'][index]);change(['273','812','7286'][index]);}}}>
     <span>0{index+1}</span><div><strong>{invalid?t('Speicherstand unlesbar','Save unavailable'):planet?.name??t('Neue Welt','New world')}</strong>
     {planet&&<p>{planet.creative?t('Kreativ','Creative'):t('Entdeckung','Discovery')} · Seed {planet.seed} · {planet.done.length}/{goals.length} {t('Ziele','goals')}</p>}</div>
     <b>{planet?'▶':'＋'}</b>
   </button>)}
   <p>{profile?t('Automatische Speicherung auf diesem Gerät.','Automatically saved on this device.'):t('Vorschau ohne Speicherung','Preview without saving')}</p></>:
   <form className="lw-panel" onSubmit={e=>{e.preventDefault();if(name.trim()&&/^[1-9]\d{0,5}$/.test(seed))enter({key:list[slot].key,seed:Number(seed),name:name.trim(),creative,sea});}}>
    <div className="lw-tabs">{[false,true].map(c=><button type="button" key={String(c)} aria-pressed={creative===c} onClick={()=>mode(c)}>
     {c?t('Kreativ','Creative'):t('Entdeckung','Discovery')}</button>)}</div>
    <p>{creative?t('Alle Kräfte und Technologien sind frei verfügbar.','Enjoy unlimited powers and all technologies.'):
     t('Erkunde Biome und sammle Wissen. Erforsche Technologien und setze deine Essenz für Naturkräfte ein.','Explore biomes and gather knowledge. Research technologies and spend essence on powers.')}</p>
    <div className="lw-tabs">{landscapes.map(([g,e,v])=><button type="button" key={v} aria-pressed={sea===v} onClick={()=>tide(v)}>{t(g,e)}</button>)}</div>
    <label>{t('Planetenname','Planet name')}<input maxLength={24} required value={name} onChange={e=>rename(e.target.value)}/></label>
    <label>Seed · 1 – 999999<input required maxLength={6} value={seed} onChange={e=>change(e.target.value)}/></label>
    <div><button type="button" onClick={()=>change(String(1+Math.floor(Math.random()*999999)))}>{t('Zufall','Random')}</button>
     <button className="lw-primary" disabled={!name.trim()||!/^[1-9]\d{0,5}$/.test(seed)}>{t('Welt erschaffen','Create world')}</button></div>
   </form>}
  </section>
 </main>;
}
