import {useEffect,useRef,useState} from 'react';
import {abilities,evolutions,evolutionIndex,goalCount,massGoals,matterTypes,milestoneBonus,objectGoals} from './singularityContent';
import {abilityActive,blackHoleMass,completed,matterProgress,objectsRemaining,PARTICLE_COUNT,regions} from './singularityModel';
import type {State} from './singularityModel';
type Lang='de'|'en';
export type NumberFormat='scientific'|'suffix';
const suffix=['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc','Ud','Dd','Td','Qad','Qid','Sxd','Spd','Ocd','Nod'];
export function formatNumber(n:number,language:Lang,style:NumberFormat='scientific'){
 if(!Number.isFinite(n))return '—';
 if(n>=1e6&&style==='suffix'){const i=Math.min(suffix.length-1,Math.floor(Math.log10(n)/3));return (n/10**(i*3)).toLocaleString(language,{maximumFractionDigits:2})+suffix[i];}
 return n>=1e6||(n>0&&n<.01)?n.toExponential(2):n.toLocaleString(language,{maximumFractionDigits:n<100?2:0});
}
export function AnimatedNumber({value,language,format,animate,prefix=''}:{value:number;language:Lang;format:NumberFormat;animate:boolean;prefix?:string}){
 const element=useRef<HTMLSpanElement>(null),current=useRef(value),initial=useRef(value);
 useEffect(()=>{
  let frame=0;const start=current.current,t=performance.now(),node=element.current;
  const write=(n:number)=>{current.current=n;if(node)node.textContent=prefix+formatNumber(n,language,format);};
  if(!animate||value<start||value>Math.max(1,start)*100){write(value);return;}
  function tick(now:number){const f=Math.min(1,(now-t)/320);write(start+(value-start)*(1-(1-f)**3));if(f<1)frame=requestAnimationFrame(tick);}
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[value,language,format,animate,prefix]);
 return <span ref={element}>{prefix+formatNumber(initial.current,language,format)}</span>;
}
type Props={view:State;language:Lang;fmt:(n:number)=>string};
export function EvolutionSummary({view,language,fmt}:Props){
 const l=language==='de'?1:0,mass=blackHoleMass(view),i=evolutionIndex(mass),current=evolutions[i],next=evolutions[i+1];
 return <div className="sg-evolution" data-sg-evolution={i} style={{borderColor:current.color}}><small>EVOLUTION · {i+1}/{evolutions.length}</small><strong style={{color:current.color}}>{current.name[l]}</strong>{next?<span>{language==='de'?'Nächste: ':'Next: '}{next.name[l]} · {fmt(next.mass)}</span>:<span>{current.description[l]}</span>}{next&&<progress max={1} value={Math.min(1,Math.max(0,(Math.log10(mass)-Math.log10(current.mass))/(Math.log10(next.mass)-Math.log10(current.mass))))}/>}</div>;
}
export function Goals({view,language,fmt,full=false}:Props&{full?:boolean}){
 const de=language==='de',mass=blackHoleMass(view),cleared=PARTICLE_COUNT-objectsRemaining(view),mc=goalCount(mass,massGoals),oc=goalCount(cleared,objectGoals),bon=milestoneBonus(mass,cleared);
 const rows=[{id:'mass',name:de?'Wachsende Singularität':'Growing singularity',value:mass,goals:massGoals,count:mc,reward:de?'+0,4% Einfang':'+0.4% capture'},{id:'objects',name:de?'Leere die Galaxie':'Clear the galaxy',value:cleared,goals:objectGoals,count:oc,reward:de?'+0,8% Energie':'+0.8% energy'}];
 return <section className="sg-goals" data-sg-goals={mc+oc}><header><strong>{de?'Nächste Meilensteine':'Next milestones'}</strong><small>{mc+oc}/{massGoals.length+objectGoals.length}</small></header>{rows.map(r=>{const target=r.goals[r.count],previous=r.count?r.goals[r.count-1]:r.id==='mass'?1000:0;return <div className="sg-goal" key={r.id}><div><span>{r.name}</span><b>{target===undefined?'✓':fmt(target)}</b></div><progress max={1} value={target===undefined?1:Math.max(0,Math.min(1,(r.value-previous)/(target-previous)))}/><div><small>{fmt(r.value)} / {target===undefined?'✓':fmt(target)}</small><small>{r.reward}</small></div></div>})}{full&&<><p>{de?'Automatische dauerhafte Boni':'Automatic permanent bonuses'}: +{((bon.capture-1)*100).toFixed(1)}% {de?'Einfang':'capture'} · +{((bon.energy-1)*100).toFixed(1)}% {de?'Energie':'energy'}</p>{rows.map(r=><div key={r.id} className="sg-goal-history"><strong>{r.name} · {r.count}/{r.goals.length}</strong><div>{r.goals.map((v,i)=><span key={v} data-complete={i<r.count}>{i<r.count?'✓ ':''}{fmt(v)}</span>)}</div></div>)}</>}</section>;
}
export function AbilityPanel({view,language,fmt,onActivate}:Props&{onActivate:(i:number,region:number)=>void}){
 const de=language==='de',l=de?1:0,[region,setRegion]=useState(0),mass=blackHoleMass(view),next=abilities.find(a=>mass<a.mass);
 return <section className="sg-abilities" data-sg-abilities><h3>{de?'Kosmische Fähigkeiten':'Cosmic abilities'}</h3>{abilities.map((a,i)=>{if(mass<a.mass)return null;const cooldown=Math.max(0,Math.ceil((view.abilityCooldown[i]-view.savedAt)/1000)),active=abilityActive(view,i);return <div key={a.id} className="sg-ability" data-active={active}>{i===3&&<label>{de?'Zielregion':'Target region'} <select value={region} onChange={e=>setRegion(Number(e.target.value))}>{regions.map((r,j)=><option key={j} value={j}>{r.name[l]}</option>)}</select></label>}<button type="button" data-sg-ability={a.id} disabled={completed(view)||cooldown>0} onClick={()=>onActivate(i,region)}><span><strong>{a.name[l]}</strong><small>{a.description[l]}</small></span><b>{active?Math.ceil((view.abilityUntil[i]-view.savedAt)/1000)+'s':cooldown?cooldown+'s':de?'BEREIT':'READY'}</b></button>{cooldown>0&&<progress max={a.cooldown} value={Math.max(0,a.cooldown-cooldown)}/>}</div>})}{next&&<p>{de?'Nächste Freischaltung: ':'Next unlock: '}{next.name[l]} · {fmt(next.mass)}</p>}</section>;
}
export function Atlas({view,language,fmt}:Props){
 const de=language==='de',l=de?1:0;
 return <section className="sg-atlas"><h3>{de?'Materieatlas':'Matter atlas'}</h3>{matterTypes.map((t,i)=>{const p=matterProgress(view,i);return <div className="sg-atlas-item" key={i}><header><strong><span style={{color:'#'+t.color.toString(16)}}>● </span>{t.name[l]}</strong><small>{p.cleared.toLocaleString(language)} / {p.total.toLocaleString(language)}</small></header><progress max={p.total} value={p.cleared}/><small>{t.description[l]} · {de?'Energie':'Energy'} ×{t.energy.toFixed(2)}</small></div>})}<h3>{de?'Rekorde':'Records'}</h3><div className="sg-atlas-item"><strong>{de?'Beste Absorption':'Peak absorption'}: {fmt(view.peakAbsorption)}/s</strong><small>{de?'Simulierte Zeit':'Simulated time'}: {Math.floor(view.seconds/3600)}h {Math.floor(view.seconds/60)%60}m</small></div></section>;
}
