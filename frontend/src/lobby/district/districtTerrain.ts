import {cameraBasis,validCell,roadElevation} from './districtModel';
import type {Cell,RoadDirection} from './districtModel';
export const PARCEL=12,PARCEL_SIDE=5,WORLD_SIZE=PARCEL*PARCEL_SIDE,START_PARCEL=12;
export const WATER=.12,BRIDGE=.27;
export const DENSE_WORLD_SIZE=WORLD_SIZE*2;
// A separate size versions the heightfield: old saved cities keep their exact terrain.
export const OPEN_WORLD_SIZE=WORLD_SIZE*3;
export const BANK_GRADE=.14,WATER_DEPTH=.42;
const BANK_HEIGHT=.28;
export type Landscape={seed:number;legacySize:number;size?:number};
export const worldSize=(l:Landscape)=>l.size===OPEN_WORLD_SIZE?OPEN_WORLD_SIZE:l.size===DENSE_WORLD_SIZE?DENSE_WORLD_SIZE:WORLD_SIZE;
export const heightDensity=(l:Landscape)=>worldSize(l)===OPEN_WORLD_SIZE?1:worldSize(l)/WORLD_SIZE;
export const parcelSize=(l:Landscape)=>worldSize(l)/PARCEL_SIDE;
export const landscapeKey=(l:Landscape)=>l.seed+':'+l.legacySize+':'+worldSize(l);
export const parcelOf=(c:Cell,size=PARCEL)=>Math.floor(c.z/size)*PARCEL_SIDE+Math.floor(c.x/size);
export const parcelCenter=(id:number,size=PARCEL):Cell=>({x:(id%PARCEL_SIDE)*size+size/2-.5,z:Math.floor(id/PARCEL_SIDE)*size+size/2-.5});
export const validParcel=(id:number)=>Number.isInteger(id)&&id>=0&&id<PARCEL_SIDE**2;
export const adjacentParcel=(a:number,b:number)=>Math.abs(a%PARCEL_SIDE-b%PARCEL_SIDE)+Math.abs(Math.floor(a/PARCEL_SIDE)-Math.floor(b/PARCEL_SIDE))===1;
export const legacyParcels=(size:number)=>Array.from({length:Math.ceil(size/PARCEL)**2},(_,i)=>Math.floor(i/Math.ceil(size/PARCEL))*PARCEL_SIDE+i%Math.ceil(size/PARCEL));
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(a:number,b:number,n:number)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function hash(x:number,z:number,seed:number){
 let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(seed|0,1442695041);
 n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x:number,z:number,seed:number){
 const a=Math.floor(x),b=Math.floor(z),u=smooth(0,1,x-a),v=smooth(0,1,z-b);
 return mix(mix(hash(a,b,seed),hash(a+1,b,seed),u),mix(hash(a,b+1,seed),hash(a+1,b+1,seed),u),v);
}
function rawHeight(x:number,z:number,seed:number){
 const n=noise(x/9,z/9,seed),fine=noise(x/3,z/3,seed+7),phase=hash(0,0,seed)*Math.PI*2;
 const ridge=Math.exp(-((x-48)**2/155+(z-8)**2/145));
 const hill=Math.exp(-((x-10)**2/100+(z-17)**2/155));
 let h=.30+n*.64+fine*.22+ridge*(1.9+noise(x/4,z/4,seed+19)*2.1)+hill*.82;
 const river=44+4*Math.sin(z*.105+phase)+1.4*Math.sin(z*.23+phase*.6);
 const riverDist=Math.abs(x-river),lakeDist=Math.hypot((x-14)/6.7,(z-43)/4.8);
 h=mix(-.29,h,smooth(.7,3.8,riverDist));
 h=mix(-.36,h,smooth(.78,1.42,lakeDist+(.5-noise(x/4,z/4,seed+33))*.20));
 return h;
}
// All waterways share a single bounded bank profile in actual building-tile units.
function openHeight(x:number,z:number,seed:number){
 const phase=hash(0,0,seed)*Math.PI*2;
 // Broad floodplain with gentle, localized relief, not a map-wide mountain ridge.
 const plains=.40+.18*noise(x/32,z/32,seed)+.08*noise(x/13,z/13,seed+7);
 const hill=.65*Math.exp(-((x-29)**2/420+(z-31)**2/560))+.48*Math.exp(-((x-154)**2/520+(z-146)**2/650));
 const river=138+8*Math.sin(z*.035+phase)+3*Math.sin(z*.075+phase*.6);
 // Conservative distance metrics have gradient at most one (including the river bends).
 const riverBank=(Math.abs(x-river)-6)/1.13;
 const lakeBank=(Math.hypot((x-42)/22,(z-129)/16)-1)*16;
 const distance=Math.min(riverBank,lakeBank);
 const bank=WATER+Math.max(-WATER_DEPTH,Math.min(BANK_HEIGHT,distance*BANK_GRADE));
 return mix(bank,plains+hill,smooth(3,10,distance));
}
const heightCaches=new Map<string,Map<string,number>>();
function computeHeight(l:Landscape,x:number,z:number){
 if(worldSize(l)===OPEN_WORLD_SIZE)return openHeight(x,z,l.seed);
 const density=worldSize(l)/WORLD_SIZE;
 x=(x+.5)/density-.5;z=(z+.5)/density-.5;
 const h=rawHeight(x,z,l.seed);
 // Keep the entire previously purchased rectangle safe, not merely occupied lots.
 const size=l.legacySize?Math.ceil(l.legacySize/PARCEL)*PARCEL:PARCEL;
 const start=l.legacySize?0:24,end=start+size-1;
 const outside=Math.max(start-.5-x,x-end-.5,start-.5-z,z-end-.5,0);
 return WATER+(mix(.34,h,smooth(0,5,outside))-WATER)*density;
}
export function terrainHeight(l:Landscape,x:number,z:number){
 if(!Number.isInteger(x*2)||!Number.isInteger(z*2))return computeHeight(l,x,z);
 const key=landscapeKey(l);let cache=heightCaches.get(key);
 if(!cache){if(heightCaches.size>=4){const first=heightCaches.keys().next().value;if(first!==undefined)heightCaches.delete(first);}cache=new Map();heightCaches.set(key,cache);}
 const p=x+':'+z;let h=cache.get(p);if(h===undefined){h=computeHeight(l,x,z);cache.set(p,h);}return h;
}
export function terrainNormal(l:Landscape,x:number,z:number):[number,number,number]{
 const dx=(terrainHeight(l,x-.15,z)-terrainHeight(l,x+.15,z))/.3,dz=(terrainHeight(l,x,z-.15)-terrainHeight(l,x,z+.15))/.3,n=Math.hypot(dx,1,dz);
 return [dx/n,1/n,dz/n];
}
export function terrainBlend(l:Landscape,x:number,z:number,n=terrainNormal(l,x,z)):[number,number]{
 const density=heightDensity(l),h=WATER+(terrainHeight(l,x,z)-WATER)/density;
 const variation=(noise(x/(3.5*density),z/(3.5*density),l.seed+113)-.5)*.24;
 const rock=Math.max(worldSize(l)===OPEN_WORLD_SIZE?smooth(.94,1.35,h+variation):smooth(1.15,3.05,h+variation),smooth(.12,.52,1-n[1]+variation*.25));
 // The old wide height-only sand band tinted the entire level starter plateau.
 // Confine shore material to genuinely low ground; let grass dominate dry land.
 const shore=1-smooth(WATER+.035,WATER+.205,h+variation*.18);
 return [rock,shore];
}
export function cellTerrain(l:Landscape,c:Cell){
 const heights=[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5],[0,0]].map(([x,z])=>terrainHeight(l,c.x+x,c.z+z));
 const low=Math.min(...heights),high=Math.max(...heights),wet=low<WATER+.025,slope=high-low;
 return {low,high,wet,slope,buildable:!wet&&slope<=.28,roadable:slope<=.85||wet};
}
// Keep buildings upright on a modest central plinth; yards and footpaths follow terrain.
export function foundation(l:Landscape,x:number,z:number){const c={x:Math.round(x),z:Math.round(z)},t=cellTerrain(l,c);return Math.max(WATER+.035,terrainHeight(l,c.x,c.z)+Math.min(.035,t.slope*.25))+.012;}
export function roadCorners(l:Landscape,c:Cell):[number,number,number,number]{
 return [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].map(([x,z])=>Math.max(BRIDGE,terrainHeight(l,c.x+x,c.z+z)+.025)) as [number,number,number,number];
}
export function roadDeckCorners(l:Landscape,c:Cell&{ramp?:RoadDirection}):[number,number,number,number]{
  const base=roadCorners(l,c);
  return [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].map(([x,z],i)=>base[i]+roadElevation(c,c.x+x,c.z+z)) as [number,number,number,number];
 }
 let roadHeightKey='',roadHeightCorners=new Map<number,[number,number,number,number]>();
export function roadHeight(l:Landscape,x:number,z:number){
 const cx=Math.round(x),cz=Math.round(z),size=worldSize(l),key=landscapeKey(l);
 if(key!==roadHeightKey){roadHeightKey=key;roadHeightCorners=new Map();}
 const inBounds=cx>=0&&cx<size&&cz>=0&&cz<size,tile=cz*size+cx;
 let corners=inBounds?roadHeightCorners.get(tile):undefined;
 if(!corners){corners=roadCorners(l,{x:cx,z:cz});if(inBounds)roadHeightCorners.set(tile,corners);}
 const [a,b,d,e]=corners,u=x-cx+.5,v=z-cz+.5;return mix(mix(a,b,u),mix(d,e,u),v);
}
// Orthographic picking against the heightfield (frontmost surface, including water).
export function pickTerrain(l:Landscape,px:number,py:number,width:number,height:number,turn:number,scale:number,panX=0,panY=0,surface?:(x:number,z:number)=>number,extraHeight=0):Cell|null{
 if(scale<=0)return null;
 const heightAt=surface??((x:number,z:number)=>Math.max(WATER,terrainHeight(l,x,z)));
 const size=worldSize(l),density=size/WORLD_SIZE,[c,s]=cameraBasis(turn),a=(px-width/2-panX)/scale,b=(py-height/2-panY)/scale;
 const position=(y:number)=>{const depth=(b+.866*y)/.5;return {x:a*c+depth*s+size/2-.5,z:-a*s+depth*c+size/2-.5};};
 const open=size===OPEN_WORLD_SIZE,step=open?.065:.065*density;
 let lastY=(open?2:7*density)+Math.max(0,extraHeight);
 for(let y=lastY;y>=(open?-.65:-.6*density);y-=step){
  const p=position(y);
  if(p.x<-.5||p.z<-.5||p.x>=size-.5||p.z>=size-.5){lastY=y;continue;}
  if(y<=heightAt(p.x,p.z)){
   let lo=y,hi=lastY;
   for(let i=0;i<9;i++){const m=(lo+hi)/2,q=position(m);if(m>heightAt(q.x,q.z))hi=m;else lo=m;}
   const q=position((lo+hi)/2),cell={x:Math.round(q.x),z:Math.round(q.z)};return validCell(cell,size)?cell:null;
  }lastY=y;
 }return null;
}
export function terrainTrees(l:Landscape):Cell[]{
 const result:Cell[]=[];
 const size=worldSize(l),density=size/WORLD_SIZE,open=size===OPEN_WORLD_SIZE,step=open?4:density===2?3:2;
 for(let z=1;z<size;z+=step)for(let x=1;x<size;x+=step){
  if(parcelOf({x,z},parcelSize(l))===(l.legacySize?0:START_PARCEL)||l.legacySize&&x<Math.ceil(l.legacySize/PARCEL)*PARCEL&&z<Math.ceil(l.legacySize/PARCEL)*PARCEL)continue;
  const h=WATER+(terrainHeight(l,x,z)-WATER)/heightDensity(l),patch=noise(x/(6*density),z/(6*density),l.seed+91);
  if(h>WATER+.34&&h<2.1&&patch>(open?.65:.57)&&hash(x,z,l.seed+77)>.54&&cellTerrain(l,{x,z}).buildable)result.push({x,z});
 }
 return result;
}

// Water is clipped against precisely the same piecewise-linear triangles as the land.
// Keep original bed heights for depth shading; intersection vertices have zero depth.
export type TerrainPoint=readonly [number,number,number];
export function clipWaterTriangle(triangle:readonly TerrainPoint[],level=WATER):TerrainPoint[]{
 const polygon:TerrainPoint[]=[];
 for(let i=0;i<triangle.length;i++){
  const a=triangle[i],b=triangle[(i+1)%triangle.length],wetA=a[1]<level,wetB=b[1]<level;
  if(wetA)polygon.push(a);
  if(wetA!==wetB){
   const t=(level-a[1])/(b[1]-a[1]);
   polygon.push([mix(a[0],b[0],t),level,mix(a[2],b[2],t)]);
  }
 }
 const triangles:TerrainPoint[]=[];
 for(let i=1;i+1<polygon.length;i++)triangles.push(polygon[0],polygon[i],polygon[i+1]);
 return triangles;
}
// Edges ordered west, east, north, south, matching shader edge distances.
export function parcelBorders(id:number,owned:ReadonlySet<number>):[number,number,number,number]{
 if(!owned.has(id))return [0,0,0,0];
 const x=id%PARCEL_SIDE,z=Math.floor(id/PARCEL_SIDE);
 const strength=(neighbor:number,valid:boolean)=>valid&&owned.has(neighbor)?.28:1;
 return [strength(id-1,x>0),strength(id+1,x<PARCEL_SIDE-1),strength(id-PARCEL_SIDE,z>0),strength(id+PARCEL_SIDE,z<PARCEL_SIDE-1)];
}
