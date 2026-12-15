import {cellKey} from './districtModel';
import type {Cell,Lot} from './districtModel';
import {shoreBerth} from './districtWaterNetwork';
import {terrainHeight,WATER} from './districtTerrain';
import type {Landscape} from './districtTerrain';
export type ShorePart={id:string;x:number;z:number;turn:number;scale:number;lift:number;height:number;heights?:readonly [number,number,number,number]};
export const shoreTurn=(lot:Cell,berth:Cell)=>berth.x>lot.x?3:berth.x<lot.x?1:berth.z>lot.z?0:2;
// Mesh +Z faces the berth. Interpolate the actual terrain profile in short
// sections using the existing road-height shader, with no simulation tiles.
export function shoreParts(land:Landscape,lot:Lot,occupied:ReadonlyMap<string,unknown>):ShorePart[]{
 const berth=shoreBerth(land,lot,c=>occupied.has(cellKey(c)));if(!berth)return [];
 const distance=Math.abs(berth.x-lot.x)+Math.abs(berth.z-lot.z),dx=(berth.x-lot.x)/distance,dz=(berth.z-lot.z)/distance;
 const leisure=lot.kind==='waterfront-pier',turn=shoreTurn(lot,berth);
 const start=.38,end=distance-.38,length=end-start,steps=Math.max(1,Math.ceil(length/.60)),parts:ShorePart[]=[];
 const deck=(d:number)=>Math.max(WATER+.045,terrainHeight(land,lot.x+dx*d,lot.z+dz*d)+.025);
 for(let i=0;i<steps;i++){
  const a=start+length*i/steps,b=start+length*(i+1)/steps,m=(a+b)/2,scale=b-a+.025;
  const y0=deck(a),y1=deck(b),slope=(y1-y0)/(b-a),mid=(y0+y1)/2;
  const corner=(x:number,z:number)=>mid+slope*(x*dx+z*dz);
  parts.push({id:leisure?'district-shore-leisure-link':'district-shore-service-link',x:lot.x+dx*m,z:lot.z+dz*m,turn,scale,lift:0,height:mid,heights:[corner(-.5,-.5),corner(.5,-.5),corner(-.5,.5),corner(.5,.5)]});
 }
 const h=deck(end),x=lot.x+dx*end,z=lot.z+dz*end;
 parts.push({id:leisure?'district-shore-leisure-head':'district-shore-service-head',x,z,turn,scale:.66,lift:h-.025,height:h});
 return parts;
}
