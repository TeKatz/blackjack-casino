import {commercialInvestmentDemand,householdDemandScale,cargoBufferFactor,retailCapacityPerShop,housingEmploymentFactor} from './districtScaling';
import {earlySpec,cellKey,isRoad,isRail,at,isService,facilityRules,serviceRules,isOffice,isRecreation,isUtility,UTILITY_RULES,housingReserveTarget} from './districtModel';
import type {City,Kind,Lot} from './districtModel';
import {analyzeCity,jobsFor} from './districtNeighborhood';
export const GOODS=['food','consumer','materials','industrial','metals','technology'] as const;
export type Good=typeof GOODS[number];
export type Stock=Record<Good,number>;
export type Taxes={residential:number;commercial:number;industrial:number};
export const defaultTaxes:Taxes={residential:10,commercial:10,industrial:10};
export const stock=(food=0,consumer=0,materials=0,industrial=0,metals=0,technology=0):Stock=>({food,consumer,materials,industrial,metals,technology});
export type Inventory={kind:Kind;input:Stock;output:Stock};
type Rates={production:Stock;use:Stock;sold:Stock;imports:Stock;exports:Stock;delivered:Stock};
const rates=():Rates=>({production:stock(),use:stock(),sold:stock(),imports:stock(),exports:stock(),delivered:stock()});
type Trade={imports:Stock;exports:Stock;delivered:Stock};
const trade=():Trade=>({imports:stock(),exports:stock(),delivered:stock()});
export type MarketState={stock:Stock;taxes:Taxes;nodes?:Record<string,Inventory>;rates?:Rates;pending?:Trade};
export const initialMarket=():MarketState=>({stock:stock(),taxes:{...defaultTaxes}});
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const recipes:Partial<Record<Kind,{output:Stock;input:Stock;capacity:number;warehouse?:boolean}>>={
 farm:{output:stock(36),input:stock(),capacity:64},
 'fish-farm':{output:stock(20),input:stock(),capacity:80},
 'cargo-harbor':{output:stock(),input:stock(),capacity:320,warehouse:true},
 workshop:{output:stock(0,18,0,9),input:stock(9),capacity:36},
 warehouse:{output:stock(),input:stock(),capacity:120,warehouse:true},
 factory:{output:stock(0,28,30),input:stock(0,0,0,12),capacity:60},
 logistics:{output:stock(),input:stock(),capacity:240,warehouse:true},
 'large-factory':{output:stock(0,40,70,55),input:stock(0,0,10),capacity:90},
 tank:{output:stock(),input:stock(),capacity:35,warehouse:true},
 'landmark-quarry':{output:stock(0,0,45),input:stock(),capacity:140},
 'materials-plant':{output:stock(0,0,60),input:stock(0,0,0,8),capacity:120},
 metalworks:{output:stock(0,0,0,0,48),input:stock(0,0,14,12),capacity:120},
 'technology-plant':{output:stock(0,0,0,0,0,32),input:stock(0,0,0,14,18),capacity:100},
 'distribution-center':{output:stock(),input:stock(),capacity:400,warehouse:true},
 'freight-terminal':{output:stock(),input:stock(),capacity:240,warehouse:true},
 'landmark-freight-hub':{output:stock(),input:stock(),capacity:400,warehouse:true},
 'district-food':{output:stock(36),input:stock(),capacity:100},
 'district-consumer':{output:stock(0,36),input:stock(12),capacity:100},
 'district-industrial':{output:stock(0,0,0,32),input:stock(8),capacity:100},
 'district-materials':{output:stock(0,0,40),input:stock(0,0,0,8),capacity:100},
 'district-metals':{output:stock(0,0,0,0,30),input:stock(0,0,10,10),capacity:100},
 'district-technology':{output:stock(0,0,0,0,0,24),input:stock(0,0,0,10,12),capacity:100},
 'district-storage':{output:stock(),input:stock(),capacity:240,warehouse:true},
 shop:{output:stock(),input:stock(),capacity:80}
};
const roadCosts:Partial<Record<Kind,number>>={'country-road':.12,road:.24,avenue:.65,highway:1.2};
const price:Stock=stock(1.3,2.1,1.8,2.6,4.2,7.5);
type Node={lot:Lot;key:string;recipe:NonNullable<typeof recipes[Kind]>;access:number;bonus:number};
type Profile={nodes:Node[];retail:number;offices:number;maintenance:number;jobs:number;storage:number};
const profiles=new WeakMap<City,Profile>();
export function marketProfile(city:City):Profile{
 const old=profiles.get(city);if(old)return old;
 const layout=analyzeCity(city),p:Profile={nodes:[],retail:0,offices:0,maintenance:0,jobs:0,storage:0};
 for(const lot of city){
  const n=layout.lots.get(cellKey(lot))!,access=n.roads?1:.5,recipe=recipes[lot.kind];p.jobs+=jobsFor(lot.kind,lot.serviceTier);
  if(recipe){p.nodes.push({lot,key:cellKey(lot),recipe,access,bonus:lot.kind==='farm'||lot.kind==='fish-farm'?1:1+n.industrialBonus});p.storage+=recipe.capacity;}
  if(lot.kind==='shop')p.retail+=32*access;
  if(isOffice(lot.kind))p.offices+=jobsFor(lot.kind)*access;
  if(isRoad(lot.kind))p.maintenance+=(roadCosts[lot.kind]??0)+(lot.rail!==undefined?.30:0);
  else if(isRail(lot.kind))p.maintenance+=.30;
  else if(lot.kind==='bus-stop')p.maintenance+=.6;
  else if(lot.kind==='cargo-harbor')p.maintenance+=8;
  else if(lot.kind==='ferry-terminal')p.maintenance+=3;
  else if(lot.kind==='navigation-buoy')p.maintenance+=.08;
  else if(earlySpec(lot.kind)&&!isUtility(lot.kind))p.maintenance+=earlySpec(lot.kind)!.maintenance;
   else if(lot.kind==='landmark-freight-hub')p.maintenance+=26;
  else if(lot.kind==='passenger-station'||lot.kind==='freight-terminal')p.maintenance+=lot.kind==='freight-terminal'?6:4;
  else if(facilityRules(lot.kind,lot.serviceTier))p.maintenance+=facilityRules(lot.kind,lot.serviceTier)!.maintenance;
   else if(isUtility(lot.kind))p.maintenance+=UTILITY_RULES[lot.kind].maintenance;
   else if(isRecreation(lot.kind))p.maintenance+=1.2;
   else if(lot.kind==='park'||lot.kind==='tree')p.maintenance+=lot.kind==='park'?.4:.06;
 }
 profiles.set(city,p);return p;
}
export function nodeStock(state:MarketState,key:string,kind:Kind):Inventory{
 const old=state.nodes?.[key];return old?.kind===kind?old:{kind,input:stock(),output:stock()};
}
export type Shipment={from:string|null;to:string|null;fromKind:Kind|null;toKind:Kind|null;good:Good;amount:number;projectId?:string};
export function inventoryCapacity(kind:Kind,population=0):number{return (recipes[kind]?.capacity??0)*cargoBufferFactor(population);}
export function inputTarget(kind:Kind,g:Good,population=0):number{
 const r=recipes[kind];if(!r)return 0;
 const factor=cargoBufferFactor(population);
 if(kind==='shop')return g==='food'||g==='consumer'?r.capacity*factor:0;
 if(r.warehouse)return r.capacity*factor;
 return r.input[g]>0?Math.min(r.capacity,Math.max(24,r.input[g]*3))*factor:0;
}
// Cargo remains reserved in its origin's output until the truck completes its route.
// This makes cancelled trips and reloading an old save lossless, without persisting vehicle agents.
export function settleShipment(city:City,state:MarketState,c:Shipment,population=0):MarketState{
 if(!Number.isFinite(c.amount)||c.amount<=0||c.from===c.to||c.from===null&&c.to===null)return state;
 const get=(k:string|null)=>{if(k===null)return undefined;const [x,z]=k.split(':').map(Number);return at(city,{x,z});};
 const from=get(c.from),to=get(c.to);
 if(c.from!==null&&(!from||from.kind!==c.fromKind)||c.to!==null&&(!to||to.kind!==c.toKind))return state;
 const src=from?nodeStock(state,c.from!,from.kind):null,dst=to?nodeStock(state,c.to!,to.kind):null;
 if(src&&src.output[c.good]+1e-8<c.amount)return state;
 const destChannel=to&&recipes[to.kind]?.warehouse?'output':'input';
 if(dst&&to&&dst[destChannel][c.good]+c.amount>inputTarget(to.kind,c.good,population)+1e-8)return state;
 const nodes={...state.nodes},pending=state.pending??trade(),nextPending={imports:{...pending.imports},exports:{...pending.exports},delivered:{...pending.delivered}};
 if(src&&c.from!==null)nodes[c.from]={...src,output:{...src.output,[c.good]:Math.max(0,src.output[c.good]-c.amount)}};
 if(dst&&c.to!==null)nodes[c.to]={...dst,[destChannel]:{...dst[destChannel],[c.good]:dst[destChannel][c.good]+c.amount}};
 if(c.from===null)nextPending.imports[c.good]+=c.amount;
 else if(c.to===null){if(!c.projectId)nextPending.exports[c.good]+=c.amount;}
 else if(!recipes[from!.kind]?.warehouse)nextPending.delivered[c.good]+=c.amount;
 return {...state,nodes,pending:nextPending};
}
export type Flow={production:number;industrialUse:number;demand:number;sold:number;imports:number;exports:number;stock:number;capacity:number;change:number};
export type Finance={residential:number;commercial:number;industrial:number;exports:number;imports:number;maintenance:number;grant:number;support:number;revenue:number;expenses:number;net:number};
export type MarketReport={goods:Record<Good,Flow>;projectDemand?:Stock;finance:Finance;demand:{residential:number;commercial:number;industrial:number};coverage:number;staffing:number;retailCapacity:number;storage:number;industryIncome:number;commerceIncome:number};
function finances(p:Profile,population:number,staffing:number,taxes:Taxes,r:Rates,officeStaffing=p.offices*staffing):Finance{
 let sales=0,delivery=0,ex=0,im=0;
 for(const g of GOODS){sales+=r.sold[g]*price[g]*1.3;delivery+=r.delivered[g]*price[g];ex+=r.exports[g]*price[g]*.65;im+=r.imports[g]*price[g];}
 const residential=population*.82*taxes.residential/10,commercial=(sales*.55+officeStaffing*1.6)*taxes.commercial/10,industrial=delivery*.48*taxes.industrial/10,exports=ex*.25,imports=im*.20,maintenance=p.maintenance,grant=Math.max(15,60-population*.045);
 const revenue0=residential+commercial+industrial+exports+grant,expenses=imports+maintenance,support=Math.max(0,15-(revenue0-expenses)),revenue=revenue0+support;
 return {residential,commercial,industrial,exports,imports,maintenance,grant,support,revenue,expenses,net:revenue-expenses};
}
export function marketReport(city:City,population:number,capacity:number,workers:number,employed:number,state:MarketState=initialMarket(),happiness=65,local?:ReadonlyMap<string,number>,pendingHousing=0,pendingJobs=0,projectDemand:Stock=stock(),pendingRetail=0):MarketReport{
 const p=marketProfile(city),staffing=p.jobs?clamp(employed/p.jobs):0,r=state.rates??rates(),goods={} as Record<Good,Flow>;
 const scale=householdDemandScale(population),buffer=cargoBufferFactor(population),shopRate=retailCapacityPerShop(population);
 const foodDemand=population*.32*scale,consumerDemand=population*.22*scale,demand=stock(foodDemand,consumerDemand),current=stock();
 for(const n of p.nodes){const inv=nodeStock(state,n.key,n.lot.kind);for(const g of GOODS){demand[g]+=n.recipe.input[g]*(local?.get(n.key)??staffing)*n.access*n.bonus;current[g]+=inv.input[g]+inv.output[g];}}
 for(const g of GOODS)goods[g]={production:r.production[g],industrialUse:r.use[g],demand:demand[g],sold:r.sold[g],imports:r.imports[g],exports:r.exports[g],stock:current[g]+state.stock[g],capacity:Math.max(1,p.storage*2*buffer),change:r.production[g]+r.imports[g]-r.use[g]-r.sold[g]-r.exports[g]};
 const officeStaffing=local?city.reduce((sum,l)=>sum+(isOffice(l.kind)?jobsFor(l.kind)*(local.get(cellKey(l))??0)*(analyzeCity(city).lots.get(cellKey(l))!.roads?1:.5):0),0):p.offices*staffing;
 const retailDemand=foodDemand+consumerDemand,coverage=retailDemand?clamp((r.sold.food+r.sold.consumer)/retailDemand):1,finance=finances(p,population,staffing,state.taxes,r,officeStaffing);
 const shortage=GOODS.reduce((v,g)=>v+Math.max(0,demand[g]+projectDemand[g]-r.production[g]),0),totalDemand=GOODS.reduce((v,g)=>v+demand[g]+projectDemand[g],0);
 const housingReserve=housingReserveTarget(population,p.jobs+pendingJobs-workers),vacancy=Math.max(0,capacity+pendingHousing-population),housingNeed=clamp(1-vacancy/housingReserve)*housingEmploymentFactor(population,workers,employed+pendingJobs,pendingHousing);
 return {goods,projectDemand,finance,coverage,staffing,retailCapacity:local?p.nodes.reduce((sum,n)=>sum+(n.lot.kind==='shop'?shopRate*n.access*(local.get(n.key)??0):0),0):p.retail*buffer*staffing,storage:Math.max(1,p.storage*2*buffer),industryIncome:finance.industrial,commerceIncome:finance.commercial,demand:{residential:Math.round(housingNeed*(.8+.2*clamp(happiness/100))*100),commercial:commercialInvestmentDemand(population,workers,p.jobs+pendingJobs,(p.retail+pendingRetail)*buffer),industrial:Math.round(clamp((totalDemand?shortage/totalDemand:0)*.72+(workers?Math.max(0,workers-employed)/workers:0)*.28)*100)}};
}
export function stepMarket(city:City,population:number,employed:number,state:MarketState,seconds:number,local?:ReadonlyMap<string,number>,utilityFactors?:ReadonlyMap<string,number>,starterRetail=0):{state:MarketState;cash:number;operatingCash:number}{
 const p=marketProfile(city),staffing=p.jobs?clamp(employed/p.jobs):0,dt=seconds/60,actual=rates(),nodes:Record<string,Inventory>={},legacy={...state.stock};
 const demandScale=householdDemandScale(population),buffer=cargoBufferFactor(population),shopRate=retailCapacityPerShop(population);
 const pending=state.pending??trade();
 for(const g of GOODS){actual.imports[g]=pending.imports[g]/dt;actual.exports[g]=pending.exports[g]/dt;actual.delivered[g]=pending.delivered[g]/dt;}
 for(const n of p.nodes){
  const old=nodeStock(state,n.key,n.lot.kind),inv:Inventory={kind:n.lot.kind,input:{...old.input},output:{...old.output}},capacity=n.recipe.capacity*buffer;
  if(n.recipe.warehouse&&n.lot.kind!=='district-storage')for(const g of GOODS){const q=Math.min(legacy[g],Math.max(0,capacity-inv.output[g]));inv.output[g]+=q;legacy[g]-=q;}
  if(n.lot.kind==='shop'){
   const fraction=p.retail?32*n.access/p.retail:0,desired=stock(population*.32*demandScale*fraction,population*.22*demandScale*fraction),maxSales=shopRate*n.access*(local?.get(n.key)??staffing)*(utilityFactors?.get(n.key)??1);
   const salesScale=clamp(maxSales/Math.max(.000001,desired.food+desired.consumer));
   for(const g of GOODS){const target=desired[g]*salesScale*dt;const assistance=n.access===1?Math.max(0,target-inv.input[g])*clamp(starterRetail):0;inv.input[g]+=assistance;actual.imports[g]+=assistance/dt;const sold=Math.min(inv.input[g],target);inv.input[g]-=sold;actual.sold[g]+=sold/dt;}
  }else if(!n.recipe.warehouse){
   let factor=(local?.get(n.key)??staffing)*n.access*n.bonus*(utilityFactors?.get(n.key)??1);
    if(n.lot.kind==='landmark-quarry'&&n.access<1)factor=0;
   for(const g of GOODS)if(n.recipe.input[g])factor=Math.min(factor,inv.input[g]/(n.recipe.input[g]*dt));
   // A full co-product buffer must not stop all other production. Allocate
   // operating time to outputs with room; never delete existing inventory.
   const roomFactor=Math.max(0,...GOODS.filter(g=>n.recipe.output[g]>0).map(g=>Math.max(0,capacity-inv.output[g])/(n.recipe.output[g]*dt)));
   factor=Math.min(factor,roomFactor);
   for(const g of GOODS){const use=n.recipe.input[g]*factor*dt,out=Math.min(Math.max(0,capacity-inv.output[g]),n.recipe.output[g]*factor*dt);inv.input[g]=Math.max(0,inv.input[g]-use);inv.output[g]+=out;actual.use[g]+=use/dt;actual.production[g]+=out/dt;}
  }
  nodes[n.key]=inv;
 }
 const officeStaffing=local?city.reduce((sum,l)=>sum+(isOffice(l.kind)?jobsFor(l.kind)*(local.get(cellKey(l))??0)*(analyzeCity(city).lots.get(cellKey(l))!.roads?1:.5):0),0):p.offices*staffing;
 const previous=state.rates??rates(),smooth=rates(),weight=1-Math.exp(-seconds/15);
 for(const k of Object.keys(smooth) as (keyof Rates)[])for(const g of GOODS)smooth[k][g]=previous[k][g]+(actual[k][g]-previous[k][g])*weight;
 const finance=finances(p,population,staffing,state.taxes,actual,officeStaffing);
 return {state:{stock:legacy,taxes:state.taxes,nodes,rates:smooth,pending:trade()},cash:finance.net*dt,operatingCash:(finance.net-finance.grant-finance.support)*dt};
}
// Version-2 saves predating Industrial Revolution omit the two new goods.
// Validate all old values, accept absent new fields only, and normalize every stock.
function normalizeStock(v:unknown):Stock|null{
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 const raw=v as Partial<Stock>,out=stock();
 for(const g of GOODS){const x=raw[g];if(x===undefined&&(g==='metals'||g==='technology'))continue;if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>1e9)return null;out[g]=x;}
 return out;
}
export function decodeMarket(raw:unknown):MarketState|null{
 if(!raw||typeof raw!=='object')return null;const r=raw as MarketState,s=normalizeStock(r.stock);
 if(!s||!r.taxes||!(['residential','commercial','industrial'] as const).every(k=>Number.isInteger(r.taxes[k])&&r.taxes[k]>=5&&r.taxes[k]<=15))return null;
 const result:MarketState={stock:s,taxes:{...r.taxes}};
 if(r.nodes!==undefined){if(!r.nodes||typeof r.nodes!=='object'||Array.isArray(r.nodes)||Object.keys(r.nodes).length>14400)return null;const nodes:Record<string,Inventory>={};for(const [k,v] of Object.entries(r.nodes)){if(!/^\d{1,3}:\d{1,3}$/.test(k)||!v||!recipes[v.kind])return null;const input=normalizeStock(v.input),output=normalizeStock(v.output);if(!input||!output)return null;nodes[k]={kind:v.kind,input,output};}result.nodes=nodes;}
 if(r.rates!==undefined){if(!r.rates||typeof r.rates!=='object')return null;const normalized=rates();for(const k of Object.keys(normalized) as (keyof Rates)[]){const value=normalizeStock(r.rates[k]);if(!value)return null;normalized[k]=value;}result.rates=normalized;}
 if(r.pending!==undefined){if(!r.pending||typeof r.pending!=='object')return null;const normalized=trade();for(const k of Object.keys(normalized) as (keyof Trade)[]){const value=normalizeStock(r.pending[k]);if(!value)return null;normalized[k]=value;}result.pending=normalized;}
 return result;
}
