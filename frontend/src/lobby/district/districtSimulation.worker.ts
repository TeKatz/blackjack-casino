import {applyWorldPatch,worldPatch,simulate} from './districtSimulationPlan';
import type {SimulationRequest,SimulationResponse,WirePlan,SimulationPlan} from './districtSimulationPlan';
import type {World,Metrics} from './districtEconomy';
import type {RailNetwork} from './districtRail';
import type {WaterNetwork} from './districtWaterNetwork';

// The frontend tsconfig uses DOM types; this entry executes only in a module worker.
const scope=self as unknown as {onmessage:((event:MessageEvent<SimulationRequest>)=>void)|null;postMessage:(response:SimulationResponse)=>void};
let world:World|null=null,rail:RailNetwork|null=null,water:WaterNetwork|null=null,previous:SimulationPlan|null=null;
scope.onmessage=({data})=>{
 try{
  const started=performance.now(),before=applyWorldPatch(world,data.patch),result=simulate(before,data.seconds,data.roadBudget);
  const {railway,waterways,...rest}=result.plan,{network:railNetwork,...railPlan}=railway,{network:waterNetwork,...waterPlan}=waterways;
  const wire:Partial<WirePlan>={...rest,railway:railPlan,waterways:waterPlan};
  let metricsPatch:Partial<Metrics>|undefined;
   // First message is complete; subsequent responses omit unchanged large plans.
   if(previous){if(previous.aviationPlan===result.plan.aviationPlan)delete wire.aviationPlan;if(previous.railway===result.plan.railway)delete wire.railway;if(previous.waterways===result.plan.waterways)delete wire.waterways;if(previous.buses===result.plan.buses)delete wire.buses;
    if(previous.railGeometry===result.plan.railGeometry)delete wire.railGeometry;
    if(previous.railDispatch===result.plan.railDispatch)delete wire.railDispatch;
    if(previous.waterDispatch===result.plan.waterDispatch)delete wire.waterDispatch;
    if(previous.freight===result.plan.freight)delete wire.freight;
    const old=previous.metrics,next=result.plan.metrics;
    metricsPatch=Object.fromEntries((Object.keys(next) as (keyof Metrics)[]).filter(k=>old[k]!==next[k]).map(k=>[k,next[k]])) as Partial<Metrics>;
    delete wire.metrics;
   }
  if(rail!==railNetwork)wire.railNetwork=railNetwork;
  if(water!==waterNetwork){
   const changed=water?.tiles!==waterNetwork.tiles||water?.gateways!==waterNetwork.gateways;
   wire.waterNetwork={ports:waterNetwork.ports,...(changed?{tiles:waterNetwork.tiles,gateways:waterNetwork.gateways,routes:waterNetwork.routes}:{})};
  }
  const patch=worldPatch(before,result.world);scope.postMessage({id:data.id,patch,plan:wire,metricsPatch,changes:result.changes,tickMs:result.tickMs,economy:result.economy,workerCpuMs:performance.now()-started});
  world=result.world;rail=railNetwork;water=waterNetwork;previous=result.plan;
 }catch(error){scope.postMessage({id:data.id,error:error instanceof Error?error.message:String(error)});}
};
