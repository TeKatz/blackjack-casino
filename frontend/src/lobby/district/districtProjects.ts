import {GOODS,stock} from './districtMarket';
import type {Good,Stock,Shipment} from './districtMarket';
import type {World} from './districtEconomy';
import {projectRank} from './districtFlow';

export const PROJECTS=[
 {id:'regional-depot',en:'Regional freight depot',de:'Regionales Güterdepot',descriptionEn:'Expand the region’s road freight infrastructure.',descriptionDe:'Erweitere die regionale Straßenlogistik.',rank:3,required:stock(0,0,240,120),reward:3600},
 {id:'river-crossing',en:'Regional bridge',de:'Regionale Brücke',descriptionEn:'Supply materials and metals for a major river crossing.',descriptionDe:'Liefere Baustoffe und Metalle für eine große Flussquerung.',rank:4,required:stock(0,0,600,0,360),reward:9500},
 {id:'research-campus',en:'Regional research campus',de:'Regionaler Forschungscampus',descriptionEn:'Equip a new technology and research center.',descriptionDe:'Statte ein neues Technologie- und Forschungszentrum aus.',rank:5,required:stock(0,0,360,360,240,160),reward:18000}
] as const;
export type ProjectId=typeof PROJECTS[number]['id'];
export type ProjectState={active:ProjectId|null;delivered:Partial<Record<ProjectId,Stock>>;paused:boolean};
export const initialProjects=():ProjectState=>({active:null,delivered:{},paused:false});
export const projectDefinition=(id:unknown)=>PROJECTS.find(p=>p.id===id);
export function projectComplete(id:ProjectId,s:ProjectState){
 const p=projectDefinition(id)!;return GOODS.every(g=>(s.delivered[id]?.[g]??0)>=p.required[g]-1e-8);
}
export function projectProgress(id:ProjectId,s:ProjectState){
 const p=projectDefinition(id)!;return Math.min(1,GOODS.reduce((n,g)=>n+Math.min(p.required[g],s.delivered[id]?.[g]??0),0)/GOODS.reduce((n,g)=>n+p.required[g],0));
}
export function projectRemaining(w:World,id:ProjectId,g:Good){return Math.max(0,projectDefinition(id)!.required[g]-(w.projects?.delivered[id]?.[g]??0));}
export function acceptProject(w:World,id:ProjectId):World{
 const p=projectDefinition(id),s=w.projects??initialProjects();if(!p||s.active||projectComplete(id,s)||(w.mode==='career'&&w.rank<projectRank(w,p.rank)))return w;
 return {...w,projects:{...s,active:id,paused:false}};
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
 for(const [id,value] of Object.entries(s.delivered)){
  const p=projectDefinition(id);if(!p||!value||typeof value!=='object'||!GOODS.every(g=>Number.isFinite(value[g])&&value[g]>=0&&value[g]<=p.required[g]+1e-8))return null;delivered[p.id]={...value};
 }
 const result:ProjectState={active:s.active,paused:s.paused,delivered};
 if(s.active===null&&s.paused||s.active&&projectComplete(s.active,result))return null;
 if(PROJECTS.some(p=>delivered[p.id]&&!projectComplete(p.id,result)&&s.active!==p.id))return null;
 return result;
}
