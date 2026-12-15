import {earlySpec} from './districtModel';
import {bridgeComplete,bridgeAvailable,damAvailable,damComplete} from './districtLandmarks';
import {BUILDINGS,isUtility,isService,isRoad,isRail,isOffice,isRecreation,isWaterBuilding,UTILITY_RULES,SERVICE_RULES,metroSpec,isMetroSite,facilityRules} from './districtModel';
import type {Kind,Category} from './districtModel';
import type {World,Metrics} from './districtEconomy';
import {GOODS,recipes,inventoryCapacity} from './districtMarket';
import type {Good} from './districtMarket';
import {retailCapacityPerShop} from './districtScaling';
import {utilityDemand} from './districtUtilities';
import {jobsFor} from './districtNeighborhood';
import {chapterCareer,chapterIndex,chapterBuildingAvailable,chapterReached} from './districtChapters';

export const guidedCareer=(w:World)=>w.mode==='career'&&w.guided===true;
const staged:Partial<Record<Kind,number>>={shop:0,park:0,'country-road':0,'police-station':1,'fire-station':1,school:2,hospital:2,farm:2,workshop:2,warehouse:2,tank:3,factory:3,'materials-plant':3,logistics:4,metalworks:4,'large-factory':5,'distribution-center':5,'technology-plant':6,'wind-turbine':3,'solar-farm':3,'power-station':4,'water-tower':4,waterworks:5,'regional-power-station':6,'regional-waterworks':6,highway:3};
export const requiredRank=(w:World,kind:Kind)=>guidedCareer(w)?staged[kind]??BUILDINGS.find(b=>b.id===kind)!.rank:BUILDINGS.find(b=>b.id===kind)!.rank;
export const canUnlockBuilding=(w:World,kind:Kind)=>!earlySpec(kind)&&kind!=='landmark-freight-hub'&&kind!=='landmark-hydro-plant'&&(w.mode==='sandbox'||(chapterCareer(w)?chapterBuildingAvailable(w,kind):w.rank>=requiredRank(w,kind)));
export const systemAvailable=(w:World,system:'services'|'goods'|'power'|'water'|'projects')=>chapterCareer(w)?chapterReached(w,({services:1,goods:4,power:0,water:0,projects:1}[system]),({services:1,goods:2,power:0,water:0,projects:1}[system])):!guidedCareer(w)||w.rank>=({services:1,goods:2,power:3,water:4,projects:1}[system]);
export const projectRank=(w:World,rank:number)=>guidedCareer(w)?rank+2:rank;
export const projectAvailable=(w:World,rank:number)=>w.mode==='sandbox'||(chapterCareer(w)?chapterReached(w,9,4):w.rank>=projectRank(w,rank));
export const growthPace=(w:World)=>chapterCareer(w)?([.65,.72,.75,.78,.8,.83,.85,.87,.9,.9,.9][chapterIndex(w)]??.9):guidedCareer(w)?w.rank<3 ? .65 : w.rank<5 ? .8 : .9:1;
const transitionElapsed=(w:World)=>Math.max(0,w.seconds-(w.chapterStarted??w.seconds));
export const starterRetailSupport=(w:World)=>chapterCareer(w)?!chapterReached(w,4,2)?1:chapterIndex(w)===4?Math.max(.25,1-transitionElapsed(w)/400):0:!guidedCareer(w)?0:w.rank<2?1:w.rank===2?Math.max(0,Math.min(1,1-(w.population-80)/100)):0;
export const utilityTransition=(w:World)=>chapterCareer(w)?{power:0,water:0}:!guidedCareer(w)?{power:0,water:0}:{power:w.rank<3?1:Math.max(0,Math.min(1,1-(w.population-180)/220)),water:w.rank<4?1:Math.max(0,Math.min(1,1-(w.population-400)/500))};
export type CatalogGroup=Category|'utilities'|'waterfront'|'airport';
export const catalogGroup=(kind:Kind):CatalogGroup=>kind.startsWith('airport-')?'airport':isUtility(kind)?'utilities':isWaterBuilding(kind)?'waterfront':BUILDINGS.find(b=>b.id===kind)!.category;
export const GUIDE=[
 {icon:'⌂',en:'Found a neighborhood',de:'Ein Viertel entsteht',bodyEn:'Connect a few homes to a street, then add a small shop and greenery. New residents arrive gradually. A fixed regional utility allowance helps you get started; build local plants as needed. Temporary support supplies small shops.',bodyDe:'Verbinde einige Häuser mit einer Straße und ergänze ein kleines Geschäft und Grünflächen. Einwohner ziehen langsam ein. Eine feste regionale Grundversorgung erleichtert den Start. Ergänze lokale Anlagen bei Bedarf. Starthilfe unterstützt kleine Geschäfte.'},
 {icon:'✚',en:'Care for your residents',de:'Für Einwohner sorgen',bodyEn:'Police and fire services now open up. Their build preview shows coverage. Services improve quality of life; there is no disaster timer.',bodyDe:'Polizei und Feuerwehr werden freigeschaltet. Die Bauvorschau zeigt die Abdeckung. Dienste verbessern die Lebensqualität – es gibt keinen Katastrophen-Countdown.'},
 {icon:'⚙',en:'Build a local economy',de:'Eine lokale Wirtschaft aufbauen',bodyEn:'Farms, workshops and storage are available. The shop starter supply gradually ends. Goods now arrive automatically by truck; build only what you need.',bodyDe:'Farmen, Werkstätten und Lager sind verfügbar. Die Starthilfe für Geschäfte läuft aus. Waren kommen automatisch per LKW – baue nur so viel, wie du brauchst.'},
 {icon:'ϟ',en:'Generate local electricity',de:'Strom selbst erzeugen',bodyEn:'Wind and solar now supplement the gradually declining starter supply. Select a plant to see current coverage. Streets distribute electricity automatically.',bodyDe:'Wind und Solar ergänzen jetzt die langsam auslaufende Grundversorgung. Wähle eine Anlage für die Abdeckungsansicht. Straßen verteilen Strom automatisch.'},
 {icon:'◈',en:'Expand water and industry',de:'Wasser und Industrie ausbauen',bodyEn:'Water towers, metalworks and improved logistics are available. Water is distributed automatically. Shortfalls only reduce output moderately.',bodyDe:'Wassertürme, Metallwerke und bessere Logistik sind verfügbar. Wasser wird automatisch verteilt. Engpässe bremsen die Produktion nur moderat.'},
 {icon:'▰',en:'Connect to the region',de:'Die Region mitgestalten',bodyEn:'Voluntary regional contracts now open. Surplus goods travel to the highway automatically. There are no deadlines; local needs come first.',bodyDe:'Freiwillige regionale Bauaufträge sind verfügbar. Überschüsse fahren automatisch zum Highway. Es gibt keine Fristen; lokale Bedürfnisse haben Vorrang.'}
] as const;
export const guideStage=(w:World)=>Math.min(w.rank,GUIDE.length-1);
export function cityHint(w:World,m:Metrics,language:'de'|'en',external:boolean):{group:CatalogGroup|'projects';text:string}{
 const t=(en:string,de:string)=>language==='de'?de:en;
 if(m.homes===0)return {group:'residential',text:t('Start with a few homes beside a street.','Beginne mit einigen Häusern neben einer Straße.')};
 if(m.connected<m.homes)return {group:'infrastructure',text:t('Connect homes to streets so residents can move in more easily.','Verbinde Wohnhäuser mit Straßen, damit Einwohner leichter zuziehen.')};
 if(w.rank>=1||guidedCareer(w))if(!w.city.some(l=>l.kind==='shop'))return {group:'commercial',text:t('Build a local shop to provide goods and jobs.','Baue ein Geschäft für Warenversorgung und Arbeitsplätze.')};
 if(systemAvailable(w,'power')&&m.utilities.coverage.power<.85)return {group:'utilities',text:t('Electricity is low. Add a connected power source.','Strom ist knapp. Ergänze eine angeschlossene Stromquelle.')};
 if(systemAvailable(w,'water')&&m.utilities.coverage.water<.85)return {group:'utilities',text:t('Water is low. Add a connected water facility.','Wasser ist knapp. Ergänze eine angeschlossene Wasseranlage.')};
 if(m.population.unemployed>=8&&m.employment<75)return {group:systemAvailable(w,'goods')?'industrial':'commercial',text:t('Your city has job seekers. Create a few more jobs.','Deine Stadt hat Arbeitssuchende. Schaffe einige weitere Arbeitsplätze.')};
 if(systemAvailable(w,'goods')&&!w.city.some(l=>l.kind==='farm'))return {group:'industrial',text:t('A farm can supply food locally. Connect it to your streets.','Eine Farm kann lokal Lebensmittel liefern. Schließe sie ans Straßennetz an.')};
 if(systemAvailable(w,'services')&&m.population.residents>=24&&m.services.summary['police-station'].coverage<.45)return {group:'services',text:t('A police station can improve residential coverage.','Eine Polizeiwache kann die Wohngebietsversorgung verbessern.')};
 if(systemAvailable(w,'projects')&&w.rank>=5&&!external)return {group:'infrastructure',text:t('Connect industry to the highway, a regional rail terminal or a harbor on a waterway to the map edge.','Verbinde Industrie für regionalen Handel mit dem Highway, einem regionalen Güterbahnhof oder einem Hafen mit Wasserweg zum Kartenrand.')};
 if(damAvailable(w)&&w.landmarkDam&&!damComplete(w.landmarkDam))return {group:'projects',text:t('Build the hydroelectric dam for clean power and a second crossing.','Baue den Wasserkraftdamm für sauberen Strom und eine zweite Querung.')};
 if(bridgeAvailable(w)&&w.landmarkBridge&&!bridgeComplete(w.landmarkBridge))return {group:'projects',text:t('A permanent river crossing awaits construction.','Eine dauerhafte Flussquerung wartet auf ihren Bau.')};
 if(m.capacity>0&&w.population/m.capacity>.85)return {group:'residential',text:t('Make room for new residents with more housing.','Schaffe Platz für neue Einwohner mit mehr Wohnraum.')};
 return {group:'nature',text:t('Your city has room to grow. Add greenery or let it develop at its own pace.','Deine Stadt hat Raum zum Wachsen. Ergänze Grünflächen oder lass sie in Ruhe weiterwachsen.')};
}
export const GOOD_INFO:Record<Good,{icon:string;en:string;de:string}>={food:{icon:'🌾',en:'Food',de:'Lebensmittel'},consumer:{icon:'▣',en:'Consumer goods',de:'Konsumgüter'},materials:{icon:'▤',en:'Materials',de:'Baustoffe'},industrial:{icon:'⚙',en:'Industrial goods',de:'Industriegüter'},metals:{icon:'⬡',en:'Metals',de:'Metalle'},technology:{icon:'▧',en:'Technology',de:'Technologie'}};
export const GROUP_ICON:Record<CatalogGroup,string>={residential:'⌂',commercial:'▣',infrastructure:'↔',nature:'♣',industrial:'⚙',services:'✚',utilities:'ϟ',waterfront:'≈',airport:'✈'};
export type BuildingFact={icon:string;value:string;label:string;tone:'neutral'|'input'|'output'|'power'|'water'};
export function buildingFacts(kind:Kind,language:'de'|'en',detail=false,showPower=true,showWater=true,population=0):BuildingFact[]{
 const b=BUILDINGS.find(b=>b.id===kind)!,out:BuildingFact[]=[],t=(en:string,de:string)=>language==='de'?de:en;
 const push=(icon:string,value:string,label:string,tone:BuildingFact['tone']='neutral')=>out.push({icon,value,label,tone});
 if(b.capacity)push('⌂',String(b.capacity),t('Housing places','Wohnplätze'));
 const jobs=jobsFor(kind);if(jobs)push('▦',String(jobs),isUtility(kind)||isService(kind)?t('Priority jobs','Priorisierte Arbeitsplätze'):t('Jobs','Arbeitsplätze'));
 if(isUtility(kind)){const r=UTILITY_RULES[kind];if(r.power)push('ϟ','+'+r.power,t('Nominal power capacity','Nennkapazität Strom'),'power');if(r.water)push('◈','+'+r.water,t('Nominal water capacity','Nennkapazität Wasser'),'water');}
 if(facilityRules(kind)){const r=facilityRules(kind)!;push(r.icon,String(r.capacity),t('Maximum residents served','Maximal versorgte Einwohner'),'output');}
 const recipe=recipes[kind];
 if(recipe?.warehouse)push('▤',String(Math.round(inventoryCapacity(kind,population))),t('Storage per good','Lager je Warengruppe'));
 else if(recipe){
  for(const g of GOODS){if(recipe.output[g])push(GOOD_INFO[g].icon,detail?'+'+recipe.output[g]+'/min':'+',t('Produces ','Produziert ')+GOOD_INFO[g][language],'output');}
  for(const g of GOODS){if(recipe.input[g])push(GOOD_INFO[g].icon,detail?'−'+recipe.input[g]+'/min':'−',t('Consumes ','Verbraucht ')+GOOD_INFO[g][language],'input');}
 }
 if(kind==='shop'){push('▣',detail?Math.round(retailCapacityPerShop(population))+'/min':t('Retail','Verkauf'),t('Sells food and consumer goods','Verkauft Lebensmittel und Konsumgüter'),'output');for(const g of ['food','consumer'] as const)push(GOOD_INFO[g].icon,'−',t('Receives ','Erhält ')+GOOD_INFO[g][language],'input');}
 if(b.category==='nature')push('♣',t('Green','Grün'),t('Improves nearby housing and happiness','Verbessert Wohnumfeld und Zufriedenheit'),'output');
 if(!isRoad(kind)&&b.category!=='nature'&&!isUtility(kind)){const d=utilityDemand({x:0,z:0,kind,rotation:0});if(showPower&&d.power)push('ϟ',detail?'−'+Number(d.power.toFixed(1)):'−',t('Electricity demand','Strombedarf'),'power');if(showWater&&d.water)push('◈',detail?'−'+Number(d.water.toFixed(1)):'−',t('Water demand','Wasserbedarf'),'water');}
 return out;
}
export function buildingPurpose(kind:Kind,language:'de'|'en'){
 if(kind==='district-frontage')return language==='de'?'Dekoratives Nebengebäude des Industrieviertels. Keine Arbeitsplätze, Produktion oder Versorgungskosten.':'Decorative industrial frontage. No jobs, production or utility costs.';
 if(isMetroSite(kind)){const spec=metroSpec(kind)!;return language==='de'?spec.size+' × '+spec.size+' Felder. Drei Bauabschnitte mit echten Warenlieferungen.':spec.size+' × '+spec.size+' tiles. Three construction stages with actual goods deliveries.';}
 if(kind==='research-center')return language==='de'?'Reserviert 6 × 6 Felder. Drei Bauabschnitte werden durch lokale LKW-Lieferungen abgeschlossen.':'Reserves 6 × 6 tiles. Complete three construction stages through local truck deliveries.';
 const t=(en:string,de:string)=>language==='de'?de:en,b=BUILDINGS.find(b=>b.id===kind)!;
 if(isUtility(kind))return t('Supplies connected streets. Priority staffing; actual capacity depends on available workers.','Versorgt angeschlossene Straßen. Vorrang bei der Jobvergabe; Kapazität hängt vom verfügbaren Personal ab.');
 if(isService(kind))return t('Improves residential coverage along reachable roads. Upgrade the existing facility in its inspection panel; staff have priority over private businesses.','Verbessert die Wohngebietsversorgung entlang erreichbarer Straßen. Ausbau direkt im Informationsfenster; Personal hat Vorrang vor Privatbetrieben.');
 if(kind==='airport-runway')return t('Build at least eight straight, aligned runway tiles on level land. Connect a taxiway at either end.','Baue mindestens acht gerade, gleich ausgerichtete Landebahnfelder auf ebenem Gelände. Schließe an einem Ende einen Rollweg an.');
 if(kind==='airport-taxiway')return t('Connect runway ends to aircraft stands. Turns and intersections connect automatically.','Verbinde Landebahnenden mit Stellplätzen. Kurven und Kreuzungen verbinden sich automatisch.');
 if(kind==='airport-gate')return t('Place beside a passenger terminal and connect to a taxiway. One aircraft parks here for turnaround.','Neben ein Passagierterminal setzen und mit einem Rollweg verbinden. Hier wird ein Flugzeug abgefertigt.');
 if(kind==='airport-terminal')return t('Connect a road and an adjacent aircraft stand. Needs staff, power and a nearby control tower.','Straße und angrenzenden Stellplatz anschließen. Benötigt Personal, Strom und einen nahen Kontrolltower.');
 if(kind==='airport-tower')return t('Connect a road within six tiles of the terminal. Staff and electricity enable flight operations.','Straßenanschluss innerhalb von sechs Feldern zum Terminal. Personal und Strom ermöglichen den Flugbetrieb.');
 if(kind==='bus-stop')return t('Connect stops to the same road network near homes and workplaces. City buses carry existing commuters.','Verbinde Haltestellen im selben Straßennetz nahe Wohnhäusern und Arbeitsplätzen. Stadtbusse befördern vorhandene Pendler.');
 if(kind==='cargo-harbor')return t('Build on a bank, rotate the rear toward navigable water and connect a road. Ships transfer real cargo; only a water route to the map edge enables regional trade.','Am Ufer bauen, Rückseite zum schiffbaren Wasser drehen und Straße anschließen. Schiffe transportieren echte Waren; Regionalhandel nur bei Wasserweg zum Kartenrand.');
 if(kind==='ferry-terminal')return t('Place two staffed, powered landings on the same navigable water body. Ferries connect commuter routes, including disconnected road networks.','Zwei besetzte, versorgte Anleger am selben schiffbaren Gewässer bauen. Fähren verbinden Pendlerwege auch zwischen getrennten Straßennetzen.');
 if(kind==='fish-farm')return t('Shore aquaculture produces food using workers, utilities and truck deliveries. Fishing boats make local excursions.','Ufernahe Fischzucht produziert Lebensmittel mit Personal, Versorgung und LKW-Transport. Fischerboote fahren auf dem Gewässer.');
 if(kind==='waterfront-pier')return t('A leisure landing with local sailing trips; rotate toward water.','Freizeitanleger mit kleinen Segelrunden; zum Wasser drehen.');
 if(kind==='waterfront-park')return t('A waterfront recreation area with local neighborhood benefits.','Erholungsfläche am Ufer mit positiven Effekten für die Nachbarschaft.');
 if(kind==='floating-garden')return t('Place on water. Provides nearby green space; leaves ship routes clear around it.','Auf dem Wasser platzieren. Begrünt die Nachbarschaft; Schiffe umfahren die Anlage.');
 if(kind==='navigation-buoy')return t('Place on navigable water as a visual navigation marker; ships route around it.','Als sichtbare Navigationsmarkierung auf schiffbarem Wasser platzieren; Schiffe umfahren sie.');
 if(isRail(kind))return t('Close a circuit through two matching stations; connect both ends of each platform. Branches switch automatically; drag across a straight street at right angles.','Schließe einen Rundkurs über zwei passende Bahnhöfe; verbinde beide Enden jedes Bahnsteiggleises. Weichen werden automatisch gestellt; ziehe Gleise rechtwinklig über gerade Straßen.');
 if(kind==='passenger-station')return t('Two tiles: connect a street to the station building and rails to either end of the rear track. Needs a closed circuit through another passenger station, 25% staff and 35% electricity; basic service runs even without riders.','Zwei Felder: Straße ans Gebäude, Gleise an die Enden des hinteren Gleisfelds anschließen. Benötigt einen Rundkurs über einen weiteren Personenbahnhof, 25 % Personal und 35 % Strom. Grundbetrieb auch ohne Fahrgäste.');
 if(kind==='freight-terminal')return t('Two tiles: connect a street to the warehouse and rails to the rear track. Needs staff, power, cargo demand and a closed circuit or a regional map-edge connection.','Zwei Felder: Straße ans Lager, Gleise ans hintere Gleisfeld. Benötigt Personal, Strom, Warenbedarf und einen Rundkurs oder regionalen Gleisanschluss am Kartenrand.');
 if(isRoad(kind))return kind==='highway'?t('Fast through traffic; no direct building access.','Schneller Durchgangsverkehr; kein direkter Gebäudeanschluss.'):t('Connects homes, jobs, freight and utilities.','Verbindet Wohnhäuser, Arbeitsplätze, Fracht und Versorgung.');
 if(b.capacity)return t('Provides homes for new residents. Roads and greenery improve growth.','Schafft Wohnraum für neue Einwohner. Straßen und Grünflächen fördern Wachstum.');
 if(kind==='shop')return t('Sells food and consumer goods locally; later supplied by truck.','Verkauft Lebensmittel und Konsumgüter lokal; später erfolgt die Versorgung per LKW.');
 if(isOffice(kind))return t('Creates office jobs and commercial tax revenue.','Schafft Büroarbeitsplätze und Gewerbesteuereinnahmen.');
 if(recipes[kind]?.warehouse)return t('Automatically stores and redistributes goods.','Lagert und verteilt Waren automatisch.');
 if(recipes[kind])return t('Automatically receives inputs and produces goods. Rates are nominal at full staffing.','Erhält Rohstoffe automatisch und produziert Waren. Mengen gelten nominal bei voller Besetzung.');
 if(isRecreation(kind))return t('Improves local land value and city happiness.','Steigert den Lagewert und die Zufriedenheit.');
 return t('Improves nearby residential quality.','Verbessert das Wohnumfeld.');
}
