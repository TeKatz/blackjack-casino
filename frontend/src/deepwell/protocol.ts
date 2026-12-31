import {readBindings} from './controls';
import type {Bindings} from './controls';
import {isRecord} from '../bridge/guards';

export const DEEPWELL_ID = 'deepwell';
export const DEEPWELL_ART = '/deepwell/art/menu-industrial.png';
export type Language = 'de' | 'en';
export const goalIds = ['walk','dig','rope','trade','gear','ore','solar','furnace','power','load','smelt','ingot',
  'depth','heart','find-depot','restore-depot','wire','cell','drill','bind','lower-depot','relic','survey',
  'find-works','find-quartz','find-nickel','build-separator','build-furnace','make-alloy','make-cable','repair-works',
  'repair-oil-depot','find-oil','refine-fuel','run-generator','ride-lift','focus-ii','deep-crystal','refine-crystal','repair-lab','thermal-ore',
  'thermal-lens','core-distributor','core-resonance','core-cooling','core-start','complete'] as const;
export type Goal = typeof goalIds[number];
const goals = new Set<unknown>(goalIds);
export type Cost = {item: string; count: number};
export type Depot = {x: number; y: number; repair: Cost[]};
export type Order = {id: string; cost: Cost[]; levels: number};
export type Expedition = {
  walked: boolean; usedWinch: boolean; visited: number; restored: number; drill: boolean; equipped: boolean;
  energy: number; range: number; battery: number; efficiency: number; speed: number;
  heartBound: boolean; relic: boolean; calibrated: boolean; reach: number; capacity: number; drain: number; work: number;
};
export type Item = {id: string; tile: string; hardness: number; price: number};
export type Recipe = {id: string; input: string; quantity: number; output: string; ticks: number; power: number; device: string};
export type Plant = {id:string; x:number; y:number; price:number; cost:Cost[]};
export type LiftStop = {id:string; x:number; y:number; depot:number};
export type Batch = {recipe:string; remaining:number; fast:boolean};
export type Machine = {running:boolean; input:Record<string,number>; queue:string[]; job:Batch | null};
export type Industry = {
  installed:string[]; machines:Record<string,Machine>; pumpRunning:boolean; pumpTicks:number;
  pumpReserve:number; pumpOutput:number; generatorOn:boolean; refineryFeed:boolean; fuel:number; fuelTicks:number; buffer:number;
  riding:boolean; load:number; generatedPower:number; bufferFlow:number; plantStatus:Record<string,string>; missingPower:Record<string,number>;
  plants:string[]; recipes:string[]; insurance:Record<string,number>; works:boolean;
};
export type Depths = {
  focus:boolean; foundCrystal:boolean; foundThermal:boolean; lens:boolean; crystalBatches:number; modules:number;
  starting:boolean; activationTicks:number; activated:boolean; finaleSeen:boolean; migrated:boolean; activeTicks:number; production:number;
};
export type GoalMaterial = Cost & {have:number};
export type Cell = {x:number;y:number};
export type RopeAim = Cell & {placeError:string | null;removeError:string | null};
export type RopeEffect = Cell & {revision:number;removed:boolean};
export type CoreModule = {id:string;bit:number;cost:Cost[]};
export type Catalog = {
  id: string; rows: string[]; width: number; height: number; surface: number;
  materials: Item[]; recipes: Recipe[]; pickPrices: number[]; packPrices: number[]; ropePrices: number[]; storagePrices: number[];
  solarPrice: number; furnacePrice: number; panelPower: number; ticksPerSecond: number;
  shopX: number; furnaceX: number; solarX: number[]; lowerCavernDepth: number; previousHeight:number; workshopX: number; depots: Depot[]; orders: Order[];
  plants:Plant[]; liftStops:LiftStop[]; queueLimit:number; inputLimit:number; pumpTray:number; pumpDuration:number;
  shaftX:number; furnaceUpgradePrice:number; solarUpgradePrice:number; scannerPrice:number;
  tankSize:number; fuelDuration:number; generatorPower:number; bufferLimit:number; bufferPower:number;
  crystalStart:number; thermalStart:number; coreX:number; coreY:number; coreDuration:number; corePower:number; coreModules:CoreModule[];
};
export type Terrain = {removed: number[]; ropes: number[]};
export type Notice = {revision: number; code: string; item: string | null; amount: number};
export type Run = {
  x: number; y: number; maxDepth: number; credits: number; pick: number; packLevel: number; winch: number;
  storageLevel: number; storageCapacity: number; storageUsed: number; smelterStorageBlocked: boolean;
  pack: Record<string, number>; warehouse: Record<string, number>; solar: (boolean | null)[];
  furnace: boolean; job: Batch | null; discovery: boolean;
  autoRope: boolean; atStation: boolean; power: number; facing: number;
  digX: number | null; digY: number | null; digProgress: number; notice: Notice;
  ropesUsed: number; packUsed: number; packCapacity: number; ropeCapacity: number;
  grounded: boolean; onRope: boolean; nearShop: boolean; nearFurnace: boolean; nearbySolar: number;
  solarUnlocked: boolean; furnaceUnlocked: boolean; goal: Goal; milestones: Goal[];
  expedition: Expedition; nearbyDepot: number; nearWorkshop: boolean; workshopUnlocked: boolean;
  upgradeStats: Record<'pick' | 'pack' | 'winch' | 'storage' | 'range' | 'battery' | 'efficiency' | 'speed', [number, number]>;
  industry: Industry; goalNeeds:Cost[]; nearbyPlant:string | null; nearbyLift:string | null; reachableLiftStops:string[];
  liftBlocks:Record<string,number>; unlockedLiftStops:LiftStop[];
  qol:{furnaceUpgrade:boolean;fastMode:boolean;solarUpgrades:number;scanner:boolean;shaftGuide:boolean;furnaceInput:Record<string,number>};
  panelPower:number[]; canBuyFurnaceUpgrade:boolean; toolAim:(Cell & {error:string|null}) | null;
  relicHints:(Cell & {id:string;strength:number})[];
  pin:MapPin|null; chart:{known:string; pin:MapPin|null}|null; operations:Operations|null;
  depths:Depths; nearCore:boolean; corePowered:boolean; estimatedSurplus:number; geothermalPower:number;
  ropeMode:boolean; ropeAim:RopeAim | null; ropeEffect:RopeEffect | null;
  goalLocation:Cell | null; goalMaterials:GoalMaterial[]; pendingUnlock:string | null; unseenUnlocks:string[];
  excavated:number; restoredStations:number; relics:number;
  drilling: boolean; charging: boolean; canCharge: boolean; beamX: number | null; beamY: number | null; rescueDepot: number;
};
export type SlotCard = {id:number; status:'empty'|'valid'|'invalid'|'unavailable'; name:string|null; savedAt:string|null;
  maxDepth:number|null; activeTicks:number|null; partialTime:boolean; lastActive:boolean};
export type MapPin = Cell & {name:string};
export type Operations = {
  powerAllocated:Record<string,number>; requested:Record<string,number>; gridAvailable:number; remainingGrid:number; gridDemand:number;
  production:{partialProduction:boolean; items:{item:string; total:number; recent:number}[]};
};
export type Snapshot = {
  version: 2; slots:SlotCard[]|null; activeSlot:number; intro:boolean; tutorialHidden:boolean; session: string; sequence: number; status: 'empty' | 'valid' | 'invalid' | 'unavailable';
  controls: Bindings; controlsNotice: string | null; saveSummary: {maxDepth:number; credits:number; goal:Goal; milestones:number; activated:boolean} | null; muted: boolean; saveFailed: boolean; run: Run | null; terrain: Terrain | null; catalog: Catalog | null;
};
export type DeepwellCommand = {
  command: string; name?:string; expected?:string; chart?:boolean; overview?:boolean; part?:string; amount?: number; key?: string; confirmed?: boolean; item?: string; slot?: number; horizontal?: number;
  vertical?: number; jump?: boolean; dig?: boolean; targetX?: number; targetY?: number; paused?: boolean; station?: boolean; aimOnly?:boolean;
};

function validCatalog(value: unknown): value is Catalog {
  if (!isRecord(value)) return false;
  const {width, height, rows} = value;
  return Number.isInteger(width) && typeof width === 'number' && width > 0 && width <= 64 &&
    Number.isInteger(height) && typeof height === 'number' && height > 0 && height <= 288 &&
    Array.isArray(rows) && rows.length === height && rows.every(row => typeof row === 'string' && row.length === width) &&
    [value.shopX, value.furnaceX, value.lowerCavernDepth, value.crystalStart, value.thermalStart, value.coreDuration].every(Number.isInteger) &&
    Array.isArray(value.solarX) && value.solarX.every(Number.isInteger) &&
    Array.isArray(value.coreModules) && Array.isArray(value.plants) && Array.isArray(value.liftStops) && Array.isArray(value.depots) && Array.isArray(value.orders) && Array.isArray(value.materials) && Array.isArray(value.recipes) &&
    Array.isArray(value.pickPrices) && Array.isArray(value.packPrices) && Array.isArray(value.ropePrices) && Array.isArray(value.storagePrices);
}

export function readReply(message: unknown): {snapshot: Snapshot; soundEnabled: boolean} | null {
  if (!isRecord(message) || message.type !== 'lobby.deepwell.snapshot' || !isRecord(message.data)) return null;
  const {snapshot, soundEnabled} = message.data;
  if (!isRecord(snapshot) || snapshot.version !== 2 || typeof snapshot.intro !== 'boolean' || typeof snapshot.tutorialHidden !== 'boolean'
      || (snapshot.slots !== null && (!Array.isArray(snapshot.slots) || snapshot.slots.length !== 5 || snapshot.slots.some((slot,i)=>!isRecord(slot) || slot.id!==i+1))) || typeof snapshot.session !== 'string' ||
      !/^[a-f0-9]{32}$/.test(snapshot.session) || !Number.isSafeInteger(snapshot.sequence) ||
      !['valid', 'empty', 'invalid', 'unavailable'].includes(String(snapshot.status)) ||
      !readBindings(snapshot.controls) || typeof snapshot.saveFailed !== 'boolean' || typeof snapshot.muted !== 'boolean' || typeof soundEnabled !== 'boolean' ||
      (snapshot.run !== null && (!isRecord(snapshot.run) || !isRecord(snapshot.run.notice) || !goals.has(snapshot.run.goal) || !isRecord(snapshot.run.expedition) || !isRecord(snapshot.run.industry)
        || !Array.isArray(snapshot.run.industry.installed) || !Array.isArray(snapshot.run.industry.plants)
        || !isRecord(snapshot.run.qol) || !Array.isArray(snapshot.run.relicHints) || !Array.isArray(snapshot.run.unlockedLiftStops) || !Array.isArray(snapshot.run.panelPower)
        || (snapshot.run.chart !== null && (!isRecord(snapshot.run.chart) || typeof snapshot.run.chart.known !== 'string' || !/^[A-Za-z0-9+/]{1540}[A-Za-z0-9+/]{2}==$/.test(snapshot.run.chart.known)))
        || !isRecord(snapshot.run.depths) || !Array.isArray(snapshot.run.goalMaterials)
        || !Array.isArray(snapshot.run.unseenUnlocks) || !Array.isArray(snapshot.run.milestones))) ||
      (snapshot.terrain !== null && (!isRecord(snapshot.terrain) || !Array.isArray(snapshot.terrain.removed) ||
        !Array.isArray(snapshot.terrain.ropes))) ||
      (snapshot.catalog !== null && !validCatalog(snapshot.catalog))) return null;
  return {snapshot: snapshot as Snapshot, soundEnabled};
}

export function deepwellLobbyMode(language: Language) {
  return {
    id: DEEPWELL_ID, title: 'Deepwell', category: language === 'de' ? 'Entspannt' : 'Relaxed',
    description: language === 'de'
      ? 'Erkunde deine eigene Mine, folge Erzadern und baue eine kleine Bergbaustation auf.'
      : 'Explore your own mine, follow ore veins and build up a small mining station.',
    enabled: true, secondary: false,
  };
}
