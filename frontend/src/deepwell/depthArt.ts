import manifest from '../../../src/BlackjackCasino.Assets/Deepwell/Depths/atlas-manifest.json';
import {atlasStyle} from './expeditionArt';
import type {Frame} from './art';

export const depthsFolder = '/deepwell/art/';
export const finaleArt = depthsFolder + 'depths-finale.png';
type Sheet = {width:number;height:number;regions:Record<string,{rect:number[];base_anchor_px?:number[];opaque_bounds?:number[]}>};
const sheets:Record<string,Sheet> = manifest;

export function depthRegion(sheet:string,id:string,tight=false) {
  const {width,height,regions} = sheets[sheet];
  const region = regions[id];
  let frame = region.rect as unknown as Frame;
  if (tight && region.opaque_bounds) {
    const [x,y,w,h] = region.opaque_bounds;
    const left = Math.max(0,x-3), top = Math.max(0,y-3);
    frame = [left,top,Math.min(width,x+w+3)-left,Math.min(height,y+h+3)-top];
  }
  const [x,y,w,h] = frame;
  const [ax,ay] = region.base_anchor_px ?? [x+w/2,y+h];
  return {frame,anchor:[(ax-x)/w,(ay-y)/h] as const,style:atlasStyle(depthsFolder+sheet,width,height,frame)};
}

const items:Record<string,string> = {
  deepCrystal:'deep_crystal',thermalOre:'thermal_ore',refinedCrystal:'refined_crystal',thermalCeramic:'thermal_ceramic',
  thermalLens:'thermal_lens',focusII:'laser_focus_ii',energyDistributor:'energy_distributor_module',
  resonanceFocus:'resonance_focus_module',coolingModule:'cooling_module',
};
const structures:Record<string,string> = {
  depot3:'lab_ruined',depot3ready:'lab_repaired',labCharger:'thermal_charger',core:'core_inactive',
  coreOnline:'core_active',geothermal:'geothermal_distributor',
};
export const depthTerrain:Record<string,string> = {C:'deep_hard_rock',D:'deep_crystal_vein',H:'thermal_ore_vein',L:'thermal_ore_vein'};

export function depthIcon(id:string) {
  if (Object.hasOwn(items,id)) return depthRegion('depths-items.png',items[id]).style;
  if (Object.hasOwn(structures,id)) return depthRegion('depths-structures.png',structures[id]).style;
  return null;
}
