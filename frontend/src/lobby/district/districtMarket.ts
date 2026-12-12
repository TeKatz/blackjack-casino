import {cellKey,isRoad} from './districtModel';
import type {City,Kind} from './districtModel';
import {analyzeCity,jobsFor} from './districtNeighborhood';
export const GOODS=['food','consumer','materials','industrial'] as const;
export type Good=typeof GOODS[number];
export type Stock=Record<Good,number>;
export type Taxes={residential:number;commercial:number;industrial:number};
export type MarketState={stock:Stock;taxes:Taxes};
export const defaultTaxes:Taxes={residential:10,commercial:10,industrial:10};
const stock=(food=0,consumer=0,materials=0,industrial=0):Stock=>({food,consumer,materials,industrial});
export const initialMarket=():MarketState=>({stock:stock(),taxes:{...defaultTaxes}});
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const definitions:Partial<Record<Kind,{output:Stock;input:Stock;storage:number}>>={
 workshop:{output:stock(12,9,0,0),input:stock(0,0,0,3),storage:8},
 warehouse:{output:stock(),input:stock(),storage:120},
 factory:{output:stock(0,28,30,0),input:stock(0,0,0,12),storage:20},
 logistics:{output:stock(),input:stock(),storage:240},
 'large-factory':{output:stock(0,40,70,55),input:stock(0,0,10,0),storage:45},
 tank:{output:stock(),input:stock(),storage:35}
};
const roadCosts:Partial<Record<Kind,number>>={'country-road':.12,road:.24,avenue:.65,highway:1.2};
const price:Stock=stock(1.3,2.1,1.8,2.6);
type Profile={output:Stock;input:Stock;storage:number;retail:number;offices:number;maintenance:number;logistics:number;jobs:number};
const profiles=new WeakMap<City,Profile>();
function profile(city:City):Profile{
 const old=profiles.get(city);if(old)return old;
 const layout=analyzeCity(city),p:Profile={output:stock(),input:stock(),storage:40,retail:0,offices:0,maintenance:0,logistics:0,jobs:0};
 for(const lot of city){
  const n=layout.lots.get(cellKey(lot))!,access=n.roads?1:.5,def=definitions[lot.kind];p.jobs+=jobsFor(lot.kind);
  if(def){const scale=access*(1+n.industrialBonus);for(const g of GOODS){p.output[g]+=def.output[g]*scale;p.input[g]+=def.input[g]*scale;}p.storage+=def.storage*access;if(lot.kind==='warehouse'||lot.kind==='logistics')p.logistics+=access*(lot.kind==='warehouse'?1:2.5);}
  if(lot.kind==='shop')p.retail+=32*access;
  if(lot.kind==='office')p.offices+=jobsFor(lot.kind)*access;
  if(isRoad(lot.kind))p.maintenance+=roadCosts[lot.kind]??0;
  else if(lot.kind==='park'||lot.kind==='tree')p.maintenance+=lot.kind==='park'?.4:.06;
 }
 profiles.set(city,p);return p;
}
export type Flow={production:number;industrialUse:number;demand:number;sold:number;imports:number;exports:number;stock:number;capacity:number;change:number};
export type Finance={residential:number;commercial:number;industrial:number;exports:number;imports:number;maintenance:number;grant:number;support:number;revenue:number;expenses:number;net:number};
export type MarketReport={goods:Record<Good,Flow>;finance:Finance;demand:{residential:number;commercial:number;industrial:number};coverage:number;staffing:number;retailCapacity:number;storage:number;industryIncome:number;commerceIncome:number};
export function marketReport(city:City,population:number,capacity:number,workers:number,employed:number,state:MarketState=initialMarket(),happiness=65):MarketReport{
 const p=profile(city),staffing=p.jobs?clamp(employed/p.jobs):0;
 const foodDemand=population*.32,consumerDemand=population*.22,retailCapacity=p.retail*staffing;
 const retailDemand=foodDemand+consumerDemand,localRatio=retailDemand?clamp(retailCapacity/retailDemand):0;
 const demand=stock(foodDemand,consumerDemand,0,0),sold=stock(foodDemand*localRatio,consumerDemand*localRatio,0,0),goods={} as Record<Good,Flow>;
 let exportValue=0,importValue=0,productionValue=0,salesValue=0,localSupply=0;
 for(const g of GOODS){
  const production=p.output[g]*staffing,industrialUse=p.input[g]*staffing,need=industrialUse+sold[g],current=state.stock[g],limit=Math.max(p.storage,current);
  const deficit=Math.max(0,need-production),draw=Math.min(current,deficit),imports=deficit-draw;
  const surplus=Math.max(0,production-need),room=Math.max(0,p.storage-current);
  const retained=Math.min(room,surplus*.40),exports=surplus-retained+Math.min(Math.max(0,current-p.storage*.75),Math.max(0,current-draw));
  const change=production+imports-need-exports;
  goods[g]={production,industrialUse,demand:demand[g]+industrialUse,sold:sold[g],imports,exports,stock:current,capacity:limit,change};
  exportValue+=exports*price[g]*.65;importValue+=imports*price[g];productionValue+=production*price[g];salesValue+=sold[g]*price[g]*1.3;localSupply+=Math.min(need,production+draw);
 }
 const coverage=retailDemand?localRatio:1,tradeNeed=GOODS.reduce((n,g)=>n+goods[g].industrialUse+goods[g].sold,0),localShare=tradeNeed?clamp(localSupply/tradeNeed):1;
 const taxes=state.taxes,residential=population*1.5*taxes.residential/10,commercial=(salesValue*.55+p.offices*staffing*1.6)*taxes.commercial/10,industrial=(productionValue*.48+p.logistics*staffing*7)*taxes.industrial/10;
 const exports=exportValue*.25,imports=importValue*.20,maintenance=p.maintenance,grant=60;
 const revenue0=residential+commercial+industrial+exports+grant,expenses=imports+maintenance,support=Math.max(0,15-(revenue0-expenses)),revenue=revenue0+support;
 const finance={residential,commercial,industrial,exports,imports,maintenance,grant,support,revenue,expenses,net:revenue-expenses};
 const vacancy=capacity?clamp((capacity-population)/capacity):0;
 return {goods,finance,coverage,staffing,retailCapacity,storage:p.storage,industryIncome:industrial,commerceIncome:commercial,
  demand:{residential:Math.round(clamp((1-vacancy)*.65+(happiness/100)*.20+(workers?employed/workers:.5)*.15)*100),
   commercial:Math.round(clamp(population?1-localRatio:0)*100),industrial:Math.round(clamp((tradeNeed?1-localShare:population/100)*.72+(workers?Math.max(0,workers-employed)/workers:0)*.28)*100)}};
}
export function advanceMarket(state:MarketState,report:MarketReport,seconds:number):MarketState{
 const next=stock();for(const g of GOODS){const f=report.goods[g];next[g]=clamp(state.stock[g]+f.change*seconds/60,0,f.capacity);}return {stock:next,taxes:state.taxes};
}
export function decodeMarket(raw:unknown):MarketState|null{
 if(!raw||typeof raw!=='object')return null;const r=raw as Partial<MarketState>;
 if(!r.stock||!r.taxes||!GOODS.every(g=>Number.isFinite(r.stock![g])&&r.stock![g]>=0&&r.stock![g]<=1e9)||!(['residential','commercial','industrial'] as const).every(k=>Number.isInteger(r.taxes![k])&&r.taxes![k]>=5&&r.taxes![k]<=15))return null;
 return {stock:{food:r.stock.food,consumer:r.stock.consumer,materials:r.stock.materials,industrial:r.stock.industrial},taxes:{residential:r.taxes.residential,commercial:r.taxes.commercial,industrial:r.taxes.industrial}};
}
