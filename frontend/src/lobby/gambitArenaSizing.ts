import type {UnitAtlas} from './gambitAssets';
import {idleFrames} from './gambitAssets';
export type FighterBounds={idleHeight:number;idleBottom:number;maxWidth:number;maxHeight:number};
/** Measure once per atlas, never resize based on the current animation frame. */
export function fighterBounds(atlas:UnitAtlas):FighterBounds{
 const idle=idleFrames(atlas),frames=Object.values(atlas.frames).flatMap(f=>f??[]);
 const first=idle[0];
 return {
  idleHeight:Math.max(1,...idle.map(f=>f.trim[3])),
  idleBottom:first?first.trim[1]+first.trim[3]-first.source[1]*.67:0,
  maxWidth:Math.max(1,...frames.map(f=>f.trim[2])),
  maxHeight:Math.max(1,...frames.map(f=>f.trim[3]))
 };
}
export function fighterScale(bounds:FighterBounds,laneWidth:number,height:number,multiplier:number){
 const usableHeight=Math.max(1,height-48);
 return Math.max(.001,Math.min(usableHeight*.82*multiplier/bounds.idleHeight,laneWidth*.80/bounds.maxWidth,usableHeight/bounds.maxHeight));
}
export function fighterAnchorY(bounds:FighterBounds,scale:number,floor:number,height:number,top:number,bottom:number){
 const min=Math.min(36,Math.max(0,height-12))-top*scale,max=height-12-bottom*scale;
 return Math.max(min,Math.min(floor-bounds.idleBottom*scale,max));
}
