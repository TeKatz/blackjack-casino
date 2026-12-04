// Native map definitions are supplied by the Core; these stable bounds also validate offline artwork packages.
export const areaSizes={farm:[18,18],village:[32,24],woods:[36,28],home:[14,12],shop:[14,12]} as const;
export type AreaId=keyof typeof areaSizes;
export const isArea=(v:unknown):v is AreaId=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(areaSizes,v);
export type Portal={id:string;x:number;z:number;to:AreaId;arrivalX:number;arrivalZ:number;en:string;de:string;opens:number;closes:number};
export type Scenery={slot:string;x:number;y:number};
export type ValleyMap={id:AreaId;en:string;de:string;width:number;height:number;indoor:boolean;tiles:string[];scenery:Scenery[];portals:Portal[]};
export const placementArea=(p:{area?:AreaId})=>p.area??'farm';
export const tileInArea=(area:AreaId,x:number,y:number)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<areaSizes[area][0]&&y<areaSizes[area][1];
export const sceneryIds=['prop-building-shop','prop-building-cottage','prop-lantern','prop-signpost','prop-interior-bed','prop-interior-table','prop-interior-shelf','prop-interior-counter','prop-interior-bench','prop-interior-rug'] as const;
