import {freightContext as indexedFreightContext} from './districtFreightIndex';
import {waterCargoCapacity,transportFeederTarget,exportSurplus,waterAgentBudget} from './districtScaling';
import {accessCity,accessRoadKeys,cellKey,networkCity,isShoreBuilding} from './districtModel';
import type {Cell,Lot} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,nodeStock,inputTarget,initialMarket,stock} from './districtMarket';
import type {Good,Shipment,Stock} from './districtMarket';
import {trafficGraph} from './districtTraffic';
import {chapterCareer,chapterReached} from './districtChapters';
import {projectRemaining} from './districtProjects';
import type {PopulationReport,CommutePair} from './districtPopulation';
import {waterNetwork,waterRoute,regionalWaterRoute,waterDistance,shoreBerth} from './districtWaterNetwork';
import type {WaterNetwork,WaterPort} from './districtWaterNetwork';

type Context=Pick<Metrics,'population'|'utilities'>;
const regionalAllowed=(w:World)=>!chapterCareer(w)||chapterReached(w,4,2);
export function operatingWater(w:World,m:Context){
 const city=accessCity(w.city,w.zones),network=waterNetwork(city,w),ports=network.ports.filter(p=>p.roadGroups.length>0&&(p.lot.kind==='waterfront-pier'||(m.population.staffing.get(p.key)??0)>=.25&&(m.utilities.lots.get(p.key)?.power??0)>=.35));
 return {network,ports};
}
type FerryLine={key:string;from:WaterPort;to:WaterPort;route:readonly Cell[];riders:number};
export function waterPlan(w:World,m:Context,population:PopulationReport=m.population){
 const {network,ports}=operatingWater(w,m),ferries=ports.filter(p=>p.lot.kind==='ferry-terminal');
 if(ferries.length<2)return {network,ports,lines:[] as FerryLine[],roadPopulation:population};
 const graph=trafficGraph(networkCity(accessCity(w.city,w.zones),w.size));
 const nearbyCache=new Map<string,WaterPort[]>(),byKey=new Map(ferries.map(p=>[p.key,p]));
 const nearby=(stop:CommutePair['home'])=>{const key=cellKey(stop.lot),old=nearbyCache.get(key);if(old)return old;const groups=new Set(stop.roads.flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];}));const result=ferries.filter(p=>waterDistance(p.lot,stop.lot)<=8&&p.roadGroups.some(id=>groups.has(id))).sort((a,b)=>waterDistance(a.lot,stop.lot)-waterDistance(b.lot,stop.lot)||a.key.localeCompare(b.key)).slice(0,4);nearbyCache.set(key,result);return result;};
 const candidates=new Map<string,{line:FerryLine;assigned:Map<CommutePair,number>}>();
 for(const pair of [...population.commutes].sort((a,b)=>Number(!!b.ferry)-Number(!!a.ferry))){
  if(pair.rail||!pair.ferry&&waterDistance(pair.home.lot,pair.work.lot)<4)continue;let matched=false;
  const origins=pair.ferry?[byKey.get(pair.ferry.from)].filter((p):p is WaterPort=>!!p):nearby(pair.home),destinations=pair.ferry?[byKey.get(pair.ferry.to)].filter((p):p is WaterPort=>!!p):nearby(pair.work);
  for(const a of origins){if(matched)break;for(const b of destinations){
   if(a.key===b.key)continue;const route=waterRoute(network,a.berth,b.berth);if(!route)continue;
   const key=[a.key,b.key].sort().join('>');let c=candidates.get(key);if(!c){c={line:{key,from:a,to:b,route,riders:0},assigned:new Map()};candidates.set(key,c);}
   const riders=Math.min(pair.workers,pair.ferry?pair.workers:Math.max(1,Math.floor(pair.workers*.5)),24-c.line.riders);if(riders<=0)continue;
   c.line.riders+=riders;c.assigned.set(pair,riders);matched=true;break;
  }}
 }
 const lines:FerryLine[]=[],served=new Map<CommutePair,number>();
 // Remote assignments are never silently dropped; one ferry can serve each
 // eligible pair. The visual fleet remains bounded separately.
 for(const c of [...candidates.values()].sort((a,b)=>b.line.riders-a.line.riders||a.line.key.localeCompare(b.line.key))){lines.push(c.line);for(const [pair,count] of c.assigned)served.set(pair,count);}
 const covered=new Set(lines.map(l=>l.from.component));
 for(const a of ferries)for(const b of ferries){if(a.key>=b.key||covered.has(a.component))continue;const route=waterRoute(network,a.berth,b.berth);if(!route)continue;covered.add(a.component);lines.push({key:a.key+'>'+b.key,from:a,to:b,route,riders:0});}
 let weight=0,diverted=0;
 const commutes=population.commutes.flatMap(pair=>{const taken=served.get(pair)??0,workers=pair.workers-taken;diverted+=taken;if(!workers)return [];weight+=workers;return [{...pair,workers,weight}];});
 const roadPopulation:PopulationReport=diverted?{...population,commutes,commuteWeight:weight,commutingWorkers:Math.max(0,population.commutingWorkers-diverted)}:population;
 return {network,ports,lines,roadPopulation};
}
export type WaterPlan=ReturnType<typeof waterPlan>;
export function waterRegionalGroups(w:World,m:Context):Set<number>{
 const groups=new Set<number>();if(!regionalAllowed(w)||!w.city.some(l=>l.kind==='cargo-harbor'))return groups;
 const {network,ports}=operatingWater(w,m);for(const p of ports)if(p.lot.kind==='cargo-harbor'&&regionalWaterRoute(network,p))for(const id of p.roadGroups)groups.add(id);return groups;
}
function freightContext(w:World,active:readonly Shipment[]){
 const indexed=indexedFreightContext(w,active),project=w.projects?.active;
 return {...indexed,project,projectNeed:(g:Good)=>project&&!w.projects?.paused?Math.max(0,projectRemaining(w,project,g)-indexed.reservations.project(project,g)):0};
}
export function waterFeederTargets(w:World,m:Context,active:readonly Shipment[]):Map<string,Stock>{
 const result=new Map<string,Stock>();if(!w.city.some(l=>l.kind==='cargo-harbor'))return result;
 const {network,ports}=operatingWater(w,m),harbors=ports.filter(p=>p.lot.kind==='cargo-harbor'),f=freightContext(w,active);
 for(const a of harbors){const targets=stock(),external=regionalAllowed(w)&&!!regionalWaterRoute(network,a);
  for(const b of harbors){if(a===b)continue;const route=waterRoute(network,a.berth,b.berth);if(!route)continue;const shared=a.roadGroups.some(id=>b.roadGroups.includes(id));if(shared&&waterDistance(a.lot,b.lot)<12)continue;
   for(const g of GOODS)targets[g]=Math.min(inputTarget(a.lot.kind,g,w.population),targets[g]+Math.min(waterCargoCapacity(route.length,inputTarget(b.lot.kind,g,w.population),w.population),Math.max(0,f.demand(b,g,shared)-f.inventory(b)[g]-f.reservations.amount(b.key,g,'to'))));
  }
  if(external)for(const g of GOODS)if(f.producer(a,g))targets[g]=Math.max(targets[g],transportFeederTarget(inputTarget(a.lot.kind,g,w.population),f.demand(a,g),f.projectNeed(g),waterCargoCapacity(12,inputTarget(a.lot.kind,g,w.population),w.population)));
  if(GOODS.some(g=>targets[g]>=3))result.set(a.key,targets);
 }
 return result;
}
export function waterFreightSupply(w:World,m:Context):Map<number,Stock>{
 const result=new Map<number,Stock>();if(!w.city.some(l=>l.kind==='cargo-harbor'))return result;
 const {network,ports}=operatingWater(w,m),harbors=ports.filter(p=>p.lot.kind==='cargo-harbor'),f=freightContext(w,[]);
 for(const a of harbors){const groups=new Set<number>();for(const b of harbors){if(a===b||!waterRoute(network,a.berth,b.berth))continue;for(const id of b.roadGroups)if(!a.roadGroups.includes(id))groups.add(id);}
  for(const id of groups){let s=result.get(id);if(!s){s=stock();result.set(id,s);}for(const g of GOODS)s[g]+=Math.max(0,f.inventory(a)[g]-12)*.5/groups.size;}
 }
 return result;
}
type WaterDispatchLink={to:WaterPort;route:readonly Cell[];shared:boolean};
export type WaterDispatch={local:Map<string,WaterDispatchLink[]>;regional:Map<string,readonly Cell[]>};
const dispatchCache=new WeakMap<WaterNetwork,{key:string;dispatch:WaterDispatch}>();
const dispatchKey=(plan:WaterPlan)=>plan.ports.filter(p=>p.lot.kind==='cargo-harbor').map(p=>p.key).join('|');
export function prepareWaterDispatch(plan:WaterPlan):WaterDispatch{
 const key=dispatchKey(plan),old=dispatchCache.get(plan.network);if(old?.key===key)return old.dispatch;
 const harbors=plan.ports.filter(p=>p.lot.kind==='cargo-harbor'),local=new Map<string,WaterDispatchLink[]>(),regional=new Map<string,readonly Cell[]>();
 for(const a of harbors){const links:WaterDispatchLink[]=[];
  for(const b of harbors){if(a===b)continue;const shared=a.roadGroups.some(id=>b.roadGroups.includes(id));if(shared&&waterDistance(a.lot,b.lot)<12)continue;const route=waterRoute(plan.network,a.berth,b.berth);if(route)links.push({to:b,route,shared});}
  local.set(a.key,links);const route=regionalWaterRoute(plan.network,a);if(route)regional.set(a.key,route);
 }
 const result={local,regional};dispatchCache.set(plan.network,{key,dispatch:result});return result;
}
export function rememberWaterDispatch(plan:WaterPlan,dispatch:WaterDispatch){dispatchCache.set(plan.network,{key:dispatchKey(plan),dispatch});}
type CargoOrder={from:WaterPort;to?:WaterPort;route:readonly Cell[];shipment:Shipment;regional:boolean};
function cargoOrder(w:World,plan:WaterPlan,active:readonly Shipment[],allow:(a:WaterPort,b:WaterPort|undefined,route:readonly Cell[])=>boolean=()=>true,preferProject=false,origin?:string,destination?:string,probe?:(a:WaterPort,b:WaterPort|undefined)=>void):CargoOrder|null{
 const harbors=plan.ports.filter(p=>p.lot.kind==='cargo-harbor');if(!harbors.length)return null;
 const f=freightContext(w,active),dispatch=prepareWaterDispatch(plan);let best:CargoOrder|null=null,projectBest:CargoOrder|null=null;
 const offer=(a:WaterPort,b:WaterPort|undefined,route:readonly Cell[],shipment:Shipment,regional:boolean)=>{if(shipment.amount<=0)return;if(probe){probe(a,b);return;}const o={from:a,to:b,route,shipment,regional};if(shipment.projectId){if(!projectBest||shipment.amount>projectBest.shipment.amount)projectBest=o;}else if(!best||shipment.amount>best.shipment.amount)best=o;};
 for(const a of harbors){if(origin&&a.key!==origin)continue;const inv=f.inventory(a);
  for(const {to:b,route,shared} of dispatch.local.get(a.key)??[]){if(destination&&b.key!==destination||!allow(a,b,route))continue;const target=f.inventory(b);
   for(const g of GOODS){const incoming=f.reservations.amount(b.key,g,'to'),amount=Math.min(waterCargoCapacity(route.length,Math.min(inputTarget(a.lot.kind,g,w.population),inputTarget(b.lot.kind,g,w.population)),w.population),inputTarget(b.lot.kind,g,w.population)-target[g]-incoming,f.demand(b,g,shared)-target[g]-incoming,inv[g]-f.reservations.amount(a.key,g,'from')-Math.min(16,f.demand(a,g,true)));
    if(amount>=3)offer(a,b,route,{from:a.key,to:b.key,fromKind:a.lot.kind,toKind:b.lot.kind,good:g,amount},false);}
  }
  if(destination||origin||!regionalAllowed(w))continue;const route=dispatch.regional.get(a.key);if(!route||!allow(a,undefined,route))continue;
  for(const g of GOODS){const incoming=f.reservations.amount(a.key,g,'to'),outgoing=f.reservations.amount(a.key,g,'from'),need=f.demand(a,g),harborCapacity=inputTarget(a.lot.kind,g,w.population),load=waterCargoCapacity(route.length,harborCapacity,w.population),amount=Math.min(load,harborCapacity-inv[g]-incoming,need-inv[g]-incoming-f.supply(a,g));
   if(amount>=3)offer(a,undefined,route,{from:null,to:a.key,fromKind:null,toKind:a.lot.kind,good:g,amount},true);
   if(!f.producer(a,g))continue;const remaining=f.projectNeed(g),surplus=exportSurplus(inv[g],outgoing,need,harborCapacity);
   if(f.project&&remaining>0&&surplus>=Math.min(3,remaining))offer(a,undefined,route,{from:a.key,to:null,fromKind:a.lot.kind,toKind:null,good:g,amount:Math.min(load,surplus,remaining),projectId:f.project},true);
   else if(remaining<=0&&surplus>=24&&!(f.project&&!w.projects?.paused&&projectRemaining(w,f.project,g)>0))offer(a,undefined,route,{from:a.key,to:null,fromKind:a.lot.kind,toKind:null,good:g,amount:Math.min(load,surplus)},true);
  }
 }
 return preferProject?projectBest??best:best??projectBest;
}
export type WaterStatus={key:string;lot:Lot;road:boolean;staff:number;power:number;water:boolean;external:boolean;destinations:number;status:'water'|'road'|'staff'|'power'|'destination'|'no-cargo'|'ready'|'local'|'fishing'|'leisure';riders:number;stock:number};
export function waterDiagnostics(w:World,m:Context,plan:WaterPlan):WaterStatus[]{
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),online=new Set(plan.ports.map(p=>p.key)),state=w.market??initialMarket();
 const ready=new Set<string>();cargoOrder(w,plan,[],()=>true,false,undefined,undefined,(a,b)=>{ready.add(a.key);if(b)ready.add(b.key);});
 return city.filter(l=>isShoreBuilding(l.kind)&&l.kind!=='waterfront-park').map(lot=>{
  const key=cellKey(lot),p=plan.network.ports.find(p=>p.key===key),road=accessRoadKeys(city,lot).some(k=>graph.roads.has(k)),staff=m.population.staffing.get(key)??0,power=m.utilities.lots.get(key)?.power??0;
  const water=!!p,external=!!p&&lot.kind==='cargo-harbor'&&regionalAllowed(w)&&!!regionalWaterRoute(plan.network,p);
  const destinations=p?plan.ports.filter(q=>q.key!==key&&q.lot.kind===lot.kind&&!!waterRoute(plan.network,p.berth,q.berth)).length:0;
  const riders=plan.lines.filter(l=>l.from.key===key||l.to.key===key).reduce((n,l)=>n+l.riders,0),inventory=lot.kind==='cargo-harbor'?GOODS.reduce((n,g)=>n+nodeStock(state,key,lot.kind).output[g],0):0;
  const status:WaterStatus['status']=!water?'water':!road?'road':lot.kind==='waterfront-pier'?'leisure':staff<.25?'staff':power<.35?'power':lot.kind==='fish-farm'?'fishing':lot.kind==='ferry-terminal'?(destinations?'ready':'destination'):!destinations&&!external?'local':online.has(key)&&ready.has(key)?'ready':'no-cargo';
  return {key,lot,road,staff,power,water,external,destinations,status,riders,stock:inventory};
 });
}
export const waterStatusText=(status:WaterStatus['status'],language:'en'|'de')=>({water:['No navigable berth · rotate toward open water; remove obstructions','Kein schiffbarer Liegeplatz · zum Wasser drehen, Hindernisse entfernen'],road:['No road access','Keine Straßenanbindung'],staff:['Needs 25% staffing','Mindestens 25 % Personal nötig'],power:['Needs 35% power','Mindestens 35 % Strom nötig'],destination:['No second operating landing on this waterway','Kein zweiter betriebsbereiter Anleger an diesem Gewässer'],'no-cargo':['Waiting for real cargo demand or stock','Wartet auf Warenbedarf oder Lagerbestände'],ready:['Ready for service','Betriebsbereit'],local:['Landlocked water · add another harbor for local trade','Binnengewässer · weiteren Hafen für lokalen Handel bauen'],fishing:['Aquaculture active · fishing boats make local trips','Fischzucht aktiv · Fischerboote fahren lokal'],leisure:['Leisure boats make local trips','Freizeitboote fahren lokal']}[status][language==='de'?1:0]);
type WaterModel='ship-cargo-c'|'ship-ocean-liner-small'|'boat-fishing-small'|'boat-sail-a';
export type WaterPose=Cell&{model:WaterModel;turn:number;rock:number};
export type WaterStats={active:number;riders:number;goods:number;completed:number;dockedKeys:readonly string[];portKeys:readonly string[]};
export const initialWaterStats=():WaterStats=>({active:0,riders:0,goods:0,completed:0,dockedKeys:[],portKeys:[]});
type Endpoint={key:string;cell:Cell;port?:WaterPort};
type Boat={key:string;model:WaterModel;from:Endpoint;to:Endpoint;route:readonly Cell[];progress:number;speed:number;dwell:number;turn:number;moving:boolean;cargo?:Shipment;regional:boolean;riders:number;returning:boolean};
const endpoint=(p:WaterPort):Endpoint=>({key:p.key,cell:p.berth,port:p});
const heading=(a:Cell,b:Cell)=>Math.atan2(a.x-b.x,b.z-a.z)/(Math.PI/2);
function position(b:Boat):Cell{const i=Math.min(b.route.length-2,Math.max(0,Math.floor(b.progress))),t=Math.max(0,Math.min(1,b.progress-i)),a=b.route[i],c=b.route[i+1];return {x:a.x+(c.x-a.x)*t,z:a.z+(c.z-a.z)*t};}
function createBoat(key:string,model:WaterModel,from:Endpoint,to:Endpoint,route:readonly Cell[],riders=0,cargo?:Shipment,regional=false):Boat{
 return {key,model,from,to,route,progress:0,speed:0,dwell:regional?0:3,turn:heading(route[0],route[1]),moving:false,cargo,regional,riders,returning:false};
}
const excursions=new WeakMap<WaterNetwork['tiles'],Map<string,readonly Cell[]|null>>();
function excursion(n:WaterNetwork,p:WaterPort):readonly Cell[]|null{
 let cache=excursions.get(n.tiles);if(!cache){cache=new Map();excursions.set(n.tiles,cache);}
 const key=cellKey(p.berth);if(cache.has(key))return cache.get(key)!;
 const candidates=[...n.tiles.values()].filter(t=>t.component===p.component&&waterDistance(t.cell,p.berth)>=3&&waterDistance(t.cell,p.berth)<=9).sort((a,b)=>waterDistance(b.cell,p.berth)-waterDistance(a.cell,p.berth)||cellKey(a.cell).localeCompare(cellKey(b.cell)));
 for(const c of candidates.slice(0,8)){const r=waterRoute(n,p.berth,c.cell);if(r&&r.length<=14){cache.set(key,r);return r;}}cache.set(key,null);return null;
}
export class DistrictWater{
 private boats:Boat[]=[];private last:number|null=null;private clock=0;private cursor=0;private turn=0;private goods=0;private riders=0;private completed=0;private eligible=false;private network:WaterNetwork|null=null;private reloadAt=new WeakMap<Boat,number>();private reloadCursor=0;
 get activeShipments():readonly Shipment[]{return this.boats.flatMap(b=>b.cargo?[b.cargo]:[]);}
 get active(){return this.eligible||this.boats.length>0;}
 get stats():WaterStats{return {active:this.boats.length,goods:this.goods,riders:this.riders,completed:this.completed,dockedKeys:[...new Set(this.boats.filter(b=>!b.moving).flatMap(b=>b.from.port?[b.from.key]:[]))].sort(),portKeys:[...new Set(this.boats.flatMap(b=>[b.from,b.to].flatMap(e=>e.port?[e.key]:[])))].sort()};}
 reset(){this.reloadAt=new WeakMap();this.reloadCursor=0;this.boats=[];this.last=null;this.clock=0;this.cursor=0;this.turn=0;this.goods=0;this.riders=0;this.completed=0;this.eligible=false;this.network=null;}
 advance(now:number,w:World,plan:WaterPlan,enabled:boolean,paused:boolean,otherCargo:readonly Shipment[],arrive:(cargo:Shipment)=>boolean):readonly WaterPose[]{
  if(!enabled){this.reset();return [];}
  this.eligible=plan.lines.length>0||plan.ports.some(p=>p.lot.kind==='cargo-harbor'||p.lot.kind==='fish-farm'||p.lot.kind==='waterfront-pier');
  const operational=new Map(plan.ports.map(p=>[p.key,p])),n=waterNetwork(accessCity(w.city,w.zones),w);
  const endpointValid=(e:Endpoint)=>!e.port||operational.has(e.key)&&n.ports.some(p=>p.key===e.key&&cellKey(p.berth)===cellKey(e.cell)&&p.lot.kind===e.port!.lot.kind);
  // Only immutable topology changes require a full path validation.
  if(this.network?.tiles!==n.tiles){this.boats=this.boats.filter(b=>endpointValid(b.from)&&endpointValid(b.to)&&b.route.every((c,i)=>n.tiles.has(cellKey(c))&&(!i||n.tiles.get(cellKey(c))!.neighbors.includes(cellKey(b.route[i-1])))));}
  this.network=n;
  this.boats=this.boats.filter(b=>endpointValid(b.from)&&endpointValid(b.to)&&(b.model!=='ship-ocean-liner-small'||plan.lines.some(l=>l.key===b.key)||b.moving));
  const poses=()=>this.boats.map(b=>({...position(b),model:b.model,turn:b.turn,rock:Math.sin(now/850+Number(b.from.cell.x))*.01}));
  if(paused){this.last=null;return poses();}
  const dt=this.last===null?0:Math.min(.25,Math.max(0,(now-this.last)/1000));this.last=now;this.clock+=dt;
  const occupied=(except?:Boat)=>new Set(this.boats.filter(b=>b!==except).flatMap(b=>b.moving?b.route.map(cellKey):[cellKey(b.from.cell)]));
  const routeClear=(route:readonly Cell[],except?:Boat)=>{const busy=occupied(except);return route.every(c=>!busy.has(cellKey(c)));};
  const turnTowards=(b:Boat,desired:number)=>{const delta=(((desired-b.turn+2)%4+4)%4)-2;b.turn+=Math.max(-dt*1.6,Math.min(dt*1.6,delta));};
  const keep:Boat[]=[];let settled=false;
  for(const b of this.boats){
   if(!b.moving){b.dwell=Math.max(0,b.dwell-dt);turnTowards(b,heading(b.route[0],b.route[1]));if(b.dwell===0&&routeClear(b.route,b)){if(b.model==='ship-ocean-liner-small')b.riders=plan.lines.find(l=>l.key===b.key)?.riders??0;b.moving=true;}else{keep.push(b);continue;}}
   const remaining=b.route.length-1-b.progress,max=b.model==='ship-cargo-c'?.92:b.model==='ship-ocean-liner-small'?1.25:.75,acc=.85;
   b.speed=Math.min(max,Math.sqrt(Math.max(0,2*acc*remaining)),b.speed+acc*dt);
   const step=Math.min(remaining,b.speed*dt);b.progress+=step;
   const i=Math.min(b.route.length-2,Math.floor(b.progress));turnTowards(b,heading(b.route[i],b.route[i+1]));
   if(remaining<=step+.008){
    b.progress=b.route.length-1;b.speed=0;this.completed++;
    const arrived=b.to;
    if(b.cargo&&(b.cargo.to===arrived.key||b.regional&&b.cargo.to===null&&!arrived.port)){if(arrive(b.cargo)){this.goods+=b.cargo.amount;settled=true;}b.cargo=undefined;}
    if(b.model==='ship-ocean-liner-small'){this.riders+=Math.min(b.riders,plan.lines.find(l=>l.key===b.key)?.riders??0);}
    if(b.regional&&!arrived.port)continue; // actual map-edge departure only
    const old=b.from;b.from=arrived;b.to=old;b.route=[...b.route].reverse();b.progress=0;b.moving=false;b.dwell=b.model==='ship-cargo-c'?4:b.model==='ship-ocean-liner-small'?3:2;
    b.returning=!b.returning;this.reloadAt.delete(b);
   }
   keep.push(b);
  }
  this.boats=keep;
  // Reload a persistent local freighter only from its actual berth, reserving
  // against trucks, trains and ships. Empty return legs produce no goods.
  if(!settled){const waiting=this.boats.filter(b=>b.model==='ship-cargo-c'&&!b.regional&&!b.moving&&!b.cargo&&b.from.port&&b.to.port);
   // Limit failed reload searches; waiting vessels retain their normal dwell.
   for(let i=0;i<waiting.length;i++){const b=waiting[(this.reloadCursor+i)%waiting.length];if(now<(this.reloadAt.get(b)??0))continue;
    this.reloadCursor=(this.reloadCursor+i+1)%waiting.length;this.reloadAt.set(b,now+750);
    const order=cargoOrder(w,plan,[...otherCargo,...this.activeShipments],()=>true,false,b.from.key,b.to.key);if(order)b.cargo=order.shipment;break;
   }
  }
  const fleetBudget=waterAgentBudget(plan.ports.length);
  if(this.clock>=Math.max(.8,1.8/Math.sqrt(Math.max(1,fleetBudget/12)))&&!settled&&this.boats.length<fleetBudget){this.clock=0;
   const occupiedAtDispatch=occupied(),clearAtDispatch=(route:readonly Cell[])=>route.every(c=>!occupiedAtDispatch.has(cellKey(c)));
   const reservedPorts=new Set(this.boats.flatMap(b=>[b.from,b.to].flatMap(e=>e.port?[e.key]:[]))),available=(a:WaterPort,b?:WaterPort)=>!reservedPorts.has(a.key)&&(!b||!reservedPorts.has(b.key));
   const ferry=()=>{for(let i=0;i<plan.lines.length;i++){const l=plan.lines[this.cursor++%plan.lines.length];if(!available(l.from,l.to)||!clearAtDispatch(l.route))continue;return createBoat(l.key,'ship-ocean-liner-small',endpoint(l.from),endpoint(l.to),l.route,l.riders);}return null;};
   const cargo=()=>{const order=cargoOrder(w,plan,[...otherCargo,...this.activeShipments],(a,b,route)=>available(a,b)&&clearAtDispatch(route),this.turn%3===0);if(!order)return null;
    if(order.regional){const edge=order.route[order.route.length-1];return createBoat('regional:'+order.from.key,'ship-cargo-c',{key:'edge:'+cellKey(edge),cell:edge},endpoint(order.from),[...order.route].reverse(),0,order.shipment,true);}
    return createBoat('cargo:'+order.from.key+'>'+order.to!.key,'ship-cargo-c',endpoint(order.from),endpoint(order.to!),order.route,0,order.shipment);
   };
   const leisure=()=>{for(const p of plan.ports){if((p.lot.kind!=='fish-farm'&&p.lot.kind!=='waterfront-pier')||!available(p))continue;const route=excursion(n,p);if(!route||!clearAtDispatch(route))continue;const c=route[route.length-1];return createBoat('leisure:'+p.key,p.lot.kind==='fish-farm'?'boat-fishing-small':'boat-sail-a',endpoint(p),{key:'water:'+cellKey(c),cell:c},route);}return null;};
   const choices=[cargo,ferry,leisure],start=this.turn++%choices.length;for(let i=0;i<choices.length;i++){const b=choices[(start+i)%choices.length]();if(b){this.boats.push(b);break;}}
  }
  return poses();
 }
}
