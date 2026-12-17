import {clamp} from './terrain';
import type {World} from './terrain';

export const biomes=[
 ['Ozean','Ocean'],['Eis','Ice'],['Tundra','Tundra'],['Wüste','Desert'],
 ['Savanne','Savanna'],['Grasland','Grassland'],['Taiga','Taiga'],
 ['Laubwald','Woodland'],['Regenwald','Rainforest']
];
const unit=(x:number)=>clamp(x,0,1);
type Animal={at:number;to:number;progress:number;hunger:number;feeding:boolean;heading:number};
export function biosphere(points:Float32Array,indices:Uint32Array){
 const n=points.length/3,links=Array.from({length:n},()=>[] as number[]);
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  links[a].push(b);links[b].push(c);links[c].push(a);
 }
 const climate=new Float32Array(n*3),zones=new Uint8Array(n),rain=new Float32Array(n);
 const coast=new Uint8Array(n),queue=new Uint32Array(n);
 const forests=new Float32Array(n*5),animals=new Float32Array(100*5);
 const herds:Animal[][]=[];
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
 function habitat(world:World,i:number){
  return zones[i]>=4&&world.heights[i]-world.sea>.004&&world.heights[i]-world.sea<.065;
 }
 function settle(world:World){
  for(let k=herds.length-1;k>=0;k--){
   if(herds[k].some(a=>!habitat(world,a.at)||!habitat(world,a.to)))herds.splice(k,1);
  }
  for(let k=0;k<2000&&herds.length<14;k++){
   const i=Math.floor(noise(k+81237)*n);
   if(climate[3*i+2]<.19||!habitat(world,i)||herds.some(group=>group[0].at===i))continue;
   const sites=[i,...links[i].filter(j=>habitat(world,j)&&Math.abs(world.heights[i]-world.heights[j])<.009)];
   if(sites.length<5)continue;
   herds.push(sites.slice(0,6).map(at=>({at,to:at,progress:0,hunger:noise(at),feeding:false,heading:noise(at+811)*Math.PI*2})));
  }
 }
 function update(world:World,reset=false){
  const fresh=reset||seed!==world.seed;
  seed=world.seed;
  if(fresh){herds.length=0;elapsed=0;}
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
   climate[j]=32-48*y*y-350*altitude;
   const anomaly=fresh?0:climate[j+1]-rain[i];
   rain[i]=unit(.49+.26*Math.cos(10*y)+.19*Math.sin(x*9+z*6+seed)+.26*(1-coast[i]/18)-2*altitude);
   climate[j+1]=unit(rain[i]+anomaly);
   classify(world,i,fresh?-1:0);
  }
  settle(world);grow(world);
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
 function tick(world:World,dt:number,cover:number){
  elapsed+=dt;
  if(elapsed>=.6){
   const delta=elapsed;elapsed=0;
   for(let i=0;i<n;i++){
    climate[3*i+1]+=(unit(rain[i]+(cover-.52)*.38)-climate[3*i+1])*delta*.095;
    classify(world,i,delta*.075);
   }
   settle(world);grow(world);
  }
  for(const herd of herds){
   const leader=herd[0];
   for(const a of herd){
    if(a.at!==a.to){
     a.progress+=dt*.85;
     if(a.progress>=1){a.at=a.to;a.progress=0;}
     continue;
    }
    const food=3*a.at+2;
    a.feeding=climate[food]>.09&&a.hunger>(a.feeding ? .03 : .5);
    if(a.feeding){
     const bite=Math.min(dt*.14,climate[food]);
     climate[food]-=bite;a.hunger-=bite*2;continue;
    }
    a.hunger=Math.min(1,a.hunger+dt*.16);
    let best=-Infinity;
    for(const j of links[a.at]){
     if(!habitat(world,j)||Math.abs(world.heights[j]-world.heights[a.at])>.011)continue;
     let distance=0;
     for(let k=0;k<3;k++)distance+=(points[3*j+k]-points[3*leader.to+k])**2;
     const crowded=herd.some(b=>b!==a&&b.to===j);
     const score=climate[j*3+2]-(a===leader?0:distance*120)-(crowded?1:0)+noise(j)*.04;
     if(score>best){best=score;a.to=j;}
    }
    if(a.at!==a.to){
     const x=points[3*a.at],z=points[3*a.at+2],dx=points[3*a.to]-x,dz=points[3*a.to+2]-z;
     a.heading=Math.atan2(points[3*a.to+1]-points[3*a.at+1],z*dx-x*dz);
    }
   }
  }
 }
 function positions(world:World){
  let count=0;
  for(const herd of herds)for(const a of herd){
   const k=count++*5;
   for(let j=0;j<3;j++){
    const u=points[3*a.at+j]*(1+world.heights[a.at]),v=points[3*a.to+j]*(1+world.heights[a.to]);
    animals[k+j]=u+(v-u)*a.progress;
   }
   animals[k+3]=a.heading;animals[k+4]=a.feeding?-1:a.progress;
  }
  return count;
 }
 function stats(site=-1){
  const sample=site<0?null:{zone:zones[site],temp:Math.round(climate[3*site]),
   wet:Math.round(100*climate[3*site+1]),plants:Math.round(100*climate[3*site+2])};
  const all=herds.flat();
  return {sample,trees,cover:Math.round(100*grass/n),groups:herds.length,count:all.length,eating:all.filter(a=>a.feeding).length};
 }
 return {update,tick,positions,stats,herds,climate,zones,forests,animals,get trees(){return trees;},get revision(){return revision;}};
}
export type Life=ReturnType<typeof biosphere>;
