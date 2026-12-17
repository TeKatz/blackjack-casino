import {clamp} from './terrain';
import type {World} from './terrain';

type Traits={size:number;speed:number;warmth:number;fertility?:number;resistance?:number;diet?:number};
type Species=Traits & {parent:number;born:number;hunter:boolean;name:string};
type Animal=Traits & {at:number;to:number;progress:number;heading:number;age:number;
 hunger:number;feeding:boolean;species:number;generation:number;cooldown:number};
export const capacity=640;
const roots=():Species[]=>[false,true].map(hunter=>({parent:-1,born:0,hunter,name:hunter?'Vesper':'Aurea',size:.5,speed:.5,warmth:.5}));

export function evolution(points:Float32Array,links:number[][],climate:Float32Array){
 const n=links.length;
 const herds:Animal[][]=[];
 let species=roots(),time=0,births=0,deaths=0,hunts=0,rng=1;
 const migration=new Map<Animal[],{goal:number;until:number}>();
 function random(){
  rng=(Math.imul(rng,1664525)+1013904223)>>>0;
  return rng/4294967296;
 }
 function gap(i:number,j:number){
  let sum=0;
  for(let k=0;k<3;k++)sum+=(points[3*i+k]-points[3*j+k])**2;
  return sum;
 }
 function viable(w:World,i:number){
  return w.heights[i]>w.sea+.001&&climate[i*3]>-8;
 }
 function reset(seed:number){
  rng=seed;time=births=deaths=hunts=0;
  species=roots();herds.length=0;migration.clear();
 }
 function founder(at:number,id:number):Animal{
  return {at,to:at,age:12+random()*26,generation:0,species:id,heading:random()*6.28,progress:0,
   cooldown:4+random()*22,hunger:random()*.45,feeding:false,
   size:.32+random()*.36,speed:.32+random()*.36,warmth:.29+random()*.42,fertility:random(),resistance:random(),diet:species[id].hunter?.8:.2};
 }
 function introduce(w:World,hunter:boolean){
  if(herds.flat().length>capacity-6||herds.length>=64)return false;
  const prey=herds.filter(h=>!species[h[0].species].hunter);
  if(hunter&&!prey.length)return false;
  for(let k=0;k<1500;k++){
   const i=hunter?prey[Math.floor(random()*prey.length)][0].at:Math.floor(random()*n);
   if(!viable(w,i)||(!hunter&&climate[3*i+2]<.19))continue;
   if(herds.some(h=>species[h[0].species].hunter===hunter&&gap(h[0].at,i)<.012))continue;
   const sites=links[i].filter(j=>viable(w,j)&&Math.abs(w.heights[i]-w.heights[j])<.009);
   if(sites.length<(hunter?2:4))continue;
   herds.push(sites.slice(0,hunter?2:6).map(j=>founder(j,Number(hunter))));
   return true;
  }
  return false;
 }
 function reconcile(w:World){
  for(const herd of herds){
   for(const a of herd){
    if(!viable(w,a.at)){
     const shore=links[a.at].find(j=>viable(w,j));
     if(shore===undefined){a.hunger=2;continue;}
     a.at=a.to=shore;a.progress=0;
    }
    if(!viable(w,a.to)){a.to=a.at;a.progress=0;}
   }
  }
  prune();migration.clear();
 }
 function prune(){
  for(let i=herds.length-1;i>=0;i--){
   const herd=herds[i];
   for(let j=herd.length-1;j>=0;j--){
    const a=herd[j];
    if(a.hunger>=1||a.age>118+a.size*48){herd.splice(j,1);deaths++;}
   }
   if(!herd.length){migration.delete(herd);herds.splice(i,1);}
  }
 }
 function inherit(a:number,b:number){
  return clamp((a+b)*.5+(random()-.5)*(random()<.12 ? .62 : .16),0,1);
 }
 function breed(herd:Animal[],parent:Animal,mate:Animal){
  const child=founder(parent.at,parent.species);
  child.age=0;child.hunger=.18;child.generation=Math.max(parent.generation,mate.generation)+1;
  for(const trait of ['size','speed','warmth'] as const)child[trait]=inherit(parent[trait],mate[trait]);
  herd.push(child);births++;
  for(const trait of ['fertility','resistance','diet'] as const)child[trait]=inherit(parent[trait]??.5,mate[trait]??.5);
  parent.cooldown=(25+random()*18)*(1.3-(parent.fertility??.5)*.6);mate.cooldown=14;
  parent.hunger+=.12;
 }
 // Population divergence is measured against its founding lineage. A split
 // applies to the whole breeding group, never to an isolated newborn.
 function branch(group:Animal[]){
  const id=group[0].species,base=species[id];
  if(species.length>=160||group.length<4||time-base.born<75||group.filter(a=>a.generation>=2).length<3)return;
  const mean=(key:keyof Traits)=>group.reduce((sum,a)=>sum+(a[key]??.5),0)/group.length;
  const size=mean('size'),speed=mean('speed'),warmth=mean('warmth');
  if(Math.hypot(size-base.size,speed-base.speed,warmth-base.warmth)<.135)return;
  const name=(warmth>.58?'Borealis':speed>.55?'Velox':size>.55?'Magna':'Silva')+' '+(species.length+1);
  const next=species.push({parent:id,born:Math.floor(time),hunter:base.hunter,name,size,speed,warmth,fertility:mean('fertility'),resistance:mean('resistance'),diet:mean('diet')})-1;
  for(const a of group)a.species=next;
 }
 function target(w:World,herd:Animal[]){
  const leader=herd[0],hunter=species[leader.species].hunter;
  const last=migration.get(herd);
  if(last&&time<last.until&&last.goal!==leader.at)return last.goal;
  let goal=leader.at;
  if(hunter){
   let best=Infinity;
   for(const h of herds)if(!species[h[0].species].hunter){
    const d=gap(h[0].at,leader.at);
    if(d<best){best=d;goal=h[0].at;}
   }
  }else{
   // Sample destinations by walking connected land edges, including across cube seams.
   let best=-1;
   for(let r=0;r<12;r++){
    let j=leader.at;
    for(let k=0;k<16;k++){
     const neighbours=links[j],v=neighbours[Math.floor(random()*neighbours.length)];
     if(viable(w,v)&&Math.abs(w.heights[j]-w.heights[v])<.015)j=v;
    }
    const value=climate[3*j+2]+random()*.22-Math.abs(climate[3*j]-(35-36*leader.warmth))*.012;
    if(value>best){best=value;goal=j;}
   }
  }
  migration.set(herd,{goal,until:time+(hunter?3:12)});
  return goal;
 }
 function tick(w:World,dt:number){
  time+=dt;
  let count=herds.reduce((s,h)=>s+h.length,0);
  for(const herd of herds){
   const leader=herd[0],hunter=species[leader.species].hunter,goal=target(w,herd);
   for(const a of herd){
    if(a.hunger>=1)continue;
    a.age+=dt;a.cooldown-=dt;
    const crowding=herd.length/15;
    a.hunger+=dt*.008*crowding*(1-(a.resistance??.5));
    const stress=Math.abs(climate[3*a.at]-(35-36*a.warmth))/30;
    a.hunger+=dt*(hunter ? .007 : .027)*(.68+a.size*.4+a.speed*.16+stress**2);
    if(a.at!==a.to){
     a.progress+=dt*(.52+a.speed*.72)*(hunter?1.32:1);
     if(a.progress>=1){a.at=a.to;a.progress=0;}
     continue;
    }
    if(a.age>15&&a.cooldown<=0&&a.hunger<.54&&herd.length<(hunter?5:15)&&count<capacity){
     const mate=herd.find(b=>b!==a&&b.age>15&&b.cooldown<=0&&b.hunger<.6&&gap(a.at,b.at)<.01);
     if(mate){breed(herd,a,mate);count++;}
    }
    const food=3*a.at+2;
    if(hunter){
     a.feeding=false;
     if(a.hunger>.48){
      for(const h of herds){
       if(species[h[0].species].hunter)continue;
       const prey=h.find(b=>b.hunger<1&&gap(a.at,b.at)<.0012&&
        (a.at===b.at||links[a.at].includes(b.at)));
       if(prey&&random()<.55+.3*(a.speed-prey.speed)){
        prey.hunger=2;a.hunger=.03;hunts++;a.feeding=true;break;
       }
      }
     }
     if(a.feeding)continue;
     if((a.diet??.8)<.65&&a.hunger>.45&&climate[food]>.1){const bite=Math.min(dt*.06,climate[food]);climate[food]-=bite;a.hunger=Math.max(0,a.hunger-bite);continue;}
    }else{
     a.feeding=climate[food]>.065&&a.hunger>(a.feeding ? .04 : .36);
     if(a.feeding){
      const bite=Math.min(dt*.13,climate[food]);
      climate[food]-=bite;a.hunger=Math.max(0,a.hunger-bite*1.6);continue;
     }
    }
    let best=-Infinity;
    for(const j of links[a.at]){
     if(!viable(w,j)||Math.abs(w.heights[j]-w.heights[a.at])>.015)continue;
     const cohesion=a===leader?0:gap(j,leader.to)*115;
     const crowd=herd.some(b=>b!==a&&b.to===j) ? .38 : 0;
     const score=(hunter?0:climate[j*3+2])-(hunter?7:2.5)*Math.sqrt(gap(j,goal))-cohesion-crowd+random()*.06;
     if(score>best){best=score;a.to=j;}
    }
    if(a.at!==a.to){
     const x=points[3*a.at],z=points[3*a.at+2];
     a.heading=Math.atan2(points[3*a.to+1]-points[3*a.at+1],z*points[3*a.to]-x*points[3*a.to+2]);
    }
   }
   branch(herd);
  }
  prune();
 }
 function stats(){
  const nodes=species.map((s,id)=>({...s,id,count:0,generation:0}));
  let hunters=0;
  for(const group of herds)for(const a of group){
   const node=nodes[a.species];node.count++;node.generation=Math.max(node.generation,a.generation);
   if(node.hunter)hunters++;
  }
  return {nodes,hunters,births,deaths,hunts};
 }
 function save(){return {species,herds,time,births,deaths,hunts,rng};}
 function restore(value:ReturnType<typeof save>){
  const {species:list,herds:groups}=value;
  const valid=(t:Traits)=>[t.size,t.warmth,t.speed].every(x=>Number.isFinite(x)&&x>=0&&x<=1);
  if(!Array.isArray(list)||list.length<2||list.length>160||!list.every((s,i)=>valid(s)&&
   Number.isInteger(s.parent)&&s.parent>=-1&&s.parent<i&&typeof s.hunter==='boolean'&&
   typeof s.name==='string'&&s.name.length<=30&&Number.isFinite(s.born)))return false;
  if(!Array.isArray(groups)||groups.length>64||groups.flat().length>capacity||!groups.every(h=>Array.isArray(h)&&h.length&&h.every(a=>
   valid(a)&&[a.at,a.to].every(i=>Number.isInteger(i)&&i>=0&&i<n)&&Number.isInteger(a.species)&&
   a.species===h[0].species&&!!list[a.species]&&typeof a.feeding==='boolean'&&
   [a.age,a.hunger,a.cooldown,a.heading,a.progress,a.generation].every(x=>Number.isFinite(x)&&Math.abs(x)<1e8))))return false;
  if(![value.time,value.births,value.deaths,value.hunts,value.rng].every(x=>Number.isFinite(x)&&x>=0))return false;
  ({time,births,deaths,hunts,rng}=value);species=list;herds.splice(0,herds.length,...groups);migration.clear();return true;
 }
 return {herds,reset,reconcile,introduce,tick,stats,save,restore,
  hunter:(a:Animal)=>species[a.species].hunter,
  rename(id:number,name:string){if(species[id]&&name.trim())species[id].name=name.trim().slice(0,28);}};
}
