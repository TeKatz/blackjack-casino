import {applyWorldPatch,worldPatch,simulate} from './districtSimulationPlan';
import type {SimulationRequest,SimulationResponse,WirePlan} from './districtSimulationPlan';
import type {World} from './districtEconomy';
import type {RailNetwork} from './districtRail';
import type {WaterNetwork} from './districtWaterNetwork';

// The frontend tsconfig uses DOM types; this entry executes only in a module worker.
const scope=self as unknown as {onmessage:((event:MessageEvent<SimulationRequest>)=>void)|null;postMessage:(response:SimulationResponse)=>void};
let world:World|null=null,rail:RailNetwork|null=null,water:WaterNetwork|null=null;
scope.onmessage=({data})=>{
 try{
  const before=applyWorldPatch(world,data.patch),result=simulate(before,data.seconds,data.roadBudget);
  const {railway,waterways,...rest}=result.plan,{network:railNetwork,...railPlan}=railway,{network:waterNetwork,...waterPlan}=waterways;
  const wire:WirePlan={...rest,railway:railPlan,waterways:waterPlan};
  if(rail!==railNetwork)wire.railNetwork=railNetwork;
  if(water!==waterNetwork){
   const changed=water?.tiles!==waterNetwork.tiles||water?.gateways!==waterNetwork.gateways;
   wire.waterNetwork={ports:waterNetwork.ports,...(changed?{tiles:waterNetwork.tiles,gateways:waterNetwork.gateways,routes:waterNetwork.routes}:{})};
  }
  scope.postMessage({id:data.id,patch:worldPatch(before,result.world),plan:wire,changes:result.changes,tickMs:result.tickMs});
  world=result.world;rail=railNetwork;water=waterNetwork;
 }catch(error){scope.postMessage({id:data.id,error:error instanceof Error?error.message:String(error)});}
};
