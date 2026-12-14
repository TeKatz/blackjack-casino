import {BUILDINGS,isUtility,accessCity,accessRoadKeys,isService,isRoad,isRail,isRailStation,isShoreBuilding,isAirport,isDistrictIndustry,isResearch,isMetro} from './districtModel';
import type {Kind} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,recipes} from './districtMarket';
import {PROJECTS} from './districtProjects';
import {hasExternalFreight} from './districtFreight';
import {chapterProgramReady} from './districtPrograms';

export const chapterCareer=(w:World)=>w.mode==='career'&&w.chapter!==undefined;
export const CHAPTERS=[
 {
  "en": "The first settlement",
  "de": "Die erste Siedlung",
  "descriptionEn": "A modest start with connected housing and local jobs.",
  "descriptionDe": "Ein überschaubarer Start mit erschlossenem Wohnraum und lokalen Arbeitsplätzen.",
  "unlockEn": "Larger homes, offices, first emergency services",
  "unlockDe": "Größere Wohnhäuser, Büros, erste Notdienste",
  "icon": "⌂",
  "tone": "settlement",
  "goals": [
   {
    "id": "settlement-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 48
   },
   {
    "id": "settlement-connected",
    "en": "Connected residents",
    "de": "Einwohner mit Straßenanschluss",
    "target": 40
   },
   {
    "id": "settlement-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 12
   }
  ]
 },
 {
  "en": "A living neighborhood",
  "de": "Ein lebendiges Viertel",
  "descriptionEn": "Grow a neighborhood with shops and green spaces.",
  "descriptionDe": "Entwickle ein Viertel mit Geschäften und Grünflächen.",
  "unlockEn": "Avenues, bus stops, school and hospital",
  "unlockDe": "Hauptstraßen, Bushaltestellen, Schule und Krankenhaus",
  "icon": "✿",
  "tone": "community",
  "goals": [
   {
    "id": "neighborhood-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 120
   },
   {
    "id": "neighborhood-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 35
   },
   {
    "id": "neighborhood-happiness",
    "en": "Happiness %",
    "de": "Zufriedenheit %",
    "target": 75
   },
   {
    "id": "phase-neighborhood-jobs",
    "en": "Additional job capacity since phase start",
    "de": "Neue Arbeitsplätze seit Phasenbeginn",
    "target": 18
   }
  ]
 },
 {
  "en": "Public life",
  "de": "Öffentliches Leben",
  "descriptionEn": "Create accessible services and a comfortable community.",
  "descriptionDe": "Schaffe erreichbare Dienste und eine lebenswerte Gemeinde.",
  "unlockEn": "Solar arrays and improved waterworks",
  "unlockDe": "Solarparks und erweiterte Wasserwerke",
  "icon": "✚",
  "tone": "services",
  "goals": [
   {
    "id": "community-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 220
   },
   {
    "id": "community-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 65
   },
   {
    "id": "community-service",
    "en": "Best public service coverage %",
    "de": "Beste Dienstabdeckung %",
    "target": 65
   },
   {
    "id": "community-happiness",
    "en": "Happiness %",
    "de": "Zufriedenheit %",
    "target": 80
   },
   {
    "id": "phase-public",
    "en": "Additional connected services or bus stops",
    "de": "Neue angeschlossene Dienste oder Bushaltestellen",
    "target": 2
   }
  ]
 },
 {
  "en": "Essential infrastructure",
  "de": "Städtische Grundversorgung",
  "descriptionEn": "Prepare local power and water for the next wave of growth.",
  "descriptionDe": "Bereite eigene Strom- und Wasserversorgung auf weiteres Wachstum vor.",
  "unlockEn": "Farms, workshops, industry zoning and external road freight",
  "unlockDe": "Farmen, Werkstätten, Industriezonen und Straßenfernhandel",
  "icon": "ϟ",
  "tone": "utility",
  "goals": [
   {
    "id": "local-power",
    "en": "Connected local electricity coverage %",
    "de": "Lokale Stromversorgung mit Anschluss %",
    "target": 80
   },
   {
    "id": "local-water",
    "en": "Connected local water coverage %",
    "de": "Lokale Wasserversorgung mit Anschluss %",
    "target": 80
   },
   {
    "id": "infrastructure-connected",
    "en": "Connected residents",
    "de": "Einwohner mit Straßenanschluss",
    "target": 340
   },
   {
    "id": "phase-utilities",
    "en": "Additional connected utility facilities",
    "de": "Neue angeschlossene Versorgungsanlagen",
    "target": 2
   }
  ]
 },
 {
  "en": "Local production",
  "de": "Lokale Produktion",
  "descriptionEn": "Produce and deliver real goods through your street network.",
  "descriptionDe": "Produziere und liefere echte Waren über dein Straßennetz.",
  "unlockEn": "Factories, materials plants, improved warehouses and district service upgrades",
  "unlockDe": "Fabriken, Baustoffwerke, größere Lager und Bezirksdienste (Stufe II)",
  "icon": "⚙",
  "tone": "industry",
  "goals": [
   {
    "id": "economy-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 550
   },
   {
    "id": "economy-production",
    "en": "Local production / min",
    "de": "Lokale Produktion / min",
    "target": 90
   },
   {
    "id": "economy-delivery",
    "en": "Successful local freight delivery",
    "de": "Erfolgreiche lokale Warenlieferung",
    "target": 1
   }
  ]
 },
 {
  "en": "Supply chains",
  "de": "Warenkreisläufe",
  "descriptionEn": "Buffer goods and connect production with local customers.",
  "descriptionDe": "Puffere Waren und verbinde Produktion mit lokalen Abnehmern.",
  "unlockEn": "Railways, stations and freight terminals",
  "unlockDe": "Bahngleise, Personen- und Güterbahnhöfe",
  "icon": "▣",
  "tone": "logistics",
  "goals": [
   {
    "id": "logistics-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 800
   },
   {
    "id": "economy-storage",
    "en": "Connected storage capacity",
    "de": "Angeschlossene Lagerkapazität",
    "target": 360
   },
   {
    "id": "logistics-production",
    "en": "Local production / min",
    "de": "Lokale Produktion / min",
    "target": 150
   },
   {
    "id": "logistics-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 260
   },
   {
    "id": "phase-storage",
    "en": "Additional connected storage capacity",
    "de": "Neue angeschlossene Lagerkapazität",
    "target": 120
   }
  ]
 },
 {
  "en": "A connected city",
  "de": "Eine vernetzte Stadt",
  "descriptionEn": "Connect districts with roads, buses or railway links. Choose the transport that suits your landscape.",
  "descriptionDe": "Verbinde Viertel mit Straßen, Bussen oder Bahn. Wähle die Verkehrsmittel passend zu deiner Landschaft.",
  "unlockEn": "Ferries, harbors, fishing and waterfront amenities",
  "unlockDe": "Fähren, Häfen, Fischzucht und Uferanlagen",
  "icon": "↔",
  "tone": "mobility",
  "goals": [
   {
    "id": "mobility-connected",
    "en": "Connected residents",
    "de": "Einwohner mit Straßenanschluss",
    "target": 1100
   },
   {
    "id": "mobility-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 400
   },
   {
    "id": "mobility-access",
    "en": "Residents with street access %",
    "de": "Einwohner mit Straßenanschluss %",
    "target": 85
   },
   {
    "id": "phase-mobility",
    "en": "New road / rail tiles (station or bus stop = 4)",
    "de": "Neue Straßen- / Gleisfelder (Bahnhof oder Haltestelle = 4)",
    "target": 20
   }
  ]
 },
 {
  "en": "Waterfront & resilience",
  "de": "Ufer & Versorgung",
  "descriptionEn": "Develop the waterfront where suitable, or strengthen the inland water supply.",
  "descriptionDe": "Entwickle geeignete Ufer oder stärke alternativ die Wasserversorgung im Landesinneren.",
  "unlockEn": "High density, stronger utilities, advanced industry, airports and metropolitan services",
  "unlockDe": "Hohe Dichte, stärkere Versorgung, Industrie, Flughäfen und Großstadtdienste (Stufe III)",
  "icon": "≈",
  "tone": "water",
  "goals": [
   {
    "id": "waterfront-water",
    "en": "Water coverage %",
    "de": "Wasserversorgung %",
    "target": 90
   },
   {
    "id": "waterfront-assets",
    "en": "Connected water facility or staffed waterfront business",
    "de": "Angeschlossenes Wasserwerk oder besetzter Uferbetrieb",
    "target": 1
   },
   {
    "id": "waterfront-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 1600
   },
   {
    "id": "phase-waterfront",
    "en": "Additional connected water or waterfront facilities",
    "de": "Neue angeschlossene Wasser- oder Uferanlagen",
    "target": 2
   }
  ]
 },
 {
  "en": "Urban growth",
  "de": "Urbanes Wachstum",
  "descriptionEn": "Build a larger, well supplied city with a diverse economy and establish regional passenger flights.",
  "descriptionDe": "Entwickle eine größere, gut versorgte Stadt mit vielfältiger Wirtschaft und etabliere regionalen Passagierflugverkehr.",
  "unlockEn": "Regional construction contracts, technology and skyscrapers",
  "unlockDe": "Regionale Bauaufträge, Technologie und Wolkenkratzer",
  "icon": "▥",
  "tone": "urban",
  "goals": [
   {
    "id": "modern-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 2400
   },
   {
    "id": "modern-power",
    "en": "Electricity coverage %",
    "de": "Stromversorgung %",
    "target": 90
   },
   {
    "id": "modern-water",
    "en": "Water coverage %",
    "de": "Wasserversorgung %",
    "target": 90
   },
   {
    "id": "modern-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 780
   },
   {
    "id": "phase-urban",
    "en": "Additional housing capacity",
    "de": "Neue Wohnraumkapazität",
    "target": 144
   },
   {
    "id": "airport-flights",
    "en": "Completed passenger flights",
    "de": "Abgeschlossene Passagierflüge",
    "target": 3
   }
  ]
 },
 {
  "en": "Regional significance",
  "de": "Regionale Bedeutung",
  "descriptionEn": "Connect your city to the region by road, rail or water and supply its first construction contract.",
  "descriptionDe": "Verbinde deine Stadt per Straße, Bahn oder Wasser mit der Region und beliefere den ersten Bauauftrag.",
  "unlockEn": "Industrial Research Center and endgame megaprojects",
  "unlockDe": "Industrieforschungszentrum und Endgame-Megaprojekte",
  "icon": "◈",
  "tone": "region",
  "goals": [
   {
    "id": "region-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 3500
   },
   {
    "id": "region-connection",
    "en": "Regional freight connection",
    "de": "Regionale Frachtanbindung",
    "target": 1
   },
   {
    "id": "region-project",
    "en": "Goods delivered to regional projects",
    "de": "Waren an Regionalprojekte geliefert",
    "target": 240
   },
   {
    "id": "phase-regional",
    "en": "Goods delivered since phase start",
    "de": "Wareneinheiten geliefert seit Phasenbeginn",
    "target": 120
   }
  ]
 },
 {
  "en": "Beyond the horizon",
  "de": "Jenseits des Horizonts",
  "descriptionEn": "Build the Industrial Research Center locally, unlock all six industrial district blueprints and develop a sister city through long-distance freight.",
  "descriptionDe": "Errichte das Industrieforschungszentrum mit lokalen Lieferungen, schalte alle sechs Industrieviertel frei und entwickle eine Partnerstadt durch Fernlieferungen.",
  "unlockEn": "",
  "unlockDe": "",
  "icon": "✦",
  "tone": "future",
  "goals": []
 }
] as const;
export const FINAL_CHAPTER=CHAPTERS.length-1;
const AIRPORT_CHAPTER=8; // Zero-based index: Phase IX.
export const ROMAN_PHASES=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI'] as const;
export const chapterIndex=(w:World)=>w.chapter??0;
export const chapterReached=(w:World,index:number,legacyIndex:number)=>chapterIndex(w)>=index||(w.legacyChapter??-1)>=legacyIndex;
export type ChapterGoalId=typeof CHAPTERS[number]['goals'][number]['id'];
type GoalDef={id:ChapterGoalId;en:string;de:string;target:number};
export type ChapterProgress=GoalDef&{value:number};
const goalIds:readonly string[]=CHAPTERS.flatMap<string>(c=>c.goals.map(g=>g.id));
const freshGoals:ReadonlySet<string>=new Set(["phase-neighborhood-jobs","phase-public","phase-utilities","phase-storage","phase-mobility","phase-waterfront","phase-urban","phase-regional"]);
const newlyAddedGoals:ReadonlySet<string>=new Set(['logistics-residents','airport-flights']);
const rescaledGoals:ReadonlySet<string>=new Set(["settlement-residents","settlement-connected","settlement-jobs","neighborhood-residents","neighborhood-jobs","phase-neighborhood-jobs","community-residents","community-jobs","phase-public","infrastructure-connected","phase-utilities","economy-residents","economy-production","economy-storage","logistics-production","logistics-jobs","phase-storage","mobility-connected","mobility-jobs","mobility-access","phase-mobility","waterfront-residents","phase-waterfront","modern-residents","modern-jobs","phase-urban","region-residents","region-project","phase-regional"]);
// One-time save migration: keep completed phases and event goals; recheck raised targets only in the active phase.
export function migrateChapterBalance(w:World):World{
 if(!chapterCareer(w)||w.chapterBalance===1)return w;
 const active=new Set<string>(CHAPTERS[chapterIndex(w)].goals.map(g=>g.id));
 return {...w,chapterBalance:1,chapterGoals:(w.chapterGoals??[]).filter(id=>!active.has(id)||!rescaledGoals.has(id))};
}
const phaseGoal=(index:number):ChapterGoalId|undefined=>(CHAPTERS[index].goals as readonly GoalDef[]).find(g=>freshGoals.has(g.id))?.id;
function connectedStorage(w:World){const city=accessCity(w.city,w.zones);return city.reduce((n,l)=>n+(recipes[l.kind]?.warehouse&&accessRoadKeys(city,l).length?recipes[l.kind]!.capacity:0),0);}
function regionalDelivered(w:World){return Math.floor(PROJECTS.reduce((n,p)=>n+GOODS.reduce((s,g)=>s+Math.min(p.required[g],w.projects?.delivered[p.id]?.[g]??0),0),0));}
function phaseActivity(id:ChapterGoalId,w:World,m:Metrics):number{
 switch(id){
 case 'phase-neighborhood-jobs':return m.jobs;
 case 'phase-public':{const city=accessCity(w.city,w.zones);return city.filter(l=>(isService(l.kind)||l.kind==='bus-stop')&&accessRoadKeys(city,l).length>0).length;}
 case 'phase-utilities':return [...m.utilities.facilities.values()].filter(f=>f.connected&&(f.capacity.power>0||f.capacity.water>0)).length;
 case 'phase-storage':return connectedStorage(w);
 case 'phase-mobility':return w.city.reduce((n,l)=>n+(isRoad(l.kind)||isRail(l.kind)&&!l.platform?1:isRailStation(l.kind)||l.kind==='bus-stop'?4:0),0);
 case 'phase-waterfront':{const city=accessCity(w.city,w.zones);return city.filter(l=>(l.kind==='water-tower'||l.kind==='waterworks'||l.kind==='regional-waterworks'||isShoreBuilding(l.kind))&&accessRoadKeys(city,l).length>0).length;}
 case 'phase-urban':return m.capacity;
 case 'phase-regional':return regionalDelivered(w);
 default:return 0;
 }
}
// Existing saves start tracking their current phase on the first simulation tick.
// Subsequent phase starts take an exact snapshot before any new construction.
export function ensureChapterBaseline(w:World,m:Metrics):World{
 if(!chapterCareer(w)||w.chapterBaseline!==undefined)return w;
 const id=phaseGoal(chapterIndex(w));return id?{...w,chapterBaseline:phaseActivity(id,w,m)}:w;
}
const legacyExplicit:Partial<Record<Kind,number>>={'house-a':0,'house-b':0,'house-c':0,tree:0,park:0,shop:0,road:0,'country-road':0,avenue:1,highway:3,'house-d':1,'house-e':1,'house-f':1,'house-g':2,office:1,'botanical-garden':1,'recreation-park':1,'civic-plaza':2,'apartment-tower':3,'residential-skyscraper':4,'office-tower':3,'business-skyscraper':4,'metalworks':3,'technology-plant':4,'large-factory':3,logistics:2,'distribution-center':3,'bus-stop':1,'rail-track':2,'passenger-station':2,'freight-terminal':2,'cargo-harbor':2,'ferry-terminal':1,'fish-farm':2,'waterfront-pier':1,'waterfront-park':1,'floating-garden':1,'navigation-buoy':1};
function legacyBuildingChapter(kind:Kind):number{
 if(legacyExplicit[kind]!==undefined)return legacyExplicit[kind]!;
 if(isUtility(kind))return kind==='wind-turbine'||kind==='water-tower'?0:kind==='solar-farm'?1:kind==='waterworks'?2:kind==='power-station'?3:4;
 const b=BUILDINGS.find(b=>b.id===kind)!;
 return b.category==='services'?1:b.category==='industrial'?2:Math.min(4,b.rank);
}

const explicit:Partial<Record<Kind,number>>={'house-a':0,'house-b':0,'house-c':0,tree:0,park:0,shop:0,road:0,'country-road':0,'house-d':1,'house-e':1,'house-f':1,office:1,'police-station':1,'fire-station':1,avenue:2,'bus-stop':2,school:2,hospital:2,'botanical-garden':2,'recreation-park':2,'house-g':4,highway:4,farm:4,'farm-field':4,workshop:4,warehouse:4,tank:4,factory:5,'materials-plant':5,logistics:5,'rail-track':6,'passenger-station':6,'freight-terminal':6,'cargo-harbor':7,'ferry-terminal':7,'fish-farm':7,'waterfront-pier':7,'waterfront-park':7,'floating-garden':7,'navigation-buoy':7,'civic-plaza':8,'apartment-tower':8,'office-tower':8,'metalworks':8,'large-factory':8,'distribution-center':8,'residential-skyscraper':9,'business-skyscraper':9,'technology-plant':9};
export function buildingChapter(kind:Kind):number{
 if(isAirport(kind))return AIRPORT_CHAPTER;
 if(isDistrictIndustry(kind)||isResearch(kind)||isMetro(kind))return FINAL_CHAPTER;
 if(explicit[kind]!==undefined)return explicit[kind]!;
 if(isUtility(kind))return kind==='wind-turbine'||kind==='water-tower'?0:kind==='solar-farm'||kind==='waterworks'?3:kind==='power-station'?8:9;
 return Math.min(9,BUILDINGS.find(b=>b.id===kind)!.rank);
}
export const chapterBuildingAvailable=(w:World,kind:Kind)=>isAirport(kind)?chapterIndex(w)>=AIRPORT_CHAPTER:(isDistrictIndustry(kind)||isResearch(kind)||isMetro(kind))?chapterIndex(w)>=FINAL_CHAPTER:chapterReached(w,buildingChapter(kind),legacyBuildingChapter(kind));
const legacyGoals=[['settlement-residents','settlement-connected','settlement-jobs'],['community-residents','community-jobs','community-service','community-happiness'],['economy-residents','economy-production','economy-delivery','economy-storage'],['modern-residents','modern-power','modern-water','modern-jobs'],['region-residents','region-connection','region-project']] as const;
export function migrateChapterProgress(raw:unknown,index:number):{chapter:number;chapterGoals:ChapterGoalId[];legacyChapter:number;chapterSchema:2}|null{
 if(index<0||index>=legacyGoals.length||!Array.isArray(raw)||new Set(raw).size!==raw.length||!raw.every(id=>legacyGoals.slice(0,index+1).some(goals=>(goals as readonly string[]).includes(id)))||!legacyGoals.slice(0,index).every(goals=>goals.every(id=>raw.includes(id))))return null;
 const chapter=[0,2,4,8,9][index],done=new Set<ChapterGoalId>(CHAPTERS.slice(0,chapter).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id)));
 for(const g of CHAPTERS[chapter].goals)if(raw.includes(g.id))done.add(g.id);
 return {chapter,chapterGoals:[...done],legacyChapter:index,chapterSchema:2};
}
export function chapterGoalValue(id:ChapterGoalId,w:World,m:Metrics):number{
 switch(id){
 case 'phase-neighborhood-jobs':case 'phase-public':case 'phase-utilities':case 'phase-storage':case 'phase-mobility':case 'phase-waterfront':case 'phase-urban':case 'phase-regional':
  return w.chapterBaseline===undefined?0:Math.max(0,Math.floor(phaseActivity(id,w,m)-w.chapterBaseline));
 case 'logistics-residents':case 'neighborhood-residents':case 'waterfront-residents':case 'settlement-residents':case 'community-residents':case 'economy-residents':case 'modern-residents':case 'region-residents':return Math.floor(w.population);
 case 'mobility-connected':case 'infrastructure-connected':case 'settlement-connected':return m.population.connectedResidents;
 case 'neighborhood-jobs':case 'logistics-jobs':case 'mobility-jobs':case 'settlement-jobs':case 'community-jobs':case 'modern-jobs':return m.employed;
 case 'mobility-access':return m.population.residents?Math.floor(100*m.population.connectedResidents/m.population.residents):0;
 case 'waterfront-water':return Math.floor(m.utilities.coverage.water*100);
 case 'waterfront-assets':return w.city.some(l=>(l.kind==='waterworks'||l.kind==='regional-waterworks' )&&m.utilities.facilities.get(l.x+':'+l.z)?.connected||(['cargo-harbor','ferry-terminal','fish-farm'] as Kind[]).includes(l.kind)&&(m.population.staffing.get(l.x+':'+l.z)??0)>0)?1:0;
 case 'community-service':return Math.round(100*Math.max(...Object.values(m.services.summary).map(s=>s.coverage)));
 case 'neighborhood-happiness':case 'community-happiness':return m.happiness;
 case 'logistics-production':case 'economy-production':return Math.floor(GOODS.reduce((n,g)=>n+m.market.goods[g].production,0));
 case 'economy-delivery':return w.chapterGoals?.includes(id)?1:0;
 case 'economy-storage':return connectedStorage(w);
 case 'local-power':case 'local-water':case 'modern-power':case 'modern-water':{const key=id.endsWith('power')?'power':'water';return [...m.utilities.facilities.values()].some(f=>f.connected&&f.capacity[key]>0)&&m.population.residents>=60?Math.floor(m.utilities.coverage[key]*100):0;}
 case 'airport-flights':return w.aviation?.flights??0;
 case 'region-connection':return hasExternalFreight(w)?1:0;
 case 'region-project':return regionalDelivered(w);
 }
}
export function chapterProgress(w:World,m:Metrics,index=chapterIndex(w)):ChapterProgress[]{
 const goals:readonly GoalDef[]=CHAPTERS[index].goals;
 return goals.map(g=>{
  const remaining=PROJECTS.reduce((n,p)=>n+GOODS.reduce((s,k)=>s+p.required[k],0),0);
  const target=g.id==='phase-regional'&&index===chapterIndex(w)&&w.chapterBaseline!==undefined?Math.min(g.target,Math.max(1,remaining-w.chapterBaseline)):g.target;
  const exhausted=g.id==='phase-regional'&&index===chapterIndex(w)&&regionalDelivered(w)>=remaining;
  return {...g,target,value:index<chapterIndex(w)||w.chapterGoals?.includes(g.id)||exhausted?target:index>chapterIndex(w)?0:Math.min(target,chapterGoalValue(g.id,w,m))};
 });
}
export function recordChapterGoals(w:World,m:Metrics):World{
 if(!chapterCareer(w))return w;
 const done=new Set(w.chapterGoals??[]);
 for(const g of chapterProgress(w,m))if(g.value>=g.target)done.add(g.id);
 return done.size===(w.chapterGoals?.length??0)?w:{...w,chapterGoals:[...done]};
}
export function noteLocalDelivery(w:World):World{
 if(!chapterCareer(w)||chapterIndex(w)!==4||w.chapterGoals?.includes('economy-delivery'))return w;
 return {...w,chapterGoals:[...(w.chapterGoals??[]),'economy-delivery']};
}
export function advanceChapter(w:World,m:Metrics):World{
 if(!chapterCareer(w))return w;
 const saved=recordChapterGoals(w,m),index=chapterIndex(saved);
 if(index>=CHAPTERS.length-1||!CHAPTERS[index].goals.every(g=>saved.chapterGoals?.includes(g.id))||!chapterProgramReady(saved,m))return saved;
 const id=phaseGoal(index+1);
 const next:World={...saved,chapter:index+1,chapterBalance:1,chapterStarted:saved.seconds,chapterBaseline:id?phaseActivity(id,saved,m):0};delete next.chapterProgram;return next;
}
export function decodeChapterGoals(raw:unknown,chapter:number):ChapterGoalId[]|null{
 if(!Array.isArray(raw)||raw.length>goalIds.length||new Set(raw).size!==raw.length||!raw.every(x=>typeof x==='string'&&CHAPTERS.slice(0,chapter+1).some(c=>c.goals.some(g=>g.id===x))))return null;
 const previous=CHAPTERS.slice(0,chapter).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id));
 if(!previous.every(id=>raw.includes(id)||freshGoals.has(id)||newlyAddedGoals.has(id)))return null;
 // Grandfather new objectives in phases completed before this update.
 return [...raw,...previous.filter(id=>(freshGoals.has(id)||newlyAddedGoals.has(id))&&!raw.includes(id))] as ChapterGoalId[];
}

export function adoptChapters(w:World,oldUnlocked:readonly Kind[],oldProjects:boolean):World{
 if(w.mode!=='career'||chapterCareer(w))return w;
 const legacyChapter=Math.max(oldProjects||w.projects?.active||hasExternalFreight(w)?4:0,...oldUnlocked.map(legacyBuildingChapter),...w.city.map(l=>legacyBuildingChapter(l.kind)));
 const migrated=migrateChapterProgress(legacyGoals.slice(0,legacyChapter).flatMap<string>(g=>[...g]),legacyChapter)!;
 return {...w,guided:true,...migrated,chapterBalance:1,chapterStarted:w.seconds};
}
export function chapterAdvice(goals:readonly ChapterProgress[],language:'de'|'en'){
 const g=goals.find(g=>g.value<g.target);if(!g)return '';
 const t=(en:string,de:string)=>language==='de'?de:en;
 switch(g.id){
 case 'mobility-connected':case 'infrastructure-connected':case 'settlement-connected':return t('Zone housing along streets and let at least '+g.target+' connected residents move in.','Weise Wohnflächen entlang von Straßen aus und lass mindestens '+g.target+' angeschlossene Einwohner einziehen.');
 case 'settlement-jobs':case 'neighborhood-jobs':case 'community-jobs':case 'logistics-jobs':case 'mobility-jobs':case 'modern-jobs':return t('Connect shops, offices or other available workplaces to homes.','Verbinde Geschäfte, Büros oder andere verfügbare Arbeitsplätze mit Wohngebieten.');
 case 'phase-neighborhood-jobs':return t('Create a few more jobs through businesses or public services.','Schaffe weitere Arbeitsplätze durch Gewerbe oder öffentliche Dienste.');
 case 'phase-public':return t('Connect additional public services or bus stops to streets.','Schließe weitere öffentliche Dienste oder Bushaltestellen an Straßen an.');
 case 'phase-utilities':return t('Connect additional power or water facilities.','Schließe weitere Strom- oder Wasseranlagen an.');
 case 'phase-storage':return t('Expand connected storage with a tank, warehouse or logistics center.','Erweitere angeschlossenen Lagerraum mit Tank, Lagerhalle oder Logistikzentrum.');
 case 'phase-mobility':return t('Extend streets or tracks, or add a station or bus stop.','Erweitere Straßen oder Gleise oder ergänze einen Bahnhof oder eine Haltestelle.');
 case 'phase-waterfront':return t('Connect additional waterfront facilities, water towers or waterworks.','Schließe weitere Uferanlagen, Wassertürme oder Wasserwerke an.');
 case 'phase-urban':return t('Create more housing through new construction or higher-density development.','Schaffe weiteren Wohnraum durch Neubauten oder höhere Baudichte.');
 case 'airport-flights':return t('Build a regional airport using a blueprint or individual components, connect its road and provide staff and electricity. Let three flights complete their full cycle.','Baue einen Regionalflughafen per Bauplan oder aus Einzelteilen, schließe ihn an das Straßennetz an und stelle Personal und Strom bereit. Lass drei Flüge vollständig abwickeln.');
 case 'phase-regional':return t('Deliver more goods to a regional project. Only arrivals in this phase count.','Liefere weitere Waren an ein Regionalprojekt. Nur Ankünfte in dieser Phase zählen.');
 case 'community-service':return t('Place a public service near occupied homes. Use its coverage preview.','Platziere einen öffentlichen Dienst nahe bewohnter Häuser. Nutze die Abdeckungsvorschau.');
 case 'neighborhood-happiness':case 'community-happiness':return t('Improve street access, add greenery and provide services.','Verbessere Straßenanschlüsse, ergänze Grünflächen und öffentliche Dienste.');
 case 'logistics-production':case 'economy-production':return t('A connected farm or workshop with workers produces local goods.','Eine angeschlossene Farm oder Werkstatt mit Personal produziert lokale Waren.');
 case 'economy-delivery':return t('Connect local producers to shops, processors or warehouses. Trucks deliver automatically.','Verbinde lokale Erzeuger mit Geschäften, Betrieben oder Lagern. LKW liefern automatisch.');
 case 'waterfront-assets':return t('Connect a waterworks or staff a waterfront business.','Schließe ein Wasserwerk an oder besetze einen Uferbetrieb mit Personal.');
 case 'waterfront-water':return t('Improve water coverage with local facilities.','Verbessere die Wasserversorgung mit lokalen Anlagen.');
 case 'mobility-access':return t('Connect residential lots to the street network.','Schließe Wohngebiete an das Straßennetz an.');
 case 'economy-storage':return t('Build a connected warehouse to buffer goods.','Baue ein angeschlossenes Lager, um Waren zwischenzuspeichern.');
 case 'local-power':case 'modern-power':return t('Maintain at least '+g.target+'% electricity coverage with a connected local plant.','Erreiche mindestens '+g.target+' % Stromversorgung mit einer angeschlossenen lokalen Anlage.');
 case 'local-water':case 'modern-water':return t('Maintain at least '+g.target+'% water coverage with a connected local facility.','Erreiche mindestens '+g.target+' % Wasserversorgung mit einer angeschlossenen lokalen Anlage.');
 case 'region-connection':return t('Connect a producer or warehouse to the region by road, rail or water.','Verbinde einen Erzeuger oder ein Lager per Straße, Bahn oder Wasser mit der Region.');
 case 'region-project':return t('Accept regional projects and deliver '+g.target+' units. Completing an entire contract is optional.','Nimm Regionalaufträge an und liefere '+g.target+' Wareneinheiten. Der vollständige Abschluss eines Auftrags ist freiwillig.');
 default:return t('Add connected housing and give residents time to move in.','Ergänze angeschlossenen Wohnraum und gib Einwohnern Zeit zum Einziehen.');
 }
}
