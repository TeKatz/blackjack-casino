import {earlySpec,BUILDINGS,cellKey,isRecreation,SERVICE_KINDS,accessCity} from './districtModel';
import type {City,Kind,Lot} from './districtModel';
import {analyzeCity} from './districtNeighborhood';
import type {World,Metrics} from './districtEconomy';
import type {UtilityReport} from './districtUtilities';
import type {ServiceReport} from './districtServices';
import {chapterCareer,chapterReached,chapterBuildingAvailable} from './districtChapters';

export type UrbanReport={values:ReadonlyMap<string,number>;average:number;recreation:number;dense:number;eligible:number};
const upgrades:Partial<Record<Kind,Kind>>={'house-f':'apartment-tower','house-g':'apartment-tower','apartment-tower':'residential-skyscraper',office:'office-tower','office-tower':'business-skyscraper'};
export const autoDevelopment=(w:World)=>w.autoDevelopment??w.mode==='career';
const landValueCache=new WeakMap<City,WeakMap<ServiceReport,UrbanReport>>();
export function landValues(city:City,services:ServiceReport,utilities?:UtilityReport):UrbanReport{
 let cache=landValueCache.get(city);if(!cache){cache=new WeakMap();landValueCache.set(city,cache);}
 const old=cache.get(services);if(old)return {...old};
 const layout=analyzeCity(city),values=new Map<string,number>();let sum=0,recreation=0,dense=0;
 const landmarks=city.flatMap(l=>{const p=earlySpec(l.kind);return p&&p.appeal&&layout.lots.get(cellKey(l))?.roads?[{lot:l,spec:p,factor:l.kind==='landmark-botanical-garden'?(utilities?.lots.get(cellKey(l))?.water??0):1}]:[];});
 for(const n of layout.lots.values()){
  const kind=n.lot.kind;if(isRecreation(kind)||kind==='park')recreation++;
  if(kind==='apartment-tower'||kind==='residential-skyscraper'||kind==='office-tower'||kind==='business-skyscraper')dense++;
  if(n.zone!=='residential'&&n.zone!=='commercial')continue;
  const key=cellKey(n.lot),coverage=services.homes.get(key);
  const bonus=coverage?SERVICE_KINDS.reduce((s,k)=>s+coverage[k],0)/SERVICE_KINDS.length*16:0;
  const appeal=landmarks.reduce((v,a)=>{const d=Math.abs(a.lot.x-n.lot.x)+Math.abs(a.lot.z-n.lot.z);return v+a.spec.appeal*a.factor*Math.max(0,1-d/(a.spec.radius+1));},0);
  const value=Math.round(Math.max(0,Math.min(100,30+Math.min(22,appeal)+(n.roads?24:0)+(n.green?14:0)+(n.recreation?12:0)+(n.commerce?8:0)+Math.min(10,n.same*3)+bonus-Math.min(24,n.industry*7))));
  values.set(key,value);sum+=value;
 }
 const report={values,average:values.size?Math.round(sum/values.size):0,recreation,dense,eligible:0};cache.set(services,report);return {...report};
}
export function eligibleDevelopment(w:World,m:Pick<Metrics,'population'|'employment'|'market'|'urban'>):Lot[]{
 const layout=analyzeCity(accessCity(w.city,w.zones)),result:Lot[]=[];
 if((chapterCareer(w)?!chapterReached(w,8,3):w.rank<5)||m.employment<55)return result;
 for(const lot of w.city){
  if(lot.developer)continue;
  const next=upgrades[lot.kind];if(!next)continue;
  const key=cellKey(lot),n=layout.lots.get(key)!,b=BUILDINGS.find(b=>b.id===next)!;
  if((chapterCareer(w)?!chapterBuildingAvailable(w,next):w.rank<b.rank)||!n.roads||(m.urban.values.get(key)??0)<72)continue;
  const h=m.population.homes.get(key),work=m.population.workplaces.get(key);
  if(h&&h.capacity>0&&h.residents/h.capacity>=.90&&m.market.demand.residential>=65)result.push(lot);
  else if(work&&work.filled/work.jobs>=.90&&m.population.unemployed>=Math.min(15,Math.ceil(work.jobs*.25)))result.push(lot);
 }
 return result;
}
// At most one voluntary developer-funded upgrade per 45 simulation seconds.
export function evolveCity(w:World,m:Metrics):City{
 if(!autoDevelopment(w))return w.city;
 const candidates=eligibleDevelopment(w,m);if(!candidates.length)return w.city;
 const chosen=candidates.reduce((a,b)=>(m.urban.values.get(cellKey(b))??0)>(m.urban.values.get(cellKey(a))??0)?b:a);
 return w.city.map(l=>l===chosen?{...l,kind:upgrades[l.kind]!}:l);
}
export const MILESTONES=[
 {id:'population-100',en:'A growing community',de:'Eine wachsende Gemeinde',target:100,reward:300},
 {id:'population-500',en:'A thriving town',de:'Eine blühende Stadt',target:500,reward:1000},
 {id:'population-1500',en:'Urban life',de:'Urbanes Leben',target:1500,reward:2500},
 {id:'population-6000',en:'A major metropolis',de:'Eine echte Großmetropole',target:6000,reward:7500},
 {id:'jobs-100',en:'Opportunity for all',de:'Chancen für alle',target:100,reward:750},
 {id:'happiness-95',en:'A place to call home',de:'Ein Ort zum Wohlfühlen',target:95,reward:500},
 {id:'services-80',en:'A city that cares',de:'Eine Stadt, die sich kümmert',target:80,reward:1200},
 {id:'parks-10',en:'Green corridors',de:'Grüne Korridore',target:10,reward:500},
 {id:'land-5',en:'New horizons',de:'Neue Horizonte',target:5,reward:1000},
 {id:'density-10',en:'A rising skyline',de:'Eine wachsende Skyline',target:10,reward:2000},
 {id:'value-75',en:'Desirable neighborhoods',de:'Begehrte Viertel',target:75,reward:700},
 {id:'all-parcels',en:'A region of your own',de:'Eine eigene Region',target:25,reward:5000}
] as const;
export type MilestoneId=typeof MILESTONES[number]['id'];
export function milestoneValue(id:MilestoneId,w:World,m:Metrics):number{
 switch(id){
  case 'population-100':case 'population-500':case 'population-1500':case 'population-6000':return Math.floor(w.population);
  case 'jobs-100':return m.employed;
  case 'happiness-95':return w.population>=80?m.happiness:0;
  case 'services-80':return w.population>=100?Math.floor(Math.min(...SERVICE_KINDS.map(k=>m.services.summary[k].coverage))*100):0;
  case 'parks-10':return m.urban.recreation;
  case 'land-5':case 'all-parcels':return w.parcels.length;
  case 'density-10':return m.urban.dense;
  case 'value-75':return w.population>=100?m.urban.average:0;
 }
}
export function milestoneDescription(id:MilestoneId,language:'en'|'de'){
 const de=language==='de';
 if(id.startsWith('population'))return de?'Einwohner erreichen':'Reach residents';
 switch(id){
  case 'jobs-100':return de?'Besetzte Arbeitsplätze':'Filled jobs';
  case 'happiness-95':return de?'Zufriedenheit % (ab 80 Einwohnern)':'Happiness % (80+ residents)';
  case 'services-80':return de?'Alle vier Dienste % (ab 100 Einwohnern)':'All four services % (100+ residents)';
  case 'parks-10':return de?'Parks und Freizeitanlagen':'Parks and recreation facilities';
  case 'land-5':case 'all-parcels':return de?'Erworbene Parzellen':'Owned parcels';
  case 'density-10':return de?'Hochhäuser':'High-rise buildings';
  case 'value-75':return de?'Ø Lagewert (ab 100 Einwohnern)':'Average land value (100+ residents)';
  default:return '';
 }
}
export function awardMilestones(w:World,m:Metrics):World{
 const done=new Set(w.milestones??[]);let reward=0;
 for(const goal of MILESTONES)if(!done.has(goal.id)&&milestoneValue(goal.id,w,m)>=goal.target){done.add(goal.id);reward+=goal.reward;}
 if(done.size===(w.milestones?.length??0))return w;
 return {...w,milestones:[...done],cash:w.mode==='career'?Math.min(1e9,w.cash+reward):w.cash};
}
export function decodeMilestones(raw:unknown):MilestoneId[]|null{
 if(!Array.isArray(raw)||raw.length>MILESTONES.length||new Set(raw).size!==raw.length||!raw.every(id=>MILESTONES.some(m=>m.id===id)))return null;return raw as MilestoneId[];
}
