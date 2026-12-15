import {recordObservatoryVisit} from './districtEarlyLandmarks';
import type {Cell} from './districtModel';
import {receiveFreight} from './districtFreight';
import type {Shipment} from './districtMarket';
import {recordFlight} from './districtAirport';
import {noteProgramRiders} from './districtPrograms';
import {applyWorldPatch,worldPatch} from './districtSimulationPlan';
import type {SimulationResponse,SimulationRequest,SimulationResult,WirePlan,SimulationPlan} from './districtSimulationPlan';
import type {World} from './districtEconomy';
import type {RailNetwork} from './districtRail';
import type {WaterNetwork} from './districtWaterNetwork';

export type SimulationEvent={kind:'freight';cargo:Shipment;transport:'road'|'rail'|'water'}|{kind:'flight';passengers:number}|{kind:'riders';riders:number}|{kind:'observatory-visit';cell:Cell};
export function applySimulationEvent(w:World,event:SimulationEvent):World{
 switch(event.kind){
 case 'freight':return receiveFreight(w,event.cargo,event.transport);
 case 'flight':return recordFlight(w,event.passengers);
 case 'observatory-visit':return recordObservatoryVisit(w,event.cell);
 case 'riders':return noteProgramRiders(w,event.riders);
 }
}
type Pending={id:number;base:World;live:World;events:SimulationEvent[];invalid:boolean;started:number;resolve:(result:SimulationResult|null,waitMs:number)=>void};
// Main owns the last committed immutable world; the worker executes one
// authoritative economy calculation at a time. Accepted arrivals are replayed
// on the result only when all can still be accepted. A failed reconciliation
// discards the speculative tick, never an already credited delivery.
export class DistrictSimulation {
 private worker:Worker|null=null;
 private pending:Pending|null=null;
 private remote:World|null=null;
 private lastWire:WirePlan|null=null;
 private rail:RailNetwork|null=null;
 private water:WaterNetwork|null=null;
 private id=0;
 private conflicts=0;
 retries=0;
 editRetries=0;
 eventRetries=0;
 failed=false;
 error='';
 waitMs=0;
 syncMs=0;
 workerCpuMs=0;
 sendMs=0;
 receiveMs=0;
 get transferMs(){return Math.max(0,this.waitMs-this.workerCpuMs);}
 constructor(){
  try{
   this.worker=new Worker(new URL('./districtSimulation.worker.ts',import.meta.url),{type:'module'});
   this.worker.onmessage=(event:MessageEvent<SimulationResponse>)=>this.receive(event.data);
   this.worker.onerror=event=>{event.preventDefault();this.fail(event.message||'Simulation worker error');};
   this.worker.onmessageerror=()=>this.fail('Simulation worker message could not be decoded');
  }catch(error){this.fail(error instanceof Error?error.message:String(error));}
 }
 get busy(){return !!this.pending;}
 get available(){return !!this.worker&&!this.failed;}
 // After repeated transaction conflicts, briefly hold transport advancement
 // while one worker tick commits. Rendering and camera controls remain live.
 get holdTraffic(){return this.busy&&this.conflicts>=2;}
 get status(){return this.failed?'fallback':this.busy?'busy':'ready';}
 resetConflicts(){this.conflicts=0;}
 checkTimeout(now:number){if(this.pending&&now-this.pending.started>15000)this.fail('Simulation worker timed out');}
 record(event:SimulationEvent,before:World,after:World){
  const p=this.pending;if(!p||before===after)return;
  if(p.invalid||p.live!==before){p.invalid=true;return;}
  p.events.push(event);p.live=after;
 }
 run(w:World,seconds:number,roadBudget:number,resolve:Pending['resolve']):boolean{
  if(!this.worker||this.pending)return false;
  const id=++this.id;
  this.pending={id,base:w,live:w,events:[],invalid:false,started:performance.now(),resolve};
  const request:SimulationRequest={id,patch:worldPatch(this.remote,w),seconds,roadBudget};
  try{const start=performance.now();this.worker.postMessage(request);this.sendMs=performance.now()-start;return true;}catch(error){this.fail(error instanceof Error?error.message:String(error));return false;}
 }
 private decodePlan(wire:WirePlan):SimulationPlan{
  const {railNetwork,waterNetwork,railway,waterways,...rest}=wire;
  if(railNetwork)this.rail=railNetwork;
  if(waterNetwork){
   const tiles=waterNetwork.tiles??this.water?.tiles,gateways=waterNetwork.gateways??this.water?.gateways;
   if(!tiles||!gateways)throw Error('Missing water topology');
   const routes=waterNetwork.routes??(this.water&&tiles===this.water.tiles?this.water.routes:new Map());
   this.water={ports:waterNetwork.ports,tiles,gateways,routes};
  }
  if(!this.rail||!this.water)throw Error('Missing transport topology');
  return {...rest,railway:{...railway,network:this.rail},waterways:{...waterways,network:this.water}};
 }
 private receive(message:SimulationResponse){
  const p=this.pending;if(!p||message.id!==p.id)return;
  if('error' in message){this.fail(message.error);return;}
  let result:SimulationResult;const receiveStart=performance.now();
  try{
   const wire={...this.lastWire,...message.plan} as WirePlan;
    if(message.metricsPatch){if(!this.lastWire)throw Error('Missing metrics baseline');wire.metrics={...this.lastWire.metrics,...message.metricsPatch};}
    wire.railNetwork=message.plan.railNetwork;wire.waterNetwork=message.plan.waterNetwork;
    const world=applyWorldPatch(p.base,message.patch),plan=this.decodePlan(wire);
    this.lastWire=wire;
   this.remote=world;result={world,plan,changes:message.changes,tickMs:message.tickMs,economy:message.economy};
  }catch(error){this.fail(error instanceof Error?error.message:String(error));return;}
  this.receiveMs=performance.now()-receiveStart;this.workerCpuMs=message.workerCpuMs;this.waitMs=performance.now()-p.started;
  // Reconciliation is performed by commit(), synchronously inside resolve,
  // while the pending transaction is still accessible.
  try{p.resolve(result,this.waitMs);}finally{if(this.pending===p)this.pending=null;}
 }
 commit(result:SimulationResult,current:World):World|null{
  const p=this.pending;
  const start=performance.now();
  // Direct player edits invalidate speculative work, but should not trigger
  // the traffic hold used to resolve repeated cargo settlement conflicts.
  if(!p||p.invalid||p.live!==current){this.retries++;this.editRetries++;this.conflicts=0;this.syncMs=performance.now()-start;return null;}
  // A zero-time plan-only request does not modify authoritative state.
  if(result.world===p.base){this.conflicts=0;this.syncMs=performance.now()-start;return current;}
  let next=result.world;
  for(const event of p.events){const applied=applySimulationEvent(next,event);if(applied===next){this.retries++;this.eventRetries++;this.conflicts++;this.syncMs=performance.now()-start;return null;}next=applied;}
  this.conflicts=0;this.syncMs=performance.now()-start;return next;
 }
 private fail(message:string){
  this.failed=true;this.error=message;this.worker?.terminate();this.worker=null;
  const p=this.pending;this.pending=null;this.remote=null;this.rail=null;this.water=null;this.lastWire=null;
  p?.resolve(null,0);
 }
 dispose(){this.worker?.terminate();this.worker=null;this.pending=null;this.remote=null;this.rail=null;this.water=null;this.lastWire=null;}
}
