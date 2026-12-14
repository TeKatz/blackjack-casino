import {BUILDINGS,at,cellKey,validCell,isAccessRoad,isRoad} from './districtModel';
import type {Cell,City,Lot,DistrictIndustryKind} from './districtModel';
import {GOODS,recipes} from './districtMarket';
import type {Good} from './districtMarket';
import {industryBlueprintUnlocked} from './districtProjects';
import {placement,ownsCell,orderLots} from './districtEconomy';
import type {World,Placement} from './districtEconomy';
import type {ZoneCell} from './districtZones';
import {cellTerrain} from './districtTerrain';

const names:Record<Good,[string,string]>={food:['Food District','Lebensmittelviertel'],consumer:['Consumer District','Konsumgüterviertel'],materials:['Materials District','Baustoffviertel'],industrial:['Industrial District','Industriegüterviertel'],metals:['Metals District','Metallviertel'],technology:['Technology District','Technologieviertel']};
// Acyclic, single-output recipes, with sufficient nominal upstream capacity.
const chains:Record<Good,readonly DistrictIndustryKind[]>={
 food:['district-food','district-food','district-food','district-food'],
 consumer:['district-food','district-consumer','district-consumer','district-consumer'],
 materials:['district-food','district-industrial','district-materials','district-materials','district-materials'],
 industrial:['district-food','district-industrial','district-industrial','district-industrial'],
 metals:['district-food','district-industrial','district-materials','district-metals','district-metals'],
 technology:['district-food','district-industrial','district-industrial','district-materials','district-metals','district-technology','district-technology']
};
export type IndustryBlueprint={id:Good;en:string;de:string;width:number;height:number;lots:readonly Lot[];access:readonly Cell[];cost:number;output:number};
export const INDUSTRY_BLUEPRINTS:readonly IndustryBlueprint[]=GOODS.map(id=>{
 const chain=[...chains[id],'district-storage' as const],width=Math.ceil(chain.length/2),height=3,lots:Lot[]=[];
 for(let x=0;x<width;x++)lots.push({x,z:1,kind:'road',rotation:1});
 chain.forEach((kind,i)=>lots.push({x:i%width,z:i<width?0:2,kind,rotation:i<width?0:2}));
 // Odd chains leave one empty roadside plot. Fill it with a non-producing,
 // zero-cost shell, not an additional factory or warehouse.
 if(chain.length%2)lots.push({x:width-1,z:2,kind:'district-frontage',rotation:2});
 return {id,en:names[id][0],de:names[id][1],width,height,lots,access:[{x:-1,z:1},{x:width,z:1}],cost:lots.reduce((sum,l)=>sum+(l.kind==='road'?BUILDINGS.find(b=>b.id==='road')!.cost:0),0),output:chain.reduce((sum,k)=>sum+(recipes[k]?.output[id]??0),0)};
});
export const industryBlueprint=(id:Good)=>INDUSTRY_BLUEPRINTS.find(b=>b.id===id)!;
export type IndustryBlueprintPlan={cells:readonly (Lot&{status:Placement|'existing'})[];cost:number;count:number;valid:boolean;reason:Placement;connections:readonly Cell[];streetConnection:boolean;previewCity:City;previewRoads:ReadonlySet<string>};
function transform(c:Cell,b:IndustryBlueprint,a:Cell,r:number):Cell{
 const x=c.x-Math.floor((b.width-1)/2),z=c.z-1;
 return {x:a.x+(r===0?x:r===1?-z:r===2?-x:z),z:a.z+(r===0?z:r===1?x:r===2?-z:-x)};
}
export function planIndustryBlueprint(w:World,id:Good,a:Cell,rotation:number):IndustryBlueprintPlan{
 const b=industryBlueprint(id),r=((Math.trunc(rotation)%4)+4)%4,unlocked=industryBlueprintUnlocked(w,id);
 const check=w.construction?.length?{...w,city:[...w.city,...w.construction.flatMap(orderLots)],construction:undefined}:w;
 const zoned=new Set((w.zones??[]).map(cellKey)),cells=b.lots.map(l=>{
  const c=transform(l,b,a,r),lot:Lot={...c,kind:l.kind,rotation:(l.rotation+r)%4},old=at(w.city,c);
  let status:Placement|'existing'=!unlocked?'locked':l.kind==='road'&&ownsCell(w,c)&&old&&isAccessRoad(old.kind)?'existing':zoned.has(cellKey(c))?'occupied':placement(check,c,l.kind,lot.rotation);
  // Private plants have no municipal construction cost.
  if(status==='funds'&&l.kind!=='road')status='ok';
  // Keep the entire footprint on dry, buildable land, including the internal road.
  if(status==='ok'&&cellTerrain(w,c).wet)status='water';
  return {...lot,status};
 });
 const added=cells.filter(c=>c.status!=='existing'),cost=w.mode==='sandbox'?0:added.filter(c=>c.kind==='road').reduce(sum=>sum+BUILDINGS.find(b=>b.id==='road')!.cost,0);
 const blocked=cells.find(c=>c.status!=='ok'&&c.status!=='existing'),reason:Placement=blocked&&blocked.status!=='existing'?blocked.status:cost>w.cash&&w.mode==='career'?'funds':'ok';
 const connections=b.access.map(c=>transform(c,b,a,r)).filter(c=>validCell(c,w.size)),streetConnection=connections.some(c=>{const l=at(w.city,c);return !!l&&isAccessRoad(l.kind);})||cells.some(c=>c.status==='existing');
 const previewCity:City=[...w.city,...cells.filter(c=>c.status==='ok').map(({status,...lot})=>lot)];
 return {cells,cost,count:added.length,valid:reason==='ok'&&added.length>0,reason,connections,streetConnection,previewCity,previewRoads:new Set(previewCity.filter(l=>isRoad(l.kind)).map(cellKey))};
}
export function buildIndustryBlueprint(w:World,id:Good,a:Cell,rotation:number):World{
 const p=planIndustryBlueprint(w,id,a,rotation);if(!p.valid)return w;
 const district=id+':'+a.x+':'+a.z+':'+(((Math.trunc(rotation)%4)+4)%4),roads:Lot[]=[],decorations:Lot[]=[],zones:ZoneCell[]=[];
 for(const c of p.cells){if(c.status!=='ok')continue;if(c.kind==='road')roads.push({x:c.x,z:c.z,kind:c.kind,rotation:c.rotation});else {zones.push({x:c.x,z:c.z,type:'industrial',density:3,specialization:{kind:c.kind as DistrictIndustryKind,product:id,district}});if(c.kind==='district-frontage')decorations.push({x:c.x,z:c.z,kind:c.kind,rotation:c.rotation,developer:true});}}
 return {...w,city:[...w.city,...roads,...decorations],zones:[...(w.zones??[]),...zones],cash:w.cash-p.cost};
}
