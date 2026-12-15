import {landmarkReserved} from './districtLandmarks';
import {at,BUILDINGS,cellKey,validCell,NEIGHBORS,isOriginalGateway,isPublicRoute,visualHash,accessCity,accessLinks,zoneAccess,MAX_ZONE_DEPTH,isDistrictIndustry,housingReserveTarget,isRailStation,stationLots,hasOverhead} from './districtModel';
import type {Cell,Kind,Lot,DistrictIndustryKind} from './districtModel';
import type {World,Metrics,ConstructionOrder} from './districtEconomy';
import {parcelOf,parcelSize,cellTerrain} from './districtTerrain';
import {canUnlockBuilding,systemAvailable} from './districtFlow';
import {chapterCareer,chapterReached} from './districtChapters';
import {jobsFor} from './districtNeighborhood';
import {recipes,GOODS,nodeStock,initialMarket,stock} from './districtMarket';
import type {Good} from './districtMarket';
import {industryBlueprintUnlocked} from './districtProjects';
import {planGrowth,assessGrowth,industryFit,growthBatch,reserveGrowth} from './districtGrowth';
import type {GrowthPlan,GrowthDecision,GrowthReason} from './districtGrowth';
import {ZONE_GROWTH_INTERVAL,zoneConstructionLimits,housingEmploymentFactor} from './districtScaling';
export {ZONE_GROWTH_INTERVAL,zoneConstructionLimits} from './districtScaling';

export const ZONE_TYPES=['residential','commercial','industrial'] as const;
export type ZoneType=typeof ZONE_TYPES[number];
export type Density=1|2|3;
export type IndustrySpecialization={kind:DistrictIndustryKind;product:Good;district:string};
export type ZoneCell=Cell&{type:ZoneType;density:Density;specialization?:IndustrySpecialization};
// Upgrade intact old three-column blueprints only when their original empty
// corner is still vacant, dry and owned. Never overwrite user construction.
export function restoreIndustryFrontage(w:World):World{
 if(!w.zones?.length)return w;
 const groups=new Map<string,ZoneCell[]>();for(const z of w.zones){const spec=z.specialization;if(!spec||!['food','consumer','industrial'].includes(spec.product))continue;const group=groups.get(spec.district)??[];group.push(z);groups.set(spec.district,group);}
 const occupied=new Set(w.city.map(cellKey)),zoned=new Set(w.zones.map(cellKey));
 for(const o of w.construction??[]){occupied.add(cellKey(o.lot));if(isRailStation(o.lot.kind))for(const l of stationLots(o.lot))occupied.add(cellKey(l));if(o.lot.kind==='farm')for(let i=0;i<9;i++)occupied.add(cellKey({x:o.lot.x+i%3-1,z:o.lot.z+Math.floor(i/3)-1}));}
 const additions:Lot[]=[],zones:ZoneCell[]=[];
 for(const [district,group] of groups){
  if(group.length!==5||group.some(z=>z.specialization?.kind==='district-frontage'))continue;
  const [product,ax,az,ar]=district.split(':'),x=Number(ax),z=Number(az),r=Number(ar);
  const position=(dx:number,dz:number):Cell=>({x:x+(r===0?dx:r===1?-dz:r===2?-dx:dz),z:z+(r===0?dz:r===1?dx:r===2?-dz:-dx)});
  const expected=[position(-1,-1),position(0,-1),position(1,-1),position(-1,1),position(0,1)];
  if(!expected.every(c=>group.some(g=>cellKey(g)===cellKey(c))))continue;
  const c=position(1,1),key=cellKey(c);if(!owns(w,c)||occupied.has(key)||zoned.has(key)||isPublicRoute(c,w.size)||hasOverhead(w.city,c))continue;
  const terrain=cellTerrain(w,c);if(terrain.wet||!terrain.buildable)continue;
  additions.push({...c,kind:'district-frontage',rotation:(r+2)%4,developer:true});
  zones.push({...c,type:'industrial',density:3,specialization:{kind:'district-frontage',product:product as Good,district}});occupied.add(key);zoned.add(key);
 }
 return additions.length?{...w,city:[...w.city,...additions],zones:[...w.zones,...zones]}:w;
}
export type ZoneTool={type:ZoneType;density:Density}|{type:'remove'};
export type ZonePreview={tool:ZoneTool;cells:(Cell&{valid:boolean;unchanged?:boolean;reason?:'blocked'|'distance';depth?:number})[];count:number;unreachable?:number};
const POOLS:Record<ZoneType,Record<Density,readonly Kind[]>>={
 residential:{1:['house-a','house-b','house-c','house-e'],2:['house-d','house-f','house-g'],3:['apartment-tower','residential-skyscraper']},
 commercial:{1:['shop'],2:['office'],3:['office-tower','business-skyscraper']},
 industrial:{1:['workshop'],2:['factory','materials-plant'],3:['large-factory','metalworks','technology-plant']}
};
export function privateKind(kind:Kind){return isDistrictIndustry(kind)||ZONE_TYPES.some(t=>([1,2,3] as const).some(d=>POOLS[t][d].includes(kind)));}
const typeByKind=new Map<Kind,ZoneType>();for(const t of ZONE_TYPES)for(const d of [1,2,3] as const)for(const k of POOLS[t][d])typeByKind.set(k,t);
export function zoneTypeFor(kind:Kind):ZoneType|undefined{return isDistrictIndustry(kind)?'industrial':typeByKind.get(kind);}
export function zoneUnlocked(w:World,type:ZoneType,density:Density){
 if(w.mode==='sandbox')return true;
 if(type==='industrial'&&!systemAvailable(w,'goods'))return false;
 if(density===1)return true;
 return chapterCareer(w)?chapterReached(w,density===2?(type==='industrial'?5:1):8,density===2?(type==='industrial'?2:1):3):POOLS[type][density].some(k=>canUnlockBuilding(w,k));
}
export const zoneAt=(w:World,c:Cell)=>w.zones?.find(z=>cellKey(z)===cellKey(c));
export function clearZones(w:World,keys:ReadonlySet<string>):World{
 if(!w.zones?.some(z=>keys.has(cellKey(z))))return w;
 return {...w,zones:w.zones.filter(z=>!keys.has(cellKey(z)))};
}
const owns=(w:World,c:Cell)=>validCell(c,w.size)&&w.parcels.includes(parcelOf(c,parcelSize(w)));
export const zoneDepth=(w:World,c:Cell)=>accessLinks(accessCity(w.city,w.zones)).get(cellKey(c))?.depth;
export function planZone(w:World,a:Cell,b:Cell,tool:ZoneTool):ZonePreview{
 const cells:ZonePreview['cells']=[];if(!validCell(a,w.size)||!validCell(b,w.size))return {tool,cells,count:0};
 const existing=new Map((w.zones??[]).map(z=>[cellKey(z),z])),pending=new Map((w.construction??[]).map(o=>[cellKey(o.lot),o.lot]));
 // Farms reserve 3x3; placement of any pending infrastructure takes priority.
 const farmPending=new Set<string>();for(const o of w.construction??[])if(o.lot.kind==='farm')for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)farmPending.add(cellKey({x:o.lot.x+dx,z:o.lot.z+dz}));
 let count=0;
 for(let z=Math.min(a.z,b.z);z<=Math.max(a.z,b.z);z++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++){
  const c={x,z},key=cellKey(c),old=existing.get(key),lot=at(w.city,c)??pending.get(key);
  let valid=false,unchanged=false;
  if(tool.type==='remove')valid=!!old&&owns(w,c)&&(!old.specialization||!at(w.city,c));
  else if(!old?.specialization&&!isDistrictIndustry(lot?.kind??'road')&&zoneUnlocked(w,tool.type,tool.density)&&owns(w,c)&&!isPublicRoute(c,w.size)&&!landmarkReserved(w,c)&&!farmPending.has(key)&&!hasOverhead(w.city,c)&&(!lot||lot.developer===true&&zoneTypeFor(lot.kind)===tool.type)){
   const t=cellTerrain(w,c);unchanged=t.buildable&&!t.wet&&!!old&&old.type===tool.type&&old.density===tool.density;valid=t.buildable&&!t.wet&&!unchanged;
  }
  cells.push({...c,valid,...(unchanged?{unchanged:true}:{}),...(!valid&&!unchanged?{reason:'blocked' as const}:{})});
 }
 if(tool.type==='remove')return {tool,cells,count:cells.filter(c=>c.valid).length};
 // Evaluate the entire prospective rectangle together. Existing designations
 // provide continuity, but pending municipal footprints are excluded.
 const prospective=new Map(existing);
 for(const c of cells)if(c.valid||c.unchanged)prospective.set(cellKey(c),{x:c.x,z:c.z,type:tool.type,density:tool.density});
 const links=zoneAccess(w.city,[...prospective.values()].filter(c=>!farmPending.has(cellKey(c))&&(!pending.has(cellKey(c))||pending.get(cellKey(c))!.developer)));
 let unreachable=0;
 for(const c of cells){if(!c.valid&&!c.unchanged)continue;const depth=links.get(cellKey(c))?.depth;
  if(depth===undefined||depth>MAX_ZONE_DEPTH){c.valid=false;c.unchanged=false;c.reason='distance';unreachable++;}
  else {c.depth=depth;if(c.valid)count++;}
 }
 return {tool,cells,count,unreachable};
}
export function paintZone(w:World,a:Cell,b:Cell,tool:ZoneTool):World{
 const plan=planZone(w,a,b,tool);if(!plan.count)return w;
 const zones=new Map((w.zones??[]).map(z=>[cellKey(z),z]));
 const removed=new Set<string>();
 for(const c of plan.cells)if(c.valid){const key=cellKey(c);if(tool.type==='remove'){zones.delete(key);removed.add(key);}else zones.set(key,{x:c.x,z:c.z,type:tool.type,density:tool.density});}
 // Dezoning cancels only unfinished private development, never completed buildings.
 const construction=w.construction?.filter(o=>{if(!o.lot.developer)return true;const key=cellKey(o.lot),z=zones.get(key);return !removed.has(key)&&!!z&&permitted(z).includes(o.lot.kind);});
 return {...w,zones:[...zones.values()],...(construction?{construction}:{})};
}
export function decodeZones(raw:unknown,w:World):ZoneCell[]|null{
 if(!Array.isArray(raw)||raw.length>w.size**2)return null;const result:ZoneCell[]=[],seen=new Set<string>();
 for(const z of raw){if(!z||!owns(w,z)||!ZONE_TYPES.includes(z.type)||![1,2,3].includes(z.density)||!zoneUnlocked(w,z.type,z.density)||seen.has(cellKey(z))||isOriginalGateway(z,w.size))return null;
 const t=cellTerrain(w,z),lot=at(w.city,z);if(!t.buildable||t.wet||lot&&(!lot.developer||zoneTypeFor(lot.kind)!==z.type))return null;seen.add(cellKey(z));const s=z.specialization;
  if(s!==undefined){if(z.type!=='industrial'||z.density!==3||!s||!isDistrictIndustry(s.kind)||!GOODS.includes(s.product)||typeof s.district!=='string'||!/^([a-z]+):\d{1,3}:\d{1,3}:[0-3]$/.test(s.district)||!s.district.startsWith(s.product+':')||!industryBlueprintUnlocked(w,s.product)||lot&&lot.kind!==s.kind)return null;}
  else if(lot&&isDistrictIndustry(lot.kind))return null;
  result.push({x:z.x,z:z.z,type:z.type,density:z.density,...(s?{specialization:{kind:s.kind,product:s.product,district:s.district}}:{})});}
 return result;
}
const definitions=new Map(BUILDINGS.map(b=>[b.id,b]));
const definition=(k:Kind)=>definitions.get(k)!;
const permitted=(z:ZoneCell):Kind[]=>z.specialization?[z.specialization.kind]:([1,2,3] as const).filter(d=>d<=z.density).flatMap(d=>[...POOLS[z.type][d]]);
const available=(w:World,z:ZoneCell)=>permitted(z).filter(k=>canUnlockBuilding(w,k));
type Candidate={kind?:Kind;decision:GrowthDecision};
const candidateCache=new WeakMap<GrowthPlan,Map<string,Candidate>>();
function candidate(w:World,z:ZoneCell,m:Metrics,plan:GrowthPlan):Candidate{
 // A blueprint fixes the industry mix. Construction is gradual and production still requires real workers and utilities.
 if(z.specialization)return industryBlueprintUnlocked(w,z.specialization.product)?{kind:z.specialization.kind,decision:{score:110,reason:'ready'}}:{decision:{score:0,reason:'locked'}};
 let cache=candidateCache.get(plan);if(!cache){cache=new Map();candidateCache.set(plan,cache);}
 const cacheKey=plan.component(z)+'|'+z.type+'|'+z.density,existing=cache.get(cacheKey);if(existing)return existing;
 const choices=available(w,z);let best:Candidate={decision:{score:0,reason:'locked'}};
 for(const kind of choices){const decision=assessGrowth(w,m,plan,z,kind,z.type);if(!decision.score){if(!best.kind&&(best.decision.reason==='locked'||decision.reason==='workers'||decision.reason==='employment'||decision.reason==='inputs'&&best.decision.reason==='goods'))best={decision};continue;}
  // Prefer larger permitted density only when the forecast supports it.
  const preference=POOLS[z.type][z.density].includes(kind)?3:0;
  const score=decision.score+preference;
  if(score>best.decision.score)best={kind,decision:{...decision,score}};
 }
 cache.set(cacheKey,best);return best;
}
export function zoneHousingReserve(w:World,z:ZoneCell,m:Metrics):{vacant:number;pending:number;target:number}|null{
 if(z.type!=='residential')return null;const p=planGrowth(w,m),id=p.component(z),g=id===undefined?undefined:p.groups.get(id);if(!g)return null;
 return {vacant:Math.max(0,g.housing-g.residents),pending:g.pendingHousing,target:Math.ceil(housingReserveTarget(g.residents,g.jobs+g.pendingJobs-g.workers)*Math.min(housingEmploymentFactor(w.population,m.workers,m.employed+p.pendingJobs,p.pendingHousing),housingEmploymentFactor(w.population,g.workers,g.jobs+g.pendingJobs,g.pendingHousing)))};
}
export function zoneGrowthReason(w:World,z:ZoneCell,m:Metrics):GrowthReason{return candidate(w,z,m,planGrowth(w,m)).decision.reason;}
export function zoneStatus(w:World,z:ZoneCell,m:Metrics):'built'|'building'|'road'|'demand'|'ready'{
 if(at(w.city,z))return 'built';if(!zoneDepth(w,z))return 'road';if(w.construction?.some(o=>cellKey(o.lot)===cellKey(z)))return 'building';
 return candidate(w,z,m,planGrowth(w,m)).kind?'ready':'demand';
}
export function growthSummary(w:World,m:Metrics){
 const plan=planGrowth(w,m),occupied=new Set((w.construction??[]).map(o=>cellKey(o.lot)));
 const reasons:Record<ZoneType,GrowthReason>={residential:'land',commercial:'land',industrial:'land'},potential={residential:0,commercial:0,industrial:0};
 for(const z of w.zones??[]){if(at(w.city,z)||isPublicRoute(z,w.size)||occupied.has(cellKey(z)))continue;const c=candidate(w,z,m,plan);if(c.decision.score>potential[z.type]){potential[z.type]=Math.min(100,Math.round(c.decision.score));reasons[z.type]='ready';}else if(!potential[z.type])reasons[z.type]=c.decision.reason;}
 return {...plan,potential,reasons};
}
// Construction starts every two simulation seconds. Mature cities can run
// multiple projects concurrently; small settlements still grow at a modest pace.
const siteBonusCache=new WeakMap<World['city'],WeakMap<NonNullable<World['zones']>,Map<string,number>>>();
function siteBonuses(w:World){
 let byZone=siteBonusCache.get(w.city);if(!byZone){byZone=new WeakMap();siteBonusCache.set(w.city,byZone);}
 const zones=w.zones!,old=byZone.get(zones);if(old)return old;
 const result=new Map<string,number>();for(const z of zones){if(z.type!=='residential')continue;let bonus=0;for(const n of NEIGHBORS){const lot=at(w.city,{x:z.x+n.x,z:z.z+n.z});if(!lot)continue;if(definition(lot.kind).category==='nature')bonus+=1.5;if(lot.kind!=='district-frontage'&&zoneTypeFor(lot.kind)==='industrial')bonus-=2;}result.set(cellKey(z),bonus);}
 byZone.set(zones,result);return result;
}
type GrowthSite={zone:ZoneCell;key:string;bonus:number};
type GrowthSiteGroup={component:number;total:number;vacant:GrowthSite[]};
const siteGroupsCache=new WeakMap<World['city'],WeakMap<NonNullable<World['zones']>,Map<number,GrowthSiteGroup[]>>>();
function growthSites(w:World,plan:GrowthPlan):GrowthSiteGroup[]{
 const zones=w.zones!,city=w.city;
 let byZone=siteGroupsCache.get(city);if(!byZone){byZone=new WeakMap();siteGroupsCache.set(city,byZone);}
 let bySize=byZone.get(zones);if(!bySize){bySize=new Map();byZone.set(zones,bySize);}
 const old=bySize.get(w.size);if(old)return old;
 const links=accessLinks(accessCity(city,zones)),bonuses=siteBonuses(w),groups=new Map<string,GrowthSiteGroup>();
 for(const z of zones){
  const key=cellKey(z),link=links.get(key);if(!link||isPublicRoute(z,w.size))continue;
  const component=plan.component(z);if(component===undefined)continue;
  const family=component+'|'+z.type+'|'+z.density+(z.specialization?'|'+z.specialization.product+'|'+z.specialization.kind:'');
  const groupKey=family+'|'+link.depth+'|'+Math.floor(z.x/8)+':'+Math.floor(z.z/8);
  let group=groups.get(groupKey);if(!group){group={component,total:0,vacant:[]};groups.set(groupKey,group);}
  group.total++;if(!at(city,z)&&!hasOverhead(city,z))group.vacant.push({zone:z,key,bonus:bonuses.get(key)??0});
 }
 const result=[...groups.values()];bySize.set(w.size,result);return result;
}
export function growZones(w:World,m:Metrics):World{
 if(!w.zones?.length)return w;
 const orders=w.construction??[],limits=zoneConstructionLimits(w.population);
 const slots=Math.min(limits.starts,limits.concurrent-orders.filter(o=>o.lot.developer).length);if(slots<=0)return w;
 const occupied=new Set(orders.flatMap(o=>o.lot.kind==='farm'?Array.from({length:9},(_,i)=>cellKey({x:o.lot.x+i%3-1,z:o.lot.z+Math.floor(i/3)-1})): [cellKey(o.lot)])),links=accessLinks(accessCity(w.city,w.zones));
 const vacant=w.zones.filter(z=>{const key=cellKey(z);return !at(w.city,z)&&!hasOverhead(w.city,z)&&!occupied.has(key)&&links.has(key)&&!isPublicRoute(z,w.size);});
 if(!vacant.length)return w;
 const plan=growthBatch(w,m);
 // Economic choices are shared within a road component / zone family. Sort
 // each queue once by local desirability instead of rescanning the entire city
 // for every additional building in the batch.
 type Site={zone:ZoneCell;bonus:number};
 type Queue={component:number;sites:Site[];cursor:number;total:number;developed:number};
 const queues:Queue[]=[],round=Math.floor(w.seconds/ZONE_GROWTH_INTERVAL);
 // Static grouping and built status persist until city or zoning changes.
 // Only pending occupancy and the deterministic round variation are dynamic.
 // No queue can contribute more than slots winners in a single batch.
 for(const group of growthSites(w,plan)){
  const q:Queue={component:group.component,sites:[],cursor:0,total:group.total,developed:group.total-group.vacant.length};
  for(const entry of group.vacant){
   if(occupied.has(entry.key)){q.developed++;continue;}
   const z=entry.zone,variation=(visualHash(z.x+round*19,z.z+(w.seed%997))%1000)/1000*4,site={zone:z,bonus:entry.bonus+variation};
   // Stable descending top-K, preserving the original sort's tie order.
   let i=q.sites.length;while(i>0&&q.sites[i-1].bonus<site.bonus)i--;
   if(i>=slots)continue;q.sites.splice(i,0,site);if(q.sites.length>slots)q.sites.pop();
  }
  if(q.sites.length)queues.push(q);
 }
 const added:ConstructionOrder[]=[];
 for(let i=0;i<slots;i++){
  let best:{queue:Queue;lot:Lot;score:number}|undefined;
  for(const q of queues){
   const site=q.sites[q.cursor];if(!site)continue;const z=site.zone,choice=candidate(w,z,m,plan),kind=choice.kind;if(!kind)continue;
   const score=choice.decision.score+site.bonus+12*(1-q.developed/q.total);
   if(!best||score>best.score)best={queue:q,lot:{x:z.x,z:z.z,kind,rotation:0,developer:true},score};
  }
  if(!best)break;
  const special=best.queue.sites[best.queue.cursor].zone.specialization;
  best.queue.cursor++;best.queue.developed++;
  const lot=best.lot,duration=definition(lot.kind).cost>=2000?8:3;
  added.push({lot,readyAt:w.seconds+duration});
  reserveGrowth(w,plan,lot,special);
  // Only the affected component's candidate scores have changed.
  const cache=candidateCache.get(plan);if(cache){for(const type of ZONE_TYPES)for(const density of [1,2,3])cache.delete(best.queue.component+'|'+type+'|'+density);
   // Housing also shares a citywide workforce budget. Reservations can change
   // residential eligibility in other road components in this same batch.
   if(definition(lot.kind).capacity>0||jobsFor(lot.kind)>0)for(const key of cache.keys())if(key.includes('|residential|'))cache.delete(key);
  }
 }
 return added.length?{...w,construction:[...orders,...added]}:w;
}
// Density is an explicit ceiling AND family, not a ladder that forces every
// detached home into a skyscraper. Upgrades stay within the designated pool.
export function upgradeZones(w:World,m:Metrics):World{
 if(!(w.autoDevelopment??w.mode==='career')||!w.zones?.length)return w;
 const zones=new Map(w.zones.map(z=>[cellKey(z),z])),plan=planGrowth(w,m);
 let best:{lot:Lot;kind:Kind;score:number}|undefined;
 for(const lot of w.city){if(!lot.developer)continue;const key=cellKey(lot),z=zones.get(key);if(!z||!zoneDepth(w,z))continue;
  if(z.type==='industrial')continue; // Industry retools through the supply-chain regulator, not a linear upgrade ladder.
  const pool=available(w,z),current=pool.indexOf(lot.kind);
  // Allow moving up into a deliberately rezoned higher density, never downgrade.
  const kind=current<0?pool.find(k=>definition(k).cost>definition(lot.kind).cost):pool[current+1];
  if(!kind)continue;
  const h=m.population.homes.get(key),job=m.population.workplaces.get(key);
  if(!assessGrowth(w,m,plan,lot,kind,z.type,lot.kind).score)continue;
  const local=m.urban.values.get(key)??(m.happiness-5);
  const localUtility=m.utilities.lots.get(key);if(m.happiness<78||local<68||m.utilities.quality<.80||(localUtility&&Math.min(localUtility.power,localUtility.water)<.75))continue;
  if(h){if(h.residents<h.capacity*.9||m.market.demand.residential<55)continue;}
  else if(job){if(job.filled<job.jobs*.9||m.population.unemployed<Math.min(8,Math.max(2,jobsFor(kind)-job.jobs)))continue;}
  else continue;
  if(!best||local>best.score)best={lot,kind,score:local};
 }
 return best?{...w,city:w.city.map(l=>l===best!.lot?{...l,kind:best!.kind}:l)}:w;
}

// A persistent candidate must remain economically preferable for 90 seconds.
// Retooling preserves inventory at the physical lot; obsolete inputs become
// sellable stock. In-flight freight with an old kind is safely cancelled.
export function rebalanceIndustry(w:World,m:Metrics):World{
 if(!w.zones?.length||!(w.autoDevelopment??w.mode==='career'))return w;
 const plan=planGrowth(w,m),zones=new Map(w.zones.map(z=>[cellKey(z),z])),state=w.market??initialMarket();
 let best:{key:string;lot:Lot;kind:Kind;score:number}|undefined;
 for(const lot of w.city){const key=cellKey(lot),z=zones.get(key);if(!lot.developer||z?.type!=='industrial'||z.specialization||isDistrictIndustry(lot.kind))continue;
  const id=plan.component(lot),g=id===undefined?undefined:plan.groups.get(id),r=recipes[lot.kind];if(!g||!r||r.warehouse)continue;
  const inv=nodeStock(state,key,lot.kind);
  for(const kind of available(w,z)){if(kind===lot.kind)continue;const replacement=recipes[kind];if(!replacement)continue;
   // A replacement may keep or increase an essential output, but may not
   // remove the last viable source of a needed good.
   if(GOODS.some(k=>r.output[k]>replacement.output[k]&&g.supply[k]-r.output[k]+replacement.output[k]+g.inventory[k]/3<g.demand[k]))continue;
   const fit=industryFit(g,kind),decision=assessGrowth(w,m,plan,lot,kind,'industrial',lot.kind);
   if(!fit.inputs||fit.score<8||!decision.score)continue;
   const score=fit.score+Math.min(8,GOODS.reduce((n,k)=>n+inv.output[k],0)/20);
   if(!best||score>best.score)best={key,lot,kind,score};
  }
 }
 if(!best)return w.retool?.key?{...w,retool:{key:'',kind:null,since:w.seconds,last:w.retool.last}}:w;
 const old=w.retool;
 if(!old||old.key!==best.key||old.kind!==best.kind)return {...w,retool:{key:best.key,kind:best.kind,since:w.seconds,last:old?.last??0}};
 if(w.seconds-old.since<90||w.seconds-old.last<120)return w;
 const inv=nodeStock(state,best.key,best.lot.kind),recipe=recipes[best.kind]!,input=stock(),output={...inv.output};
 for(const k of GOODS){const kept=recipe.input[k]>0?Math.min(inv.input[k],recipe.capacity):0;input[k]=kept;output[k]+=inv.input[k]-kept;}
 const city=w.city.map(l=>l===best!.lot?{...l,kind:best!.kind}:l);
 return {...w,city,market:{...state,nodes:{...state.nodes,[best.key]:{kind:best.kind,input,output}}},commissioning:{...w.commissioning,[best.key]:w.seconds},retool:{key:'',kind:null,since:w.seconds,last:w.seconds}};
}
