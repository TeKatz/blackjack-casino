// Finite mass ledger. All physical quantities are integer milli-mass units.
// JSON stores them as strings: no floating-point subtraction of 1e60 minus 1.
export const GALAXY_MASS=10n**63n;
export const INITIAL_MASS=1000;
export const OFFLINE_MS=8*3600*1000;
const UNIT=1000;
const toMass=(v:bigint)=>Number(v/1000n)+Number(v%1000n)/UNIT;
const units=(v:number)=>BigInt(Math.floor(Math.max(0,v)*UNIT));
const min=(a:bigint,b:bigint)=>a<b?a:b;
const safe=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,v)):0;
function ledger(v:unknown,max=GALAXY_MASS):bigint{
 if(typeof v!=='string'||!/^\d{1,64}$/.test(v))return 0n;
 return min(BigInt(v),max);
}
export const regions=[
 {name:['Galactic core','Galaktischer Kern'],end:10,color:0xffd49b},
 {name:['Inner stellar region','Innere Sternregion'],end:20,color:0xf2b0d7},
 {name:['Galactic disc','Galaktische Scheibe'],end:30,color:0xafbaff},
 {name:['Spiral arms','Spiralarme'],end:45,color:0x86c8f2},
 {name:['Outer halo','Galaktischer Halo'],end:60,color:0xa98bda},
] as const;
function regionFor(exponent:number){return regions.findIndex(r=>exponent<=r.end);}
function targetSeconds(exponent:number){
 if(exponent===3)return 500;
 if(exponent<=6)return (1800-500)/3;
 if(exponent<=10)return 2.5*3600/4;
 if(exponent<=15)return 7*3600/5;
 if(exponent<=20)return 15*3600/5;
 if(exponent<=25)return 25*3600/5;
 if(exponent<=30)return 50*3600/5;
 if(exponent<=40)return 100*3600/10;
 if(exponent<=50)return 150*3600/10;
 return 150*3600/10;
}
export const bands=Array.from({length:58},(_,i)=>{
 const exponent=i+3,end=10n**BigInt(exponent+3),start=i===0?0n:10n**BigInt(exponent+2);
 return {exponent,start,end,size:end-start,seconds:targetSeconds(exponent),region:regionFor(exponent)};
});
export const research=[
 {id:'reach',name:['Gravitational reach','Gravitationsreichweite'],description:['Wider capture field · +3% capture factor','Größeres Einzugsfeld · +3% Einfangfaktor'],base:20,growth:18,unlock:0,max:45},
 {id:'drag',name:['Orbital destabilization','Orbitdestabilisierung'],description:['Faster inspiral · +4% capture factor','Schnellere Spiralbahnen · +4% Einfangfaktor'],base:55,growth:20,unlock:0,max:45},
 {id:'horizon',name:['Event horizon','Ereignishorizont'],description:['Larger horizon · +7% disk processing factor','Größerer Horizont · +7% Scheibenverarbeitung'],base:100,growth:24,unlock:0,max:42},
 {id:'efficiency',name:['Accretion efficiency','Akkretionseffizienz'],description:['+8% energy per absorbed mass','+8% Energie je absorbierter Masse'],base:250,growth:25,unlock:1e4,max:40},
 {id:'tides',name:['Tidal disruption','Gezeitenzerstörung'],description:['Fragment large bodies · +3% capture factor','Große Körper zerlegen · +3% Einfangfaktor'],base:1e5,growth:22,unlock:1e6,max:40},
 {id:'auto',name:['Automatic gravity pulse','Automatischer Gravitationsimpuls'],description:['Activate pulses on cooldown, including offline','Impulse bei Abklingende, auch offline'],base:1e7,growth:1,unlock:1e8,max:1},
] as const;
export type State={version:2;absorbed:string;disk:string;energy:number;levels:number[];savedAt:number;pulseUntil:number;cooldownUntil:number;seconds:number};
export const fresh=(now:number):State=>({version:2,absorbed:'0',disk:'0',energy:0,levels:research.map(()=>0),savedAt:now,pulseUntil:0,cooldownUntil:0,seconds:0});
export function normalize(raw:unknown,now:number):State{
 if(!raw||typeof raw!=='object'||(raw as Partial<State>).version!==2)return fresh(now);
 const s=raw as Partial<State>,absorbed=ledger(s.absorbed),disk=ledger(s.disk,GALAXY_MASS-absorbed);
 return {version:2,absorbed:absorbed.toString(),disk:disk.toString(),energy:safe(s.energy,toMass(absorbed)*5),
 levels:research.map((r,i)=>Math.floor(safe(Array.isArray(s.levels)?s.levels[i]:0,r.max))),
 savedAt:typeof s.savedAt==='number'&&Number.isFinite(s.savedAt)?Math.min(now,Math.max(0,s.savedAt)):now,
 pulseUntil:safe(s.pulseUntil,now+12000),cooldownUntil:safe(s.cooldownUntil,now+45000),seconds:safe(s.seconds,1e12)};
}
export const absorbedMass=(s:State)=>toMass(BigInt(s.absorbed));
export const blackHoleMass=(s:State)=>INITIAL_MASS+absorbedMass(s);
export const diskMass=(s:State)=>toMass(BigInt(s.disk));
export const remainingMass=(s:State)=>toMass(GALAXY_MASS-BigInt(s.absorbed)-BigInt(s.disk));
export const completed=(s:State)=>BigInt(s.absorbed)===GALAXY_MASS;
export function bandIndex(s:State){const a=BigInt(s.absorbed);return bands.findIndex(b=>a<b.end);}
export function bandFraction(s:State,i:number,includeDisk=false){
 const b=bands[i],a=BigInt(s.absorbed)+(includeDisk?BigInt(s.disk):0n);
 return a<=b.start?0:a>=b.end?1:Math.min(1-Number.EPSILON,Number(a-b.start)/Number(b.size));
}
export function regionFraction(s:State,i:number){
 const first=bands.find(b=>b.region===i)!,last=bands.filter(b=>b.region===i).at(-1)!;
 const a=BigInt(s.absorbed);
 return a<=first.start?0:a>=last.end?1:Math.min(1-Number.EPSILON,Number(a-first.start)/Number(last.end-first.start));
}
export function overallFraction(s:State){return completed(s)?1:Math.min(1-Number.EPSILON,Number(BigInt(s.absorbed))/Number(GALAXY_MASS));}
export function baseRate(s:State){const i=bandIndex(s);return i<0?0:toMass(bands[i].size)/bands[i].seconds;}
export function captureFactor(s:State){return (1+.03*s.levels[0])*(1+.04*s.levels[1])*(1+.03*s.levels[4]);}
export function captureRate(s:State,at=s.savedAt){
 const i=bandIndex(s);if(i<0||BigInt(s.absorbed)+BigInt(s.disk)>=bands[i].end)return 0;
 return baseRate(s)*captureFactor(s)*(at<s.pulseUntil?2.25:1);
}
export function processingCapacity(s:State){return baseRate(s)*1.3*(1+.07*s.levels[2]);}
export function researchCost(s:State,i:number){return research[i].base*research[i].growth**s.levels[i];}
export function researchUnlocked(s:State,i:number){return blackHoleMass(s)>=research[i].unlock;}
export function buy(s:State,i:number):State{
 if(!Number.isInteger(i)||i<0||i>=research.length||!researchUnlocked(s,i)||s.levels[i]>=research[i].max)return s;
 const price=researchCost(s,i);if(s.energy<price)return s;
 return {...s,energy:s.energy-price,levels:s.levels.map((v,j)=>j===i?v+1:v)};
}
export function activatePulse(s:State,now:number):State{
 if(completed(s)||now<s.cooldownUntil)return s;
 return {...s,pulseUntil:now+12000,cooldownUntil:now+45000};
}
export function advance(s:State,now:number):State{
 if(now<=s.savedAt)return s;
 if(completed(s))return {...s,savedAt:now};
 let t=Math.max(s.savedAt,now-OFFLINE_MS);
 let a=BigInt(s.absorbed),d=BigInt(s.disk),energy=s.energy,seconds=s.seconds,pulseUntil=s.pulseUntil,cooldownUntil=s.cooldownUntil;
 let i=bands.findIndex(b=>a<b.end);
 const multiplier=captureFactor(s),processing=1.3*(1+.07*s.levels[2]),efficiency=1+.08*s.levels[3];
 // Identical 1-second economic steps in live and offline play. Retain the
 // sub-second remainder in savedAt instead of rounding it away on each tick.
 while(t+1000<=now&&i>=0&&i<bands.length){
  if(s.levels[5]>0&&t>=cooldownUntil){pulseUntil=t+12000;cooldownUntil=t+45000;}
  const end=t+1000,dt=1,b=bands[i],base=toMass(b.size)/b.seconds;
  const available=b.end-a-d;
  const captured=min(available>0n?available:0n,units(base*multiplier*(t<pulseUntil?2.25:1)*dt));
  d+=captured;
  // Finite disk, with a minimum drain rate so the final milli-unit cannot stall.
  const drain=Math.min(base*processing,Math.max(base*.35,toMass(d)/12));
  const swallowed=min(d,units(drain*dt));
  d-=swallowed;a+=swallowed;energy+=toMass(swallowed)*efficiency;
  t=end;seconds+=dt;
  if(a>=b.end)i++;
 }
 return {...s,absorbed:a.toString(),disk:d.toString(),energy,seconds,pulseUntil,cooldownUntil,savedAt:a===GALAXY_MASS?now:t};
}
export function horizonRadius(s:State){const i=bandIndex(s);return 9+((i<0?58:i)+Math.min(1,i<0?1:bandFraction(s,i)))*1.72+Math.min(18,s.levels[2]*.4);}
export function fieldRadius(s:State){const i=bandIndex(s);return Math.max(horizonRadius(s)+9,24+(i<0?57:i)*4.65+Math.min(28,s.levels[0]*.65));}
export const baselineHours=bands.reduce((sum,b)=>sum+b.seconds,0)/3600;
