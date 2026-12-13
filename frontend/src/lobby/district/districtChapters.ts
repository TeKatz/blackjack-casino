import {BUILDINGS,isUtility,accessCity,accessRoadKeys} from './districtModel';
import type {Kind} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,recipes} from './districtMarket';
import {PROJECTS} from './districtProjects';
import {hasExternalFreight} from './districtFreight';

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
    "target": 24
   },
   {
    "id": "settlement-connected",
    "en": "Connected residents",
    "de": "Einwohner mit Straßenanschluss",
    "target": 20
   },
   {
    "id": "settlement-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 4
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
    "target": 40
   },
   {
    "id": "neighborhood-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 12
   },
   {
    "id": "neighborhood-happiness",
    "en": "Happiness %",
    "de": "Zufriedenheit %",
    "target": 75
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
    "target": 80
   },
   {
    "id": "community-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 18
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
    "target": 60
   }
  ]
 },
 {
  "en": "Local production",
  "de": "Lokale Produktion",
  "descriptionEn": "Produce and deliver real goods through your street network.",
  "descriptionDe": "Produziere und liefere echte Waren über dein Straßennetz.",
  "unlockEn": "Factories, materials plants and improved warehouses",
  "unlockDe": "Fabriken, Baustoffwerke und größere Lager",
  "icon": "⚙",
  "tone": "industry",
  "goals": [
   {
    "id": "economy-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 120
   },
   {
    "id": "economy-production",
    "en": "Local production / min",
    "de": "Lokale Produktion / min",
    "target": 12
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
    "id": "economy-storage",
    "en": "Connected storage capacity",
    "de": "Angeschlossene Lagerkapazität",
    "target": 100
   },
   {
    "id": "logistics-production",
    "en": "Local production / min",
    "de": "Lokale Produktion / min",
    "target": 18
   },
   {
    "id": "logistics-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 35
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
    "target": 120
   },
   {
    "id": "mobility-jobs",
    "en": "Filled jobs",
    "de": "Besetzte Arbeitsplätze",
    "target": 45
   },
   {
    "id": "mobility-access",
    "en": "Residents with street access %",
    "de": "Einwohner mit Straßenanschluss %",
    "target": 75
   }
  ]
 },
 {
  "en": "Waterfront & resilience",
  "de": "Ufer & Versorgung",
  "descriptionEn": "Develop the waterfront where suitable, or strengthen the inland water supply.",
  "descriptionDe": "Entwickle geeignete Ufer oder stärke alternativ die Wasserversorgung im Landesinneren.",
  "unlockEn": "High density, stronger utilities and advanced industry",
  "unlockDe": "Hohe Dichte, stärkere Versorgung und fortgeschrittene Industrie",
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
    "target": 180
   }
  ]
 },
 {
  "en": "Urban growth",
  "de": "Urbanes Wachstum",
  "descriptionEn": "Build a larger, well supplied city with a diverse economy.",
  "descriptionDe": "Entwickle eine größere, gut versorgte Stadt mit vielfältiger Wirtschaft.",
  "unlockEn": "Regional construction contracts, technology and skyscrapers",
  "unlockDe": "Regionale Bauaufträge, Technologie und Wolkenkratzer",
  "icon": "▥",
  "tone": "urban",
  "goals": [
   {
    "id": "modern-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 250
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
    "target": 60
   }
  ]
 },
 {
  "en": "Regional significance",
  "de": "Regionale Bedeutung",
  "descriptionEn": "Connect your city to the region by road, rail or water and supply its first construction contract.",
  "descriptionDe": "Verbinde deine Stadt per Straße, Bahn oder Wasser mit der Region und beliefere den ersten Bauauftrag.",
  "unlockEn": "Future megastructures and long-distance trade",
  "unlockDe": "Künftige Megastrukturen und Fernlieferungen",
  "icon": "◈",
  "tone": "region",
  "goals": [
   {
    "id": "region-residents",
    "en": "Residents",
    "de": "Einwohner",
    "target": 500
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
    "target": 60
   }
  ]
 },
 {
  "en": "Beyond the horizon",
  "de": "Jenseits des Horizonts",
  "descriptionEn": "Your city is ready for future external megastructures and deliveries to distant regions. Continue developing freely until those systems arrive.",
  "descriptionDe": "Deine Stadt ist bereit für zukünftige externe Megastrukturen und Lieferungen in ferne Gebiete. Entwickle sie bis dahin frei weiter.",
  "unlockEn": "",
  "unlockDe": "",
  "icon": "✦",
  "tone": "future",
  "goals": []
 }
] as const;
export const FINAL_CHAPTER=CHAPTERS.length-1;
export const ROMAN_PHASES=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI'] as const;
export const chapterIndex=(w:World)=>w.chapter??0;
export const chapterReached=(w:World,index:number,legacyIndex:number)=>chapterIndex(w)>=index||(w.legacyChapter??-1)>=legacyIndex;
export type ChapterGoalId=typeof CHAPTERS[number]['goals'][number]['id'];
type GoalDef={id:ChapterGoalId;en:string;de:string;target:number};
export type ChapterProgress=GoalDef&{value:number};
const goalIds:readonly string[]=CHAPTERS.flatMap<string>(c=>c.goals.map(g=>g.id));
const legacyExplicit:Partial<Record<Kind,number>>={'house-a':0,'house-b':0,'house-c':0,tree:0,park:0,shop:0,road:0,'country-road':0,avenue:1,highway:3,'house-d':1,'house-e':1,'house-f':1,'house-g':2,office:1,'botanical-garden':1,'recreation-park':1,'civic-plaza':2,'apartment-tower':3,'residential-skyscraper':4,'office-tower':3,'business-skyscraper':4,'metalworks':3,'technology-plant':4,'large-factory':3,logistics:2,'distribution-center':3,'bus-stop':1,'rail-track':2,'passenger-station':2,'freight-terminal':2,'cargo-harbor':2,'ferry-terminal':1,'fish-farm':2,'waterfront-pier':1,'waterfront-park':1,'floating-garden':1,'navigation-buoy':1};
function legacyBuildingChapter(kind:Kind):number{
 if(legacyExplicit[kind]!==undefined)return legacyExplicit[kind]!;
 if(isUtility(kind))return kind==='wind-turbine'||kind==='water-tower'?0:kind==='solar-farm'?1:kind==='waterworks'?2:kind==='power-station'?3:4;
 const b=BUILDINGS.find(b=>b.id===kind)!;
 return b.category==='services'?1:b.category==='industrial'?2:Math.min(4,b.rank);
}

const explicit:Partial<Record<Kind,number>>={'house-a':0,'house-b':0,'house-c':0,tree:0,park:0,shop:0,road:0,'country-road':0,'house-d':1,'house-e':1,'house-f':1,office:1,'police-station':1,'fire-station':1,avenue:2,'bus-stop':2,school:2,hospital:2,'botanical-garden':2,'recreation-park':2,'house-g':4,highway:4,farm:4,'farm-field':4,workshop:4,warehouse:4,tank:4,factory:5,'materials-plant':5,logistics:5,'rail-track':6,'passenger-station':6,'freight-terminal':6,'cargo-harbor':7,'ferry-terminal':7,'fish-farm':7,'waterfront-pier':7,'waterfront-park':7,'floating-garden':7,'navigation-buoy':7,'civic-plaza':8,'apartment-tower':8,'office-tower':8,'metalworks':8,'large-factory':8,'distribution-center':8,'residential-skyscraper':9,'business-skyscraper':9,'technology-plant':9};
export function buildingChapter(kind:Kind):number{
 if(explicit[kind]!==undefined)return explicit[kind]!;
 if(isUtility(kind))return kind==='wind-turbine'||kind==='water-tower'?0:kind==='solar-farm'||kind==='waterworks'?3:kind==='power-station'?8:9;
 return Math.min(9,BUILDINGS.find(b=>b.id===kind)!.rank);
}
export const chapterBuildingAvailable=(w:World,kind:Kind)=>chapterReached(w,buildingChapter(kind),legacyBuildingChapter(kind));
const legacyGoals=[['settlement-residents','settlement-connected','settlement-jobs'],['community-residents','community-jobs','community-service','community-happiness'],['economy-residents','economy-production','economy-delivery','economy-storage'],['modern-residents','modern-power','modern-water','modern-jobs'],['region-residents','region-connection','region-project']] as const;
export function migrateChapterProgress(raw:unknown,index:number):{chapter:number;chapterGoals:ChapterGoalId[];legacyChapter:number;chapterSchema:2}|null{
 if(index<0||index>=legacyGoals.length||!Array.isArray(raw)||new Set(raw).size!==raw.length||!raw.every(id=>legacyGoals.slice(0,index+1).some(goals=>(goals as readonly string[]).includes(id)))||!legacyGoals.slice(0,index).every(goals=>goals.every(id=>raw.includes(id))))return null;
 const chapter=[0,2,4,8,9][index],done=new Set<ChapterGoalId>(CHAPTERS.slice(0,chapter).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id)));
 for(const g of CHAPTERS[chapter].goals)if(raw.includes(g.id))done.add(g.id);
 return {chapter,chapterGoals:[...done],legacyChapter:index,chapterSchema:2};
}
export function chapterGoalValue(id:ChapterGoalId,w:World,m:Metrics):number{
 switch(id){
 case 'neighborhood-residents':case 'waterfront-residents':case 'settlement-residents':case 'community-residents':case 'economy-residents':case 'modern-residents':case 'region-residents':return Math.floor(w.population);
 case 'mobility-connected':case 'infrastructure-connected':case 'settlement-connected':return m.population.connectedResidents;
 case 'neighborhood-jobs':case 'logistics-jobs':case 'mobility-jobs':case 'settlement-jobs':case 'community-jobs':case 'modern-jobs':return m.employed;
 case 'mobility-access':return m.population.residents?Math.floor(100*m.population.connectedResidents/m.population.residents):0;
 case 'waterfront-water':return Math.floor(m.utilities.coverage.water*100);
 case 'waterfront-assets':return w.city.some(l=>(l.kind==='waterworks'||l.kind==='regional-waterworks' )&&m.utilities.facilities.get(l.x+':'+l.z)?.connected||(['cargo-harbor','ferry-terminal','fish-farm'] as Kind[]).includes(l.kind)&&(m.population.staffing.get(l.x+':'+l.z)??0)>0)?1:0;
 case 'community-service':return Math.round(100*Math.max(...Object.values(m.services.summary).map(s=>s.coverage)));
 case 'neighborhood-happiness':case 'community-happiness':return m.happiness;
 case 'logistics-production':case 'economy-production':return Math.floor(GOODS.reduce((n,g)=>n+m.market.goods[g].production,0));
 case 'economy-delivery':return w.chapterGoals?.includes(id)?1:0;
 case 'economy-storage':{const city=accessCity(w.city,w.zones);return city.reduce((n,l)=>n+(recipes[l.kind]?.warehouse&&accessRoadKeys(city,l).length?recipes[l.kind]!.capacity:0),0);}
 case 'local-power':case 'local-water':case 'modern-power':case 'modern-water':{const key=id.endsWith('power')?'power':'water';return [...m.utilities.facilities.values()].some(f=>f.connected&&f.capacity[key]>0)&&m.population.residents>=60?Math.floor(m.utilities.coverage[key]*100):0;}
 case 'region-connection':return hasExternalFreight(w)?1:0;
 case 'region-project':return Math.floor(PROJECTS.reduce((n,p)=>n+GOODS.reduce((s,g)=>s+Math.min(p.required[g],w.projects?.delivered[p.id]?.[g]??0),0),0));
 }
}
export function chapterProgress(w:World,m:Metrics,index=chapterIndex(w)):ChapterProgress[]{
 const goals:readonly GoalDef[]=CHAPTERS[index].goals;
 return goals.map(g=>({...g,value:index<chapterIndex(w)||w.chapterGoals?.includes(g.id)?g.target:index>chapterIndex(w)?0:Math.min(g.target,chapterGoalValue(g.id,w,m))}));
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
 if(index>=CHAPTERS.length-1||!CHAPTERS[index].goals.every(g=>saved.chapterGoals?.includes(g.id)))return saved;
 return {...saved,chapter:index+1,chapterStarted:saved.seconds};
}
export function decodeChapterGoals(raw:unknown,chapter:number):ChapterGoalId[]|null{
 if(!Array.isArray(raw)||raw.length>goalIds.length||new Set(raw).size!==raw.length||!raw.every(x=>typeof x==='string'&&CHAPTERS.slice(0,chapter+1).some(c=>c.goals.some(g=>g.id===x))))return null;
 if(!CHAPTERS.slice(0,chapter).every(c=>c.goals.every(g=>raw.includes(g.id))))return null;
 return raw as ChapterGoalId[];
}

export function adoptChapters(w:World,oldUnlocked:readonly Kind[],oldProjects:boolean):World{
 if(w.mode!=='career'||chapterCareer(w))return w;
 const legacyChapter=Math.max(oldProjects||w.projects?.active||hasExternalFreight(w)?4:0,...oldUnlocked.map(legacyBuildingChapter),...w.city.map(l=>legacyBuildingChapter(l.kind)));
 const migrated=migrateChapterProgress(legacyGoals.slice(0,legacyChapter).flatMap<string>(g=>[...g]),legacyChapter)!;
 return {...w,guided:true,...migrated,chapterStarted:w.seconds};
}
export function chapterAdvice(goals:readonly ChapterProgress[],language:'de'|'en'){
 const g=goals.find(g=>g.value<g.target);if(!g)return '';
 const t=(en:string,de:string)=>language==='de'?de:en;
 switch(g.id){
 case 'mobility-connected':case 'infrastructure-connected':case 'settlement-connected':return t('Zone housing along streets and let at least '+g.target+' connected residents move in.','Weise Wohnflächen entlang von Straßen aus und lass mindestens '+g.target+' angeschlossene Einwohner einziehen.');
 case 'settlement-jobs':case 'community-jobs':case 'modern-jobs':return t('Connect shops, offices or other available workplaces to homes.','Verbinde Geschäfte, Büros oder andere verfügbare Arbeitsplätze mit Wohngebieten.');
 case 'community-service':return t('Place a public service near occupied homes. Use its coverage preview.','Platziere einen öffentlichen Dienst nahe bewohnter Häuser. Nutze die Abdeckungsvorschau.');
 case 'community-happiness':return t('Improve street access, add greenery and provide services.','Verbessere Straßenanschlüsse, ergänze Grünflächen und öffentliche Dienste.');
 case 'logistics-production':case 'economy-production':return t('A connected farm or workshop with workers produces local goods.','Eine angeschlossene Farm oder Werkstatt mit Personal produziert lokale Waren.');
 case 'economy-delivery':return t('Connect local producers to shops, processors or warehouses. Trucks deliver automatically.','Verbinde lokale Erzeuger mit Geschäften, Betrieben oder Lagern. LKW liefern automatisch.');
 case 'waterfront-assets':return t('Connect a waterworks or staff a waterfront business.','Schließe ein Wasserwerk an oder besetze einen Uferbetrieb mit Personal.');
 case 'waterfront-water':return t('Improve water coverage with local facilities.','Verbessere die Wasserversorgung mit lokalen Anlagen.');
 case 'mobility-access':return t('Connect residential lots to the street network.','Schließe Wohngebiete an das Straßennetz an.');
 case 'economy-storage':return t('Build a connected warehouse to buffer goods.','Baue ein angeschlossenes Lager, um Waren zwischenzuspeichern.');
 case 'local-power':case 'modern-power':return t('Maintain at least '+g.target+'% electricity coverage with a connected local plant.','Erreiche mindestens '+g.target+' % Stromversorgung mit einer angeschlossenen lokalen Anlage.');
 case 'local-water':case 'modern-water':return t('Maintain at least '+g.target+'% water coverage with a connected local facility.','Erreiche mindestens '+g.target+' % Wasserversorgung mit einer angeschlossenen lokalen Anlage.');
 case 'region-connection':return t('Connect a producer or warehouse to the region by road, rail or water.','Verbinde einen Erzeuger oder ein Lager per Straße, Bahn oder Wasser mit der Region.');
 case 'region-project':return t('Accept a regional project and deliver 60 units. Completing the entire contract is optional.','Nimm einen Regionalauftrag an und liefere 60 Wareneinheiten. Der vollständige Abschluss ist freiwillig.');
 default:return t('Add connected housing and give residents time to move in.','Ergänze angeschlossenen Wohnraum und gib Einwohnern Zeit zum Einziehen.');
 }
}
