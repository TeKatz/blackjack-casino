import {architectureHash,architectureDistrict,cellKey,visualVariantCount} from './districtModel';
import type {Cell,Kind,Lot} from './districtModel';

type Tint=readonly [number,number,number];
export type UrbanAppearance={scale:number;tint:Tint;garden:boolean;corner:0|1|2|3};
const RESIDENTIAL=new Set<Kind>(['house-a','house-b','house-c','house-d','house-e','house-f','house-g','apartment-tower','residential-skyscraper']);
const COMMERCIAL=new Set<Kind>(['shop','office','office-tower','business-skyscraper']);
const HIGH_RISE=new Set<Kind>(['apartment-tower','residential-skyscraper','office-tower','business-skyscraper']);
const palettes:readonly (readonly Tint[])[]=[
 [[.97,.94,.87],[1,.98,.92],[.91,.88,.82]], // warm stone
 [[.86,.94,1],[.94,.98,1],[.83,.89,.94]], // cool glass
 [[.89,.96,.89],[.97,1,.95],[.94,.95,.86]], // garden district
 [[.91,.91,.95],[.96,.97,.99],[.86,.88,.92]] // metropolitan neutral
];
export function urbanAppearance(lot:Lot,seed:number):UrbanAppearance|null{
 if(visualVariantCount(lot.kind)<2)return null;
 const h=architectureHash(lot.x,lot.z,seed^0x21c3a9d),theme=architectureDistrict(lot.x,lot.z,seed);
 const urban=RESIDENTIAL.has(lot.kind)||COMMERCIAL.has(lot.kind),high=HIGH_RISE.has(lot.kind);
 // Quantized scales keep instancing batches bounded. The source meshes
 // themselves already have different building heights and silhouettes.
 const scale=urban?(high?[.70,.80,.90]:[.72,.80,.88])[(h>>>5)%3]:[.78,.86,.92][(h>>>5)%3];
 const tint=urban?palettes[theme][(h>>>11)%3]:([[.94,.94,.91],[.89,.93,.97],[.96,.91,.85]] as const)[(h>>>11)%3];
 const garden=urban&&scale<=.80&&(h>>>17)%5<(theme===2?3:2);
 return {scale,tint,garden,corner:((h>>>23)%4) as 0|1|2|3};
}
export type UrbanComplex={anchor:Cell;members:readonly Lot[];model:string;scale:number};
// Visual aggregation is intentionally not a new economic building. Four
// independent, matching developed lots form one coherent 2x2 structure.
// Fixed anchors guarantee disjoint groups, even after incremental updates.
export function urbanComplexAt(index:ReadonlyMap<string,Lot>,anchor:Lot,seed:number):UrbanComplex|null{
 if(!anchor.developer||anchor.level||anchor.x%2||anchor.z%2||!HIGH_RISE.has(anchor.kind))return null;
 const hash=architectureHash(anchor.x,anchor.z,seed^0x18a46b7);
 if(hash%100>=42)return null;
 const members:Lot[]=[];
 for(let dz=0;dz<2;dz++)for(let dx=0;dx<2;dx++){
  const l=index.get(cellKey({x:anchor.x+dx,z:anchor.z+dz}));
  if(!l||l.kind!==anchor.kind||!l.developer||l.level)return null;
  members.push(l);
 }
 const residential=RESIDENTIAL.has(anchor.kind),court=((hash>>>10)&3)===0;
 return {anchor:{x:anchor.x,z:anchor.z},members,model:residential?(court?'urban-residential-court':'urban-residential-complex'):(court?'urban-business-court':'urban-business-complex'),scale:1.75};
}
