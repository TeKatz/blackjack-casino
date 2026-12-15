import {accessCity,accessRoadKeys,cellKey,networkCity} from './districtModel';
import type {Lot} from './districtModel';
import {GOODS,marketProfile,nodeStock,inputTarget,initialMarket,stock} from './districtMarket';
import type {Good,Shipment,Stock,MarketState} from './districtMarket';
import {cargoBufferFactor} from './districtScaling';
import {trafficGraph} from './districtTraffic';
import type {World} from './districtEconomy';

type MarketNode=ReturnType<typeof marketProfile>['nodes'][number];
type Area={lot:Lot;roadGroups:number[]};
type IndexedNode={node:MarketNode;groups:number[]};
type Topology={nodes:IndexedNode[];areas:Map<string,Area>};
const topologyCache=new WeakMap<ReturnType<typeof trafficGraph>,Topology>();
function topology(w:World):Topology{
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),old=topologyCache.get(graph);if(old)return old;
 const groups=(lot:Lot)=>[...new Set(accessRoadKeys(city,lot).flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];}))];
 const nodes=marketProfile(city).nodes.map(node=>({node,groups:groups(node.lot)})),areas=new Map<string,Area>();
 for(const lot of city)if(lot.kind==='cargo-harbor'||(lot.kind==='freight-terminal'||lot.kind==='landmark-freight-hub'))areas.set(cellKey(lot),{lot,roadGroups:groups(lot)});
 const result={nodes,areas};topologyCache.set(graph,result);return result;
}
type NodeFacts={key:string;lot:Lot;groups:number[];warehouse:boolean;input:Stock;output:Stock;producer:Stock};
type Totals={demand:Stock;supply:Stock;producer:Stock};
type AreaFacts={area:Area;all:Totals;near:Totals;railAll:Totals;railNear:Totals};
export type FreightFacts={nodes:Map<string,NodeFacts>;areas:Map<string,AreaFacts>};
const emptyTotals=():Totals=>({demand:stock(),supply:stock(),producer:stock()});
const intersects=(a:readonly number[],b:readonly number[])=>a.some(id=>b.includes(id));
const distance=(a:Lot,b:Lot)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const add=(total:Totals,node:NodeFacts)=>{for(const g of GOODS){if(!node.warehouse)total.demand[g]+=node.input[g];if(node.producer[g]){total.supply[g]+=node.output[g];total.producer[g]++;}}};
const factsCache=new WeakMap<World,FreightFacts>();
let recent:{city:World['city'];zones:World['zones'];size:number;buffer:number;market:MarketState|undefined;facts:FreightFacts}|null=null;
export function rememberFreightFacts(w:World,facts:FreightFacts){factsCache.set(w,facts);recent={city:w.city,zones:w.zones,size:w.size,buffer:cargoBufferFactor(w.population),market:w.market,facts};}
// Worker computes this report once; main can adopt the exact snapshot. It
// contains unreserved quantities, not orders. Live reservations are subtracted
// below, so a report can never authorize the same stock twice.
export function freightFacts(w:World):FreightFacts{
 const old=factsCache.get(w);if(old)return old;
 if(recent&&recent.city===w.city&&recent.zones===w.zones&&recent.size===w.size&&recent.buffer===cargoBufferFactor(w.population)&&recent.market===w.market){factsCache.set(w,recent.facts);return recent.facts;}
 const nodes=new Map<string,NodeFacts>(),areas=new Map<string,AreaFacts>();
 if(w.city.some(l=>l.kind==='cargo-harbor'||(l.kind==='freight-terminal'||l.kind==='landmark-freight-hub'))){
  const index=topology(w),state=w.market??initialMarket();
  for(const {node:n,groups} of index.nodes){const inv=nodeStock(state,n.key,n.lot.kind),input=stock(),producer=stock();for(const g of GOODS){input[g]=Math.max(0,inputTarget(n.lot.kind,g,w.population)-inv.input[g]);producer[g]=Number(n.recipe.output[g]>0);}nodes.set(n.key,{key:n.key,lot:n.lot,groups,warehouse:!!n.recipe.warehouse,input,output:inv.output,producer});}
  for(const [key,area] of index.areas){const all=emptyTotals(),near=emptyTotals(),railAll=emptyTotals(),railNear=emptyTotals();
   for(const node of nodes.values()){if(!intersects(node.groups,area.roadGroups))continue;const d=distance(node.lot,area.lot);add(all,node);if(d<=10)add(near,node);if(!node.warehouse){add(railAll,node);if(d<=8)add(railNear,node);}}
   areas.set(key,{area,all,near,railAll,railNear});
  }
 }
 const facts={nodes,areas};rememberFreightFacts(w,facts);return facts;
}
export function freightReservations(active:readonly Shipment[]){
 const from=new Map<string,Stock>(),to=new Map<string,Stock>(),projects=new Map<string,Stock>();
 const add=(map:Map<string,Stock>,key:string|null|undefined,g:Good,n:number)=>{if(key==null)return;let values=map.get(key);if(!values){values=stock();map.set(key,values);}values[g]+=n;};
 for(const c of active){add(from,c.from,c.good,c.amount);add(to,c.to,c.good,c.amount);add(projects,c.projectId,c.good,c.amount);}
 return {from,to,projects,amount:(key:string,g:Good,direction:'from'|'to')=>(direction==='from'?from:to).get(key)?.[g]??0,project:(key:string,g:Good)=>projects.get(key)?.[g]??0};
}
export function freightContext(w:World,active:readonly Shipment[]){
 const facts=freightFacts(w),reservations=freightReservations(active),state=w.market??initialMarket(),totals=new Map<string,Totals>();
 const get=(port:Area,near:boolean,rail:boolean)=>{
  const key=cellKey(port.lot),cacheKey=key+'|'+near+'|'+rail,old=totals.get(cacheKey);if(old)return old;
  const entry=facts.areas.get(key),base=entry&&(rail?(near?entry.railNear:entry.railAll):(near?entry.near:entry.all)),result=base?{demand:{...base.demand},supply:{...base.supply},producer:{...base.producer}}:emptyTotals();
  const matches=(node:NodeFacts)=>intersects(node.groups,port.roadGroups)&&(!near||distance(node.lot,port.lot)<=(rail?8:10))&&(!rail||!node.warehouse);
  if(!base){for(const node of facts.nodes.values())if(matches(node))add(result,node);}
  for(const [k,amount] of reservations.to){const n=facts.nodes.get(k);if(!n||n.warehouse||!matches(n))continue;for(const g of GOODS)result.demand[g]-=Math.min(n.input[g],amount[g]);}
  for(const [k,amount] of reservations.from){const n=facts.nodes.get(k);if(!n||!matches(n))continue;for(const g of GOODS)if(n.producer[g])result.supply[g]-=Math.min(n.output[g],amount[g]);}
  totals.set(cacheKey,result);return result;
 };
 return {reservations,demand:(p:Area,g:Good,near=false,rail=false)=>Math.max(0,get(p,near,rail).demand[g]),supply:(p:Area,g:Good,rail=false)=>Math.max(0,get(p,false,rail).supply[g]),producer:(p:Area,g:Good,rail=false)=>get(p,false,rail).producer[g]>0,inventory:(p:Area)=>nodeStock(state,cellKey(p.lot),p.lot.kind).output};
}
