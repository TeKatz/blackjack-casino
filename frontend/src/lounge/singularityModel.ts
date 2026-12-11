// Finite, spatially overlapping galaxy reservoirs. All mass is exact integer
// milli-units; independent shells can be captured and swallowed concurrently.
export const GALAXY_MASS=10n**63n;
export const INITIAL_MASS=1000;
export const OFFLINE_MS=8*3600*1000;
const toMass=(v:bigint)=>Number(v/1000n)+Number(v%1000n)/1000;
const units=(v:number)=>BigInt(Math.floor(Math.max(0,v)*1000));
const min=(a:bigint,b:bigint)=>a<b?a:b;
const safe=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,v)):0;
function ledger(v:unknown,max:bigint):bigint{return typeof v==='string'&&/^\d{1,64}$/.test(v)?min(BigInt(v),max):0n;}
export const regions=[
 {name:['Galactic core','Galaktischer Kern'],end:10,color:0xffd49b},
 {name:['Inner stellar region','Innere Sternregion'],end:20,color:0xf2b0d7},
 {name:['Galactic disc','Galaktische Scheibe'],end:30,color:0xafbaff},
 {name:['Spiral arms','Spiralarme'],end:45,color:0x86c8f2},
 {name:['Outer halo','Galaktischer Halo'],end:60,color:0xa98bda},
] as const;
function targetSeconds(exponent:number){
 if(exponent<=6)return 600;
 if(exponent<=10)return 2250;
 if(exponent<=15)return 5040;
 if(exponent<=20)return 10800;
 if(exponent<=25)return 18000;
 if(exponent<=30)return 36000;
 if(exponent<=40)return 36000;
 return 54000;
}
export const bands=Array.from({length:58},(_,i)=>{
 const exponent=i+3,end=10n**BigInt(exponent+3),start=i===0?0n:10n**BigInt(exponent+2);
 return {exponent,size:end-start,radius:12+i*4.7,spread:7.5,region:regions.findIndex(r=>exponent<=r.end),count:500+i*57};
});
export const PARTICLE_COUNT=bands.reduce((n,b)=>n+b.count,0);
export const research=[
 {id:'reach',name:['Gravitational reach','Gravitationsreichweite'],description:['Expand the field into neighbouring orbits','Erfasst benachbarte Umlaufbahnen'],base:20,growth:18,unlock:0,max:45},
 {id:'drag',name:['Orbital destabilization','Orbitdestabilisierung'],description:['Faster infall and greater capture throughput','Schnellere Spiralbahnen und höherer Einfang'],base:55,growth:20,unlock:0,max:45},
 {id:'horizon',name:['Event horizon','Ereignishorizont'],description:['Larger visible horizon and faster disk drain','Sichtbar größerer Horizont und schnellere Akkretion'],base:100,growth:24,unlock:0,max:42},
 {id:'efficiency',name:['Accretion efficiency','Akkretionseffizienz'],description:['+8% energy per absorbed mass','+8% Energie je absorbierter Masse'],base:250,growth:25,unlock:1e4,max:40},
 {id:'tides',name:['Tidal disruption','Gezeitenzerstörung'],description:['Stronger deformation of incoming streams','Stärkere Verformung und Zerlegung der Materieströme'],base:1e5,growth:22,unlock:1e6,max:40},
 {id:'auto',name:['Automatic gravity pulse','Automatischer Gravitationsimpuls'],description:['Activate pulses on cooldown, including offline','Impulse bei Abklingende, auch offline'],base:1e7,growth:1,unlock:1e8,max:1},
] as const;
export type State={version:3;absorbed:string;disk:string;swallowed:string[];captured:string[];energy:number;levels:number[];savedAt:number;pulseUntil:number;cooldownUntil:number;seconds:number;lastCapture:number;lastAbsorption:number};
export const fresh=(now:number):State=>({version:3,absorbed:'0',disk:'0',swallowed:bands.map(()=> '0'),captured:bands.map(()=> '0'),energy:0,levels:research.map(()=>0),savedAt:now,pulseUntil:0,cooldownUntil:0,seconds:0,lastCapture:0,lastAbsorption:0});
export function normalize(raw:unknown,now:number):State{
 if(!raw||typeof raw!=='object'||(raw as Partial<State>).version!==3)return fresh(now);
 const s=raw as Partial<State>,a=bands.map((b,i)=>ledger(Array.isArray(s.swallowed)?s.swallowed[i]:null,b.size)),d=bands.map((b,i)=>ledger(Array.isArray(s.captured)?s.captured[i]:null,b.size-a[i]));
 const absorbed=a.reduce((n,v)=>n+v,0n),disk=d.reduce((n,v)=>n+v,0n);
 return {version:3,absorbed:absorbed.toString(),disk:disk.toString(),swallowed:a.map(String),captured:d.map(String),energy:safe(s.energy,toMass(absorbed)*5),
 levels:research.map((r,i)=>Math.floor(safe(Array.isArray(s.levels)?s.levels[i]:0,r.max))),
 savedAt:typeof s.savedAt==='number'&&Number.isFinite(s.savedAt)?Math.min(now,Math.max(0,s.savedAt)):now,
 pulseUntil:safe(s.pulseUntil,now+12000),cooldownUntil:safe(s.cooldownUntil,now+45000),seconds:safe(s.seconds,1e12),lastCapture:safe(s.lastCapture,1e60),lastAbsorption:safe(s.lastAbsorption,1e60)};
}
export const absorbedMass=(s:State)=>toMass(BigInt(s.absorbed));
export const blackHoleMass=(s:State)=>INITIAL_MASS+absorbedMass(s);
export const diskMass=(s:State)=>toMass(BigInt(s.disk));
export const remainingMass=(s:State)=>toMass(GALAXY_MASS-BigInt(s.absorbed)-BigInt(s.disk));
export const completed=(s:State)=>BigInt(s.absorbed)===GALAXY_MASS;
function fraction(a:bigint,b:bigint){return a>=b?1:Math.min(1-Number.EPSILON,Number(a)/Number(b));}
export function bandFraction(s:State,i:number,includeDisk=false){return fraction(BigInt(s.swallowed[i])+(includeDisk?BigInt(s.captured[i]):0n),bands[i].size);}
export function regionFraction(s:State,i:number){let n=0,d=0;for(let j=0;j<bands.length;j++)if(bands[j].region===i){n+=bandFraction(s,j)*bands[j].count;d+=bands[j].count;}return n/d;}
export function overallFraction(s:State){return fraction(BigInt(s.absorbed),GALAXY_MASS);}
export function objectsRemaining(s:State){return bands.reduce((n,b,i)=>n+b.count-Math.floor(bandFraction(s,i)*b.count),0);}
export function fieldRadiusFor(mass:number,levels:number[],active=false){return Math.min(315,22+4.7*Math.max(0,Math.log10(mass)-3)+50*(1-Math.exp(-levels[0]/15))+(active?11:0));}
export function fieldRadius(s:State){return fieldRadiusFor(blackHoleMass(s),s.levels,s.savedAt<s.pulseUntil);}
export function horizonRadius(s:State){return Math.min(119,2.4+1.55*Math.max(0,Math.log10(blackHoleMass(s))-3)+24*(1-Math.exp(-s.levels[2]/18)));}
export function orbitSpeed(s:State){return 1+.08*s.levels[1];}
export function reachWeight(radius:number,i:number){const b=bands[i];return Math.round(1000*Math.max(0,Math.min(1,(radius-(b.radius-b.spread))/(2*b.spread))));}
export function affectedObjects(s:State){const field=fieldRadius(s);return bands.reduce((n,b,i)=>n+Math.round(b.count*(1-bandFraction(s,i,true))*reachWeight(field,i)/1000),0);}
function budgetRate(mass:number,levels:number[],pulse:boolean){
 const log=Math.log10(mass),base=Math.max(2,mass*Math.LN10/targetSeconds(Math.max(3,Math.floor(log)+1)));
 // Additive, diminishing bonuses prevent stacked research from collapsing
 // a months-long galaxy into an overnight runaway multiplier.
 const reach=.36*(1-Math.exp(-levels[0]/7))+.006*levels[0];
 const drag=.55*(1-Math.exp(-levels[1]/6))+.01*levels[1];
 const tides=.30*(1-Math.exp(-levels[4]/6))+.005*levels[4];
 return base*(1+reach+drag+tides)*(pulse?1.8:1);
}
export function captureRate(s:State){return s.lastCapture;}
export function absorptionRate(s:State){return s.lastAbsorption;}
export function processingCapacity(s:State){return budgetRate(blackHoleMass(s),s.levels,false)*(1.2+.085*s.levels[2]);}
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
// Allocate a finite budget across simultaneously reachable reservoirs. Integer
// weights keep every transfer exact; unused capacity is redistributed once.
function distribute(budget:bigint,indices:number[],weights:number[],available:(i:number)=>bigint,transfer:(i:number,v:bigint)=>void){
 let used=0n,total=weights.reduce((n,w)=>n+w,0);
 for(let k=0;k<indices.length&&budget>0n;k++){
  const share=budget*BigInt(weights[k])/BigInt(total);
  const amount=min(available(indices[k]),share);if(amount>0n){transfer(indices[k],amount);used+=amount;}
 }
 let left=budget-used;
 for(const i of indices){if(left<=0n)break;const amount=min(available(i),left);if(amount>0n){transfer(i,amount);left-=amount;used+=amount;}}
 return used;
}
export function advance(s:State,now:number):State{
 if(now<=s.savedAt)return s;
 if(completed(s))return {...s,savedAt:now,lastCapture:0,lastAbsorption:0};
 let t=Math.max(s.savedAt,now-OFFLINE_MS);
 if(t+1000>now)return s;
 const a=s.swallowed.map(BigInt),d=s.captured.map(BigInt);
 let absorbed=BigInt(s.absorbed),disk=BigInt(s.disk),energy=s.energy,seconds=s.seconds,pulseUntil=s.pulseUntil,cooldownUntil=s.cooldownUntil,lastCapture=0,lastAbsorption=0;
 const levels=s.levels,efficiency=1+.08*levels[3];
 while(t+1000<=now&&absorbed<GALAXY_MASS){
  if(levels[5]>0&&t>=cooldownUntil){pulseUntil=t+12000;cooldownUntil=t+45000;}
  const mass=INITIAL_MASS+toMass(absorbed),pulse=t<pulseUntil,field=fieldRadiusFor(mass,levels,pulse),rate=budgetRate(mass,levels,pulse);
  const indices:number[]=[],weights:number[]=[];
  for(let i=0;i<bands.length;i++){
   const w=reachWeight(field,i);if(!w)break;
   if(a[i]+d[i]<bands[i].size){indices.push(i);weights.push(w);}
  }
  const incoming=distribute(units(rate),indices,weights,i=>bands[i].size-a[i]-d[i],(i,v)=>{d[i]+=v;});
  disk+=incoming;
  const drainIndices:number[]=[],drainWeights:number[]=[];
  if(disk>0n)for(let i=0;i<d.length;i++)if(d[i]>0n){drainIndices.push(i);drainWeights.push(Math.max(1,Math.round(Number(d[i])*100000/Number(disk))));}
  const capacity=budgetRate(mass,levels,false)*(1.2+.085*levels[2]);
  const drain=distribute(units(Math.min(capacity,Math.max(.001,rate*.35,toMass(disk)/10))),drainIndices,drainWeights,i=>d[i],(i,v)=>{d[i]-=v;a[i]+=v;});
  absorbed+=drain;disk-=drain;energy+=toMass(drain)*efficiency;
  lastCapture=toMass(incoming);lastAbsorption=toMass(drain);
  t+=1000;seconds++;
 }
 return {...s,absorbed:String(absorbed),disk:String(disk),swallowed:a.map(String),captured:d.map(String),energy,seconds,pulseUntil,cooldownUntil,lastCapture,lastAbsorption,savedAt:absorbed===GALAXY_MASS?now:t};
}
