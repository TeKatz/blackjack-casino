import {advance,bands,fresh,GALAXY_MASS,INITIAL_MASS,research,researchCost} from './singularityModel';
import type {State} from './singularityModel';

// Test-only snapshots never enter the profile save path.
export function devMassPreset(s:State,exponent:number,now:number):State{
 const exp=Math.max(3,Math.min(60,Math.floor(Number.isFinite(exponent)?exponent:3)));
 // At the last preset use the full available galaxy, otherwise include the
 // starting hole in the requested mass. Allocate inner reservoirs first.
 let left=exp===60?GALAXY_MASS:10n**BigInt(exp+3)-BigInt(INITIAL_MASS*1000);
 const total=left,swallowed=bands.map(b=>{const amount=left<b.size?left:b.size;left-=amount;return String(amount);});
 return {...fresh(now),seconds:s.seconds,levels:[...s.levels],energy:s.energy,absorbed:String(total),swallowed};
}
export function devGrantEnergy(s:State,amount:number):State{
 if(!Number.isFinite(amount)||amount<=0)return s;
 return {...s,energy:Math.min(1e100,s.energy+amount)};
}
export function devFundResearch(s:State):State{
 return devGrantEnergy(s,research.reduce((n,r,i)=>n+(s.levels[i]<r.max?researchCost(s,i):0),0));
}
export function devResearchLevel(s:State,index:number,level:number):State{
 if(!Number.isInteger(index)||index<0||index>=research.length||!Number.isFinite(level))return s;
 return {...s,levels:s.levels.map((v,i)=>i===index?Math.max(0,Math.min(research[i].max,Math.floor(level))):v)};
}
export function devMaxResearch(s:State):State{return {...s,levels:research.map(r=>r.max)};}
export function devJump(s:State,now:number,seconds:number):State{
 return advance(s,now+Math.min(3600,Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0)))*1000);
}
export type FrameStats={fps:number;raf:number;cpuMs:number;frameMs:number};
export function frameStats(windowMs:number,draws:number,callbacks:number,drawMs:number):FrameStats{
 return {fps:windowMs>0?draws*1000/windowMs:0,raf:windowMs>0?callbacks*1000/windowMs:0,cpuMs:draws>0?drawMs/draws:0,frameMs:draws>0?windowMs/draws:0};
}
