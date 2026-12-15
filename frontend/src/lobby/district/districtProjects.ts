import {researchAvailable,researchReward} from './districtResearch';
import {cellKey,accessCity,accessRoadKeys,at} from './districtModel';
import {metrics} from './districtEconomy';
import {hasExternalFreight} from './districtFreight';
import {GOODS,stock} from './districtMarket';
import type {Good,Stock,Shipment} from './districtMarket';
import type {World} from './districtEconomy';
import {projectAvailable} from './districtFlow';

export const PROJECTS=[
 {id:'regional-depot',en:'Regional freight depot',de:'Regionales Güterdepot',descriptionEn:'Expand the region’s road freight infrastructure.',descriptionDe:'Erweitere die regionale Straßenlogistik.',rank:3,required:stock(0,0,240,120),reward:3600},
 {id:'river-crossing',en:'Regional bridge',de:'Regionale Brücke',descriptionEn:'Supply materials and metals for a major river crossing.',descriptionDe:'Liefere Baustoffe und Metalle für eine große Flussquerung.',rank:4,required:stock(0,0,600,0,360),reward:9500},
 {id:'research-campus',en:'Regional research campus',de:'Regionaler Forschungscampus',descriptionEn:'Equip a new technology and research center.',descriptionDe:'Statte ein neues Technologie- und Forschungszentrum aus.',rank:5,required:stock(0,0,360,360,240,160),reward:18000}
] as const;
const LEGACY_NEIGHBOR_STAGES=[
 {good:'food',en:"The Settlement",de:"Die Siedlung",population:160,contracts:[{id:'neighbor-food-1',en:"Survey and foundations",de:"Vermessung und Fundamente",required:stock(1200,0,1800,0,0,0)},{id:'neighbor-food-2',en:"Farms and first homes",de:"Höfe und erste Wohnhäuser",required:stock(2400,600,1600,600,0,0)}]},
 {good:'consumer',en:"The Township",de:"Die Kleinstadt",population:480,contracts:[{id:'neighbor-consumer-1',en:"Main street",de:"Hauptstraße",required:stock(1800,1200,2400,800,0,0)},{id:'neighbor-consumer-2',en:"Local shopping district",de:"Lokales Handelsviertel",required:stock(2000,3200,2400,1400,0,0)}]},
 {good:'materials',en:"Infrastructure expansion",de:"Infrastrukturausbau",population:1000,contracts:[{id:'neighbor-materials-1',en:"Water and roads",de:"Wasser und Straßen",required:stock(1200,800,5000,1800,400,0)},{id:'neighbor-materials-2',en:"Public infrastructure",de:"Öffentliche Infrastruktur",required:stock(1800,1200,7000,2400,800,0)}]},
 {good:'industrial',en:"Industrial City",de:"Industriestadt",population:2200,contracts:[{id:'neighbor-industrial-1',en:"Industrial estate",de:"Industriegebiet",required:stock(2000,1500,5000,5200,1200,0)},{id:'neighbor-industrial-2',en:"Manufacturing hub",de:"Produktionszentrum",required:stock(2800,2400,6000,8000,2000,0)}]},
 {good:'metals',en:"Heavy industry",de:"Schwerindustrie",population:4200,contracts:[{id:'neighbor-metals-1',en:"Foundry foundations",de:"Fundamente der Metallwerke",required:stock(2400,1600,6000,4800,4200,0)},{id:'neighbor-metals-2',en:"Steel and logistics hub",de:"Stahl- und Logistikzentrum",required:stock(3000,2600,8000,6500,7200,600)}]},
 {good:'technology',en:"The Sister City",de:"Die Partnerstadt",population:7500,contracts:[{id:'neighbor-technology-1',en:"Research infrastructure",de:"Forschungsinfrastruktur",required:stock(3200,3000,8000,6500,5000,2800)},{id:'neighbor-technology-2',en:"Innovation metropolis",de:"Innovationsmetropole",required:stock(4000,4000,10000,8000,7000,6000)}]}
] as const;
export type NeighborProjectId=typeof LEGACY_NEIGHBOR_STAGES[number]['contracts'][number]['id'];
// Explicit endgame requirements, two contracts per stage. The primary product
// of each specialized district is deliberately a large share of its stage.
const revisedRequirements:Record<NeighborProjectId,Stock>={
 'neighbor-food-1':stock(10000,0,12000,3000),
 'neighbor-food-2':stock(14000,3000,6000,2000),
 'neighbor-consumer-1':stock(10000,20000,13000,7000),
 'neighbor-consumer-2':stock(8000,26000,10000,6000),
 'neighbor-materials-1':stock(8000,4000,58000,16000,1500),
 'neighbor-materials-2':stock(6000,6000,60000,12000,3500),
 'neighbor-industrial-1':stock(14000,10000,40000,75000,11000),
 'neighbor-industrial-2':stock(18000,12000,38000,70000,12000),
 'neighbor-metals-1':stock(18000,16000,50000,50000,110000,6000),
 'neighbor-metals-2':stock(20000,18000,40000,45000,117000,10000),
 'neighbor-technology-1':stock(24000,30000,80000,72000,65000,166000),
 'neighbor-technology-2':stock(28000,36000,76000,68000,60000,170000)
};
export const NEIGHBOR_STAGES=LEGACY_NEIGHBOR_STAGES.map(stage=>({...stage,contracts:stage.contracts.map(c=>({...c,required:revisedRequirements[c.id]}))}));
const legacyRequired=Object.fromEntries(LEGACY_NEIGHBOR_STAGES.flatMap(s=>s.contracts.map(c=>[c.id,c.required]))) as Record<NeighborProjectId,Stock>;
export type ProjectId=typeof PROJECTS[number]['id']|NeighborProjectId;
export type ProjectDefinition={id:ProjectId;en:string;de:string;descriptionEn:string;descriptionDe:string;rank:number;required:Stock;reward:number};
export const NEIGHBOR_PROJECTS:readonly ProjectDefinition[]=NEIGHBOR_STAGES.flatMap<ProjectDefinition>(stage=>stage.contracts.map(c=>({...c,descriptionEn:stage.en+' · External settlement development',descriptionDe:stage.de+' · Externe Siedlungsentwicklung',rank:8,reward:0})));
export const ALL_PROJECTS:readonly ProjectDefinition[]=[...PROJECTS,...NEIGHBOR_PROJECTS];
export const neighborAvailable=(w:World)=>researchAvailable(w);
// Previous saves retain their earned blueprints; new cities receive all six from the center.
export const legacyBlueprint=(w:World,good:Good)=>!!w.projects?.legacyBlueprints?.includes(good);
export const neighborUnlocked=(w:World)=>neighborAvailable(w)&&(researchReward(w)||!!w.projects?.legacyNeighborAccess);
export const nextNeighborProject=(s:ProjectState)=>NEIGHBOR_PROJECTS.find(p=>!projectComplete(p.id,s));
export const neighborStage=(s:ProjectState)=>NEIGHBOR_STAGES.filter(stage=>stage.contracts.every(c=>projectComplete(c.id,s))).length;
export function industryBlueprintUnlocked(w:World,good:Good){return researchReward(w)||legacyBlueprint(w,good);}
export function neighborRequirements(w:World,id:ProjectId,m=metrics(w)){
 const index=NEIGHBOR_STAGES.findIndex(s=>s.contracts.some(c=>c.id===id));if(index<0)return null;
 const good=NEIGHBOR_STAGES[index].good,target=[1,2,3,4,5,6][index],rateTarget=[80,140,220,280,220,200][index];
 const city=accessCity(w.city,w.zones),byDistrict=new Map<string,{planned:number;built:number;staffed:number;output:boolean;storage:boolean}>();
 // Decorative frontage has no workforce, utilities or production. It is not
 // part of the operational contract, even in migrated or partially built districts.
 for(const z of w.zones??[]){const s=z.specialization;if(!s||s.product!==good||s.kind==='district-frontage')continue;const d=byDistrict.get(s.district)??{planned:0,built:0,staffed:0,output:false,storage:false};d.planned++;const l=at(city,z);if(l?.kind===s.kind){d.built++;const key=cellKey(l),staff=m.population.staffing.get(key)??0,utility=m.utilities.lots.get(key);if(staff>=.5&&utility&&Math.min(utility.power,utility.water)>=.65&&accessRoadKeys(city,l).length){d.staffed++;if(s.kind==='district-storage')d.storage=true;else if(s.kind==='district-'+good)d.output=true;}}byDistrict.set(s.district,d);}
 const count=[...byDistrict.values()].filter(d=>d.planned>=5&&d.built===d.planned&&d.staffed===d.planned&&d.output&&d.storage).length;
 const rate=m.market.goods[good].production,external=hasExternalFreight(w);
 return {good,count,target,rate,rateTarget,external,ready:count>=target&&rate>=rateTarget&&external};
}
export function contractAvailable(w:World,id:ProjectId){const p=projectDefinition(id);if(!p)return false;return id.startsWith('neighbor-')?neighborUnlocked(w)&&nextNeighborProject(w.projects??initialProjects())?.id===id&&(w.mode==='sandbox'||!!neighborRequirements(w,id)?.ready):w.chapter===undefined&&w.landmarkBridge===undefined&&projectAvailable(w,p.rank);}
export type ProjectState={active:ProjectId|null;delivered:Partial<Record<ProjectId,Stock>>;paused:boolean;neighborBalance?:2;legacyBlueprints?:Good[];legacyNeighborAccess?:true};
export const initialProjects=():ProjectState=>({active:null,delivered:{},paused:false});
// Old abstract orders are retired when opening a city. Preserve their delivered
// goods as regional progression, and leave completed historical achievements intact.
export function retireStandardProjects(w:World):World{
 const s=w.projects,id=s?.active;
 if(!s||!id||id.startsWith('neighbor-'))return w;
 const delivered={...s.delivered},amount=GOODS.reduce((n,g)=>n+(delivered[id]?.[g]??0),0);delete delivered[id];
 return {...w,projects:{...s,active:null,paused:false,delivered},...(amount?{regionalTrade:Math.min(1e9,(w.regionalTrade??0)+amount)}:{})};
}
export const projectDefinition=(id:unknown)=>ALL_PROJECTS.find(p=>p.id===id);
export function projectComplete(id:ProjectId,s:ProjectState){
 const p=projectDefinition(id)!;return GOODS.every(g=>(s.delivered[id]?.[g]??0)>=p.required[g]-1e-8);
}
export function projectProgress(id:ProjectId,s:ProjectState){
 const p=projectDefinition(id)!;return Math.min(1,GOODS.reduce((n,g)=>n+Math.min(p.required[g],s.delivered[id]?.[g]??0),0)/GOODS.reduce((n,g)=>n+p.required[g],0));
}
export function projectRemaining(w:World,id:ProjectId,g:Good){return Math.max(0,projectDefinition(id)!.required[g]-(w.projects?.delivered[id]?.[g]??0));}
export function acceptProject(w:World,id:ProjectId):World{
 const p=projectDefinition(id),s=w.projects??initialProjects();if(!p||s.active||projectComplete(id,s)||!contractAvailable(w,id))return w;
 return {...w,projects:{...s,active:id,paused:false,...(id.startsWith('neighbor-')?{neighborBalance:2 as const}:{})}};
}
export function toggleProjectPause(w:World):World{
 if(!w.projects?.active)return w;
 return {...w,projects:{...w.projects,paused:!w.projects.paused}};
}
export function canCreditProject(w:World,c:Shipment):boolean{
 const s=w.projects,p=projectDefinition(c.projectId);
 return !!p&&s?.active===p.id&&c.from!==null&&c.to===null&&GOODS.includes(c.good)&&Number.isFinite(c.amount)&&c.amount>0&&c.amount<=projectRemaining(w,p.id,c.good)+1e-8;
}
export function creditProject(w:World,c:Shipment):World{
 if(!canCreditProject(w,c))return w;
 const s=w.projects!,p=projectDefinition(c.projectId)!,delivered={...s.delivered,[p.id]:{...(s.delivered[p.id]??stock()),[c.good]:Math.min(p.required[c.good],(s.delivered[p.id]?.[c.good]??0)+c.amount)}};
 const next:ProjectState={...s,delivered};
 if(projectComplete(p.id,next)){next.active=null;next.paused=false;return {...w,projects:next,cash:w.mode==='career'?Math.min(1e9,w.cash+p.reward):w.cash};}
 return {...w,projects:next};
}
export function decodeProjects(raw:unknown):ProjectState|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const s=raw as ProjectState;
 if(typeof s.paused!=='boolean'||(s.active!==null&&!projectDefinition(s.active))||!s.delivered||typeof s.delivered!=='object'||Array.isArray(s.delivered))return null;
 const delivered:ProjectState['delivered']={};
 if(s.neighborBalance!==undefined&&s.neighborBalance!==2)return null;
 if(s.legacyBlueprints!==undefined&&(!Array.isArray(s.legacyBlueprints)||new Set(s.legacyBlueprints).size!==s.legacyBlueprints.length||!s.legacyBlueprints.every(g=>GOODS.includes(g))))return null;
 if(s.legacyNeighborAccess!==undefined&&s.legacyNeighborAccess!==true)return null;
 const legacy=!s.neighborBalance,legacyDone=new Set<NeighborProjectId>();
 for(const [id,value] of Object.entries(s.delivered)){
  const p=projectDefinition(id);if(!p||!value||typeof value!=='object')return null;
  const old=legacy?legacyRequired[id as NeighborProjectId]:undefined,limit=old??p.required;
  if(!GOODS.every(g=>Number.isFinite(value[g])&&value[g]>=0&&value[g]<=limit[g]+1e-8))return null;
  if(old&&GOODS.every(g=>value[g]>=old[g]-1e-8)){legacyDone.add(id as NeighborProjectId);delivered[p.id]={...p.required};}else delivered[p.id]={...value};
 }
 const hasNeighbor=!!s.active?.startsWith('neighbor-')||Object.keys(delivered).some(id=>id.startsWith('neighbor-'));
 const legacyBlueprints=legacy?LEGACY_NEIGHBOR_STAGES.filter(stage=>stage.contracts.every(c=>legacyDone.has(c.id))).map(stage=>stage.good):s.legacyBlueprints;
 const result:ProjectState={active:s.active,paused:s.paused,delivered,...(hasNeighbor||s.neighborBalance?{neighborBalance:2 as const}:{}),...(legacyBlueprints?.length?{legacyBlueprints:[...legacyBlueprints]}:{}),...(s.legacyNeighborAccess||legacy&&hasNeighbor?{legacyNeighborAccess:true as const}:{})};
 if(s.active===null&&s.paused||s.active&&projectComplete(s.active,result))return null;
 if(ALL_PROJECTS.some(p=>delivered[p.id]&&!projectComplete(p.id,result)&&s.active!==p.id))return null;
 // Neighbor contracts are sequential, including partially delivered saves.
 let unfinished=false;for(const p of NEIGHBOR_PROJECTS){if(unfinished&&(delivered[p.id]||result.active===p.id))return null;if(!projectComplete(p.id,result))unfinished=true;}
 return result;
}
