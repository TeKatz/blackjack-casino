import {earlySpec,BUILDINGS,NEIGHBORS,cellKey,groundFrontage,isRoad,frontageCells,isService,serviceRules,serviceTier,facilityRules,metroSpec,isRecreation,isUtility,UTILITY_RULES,accessLinks,isWaterBuilding} from './districtModel';
import type {Category,Cell,City,Kind,Lot,AccessLink} from './districtModel';
export type Zone='residential'|'commercial'|'industrial'|'nature'|'infrastructure'|'services'|'empty';
export type ViewMode='normal'|'zones'|'influence'|'services'|'land-value'|'utilities'|'population'|'quality'|'traffic'|'transit';
export type Side=0|1|2|3;
const categoriesByKind=new Map(BUILDINGS.map(b=>[b.id,b.category]));
export const categoryOf=(kind:Kind):Category=>categoriesByKind.get(kind)!;
const distance=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
export type Neighborhood={lot:Lot;zone:Zone;sides:readonly Zone[];same:number;roads:number;industry:number;green:boolean;recreation:boolean;commerce:boolean;industrialBonus:number;access?:AccessLink};
export const industrialJobs:Partial<Record<Kind,number>>={'district-food':12,'district-consumer':20,'district-industrial':16,'district-materials':16,'district-metals':28,'district-technology':48,'district-storage':6,farm:12,'fish-farm':6,workshop:8,warehouse:6,factory:20,logistics:30,'large-factory':55,'materials-plant':16,metalworks:28,'technology-plant':48,'distribution-center':36};
export const industryRate:Partial<Record<Kind,number>>={workshop:35,warehouse:20,factory:95,logistics:125,'large-factory':240,'materials-plant':65,metalworks:80,'technology-plant':110,'distribution-center':150};
export const jobsFor=(kind:Kind,tier:import('./districtModel').ServiceTier=1)=>earlySpec(kind)?.jobs??industrialJobs[kind]??(isUtility(kind)?UTILITY_RULES[kind].jobs:facilityRules(kind,tier)?.jobs??(kind==='passenger-station'?4:kind==='landmark-freight-hub'?36:kind==='freight-terminal'?6:kind==='cargo-harbor'?8:kind==='ferry-terminal'?4:kind==='airport-terminal'?24:kind==='airport-tower'?8:kind==='shop'?6:kind==='office'?20:kind==='office-tower'?64:kind==='business-skyscraper'?140:0));
export const isIndustrial=(kind:Kind)=>categoryOf(kind)==='industrial';
export const isLogistics=(kind:Kind)=>kind==='warehouse'||kind==='logistics'||kind==='tank'||kind==='distribution-center'||kind==='landmark-freight-hub'||kind==='freight-terminal'||kind==='cargo-harbor';
export function neighborhood(lot:Lot,index:ReadonlyMap<string,Lot>,access?:AccessLink):Neighborhood{
 const zone=categoryOf(lot.kind),neighbors=NEIGHBORS.map(d=>index.get(cellKey({x:lot.x+d.x,z:lot.z+d.z})));
 const sides:Zone[]=neighbors.map(n=>n?(((n.kind==='highway'||n.ramp!==undefined)&&zone!=='infrastructure'||categoryOf(n.kind)==='infrastructure'&&!isRoad(n.kind))?'empty':categoryOf(n.kind)):'empty');
 let green=false,recreation=false,commerce=false,industry=0;
 for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
  if(Math.abs(dx)+Math.abs(dz)>2||(!dx&&!dz))continue;
  const n=index.get(cellKey({x:lot.x+dx,z:lot.z+dz}));if(!n)continue;
  if(n.kind==='district-frontage')continue;const cat=categoryOf(n.kind);if(cat==='nature')green=true;if(isRecreation(n.kind))recreation=true;if(cat==='commercial')commerce=true;if(cat==='industrial'&&n.kind!=='tank'&&n.kind!=='farm'&&n.kind!=='farm-field'&&n.kind!=='fish-farm'&&(!isUtility(n.kind)||!UTILITY_RULES[n.kind].clean))industry++;
 }
 const same=sides.filter((s,i)=>s===zone&&neighbors[i]?.kind!=='district-frontage').length,directRoads=(lot.kind==='farm'||lot.kind==='research-center'||lot.kind==='landmark-freight-hub'||earlySpec(lot.kind)||metroSpec(lot.kind))?frontageCells(lot).filter(c=>{const r=index.get(cellKey(c));return !!r&&groundFrontage(r);}).length:sides.filter(s=>s==='infrastructure').length;
 const logistics=neighbors.filter(n=>n&&isLogistics(n.kind)).length;
 return {lot,zone,sides,same,roads:directRoads||Number(!!access),access,industry,green,recreation,commerce,industrialBonus:Math.min(.4,same*.06+logistics*.08)};
}
type Layout={index:ReadonlyMap<string,Lot>;lots:ReadonlyMap<string,Neighborhood>;components:ReadonlyMap<string,number>;counts:Record<Zone,number>};
const cached=new WeakMap<City,Layout>();
export function analyzeCity(city:City):Layout{
 const existing=cached.get(city);if(existing)return existing;
 const links=accessLinks(city),index=new Map(city.map(l=>[cellKey(l),l])),lots=new Map(city.map(l=>[cellKey(l),neighborhood(l,index,l.developer?links.get(cellKey(l)):undefined)]));
 const components=new Map<string,number>(),counts:Record<Zone,number>={residential:0,commercial:0,industrial:0,nature:0,infrastructure:0,services:0,empty:0};
 for(const [key,n] of lots){
  if(components.has(key))continue;
  const queue=[key];components.set(key,0);counts[n.zone]++;
  for(let i=0;i<queue.length;i++){
   const current=lots.get(queue[i])!;
   for(const d of NEIGHBORS){const k=cellKey({x:current.lot.x+d.x,z:current.lot.z+d.z});if(!components.has(k)&&lots.get(k)?.zone===n.zone){components.set(k,0);queue.push(k);}}
  }
  for(const k of queue)components.set(k,queue.length);
 }
 const result={index,lots,components,counts};cached.set(city,result);return result;
}
export function frontage(n:Neighborhood):number{
 // The manually selected rotation is retained unless a street is available.
 // A model's default frontage is +Z, corresponding to side 1.
 const facing=(n.lot.rotation+1)%4;
 if(n.lot.kind==='farm'||n.sides[facing]==='infrastructure'||!n.roads)return n.lot.rotation;
 const side=n.sides.findIndex(s=>s==='infrastructure');if(side>=0)return (side+3)%4;
 if(n.access){const parent=n.access.parent,i=NEIGHBORS.findIndex(d=>n.lot.x+d.x===parent.x&&n.lot.z+d.z===parent.z);if(i>=0)return (i+3)%4;}
 return n.lot.rotation;
}
export type Surface='soil'|'crop'|'cropGreen'|'cropGold'|'farmTrack'|'lawn'|'concrete'|'paving'|'path'|'fence'|'industrialFence'|'hedge'|'residentialZone'|'commercialZone'|'industrialZone'|'natureZone'|'serviceZone'|'policePad'|'firePad'|'healthPad'|'schoolPad'|'foundation'|'bridge'|'roadMark'|'highwayMark';
export type Detail={surface:Surface;x:number;z:number;width:number;depth:number;height:number;bottom:number};
export const zoneSurface:Partial<Record<Zone,Surface>>={residential:'residentialZone',commercial:'commercialZone',industrial:'industrialZone',nature:'natureZone',services:'serviceZone'};
export function lotDetails(n:Neighborhood,overlay=false):Detail[]{
 const {lot,zone,sides}=n;if(earlySpec(lot.kind)||zone==='infrastructure'||zone==='empty')return [];
 const result:Detail[]=[];
 const rect=(surface:Surface,x:number,z:number,width:number,depth:number,height=0,bottom=.002)=>result.push({surface,x:lot.x+x,z:lot.z+z,width,depth,height,bottom});
 if(!overlay&&(lot.kind==='farm'||lot.kind==='farm-field')){
  rect('soil',0,0,.98,.98);
  if(lot.kind==='farm-field'){
   // Soil and furrows stay flat; the original Nature Kit crops are instanced above them.
   for(const offset of [-.23,.23]){
    if(lot.rotation%2)rect('farmTrack',offset,0,.28,.94,0,.005);
    else rect('farmTrack',0,offset,.94,.28,0,.005);
   }
  }else{
   rect('farmTrack',0,0,.90,.90,0,.006);
  }
  return result;
 }
 if(!overlay&&isWaterBuilding(lot.kind)){if(n.roads&&lot.kind!=='floating-garden'&&lot.kind!=='navigation-buoy')for(const [i,d] of NEIGHBORS.entries())if(sides[i]==='infrastructure')rect('path',d.x*.44,d.z*.44,d.x?.12:.42,d.z?.12:.42,0,.005);return result;}
 const material:Surface=zone==='industrial'?'concrete':zone==='commercial'||zone==='services'?'paving':'lawn';
 rect(overlay?zoneSurface[zone]!:material,0,0,1,1);
 if(overlay)return result;
 if(zone==='nature'){if(isRecreation(lot.kind)){rect('path',0,0,.18,.98,0,.005);rect('path',0,0,.98,.18,0,.005);if(lot.kind==='civic-plaza'||lot.kind==='monument-garden'||lot.kind==='column-plaza')rect('paving',0,0,.76,.76,0,.006);}return result;}
 if(isService(lot.kind)){const pad:Surface=lot.kind==='police-station'?'policePad':lot.kind==='fire-station'?'firePad':lot.kind==='hospital'?'healthPad':'schoolPad';for(const d of NEIGHBORS)rect(pad,d.x*.46,d.z*.46,d.x?.065:.93,d.z?.065:.93,0,.009);const tier=serviceTier(lot);if(!overlay&&tier>1)for(let i=0;i<tier;i++){const x=(i-(tier-1)/2)*.14;rect(pad,x,.43,.09,.10,.045,.015);rect(pad,x,-.43,.09,.10,.045,.015);}}
 for(let i=0;i<4;i++){
  const side=sides[i],d=NEIGHBORS[i],alongX=d.x!==0;
  if(side===zone)continue;
  if(side==='infrastructure'){
   rect('path',d.x*.435,d.z*.435,alongX?.13:1,alongX?1:.13,0,.005);
   // Access strip toward the center of the plot; no boundary fence on street sides.
   rect('path',d.x*.30,d.z*.30,alongX?.38:.17,alongX?.17:.38,0,.006);
  }else if(zone==='residential'&&(side==='empty'||side==='industrial')){
   rect(side==='industrial'?'hedge':'fence',d.x*.485,d.z*.485,alongX?.025:.96,alongX?.96:.025,side==='industrial'?.095:.055,.008);
  }else if(zone==='industrial'&&side!=='commercial'){
   rect('industrialFence',d.x*.48,d.z*.48,alongX?.025:.96,alongX?.96:.025,.075,.008);
  }else if(zone==='commercial'||side==='commercial'){
   rect('path',d.x*.45,d.z*.45,alongX?.1:1,alongX?1:.1,0,.005);
  }
 }
 return result;
}
export function influence(source:Lot,target:Lot):'positive'|'negative'|'neutral'{
 const d=distance(source,target);if(!d||source.kind==='district-frontage'||target.kind==='district-frontage')return 'neutral';
 const a=categoryOf(source.kind),b=categoryOf(target.kind);
 if(d<=2&&((a==='residential'&&b==='industrial')||(a==='industrial'&&b==='residential')))return 'negative';
 if(d<=2&&((a==='residential'&&(b==='nature'||b==='commercial'))||(b==='residential'&&(a==='nature'||a==='commercial'))))return 'positive';
 if(d===1&&(a===b&&(a==='residential'||a==='industrial')||a==='infrastructure'||b==='infrastructure'))return 'positive';
 return 'neutral';
}
