import {METRO_SPECS,metroSpec,isMetroSite,isMetroActive,metroCells,cellKey,at,accessRoadKeys,accessCity} from './districtModel';
import type {City,Lot,MetroSpec} from './districtModel';
import type {World} from './districtEconomy';
import {GOODS,stock,nodeStock,initialMarket} from './districtMarket';
import type {Good,Stock,Shipment} from './districtMarket';

export type MetroState=Record<string,Stock>;
export const metroAvailable=(w:World)=>w.mode==='sandbox'||w.mode==='career'&&(w.chapter??-1)>=10;
export const METRO_STAGE_NAMES=[{en:'Foundations',de:'Fundament'},{en:'Structural construction',de:'Gebäudestruktur'},{en:'Equipment & commissioning',de:'Ausstattung & Inbetriebnahme'}] as const;
const targets=new Map(METRO_SPECS.map(spec=>{
 const f=spec.id==='power'||spec.id==='water'?2:spec.size===6?1.5:1;
 const stages=[stock(0,0,2400*f,800*f),stock(0,0,1600*f,1600*f,1400*f),stock(0,400*f,0,600*f,300*f,1200*f)];
 const cumulative=stages.map((_,i)=>Object.fromEntries(GOODS.map(g=>[g,stages.slice(0,i+1).reduce((n,s)=>n+s[g],0)])) as Stock);
 return [spec.id,cumulative] as const;
}));
export const metroTargets=(spec:MetroSpec)=>targets.get(spec.id)!;
export function metroStage(spec:MetroSpec,delivered:Stock){const i=metroTargets(spec).findIndex(s=>GOODS.some(g=>delivered[g]+1e-8<s[g]));return i<0?3:i;}
export function metroProgress(spec:MetroSpec,delivered:Stock){const total=metroTargets(spec)[2];return Math.min(100,100*GOODS.reduce((n,g)=>n+Math.min(delivered[g],total[g]),0)/GOODS.reduce((n,g)=>n+total[g],0));}
const siteCache=new WeakMap<City,readonly Lot[]>();
export function metroSites(w:Pick<World,'city'>):readonly Lot[]{let sites=siteCache.get(w.city);if(!sites){sites=w.city.filter(l=>isMetroSite(l.kind));siteCache.set(w.city,sites);}return sites;}
export function metroRemaining(w:World,lot:Lot,g:Good){const spec=metroSpec(lot.kind),d=w.metro?.[cellKey(lot)];if(!spec||!d||!isMetroSite(lot.kind))return 0;const stage=metroStage(spec,d);return stage===3?0:Math.max(0,metroTargets(spec)[stage][g]-d[g]);}
export function metroConnected(w:World,lot:Lot){return accessRoadKeys(accessCity(w.city,w.zones),lot).length>0;}
export function metroVisualStage(w:World,lot:Lot){if(isMetroActive(lot.kind))return 3;const spec=metroSpec(lot.kind),d=w.metro?.[cellKey(lot)];return spec&&d?metroStage(spec,d):0;}
export function metroVisualKey(w:World){return metroSites(w).map(l=>cellKey(l)+':'+metroVisualStage(w,l)).join('|');}
export function decodeMetro(w:World,raw:unknown):MetroState|null{
 if(raw!==undefined&&(!raw||typeof raw!=='object'||Array.isArray(raw)))return null;
 const state=(raw??{}) as MetroState,out:MetroState={},claimed=new Set<string>(),building=new Set<string>();
 for(const lot of w.city){const spec=metroSpec(lot.kind);if(!spec)continue;
  if(lot.level||lot.developer||lot.rail!==undefined||lot.ramp!==undefined||lot.platform||lot.serviceTier!==undefined)return null;
  const key=cellKey(lot);
  for(const c of metroCells(lot,spec.size)){const k=cellKey(c),p=at(w.city,c);if(claimed.has(k)||!p||p.kind!==(k===key?lot.kind:'metro-pad')||p.level||p.developer)return null;claimed.add(k);}
  const d=state[key];
  if(isMetroActive(lot.kind)){if(d!==undefined)return null;continue;}
  if(building.has(spec.id))return null;building.add(spec.id);
  if(!d||typeof d!=='object'||!GOODS.every(g=>Number.isFinite(d[g])&&d[g]>=0))return null;
  const stage=metroStage(spec,d);
  if(stage===3||GOODS.some(g=>d[g]>metroTargets(spec)[stage][g]+1e-8))return null;
  out[key]=Object.fromEntries(GOODS.map(g=>[g,d[g]])) as Stock;
 }
 if(w.city.some(l=>l.kind==='metro-pad'&&!claimed.has(cellKey(l)))||Object.keys(state).length!==Object.keys(out).length)return null;
 return out;
}
export function receiveMetro(w:World,c:Shipment):World{
 if(!c.to||!c.toKind||!isMetroSite(c.toKind)||!c.from||!c.fromKind||c.projectId||!GOODS.includes(c.good)||!Number.isFinite(c.amount)||c.amount<=0)return w;
 const [x,z]=c.to.split(':').map(Number),site=at(w.city,{x,z}),spec=site&&metroSpec(site.kind);
 if(!site||!spec||site.kind!==c.toKind||cellKey(site)!==c.to||!metroConnected(w,site)||c.amount>metroRemaining(w,site,c.good)+1e-8)return w;
 const [sx,sz]=c.from.split(':').map(Number),source=at(w.city,{x:sx,z:sz});if(!source||source.kind!==c.fromKind||cellKey(source)!==c.from)return w;
 const market=w.market??initialMarket(),inv=nodeStock(market,c.from,source.kind);if(inv.output[c.good]+1e-8<c.amount)return w;
 const before=w.metro![c.to],delivered={...before,[c.good]:Math.min(metroTargets(spec)[metroStage(spec,before)][c.good],before[c.good]+c.amount)},metro={...w.metro,[c.to]:delivered};
 const complete=metroStage(spec,delivered)===3;
 if(complete)delete metro[c.to];
 const city=complete?w.city.map(l=>l===site?{...l,kind:spec.kind}:l):w.city;
 return {...w,metro,city,market:{...market,nodes:{...market.nodes,[c.from]:{...inv,output:{...inv.output,[c.good]:Math.max(0,inv.output[c.good]-c.amount)}}}}};
}
