import {ecosystem} from './ecosystem';
import {applyStrike} from './forces';
import type {Strike} from './forces';
import {capacity,evolution} from './evolution';
import {clamp} from './terrain';
import type {World} from './terrain';

export const biomes=[
 ['Ozean','Ocean'],['Eis','Ice'],['Tundra','Tundra'],['Wüste','Desert'],
 ['Savanne','Savanna'],['Grasland','Grassland'],['Taiga','Taiga'],
 ['Laubwald','Woodland'],['Regenwald','Rainforest']
];
const unit=(x:number)=>clamp(x,0,1);
export function biosphere(points:Float32Array,indices:Uint32Array){
 const n=points.length/3,links=Array.from({length:n},()=>[] as number[]);
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  links[a].push(b);links[b].push(c);links[c].push(a);
 }
 const climate=new Float32Array(n*3),zones=new Uint8Array(n),rain=new Float32Array(n);
 const base=new Float32Array(n);
 const coast=new Uint8Array(n),queue=new Uint32Array(n);
 const forests=new Float32Array(n*5),animals=new Float32Array(capacity*9);
 const ecology=ecosystem(points,links);
 const fauna=evolution(points,links,climate),{herds}=fauna;
 let trees=0,grass=0,seed=-1,elapsed=0,revision=0;
 function noise(i:number){
  let x=Math.imul(i+seed,0x45d9f3b);
  x=Math.imul(x^(x>>>16),0x45d9f3b);
  return ((x^(x>>>16))>>>0)/4294967296;
 }
 function classify(world:World,i:number,change:number){
  const h=world.heights[i]-world.sea,j=i*3;
  const temp=climate[j],wet=climate[j+1];
  const zone=h<=0?0:temp< -6?1:temp<3?2:wet<.24?3:wet<.46&&temp>17?4:
   wet<.58?5:temp<11?6:temp>23&&wet>.72?8:7;
  zones[i]=zone;
  const target=zone<=1?0:unit((temp+6)/14)*unit((wet-.11)*1.6);
  climate[j+2]=change<0?target*(.56+.44*noise(i)):zone<=1?0:
   climate[j+2]+(target-climate[j+2])*change;
 }
 function update(world:World,reset=false){
  const fresh=reset||seed!==world.seed;
  seed=world.seed;
  if(fresh){fauna.reset(seed);elapsed=0;}
  // Multi-source flood across welded cube faces estimates maritime moisture.
  coast.fill(18);
  let tail=0;
  for(let i=0;i<n;i++)if(world.heights[i]<=world.sea){coast[i]=0;queue[tail++]=i;}
  for(let k=0;k<tail;k++){
   const i=queue[k];
   for(const j of links[i])if(coast[j]>coast[i]+1){
    coast[j]=coast[i]+1;queue[tail++]=j;
   }
  }
  for(let i=0;i<n;i++){
   const j=i*3,x=points[j],y=Math.abs(points[j+1]),z=points[j+2];
   const altitude=Math.max(0,world.heights[i]-world.sea);
   const shift=fresh?0:climate[j]-base[i];
   base[i]=32-48*y*y-350*altitude;
   climate[j]=base[i]+shift;
   const anomaly=fresh?0:climate[j+1]-rain[i];
   rain[i]=unit(.49+.26*Math.cos(10*y)+.19*Math.sin(x*9+z*6+seed)+.26*(1-coast[i]/18)-2*altitude);
   climate[j+1]=unit(rain[i]+anomaly);
   classify(world,i,fresh?-1:0);
  }
  if(fresh){
   ecology.reset(world,climate);
   for(let i=0;i<14;i++)fauna.introduce(world,false);
   for(let i=0;i<4;i++)fauna.introduce(world,true);
  }else fauna.reconcile(world);
  grow(world);
 }
 function grow(world:World){
  trees=0;grass=0;
  for(let i=0;i<n;i++){
   const biomass=climate[3*i+2];
   if(biomass>.18)grass++;
   if(zones[i]<6||biomass<.15||noise(i+10201)>.34*biomass)continue;
   const r=1+world.heights[i];
   const k=trees++*5;
   for(let j=0;j<3;j++)forests[k+j]=points[3*i+j]*r;
   forests[k+3]=(.008+.015*biomass)*(.65+.55*noise(i+431));
   forests[k+4]=zones[i];
  }
  revision++;
 }
 function tick(world:World,dt:number,cover:number,growth=1){
  const changed=ecology.tick(world,climate,dt);
  const season=Math.sin(ecology.stats().age/240*Math.PI*2);
  elapsed+=dt;
  if(elapsed>=.6){
   const delta=elapsed;elapsed=0;
   for(let i=0;i<n;i++){
    climate[3*i]+=(base[i]+season*points[3*i+1]*12-climate[3*i])*delta*.034;
    climate[3*i+1]+=(unit(rain[i]+(cover-.52)*.38+season*points[3*i+1]*.15)-climate[3*i+1])*delta*.095;
    classify(world,i,0);
    if(growth>1&&zones[i]>1)climate[3*i+2]=Math.min(1,climate[3*i+2]+delta*.004*(growth-1));
   }
   grow(world);
  }
  fauna.tick(world,dt);
  return changed;
 }
 function snapshot(){
  const data=new Uint8Array(n*3);
  for(let i=0;i<n;i++){
   data[2*n+i]=128+Math.round(climate[i*3]-base[i]);
   data[2*i]=Math.round(255*climate[i*3+1]);data[2*i+1]=Math.round(255*climate[i*3+2]);
  }
  let raw='';
  for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));
  return JSON.stringify({v:2,fauna:fauna.save(),plants:btoa(raw),ecology:ecology.save()});
 }
 function restore(w:World,raw:string){
  try{
   const data=JSON.parse(raw);
   if((data.v!==1&&data.v!==2)||typeof data.plants!=='string'||data.plants.length>4*n)return false;
   const bytes=atob(data.plants);
   if((bytes.length!==n*2&&bytes.length!==n*3)||!fauna.restore(data.fauna))return false;
   for(let i=0;i<n;i++){
    climate[3*i]=base[i]+(bytes.length===3*n?bytes.charCodeAt(2*n+i)-128:0);
    climate[3*i+1]=bytes.charCodeAt(2*i)/255;
    climate[3*i+2]=bytes.charCodeAt(2*i+1)/255;
    classify(w,i,0);
   }
   if(data.v===2){if(!ecology.restore(data.ecology))return false;}else ecology.reset(w,climate);
   grow(w);return true;
  }catch{return false;}
 }
 function positions(world:World){
  let count=0;
  for(const herd of herds)for(const a of herd){
   const k=count++*9;
   for(let j=0;j<3;j++){
    const u=points[3*a.at+j]*(1+world.heights[a.at]),v=points[3*a.to+j]*(1+world.heights[a.to]);
    animals[k+j]=u+(v-u)*a.progress;
   }
   animals[k+5]=(.68+a.size*.64)*(.55+.45*Math.min(1,a.age/15));
   animals[k+6]=a.speed;animals[k+7]=a.warmth;animals[k+8]=Number(fauna.hunter(a));
   animals[k+3]=a.heading;animals[k+4]=a.feeding?-1:a.progress;
  }
  return count;
 }
 function stats(site=-1){
  const sample=site<0?null:{zone:zones[site],temp:Math.round(climate[3*site]),
   wet:Math.round(100*climate[3*site+1]),plants:Math.round(100*climate[3*site+2])};
  const all=herds.flat();
  return {...fauna.stats(),ecology:ecology.stats(),sample,trees,cover:Math.round(100*grass/n),groups:herds.length,count:all.length,eating:all.filter(a=>a.feeding).length};
 }
 function strike(world:World,event:Strike){applyStrike(points,world,climate,base,event);update(world);}
 return {strike,fauna,snapshot,restore,update,tick,positions,stats,herds,climate,zones,forests,animals,get trees(){return trees;},get revision(){return revision;}};
}
export type Life=ReturnType<typeof biosphere>;
