import manifest from '../../../src/BlackjackCasino.Assets/Deepwell/Industrial/atlas-manifest.json';
import {atlasStyle} from './expeditionArt';
import type {Frame} from './art';

export const industrialFolder = '/deepwell/art/';
type Sheet = {width:number; height:number; regions:Record<string,{rect:number[];base_anchor_px?:number[]}>};
const sheets: Record<string,Sheet> = manifest;

export function industrialRegion(sheet:string, id:string) {
  const spec = sheets[sheet];
  const source = spec.regions[id];
  const frame = source.rect as unknown as Frame;
  const [x,y,w,h] = frame;
  const [baseX,baseY] = source.base_anchor_px ?? [x+w/2,y+h];
  return {
    frame, anchor:[(baseX-x)/w,(baseY-y)/h] as const,
    style:atlasStyle(industrialFolder+sheet,spec.width,spec.height,frame),
  };
}

export const industrialItems: Record<string,string> = {
  quartz:'quartz', nickelOre:'nickel_ore', nickelBar:'nickel_bar', insulator:'quartz_insulator',
  alloyPlate:'alloy_plate', insulatedCable:'insulated_cable', crudeOil:'raw_oil', fuelCanister:'fuel_canister',
  industrialPack:'industrial_backpack',
};
export const industrialMachines: Record<string,string> = {
  industrialFurnace:'industrial_furnace', separator:'ore_separator', refinery:'refinery', pump:'oil_pump',
  generator:'oil_generator', tank:'fuel_tank', buffer:'energy_buffer', cage:'lift_cage', works:'power_distribution',
};
export const industrialBuildings: Record<string,string> = {
  shop:'trading_post', workshop:'workshop', depot0:'depot1_ruined', depot0ready:'depot1_repaired',
  depot1:'depot2_ruined', depot1ready:'depot2_repaired', depot2:'oil_depot_ruined',
  depot2ready:'oil_depot_repaired', lift:'lift_terminal',
};
export const industrialTerrain: Record<string,string> = {
  r:'deep_shale', q:'quartz_vein', k:'nickel_vein', a:'oil_shale', p:'oil_shale',
};

export function industrialIcon(id:string) {
  if (Object.hasOwn(industrialItems,id)) return industrialRegion('industrial-items.png',industrialItems[id]).style;
  if (Object.hasOwn(industrialMachines,id)) return industrialRegion('industrial-machines.png',industrialMachines[id]).style;
  if (Object.hasOwn(industrialBuildings,id)) return industrialRegion('buildings.png',industrialBuildings[id]).style;
  return null;
}
