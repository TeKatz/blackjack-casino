import {at,cellKey,accessRoadKeys,accessCity} from './districtModel';
import type {City,Lot} from './districtModel';
import type {World} from './districtEconomy';
import {GOODS,stock,nodeStock,initialMarket} from './districtMarket';
import type {Stock,Good,Shipment} from './districtMarket';

export const RESEARCH_STAGES=[
 {en:'Foundations',de:'Fundament',required:stock(0,0,3200,800,0,0)},
 {en:'Structure',de:'Gebäudestruktur',required:stock(0,0,1800,1800,2200,0)},
 {en:'Laboratories',de:'Laborausstattung',required:stock(0,600,0,1200,600,1800)}
] as const;
export type ResearchState={delivered:Stock;unlocked:boolean};
export const initialResearch=(unlocked=false):ResearchState=>({delivered:stock(),unlocked});
export const researchAvailable=(w:World)=>w.mode==='sandbox'||w.mode==='career'&&(w.chapter??-1)>=10;
const centers=new WeakMap<City,Lot|null>();
export const researchCenter=(w:World)=>{let l=centers.get(w.city);if(l===undefined){l=w.city.find(l=>l.kind==='research-center')??null;centers.set(w.city,l);}return l??undefined;};
export const researchTotal:Stock=Object.fromEntries(GOODS.map(g=>[g,RESEARCH_STAGES.reduce((n,s)=>n+s.required[g],0)])) as Stock;
const cumulativeTargets=RESEARCH_STAGES.map((_,i)=>Object.fromEntries(GOODS.map(g=>[g,RESEARCH_STAGES.slice(0,i+1).reduce((n,s)=>n+s.required[g],0)])) as Stock);
const cumulative=(stage:number,g:Good)=>cumulativeTargets[stage][g];
export function researchStage(w:Pick<World,'research'>):number{
 if(!w.research)return 0;const stage=cumulativeTargets.findIndex(s=>GOODS.some(g=>(w.research?.delivered[g]??0)+1e-8<s[g]));return stage<0?RESEARCH_STAGES.length:stage;
}
export const researchRemaining=(w:World,g:Good)=>{const i=researchStage(w);return i>=RESEARCH_STAGES.length?0:Math.max(0,cumulative(i,g)-(w.research?.delivered[g]??0));};
export const researchComplete=(w:World)=>!!researchCenter(w)&&researchStage(w)===RESEARCH_STAGES.length;
export const researchReward=(w:World)=>w.mode==='sandbox'||!!w.research?.unlocked;
export function researchConnected(w:World){const center=researchCenter(w);return !!center&&accessRoadKeys(accessCity(w.city,w.zones),center).length>0;}
export function decodeResearch(raw:unknown):ResearchState|null{
 if(!raw||typeof raw!=='object')return null;const r=raw as ResearchState;
 if(typeof r.unlocked!=='boolean'||!r.delivered||!GOODS.every(g=>Number.isFinite(r.delivered[g])&&r.delivered[g]>=0&&r.delivered[g]<=researchTotal[g]+1e-8))return null;
 const copy={delivered:{...r.delivered},unlocked:r.unlocked},stage=researchStage({research:copy});
 if(stage<RESEARCH_STAGES.length&&GOODS.some(g=>copy.delivered[g]>cumulative(stage,g)+1e-8))return null;
 if(stage===RESEARCH_STAGES.length&&!copy.unlocked)return null;
 return copy;
}
export function receiveResearch(w:World,c:Shipment):World{
 const center=researchCenter(w);if(!center||c.to!==cellKey(center)||c.toKind!=='research-center'||!c.from||!c.fromKind||c.projectId||!GOODS.includes(c.good)||!Number.isFinite(c.amount)||c.amount<=0||c.amount>researchRemaining(w,c.good)+1e-8||!researchConnected(w))return w;
 const [x,z]=c.from.split(':').map(Number),source=at(w.city,{x,z});if(!source||source.kind!==c.fromKind)return w;
 const market=w.market??initialMarket(),inv=nodeStock(market,c.from,source.kind);if(inv.output[c.good]+1e-8<c.amount)return w;
 const previous=w.research??initialResearch(),delivered={...previous.delivered,[c.good]:Math.min(researchTotal[c.good],previous.delivered[c.good]+c.amount)};
 const research:ResearchState={delivered,unlocked:previous.unlocked||GOODS.every(g=>delivered[g]+1e-8>=researchTotal[g])};
 // Changing stage invalidates only the campus visual cache via city identity.
 const city=researchStage({research})!==researchStage(w)?[...w.city]:w.city;
 return {...w,city,research,market:{...market,nodes:{...market.nodes,[c.from]:{...inv,output:{...inv.output,[c.good]:Math.max(0,inv.output[c.good]-c.amount)}}}}};
}
