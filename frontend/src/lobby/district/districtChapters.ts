import {BUILDINGS,isUtility,accessCity,accessRoadKeys} from './districtModel';
import type {Kind} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,recipes} from './districtMarket';
import {PROJECTS} from './districtProjects';
import {hasExternalFreight} from './districtFreight';

export const chapterCareer=(w:World)=>w.mode==='career'&&w.chapter!==undefined;
export const CHAPTERS=[
 {en:'The first settlement',de:'Die erste Siedlung',descriptionEn:'Zone housing and local businesses along roads. Expand electricity and water as demand grows.',descriptionDe:'Weise Wohn- und Gewerbeflächen an Straßen aus. Erweitere Strom und Wasser bei steigendem Bedarf.',unlockEn:'Police, fire, school, health, solar power, larger homes and offices',unlockDe:'Polizei, Feuerwehr, Schule, Gesundheit, Solarstrom, größere Häuser und Büros',goals:[{id:'settlement-residents',en:'Residents',de:'Einwohner',target:24},{id:'settlement-connected',en:'Connected residents',de:'Einwohner mit Straßenanschluss',target:20},{id:'settlement-jobs',en:'Filled jobs',de:'Besetzte Arbeitsplätze',target:4}]},
 {en:'A living community',de:'Eine lebendige Gemeinde',descriptionEn:'Build a stable community with jobs and public services.',descriptionDe:'Entwickle eine Gemeinde mit Arbeit und öffentlichen Diensten.',unlockEn:'Farms, workshops, factories, warehouses, waterworks and connected highway trade',unlockDe:'Farmen, Werkstätten, Fabriken, Lager, Wasserwerk und Handel über den Highway',goals:[{id:'community-residents',en:'Residents',de:'Einwohner',target:80},{id:'community-jobs',en:'Filled jobs',de:'Besetzte Arbeitsplätze',target:18},{id:'community-service',en:'Best public service coverage %',de:'Beste Dienstabdeckung %',target:65},{id:'community-happiness',en:'Happiness %',de:'Zufriedenheit %',target:80}]},
 {en:'Economic independence',de:'Wirtschaftliche Unabhängigkeit',descriptionEn:'Produce goods locally and connect your industry to shops.',descriptionDe:'Produziere vor Ort und verbinde Betriebe mit Geschäften.',unlockEn:'Power station, metals, higher density and improved logistics',unlockDe:'Kraftwerk, Metalle, höhere Dichte und erweiterte Logistik',goals:[{id:'economy-residents',en:'Residents',de:'Einwohner',target:120},{id:'economy-production',en:'Local production / min',de:'Lokale Produktion / min',target:12},{id:'economy-delivery',en:'Successful local freight delivery',de:'Erfolgreiche lokale Warenlieferung',target:1},{id:'economy-storage',en:'Connected storage capacity',de:'Angeschlossene Lagerkapazität',target:100}]},
 {en:'Modern infrastructure',de:'Moderne Infrastruktur',descriptionEn:'Build your own utility network and grow a productive city.',descriptionDe:'Baue eine eigene Versorgung und entwickle deine Stadt weiter.',unlockEn:'Regional utility plants, technology, regional projects and advanced industry',unlockDe:'Regionale Versorgungsanlagen, Technologie, regionale Aufträge und fortgeschrittene Industrie',goals:[{id:'modern-residents',en:'Residents',de:'Einwohner',target:250},{id:'modern-power',en:'Electricity coverage %',de:'Stromversorgung %',target:90},{id:'modern-water',en:'Water coverage %',de:'Wasserversorgung %',target:90},{id:'modern-jobs',en:'Filled jobs',de:'Besetzte Arbeitsplätze',target:60}]},
 {en:'Regional significance',de:'Regionale Bedeutung',descriptionEn:'Make your city part of the wider region. Keep building at your own pace.',descriptionDe:'Mach deine Stadt zu einem Teil der Region. Entwickle sie in deinem Tempo weiter.',unlockEn:'All current content available',unlockDe:'Alle bisherigen Inhalte verfügbar',goals:[{id:'region-residents',en:'Residents',de:'Einwohner',target:500},{id:'region-connection',en:'Regional freight connection',de:'Regionale Frachtanbindung',target:1},{id:'region-project',en:'Goods delivered to regional projects',de:'Waren an Regionalprojekte geliefert',target:60}]}
] as const;
export type ChapterGoalId=typeof CHAPTERS[number]['goals'][number]['id'];
type GoalDef={id:ChapterGoalId;en:string;de:string;target:number};
export type ChapterProgress=GoalDef&{value:number};
const goalIds:readonly string[]=CHAPTERS.flatMap<string>(c=>c.goals.map(g=>g.id));
export const chapterIndex=(w:World)=>w.chapter??0;
const explicit:Partial<Record<Kind,number>>={'house-a':0,'house-b':0,'house-c':0,tree:0,park:0,shop:0,road:0,'country-road':0,avenue:1,highway:3,'house-d':1,'house-e':1,'house-f':1,'house-g':2,office:1,'botanical-garden':1,'recreation-park':1,'civic-plaza':2,'apartment-tower':3,'residential-skyscraper':4,'office-tower':3,'business-skyscraper':4,'metalworks':3,'technology-plant':4,'large-factory':3,logistics:2,'distribution-center':3,'bus-stop':1,'rail-track':2,'passenger-station':2,'freight-terminal':2,'cargo-harbor':2,'ferry-terminal':1,'fish-farm':2,'waterfront-pier':1,'waterfront-park':1,'floating-garden':1,'navigation-buoy':1};
export function buildingChapter(kind:Kind):number{
 if(explicit[kind]!==undefined)return explicit[kind]!;
 if(isUtility(kind))return kind==='wind-turbine'||kind==='water-tower'?0:kind==='solar-farm'?1:kind==='waterworks'?2:kind==='power-station'?3:4;
 const b=BUILDINGS.find(b=>b.id===kind)!;
 return b.category==='services'?1:b.category==='industrial'?2:Math.min(4,b.rank);
}
export function chapterGoalValue(id:ChapterGoalId,w:World,m:Metrics):number{
 switch(id){
 case 'settlement-residents':case 'community-residents':case 'economy-residents':case 'modern-residents':case 'region-residents':return Math.floor(w.population);
 case 'settlement-connected':return m.population.connectedResidents;
 case 'settlement-jobs':case 'community-jobs':case 'modern-jobs':return m.employed;
 case 'community-service':return Math.round(100*Math.max(...Object.values(m.services.summary).map(s=>s.coverage)));
 case 'community-happiness':return m.happiness;
 case 'economy-production':return Math.floor(GOODS.reduce((n,g)=>n+m.market.goods[g].production,0));
 case 'economy-delivery':return w.chapterGoals?.includes(id)?1:0;
 case 'economy-storage':{const city=accessCity(w.city,w.zones);return city.reduce((n,l)=>n+(recipes[l.kind]?.warehouse&&accessRoadKeys(city,l).length?recipes[l.kind]!.capacity:0),0);}
 case 'modern-power':case 'modern-water':{const key=id==='modern-power'?'power':'water';return [...m.utilities.facilities.values()].some(f=>f.connected&&f.capacity[key]>0)&&m.population.residents>=80?Math.floor(m.utilities.coverage[key]*100):0;}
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
 if(!chapterCareer(w)||chapterIndex(w)!==2||w.chapterGoals?.includes('economy-delivery'))return w;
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
// Migrate existing careers without revoking any previously available construction.
export function adoptChapters(w:World,oldUnlocked:readonly Kind[],oldProjects:boolean):World{
 if(w.mode!=='career'||chapterCareer(w))return w;
 const index=Math.max(oldProjects||w.projects?.active||hasExternalFreight(w)?4:0,...oldUnlocked.map(buildingChapter),...w.city.map(l=>buildingChapter(l.kind)));
 return {...w,guided:true,chapter:index,chapterStarted:w.seconds,chapterGoals:CHAPTERS.slice(0,index).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id))};
}

export function chapterAdvice(goals:readonly ChapterProgress[],language:'de'|'en'){
 const g=goals.find(g=>g.value<g.target);if(!g)return '';
 const t=(en:string,de:string)=>language==='de'?de:en;
 switch(g.id){
 case 'settlement-connected':return t('Zone housing along streets and let at least 20 connected residents move in.','Weise Wohnflächen entlang von Straßen aus und lass mindestens 20 angeschlossene Einwohner einziehen.');
 case 'settlement-jobs':case 'community-jobs':case 'modern-jobs':return t('Connect shops, offices or other available workplaces to homes.','Verbinde Geschäfte, Büros oder andere verfügbare Arbeitsplätze mit Wohngebieten.');
 case 'community-service':return t('Place a public service near occupied homes. Use its coverage preview.','Platziere einen öffentlichen Dienst nahe bewohnter Häuser. Nutze die Abdeckungsvorschau.');
 case 'community-happiness':return t('Improve street access, add greenery and provide services.','Verbessere Straßenanschlüsse, ergänze Grünflächen und öffentliche Dienste.');
 case 'economy-production':return t('A connected farm or workshop with workers produces local goods.','Eine angeschlossene Farm oder Werkstatt mit Personal produziert lokale Waren.');
 case 'economy-delivery':return t('Connect local producers to shops, processors or warehouses. Trucks deliver automatically.','Verbinde lokale Erzeuger mit Geschäften, Betrieben oder Lagern. LKW liefern automatisch.');
 case 'economy-storage':return t('Build a connected warehouse to buffer goods.','Baue ein angeschlossenes Lager, um Waren zwischenzuspeichern.');
 case 'modern-power':return t('Maintain at least 90% electricity coverage with a connected local plant.','Erreiche mindestens 90 % Stromversorgung mit einer angeschlossenen lokalen Anlage.');
 case 'modern-water':return t('Maintain at least 90% water coverage with a connected local facility.','Erreiche mindestens 90 % Wasserversorgung mit einer angeschlossenen lokalen Anlage.');
 case 'region-connection':return t('Connect a local producer or warehouse to the north-edge highway.','Verbinde einen Erzeuger oder ein Lager mit dem Highway am Nordrand.');
 case 'region-project':return t('Accept a regional project and deliver 60 units. Completing the entire contract is optional.','Nimm einen Regionalauftrag an und liefere 60 Wareneinheiten. Der vollständige Abschluss ist freiwillig.');
 default:return t('Add connected housing and give residents time to move in.','Ergänze angeschlossenen Wohnraum und gib Einwohnern Zeit zum Einziehen.');
 }
}
