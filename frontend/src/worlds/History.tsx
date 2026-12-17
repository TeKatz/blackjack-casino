import {useEffect,useRef,useState} from 'react';
import {width,height,labels} from './chronicle';
import type {Frame} from './chronicle';
import {biomes} from './life';
const palette=['#174770','#f1f8ff','#b3aca3','#e5b467','#bba449','#92c64b','#267471','#339954','#0f553b','#fff5a8','#ff6767'];
export const stamp=(n:number)=>Math.floor(n/60)+'m '+String(n%60).padStart(2,'0')+'s';
export function History({frames,de,close,visit}:{frames:Frame[];de:boolean;close:()=>void;visit:(i:number)=>void}){
 const ref=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const [index,select]=useState(frames.length-1),[playing,play]=useState(false);
 const f=frames[index],t=(a:string,b:string)=>de?a:b;
 useEffect(()=>{ref.current?.showModal();},[]);
 useEffect(()=>{
  if(!playing)return;
  if(index===frames.length-1){play(false);return;}
  const timer=setTimeout(()=>select(i=>i+1),650);
  return ()=>clearTimeout(timer);
 },[playing,index,frames.length]);
 useEffect(()=>{
  const g=canvas.current?.getContext('2d');if(!g)return;
  for(let i=0;i<f.map.length;i++){
   g.fillStyle=palette[f.map.charCodeAt(i)-65]??palette[0];
   g.fillRect(i%width,Math.floor(i/width),1,1);
  }
 },[f]);
 const peak=Math.max(1,...frames.map(row=>row.count));
 const x=(i:number)=>i*600/Math.max(1,frames.length-1);
 const name=(row:Frame)=>labels[row.kind][de?0:1];
 return <dialog ref={ref} className="lw-panel lw-archive" onCancel={close}>
  <button className="lw-close" onClick={close}>{t('Schließen','Close')}</button>
  <small>{t('Planetare Chronik','Planetary history')} · {index+1} / {frames.length}</small>
  <h2>{stamp(f.time)} · {name(f)} {f.detail}</h2>
  <div className="lw-archive-grid">
   <div>
    <div className="lw-atlas">
     <canvas ref={canvas} width={width} height={height} aria-label={t('Historische Biome','Historical biomes')}/>
     {f.pin>=0&&<i style={{left:((f.pin%width+.5)/width*100)+'%',top:((Math.floor(f.pin/width)+.5)/height*100)+'%'}}/>}
    </div>
    <div className="lw-legend">{[...biomes,['Weidetiere','Grazers'],['Räuber','Predators']].map((b,i)=>
     <span key={i}><i style={{background:palette[i]}}/>{b[de?0:1]}</span>)}</div>
    <input type="range" min={0} max={frames.length-1} value={index} aria-label={t('Zeitachse','Timeline')}
     onChange={e=>{play(false);select(+e.target.value);}}/>
    <div className="lw-tabs">
     <button disabled={frames.length<2} onClick={()=>{if(index===frames.length-1)select(0);play(!playing);}}>
      {playing?'Pause':t('Zeitraffer','Time lapse')}</button>
     <button disabled={f.pin<0} onClick={()=>{visit(f.pin);close();}}>{t('Ort besuchen','Visit location')}</button>
    </div>
    <small>{t('Tiere gesamt / Räuber je Eintrag','Animals / predators per entry')}</small>
    <svg viewBox="0 0 600 78" className="lw-plot">
     {(['count','hunters'] as const).map(key=><polyline key={key} fill="none" strokeWidth="3"
      stroke={key==='count'?'#95f0d7':'#ff7777'} points={frames.map((r,i)=>x(i)+','+(74-70*r[key]/peak)).join(' ')}/>)}
     <path stroke="white" strokeWidth="2" d={'M'+x(index)+' 0v78'}/>
    </svg>
   </div>
   <div>
    <div className="lw-metrics">
     {[['Land',f.land+'%'],[t('Bäume','Trees'),f.trees],[t('Tiere','Animals'),f.count],[t('Räuber','Predators'),f.hunters],
      [t('Arten','Species'),f.species],[t('Geburten','Births'),f.births],[t('Todesfälle','Deaths'),f.deaths]].map(([label,value])=>
       <span key={label}>{label} <b>{value}</b></span>)}
    </div>
    <div className="lw-records">{frames.map((r,i)=><button key={i} aria-pressed={i===index} onClick={()=>{play(false);select(i);}}>
     <span>{stamp(r.time)}</span>{name(r)} {r.detail}</button>).reverse()}</div>
    <p>{t('Bis zu 48 Aufnahmen. Die Vorschau verändert deine Welt nicht.','Up to 48 records. Previewing leaves your world unchanged.')}</p>
   </div>
  </div>
 </dialog>;
}
