import type {World,Metrics} from './districtEconomy';
export type DistrictCityMastery={owner:string;cityId:string;productiveSeconds:number;units:number};
export function decodeDistrictCityMastery(raw:unknown,seconds:number):DistrictCityMastery|null{
 if(!raw||typeof raw!=='object')return null;const m=raw as DistrictCityMastery;
 if(typeof m.owner!=='string'||!/^\d{1,20}$/.test(m.owner)||typeof m.cityId!=='string'||! /^[a-zA-Z0-9-]{4,80}$/.test(m.cityId)||!Number.isFinite(m.productiveSeconds)||m.productiveSeconds<0||m.productiveSeconds>seconds+.001||!Number.isFinite(m.units)||m.units<0||m.units>m.productiveSeconds*3+.001)return null;
 return {owner:m.owner,cityId:m.cityId,productiveSeconds:m.productiveSeconds,units:m.units};
}
// Legacy IDs derive from the immutable map identity. Fresh cities use a UUID.
// Loading a pre-migration backup of the same city cannot create new dividends.
export function bindDistrictCity(w:World,owner:string|undefined,fresh=false):World{
 if(!owner||w.mode!=='career'||w.mastery)return w;
 return {...w,mastery:{owner,cityId:fresh?crypto.randomUUID():'legacy-'+w.seed+'-'+w.size+'-'+w.legacySize,productiveSeconds:0,units:0}};
}
export function advanceDistrictMastery(w:World,m:Metrics,dt:number,operatingCash:number):DistrictCityMastery|undefined{
 const prior=w.mastery;if(!prior||w.mode!=='career'||w.population<100||!Number.isFinite(operatingCash)||operatingCash<=0||dt<=0)return prior;
 // Operating surplus only; no construction/refunds, grants, missions or cash balance.
 // A diminishing square-root curve and city-quality bonus cap the base rate.
 const rate=Math.min(180,Math.sqrt(operatingCash*60/dt)*.5);
 const quality=.55+.25*Math.max(0,Math.min(1,m.happiness/100))+.20*Math.min(m.utilities.coverage.power,m.utilities.coverage.water);
 return {...prior,productiveSeconds:Math.min(w.seconds+dt,prior.productiveSeconds+dt),units:prior.units+rate*quality*dt/60};
}
