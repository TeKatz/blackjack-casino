import type {Life} from './life';
import {powers} from './forces';
import type {Power} from './forces';

export const labels:Record<string,readonly string[]>={
 start:['Beginn der Chronik','First record'],survey:['Bestandsaufnahme','Survey'],
 terrain:['Gelände verändert','Terrain changed'],sea:['Meeresspiegel verändert','Sea level changed'],
 species:['Neue Art','New species'],lost:['Letzter Vertreter verschwunden','Last member lost'],
 arrival:['Ansiedlung','Introduction'],birth:['Erster Nachwuchs','First offspring'],
 hunt:['Erste Jagd','First hunt'],
 ...Object.fromEntries(powers.map(([kind,de,en])=>[kind,[de,en]]))
};
export type Frame={time:number;kind:string;detail:string;land:number;trees:number;count:number;hunters:number;
 births:number;deaths:number;species:number;map:string;pin:number};
export const width=120,height=60;
export function archive(points:Float32Array,life:Life){
 // An equirectangular lookup is shared by every survey. Fill polar gaps
 // with the nearest populated row instead of retaining full mesh copies.
 const cells=new Int32Array(width*height).fill(-1),pixel=new Int32Array(points.length/3);
 for(let i=0;i<pixel.length;i++){
  const u=Math.floor((.5+Math.atan2(points[3*i],points[3*i+2])/(2*Math.PI))*width)%width;
  const v=Math.min(height-1,Math.floor(Math.acos(points[3*i+1])*height/Math.PI));
  pixel[i]=v*width+u;cells[pixel[i]]=i;
 }
 for(let i=0;i<cells.length;i++){
  if(cells[i]>=0)continue;
  for(let d=1;d<width;d++){
   const j=i-i%width+(i+d)%width;
   if(cells[j]>=0){cells[i]=cells[j];break;}
  }
 }
 let frames:Frame[]=[],last=life.stats(),automatic=false,next=120;
 const time=()=>Math.floor(life.fauna.save().time);
 function record(kind:string,land:number,detail='',site=-1){
  const stats=life.stats(),map=new Uint8Array(cells.length);
  for(let i=0;i<map.length;i++)map[i]=life.zones[cells[i]]??0;
  for(const herd of life.herds)for(const a of herd)map[pixel[a.at]]=life.fauna.hunter(a)?10:9;
  const {trees,count,hunters,births,deaths}=stats;
  const frame={time:time(),kind,land,detail,trees,count,hunters,births,deaths,
   species:stats.nodes.filter(x=>x.count).length,map:String.fromCharCode(...map.map(x=>x+65)),pin:pixel[site]??-1};
  // Keep the founding survey and favour events over routine measurements.
  if(frames.length>=48){
   const survey=frames.findIndex((f,i)=>i>0&&f.kind==='survey');
   frames.splice(survey>0?survey:1,1);
  }
  frames.push(frame);last=stats;
 }
 function observe(land:number){
  const stats=life.stats(),old=last;
  if(!old.births&&stats.births)record('birth',land);
  if(!old.hunts&&stats.hunts)record('hunt',land);
  for(const node of stats.nodes){
   if(!old.nodes[node.id])record('species',land,node.name);
   else if(!node.count&&old.nodes[node.id].count)record('lost',land,node.name);
  }
  if(time()-(frames.at(-1)?.time??0)>=60)record('survey',land);
  last=stats;
 }
 function natural(seed:number):{site:number;kind:Power}|null{
  if(!automatic||time()<next)return null;
  next=time()+120;
  const k=Math.floor(time()/120);
  const offset=(Math.imul(seed+k,2654435761)>>>0)%pixel.length;
  for(let j=0;j<pixel.length;j++){
   const site=(offset+j*7919)%pixel.length;
   if(life.zones[site]>0)return {site,kind:powers[(seed+5*k)%powers.length][0]};
  }
  return {site:offset,kind:'volcano'};
 }
 function load(raw:string|undefined,land:number){
  frames=[];automatic=false;last=life.stats();next=time()+120;
  try{
   const value=JSON.parse(raw??'null');
   if(value?.v===1&&Array.isArray(value.frames)&&value.frames.length&&value.frames.length<=48&&
    value.frames.every((f:Frame)=>typeof f.kind==='string'&&Object.hasOwn(labels,f.kind)&&
     typeof f.detail==='string'&&f.detail.length<=60&&typeof f.map==='string'&&f.map.length===cells.length&&
     [f.time,f.land,f.trees,f.count,f.hunters,f.births,f.deaths,f.species,f.pin].every(Number.isFinite))){
    frames=value.frames;automatic=value.automatic===true;
    if(Number.isFinite(value.next))next=value.next;
   }
  }catch{/* An invalid optional chronicle must not invalidate terrain. */}
  if(!frames.length)record('start',land);
 }
 return {observe,record,natural,load,time,frames:()=>frames.slice(),latest:()=>frames.at(-1),
  save:()=>JSON.stringify({v:1,frames,automatic,next}),enabled:()=>automatic,
  toggle(){automatic=!automatic;next=time()+120;}};
}
