import {accessCity,accessRoadKeys,at,cellKey,isRailStation,NEIGHBORS,networkCity,hasRail,railNeighbors,stationTrackCell} from './districtModel';
import type {Cell,City,Lot} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,initialMarket,marketProfile,nodeStock,inputTarget,stock} from './districtMarket';
import type {Good,Shipment,Stock} from './districtMarket';
import {trafficGraph} from './districtTraffic';
import {projectRemaining} from './districtProjects';
import {chapterCareer,chapterIndex} from './districtChapters';
import type {PopulationReport,CommutePair} from './districtPopulation';

type Track={cell:Lot;neighbors:string[];component:number};
export type Station={lot:Lot;key:string;tracks:string[];roadGroups:number[];external?:true};
export type RailNetwork={tracks:Map<string,Track>;stations:Station[];gateways:Station[];routes:Map<string,readonly Cell[]|null>};
const cached=new WeakMap<City,Map<number,RailNetwork>>();
const dist=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const neighbors=(c:Cell)=>NEIGHBORS.map(d=>cellKey({x:c.x+d.x,z:c.z+d.z}));
export function railNetwork(city:City,size:number):RailNetwork{
 let sizes=cached.get(city);if(!sizes){sizes=new Map();cached.set(city,sizes);}
 const old=sizes.get(size);if(old)return old;
 const tracks=new Map<string,Track>();
 for(const lot of city)if(hasRail(lot))tracks.set(cellKey(lot),{cell:lot,neighbors:[],component:-1});
 for(const t of tracks.values())t.neighbors=railNeighbors(city,t.cell).map(cellKey);
 let component=0;
 for(const [key,t] of tracks){if(t.component>=0)continue;const queue=[key];t.component=component;for(let i=0;i<queue.length;i++)for(const k of tracks.get(queue[i])!.neighbors){const n=tracks.get(k)!;if(n.component<0){n.component=component;queue.push(k);}}component++;}
 const graph=trafficGraph(networkCity(city,size)),stations:Station[]=[];
 const straight=(k:string)=>{const t=tracks.get(k);return !!t&&t.cell.rail===undefined&&(t.neighbors.length<2||t.neighbors.length===2&&dist(tracks.get(t.neighbors[0])!.cell,tracks.get(t.neighbors[1])!.cell)===2&&(tracks.get(t.neighbors[0])!.cell.x===tracks.get(t.neighbors[1])!.cell.x||tracks.get(t.neighbors[0])!.cell.z===tracks.get(t.neighbors[1])!.cell.z));};
 for(const lot of city){if(!isRailStation(lot.kind))continue;const roadGroups=[...new Set(accessRoadKeys(city,lot).flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];}))],own=cellKey(stationTrackCell(lot)),integrated=tracks.get(own)?.cell.platform===true,adjacent=integrated?[own]:neighbors(lot).filter(straight);if(adjacent.length&&roadGroups.length)stations.push({lot,key:cellKey(lot),tracks:adjacent,roadGroups});}
 const gateways:Station[]=[];for(const [key,t] of tracks){const c=t.cell;if(c.rail!==undefined||t.neighbors.length!==1)continue;const neighbor=tracks.get(t.neighbors[0])!.cell;if(c.x===0&&neighbor.x===1||c.x===size-1&&neighbor.x===size-2||c.z===0&&neighbor.z===1||c.z===size-1&&neighbor.z===size-2)gateways.push({lot:c,key,tracks:[key],roadGroups:[],external:true});}
 const result={tracks,stations,gateways,routes:new Map<string,readonly Cell[]|null>()};sizes.set(size,result);return result;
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
const operating=(w:World,m:Pick<Metrics,'population'|'utilities'>)=>{const network=railNetwork(accessCity(w.city,w.zones),w.size);return {network,stations:network.stations.filter(s=>(m.population.staffing.get(s.key)??0)>=.25&&(m.utilities.lots.get(s.key)?.power??0)>=.35)};};
type PassengerLine={from:Station;to:Station;route:readonly Cell[];component:number;riders:number;key:string};
export type RailPlan=ReturnType<typeof railPlan>;
export function railPlan(w:World,m:Metrics){
 const {network,stations}=operating(w,m),population=m.population,passenger=stations.filter(s=>s.lot.kind==='passenger-station');
 const candidates=new Map<string,{line:PassengerLine;commutes:Map<CommutePair,number>}>();
 const graph=trafficGraph(networkCity(accessCity(w.city,w.zones),w.size));
 const nearbyCache=new Map<string,Station[]>();
 const nearby=(stop:CommutePair['home'])=>{const key=cellKey(stop.lot),old=nearbyCache.get(key);if(old)return old;const groups=new Set(stop.roads.flatMap(k=>{const road=graph.roads.get(k);return road?[road.component]:[];}));const result=passenger.filter(s=>dist(s.lot,stop.lot)<=8&&s.roadGroups.some(id=>groups.has(id))).sort((a,b)=>dist(a.lot,stop.lot)-dist(b.lot,stop.lot)||a.key.localeCompare(b.key)).slice(0,4);nearbyCache.set(key,result);return result;};
 const byKey=new Map(passenger.map(s=>[s.key,s]));
 if(passenger.length>=2)for(const pair of [...population.commutes].sort((a,b)=>Number(!!b.rail)-Number(!!a.rail))){if(!pair.rail&&dist(pair.home.lot,pair.work.lot)<4)continue;let found=false;
  const origins=pair.rail?[byKey.get(pair.rail.from)].filter((s):s is Station=>!!s):nearby(pair.home),destinations=pair.rail?[byKey.get(pair.rail.to)].filter((s):s is Station=>!!s):nearby(pair.work);
  for(const a of origins){if(found)break;for(const b of destinations){
   const route=railRoute(network,a,b);if(!route)continue;const key=[a.key,b.key].sort().join('>'),component=network.tracks.get(cellKey(route[0]))!.component;let candidate=candidates.get(key);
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
 for(const a of passenger){for(const b of passenger){if(a.key>=b.key)continue;const route=railRoute(network,a,b);if(!route)continue;const component=network.tracks.get(cellKey(route[0]))!.component;if(covered.has(component))continue;covered.add(component);lines.push({from:a,to:b,route,component,riders:0,key:a.key+'>'+b.key});}}
 let weight=0,diverted=0;const commutes=population.commutes.flatMap(pair=>{const taken=pair.rail?pair.workers:served.get(pair)??0,workers=pair.workers-taken;diverted+=taken;if(!workers)return [];weight+=workers;return [{...pair,workers,weight}];});
 const roadPopulation:PopulationReport=diverted?{...population,commutes,commuteWeight:weight,commutingWorkers:Math.max(0,population.commutingWorkers-diverted)}:population;
 return {network,stations,lines,roadPopulation};
}
// A forecast may recognize reachable existing rail stocks, never hypothetical
// supply, and each origin's available stock is counted at most once.
export function railRegionalGroups(w:World,m:Pick<Metrics,'population'|'utilities'>):Set<number>{
 const {network,stations}=operating(w,m),groups=new Set<number>();if(chapterCareer(w)&&chapterIndex(w)<2)return groups;
 for(const station of stations)if(station.lot.kind==='freight-terminal'&&network.gateways.some(g=>!!railRoute(network,station,g)))for(const id of station.roadGroups)groups.add(id);
 return groups;
}
// Road feeders stock only active terminals with a reachable rail destination.
export function railFeederTargets(w:World,m:Pick<Metrics,'population'|'utilities'>,active:readonly Shipment[]):Map<string,Stock>{
 const {network,stations}=operating(w,m),terminals=stations.filter(s=>s.lot.kind==='freight-terminal'),state=w.market??initialMarket(),city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),nodes=marketProfile(city).nodes;
 const groups=new Map(nodes.map(n=>[n.key,accessRoadKeys(city,n.lot).flatMap(k=>{const road=graph.roads.get(k);return road?[road.component]:[];})]));
 const result=new Map<string,Stock>();
 for(const from of terminals){const targets=stock(),external=(!chapterCareer(w)||chapterIndex(w)>=2)&&network.gateways.some(g=>!!railRoute(network,from,g));
  for(const to of terminals){if(!railRoute(network,from,to))continue;const shared=from.roadGroups.some(id=>to.roadGroups.includes(id));if(shared&&dist(from.lot,to.lot)<10)continue;
   const dest=nodeStock(state,to.key,to.lot.kind).output;
   for(const good of GOODS){const need=nodes.reduce((sum,n)=>{if(n.recipe.warehouse||!groups.get(n.key)?.some(id=>to.roadGroups.includes(id))||shared&&dist(n.lot,to.lot)>8)return sum;return sum+Math.max(0,inputTarget(n.lot.kind,good)-nodeStock(state,n.key,n.lot.kind).input[good]-reservation(active,n.key,good,'to'));},0);
    targets[good]=Math.min(120,targets[good]+Math.max(0,need-dest[good]-reservation(active,to.key,good,'to')));
   }
  }
  if(external)for(const good of GOODS){const producer=nodes.some(n=>n.recipe.output[good]>0&&(m.population.staffing.get(n.key)??0)>0&&groups.get(n.key)?.some(id=>from.roadGroups.includes(id)));if(!producer)continue;const project=w.projects?.active,need=project&&!w.projects?.paused?Math.max(0,projectRemaining(w,project,good)-active.filter(a=>a.projectId===project&&a.good===good).reduce((sum,a)=>sum+a.amount,0)):0;
   const reserve=nodes.reduce((sum,n)=>{if(n.recipe.warehouse||!groups.get(n.key)?.some(id=>from.roadGroups.includes(id)))return sum;return sum+Math.max(0,inputTarget(n.lot.kind,good)-nodeStock(state,n.key,n.lot.kind).input[good]-reservation(active,n.key,good,'to'));},0);
   targets[good]=Math.min(240,Math.max(targets[good],Math.min(120,reserve)+(need>0?Math.min(120,Math.max(24,need)):48)));
  }
  if(GOODS.some(g=>targets[g]>=3))result.set(from.key,targets);
 }
 return result;
}
export function railFreightSupply(w:World,m:Metrics):Map<number,Stock>{
 const {network,stations}=operating(w,m),terminals=stations.filter(s=>s.lot.kind==='freight-terminal'),state=w.market??initialMarket(),result=new Map<number,Stock>();
 for(const from of terminals){const targets=new Set<number>();for(const to of terminals){if(!railRoute(network,from,to))continue;for(const id of to.roadGroups)if(!from.roadGroups.includes(id))targets.add(id);}
  if(!targets.size)continue;const inv=nodeStock(state,from.key,from.lot.kind).output;
  for(const id of targets){let available=result.get(id);if(!available){available=stock();result.set(id,available);}for(const good of GOODS)available[good]+=Math.max(0,inv[good]-12)*.5/targets.size;}
 }
 return result;
}
type RailModel='train-diesel-b'|'train-electric-city-a'|'train-electric-city-b'|'train-carriage-box'|'train-carriage-container-blue';
export type RailStatus='road'|'track'|'isolated'|'staff'|'power'|'destination'|'destination-offline'|'no-passengers'|'empty-service'|'no-cargo'|'ready'|'running';
export type StationStatus={key:string;lot:Lot;road:boolean;track:boolean;connected:boolean;staff:number;power:number;destinations:number;onlineDestinations:number;riders:number;cargo:number;status:RailStatus};
export function railDiagnostics(w:World,m:Metrics,plan:RailPlan):StationStatus[]{
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),n=plan.network,online=new Set(plan.stations.map(s=>s.key)),market=w.market??initialMarket();
 return city.filter(l=>isRailStation(l.kind)).map(lot=>{
  const key=cellKey(lot),station=n.stations.find(s=>s.key===key),rear=n.tracks.get(cellKey(stationTrackCell(lot))),legacy=neighbors(lot).map(k=>n.tracks.get(k)).filter((t):t is Track=>!!t&&t.cell.rail===undefined);
  const road=accessRoadKeys(city,lot).some(k=>graph.roads.has(k)),track=!!rear?.cell.platform||!!station?.tracks.length||legacy.length>0,connected=station?.tracks.some(k=>!!n.tracks.get(k)?.neighbors.length)??(rear?.neighbors.length??0)>0;
  const staff=m.population.staffing.get(key)??0,power=m.utilities.lots.get(key)?.power??0;
  const destinations=station?n.stations.filter(s=>s.key!==key&&s.lot.kind===lot.kind&&!!railRoute(n,station,s)):[],regional=!!station&&lot.kind==='freight-terminal'&&(!chapterCareer(w)||chapterIndex(w)>=2)&&n.gateways.some(g=>!!railRoute(n,station,g));
  const onlineDestinations=destinations.filter(s=>online.has(s.key)).length+Number(regional);
  const services=plan.lines.filter(l=>l.from.key===key||l.to.key===key),riders=services.reduce((sum,l)=>sum+l.riders,0);
  const cargo=lot.kind==='freight-terminal'?GOODS.reduce((sum,g)=>sum+nodeStock(market,key,lot.kind).output[g],0):0;
  const shipment=lot.kind==='freight-terminal'&&online.has(key)&&onlineDestinations>0?freightTrain(w,plan,[],new Set(),false,key):null;
  const status:RailStatus=!road?'road':!track?'track':!connected?'isolated':staff<.25?'staff':power<.35?'power':!destinations.length&&!regional?'destination':!onlineDestinations?'destination-offline':lot.kind==='passenger-station'?(riders>0?'ready':services.length?'empty-service':'no-passengers'):(shipment?'ready':'no-cargo');
  return {key,lot,road,track,connected,staff,power,destinations:destinations.length+Number(regional),onlineDestinations,riders,cargo,status};
 });
}
export const railStatusText=(status:RailStatus,language:'de'|'en')=>({road:['No road access','Keine Straßenanbindung'],track:['Missing usable station track','Kein nutzbares Bahnhofsgleis'],isolated:['Connect the ends of the station track','Gleisenden mit dem Netz verbinden'],staff:['Needs at least 25% staffing','Mindestens 25 % Personal nötig'],power:['Needs at least 35% electricity','Mindestens 35 % Stromversorgung nötig'],destination:['No connected destination of the same type','Kein verbundener Zielbahnhof desselben Typs'], 'destination-offline':['Destination lacks staff or power','Zielbahnhof hat zu wenig Personal oder Strom'], 'no-passengers':['No matching commuters; another line serves this network','Keine passenden Pendler; eine andere Linie bedient dieses Netz'], 'empty-service':['Basic service · no passengers assigned yet','Grundbetrieb · noch keine Fahrgäste zugewiesen'], 'no-cargo':['No eligible shipment yet; check stocks and demand','Keine passende Fracht; Lagerbestand und Bedarf prüfen'],ready:['Ready for dispatch · trains alternate with other lines','Abfahrbereit · Zug fährt im Wechsel mit anderen Linien'],running:['Train on route','Zug unterwegs']}[status][language==='de'?1:0]);
export type RailPose=Cell&{turn:number;model:RailModel};
export type RailStats={active:number;riders:number;goods:number;completed:number;stationKeys?:readonly string[]};
export const initialRailStats=():RailStats=>({active:0,riders:0,goods:0,completed:0});
type Train={from:Station;to:Station;route:readonly Cell[];component:number;points:Cell[];lengths:number[];length:number;progress:number;models:RailModel[];cargo?:Shipment;riders:number;crossings:{key:string;distance:number}[]};
function trackPoints(route:readonly Cell[]):Cell[]{
 const result:Cell[]=[route[0]];
 for(let i=1;i<route.length-1;i++){const c=route[i],a=route[i-1],b=route[i+1],entry={x:(a.x+c.x)/2,z:(a.z+c.z)/2},exit={x:(b.x+c.x)/2,z:(b.z+c.z)/2};result.push(entry);
  if(a.x!==b.x&&a.z!==b.z){const center={x:(a.x+b.x)/2,z:(a.z+b.z)/2},start=Math.atan2(entry.z-center.z,entry.x-center.x),end=Math.atan2(exit.z-center.z,exit.x-center.x),delta=Math.atan2(Math.sin(end-start),Math.cos(end-start));for(let j=1;j<8;j++){const angle=start+delta*j/8;result.push({x:center.x+Math.cos(angle)*.5,z:center.z+Math.sin(angle)*.5});}}
  else result.push(c);
  result.push(exit);
 }
 result.push(route[route.length-1]);return result;
}
function makeTrain(from:Station,to:Station,route:readonly Cell[],component:number,riders:number,cargo?:Shipment):Train{
 const points=trackPoints(route),lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const models:RailModel[]=cargo?['train-diesel-b','train-carriage-box',...(cargo.amount>60?['train-carriage-container-blue' as const]:[])]:['train-electric-city-a','train-electric-city-b'];
 return {from,to,route,component,points,lengths,length:lengths[lengths.length-1],progress:0,models,cargo,riders,crossings:route.flatMap(c=>{if((c as Lot).rail===undefined)return [];const i=points.findIndex(p=>p.x===c.x&&p.z===c.z);return i<0?[]:[{key:cellKey(c),distance:lengths[i]}];})};
}
function poses(train:Train):RailPose[]{
 return train.models.flatMap((model,j)=>{const d=train.progress-j*.59;if(d<0||d>train.length)return [];let i=1;while(i<train.lengths.length-1&&train.lengths[i]<d)i++;const a=train.points[i-1],b=train.points[i],len=train.lengths[i]-train.lengths[i-1],t=len?Math.max(0,Math.min(1,(d-train.lengths[i-1])/len)):0;return [{model,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,turn:Math.atan2(a.x-b.x,b.z-a.z)/(Math.PI/2)}];});
}
function reservation(active:readonly Shipment[],key:string,g:Good,direction:'from'|'to'){return active.reduce((sum,c)=>sum+(c[direction]===key&&c.good===g?c.amount:0),0);}
function freightTrain(w:World,plan:RailPlan,active:readonly Shipment[],busy:ReadonlySet<string>,preferProject=false,stationKey?:string):Train|null{
 const terminals=plan.stations.filter(s=>s.lot.kind==='freight-terminal');if(!terminals.length)return null;
 const state=w.market??initialMarket(),city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),nodes=marketProfile(city).nodes.filter(n=>!n.recipe.warehouse);
 const groups=new Map(nodes.map(n=>[n.key,accessRoadKeys(city,n.lot).flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];})]));
 const localDemand=(s:Station,g:Good,near:boolean)=>nodes.reduce((sum,n)=>{
  if((near&&dist(s.lot,n.lot)>8)||!groups.get(n.key)?.some(id=>s.roadGroups.includes(id)))return sum;
  return sum+Math.max(0,inputTarget(n.lot.kind,g)-nodeStock(state,n.key,n.lot.kind).input[g]-reservation(active,n.key,g,'to'));
 },0);
 let best:Train|null=null,bestAmount=0,projectBest:Train|null=null,projectAmount=0;
 for(const from of terminals)for(const to of terminals){if(from===to||stationKey&&from.key!==stationKey&&to.key!==stationKey)continue;const shared=from.roadGroups.some(id=>to.roadGroups.includes(id));if(shared&&dist(from.lot,to.lot)<10)continue;const route=railRoute(plan.network,from,to);if(!route)continue;const component=plan.network.tracks.get(cellKey(route[0]))!.component;if(route.some(c=>busy.has(cellKey(c))))continue;
  const origin=nodeStock(state,from.key,from.lot.kind).output,dest=nodeStock(state,to.key,to.lot.kind).output;
  for(const good of GOODS){const room=inputTarget(to.lot.kind,good)-dest[good]-reservation(active,to.key,good,'to'),need=localDemand(to,good,shared)-dest[good]-reservation(active,to.key,good,'to'),available=origin[good]-reservation(active,from.key,good,'from')-Math.min(12,localDemand(from,good,true));const amount=Math.min(120,room,need,available);
   if(amount<3||amount<=bestAmount)continue;bestAmount=amount;best=makeTrain(from,to,route,component,0,{from:from.key,to:to.key,fromKind:from.lot.kind,toKind:to.lot.kind,good,amount});
  }
 }
 // Regional train cargo uses the same shipment accounting as road freight.
 if(!chapterCareer(w)||chapterIndex(w)>=2)for(const terminal of terminals)for(const gateway of plan.network.gateways){if(stationKey&&terminal.key!==stationKey)continue;
  const route=railRoute(plan.network,terminal,gateway);if(!route||route.some(c=>busy.has(cellKey(c))))continue;
  const component=plan.network.tracks.get(cellKey(route[0]))!.component,inv=nodeStock(state,terminal.key,terminal.lot.kind).output;
  for(const good of GOODS){
   const demand=localDemand(terminal,good,false),incoming=reservation(active,terminal.key,good,'to'),outgoing=reservation(active,terminal.key,good,'from');
   const localOutput=nodes.reduce((sum,n)=>sum+(n.recipe.output[good]>0&&groups.get(n.key)?.some(id=>terminal.roadGroups.includes(id))?Math.max(0,nodeStock(state,n.key,n.lot.kind).output[good]-reservation(active,n.key,good,'from')):0),0);
   const imports=Math.min(120,inputTarget(terminal.lot.kind,good)-inv[good]-incoming,demand-inv[good]-incoming-localOutput);
   if(imports>=3&&imports>bestAmount){bestAmount=imports;best=makeTrain(gateway,terminal,[...route].reverse(),component,0,{from:null,to:terminal.key,fromKind:null,toKind:terminal.lot.kind,good,amount:imports});}
   const project=w.projects?.active,remaining=project&&!w.projects?.paused?projectRemaining(w,project,good)-active.filter(a=>a.projectId===project&&a.good===good).reduce((n,a)=>n+a.amount,0):0;
   if(project&&!w.projects?.paused&&remaining<=0&&projectRemaining(w,project,good)>0)continue;
   const localProducer=nodes.some(n=>n.recipe.output[good]>0&&groups.get(n.key)?.some(id=>terminal.roadGroups.includes(id)));
   if(!localProducer)continue;
   const surplus=Math.max(0,inv[good]-outgoing-Math.min(demand,120)),amount=Math.min(120,surplus,remaining>0?remaining:Infinity);
   if(project&&remaining>0&&amount>=Math.min(3,remaining)&&amount>projectAmount){projectAmount=amount;projectBest=makeTrain(terminal,gateway,route,component,0,{from:terminal.key,to:null,fromKind:terminal.lot.kind,toKind:null,good,amount,projectId:project});}
   else if(remaining<=0&&amount>=24&&amount>bestAmount){bestAmount=amount;best=makeTrain(terminal,gateway,route,component,0,{from:terminal.key,to:null,fromKind:terminal.lot.kind,toKind:null,good,amount});}
  }
 }
 return preferProject?projectBest??best:best??projectBest;
}
export class DistrictRail{
 private trains:Train[]=[];private last:number|null=null;private clock=0;private turn=0;private riders=0;private goods=0;private completed=0;private eligible=false;private directions=new Map<string,boolean>();private lineCursor=0;private freightTurn=0;private gates=new Set<string>();
 get closedCrossings():ReadonlySet<string>{return this.gates;}
 get activeShipments():readonly Shipment[]{return this.trains.flatMap(t=>t.cargo?[t.cargo]:[]);}
 get active(){return this.eligible||this.trains.length>0;}
 get stats():RailStats{return {active:this.trains.length,riders:this.riders,goods:this.goods,completed:this.completed,stationKeys:[...new Set(this.trains.flatMap(t=>[t.from.key,t.to.key]))].sort()};}
 reset(){this.trains=[];this.last=null;this.clock=0;this.turn=0;this.riders=0;this.goods=0;this.completed=0;this.eligible=false;this.directions.clear();this.gates.clear();this.lineCursor=0;this.freightTurn=0;}
 advance(now:number,w:World,plan:RailPlan,enabled:boolean,paused:boolean,roadCargo:readonly Shipment[],arrive:(cargo:Shipment)=>boolean,roadOccupied:ReadonlySet<string>=new Set()):readonly RailPose[]{
  if(!enabled){this.reset();return [];}
  this.eligible=plan.lines.length>0||plan.stations.some(s=>s.lot.kind==='freight-terminal')&&(plan.stations.filter(s=>s.lot.kind==='freight-terminal').length>=2||plan.network.gateways.length>0);
  const actualNetwork=railNetwork(accessCity(w.city,w.zones),w.size),busy=new Set<string>(),operational=new Set(plan.stations.map(s=>s.key));
  const usable=(station:Station,endpoint:string)=>station.external?actualNetwork.gateways.some(s=>s.key===station.key&&s.tracks.includes(endpoint)):operational.has(station.key)&&actualNetwork.stations.some(s=>s.key===station.key&&s.tracks.includes(endpoint));
  this.trains=this.trains.filter(train=>{const first=cellKey(train.route[0]),last=cellKey(train.route[train.route.length-1]);
   if(!usable(train.from,first)||!usable(train.to,last)||!train.route.every((c,i)=>actualNetwork.tracks.has(cellKey(c))&&!busy.has(cellKey(c))&&actualNetwork.tracks.get(cellKey(c))!.cell.rail===(c as Lot).rail&&actualNetwork.tracks.get(cellKey(c))!.cell.platform===(c as Lot).platform&&(!i||actualNetwork.tracks.get(cellKey(train.route[i-1]))!.neighbors.includes(cellKey(c)))))return false;
   for(const c of train.route)busy.add(cellKey(c));return true;
  });
  const gatesBefore=this.gates;
  const tail=(t:Train)=>(t.models.length-1)*.59+.40;
  const gates=()=>{const result=new Set<string>();for(const t of this.trains)for(const c of t.crossings)if(t.progress>=c.distance-2.1&&t.progress-tail(t)<=c.distance+.65)result.add(c.key);return result;};
  if(paused){this.last=null;this.gates=gates();return this.trains.flatMap(poses);}
  const dt=this.last===null?0:Math.min(.25,Math.max(0,(now-this.last)/1000));this.last=now;this.clock+=dt;
  const remaining:Train[]=[];
  for(const t of this.trains){
   let target=t.progress+dt*(t.cargo?1.8:2.2);
   for(const c of t.crossings){const stop=c.distance-.85;if(t.progress<=stop+1e-8&&target>stop&&(!gatesBefore.has(c.key)||roadOccupied.has(c.key)))target=Math.min(target,stop);}
   t.progress=target;
   if(t.progress>=t.length+tail(t)){this.completed++;if(t.cargo){if(arrive(t.cargo))this.goods+=t.cargo.amount;}else this.riders+=t.riders;for(const c of t.route)busy.delete(cellKey(c));}else remaining.push(t);
  }
  this.trains=remaining;
  if(this.clock>=1.5){this.clock=0;const passenger=()=>{for(let i=0;i<plan.lines.length;i++){const line=plan.lines[this.lineCursor++%plan.lines.length];if(line.route.some(c=>busy.has(cellKey(c))))continue;const reverse=this.directions.get(line.key)??false;this.directions.set(line.key,!reverse);return makeTrain(reverse?line.to:line.from,reverse?line.from:line.to,reverse?[...line.route].reverse():line.route,line.component,line.riders);}return null;};
   const freight=()=>freightTrain(w,plan,[...roadCargo,...this.activeShipments],busy,this.freightTurn++%3===0);
   const train=this.turn++%2===0?freight()??passenger():passenger()??freight();if(train)this.trains.push(train);
  }
  this.gates=gates();
  return this.trains.flatMap(poses);
 }
}
