// Economic scaling is independent of the number of animated agents.
// Explicit work/agent ceilings are safety budgets, not economic demand caps.
const positive=(n:number)=>Math.max(0,Number.isFinite(n)?n:0);
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
// Goods are consolidated gameplay units, not individual shopping baskets.
 // Preserve the starter economy and keep the aggregate demand monotonically
 // increasing even when dense residential buildings outgrow the map.
export function householdDemandScale(population:number){
 const p=positive(population);if(p<=1000)return 1;
 return (1000+1500*Math.log1p((p-1000)/1500))/p;
}
export function householdRetailDemand(residents:number,cityPopulation=residents){return positive(residents)*.54*householdDemandScale(cityPopulation);}
export function logisticsBlend(population:number){return clamp((positive(population)-1500)/48500,0,1);}
export function cargoBufferFactor(population:number){return 1+2*logisticsBlend(population);}
export function retailCapacityPerShop(population:number){return 32*cargoBufferFactor(population);}
// Preserve starter settlement growth, then require job opportunities before
// creating more housing. Pending jobs and housing are forecast together.
export function housingEmploymentFactor(population:number,workers:number,opportunities:number,pendingHousing=0){
 const maturity=clamp((positive(population)-200)/800,0,1);
 const workforce=positive(workers)+positive(pendingHousing)*.65;
 const ratio=workforce?positive(opportunities)/workforce:1;
 return 1-maturity+maturity*clamp((ratio-.65)/.20,0,1);
}
export function housingReserveTarget(residents:number,unfilledJobs=0){
 const p=positive(residents);
 return Math.max(10,Math.min(240,p*.12)+Math.max(0,p-2000)*.06+Math.min(positive(unfilledJobs)*.8,Math.max(24,p*.10)));
}
// One shared forecast for the HUD and the local developer planner. Remaining
// quantities are converted to a desired per-minute production rate over a
// progressively longer planning horizon; workforce limits prevent a single
// mega-contract from demanding an impossible industrial expansion overnight.
export function projectPlanningRate(remaining:number,workers:number,local=false){
 const q=positive(remaining);if(!q)return 0;
 const horizon=local?Math.max(8,Math.sqrt(q)/2):Math.max(8,Math.sqrt(q)/2.8+8);
 const laborBudget=24+positive(workers)*(local ? .12 : .18);
 return Math.min(q/horizon,laborBudget);
}
export function housingArrivalWeight(capacity:number,population:number){
 // High-density housing can admit more people without treating a 200-person
 // tower as 25 times as attractive as one cottage. Preserve early progression.
 const blend=clamp((positive(population)-2000)/8000,0,1);
 return 1+blend*(clamp(Math.sqrt(positive(capacity)/8),1,2.5)-1);
}
export function housingArrivalHeadroom(population:number,capacity:number,unfilledJobs:number){
 const p=positive(population),vacant=Math.max(0,capacity-p);
 if(!vacant)return 0;
 const early=clamp(vacant/Math.max(1,capacity)*2,.25,1),later=clamp(vacant/housingReserveTarget(p,unfilledJobs),.25,1),blend=clamp((p-2000)/8000,0,1);
 return early*(1-blend)+later*blend;
}
// Private construction work budget, evaluated per two simulated seconds.
// Square-root growth avoids huge synchronous batches in very large cities.
export const ZONE_GROWTH_INTERVAL=2;
export function zoneConstructionLimits(population:number){
 const p=positive(population);
 const starts=Math.min(24,2+Math.floor(Math.sqrt(p/500)));
 const concurrent=Math.min(96,Math.max(starts*4,4+Math.floor(Math.sqrt(p/125)*2)));
 return {starts,concurrent};
}
// Loads represent consolidated freight, not larger rendered vehicles. Long
// routes and larger loading facilities can consolidate more units. The caller
// must still reserve real source stock, receiver room and contract remainder.
export const MAX_ROAD_LOAD=720;
export function roadCargoCapacity(population:number,routeTiles:number,loadingCapacity:number){
 const p=positive(population),base=12+12*Math.min(5,Math.floor(p/300));
 // Preserve early-town freight pacing. Consolidation ramps up as the city
 // outgrows the original 72-unit load, instead of doubling starter loads.
 const blend=clamp((p-1500)/8500,0,1);
 const distance=12*Math.floor(Math.sqrt(Math.max(0,routeTiles-6)/6));
 const hub=12*Math.floor(Math.sqrt(Math.max(0,loadingCapacity-80)/40));
 const extra=12*Math.floor((distance+hub)*blend/12);
 return Math.min(MAX_ROAD_LOAD,Math.floor((base+extra)*cargoBufferFactor(p)));
}
export function railCargoCapacity(routeTiles:number,terminalCapacity:number,population=0){
 return Math.max(1,Math.min(terminalCapacity,Math.floor((120+30*Math.floor(Math.sqrt(Math.max(0,routeTiles-12)/8)))*cargoBufferFactor(population))));
}
export function waterCargoCapacity(routeTiles:number,harborCapacity:number,population=0){
 return Math.max(1,Math.min(harborCapacity,Math.floor((160+40*Math.floor(Math.sqrt(Math.max(0,routeTiles-12)/6)))*cargoBufferFactor(population))));
}
export function transportFeederTarget(terminalCapacity:number,localNeed:number,externalNeed:number,baseLoad:number){
 const capacity=positive(terminalCapacity),local=Math.min(capacity*.5,positive(localNeed));
 const shipment=externalNeed>0?Math.min(capacity-local,Math.max(baseLoad,positive(externalNeed))):Math.min(capacity-local,baseLoad*.4);
 return Math.min(capacity,local+shipment);
}
export function exportSurplus(stock:number,reserved:number,localNeed:number,bufferCapacity:number){
 // Keep at most half a terminal buffer for local demand so a busy regional
 // terminal cannot fill up forever without enough exportable cargo.
 return Math.max(0,stock-reserved-Math.min(positive(localNeed),positive(bufferCapacity)*.5));
}
// Public transport budgets scale with connected infrastructure and demand.
// These ceilings bound simulation work. Civilian agent budgets stay separate.
export const MAX_BUS_AGENTS=32,MAX_TRAIN_AGENTS=48,MAX_BOAT_AGENTS=36,MAX_AIRCRAFT_AGENTS=24;
export function busAgentBudget(population:number,roads:number,stops:number,roadAgentBudget=250){
 return stops<2?0:Math.min(MAX_BUS_AGENTS,Math.max(1,Math.floor(roadAgentBudget*.16)),Math.max(1,Math.floor(roads/5)),Math.max(1,stops),6+Math.floor(Math.sqrt(positive(population)/1000)*2));
}
export function waterAgentBudget(ports:number){
 return Math.min(MAX_BOAT_AGENTS,Math.max(0,Math.floor(ports)));
}
export function railAgentBudget(stations:number,tracks:number){
 return Math.min(MAX_TRAIN_AGENTS,Math.max(0,stations*2),tracks>0?Math.max(1,Math.floor(tracks/6)):0);
}
export function trainsPerLoop(tiles:number){
 return tiles<8?1:Math.max(2,Math.floor(tiles/12));
}
export function airAgentBudget(networks:number,population:number,sandbox=false){
 return Math.min(MAX_AIRCRAFT_AGENTS,networks,sandbox?networks:Math.max(1,Math.ceil(positive(population)/4000)));
}
export function flightPassengers(population:number,networks:number){
 return Math.min(96,Math.floor(positive(population)/Math.max(1,networks)/160));
}

// Scan work is bounded separately from the demand for a delivery. Cursors
// rotate through candidates between invocations so distant lots are not starved.
export function freightScanBudget(nodes:number){
 return Math.min(nodes,Math.min(144,48+Math.floor(Math.sqrt(positive(nodes))*2)));
}
export function freightAgentBudget(population:number,roads:number,stops:number,roadAgentBudget:number,baseline:number){
 // Freight hooks can supply gateway-to-gateway or other road-only trips.
 // Building counts contribute to demand, but are not a prerequisite for
 // dispatch; the dispatcher itself determines whether a valid trip exists.
 if(!roads)return 0;
 const demand=Math.max(1,Math.ceil(positive(population)/100)+Math.floor(stops/4));
 const blend=logisticsBlend(population);
 return Math.min(Math.floor(roadAgentBudget*(.48+.10*blend)),Math.floor((baseline+Math.floor(Math.sqrt(stops)*2))*(1+.5*blend)),demand,Math.max(1,Math.floor(roads*(.35+.10*blend))));
}
export function serviceAgentBudget(population:number,roads:number,facilities:number,roadAgentBudget:number,baseline:number){
 if(!facilities||!roads)return 0;
 return Math.min(Math.floor(roadAgentBudget*.10),baseline+Math.floor(Math.sqrt(facilities)),facilities,Math.max(1,Math.floor(population/180)),Math.max(1,Math.floor(roads*.12)));
}

// Investment demand is not the same as a temporary shortage on store shelves.
// Existing nominal retail and committed construction cover capacity; actual
// sales/stock coverage remains a separate measure of the supply chain.
export function commercialInvestmentDemand(residents:number,workers:number,committedJobs:number,committedRetail:number){
 const retail=householdRetailDemand(residents);
 const retailPressure=retail?clamp(1-positive(committedRetail)/retail,0,1):0;
 const jobPressure=workers?clamp((workers*.8-committedJobs)/workers,0,1):0;
 // A shortage of jobs is itself a reason for commercial investment, even
 // when existing shops already cover all retail demand.
 const maturity=clamp((positive(residents)-200)/800,0,1);
 return Math.round(100*Math.max(retailPressure*.65+jobPressure*.35,maturity*clamp(jobPressure*3,0,1)));
}
