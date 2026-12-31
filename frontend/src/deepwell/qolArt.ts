import manifest from '../../../src/BlackjackCasino.Assets/Deepwell/QoL/atlas-manifest.json';
import {atlasStyle} from './expeditionArt';
import type {Frame} from './art';

const sheets = manifest.sheets;
type Sheet = keyof typeof sheets;
type Region = {rect:number[]; opaqueBounds:number[]; anchor:number[]};

export const qolFolder = '/deepwell/art/';
export function qolRegion(sheet:Sheet,id:string) {
  const region = (sheets[sheet].sprites as Record<string,Region>)[id];
  const frame = [region.rect[0],region.rect[1],region.rect[2],region.rect[3]] as Frame;
  return {frame,anchor:[(region.anchor[0]-frame[0])/frame[2],(region.anchor[1]-frame[1])/frame[3]] as [number,number]};
}

export function qolIcon(id:string) {
  for (const sheet of Object.keys(sheets) as Sheet[]) {
    const region = (sheets[sheet].sprites as Record<string,Region>)[id];
    if (region) return atlasStyle(qolFolder+sheet,...sheets[sheet].size as [number,number],[region.rect[0],region.rect[1],region.rect[2],region.rect[3]] as Frame);
  }
  return undefined;
}
