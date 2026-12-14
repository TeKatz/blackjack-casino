import {metroSites,metroRemaining} from './districtMetro';
import {BUILDINGS,accessCity,accessRoadKeys,accessLinks,networkCity,cellKey,gatewayCells,isUtility,UTILITY_RULES,isRoad,isOffice,isDistrictIndustry,housingReserveTarget} from './districtModel';
import type {Kind,Lot,Cell} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {jobsFor} from './districtNeighborhood';
import {trafficGraph} from './districtTraffic';
import {GOODS,recipes,stock,nodeStock,initialMarket} from './districtMarket';
import type {Good,Stock} from './districtMarket';
import type {IndustrySpecialization} from './districtZones';
import {utilityDemand} from './districtUtilities';
import {projectRemaining} from './districtProjects';
import {projectPlanningRate,householdDemandScale,householdRetailDemand,retailCapacityPerShop,housingEmploymentFactor} from './districtScaling';
import {researchCenter,researchRemaining} from './districtResearch';
import {canUnlockBuilding,systemAvailable,utilityTransition} from './districtFlow';
import {chapterCareer,chapterReached} from './districtChapters';
import {railFreightSupply,railRegionalGroups} from './districtRail';
import {waterFreightSupply,waterRegionalGroups} from './districtWater';

export type GrowthReason='ready'|'housing'|'employment'|'workers'|'utilities'|'goods'|'inputs'|'road'|'locked'|'land';
export type Sector='residential'|'commercial'|'industrial';
export type GrowthDecision={score:number;reason:GrowthReason};
type Pair={power:number;water:number};
export type GrowthGroup={id:number;residents:number;workers:number;jobs:number;pendingJobs:number;housing:number;pendingHousing:number;retail:number;shops:number;officeJobs:number;industryJobs:number;external:boolean;roadCount:number;demand:Stock;supply:Stock;inventory:Stock;viableSupply:Stock;producers:Kind[];shortage:Stock;utilities:Pair;capacity:Pair};
export type GrowthPlan={groups:Map<number,GrowthGroup>;component:(c:Cell)=>number|undefined;pendingJobs:number;pendingHousing:number;freeWorkers:number;potential:Record<Sector,number>};
const definitions=new Map<Kind,typeof BUILDINGS[number]>(BUILDINGS.map(b=>[b.id,b]));
const cap=(k:Kind)=>definitions.get(k)!.capacity;
const pair=()=>({power:0,water:0});
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const goodsKinds=(Object.keys(recipes) as Kind[]).filter(k=>!isDistrictIndustry(k));
const newGroup=(id:number):GrowthGroup=>({id,residents:0,workers:0,jobs:0,pendingJobs:0,housing:0,pendingHousing:0,retail:0,shops:0,officeJobs:0,industryJobs:0,external:false,roadCount:0,demand:stock(),supply:stock(),inventory:stock(),viableSupply:stock(),producers:[],shortage:stock(),utilities:pair(),capacity:pair()});
export function regionalTradeAvailable(w:World){return !chapterCareer(w)||chapterReached(w,4,2);}
const forecastCache=new WeakMap<World,{metrics:Metrics;plan:GrowthPlan}>();
export function planGrowth(w:World,m:Metrics):GrowthPlan{
 const cached=forecastCache.get(w);if(cached?.metrics===m)return cached.plan;
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),links=accessLinks(city),groups=new Map<number,GrowthGroup>();
 const group=(id:number)=>{let g=groups.get(id);if(!g){g=newGroup(id);groups.set(id,g);}return g;};
 const component=(c:Cell)=>{const l=links.get(cellKey(c));if(l)return graph.roads.get(l.road)?.component;const keys=accessRoadKeys(city,{...c,kind:'house-a',rotation:0});return keys.length?graph.roads.get(keys[0])?.component:undefined;};
 for(const r of graph.roads.values())group(r.component).roadCount++;
 for(const c of gatewayCells(w.size)){const r=graph.roads.get(cellKey(c));if(r)group(r.component).external=regionalTradeAvailable(w);}
 const state=w.market??initialMarket(),specializations=new Map((w.zones??[]).flatMap(z=>z.specialization?[[cellKey(z),z.specialization] as const]:[]));
 const add=(lot:Lot,pending:boolean)=>{
  if(isRoad(lot.kind)||lot.kind==='farm-field')return;
  const key=cellKey(lot),roads=accessRoadKeys(city,lot),id=roads.length?graph.roads.get(roads[0])?.component:component(lot);
  if(id===undefined)return;const g=group(id),h=m.population.homes.get(key),jobs=jobsFor(lot.kind,lot.serviceTier),recipe=recipes[lot.kind];
  if(pending){g.pendingHousing+=cap(lot.kind);g.pendingJobs+=jobs;}
  else{g.housing+=h?.capacity??cap(lot.kind);g.residents+=h?.residents??0;g.workers+=h?.workers??0;g.jobs+=jobs;}
  if(isUtility(lot.kind)){const r=UTILITY_RULES[lot.kind],actual=m.utilities.facilities.get(key)?.capacity;g.capacity.power+=pending?r.power*.5:actual?.power??0;g.capacity.water+=pending?r.water*.5:actual?.water??0;}
  else{const d=utilityDemand(lot);g.utilities.power+=d.power;g.utilities.water+=d.water;}
  if(lot.kind==='shop'){g.retail+=retailCapacityPerShop(w.population);g.shops++;}
  else if(isOffice(lot.kind))g.officeJobs+=jobs;
  else if(recipe&&!recipe.warehouse)g.industryJobs+=jobs;
  const special=specializations.get(key);
  if(recipe&&special){
   // Closed districts participate in the public economy only through their
   // finished product. Internal intermediates are neither public supply nor
   // public input demand. Only the warehouse's stock is externally usable.
   g.supply[special.product]+=recipe.output[special.product];
   if(!pending&&lot.kind==='district-storage')g.inventory[special.product]+=nodeStock(state,key,lot.kind).output[special.product];
  }else if(recipe){if(!recipe.warehouse&&GOODS.some(k=>recipe.output[k]>0))g.producers.push(lot.kind);const inv=nodeStock(state,key,lot.kind),factor=pending?1:Math.max(.35,m.population.staffing.get(key)??0);
   for(const k of GOODS){g.supply[k]+=recipe.output[k];g.demand[k]+=recipe.input[k]*factor;if(!pending)g.inventory[k]+=inv.output[k];}
  }
 };
 for(const lot of city)add(lot,false);
 for(const o of w.construction??[])add(o.lot,true);
 const inboundRail=railFreightSupply(w,m),inboundWater=waterFreightSupply(w,m);
 if(regionalTradeAvailable(w)){for(const id of railRegionalGroups(w,m))group(id).external=true;for(const id of waterRegionalGroups(w,m))group(id).external=true;}
 // A worker assigned across the rail network is counted in the destination labor budget only.
 for(const c of m.population.commutes){if(!c.rail&&!c.ferry)continue;const from=graph.roads.get(c.home.roads[0])?.component,to=graph.roads.get(c.work.roads[0])?.component;if(from!==undefined&&to!==undefined&&from!==to){group(from).workers=Math.max(0,group(from).workers-c.workers);group(to).workers+=c.workers;}}
 const deficits={power:0,water:0};
 for(const g of groups.values())for(const k of ['power','water'] as const)deficits[k]+=Math.max(0,g.utilities[k]-g.capacity[k]);
 const totalResidents=[...groups.values()].reduce((n,g)=>n+g.residents,0);
 const totalRoads=[...groups.values()].reduce((n,g)=>n+g.roadCount,0);
 const externalGroups=[...groups.values()].filter(g=>g.external&&g.jobs+g.pendingJobs+g.housing>0);
 const externalWeight=externalGroups.reduce((n,g)=>n+Math.max(1,g.workers),0),externalWorkers=externalGroups.reduce((n,g)=>n+g.workers,0);
 const metroComponents=metroSites(w).map(site=>({site,component:accessRoadKeys(city,site).map(k=>graph.roads.get(k)).find(r=>!!r)?.component}));
 const center=researchCenter(w),researchRoad=center?accessRoadKeys(city,center).find(k=>graph.roads.has(k)):undefined,researchComponent=researchRoad?graph.roads.get(researchRoad)?.component:undefined,transition=utilityTransition(w);
 for(const g of groups.values()){
  // Allocate the same fixed regional allowance proportionally to deficits.
  for(const k of ['power','water'] as const){const localGap=Math.max(0,g.utilities[k]-g.capacity[k]),regional=Math.max(100,deficits[k]*transition[k])*(deficits[k]?localGap/deficits[k]:totalResidents?g.residents/totalResidents:g.roadCount/Math.max(1,totalRoads));g.capacity[k]+=regional;}
  const residents=g.residents+Math.min(g.pendingHousing+Math.max(0,g.housing-g.residents),Math.max(8,g.residents*.10));
  const householdScale=householdDemandScale(w.population);g.demand.food+=residents*.32*householdScale;g.demand.consumer+=residents*.22*householdScale;
  // Reachable upstream production is a fixed point starting at actual stock,
  // raw producers and real import access. A circular pair of idle factories
  // cannot magically become a viable supply chain.
  g.viableSupply={...g.inventory};
  const railStock=inboundRail.get(g.id);if(railStock)for(const k of GOODS)g.viableSupply[k]+=railStock[k];const waterStock=inboundWater.get(g.id);if(waterStock)for(const k of GOODS)g.viableSupply[k]+=waterStock[k];
  const remaining=[...g.producers];
  for(let pass=0;pass<GOODS.length;pass++){
   let changed=false;
   for(let i=remaining.length-1;i>=0;i--){const r=recipes[remaining[i]]!;
    if(!g.external&&GOODS.some(k=>r.input[k]>0&&g.viableSupply[k]<Math.min(3,r.input[k]*.25)))continue;
    for(const k of GOODS)g.viableSupply[k]+=r.output[k];
    remaining.splice(i,1);changed=true;
   }
   if(!changed)break;
  }
  const project=w.projects?.active;
  if(project&&!w.projects?.paused&&g.external&&externalWeight)for(const k of GOODS)g.demand[k]+=projectPlanningRate(projectRemaining(w,project,k),externalWorkers)*Math.max(1,g.workers)/externalWeight;
  if(center&&g.id===researchComponent)for(const k of GOODS)g.demand[k]+=projectPlanningRate(researchRemaining(w,k),g.workers,true);
  for(const {site,component} of metroComponents)if(component===g.id)for(const k of GOODS)g.demand[k]+=projectPlanningRate(metroRemaining(w,site,k),g.workers,true);
  refreshShortages(w,g);
 }
 const plan:GrowthPlan={groups,component,pendingJobs:[...groups.values()].reduce((n,g)=>n+g.pendingJobs,0),pendingHousing:[...groups.values()].reduce((n,g)=>n+g.pendingHousing,0),freeWorkers:[...groups.values()].reduce((n,g)=>n+Math.max(0,g.workers-g.jobs-g.pendingJobs),0),potential:{residential:0,commercial:0,industrial:0}};
 forecastCache.set(w,{metrics:m,plan});return plan;
}
const producerChoices=new WeakMap<World,Map<Good,Kind[]>>();
function producersFor(w:World,good:Good):Kind[]{
 let choices=producerChoices.get(w);if(!choices){choices=new Map();producerChoices.set(w,choices);}
 const old=choices.get(good);if(old)return old;
 const result=goodsKinds.filter(id=>canUnlockBuilding(w,id)&&recipes[id]!.output[good]>0);choices.set(good,result);return result;
}
function refreshShortages(w:World,g:GrowthGroup){
 // Planned nameplate output already counts: a temporarily idle factory is
 // not a reason to build a duplicate. Inventory covers a short horizon.
 for(const k of GOODS)g.shortage[k]=Math.max(0,g.demand[k]-g.supply[k]-g.inventory[k]/3);
 // Follow unmet downstream demand into upstream recipes. Max propagation,
 // bounded depth and no additive recursion prevent circular recipe inflation.
 for(let pass=0;pass<3;pass++){
  const next={...g.shortage};
  for(const k of GOODS){if(g.shortage[k]<1)continue;
   let producer:Kind|undefined,bestCost=Infinity,bestJobs=Infinity;
   for(const id of producersFor(w,k)){
    const cost=GOODS.reduce((n,input)=>n+Math.max(0,recipes[id]!.input[input]-g.supply[input]-g.inventory[input]/3),0),jobs=jobsFor(id);
    if(cost<bestCost||cost===bestCost&&jobs<bestJobs){producer=id;bestCost=cost;bestJobs=jobs;}
   }
   if(!producer)continue;const r=recipes[producer]!,scale=Math.min(1,g.shortage[k]/r.output[k]);
   for(const input of GOODS)if(r.input[input])next[input]=Math.max(next[input],Math.max(0,g.demand[input]+r.input[input]*scale-g.supply[input]-g.inventory[input]/3));
  }
  g.shortage=next;
 }
}
// Batch forecasts share the road topology but never mutate the cached report.
// Each accepted site immediately reserves its jobs, housing, utilities and
// production so the next investment cannot spend the same headroom twice.
export function growthBatch(w:World,m:Metrics):GrowthPlan{
 const base=planGrowth(w,m);return {...base,groups:new Map(base.groups)};
}
export function reserveGrowth(w:World,plan:GrowthPlan,lot:Lot,special?:IndustrySpecialization):void{
 const id=plan.component(lot),old=id===undefined?undefined:plan.groups.get(id);if(id===undefined||!old)return;
 const g:GrowthGroup={...old,demand:{...old.demand},supply:{...old.supply},viableSupply:{...old.viableSupply},shortage:{...old.shortage},utilities:{...old.utilities}};
 const forecastResidents=(group:GrowthGroup)=>group.residents+Math.min(group.pendingHousing+Math.max(0,group.housing-group.residents),Math.max(8,group.residents*.10));
 const before=forecastResidents(g),jobs=jobsFor(lot.kind),housing=cap(lot.kind);
 g.pendingJobs+=jobs;g.pendingHousing+=housing;
 const extra=forecastResidents(g)-before;const householdScale=householdDemandScale(w.population);g.demand.food+=extra*.32*householdScale;g.demand.consumer+=extra*.22*householdScale;
 const demand=utilityDemand(lot);g.utilities.power+=demand.power;g.utilities.water+=demand.water;
 const recipe=recipes[lot.kind];
 if(lot.kind==='shop'){g.retail+=retailCapacityPerShop(w.population);g.shops++;}
 else if(isOffice(lot.kind))g.officeJobs+=jobs;
 else if(recipe&&!recipe.warehouse)g.industryJobs+=jobs;
 if(recipe&&special)g.supply[special.product]+=recipe.output[special.product];
 else if(recipe){
  const viable=!recipe.warehouse&&(g.external||GOODS.every(k=>!recipe.input[k]||g.viableSupply[k]>=Math.min(3,recipe.input[k]*.25)));
  for(const k of GOODS){g.supply[k]+=recipe.output[k];g.demand[k]+=recipe.input[k];if(viable)g.viableSupply[k]+=recipe.output[k];}
 }
 refreshShortages(w,g);
 plan.groups.set(id,g);plan.pendingJobs+=jobs;plan.pendingHousing+=housing;
 plan.freeWorkers+=Math.max(0,g.workers-g.jobs-g.pendingJobs)-Math.max(0,old.workers-old.jobs-old.pendingJobs);
}
const denied=(reason:GrowthReason):GrowthDecision=>({score:0,reason});
const allowed=(score:number):GrowthDecision=>({score:Math.max(1,Math.min(100,score)),reason:'ready'});
export function industryFit(g:GrowthGroup,kind:Kind,old?:Kind):{score:number;inputs:boolean}{
 const r=recipes[kind];if(!r||r.warehouse)return {score:0,inputs:false};
 const prev=old?recipes[old]:undefined;
 let score=0,inputs=true;
 for(const k of GOODS){
  if(r.output[k]){const gap=Math.max(0,g.shortage[k]+(prev?.output[k]??0)-g.inventory[k]/6);score+=Math.min(gap,r.output[k])*Math.min(1,gap/Math.max(1,r.output[k]*.35));}
  if(r.input[k]&&!g.external&&g.viableSupply[k]-(prev?.output[k]??0)<Math.min(3,r.input[k]*.25))inputs=false;
 }
 return {score,inputs};
}
export function assessGrowth(w:World,m:Metrics,plan:GrowthPlan,cell:Cell,kind:Kind,sector:Sector,old?:Kind):GrowthDecision{
 const id=plan.component(cell);if(id===undefined)return denied('road');const g=plan.groups.get(id);if(!g)return denied('road');
 const capacity=cap(kind)-(old?cap(old):0),jobs=jobsFor(kind)-(old?jobsFor(old):0);
 const before=old?utilityDemand({...cell,kind:old,rotation:0}):pair(),after=utilityDemand({...cell,kind,rotation:0});
 const coverage=Math.min(...(['power','water'] as const).map(k=>clamp(g.capacity[k]/Math.max(1,g.utilities[k]+Math.max(0,after[k]-before[k])))));
 const spareHousing=Math.max(0,g.housing+g.pendingHousing-g.residents);
 const labor=g.workers-g.jobs-g.pendingJobs;
 // A legacy oversupply of office space must not prevent restoring local
 // goods supply. The workforce allocator fills productive jobs first.
 const productiveLabor=labor+g.officeJobs;
 const earlyCommerce=sector==='commercial'&&!systemAvailable(w,'goods');
 const employmentBudget=sector==='industrial'||kind==='shop'&&!earlyCommerce?productiveLabor:labor;
 const incomingWorkers=Math.floor(Math.min(spareHousing,Math.max(6,g.residents*.10))*.65*.65);
 if(sector==='residential'){
  const starter=g.housing+g.pendingHousing<36;
  const cityFactor=housingEmploymentFactor(w.population,m.workers,m.employed+plan.pendingJobs,plan.pendingHousing);
  const localFactor=housingEmploymentFactor(w.population,g.workers,g.jobs+g.pendingJobs,g.pendingHousing);
  const employmentFactor=Math.min(cityFactor,localFactor);
  if(employmentFactor<=0)return denied('employment');
  const target=housingReserveTarget(g.residents,-labor)*employmentFactor;
  if(!starter&&(capacity<=0||spareHousing>=target||spareHousing+capacity>Math.max(24,target*2,Math.max(0,-labor)*1.6)))return denied('housing');
  // Additional housing can cure a staffing shortage even with strained utilities.
  if(!starter&&coverage<.40&&labor>=0&&spareHousing>0)return denied('utilities');
  const pressure=starter?90:48+Math.min(36,Math.max(0,-labor)*1.1)+Math.min(12,g.residents/30);
  return allowed((pressure*(.6+.4*coverage)-Math.max(0,capacity-target)*.25)*employmentFactor);
 }
 if(!systemAvailable(w,'goods')&&sector==='industrial')return denied('locked');
 const starterShop=kind==='shop'&&!old&&g.shops===0&&g.housing+g.pendingHousing>=8&&g.workers+incomingWorkers>=Math.min(3,jobs);
 // Until industry unlocks, business is the primary private employment outlet.
 // Count existing and reserved jobs, not just retail sales, and leave a labor buffer.
 const jobGap=Math.max(0,Math.ceil(g.workers*.8)-g.jobs-g.pendingJobs);
 const earlyJobDemand=earlyCommerce&&jobGap>=Math.max(3,Math.ceil(jobs*.4));
 // An office can open partially staffed; don't require all twenty staff at once.
 const minimumWorkers=earlyCommerce&&isOffice(kind)&&earlyJobDemand?Math.max(6,Math.ceil(jobs*.4)):jobs;
 if(!starterShop&&(g.residents<8||minimumWorkers>Math.max(0,employmentBudget+incomingWorkers)||jobs>0&&employmentBudget<0))return denied('workers');
 if(!starterShop&&coverage<.65&&jobs>0)return denied('utilities');
 if(sector==='commercial'){
  if(kind==='shop'){
   const retailGap=Math.max(0,householdRetailDemand(g.residents,w.population)-g.retail+(old==='shop'?retailCapacityPerShop(w.population):0));
   if(!starterShop&&!earlyJobDemand&&retailGap<Math.max(3,8-g.residents*.01))return denied('goods');
   return allowed((starterShop?88:Math.max(52+Math.min(35,retailGap),earlyJobDemand?65+Math.min(25,jobGap*2):0))*coverage);
  }
  // Offices are a residual employment outlet, not a way to consume the
  // labor required to make and distribute everyday goods.
  if(earlyCommerce){
   if(!earlyJobDemand||jobs<=0||labor<Math.min(jobs,6))return denied('workers');
   const retailReserve=householdRetailDemand(g.residents,w.population)>g.retail?6:0;
   if(labor+incomingWorkers-minimumWorkers<retailReserve)return denied('goods');
   return allowed((72+Math.min(23,jobGap*1.5))*coverage);
  }
  const unmetSupply=GOODS.reduce((n,k)=>n+g.shortage[k],0),reserve=householdRetailDemand(g.residents,w.population)>g.retail?6:0;
  if(labor+incomingWorkers-jobs<reserve||systemAvailable(w,'goods')&&unmetSupply>12&&labor-jobs<Math.max(8,g.workers*.12))return denied('goods');
  if(jobs<=0||labor<Math.min(jobs,6))return denied('workers');
  return allowed((35+Math.min(35,labor*.5))*coverage);
 }
 const fit=industryFit(g,kind,old);
 if(!fit.inputs)return denied('inputs');
 if(fit.score<1)return denied('goods');
 return allowed((48+Math.min(42,fit.score*1.5))*coverage);
}
export function growthReasonLabel(reason:GrowthReason,lang:'de'|'en'){
 const labels:Record<GrowthReason,[string,string]>={ready:['Ready for investment','Bereit für Investitionen'],housing:['Housing reserve already sufficient (including construction)','Wohnraumreserve bereits ausreichend (inkl. Baustellen)'],employment:['Not enough jobs for additional residents','Zu wenige Arbeitsplätze für weitere Einwohner'],workers:['Not enough reachable workers','Zu wenig erreichbare Arbeitskräfte'],utilities:['Utility capacity is strained','Versorgungskapazität ausgelastet'],goods:['Existing businesses cover demand','Vorhandene Betriebe decken den Bedarf'],inputs:['Missing upstream goods or import access','Vorprodukte oder Importanschluss fehlen'],road:['No street access','Kein Straßenanschluss'],locked:['Not yet unlocked','Noch nicht freigeschaltet'],land:['No vacant designated land','Keine freien ausgewiesenen Bauflächen']};
 return labels[reason][lang==='de'?1:0];
}
