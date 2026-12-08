// Native map definitions are supplied by the Core; these stable bounds also validate offline artwork packages.
export const areaSizes={farm:[32,30],village:[52,36],woods:[36,28],home:[14,12],shop:[14,12],lakeside:[40,30],orchard:[32,28],highlands:[40,30],inn:[18,14],workshop:[16,12]} as const;
export type AreaId=keyof typeof areaSizes;
export const isArea=(v:unknown):v is AreaId=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(areaSizes,v);
export type Portal={id:string;x:number;z:number;to:AreaId;arrivalX:number;arrivalZ:number;en:string;de:string;opens:number;closes:number};
export type Scenery={slot:string;x:number;y:number};
export type Landmark={id:string;x:number;z:number;en:string;de:string};
export type ValleyMap={id:AreaId;en:string;de:string;width:number;height:number;indoor:boolean;tiles:string[];scenery:Scenery[];portals:Portal[];landmarks?:Landmark[]};
export const placementArea=(p:{area?:AreaId})=>p.area??'farm';
export const tileInArea=(area:AreaId,x:number,y:number)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<areaSizes[area][0]&&y<areaSizes[area][1];
export const sceneryIds=['prop-building-shop','prop-building-cottage','prop-lantern','prop-signpost','prop-interior-bed','prop-interior-table','prop-interior-shelf','prop-interior-counter','prop-interior-bench','prop-interior-rug','prop-shipping-bin','prop-building-rose','prop-building-timber','prop-building-slate','prop-building-manor','prop-building-workshop','prop-building-stone','prop-building-inn','prop-building-riverhouse','prop-building-garden','prop-town-flowers','prop-town-hedge','prop-poi-fountain','prop-poi-board','prop-poi-planter','prop-poi-picnic','prop-poi-reeds','prop-poi-crates','prop-poi-anvil','prop-poi-shrine','prop-poi-mushrooms','prop-poi-dock','prop-poi-boat','prop-poi-camp','prop-poi-rocks','prop-poi-well','prop-poi-beehive','prop-poi-flowerbed','prop-poi-appletree','prop-poi-standingstone','prop-poi-hearth','prop-poi-workbench','prop-farm-barrel','prop-farm-logstack','prop-farm-toolrack','prop-farm-sacks','prop-farm-trough','prop-farm-haybale','prop-farm-fence-post','prop-farm-scarecrow','prop-farm-flowerpot','prop-farm-bench','prop-farm-stump','prop-farm-bush','prop-farm-stones','prop-farm-birdhouse','prop-farm-lantern','prop-farm-grass','prop-farm-wildflowers','prop-farm-lilies'] as const;

export type Commerce='shop'|'shipping';
export function commerceTile(map?:ValleyMap):{kind:Commerce;x:number;z:number}|undefined{
 const kind=map?.id==='farm'?'shipping':map?.id==='shop'?'shop':undefined;
 if(!kind)return undefined;
 const o=map?.scenery.find(s=>s.slot===(kind==='shop'?'prop-interior-counter':'prop-shipping-bin'));
 return o?{kind,x:Math.floor(o.x/16),z:Math.floor(o.y/16)-1}:undefined;
}
