import {HUB_ID,hubLot,hubCenter,hubBuilding,hubRemaining,hubRule,hubComplete} from './districtLandmarks';
import {freightContext as indexedFreightContext} from './districtFreightIndex';
import {railCargoCapacity,transportFeederTarget,exportSurplus,railAgentBudget,trainsPerLoop} from './districtScaling';
import {accessCity,accessRoadKeys,at,cellKey,isRailStation,NEIGHBORS,networkCity,hasRail,railNeighbors,stationTrackCell,externalRailEntry,externalRailExit,isFreightTerminal,hubTrackCell} from './districtModel';
import type {Cell,City,Lot} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,initialMarket,marketProfile,nodeStock,inputTarget,stock} from './districtMarket';
import type {Good,Shipment,Stock} from './districtMarket';
import {trafficGraph} from './districtTraffic';
import {projectRemaining} from './districtProjects';
import {chapterCareer,chapterReached} from './districtChapters';
import type {PopulationReport,CommutePair} from './districtPopulation';

type Track={cell:Lot;neighbors:string[];component:number};
export type Station={lot:Lot;key:string;tracks:string[];roadGroups:number[];external?:true;construction?:true};
export type RailNetwork={tracks:Map<string,Track>;stations:Station[];gateways:Station[];routes:Map<string,readonly Cell[]|null>;loops:Map<string,readonly Cell[]|null>};
const cached=new WeakMap<City,Map<number,RailNetwork>>();
const dist=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const neighbors=(c:Cell)=>NEIGHBORS.map(d=>cellKey({x:c.x+d.x,z:c.z+d.z}));
// A committed worker plan already contains the exact immutable topology.
export function rememberRailNetwork(city:City,size:number,network:RailNetwork){
 let sizes=cached.get(city);if(!sizes){sizes=new Map();cached.set(city,sizes);}sizes.set(size,network);
}
export function railNetwork(city:City,size:number):RailNetwork{
 let sizes=cached.get(city);if(!sizes){sizes=new Map();cached.set(city,sizes);}
 const old=sizes.get(size);if(old)return old;
 const regionalCity=networkCity(city,size),tracks=new Map<string,Track>();
 for(const lot of regionalCity)if(hasRail(lot))tracks.set(cellKey(lot),{cell:lot,neighbors:[],component:-1});
 for(const t of tracks.values())t.neighbors=railNeighbors(regionalCity,t.cell).map(cellKey);
 let component=0;
 for(const [key,t] of tracks){if(t.component>=0)continue;const queue=[key];t.component=component;for(let i=0;i<queue.length;i++)for(const k of tracks.get(queue[i])!.neighbors){const n=tracks.get(k)!;if(n.component<0){n.component=component;queue.push(k);}}component++;}
 const graph=trafficGraph(networkCity(city,size)),stations:Station[]=[];
 const straight=(k:string)=>{const t=tracks.get(k);return !!t&&t.cell.rail===undefined&&(t.neighbors.length<2||t.neighbors.length===2&&dist(tracks.get(t.neighbors[0])!.cell,tracks.get(t.neighbors[1])!.cell)===2&&(tracks.get(t.neighbors[0])!.cell.x===tracks.get(t.neighbors[1])!.cell.x||tracks.get(t.neighbors[0])!.cell.z===tracks.get(t.neighbors[1])!.cell.z));};
 for(const lot of city){if(!isRailStation(lot.kind)&&lot.kind!=='landmark-freight-hub')continue;const roadGroups=[...new Set(accessRoadKeys(city,lot).flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];}))],own=cellKey(stationTrackCell(lot)),integrated=tracks.get(own)?.cell.platform===true,adjacent=lot.kind==='landmark-freight-hub'?[cellKey(hubTrackCell(lot))].filter(k=>tracks.has(k)):integrated?[own]:neighbors(lot).filter(straight);if(adjacent.length)stations.push({lot,key:cellKey(lot),tracks:adjacent,roadGroups});}
 const gateways:Station[]=[];for(const [key,t] of tracks){const c=t.cell;
  if(size>60&&(key===cellKey(externalRailExit(size))||key===cellKey(externalRailEntry(size)))){gateways.push({lot:c,key,tracks:[key],roadGroups:[],external:true});continue;}
  if(c.rail!==undefined||t.neighbors.length!==1)continue;const neighbor=tracks.get(t.neighbors[0])!.cell;
  // Retain existing player-built edge exits as well as the public route.
  if(c.x===0&&neighbor.x===1||c.x===size-1&&neighbor.x===size-2||c.z===0&&neighbor.z===1||c.z===size-1&&neighbor.z===size-2)gateways.push({lot:c,key,tracks:[key],roadGroups:[],external:true});
 }
 const result={tracks,stations,gateways,routes:new Map<string,readonly Cell[]|null>(),loops:new Map<string,readonly Cell[]|null>()};sizes.set(size,result);return result;
}
export function railRoute(n:RailNetwork,a:Station,b:Station):readonly Cell[]|null{
 if(a.key===b.key)return null;const key=a.key+'>'+b.key;if(n.routes.has(key))return n.routes.get(key)!;
 let best:Cell[]|null=null;
 for(const start of a.tracks)for(const end of b.tracks){if(start===end||n.tracks.get(start)?.component!==n.tracks.get(end)?.component)continue;
  const parent=new Map<string,string>(),seen=new Set([start]),queue=[start];
  for(let i=0;i<queue.length&&!seen.has(end);i++)for(const k of n.tracks.get(queue[i])!.neighbors)if(!seen.has(k)){seen.add(k);parent.set(k,queue[i]);queue.push(k);}
  if(!seen.has(end))continue;const route=[end];while(route[route.length-1]!==start)route.push(parent.get(route[route.length-1])!);
  if(route.length>=2&&(!best||route.length<best.length))best=route.reverse().map(k=>n.tracks.get(k)!.cell);
 }
 if(n.routes.size>=512)n.routes.clear();n.routes.set(key,best);return best;
}
// A simple cycle through two platforms is equivalent to two internally
// vertex-disjoint paths. Unit-capacity split vertices and two augmentations
// avoid the false negatives of a greedy shortest-path + return-path search.
export function railLoop(n:RailNetwork,a:Station,b:Station):readonly Cell[]|null{
 if(a.key===b.key)return null;
 const cacheKey=[a.key,b.key].sort().join('>');if(n.loops.has(cacheKey))return n.loops.get(cacheKey)!;
 let best:readonly Cell[]|null=null;
 for(const start of a.tracks)for(const end of b.tracks){
  const first=n.tracks.get(start),last=n.tracks.get(end);
  if(start===end||!first||!last||first.component!==last.component||first.neighbors.length<2||last.neighbors.length<2)continue;
  const keys=[...n.tracks].filter(([,t])=>t.component===first.component).map(([k])=>k).sort(),index=new Map(keys.map((k,i)=>[k,i]));
  type Edge={to:number;rev:number;cap:number;initial:number};
  const graph:Edge[][]=Array.from({length:keys.length*2},()=>[]);
  const add=(u:number,v:number,cap:number)=>{const a:Edge={to:v,rev:graph[v].length,cap,initial:cap},b:Edge={to:u,rev:graph[u].length,cap:0,initial:0};graph[u].push(a);graph[v].push(b);};
  for(let i=0;i<keys.length;i++){const k=keys[i];add(i*2,i*2+1,k===start||k===end?2:1);for(const q of n.tracks.get(k)!.neighbors){const j=index.get(q);if(j!==undefined)add(i*2+1,j*2,1);}}
  const src=index.get(start)!*2+1,dst=index.get(end)!*2;let flow=0;
  while(flow<2){const prev=new Int32Array(graph.length).fill(-1),edge=new Int32Array(graph.length),queue=[src];prev[src]=src;
   for(let i=0;i<queue.length&&prev[dst]<0;i++){const u=queue[i];for(let j=0;j<graph[u].length;j++){const e=graph[u][j];if(e.cap>0&&prev[e.to]<0){prev[e.to]=u;edge[e.to]=j;queue.push(e.to);}}}
   if(prev[dst]<0)break;for(let v=dst;v!==src;v=prev[v]){const e=graph[prev[v]][edge[v]];e.cap--;graph[v][e.rev].cap++;}flow++;
  }
  if(flow!==2)continue;
  const paths:string[][]=[];
  for(let pass=0;pass<2;pass++){const prev=new Int32Array(graph.length).fill(-1),edge=new Int32Array(graph.length),queue=[src];prev[src]=src;
   for(let i=0;i<queue.length&&prev[dst]<0;i++){const u=queue[i];for(let j=0;j<graph[u].length;j++){const e=graph[u][j];if(e.initial>0&&e.initial>e.cap&&prev[e.to]<0){prev[e.to]=u;edge[e.to]=j;queue.push(e.to);}}}
   if(prev[dst]<0)break;const path=[end];for(let v=dst;v!==src;v=prev[v]){const u=prev[v],e=graph[u][edge[v]];e.cap++;if(u%2===1&&v%2===0&&u!==src)path.push(keys[(u-1)/2]);}path.push(start);paths.push(path.reverse());
  }
  if(paths.length!==2)continue;
  const cycle=[...paths[0],...paths[1].slice(1,-1).reverse()];
  if(cycle.length<4||new Set(cycle).size!==cycle.length||!cycle.every((k,i)=>n.tracks.get(k)?.neighbors.includes(cycle[(i+1)%cycle.length])))continue;
  // Canonical start and direction make services on the same circuit shareable.
  const min=cycle.reduce((m,k,i)=>k<cycle[m]?i:m,0),ordered=[...cycle.slice(min),...cycle.slice(0,min)];
  if(ordered[1]>ordered[ordered.length-1])ordered.splice(1,ordered.length-1,...ordered.slice(1).reverse());
  const cells=ordered.map(k=>n.tracks.get(k)!.cell);
  if(!best||cells.length<best.length)best=cells;
 }
 if(n.loops.size>=512)n.loops.clear();n.loops.set(cacheKey,best);return best;
}
const operating=(w:World,m:Pick<Metrics,'population'|'utilities'>)=>{const network=railNetwork(accessCity(w.city,w.zones),w.size);return {network,stations:network.stations.filter(s=>s.roadGroups.length>0&&(m.population.staffing.get(s.key)??0)>=.25&&(m.utilities.lots.get(s.key)?.power??0)>=.35)};};
// A temporary unloading point on the unmodified public track.
function hubConstructionStation(w:World,n:RailNetwork):Station|null{
 const h=w.landmarkHub;if(!h)return null;const track=cellKey(hubCenter(h));if(!n.tracks.has(track))return null;
 return {lot:hubLot(h),key:'hub-construction:'+track,tracks:[track],roadGroups:[],construction:true};
}
const publicGateway=(w:World,g:Station)=>g.key===cellKey(externalRailEntry(w.size))||g.key===cellKey(externalRailExit(w.size));
function hubConstructionRoute(w:World,n:RailNetwork,s:Station){
 if(s.lot.kind!=='freight-terminal'||!n.gateways.some(g=>publicGateway(w,g)&&!!railRoute(n,s,g)))return null;
 const target=hubConstructionStation(w,n),route=target&&railRoute(n,s,target);
 return target&&route?{target,route}:null;
}
export function hubRailReady(w:World,m:Pick<Metrics,'population'|'utilities'>){
 const {network,stations}=operating(w,m);return stations.some(s=>!!hubConstructionRoute(w,network,s));
}
export function validHubDelivery(w:World,key:string){
 const n=railNetwork(accessCity(w.city,w.zones),w.size),s=n.stations.find(s=>s.key===key);
 return !!s&&s.roadGroups.length>0&&!!hubConstructionRoute(w,n,s);
}
type PassengerLine={from:Station;to:Station;route:readonly Cell[];component:number;riders:number;key:string};
export type RailPlan=ReturnType<typeof railPlan>;
export function railPlan(w:World,m:Metrics){
 const {network,stations}=operating(w,m),population=m.population,passenger=stations.filter(s=>s.lot.kind==='passenger-station');
 if(passenger.length<2)return {network,stations,lines:[] as PassengerLine[],roadPopulation:population};
 const candidates=new Map<string,{line:PassengerLine;commutes:Map<CommutePair,number>}>();
 const graph=trafficGraph(networkCity(accessCity(w.city,w.zones),w.size));
 const nearbyCache=new Map<string,Station[]>();
 const nearby=(stop:CommutePair['home'])=>{const key=cellKey(stop.lot),old=nearbyCache.get(key);if(old)return old;const groups=new Set(stop.roads.flatMap(k=>{const road=graph.roads.get(k);return road?[road.component]:[];}));const result=passenger.filter(s=>dist(s.lot,stop.lot)<=8&&s.roadGroups.some(id=>groups.has(id))).sort((a,b)=>dist(a.lot,stop.lot)-dist(b.lot,stop.lot)||a.key.localeCompare(b.key)).slice(0,4);nearbyCache.set(key,result);return result;};
 const byKey=new Map(passenger.map(s=>[s.key,s]));
 if(passenger.length>=2)for(const pair of [...population.commutes].sort((a,b)=>Number(!!b.rail)-Number(!!a.rail))){if(pair.ferry||!pair.rail&&dist(pair.home.lot,pair.work.lot)<4)continue;let found=false;
  const origins=pair.rail?[byKey.get(pair.rail.from)].filter((s):s is Station=>!!s):nearby(pair.home),destinations=pair.rail?[byKey.get(pair.rail.to)].filter((s):s is Station=>!!s):nearby(pair.work);
  for(const a of origins){if(found)break;for(const b of destinations){
   const route=railLoop(network,a,b);if(!route)continue;const key=[a.key,b.key].sort().join('>'),component=network.tracks.get(cellKey(route[0]))!.component;let candidate=candidates.get(key);
   if(!candidate){candidate={line:{from:a,to:b,route,component,riders:0,key},commutes:new Map()};candidates.set(key,candidate);}
   const count=Math.min(pair.workers,pair.rail?pair.workers:Math.max(1,Math.floor(pair.workers*.5)),48-candidate.line.riders);if(count<=0)continue;candidate.line.riders+=count;candidate.commutes.set(pair,count);found=true;break;
  }}
 }
 const lines:PassengerLine[]=[],served=new Map<CommutePair,number>();
 for(const {line,commutes} of [...candidates.values()].sort((a,b)=>b.line.riders-a.line.riders||a.line.key.localeCompare(b.line.key))){lines.push(line);for(const [pair,count] of commutes)served.set(pair,count);}
 // A connected, staffed passenger railway has a basic service even when no
 // workers currently choose it. Only one empty service per idle component;
 // no passengers, wages, or revenue are invented by an empty train.
 const covered=new Set(lines.map(l=>l.component));
 for(const a of passenger){for(const b of passenger){if(a.key>=b.key)continue;const route=railLoop(network,a,b);if(!route)continue;const component=network.tracks.get(cellKey(route[0]))!.component;if(covered.has(component))continue;covered.add(component);lines.push({from:a,to:b,route,component,riders:0,key:a.key+'>'+b.key});}}
 let weight=0,diverted=0;const commutes=population.commutes.flatMap(pair=>{const taken=served.get(pair)??0,workers=pair.workers-taken;diverted+=taken;if(!workers)return [];weight+=workers;return [{...pair,workers,weight}];});
 const roadPopulation:PopulationReport=diverted?{...population,commutes,commuteWeight:weight,commutingWorkers:Math.max(0,population.commutingWorkers-diverted)}:population;
 return {network,stations,lines,roadPopulation};
}
// A forecast may recognize reachable existing rail stocks, never hypothetical
// supply, and each origin's available stock is counted at most once.
export function railRegionalGroups(w:World,m:Pick<Metrics,'population'|'utilities'>):Set<number>{
 const {network,stations}=operating(w,m),groups=new Set<number>();if(chapterCareer(w)&&!chapterReached(w,4,2))return groups;
 for(const station of stations)if(isFreightTerminal(station.lot.kind)&&network.gateways.some(g=>!!railRoute(network,station,g)))for(const id of station.roadGroups)groups.add(id);
 return groups;
}
// Road feeders stock only active terminals with a reachable rail destination.
export function railFeederTargets(w:World,m:Pick<Metrics,'population'|'utilities'>,active:readonly Shipment[]):Map<string,Stock>{
 const {network,stations}=operating(w,m),terminals=stations.filter(s=>isFreightTerminal(s.lot.kind)),state=w.market??initialMarket(),city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),nodes=marketProfile(city).nodes;
 const groups=new Map(nodes.map(n=>[n.key,accessRoadKeys(city,n.lot).flatMap(k=>{const road=graph.roads.get(k);return road?[road.component]:[];})])),f=indexedFreightContext(w,active);
 const result=new Map<string,Stock>();
 for(const from of terminals){const targets=stock(),external=(!chapterCareer(w)||chapterReached(w,4,2))&&network.gateways.some(g=>!!railRoute(network,from,g));
  for(const to of terminals){const loop=railLoop(network,from,to);if(!loop)continue;const shared=from.roadGroups.some(id=>to.roadGroups.includes(id));if(shared&&dist(from.lot,to.lot)<10)continue;
   const dest=nodeStock(state,to.key,to.lot.kind).output;
   for(const good of GOODS){const need=f.demand(to,good,shared,true);
    targets[good]=Math.min(inputTarget(from.lot.kind,good,w.population),targets[good]+Math.min(railCargoCapacity(loop.length,inputTarget(to.lot.kind,good,w.population),w.population),Math.max(0,need-dest[good]-f.reservations.amount(to.key,good,'to'))));
   }
  }
  if(external)for(const good of GOODS){const producer=nodes.some(n=>n.recipe.output[good]>0&&(m.population.staffing.get(n.key)??0)>0&&groups.get(n.key)?.some(id=>from.roadGroups.includes(id)));if(!producer)continue;const project=w.projects?.active,regionalNeed=project&&!w.projects?.paused?Math.max(0,projectRemaining(w,project,good)-f.reservations.project(project,good)):0,constructionNeed=hubBuilding(w)&&!w.landmarkHub?.paused&&hubConstructionRoute(w,network,from)?Math.max(0,hubRemaining(w,good)-f.reservations.project(HUB_ID,good)):0,need=regionalNeed+constructionNeed;
   const reserve=f.demand(from,good,false,true);
   targets[good]=Math.max(targets[good],transportFeederTarget(inputTarget(from.lot.kind,good,w.population),reserve,need,railCargoCapacity(12,inputTarget(from.lot.kind,good,w.population),w.population)));
  }
  if(GOODS.some(g=>targets[g]>=3))result.set(from.key,targets);
 }
 return result;
}
export function railFreightSupply(w:World,m:Metrics):Map<number,Stock>{
 const {network,stations}=operating(w,m),terminals=stations.filter(s=>isFreightTerminal(s.lot.kind)),state=w.market??initialMarket(),result=new Map<number,Stock>();
 for(const from of terminals){const targets=new Set<number>();for(const to of terminals){if(!railLoop(network,from,to))continue;for(const id of to.roadGroups)if(!from.roadGroups.includes(id))targets.add(id);}
  if(!targets.size)continue;const inv=nodeStock(state,from.key,from.lot.kind).output;
  for(const id of targets){let available=result.get(id);if(!available){available=stock();result.set(id,available);}for(const good of GOODS)available[good]+=Math.max(0,inv[good]-12)*.5/targets.size;}
 }
 return result;
}
type RailModel='train-diesel-b'|'train-electric-city-a'|'train-electric-city-b'|'train-carriage-box'|'train-carriage-container-blue';
export type RailStatus='road'|'track'|'isolated'|'open-loop'|'staff'|'power'|'destination'|'destination-offline'|'no-passengers'|'empty-service'|'no-cargo'|'ready'|'running'|'stopped';
export type StationStatus={key:string;lot:Lot;road:boolean;track:boolean;connected:boolean;staff:number;power:number;destinations:number;onlineDestinations:number;riders:number;cargo:number;status:RailStatus;routeValid:boolean;regional:boolean};
export function railDiagnostics(w:World,m:Metrics,plan:RailPlan):StationStatus[]{
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),n=plan.network,online=new Set(plan.stations.map(s=>s.key)),market=w.market??initialMarket();
 const ready=new Set<string>();freightTrain(w,plan,[],new Set(),false,undefined,()=>true,undefined,(from,to)=>{if(!from.external)ready.add(from.key);if(!to.external)ready.add(to.key);});
 return city.filter(l=>isRailStation(l.kind)||l.kind==='landmark-freight-hub').map(lot=>{
  const key=cellKey(lot),station=n.stations.find(s=>s.key===key),rear=n.tracks.get(cellKey(stationTrackCell(lot))),legacy=neighbors(lot).map(k=>n.tracks.get(k)).filter((t):t is Track=>!!t&&t.cell.rail===undefined);
  const road=accessRoadKeys(city,lot).some(k=>graph.roads.has(k)),track=!!rear?.cell.platform||!!station?.tracks.length||legacy.length>0,connected=station?.tracks.some(k=>!!n.tracks.get(k)?.neighbors.length)??(rear?.neighbors.length??0)>0;
  const staff=m.population.staffing.get(key)??0,power=m.utilities.lots.get(key)?.power??0;
  const destinations=station?n.stations.filter(s=>s.key!==key&&(s.lot.kind===lot.kind||isFreightTerminal(s.lot.kind)&&isFreightTerminal(lot.kind))&&!!railRoute(n,station,s)):[],regional=!!station&&isFreightTerminal(lot.kind)&&(!chapterCareer(w)||chapterReached(w,4,2))&&n.gateways.some(g=>!!railRoute(n,station,g));
  const loops=station?destinations.filter(s=>!!railLoop(n,station,s)):[];
  const onlineDestinations=loops.filter(s=>online.has(s.key)).length+Number(regional);
  const routeValid=loops.length>0||regional;
  const services=plan.lines.filter(l=>l.from.key===key||l.to.key===key),riders=services.reduce((sum,l)=>sum+l.riders,0);
  const cargo=isFreightTerminal(lot.kind)?GOODS.reduce((sum,g)=>sum+nodeStock(market,key,lot.kind).output[g],0):0;
  const shipment=isFreightTerminal(lot.kind)&&online.has(key)&&onlineDestinations>0&&ready.has(key);
  const status:RailStatus=!road?'road':!track?'track':!connected?'isolated':!routeValid?'open-loop':staff<.25?'staff':power<.35?'power':!destinations.length&&!regional?'destination':!onlineDestinations?'destination-offline':lot.kind==='passenger-station'?(riders>0?'ready':services.length?'empty-service':'no-passengers'):(shipment?'ready':'no-cargo');
  return {key,lot,road,track,connected,staff,power,destinations:loops.length+Number(regional),onlineDestinations,riders,cargo,status,routeValid,regional};
 });
}
export function railTrackStatus(n:RailNetwork,c:Cell):'loop'|'regional'|'invalid'{
 const key=cellKey(c),track=n.tracks.get(key);if(!track)return 'invalid';
 const stations=n.stations.filter(s=>s.tracks.some(k=>n.tracks.get(k)?.component===track.component));
 for(let i=0;i<stations.length;i++)for(let j=i+1;j<stations.length;j++)if(stations[i].lot.kind===stations[j].lot.kind&&railLoop(n,stations[i],stations[j])?.some(p=>cellKey(p)===key))return 'loop';
 for(const s of stations)if(isFreightTerminal(s.lot.kind))for(const g of n.gateways)if(railRoute(n,s,g)?.some(p=>cellKey(p)===key))return 'regional';
 return 'invalid';
}
export const railStatusText=(status:RailStatus,language:'de'|'en')=>({road:['No road access','Keine Straßenanbindung'],track:['Missing usable station track','Kein nutzbares Bahnhofsgleis'],isolated:['Connect the ends of the station track','Gleisenden mit dem Netz verbinden'],'open-loop':['Invalid route · close a loop through two matching stations','Ungültige Strecke · Rundkurs über zwei passende Bahnhöfe schließen'],staff:['Needs at least 25% staffing','Mindestens 25 % Personal nötig'],power:['Needs at least 35% electricity','Mindestens 35 % Stromversorgung nötig'],destination:['No connected destination of the same type','Kein verbundener Zielbahnhof desselben Typs'], 'destination-offline':['Destination lacks staff or power','Zielbahnhof hat zu wenig Personal oder Strom'], 'no-passengers':['No matching commuters; another line serves this network','Keine passenden Pendler; eine andere Linie bedient dieses Netz'], 'empty-service':['Basic service · no passengers assigned yet','Grundbetrieb · noch keine Fahrgäste zugewiesen'], 'no-cargo':['No eligible shipment yet; check stocks and demand','Keine passende Fracht; Lagerbestand und Bedarf prüfen'],ready:['Ready for dispatch · trains alternate with other lines','Abfahrbereit · Zug fährt im Wechsel mit anderen Linien'],running:['Train on route','Zug unterwegs'],stopped:['Train at platform · boarding/loading','Zug hält am Bahnsteig · Ein-/Ausstieg bzw. Verladung']}[status][language==='de'?1:0]);
export type RailPose=Cell&{turn:number;model:RailModel};
export type RailStats={active:number;riders:number;goods:number;completed:number;stationKeys?:readonly string[];stoppedStationKeys?:readonly string[]};
export const initialRailStats=():RailStats=>({active:0,riders:0,goods:0,completed:0});
type Train={freight:boolean;regionalReturn?:boolean;cycle?:string;stops?:{station:Station;distance:number}[];nextStop:number;dwell:number;speed:number;from:Station;to:Station;route:readonly Cell[];component:number;points:Cell[];lengths:number[];length:number;progress:number;models:RailModel[];cargo?:Shipment;riders:number;crossings:{key:string;distance:number}[]};
function trackPoints(route:readonly Cell[]):Cell[]{
 const result:Cell[]=[route[0]];
 for(let i=1;i<route.length-1;i++){const c=route[i],a=route[i-1],b=route[i+1],entry={x:(a.x+c.x)/2,z:(a.z+c.z)/2},exit={x:(b.x+c.x)/2,z:(b.z+c.z)/2};result.push(entry);
  if(a.x!==b.x&&a.z!==b.z){const center={x:(a.x+b.x)/2,z:(a.z+b.z)/2},start=Math.atan2(entry.z-center.z,entry.x-center.x),end=Math.atan2(exit.z-center.z,exit.x-center.x),delta=Math.atan2(Math.sin(end-start),Math.cos(end-start));for(let j=1;j<8;j++){const angle=start+delta*j/8;result.push({x:center.x+Math.cos(angle)*.5,z:center.z+Math.sin(angle)*.5});}}
  else result.push(c);
  result.push(exit);
 }
 result.push(route[route.length-1]);return result;
}
const wrap=(value:number,length:number)=>((value%length)+length)%length;
function cycleGeometry(route:readonly Cell[]){
 // Extend by the final and initial tile to preserve tangent at the seam.
 // Canonical cycle starts at a tile boundary (midpoint between last and first).
 const extended=[route[route.length-1],...route,route[0]],all=trackPoints(extended),points=all.slice(1,-1);
 const first=points[0],last=points[points.length-1];
 if(first.x!==last.x||first.z!==last.z)points.push(first);
 const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 return {points,lengths,length:lengths[lengths.length-1]};
}
export type RailGeometry={points:Cell[];lengths:number[];length:number;crossings:{key:string;distance:number}[];indices:Map<string,number>};
const geometries=new Map<string,RailGeometry>();
const routeKeys=new WeakMap<readonly Cell[],string>();
function routeKey(route:readonly Cell[]):string{
 const old=routeKeys.get(route);if(old!==undefined)return old;
 const key=route.map(c=>cellKey(c)+((c as Lot).rail===undefined?'':'r')).join('|');routeKeys.set(route,key);return key;
}
const cycleKeys=new WeakMap<readonly Cell[],string>();
function cycleKey(route:readonly Cell[]):string{
 const old=cycleKeys.get(route);if(old!==undefined)return old;const key=route.map(cellKey).join('|');cycleKeys.set(route,key);return key;
}
const geometryKey=(route:readonly Cell[],loop:boolean)=>(loop?'L:':'R:')+routeKey(route);
function rememberGeometry(key:string,g:RailGeometry){if(geometries.size>=256&&!geometries.has(key))geometries.delete(geometries.keys().next().value!);geometries.set(key,g);}
function geometryFor(route:readonly Cell[],loop:boolean):RailGeometry{
 const key=geometryKey(route,loop),old=geometries.get(key);if(old)return old;
 const cycle=loop?cycleGeometry(route):null,points=cycle?.points??trackPoints(route),lengths=cycle?.lengths??[0];
 if(!cycle)for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const indices=new Map<string,number>();for(let i=0;i<points.length;i++){const p=points[i];if(Number.isInteger(p.x)&&Number.isInteger(p.z)){const key=cellKey(p);if(!indices.has(key))indices.set(key,i);}}
 const crossings=route.flatMap(c=>{if((c as Lot).rail===undefined)return [];const i=indices.get(cellKey(c));return i===undefined?[]:[{key:cellKey(c),distance:lengths[i]}];});
 const result={points,lengths,length:lengths[lengths.length-1],indices,crossings};rememberGeometry(key,result);return result;
}
// Prewarm active passenger routes and already-discovered freight routes in
// the worker. Bound the payload; rare routes still have an exact lazy fallback.
const preparedGeometry=new WeakMap<RailNetwork,{routes:number;loops:number;lines:RailPlan['lines'];result:Map<string,RailGeometry>}>();
export function prepareRailGeometry(plan:RailPlan):Map<string,RailGeometry>{
 const n=plan.network,old=preparedGeometry.get(n);
 if(old&&old.routes===n.routes.size&&old.loops===n.loops.size&&old.lines===plan.lines)return old.result;
 const result=new Map<string,RailGeometry>();
 const add=(route:readonly Cell[],loop:boolean)=>{if(result.size>=48||route.length<2)return;const key=geometryKey(route,loop);if(!result.has(key))result.set(key,geometryFor(route,loop));};
 for(const line of plan.lines)add(line.route,true);
 for(const route of n.loops.values())if(route)add(route,true);
 for(const route of n.routes.values())if(route){add(route,false);add([...route].reverse(),false);}
 const stable=old&&old.result.size===result.size&&[...result].every(([key,g])=>old.result.get(key)===g)?old.result:result;
 preparedGeometry.set(n,{routes:n.routes.size,loops:n.loops.size,lines:plan.lines,result:stable});return stable;
}
export function rememberRailGeometry(prepared:ReadonlyMap<string,RailGeometry>){for(const [key,g] of prepared)rememberGeometry(key,g);}
function stationPoint(g:RailGeometry,station:Station):number{
 let best=Infinity;for(const key of station.tracks){const i=g.indices.get(key);if(i!==undefined)best=Math.min(best,i);}return Number.isFinite(best)?best:-1;
}
function makeTrain(from:Station,to:Station,route:readonly Cell[],component:number,riders:number,cargo?:Shipment,loop=false):Train{
 if(cargo&&!loop&&!from.external&&to.external){[from,to]=[to,from];route=[...route].reverse();}
 const geometry=geometryFor(route,loop),{points,lengths}=geometry;
 const models:RailModel[]=cargo?['train-diesel-b','train-carriage-box',...(cargo.amount>60?['train-carriage-container-blue' as const]:[])]:['train-electric-city-a','train-electric-city-b'];
 const length=lengths[lengths.length-1],stops=loop?[from,to].map(station=>{const i=stationPoint(geometry,station);return {station,distance:i<0?0:lengths[i]};}):undefined;
 return {freight:!!cargo,cycle:loop?cycleKey(route):undefined,stops,nextStop:loop?1:0,dwell:loop?2.5:0,speed:0,from,to,route,component,points,lengths,length,progress:stops?.[0].distance??0,models,cargo,riders,crossings:geometry.crossings};
}
function poses(train:Train):RailPose[]{
 return train.models.flatMap((model,j)=>{const d=train.cycle?wrap(train.progress-j*.59,train.length):train.progress-j*.59;if(d<0||d>train.length)return [];let lo=1,hi=train.lengths.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(train.lengths[mid]<d)lo=mid+1;else hi=mid;}const i=lo;const a=train.points[i-1],b=train.points[i],len=train.lengths[i]-train.lengths[i-1],t=len?Math.max(0,Math.min(1,(d-train.lengths[i-1])/len)):0;return [{model,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,turn:Math.atan2(a.x-b.x,b.z-a.z)/(Math.PI/2)}];});
}
type RailLocalDispatch={from:Station;to:Station;route:readonly Cell[];component:number;shared:boolean};
type RailRegionalDispatch={terminal:Station;gateway:Station;route:readonly Cell[];component:number};
export type RailDispatch={local:RailLocalDispatch[];regional:RailRegionalDispatch[]};
const dispatchCache=new WeakMap<RailNetwork,{key:string;dispatch:RailDispatch}>();
const dispatchKey=(plan:RailPlan)=>plan.stations.filter(s=>isFreightTerminal(s.lot.kind)).map(s=>s.key).join('|');
export function prepareRailDispatch(plan:RailPlan):RailDispatch{
 const key=dispatchKey(plan),old=dispatchCache.get(plan.network);if(old?.key===key)return old.dispatch;
 const terminals=plan.stations.filter(s=>isFreightTerminal(s.lot.kind)),local:RailLocalDispatch[]=[],regional:RailRegionalDispatch[]=[];
 for(const from of terminals)for(const to of terminals){
  if(from===to)continue;const shared=from.roadGroups.some(id=>to.roadGroups.includes(id));if(shared&&dist(from.lot,to.lot)<10)continue;
  const route=railLoop(plan.network,from,to);if(route)local.push({from,to,route,component:plan.network.tracks.get(cellKey(route[0]))!.component,shared});
 }
 for(const terminal of terminals)for(const gateway of plan.network.gateways){
  const route=railRoute(plan.network,terminal,gateway);if(route)regional.push({terminal,gateway,route,component:plan.network.tracks.get(cellKey(route[0]))!.component});
 }
 const result={local,regional};dispatchCache.set(plan.network,{key,dispatch:result});return result;
}
export function rememberRailDispatch(plan:RailPlan,dispatch:RailDispatch){dispatchCache.set(plan.network,{key:dispatchKey(plan),dispatch});}
function freightTrain(w:World,plan:RailPlan,active:readonly Shipment[],busy:ReadonlySet<string>,preferProject=false,stationKey?:string,acceptRoute:(route:readonly Cell[],loop:boolean,from:Station)=>boolean=()=>true,pair?:{from:string;to?:string},probe?:(from:Station,to:Station)=>void):Train|null{
 const terminals=plan.stations.filter(s=>isFreightTerminal(s.lot.kind));if(!terminals.length)return null;
 const f=indexedFreightContext(w,active),state=w.market??initialMarket(),dispatch=prepareRailDispatch(plan);
 const localDemand=(s:Station,g:Good,near:boolean)=>f.demand(s,g,near,true);
 type Order={from:Station;to:Station;route:readonly Cell[];component:number;cargo:Shipment;loop?:boolean};
 let best:Order|null=null,bestAmount=0,projectBest:Order|null=null,projectAmount=0;
 const offer=(from:Station,to:Station,route:readonly Cell[],component:number,cargo:Shipment,loop=false)=>{
  if(probe){probe(from,to);return;}
  const order={from,to,route,component,cargo,loop};
  if(cargo.projectId){if(cargo.amount>projectAmount){projectAmount=cargo.amount;projectBest=order;}}
  else if(cargo.amount>bestAmount){bestAmount=cargo.amount;best=order;}
 };
 for(const {from,to,shared,route,component} of dispatch.local){if(stationKey&&from.key!==stationKey&&to.key!==stationKey||pair&&(from.key!==pair.from||pair.to!==undefined&&to.key!==pair.to)||!acceptRoute(route,true,from))continue;
  const origin=nodeStock(state,from.key,from.lot.kind).output,dest=nodeStock(state,to.key,to.lot.kind).output;
  for(const good of GOODS){const room=inputTarget(to.lot.kind,good,w.population)-dest[good]-f.reservations.amount(to.key,good,'to'),need=localDemand(to,good,shared)-dest[good]-f.reservations.amount(to.key,good,'to'),available=origin[good]-f.reservations.amount(from.key,good,'from')-Math.min(12,localDemand(from,good,true));const amount=Math.min(railCargoCapacity(route.length,Math.min(inputTarget(from.lot.kind,good,w.population),inputTarget(to.lot.kind,good,w.population)),w.population),room,need,available);
   if(amount>=3)offer(from,to,route,component,{from:from.key,to:to.key,fromKind:from.lot.kind,toKind:to.lot.kind,good,amount},true);
  }
 }
 // Build the hub only by real rail delivery from an already operating
 // city terminal connected to the public outside network. This trip is
 // independent from the regional gateway export accounting.
 if(!pair&&hubBuilding(w)&&!w.landmarkHub?.paused)for(const terminal of terminals){
  if(stationKey&&stationKey!==terminal.key)continue;
  const connection=hubConstructionRoute(w,plan.network,terminal);if(!connection)continue;
  const {target,route}=connection;if(!acceptRoute(route,false,terminal)||route.some(c=>busy.has(cellKey(c))))continue;
  const inv=nodeStock(state,terminal.key,terminal.lot.kind).output,component=plan.network.tracks.get(cellKey(route[0]))!.component;
  for(const good of GOODS){
   const remaining=hubRemaining(w,good)-f.reservations.project(HUB_ID,good);if(remaining<=1e-8||!f.producer(terminal,good,true))continue;
   const cap=inputTarget(terminal.lot.kind,good,w.population),available=exportSurplus(inv[good],f.reservations.amount(terminal.key,good,'from'),localDemand(terminal,good,false),cap);
   const amount=Math.min(remaining,available,railCargoCapacity(route.length,cap,w.population));
   if(amount>=Math.min(3,remaining))offer(terminal,target,route,component,{from:terminal.key,to:null,fromKind:terminal.lot.kind,toKind:null,good,amount,projectId:HUB_ID});
  }
 }
 // Regional train cargo uses the same shipment accounting as road freight.
 if(!pair&&(!chapterCareer(w)||chapterReached(w,4,2)))for(const {terminal,gateway,route,component} of dispatch.regional){if(stationKey&&terminal.key!==stationKey||!acceptRoute(route,false,terminal)||route.some(c=>busy.has(cellKey(c))))continue;
  const inv=nodeStock(state,terminal.key,terminal.lot.kind).output;
  for(const good of GOODS){
   const demand=localDemand(terminal,good,false),incoming=f.reservations.amount(terminal.key,good,'to'),outgoing=f.reservations.amount(terminal.key,good,'from');
   const localOutput=f.supply(terminal,good,true);
   const hub=terminal.lot.kind==='landmark-freight-hub'&&hubComplete(w.landmarkHub),rule=hub?hubRule(w,good):'auto';
   const terminalCapacity=inputTarget(terminal.lot.kind,good,w.population),load=Math.min(terminalCapacity,railCargoCapacity(route.length,terminalCapacity,w.population)*(hub?1.5:1)),importNeed=rule==='import'?demand+Math.min(terminalCapacity*.2,demand*.35):demand,imports=Math.min(load,terminalCapacity-inv[good]-incoming,importNeed-inv[good]-incoming-localOutput);
   if(imports>=3)offer(gateway,terminal,[...route].reverse(),component,{from:null,to:terminal.key,fromKind:null,toKind:terminal.lot.kind,good,amount:imports});
   const project=w.projects?.active,remaining=project&&!w.projects?.paused?projectRemaining(w,project,good)-f.reservations.project(project,good):0;
   if(project&&!w.projects?.paused&&remaining<=0&&projectRemaining(w,project,good)>0)continue;
   const localProducer=f.producer(terminal,good,true);
   if(!localProducer)continue;
   const surplus=rule==='reserve'||rule==='import'?0:exportSurplus(inv[good],outgoing,demand,rule==='export'?terminalCapacity*.75:terminalCapacity),amount=Math.min(load,surplus,remaining>0?remaining:Infinity);
   if(project&&remaining>0&&amount>=Math.min(3,remaining))offer(terminal,gateway,route,component,{from:terminal.key,to:null,fromKind:terminal.lot.kind,toKind:null,good,amount,projectId:project});
   else if(remaining<=0&&amount>=24)offer(terminal,gateway,route,component,{from:terminal.key,to:null,fromKind:terminal.lot.kind,toKind:null,good,amount});
  }
 }
 const selected=(preferProject?projectBest??best:best??projectBest) as Order|null;
 return selected?makeTrain(selected.from,selected.to,selected.route,selected.component,0,selected.cargo,selected.loop):null;
}
export class DistrictRail{
 private validatedNetwork:RailNetwork|null=null;private validatedStations:RailPlan['stations']|null=null;private validatedRoutes=new WeakMap<Train,readonly Cell[]>();
 private trains:Train[]=[];private last:number|null=null;private clock=0;private turn=0;private riders=0;private goods=0;private completed=0;private eligible=false;private lineCursor=0;private freightTurn=0;private gates=new Set<string>();
 get closedCrossings():ReadonlySet<string>{return this.gates;}
 get activeShipments():readonly Shipment[]{return this.trains.flatMap(t=>t.cargo?[t.cargo]:[]);}
 get active(){return this.eligible||this.trains.length>0;}
 get stats():RailStats{return {active:this.trains.length,riders:this.riders,goods:this.goods,completed:this.completed,stationKeys:[...new Set(this.trains.flatMap(t=>[t.from.key,t.to.key,...(t.stops??[]).map(s=>s.station.key)]))].sort(),stoppedStationKeys:[...new Set(this.trains.flatMap(t=>t.dwell>0?[t.cycle?t.stops![(t.nextStop+t.stops!.length-1)%t.stops!.length].station.key:t.to.key]:[]))].sort()};}
 reset(){this.validatedNetwork=null;this.validatedStations=null;this.validatedRoutes=new WeakMap();this.trains=[];this.last=null;this.clock=0;this.turn=0;this.riders=0;this.goods=0;this.completed=0;this.eligible=false;this.gates.clear();this.lineCursor=0;this.freightTurn=0;}
 advance(now:number,w:World,plan:RailPlan,enabled:boolean,paused:boolean,roadCargo:readonly Shipment[],arrive:(cargo:Shipment)=>boolean,roadOccupied:ReadonlySet<string>=new Set()):readonly RailPose[]{
  if(!enabled){this.reset();return [];}
  this.eligible=plan.lines.length>0||plan.stations.some(s=>isFreightTerminal(s.lot.kind))&&(plan.stations.filter(s=>isFreightTerminal(s.lot.kind)).length>=2||plan.network.gateways.length>0);
  const actualNetwork=railNetwork(accessCity(w.city,w.zones),w.size);
   if(this.validatedNetwork!==actualNetwork||this.validatedStations!==plan.stations){this.validatedNetwork=actualNetwork;this.validatedStations=plan.stations;this.validatedRoutes=new WeakMap();}
   const operational=new Set(plan.stations.map(s=>s.key));
  const usable=(station:Station)=>station.construction?!!w.landmarkHub&&station.tracks[0]===cellKey(hubCenter(w.landmarkHub))&&actualNetwork.tracks.has(station.tracks[0]):station.external?actualNetwork.gateways.some(s=>s.key===station.key):operational.has(station.key)&&actualNetwork.stations.some(s=>s.key===station.key&&s.tracks.some(k=>station.tracks.includes(k)));
  const routeValid=(t:Train)=>t.route.every((c,i)=>{const a=actualNetwork.tracks.get(cellKey(c));return !!a&&a.cell.rail===(c as Lot).rail&&a.cell.platform===(c as Lot).platform&&(!i||a.neighbors.includes(cellKey(t.route[i-1])))&&(!t.cycle||i!==0||a.neighbors.includes(cellKey(t.route[t.route.length-1])));});
  const valid:Train[]=[];
  for(const t of this.trains){if(this.validatedRoutes.get(t)!==t.route){if(!usable(t.from)||!usable(t.to)||!routeValid(t)||t.stops?.some(s=>!usable(s.station)))continue;this.validatedRoutes.set(t,t.route);}
   // Spawn admission already prevents overlapping unrelated circuits; reversing a consist preserves its occupied route.
    valid.push(t);
  }
  this.trains=valid;
  const tail=(t:Train)=>(t.models.length-1)*.59+.40;
  const ahead=(t:Train,d:number)=>t.cycle?wrap(d-t.progress,t.length):d-t.progress;
  const gatesBefore=this.gates;
  const gates=()=>{const result=new Set<string>();for(const t of this.trains)for(const c of t.crossings){const distance=ahead(t,c.distance);if(t.cycle?distance<=2.1||distance>=t.length-tail(t)-.65:distance<=2.1&&distance>=-tail(t)-.65)result.add(c.key);}return result;};
  if(paused){this.last=null;this.gates=gates();return this.trains.flatMap(poses);}
  const dt=this.last===null?0:Math.min(.25,Math.max(0,(now-this.last)/1000));this.last=now;this.clock+=dt;
  const remaining:Train[]=[];
  for(const t of this.trains){
   if(t.dwell>0){t.dwell=Math.max(0,t.dwell-dt);t.speed=0;remaining.push(t);continue;}
   if(!t.cycle&&t.regionalReturn===false){
    // Reverse the consist at the terminal after its visible loading stop.
    // The new leading vehicle occupies the former tail position.
    const old=t;const reversed=makeTrain(old.to,old.from,[...old.route].reverse(),old.component,0);
    t.from=reversed.from;t.to=reversed.to;t.route=reversed.route;t.points=reversed.points;t.lengths=reversed.lengths;t.length=reversed.length;t.crossings=reversed.crossings;t.models=[...old.models].reverse();t.progress=(t.models.length-1)*.59;t.regionalReturn=true;
   }
   let limit=Infinity,stationDistance=Infinity;
   if(t.cycle){stationDistance=ahead(t,t.stops![t.nextStop].distance);limit=stationDistance;
    // Trains sharing exactly the same directed circuit keep a safe gap.
    for(const o of this.trains)if(o!==t&&o.cycle===t.cycle){const gap=ahead(t,o.progress);limit=Math.min(limit,Math.max(0,gap-tail(o)-.65));}
   }else if(!t.regionalReturn){stationDistance=Math.max(0,t.length-t.progress);limit=stationDistance;}
   for(const c of t.crossings){const distance=ahead(t,c.distance);if(distance>=.85&&(!gatesBefore.has(c.key)||roadOccupied.has(c.key)))limit=Math.min(limit,distance-.85);}
   const maxSpeed=t.freight?1.8:2.2,accel=1.6,targetSpeed=Math.min(maxSpeed,Math.sqrt(Math.max(0,2*accel*limit)));
   t.speed=Math.min(targetSpeed,t.speed+accel*dt);
   const step=Math.min(limit,t.speed*dt);t.progress=t.cycle?wrap(t.progress+step,t.length):t.progress+step;
   // At very low speed, finish the last fraction without an asymptotic stall.
   if(stationDistance<=step+.015&&stationDistance<=limit+.00001){
    t.speed=0;
    if(t.cycle){const stop=t.stops![t.nextStop];t.progress=stop.distance;t.dwell=t.freight?3.5:2.5;
     if(t.freight){
      if(t.cargo&&stop.station.key===t.cargo.to){if(arrive(t.cargo))this.goods+=t.cargo.amount;t.cargo=undefined;this.completed++;}
      if(!t.cargo){const fresh=freightTrain(w,plan,[...roadCargo,...this.activeShipments],new Set(),false,undefined,(route,loop)=>loop&&cycleKey(route)===t.cycle,{from:stop.station.key});if(fresh?.cargo)t.cargo=fresh.cargo;}
     }else{
      // Count only actually assigned commuters. The same cohort can take
      // its return journey, but an empty basic service credits nobody.
      const current=plan.lines.filter(l=>cycleKey(l.route)===t.cycle&&(l.from.key===stop.station.key||l.to.key===stop.station.key));
      this.riders+=current.reduce((sum,l)=>sum+l.riders,0);this.completed++;
     }
     t.nextStop=(t.nextStop+1)%t.stops!.length;remaining.push(t);continue;
    }else{
     t.progress=t.length;t.dwell=3.5;t.regionalReturn=false;
     if(t.cargo&&(t.cargo.to!==null||t.cargo.projectId===HUB_ID&&t.to.construction)){if(arrive(t.cargo))this.goods+=t.cargo.amount;t.cargo=undefined;this.completed++;}
     remaining.push(t);continue;
    }
   }
   if(!t.cycle&&t.regionalReturn&&t.progress>=t.length+tail(t)){if(t.cargo){if(arrive(t.cargo))this.goods+=t.cargo.amount;this.completed++;}continue;}
   remaining.push(t);
  }
  this.trains=remaining;
  const fleetBudget=railAgentBudget(plan.stations.length,plan.network.tracks.size);
  if(this.clock>=Math.max(.75,1.5/Math.sqrt(Math.max(1,fleetBudget/8)))&&this.trains.length<fleetBudget){this.clock=0;
   const canRoute=(route:readonly Cell[],loop:boolean,freight:boolean)=>{
    const cycle=loop?cycleKey(route):undefined,keys=new Set(route.map(cellKey)),same=this.trains.filter(t=>cycle&&t.cycle===cycle);
    if(!freight&&same.some(t=>!t.freight))return false;
    if(same.length>=trainsPerLoop(route.length))return false;
    return !this.trains.some(t=>(!cycle||t.cycle!==cycle)&&t.route.some(c=>keys.has(cellKey(c))));
   };
   const canSpawn=(t:Train)=>!t.cycle||this.trains.every(o=>o.cycle!==t.cycle||Math.min(wrap(t.progress-o.progress,t.length),wrap(o.progress-t.progress,t.length))>Math.max(tail(t),tail(o))+1.2);
   const configureStops=(t:Train)=>{const previous=t.from.key,stations=plan.stations.filter(s=>t.freight?isFreightTerminal(s.lot.kind):s.lot.kind==='passenger-station');const stops=stations.flatMap(station=>{const i=stationPoint(geometryFor(t.route,!!t.cycle),station);return i<0?[]:[{station,distance:t.lengths[i]}];}).sort((a,b)=>a.distance-b.distance);if(stops.length<2)return;const start=stops.findIndex(s=>s.station.key===previous);if(start<0)return;t.stops=stops;t.progress=stops[start].distance;t.nextStop=(start+1)%stops.length;};
   const passenger=()=>{for(let i=0;i<plan.lines.length;i++){const line=plan.lines[this.lineCursor++%plan.lines.length];if(!canRoute(line.route,true,false))continue;
    const t=makeTrain(line.from,line.to,line.route,line.component,line.riders,undefined,true);
    configureStops(t);if(canSpawn(t))return t;
   }return null;};
   const freight=()=>{const t=freightTrain(w,plan,[...roadCargo,...this.activeShipments],new Set(),this.freightTurn++%3===0,undefined,(route,loop)=>canRoute(route,loop,true));if(t?.cycle)configureStops(t);return t&&canSpawn(t)?t:null;};
   const t=this.turn++%2===0?freight()??passenger():passenger()??freight();if(t)this.trains.push(t);
  }
  this.gates=gates();return this.trains.flatMap(poses);
 }
}
