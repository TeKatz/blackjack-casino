import type {CommutePair,PopulationReport} from './districtPopulation';

// Traffic sampling uses cumulative weights in the original commute order.
export function remainingRoadPopulation(population:PopulationReport,served:ReadonlyMap<CommutePair,number>):PopulationReport{
 if(!served.size)return population;
 const commutes:CommutePair[]=[];
 let weight=0,diverted=0;
 for(const pair of population.commutes){
  const taken=served.get(pair)??0,workers=pair.workers-taken;
  diverted+=taken;
  if(!workers)continue;
  weight+=workers;
  commutes.push({...pair,workers,weight});
 }
 return diverted?{...population,commutes,commuteWeight:weight,commutingWorkers:Math.max(0,population.commutingWorkers-diverted)}:population;
}
