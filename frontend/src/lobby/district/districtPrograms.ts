import type {World,Metrics} from './districtEconomy';
import {accessCity,accessRoadKeys,isRecreation,SERVICE_KINDS} from './districtModel';
import {GOODS,recipes} from './districtMarket';
import type {Shipment} from './districtMarket';
import {PROJECTS,initialProjects,projectComplete} from './districtProjects';
import {hasExternalFreight} from './districtFreight';

export type ChapterProgramState={phase:number;goods:number;riders:number;waterGoods:number};
export type ProgramRow={id:string;en:string;de:string;target:number;value:number;unit:''|'%'|'$'};
type Definition={en:string;de:string;descriptionEn:string;descriptionDe:string;cost:number};
export const PROGRAMS:readonly Definition[]=[
 {en:'Found a functioning community',de:'Eine funktionierende Gemeinde',descriptionEn:'Finance a settlement with accessible jobs and streets.',descriptionDe:'Finanziere eine Siedlung mit erreichbaren Arbeitsplätzen und Straßen.',cost:350},
 {en:'Neighborhood development initiative',de:'Programm für lebendige Quartiere',descriptionEn:'Create attractive neighborhoods with parks and local employment.',descriptionDe:'Entwickle attraktive Quartiere mit Parks und lokalen Arbeitsplätzen.',cost:900},
 {en:'Public service expansion',de:'Kommunales Dienstleistungsprogramm',descriptionEn:'Establish more than one effective public service.',descriptionDe:'Etabliere mehrere tatsächlich wirksame öffentliche Dienste.',cost:1800},
 {en:'Municipal infrastructure plan',de:'Kommunaler Infrastrukturplan',descriptionEn:'Build enough connected power and water capacity for the growing city.',descriptionDe:'Baue ausreichend angeschlossene Strom- und Wasserkapazität auf.',cost:3000},
 {en:'Local supply initiative',de:'Lokale Versorgungsoffensive',descriptionEn:'Prove that local production works through actual deliveries.',descriptionDe:'Beweise durch tatsächlich angekommene Lieferungen, dass die lokale Produktion funktioniert.',cost:6000},
 {en:'Integrated logistics network',de:'Integriertes Logistiknetz',descriptionEn:'Deliver to businesses and processors, not just warehouses.',descriptionDe:'Beliefere Betriebe und Verarbeiter statt nur Lager.',cost:10000},
 {en:'Metropolitan mobility initiative',de:'Städtische Mobilitätsoffensive',descriptionEn:'Carry real passengers on operating bus or rail lines.',descriptionDe:'Befördere echte Fahrgäste auf funktionierenden Bus- oder Bahnlinien.',cost:18000},
 {en:'Waterfront or inland resilience',de:'Uferentwicklung oder Binnenversorgung',descriptionEn:'Choose a productive waterfront or a reliable inland water reserve.',descriptionDe:'Entwickle ein produktives Ufer oder eine zuverlässige Wasserreserve im Landesinneren.',cost:26000},
 {en:'Quality of urban life',de:'Lebensqualität in der Großstadt',descriptionEn:'Develop attractive neighborhoods with jobs and reliable utilities.',descriptionDe:'Entwickle attraktive Quartiere mit Arbeitsplätzen und zuverlässiger Versorgung.',cost:42000},
 {en:'Regional development partnership',de:'Regionale Entwicklungspartnerschaft',descriptionEn:'Trade goods with the region and sustain employment.',descriptionDe:'Handle Waren mit der Region und sichere Arbeitsplätze.',cost:65000}
];
const active=(w:World)=>w.mode==='career'&&w.chapter!==undefined&&w.chapter>=0&&w.chapter<PROGRAMS.length;
const pct=(n:number,d:number)=>d>0?100*n/d:0;
const bound=(n:number)=>Math.max(0,Math.min(1,n));
type QualityContext=Pick<Metrics,'population'|'urban'|'utilities'|'services'>;
export function homeDevelopmentQuality(m:QualityContext,key:string):number{
 const home=m.population.homes.get(key),land=m.urban.values.get(key)??50;
 const employment=home?.workers?home.employed/home.workers:.75;
 const utility=m.utilities.lots.get(key)??m.utilities.coverage,service=m.services.homes.get(key);
 const coverage=service?SERVICE_KINDS.reduce((n,k)=>n+service[k],0)/SERVICE_KINDS.length:0;
 return Math.round(55*bound(land/100)+25*bound(employment)+15*bound((utility.power+utility.water)/2)+5*bound(coverage));
}
export function qualityShare(m:QualityContext,threshold:number):number{
 let residents=0,qualified=0;
 for(const [key,h] of m.population.homes){residents+=h.residents;if(homeDevelopmentQuality(m,key)>=threshold)qualified+=h.residents;}
 return Math.floor(pct(qualified,residents));
}
export function fundChapterProgram(w:World):World{
 if(!active(w)||w.chapterProgram||w.cash<PROGRAMS[w.chapter!].cost)return w;
 return {...w,cash:w.cash-PROGRAMS[w.chapter!].cost,chapterProgram:{phase:w.chapter!,goods:0,riders:0,waterGoods:0}};
}
export function noteProgramDelivery(w:World,c:Shipment,transport:'road'|'rail'|'water'='road'):World{
 const p=w.chapterProgram;if(!active(w)||!p||p.phase!==w.chapter||!Number.isFinite(c.amount)||c.amount<=0)return w;
 if((p.phase===4&&c.from!==null&&c.to!==null&&c.fromKind&&recipes[c.fromKind]&&!recipes[c.fromKind]!.warehouse)||(p.phase===5&&c.from!==null&&c.to!==null&&c.toKind&&recipes[c.toKind]&&!recipes[c.toKind]!.warehouse))return {...w,chapterProgram:{...p,goods:Math.min(1e9,p.goods+c.amount)}};
 if(p.phase===9&&!c.projectId&&(c.from===null||c.to===null))return {...w,chapterProgram:{...p,goods:Math.min(1e9,p.goods+c.amount)}};
 if(p.phase===7&&transport==='water')return {...w,chapterProgram:{...p,waterGoods:Math.min(1e9,p.waterGoods+c.amount)}};
 return w;
}
export function noteProgramRiders(w:World,riders:number):World{
 const p=w.chapterProgram;if(!active(w)||!p||p.phase!==6||w.chapter!==6||!Number.isFinite(riders)||riders<1)return w;
 return {...w,chapterProgram:{...p,riders:Math.min(1e9,p.riders+Math.floor(riders))}};
}
export function decodeChapterProgram(raw:unknown,chapter:number):ChapterProgramState|null{
 if(!raw||typeof raw!=='object'||chapter<0||chapter>=PROGRAMS.length)return null;
 const p=raw as Partial<ChapterProgramState>;
 const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9;
 if(p.phase!==chapter||!valid(p.goods)||!valid(p.riders)||!Number.isInteger(p.riders)||!valid(p.waterGoods))return null;
 return {phase:chapter,goods:p.goods,riders:p.riders,waterGoods:p.waterGoods};
}
export function chapterProgramProgress(w:World,m:Metrics,index=w.chapter??0){
 const definition=PROGRAMS[index];if(!definition)return null;
 const done=w.chapter!==undefined&&index<w.chapter,current=active(w)&&index===w.chapter;
 const p=current&&w.chapterProgram?.phase===index?w.chapterProgram:undefined;
 const rows:ProgramRow[]=[];
 const row=(id:string,en:string,de:string,target:number,read:()=>number,unit:ProgramRow['unit']='')=>rows.push({id,en,de,target,unit,value:done?target:current?Math.max(0,Math.min(target,Math.floor(read()))):0});
 row('finance','Municipal project funding','Kommunale Projektfinanzierung',definition.cost,()=>p?definition.cost:0,'$');
 const employment=(target:number)=>row('employment','Employed workforce','Beschäftigte Arbeitskräfte',target,()=>m.workers?m.employment:0,'%');
 const localUtility=(kind:'power'|'water',target:number)=>row(kind,kind==='power'?'Live electricity coverage':'Live water coverage',kind==='power'?'Aktuelle Stromversorgung':'Aktuelle Wasserversorgung',target,()=>100*m.utilities.coverage[kind],'%');
 switch(index){
 case 0:employment(50);row('access','Residents connected to streets','Einwohner mit Straßenanschluss',85,()=>pct(m.population.connectedResidents,m.population.residents),'%');break;
 case 1:employment(55);row('parks','Connected parks or recreation lots','Angeschlossene Parks oder Freizeitanlagen',2,()=>{const city=accessCity(w.city,w.zones);return city.filter(l=>(l.kind==='park'||isRecreation(l.kind))&&accessRoadKeys(city,l).length>0).length;});row('quality','Residents in neighborhoods of quality 60+','Einwohner in Quartieren mit Qualität 60+',35,()=>qualityShare(m,60),'%');break;
 case 2:employment(50);row('services','Service types with at least 30% coverage','Diensttypen mit mindestens 30% Abdeckung',2,()=>SERVICE_KINDS.filter(k=>m.services.summary[k].coverage>=.3&&m.services.summary[k].staffed>0).length);break;
 case 3:localUtility('power',85);localUtility('water',85);row('reserve','Power and water capacity vs. demand (lower value)','Strom- und Wasserkapazität relativ zum Bedarf (kleinerer Wert)',105,()=>Math.min(pct(m.utilities.capacity.power,m.utilities.demand.power),pct(m.utilities.capacity.water,m.utilities.demand.water)),'%');break;
 case 4:row('variety','Different goods produced locally','Unterschiedliche lokal produzierte Waren',2,()=>GOODS.filter(g=>m.market.goods[g].production>=1).length);row('deliveries','Goods from local producers delivered after funding','Waren lokaler Erzeuger seit Finanzierung ausgeliefert',160,()=>p?.goods??0);break;
 case 5:row('delivery','Goods delivered to businesses after funding','Waren an Betriebe seit Finanzierung geliefert',320,()=>p?.goods??0);row('retail','Current local retail coverage','Aktuelle lokale Einkaufsversorgung',25,()=>100*m.market.coverage,'%');break;
 case 6:row('riders','Bus or rail passengers transported after funding','Bus- oder Bahnfahrgäste seit Finanzierung befördert',160,()=>p?.riders??0);employment(50);break;
 case 7:localUtility('water',95);row('waterway','125% water capacity or 80 goods delivered by ship after funding','125% Wasserkapazität oder 80 per Schiff gelieferte Waren seit Finanzierung',100,()=>100*Math.max(pct(m.utilities.capacity.water,m.utilities.demand.water)/125,(p?.waterGoods??0)/80),'%');break;
 case 8:employment(55);localUtility('power',90);localUtility('water',90);row('quality','Residents in neighborhoods of quality 70+','Einwohner in Quartieren mit Qualität 70+',40,()=>qualityShare(m,70),'%');break;
 case 9:row('connection','Live regional freight connection','Aktive regionale Frachtanbindung',1,()=>Number(hasExternalFreight(w)));row('contract','Regional goods transported after funding','Regional transportierte Waren seit Finanzierung',120,()=>PROJECTS.some(project=>projectComplete(project.id,w.projects??initialProjects()))?120:p?.goods??0);employment(50);break;
 }
 return {definition,rows,current,done,funded:done||!!p,ready:rows.every(r=>r.value>=r.target)};
}
export const chapterProgramReady=(w:World,m:Metrics)=>chapterProgramProgress(w,m)?.ready??false;
