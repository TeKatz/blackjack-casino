import {useEffect,useRef,useState} from 'react';
import {biomes} from './life';
import {projects,goals,unlocked} from './discovery';
import type {Progress,Project} from './discovery';

export function Research({p,de,buy,close}:{p:Progress;de:boolean;buy:(id:Project)=>void;close:()=>void}){
 const t=(a:string,b:string)=>de?a:b,ref=useRef<HTMLDialogElement>(null);
 const [tab,select]=useState(0);
 useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} className="lw-panel lw-research" onCancel={close}>
  <button className="lw-close" onClick={close}>{t('Schließen','Close')}</button>
  <small>{p.name} · {p.creative?t('Kreativ','Creative'):t('Entdeckung','Discovery')}</small>
  <h2>{p.done.length} / {goals.length} {t('Meilensteine','Milestones')}</h2>
  {!p.creative&&<p>◈ {Math.floor(p.essence)} {t('Essenz','Essence')}　✧ {p.knowledge} {t('Wissen','Knowledge')}　✦ {p.dust} {t('Sternenstaub','Stardust')}</p>}
  <div className="lw-tabs">{[t('Forschung','Research'),t('Ziele','Goals'),t('Feldbuch','Field notes')].map((s,i)=>
   <button key={i} aria-pressed={tab===i} onClick={()=>select(i)}>{s}</button>)}</div>
  {tab===0?<><p>{t('Wissen erhältst du für neue Biome, Arten und alle 45 Simulationssekunden. Mehr Grünflächen und Tiere erzeugen mehr Essenz.','Gain knowledge from new biomes, species and every 45 simulated seconds. More vegetation and animals generate more essence.')}</p>
   <section>{projects.map(([id,cost,dust,requires,german,english,gd,ed])=>{
    const locked=requires&&!unlocked(p,requires),done=unlocked(p,id);
    return <article key={id} data-done={done}><strong>{t(german,english)}</strong><p>{t(gd,ed)}</p>
     <button disabled={done||!!locked||p.knowledge<cost||p.dust<dust} onClick={()=>buy(id)}>
      {done?'✓ '+t('Aktiv','Active'):locked?t('Benötigt ','Requires ')+projects.find(r=>r[0]===requires)?.[de?4:5]:'✧ '+cost+'　✦ '+dust+'　'+t('Erforschen','Research')}</button></article>;
   })}</section></>:tab===1?<><p>{t('Jedes Ziel bringt automatisch 4 Wissen und 1 Sternenstaub.','Every objective automatically grants 4 knowledge and 1 stardust.')}</p>
   <section>{goals.map(([key,target,german,english],i)=><article key={i} data-done={p.done.includes(i)}>
    <strong>{p.done.includes(i)?'✓ ':''}{t(german,english)}</strong>
    <progress max={target} value={Math.min(target,p.best[key])}/>
    {Math.min(target,p.best[key])} / {target} · {(de?['Biome','Eingriffe','Geburten','Kräfte','Jagden','Bäume','Tiere','Technologien','Linien','Sekunden','Generationen']:
    ['biomes','edits','births','powers','hunts','trees','animals','technologies','lines','seconds','generations'])[['biomes','edits','births','casts','hunts','trees','animals','projects','lines','age','generations'].indexOf(key)]}
   </article>)}</section></>:<>
    <p>{t('Öffne Leben und zeige auf die Oberfläche. Jedes neue Biom bringt 3 Wissen.','Open Life and point at the surface. Each new biome grants 3 knowledge.')}</p>
    <section>{biomes.map((b,i)=><article key={i} data-done={p.seen.includes(i)}>{p.seen.includes(i)?'✓ ':'◇ '}{b[de?0:1]}</article>)}</section></>}
 </dialog>;
}
