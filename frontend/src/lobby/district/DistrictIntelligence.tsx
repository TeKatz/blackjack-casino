import {useEffect,useMemo,useRef,useState} from 'react';
import {Application,Graphics} from 'pixi.js';
import {at,BUILDINGS,cellKey,metroSpec,SERVICE_KINDS,SERVICE_RULES} from './districtModel';
import type {Cell,ServiceKind} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import type {Good} from './districtMarket';
import {GOOD_INFO} from './districtFlow';

type Lang='de'|'en';
const translate=(lang:Lang)=>(en:string,de:string)=>lang==='de'?de:en;
const format=(n:number,lang:Lang)=>n.toLocaleString(lang==='de'?'de-DE':'en-US',{maximumFractionDigits:1});
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export type CitySample={time:number;population:number;cash:number;net:number;production:number;residential:number;commercial:number;industrial:number};
export function useCityHistory(world:World,metrics:Metrics,playing:boolean){
 const [history,setHistory]=useState<readonly CitySample[]>([]);
 useEffect(()=>{
  if(!playing){setHistory(old=>old.length?[]:old);return;}
  const time=world.seconds;
  setHistory(old=>{
   const last=old[old.length-1];
   if(last&&time>=last.time&&time-last.time<5)return old;
   const prior=last&&time>=last.time?old:[];
   return [...prior.filter(p=>time-p.time<=600),{time,population:world.population,cash:world.cash,net:metrics.market.finance.net,production:Object.values(metrics.market.goods).reduce((sum,g)=>sum+g.production,0),...metrics.market.demand}].slice(-121);
  });
 },[playing,world.seconds,world.population,world.cash,metrics]);
 return history;
}

type ChartKey=Exclude<keyof CitySample,'time'>;
export function CityHistoryChart({history,language,mode,world}:{history:readonly CitySample[];language:Lang;mode:'overview'|'population'|'finance'|'goods';world:World}){
 const t=translate(language),[chosen,setChosen]=useState<ChartKey|null>(null),[cursor,setCursor]=useState<number|null>(null);
 const keys:ChartKey[]=mode==='overview'?['residential','commercial','industrial']:mode==='population'?['population']:mode==='finance'?(world.mode==='sandbox'?['net']:['cash','net']):['production'];
 const key=chosen&&keys.includes(chosen)?chosen:keys[0];
 const labels:Record<ChartKey,string>={population:t('Population','Bevölkerung'),cash:t('Treasury','Stadtkasse'),net:t('Net income / min','Nettobilanz / Min.'),production:t('Production / min','Produktion / Min.'),residential:t('Housing demand','Wohnraumnachfrage'),commercial:t('Business demand','Gewerbenachfrage'),industrial:t('Industry demand','Industrienachfrage')};
 const demand=key==='residential'||key==='commercial'||key==='industrial';
 const values=history.map(p=>p[key]),lo=demand?0:Math.min(...values),hi=demand?100:Math.max(...values);
 const span=Math.max(1,hi-lo),start=history[0]?.time??0,end=history[history.length-1]?.time??start;
 const x=(p:CitySample)=>20+760*(p.time-start)/Math.max(1,end-start),y=(p:CitySample)=>114-94*(p[key]-lo)/span;
 const points=history.map(p=>x(p).toFixed(2)+','+y(p).toFixed(2)).join(' ');
 const selected=history[Math.min(history.length-1,cursor??history.length-1)],f=(v:number)=>(key==='cash'||key==='net'?'$':'')+format(v,language)+(demand?'%':'');
 return <section className="district-intel-panel district-history-panel"><header><div><small>{t('LIVE TELEMETRY','LIVE-TELEMETRIE')}</small><h3>{t('City trends','Stadtentwicklung im Verlauf')}</h3></div><div className="district-intel-switch">{keys.map(k=><button type="button" key={k} aria-pressed={key===k} onClick={()=>{setChosen(k);setCursor(null);}}>{labels[k]}</button>)}</div></header>
 {history.length<2?<p className="district-market-explain">{t('Collecting real simulation samples. Keep the city running.','Echte Simulationswerte werden gesammelt. Lass die Stadt weiterlaufen.')}</p>:<><div className="district-history-readout"><strong>{f(selected[key])}</strong><small>{labels[key]} · {format(Math.max(0,end-selected.time),language)}s {t('ago','zuvor')}</small></div><div className="district-history-plot"><svg viewBox="0 0 800 134" preserveAspectRatio="none" role="img" aria-label={labels[key]}>{[20,51,83,114].map(n=><path key={n} d={'M20 '+n+' H780'} stroke="#48665e" strokeDasharray="3 5" opacity=".65"/>)}<path d={'M20 114 L'+points.replaceAll(' ',' L')+' L780 114 Z'} fill="#82c5a5" opacity=".13"/><polyline points={points} fill="none" stroke="#9bdcbc" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/><path d={'M'+x(selected)+' 16 V114'} stroke="#dcc78c" strokeDasharray="4 4"/><circle cx={x(selected)} cy={y(selected)} r="4" fill="#ecd49b"/></svg><div className="district-history-scale"><span>{f(hi)}</span><span>{f(lo)}</span></div></div><label className="district-history-scrub"><span>{t('History','Verlauf')} · {format(end-start,language)}s</span><input aria-label={t('Inspect recorded sample','Aufgezeichneten Messpunkt prüfen')} type="range" min={0} max={history.length-1} value={Math.min(history.length-1,cursor??history.length-1)} onChange={e=>setCursor(Number(e.target.value))}/><button type="button" onClick={()=>setCursor(null)} aria-pressed={cursor===null}>{t('Live','Live')}</button></label></>}
 </section>;
}

type FlowNode={id:string;label:string;value:string;x:number;y:number;color:number};
type FlowLink={from:string;to:string;amount:number;color:number};
const WIDTH=960,HEIGHT=250;
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
function geometry(nodes:readonly FlowNode[],links:readonly FlowLink[]){
 const byId=new Map(nodes.map(n=>[n.id,n])),max=Math.max(1,...links.map(l=>l.amount));
 return links.flatMap(l=>{const a=byId.get(l.from),b=byId.get(l.to);if(!a||!b||l.amount<=0)return [];const x1=a.x*WIDTH+90,x2=b.x*WIDTH-90,y1=a.y*HEIGHT,y2=b.y*HEIGHT,m=(x1+x2)/2;return [{...l,x1,x2,y1,y2,m,width:Math.max(2,30*l.amount/max)}];});
}
/** Demand-rendered Pixi surface with SVG fallback. No shared ticker. */
function FlowDiagram({nodes,links,motion,onSelect,selected}:{nodes:readonly FlowNode[];links:readonly FlowLink[];motion:boolean;onSelect:(id:string)=>void;selected:string}){
 const host=useRef<HTMLDivElement>(null),instance=useRef<{app:Application;graphics:Graphics}|null>(null),[ready,setReady]=useState(false);
 const edges=useMemo(()=>geometry(nodes,links),[nodes,links]);
 useEffect(()=>{
  const el=host.current;if(!el)return;
  let disposed=false,initialized=false;const app=new Application();
  void (async()=>{
   try{
    await app.init({width:WIDTH,height:HEIGHT,backgroundAlpha:0,antialias:true,autoStart:false,sharedTicker:false,preference:'webgl',resolution:1});
    initialized=true;app.stop();
    if(disposed){app.destroy({removeView:true},{children:true});initialized=false;return;}
    const graphics=new Graphics();app.stage.addChild(graphics);el.appendChild(app.canvas);instance.current={app,graphics};setReady(true);
   }catch{if(initialized){app.destroy({removeView:true},{children:true});initialized=false;}}
  })();
  return()=>{disposed=true;instance.current=null;if(initialized){app.destroy({removeView:true},{children:true});initialized=false;}};
 },[]);
 useEffect(()=>{
  const current=instance.current;if(!ready||!current)return;
  const {app,graphics}=current;let frame=0;const start=performance.now();let last=-Infinity;
  const draw=(now:number)=>{
   if(instance.current!==current)return;
   if(now-last<33&&motion&&now-start<650){frame=requestAnimationFrame(draw);return;}last=now;
   const progress=clamp((now-start)/650);
   graphics.clear();
   for(const e of edges){
    const active=selected===e.from||selected===e.to;
    graphics.moveTo(e.x1,e.y1).bezierCurveTo(e.m,e.y1,e.m,e.y2,e.x2,e.y2).stroke({color:e.color,width:e.width,alpha:active ? .78 : .35,cap:'round'});
    if(motion&&!document.hidden&&progress<1){
     const u=progress,v=1-u,px=v*v*v*e.x1+3*v*v*u*e.m+3*v*u*u*e.m+u*u*u*e.x2,py=v*v*v*e.y1+3*v*v*u*e.y1+3*v*u*u*e.y2+u*u*u*e.y2;
     graphics.circle(px,py,Math.min(4,e.width/2+1)).fill({color:0xe9f3d9,alpha:.85});
    }
   }
   app.render();
   if(motion&&!document.hidden&&progress<1)frame=requestAnimationFrame(draw);
  };
  draw(start);return()=>cancelAnimationFrame(frame);
 },[ready,edges,motion,selected]);
 return <div className="district-intel-flow" data-pixi={ready}><svg className="district-flow-fallback" viewBox={'0 0 '+WIDTH+' '+HEIGHT} preserveAspectRatio="none" aria-hidden="true">{edges.map(e=><path key={e.from+'>'+e.to} d={'M'+e.x1+' '+e.y1+' C'+e.m+' '+e.y1+' '+e.m+' '+e.y2+' '+e.x2+' '+e.y2} fill="none" stroke={hex(e.color)} strokeWidth={e.width} strokeLinecap="round" opacity={(selected===e.from||selected===e.to) ? .78 : .35}/>)}</svg><div className="district-pixi-flow" ref={host} aria-hidden="true"/>{nodes.map(n=><button key={n.id} type="button" className="district-flow-node" style={{left:n.x*100+'%',top:n.y*100+'%',borderColor:hex(n.color)}} aria-pressed={selected===n.id} onClick={()=>onSelect(n.id)}><small>{n.label}</small><strong>{n.value}</strong></button>)}</div>;
}

export function GoodsIntelligence({metrics,goods,language,motion,onOpenGood}:{metrics:Metrics;goods:readonly Good[];language:Lang;motion:boolean;onOpenGood:(good:Good)=>void}){
 const t=translate(language),[chosen,setChosen]=useState<Good>('food'),[selected,setSelected]=useState('stock');
 const good=goods.includes(chosen)?chosen:goods[0]??'food',v=metrics.market.goods[good],f=(n:number)=>format(n,language);
 const {nodes,links}=useMemo(()=>{
  const green=0x8bc4a0,blue=0x89b8dd,gold=0xd4b47b,red=0xe4947b;
  const nodes:FlowNode[]=[
   {id:'production',label:t('Production','Produktion'),value:f(v.production)+'/min',x:.12,y:.25,color:green},
   {id:'imports',label:t('Imports','Importe'),value:f(v.imports)+'/min',x:.12,y:.75,color:blue},
   {id:'stock',label:t('Local stock','Lokaler Bestand'),value:f(v.stock),x:.5,y:.5,color:v.change<-.05?red:gold},
   {id:'industry',label:t('Industrial use','Industrieverbrauch'),value:f(v.industrialUse)+'/min',x:.88,y:.17,color:gold},
   {id:'retail',label:t('Local sales','Lokale Verkäufe'),value:f(v.sold)+'/min',x:.88,y:.5,color:green},
   {id:'exports',label:t('Exports','Exporte'),value:f(v.exports)+'/min',x:.88,y:.83,color:blue},
  ];
  const links:FlowLink[]=[{from:'production',to:'stock',amount:v.production,color:green},{from:'imports',to:'stock',amount:v.imports,color:blue},{from:'stock',to:'industry',amount:v.industrialUse,color:gold},{from:'stock',to:'retail',amount:v.sold,color:green},{from:'stock',to:'exports',amount:v.exports,color:blue}];
  return {nodes,links};
 },[v,language]);
 const node=nodes.find(n=>n.id===selected)??nodes[2];
 return <section className="district-intel-panel"><header><div><small>{t('REAL GOODS FLOWS','REALE WARENSTRÖME')}</small><h3>{t('Supply & consumption','Versorgung & Verbrauch')}</h3></div><div className="district-intel-switch">{goods.map(g=><button key={g} type="button" aria-pressed={g===good} onClick={()=>{setChosen(g);setSelected('stock');}}>{GOOD_INFO[g][language]}</button>)}</div></header><FlowDiagram nodes={nodes} links={links} motion={motion} selected={selected} onSelect={setSelected}/><div className="district-intel-detail"><div><small>{node.label}</small><strong>{node.value}</strong></div><div><small>{t('Net stock change / min','Bestandsänderung / Min.')}</small><strong data-tone={v.change<-.05?'negative':'positive'}>{v.change>0?'+':''}{f(v.change)}</strong></div><div><small>{t('Local demand / min','Lokaler Bedarf / Min.')}</small><strong>{f(v.demand)}</strong></div><button type="button" onClick={()=>onOpenGood(good)}>{t('Full breakdown','Alle Detailwerte')} →</button></div><p className="district-market-explain">{t('Band widths represent reported rates, not individual truck routes. A shrinking stock is highlighted in red.','Bandbreiten zeigen gemeldete Warenraten, keine einzelnen LKW-Routen. Sinkender Bestand wird rot markiert.')}</p></section>;
}

export function ServiceIntelligence({world,metrics,language,motion,onInspect}:{world:World;metrics:Metrics;language:Lang;motion:boolean;onInspect?:(cell:Cell,kind:ServiceKind)=>void}){
 const t=translate(language),[kind,setKind]=useState<ServiceKind>('police-station'),[selected,setSelected]=useState('served');
 const s=metrics.services.summary[kind],f=(n:number)=>format(n,language);
 const {nodes,links}=useMemo(()=>{
  const blue=0x88b6d7,green=0x8dc5a4,gold=0xe0bb76,red=0xe28d78;
  const nodes:FlowNode[]=[{id:'residents',label:t('Residents','Einwohner'),value:f(metrics.population.residents),x:.12,y:.5,color:blue},{id:'reachable',label:t('Road reach','Erreichbar'),value:f(s.reachableResidents),x:.5,y:.27,color:blue},{id:'outside',label:t('Outside reach','Außer Reichweite'),value:f(s.unreachable),x:.5,y:.83,color:red},{id:'served',label:t('Served','Versorgt'),value:f(s.served),x:.88,y:.17,color:green},{id:'shortage',label:t('Capacity gap','Kapazität fehlt'),value:f(s.unservedReachable),x:.88,y:.57,color:gold}];
  const links:FlowLink[]=[{from:'residents',to:'reachable',amount:s.reachableResidents,color:blue},{from:'residents',to:'outside',amount:s.unreachable,color:red},{from:'reachable',to:'served',amount:s.served,color:green},{from:'reachable',to:'shortage',amount:s.unservedReachable,color:gold}];
  return {nodes,links};
 },[s,metrics.population.residents,language]);
 const sites=useMemo(()=>Array.from(metrics.services.facilities).filter(([,v])=>v.kind===kind).map(([key,v])=>({key,v,cell:{x:Number(key.split(':')[0]),z:Number(key.split(':')[1])}})).sort((a,b)=>b.v.nominalCapacity-a.v.nominalCapacity||b.v.served-a.v.served).slice(0,8),[metrics.services,kind]);
 const hotspots=useMemo(()=>{
  const sectors=new Map<string,{cell:Cell;missing:number;worst:number}>();
  for(const [key,h] of metrics.population.homes){const uncovered=Math.round(h.residents*(1-(metrics.services.homes.get(key)?.[kind]??0)));if(!uncovered)continue;const sector=Math.floor(h.lot.x/8)+':'+Math.floor(h.lot.z/8),entry=sectors.get(sector);if(!entry)sectors.set(sector,{cell:h.lot,missing:uncovered,worst:uncovered});else{entry.missing+=uncovered;if(uncovered>entry.worst){entry.worst=uncovered;entry.cell=h.lot;}}}
  return [...sectors.values()].sort((a,b)=>b.missing-a.missing).slice(0,4);
 },[metrics.population,metrics.services,kind]);
 const node=nodes.find(n=>n.id===selected)??nodes[3];
 return <section className="district-intel-panel"><header><div><small>{t('CITYWIDE SERVICE NETWORK','STADTWEITES VERSORGUNGSNETZ')}</small><h3>{t('Coverage & bottlenecks','Versorgung & Engpässe')}</h3></div><div className="district-intel-switch">{SERVICE_KINDS.map(k=><button type="button" key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);setSelected('served');}}>{SERVICE_RULES[k][language]}</button>)}</div></header><FlowDiagram nodes={nodes} links={links} motion={motion} selected={selected} onSelect={setSelected}/><div className="district-intel-detail"><div><small>{node.label}</small><strong>{node.value}</strong></div><div><small>{t('Actual / nominal capacity','Ist- / Nennkapazität')}</small><strong>{f(s.capacity)} / {f(s.nominalCapacity)}</strong></div><div><small>{t('Staffed jobs','Besetzte Stellen')}</small><strong>{f(s.staffed)} / {f(s.jobs)}</strong></div></div><div className="district-intel-lists"><section><h4>{t('Largest facilities','Größte Einrichtungen')} · {sites.length}/{s.buildings}</h4>{sites.map(({key,v,cell})=>{const lot=at(world.city,cell),spec=lot&&metroSpec(lot.kind),name=lot?BUILDINGS.find(b=>b.id===lot.kind)?.[language]:undefined;return <button key={key} type="button" disabled={!onInspect} onClick={()=>onInspect?.(cell,kind)} data-mega={!!spec}><span><strong>{name??SERVICE_RULES[kind][language]}</strong><small>{cell.x}, {cell.z} · {f(v.served)} / {f(v.capacity)} · {t('Power / water','Strom / Wasser')} {Math.round(v.power*100)}% / {Math.round(v.water*100)}%</small></span><b>{v.nominalCapacity?Math.round(v.capacity/v.nominalCapacity*100):0}% →</b></button>})}{!sites.length&&<p>{t('No facilities','Keine Einrichtungen')}</p>}</section><section><h4>{t('Largest underserved areas','Größte Versorgungslücken')}</h4>{hotspots.map(h=><button key={cellKey(h.cell)} type="button" disabled={!onInspect} onClick={()=>onInspect?.(h.cell,kind)}><span><strong>{t('Area near','Gebiet bei')} {h.cell.x}, {h.cell.z}</strong><small>{t('Unserved residents in 8 × 8 sector','Unversorgte Einwohner im 8 × 8 Sektor')}</small></span><b data-tone="warning">{f(h.missing)} →</b></button>)}{!hotspots.length&&<p>{t('No underserved occupied homes','Keine unversorgten bewohnten Häuser')}</p>}</section></div><p className="district-market-explain">{t('Coverage is computed from actual road reach and assigned service capacity. Select a facility or area to inspect the city map.','Die Abdeckung ergibt sich aus tatsächlicher Straßenreichweite und zugewiesener Kapazität. Wähle eine Einrichtung oder ein Gebiet für die Kartenanalyse.')}</p></section>;
}
