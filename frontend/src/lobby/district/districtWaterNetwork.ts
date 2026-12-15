import {accessRoadKeys,cellKey,NEIGHBORS,networkCity,isWaterBuilding,isWaterDecoration,isShoreBuilding,validCell} from './districtModel';
import type {Cell,City,Lot} from './districtModel';
import {cellTerrain,landscapeKey,terrainHeight,WATER,worldSize} from './districtTerrain';
import type {Landscape} from './districtTerrain';
import {trafficGraph} from './districtTraffic';

export const waterDistance=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const keyCell=(key:string):Cell=>{const [x,z]=key.split(':').map(Number);return {x,z};};
// A vessel's center and a conservative quarter-tile clearance must be wet.
export const navigable=(land:Landscape,c:Cell)=>validCell(c,worldSize(land))&&[[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25]].every(([x,z])=>terrainHeight(land,c.x+x,c.z+z)<WATER-.025);
export type WaterOutlet={id:string;cell:Cell;direction:Cell;cells:readonly Cell[]};
const outletCache=new Map<string,WaterOutlet[]>();
// Discover continuous navigable openings even before the first harbor exists.
export function regionalWaterOutlets(land:Landscape):readonly WaterOutlet[]{
 const key=landscapeKey(land),cached=outletCache.get(key);if(cached)return cached;
 const size=worldSize(land),outlets:WaterOutlet[]=[];
 const sides=[{id:'north',direction:{x:0,z:-1},cell:(i:number)=>({x:i,z:0})},{id:'south',direction:{x:0,z:1},cell:(i:number)=>({x:i,z:size-1})},{id:'west',direction:{x:-1,z:0},cell:(i:number)=>({x:0,z:i})},{id:'east',direction:{x:1,z:0},cell:(i:number)=>({x:size-1,z:i})}];
 for(const side of sides){let run:Cell[]=[];const flush=()=>{if(run.length){const cell=run[Math.floor(run.length/2)];outlets.push({id:side.id+':'+cellKey(cell),cell,direction:side.direction,cells:run});run=[];}};
  for(let i=0;i<size;i++){const c=side.cell(i),inside={x:c.x-side.direction.x,z:c.z-side.direction.z};if(navigable(land,c)&&navigable(land,inside)&&terrainHeight(land,(c.x+inside.x)/2,(c.z+inside.z)/2)<WATER-.025)run.push(c);else flush();}flush();
 }
 if(outletCache.size>=4)outletCache.clear();outletCache.set(key,outlets);return outlets;
}
// Preserve the requested orientation where possible. New recreational and
// passenger piers automatically find a different clear coast-facing approach.
export const adaptiveShore=(lot:Lot)=>lot.kind==='waterfront-pier'||lot.kind==='ferry-terminal';
export function shoreBerth(land:Landscape,lot:Lot,blocked?:(cell:Cell)=>boolean):Cell|null{
 const preferred=(3+lot.rotation)%4;
 const direction=(i:number):Cell|null=>{
  const d=NEIGHBORS[i];
  for(let distance=1;distance<=3;distance++){
   const c={x:lot.x+d.x*distance,z:lot.z+d.z*distance};
   if(!validCell(c,worldSize(land))||blocked?.(c))break;
   if(navigable(land,c))return c;
  }
  return null;
 };
 const direct=direction(preferred);if(direct||!adaptiveShore(lot))return direct;
 const candidates=NEIGHBORS.flatMap((_,i)=>{if(i===preferred)return [];const c=direction(i);return c?[c]:[];});
 return candidates.sort((a,b)=>waterDistance(lot,a)-waterDistance(lot,b))[0]??null;
}
export function waterSite(land:Landscape,lot:Lot,blocked?:(cell:Cell)=>boolean):boolean{
 if(isWaterDecoration(lot.kind))return navigable(land,lot);
 if(!isShoreBuilding(lot.kind))return false;
 const t=cellTerrain(land,lot);return !t.wet&&t.slope<=.48&&!!shoreBerth(land,lot,adaptiveShore(lot)?blocked:undefined);
}
export type WaterPort={lot:Lot;key:string;berth:Cell;component:number;roadGroups:number[]};
type Tile={cell:Cell;neighbors:string[];component:number};
export type WaterNetwork={tiles:Map<string,Tile>;ports:WaterPort[];gateways:Map<number,Cell[]>;routes:Map<string,readonly Cell[]|null>};
const cached=new WeakMap<City,Map<string,WaterNetwork>>();
const terrainCache=new Map<string,Map<string,Cell>>();
// Water connectivity changes only with terrain or occupied water cells.
// Residential growth on dry land must not rebuild the entire navigation graph.
const waterTopology=new Map<string,{blocked:string;tiles:WaterNetwork['tiles'];gateways:WaterNetwork['gateways'];routes:WaterNetwork['routes']}>();
function waterCells(land:Landscape){
 const key=landscapeKey(land),old=terrainCache.get(key);if(old)return old;
 const cells=new Map<string,Cell>(),size=worldSize(land);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){const c={x,z};if(navigable(land,c))cells.set(cellKey(c),c);}
 if(terrainCache.size>=3)terrainCache.clear();terrainCache.set(key,cells);return cells;
}
export function rememberWaterNetwork(city:City,land:Landscape,network:WaterNetwork){
 const key=landscapeKey(land);let byLand=cached.get(city);if(!byLand){byLand=new Map();cached.set(city,byLand);}byLand.set(key,network);
}
export function waterNetwork(city:City,land:Landscape):WaterNetwork{
 const key=landscapeKey(land);let byLand=cached.get(city);if(!byLand){byLand=new Map();cached.set(city,byLand);}
 const old=byLand.get(key);if(old)return old;
 let tiles=new Map<string,Tile>(),gateways=new Map<number,Cell[]>(),routes=new Map<string,readonly Cell[]|null>();const ports:WaterPort[]=[];
 const result={tiles,ports,gateways,routes};byLand.set(key,result);
 if(!city.some(l=>isWaterBuilding(l.kind)))return result;
 // Low road bridges and floating structures are physical obstructions;
 // elevated bridge decks do not obstruct the navigable water surface.
 const size=worldSize(land),occupied=new Set(networkCity(city,land.size??size).filter(l=>!l.level).map(cellKey));
 const cells=waterCells(land),blocked=[...occupied].filter(k=>cells.has(k)).sort().join('|'),prior=waterTopology.get(key);
 if(prior?.blocked===blocked){tiles=prior.tiles;gateways=prior.gateways;routes=prior.routes;}
 else{
 for(const [k,c] of cells)if(!occupied.has(k))tiles.set(k,{cell:c,neighbors:[],component:-1});
 for(const t of tiles.values())t.neighbors=NEIGHBORS.flatMap(d=>{const c={x:t.cell.x+d.x,z:t.cell.z+d.z};return tiles.has(cellKey(c))&&terrainHeight(land,t.cell.x+d.x*.5,t.cell.z+d.z*.5)<WATER-.025?[cellKey(c)]:[];});
 let component=0;
 for(const [k,t] of tiles){if(t.component>=0)continue;const queue=[k];t.component=component;for(let i=0;i<queue.length;i++){const node=tiles.get(queue[i])!,c=node.cell;if(c.x===0||c.z===0||c.x===size-1||c.z===size-1){const edge=gateways.get(component)??[];edge.push(c);gateways.set(component,edge);}for(const n of node.neighbors){const next=tiles.get(n)!;if(next.component<0){next.component=component;queue.push(n);}}}component++;}
 if(waterTopology.size>=3&&!waterTopology.has(key))waterTopology.clear();waterTopology.set(key,{blocked,tiles,gateways,routes});
 }
 result.tiles=tiles;result.gateways=gateways;result.routes=routes;
 const roads=trafficGraph(networkCity(city,land.size??size)),berths=new Set<string>();
 for(const lot of city){if(!isShoreBuilding(lot.kind)||lot.kind==='waterfront-park')continue;const berth=shoreBerth(land,lot,c=>occupied.has(cellKey(c))),tile=berth&&tiles.get(cellKey(berth));if(!berth||!tile||berths.has(cellKey(berth)))continue;
  const distance=waterDistance(lot,berth),d={x:(berth.x-lot.x)/distance,z:(berth.z-lot.z)/distance};
  if(Array.from({length:distance},(_,i)=>({x:lot.x+d.x*(i+1),z:lot.z+d.z*(i+1)})).some(c=>occupied.has(cellKey(c))))continue;
  const roadGroups=[...new Set(accessRoadKeys(city,lot).flatMap(k=>{const r=roads.roads.get(k);return r?[r.component]:[];}))];
  berths.add(cellKey(berth));ports.push({lot,key:cellKey(lot),berth,component:tile.component,roadGroups});
 }
 return result;
}
export function waterRoute(n:WaterNetwork,from:Cell,to:Cell):readonly Cell[]|null{
 const a=cellKey(from),b=cellKey(to),cacheKey=a+'>'+b;if(n.routes.has(cacheKey))return n.routes.get(cacheKey)!;
 const first=n.tiles.get(a),last=n.tiles.get(b);if(a===b||!first||!last||first.component!==last.component)return null;
 const queue=[a],parents=new Map<string,string>([[a,a]]);
 for(let i=0;i<queue.length&&!parents.has(b);i++)for(const q of n.tiles.get(queue[i])!.neighbors)if(!parents.has(q)){parents.set(q,queue[i]);queue.push(q);}
 let result:Cell[]|null=null;if(parents.has(b)){const p=[b];while(p[p.length-1]!==a)p.push(parents.get(p[p.length-1])!);result=p.reverse().map(keyCell);}
 if(n.routes.size>=512)n.routes.clear();n.routes.set(cacheKey,result);return result;
}
const regionalRoutes=new WeakMap<WaterNetwork['tiles'],Map<string,readonly Cell[]|null>>();
export function regionalWaterRoute(n:WaterNetwork,p:WaterPort):readonly Cell[]|null{
 let cache=regionalRoutes.get(n.tiles);if(!cache){cache=new Map();regionalRoutes.set(n.tiles,cache);}
 const key=cellKey(p.berth);if(cache.has(key))return cache.get(key)!;
 const gateways=n.gateways.get(p.component);if(!gateways?.length){cache.set(key,null);return null;}
 let best:readonly Cell[]|null=null;
 for(const c of [...gateways].sort((a,b)=>waterDistance(a,p.berth)-waterDistance(b,p.berth)).slice(0,8)){const route=waterRoute(n,p.berth,c);if(route&&(!best||route.length<best.length))best=route;}
 cache.set(key,best);return best;
}
