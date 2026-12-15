export const GRID=12;
export const MAX_GRID=180;
export const RANKS=[{en:'Settlement',de:'Siedlung',population:0},{en:'Hamlet',de:'Weiler',population:24},{en:'Village',de:'Dorf',population:80},{en:'Town',de:'Kleinstadt',population:180},{en:'City',de:'Stadt',population:400},{en:'Metropolis',de:'Metropole',population:900},{en:'Regional capital',de:'Regionalzentrum',population:2200},{en:'Greater metropolis',de:'Großmetropole',population:6000},{en:'Megacity',de:'Megacity',population:15000}] as const;
export type Category='residential'|'commercial'|'infrastructure'|'nature'|'industrial'|'services';
export const DISTRICT_MODE_ID='midnight-district';
export const METRO_SPECS=[
 {
  "id": "power",
  "site": "metro-site-power",
  "kind": "metro-power",
  "en": "Metropolitan Power Complex",
  "de": "Metropolkraftwerk",
  "pack": "kenney/industrial-2.0",
  "file": "building-o",
  "size": 6,
  "cost": 40000000,
  "jobs": 800,
  "maintenance": 55000,
  "power": 240000,
  "water": 0,
  "service": null,
  "capacity": 0,
  "range": 0
 },
 {
  "id": "water",
  "site": "metro-site-water",
  "kind": "metro-water",
  "en": "Water Treatment Megaplex",
  "de": "Wasseraufbereitungszentrum",
  "pack": "kenney/industrial-2.0",
  "file": "building-m",
  "size": 6,
  "cost": 28000000,
  "jobs": 550,
  "maintenance": 38000,
  "power": 0,
  "water": 300000,
  "service": null,
  "capacity": 0,
  "range": 0
 },
 {
  "id": "health",
  "site": "metro-site-health",
  "kind": "metro-health",
  "en": "Metropolitan Medical Center",
  "de": "Metropolklinikum",
  "pack": "kenney/commercial-2.1",
  "file": "building-m",
  "size": 6,
  "cost": 18000000,
  "jobs": 1200,
  "maintenance": 32000,
  "power": 0,
  "water": 0,
  "service": "hospital",
  "capacity": 300000,
  "range": 320
 },
 {
  "id": "police",
  "site": "metro-site-police",
  "kind": "metro-police",
  "en": "Central Security Headquarters",
  "de": "Zentrales Polizeipräsidium",
  "pack": "kenney/commercial-2.1",
  "file": "building-e",
  "size": 4,
  "cost": 12000000,
  "jobs": 650,
  "maintenance": 20000,
  "power": 0,
  "water": 0,
  "service": "police-station",
  "capacity": 250000,
  "range": 300
 },
 {
  "id": "fire",
  "site": "metro-site-fire",
  "kind": "metro-fire",
  "en": "Emergency Response Center",
  "de": "Katastrophenschutzzentrum",
  "pack": "kenney/industrial-2.0",
  "file": "building-p",
  "size": 4,
  "cost": 14000000,
  "jobs": 700,
  "maintenance": 22000,
  "power": 0,
  "water": 0,
  "service": "fire-station",
  "capacity": 270000,
  "range": 310
 },
 {
  "id": "education",
  "site": "metro-site-education",
  "kind": "metro-education",
  "en": "Metropolitan Education Campus",
  "de": "Metropol-Bildungscampus",
  "pack": "kenney/commercial-2.1",
  "file": "building-k",
  "size": 6,
  "cost": 16000000,
  "jobs": 1000,
  "maintenance": 26000,
  "power": 0,
  "water": 0,
  "service": "school",
  "capacity": 260000,
  "range": 285
 }
] as const;
export type MetroSpec=typeof METRO_SPECS[number];
export type MetroId=MetroSpec['id'];
// Small, permanent, pre-sited projects. No manual catalog placement.
export const EARLY_LANDMARKS=[
 {id:'landmark-market-square',en:'Historic Market Square',de:'Historischer Marktplatz',category:'nature',phase:1,cost:800,size:3,duration:25,jobs:0,maintenance:2,radius:6,appeal:9,offset:[7,7]},
 {id:'landmark-water-tower',en:'Historic Water Tower',de:'Historischer Wasserturm',category:'industrial',phase:1,cost:1200,size:1,duration:35,jobs:2,maintenance:2,radius:0,appeal:0,offset:[-8,-5]},
 {id:'landmark-botanical-garden',en:'Grand Botanical Garden',de:'Großer botanischer Garten',category:'nature',phase:2,cost:1800,size:3,duration:55,jobs:0,maintenance:4,radius:9,appeal:14,offset:[-9,8]},
 {id:'landmark-observatory',en:'Panorama Observatory',de:'Panorama-Aussichtsturm',category:'nature',phase:2,cost:2000,size:3,duration:60,jobs:0,maintenance:3,radius:7,appeal:8,offset:[12,-10]},
 {id:'landmark-bus-exchange',en:'Central Bus Exchange',de:'Zentraler Busbahnhof',category:'infrastructure',phase:3,cost:2500,size:3,duration:45,jobs:4,maintenance:5,radius:0,appeal:0,offset:[-7,1]},
 {id:'landmark-quarry',en:'Regional Quarry',de:'Regionaler Steinbruch',category:'industrial',phase:4,cost:3000,size:3,duration:50,jobs:10,maintenance:6,radius:0,appeal:0,offset:[10,13]},
] as const;
export type EarlyId=typeof EARLY_LANDMARKS[number]['id'];
export const earlySpec=(kind:string)=>EARLY_LANDMARKS.find(s=>s.id===kind);
export const earlyCells=(c:Cell,size:number):Cell[]=>{const r=(size-1)/2;return Array.from({length:size*size},(_,i)=>({x:c.x+i%size-r,z:c.z+Math.floor(i/size)-r}));};
export const BUILDINGS=[
 ...EARLY_LANDMARKS.map(s=>({id:s.id,pack:'original',file:s.id,en:s.en,de:s.de,category:s.category,cost:0,capacity:0,rank:8})),
 {id:'house-a',pack:'suburban',file:'building-type-a',en:'Cottage',de:'Landhaus',category:'residential',cost:250,capacity:8,rank:0},
 {id:'house-b',pack:'suburban',file:'building-type-b',en:'Family house',de:'Familienhaus',category:'residential',cost:360,capacity:12,rank:0},
 {id:'house-c',pack:'suburban',file:'building-type-c',en:'Townhouse',de:'Stadthaus',category:'residential',cost:500,capacity:18,rank:1},
 {id:'tree',pack:'suburban',file:'tree-small',en:'Small tree',de:'Kleiner Baum',category:'nature',cost:50,capacity:0,rank:0},
 {id:'road',pack:'roads',file:'road-straight',en:'City street',de:'Stadtstraße',category:'infrastructure',cost:25,capacity:0,rank:0},
 {id:'house-d',pack:'suburban',file:'building-type-d',en:'Large residence',de:'Großes Wohnhaus',category:'residential',cost:800,capacity:30,rank:2},
 {id:'park',pack:'suburban',file:'tree-large',en:'Green space',de:'Grünfläche',category:'nature',cost:150,capacity:0,rank:1},
 {id:'shop',pack:'commercial',file:'building-a',en:'Local business',de:'Lokales Gewerbe',category:'commercial',cost:600,capacity:0,rank:1},
 {id:'office',pack:'commercial',file:'building-b',en:'Office building',de:'Bürogebäude',category:'commercial',cost:1500,capacity:0,rank:3},
 {id:'house-e',pack:'suburban',file:'building-type-e',en:'Garden residence',de:'Gartenresidenz',category:'residential',cost:680,capacity:24,rank:1},
 {id:'house-f',pack:'suburban',file:'building-type-f',en:'Residential block',de:'Wohnblock',category:'residential',cost:1250,capacity:48,rank:3},
 {id:'house-g',pack:'suburban',file:'building-type-g',en:'Grand residence',de:'Große Residenz',category:'residential',cost:2400,capacity:80,rank:4},
 {id:'farm',pack:'kenney/industrial-2.0',file:'building-i',en:'Crop farm (3 × 3)',de:'Ackerbau (3 × 3)',category:'industrial',cost:900,capacity:0,rank:0},
 {id:'farm-field',pack:'kenney/industrial-2.0',file:'building-i',en:'Farm field',de:'Ackerfläche',category:'industrial',cost:0,capacity:0,rank:0},
 {id:'workshop',pack:'industrial',file:'building-h',en:'Workshop',de:'Werkstatt',category:'industrial',cost:450,capacity:0,rank:1},
 {id:'warehouse',pack:'kenney/industrial-2.0',file:'building-j',en:'Warehouse',de:'Lagerhalle',category:'industrial',cost:650,capacity:0,rank:1},
 {id:'factory',pack:'industrial',file:'building-d',en:'Factory',de:'Fabrik',category:'industrial',cost:1100,capacity:0,rank:2},
 {id:'logistics',pack:'industrial',file:'building-n',en:'Logistics center',de:'Logistikzentrum',category:'industrial',cost:1800,capacity:0,rank:3},
 {id:'large-factory',pack:'industrial',file:'building-q',en:'Industrial plant',de:'Großfabrik',category:'industrial',cost:3200,capacity:0,rank:4},
 {id:'tank',pack:'industrial',file:'detail-tank',en:'Storage tank',de:'Lagertank',category:'industrial',cost:180,capacity:0,rank:1},
 {id:'police-station',pack:'kenney/commercial-2.1',file:'building-e',en:'Police station',de:'Polizeiwache',category:'services',cost:850,capacity:0,rank:1},
 {id:'fire-station',pack:'kenney/industrial-2.0',file:'building-p',en:'Fire station',de:'Feuerwache',category:'services',cost:1100,capacity:0,rank:1},
 {id:'hospital',pack:'kenney/commercial-2.1',file:'building-m',en:'Hospital',de:'Krankenhaus',category:'services',cost:1800,capacity:0,rank:2},
 {id:'school',pack:'kenney/commercial-2.1',file:'building-k',en:'School',de:'Schule',category:'services',cost:1250,capacity:0,rank:1},
 {"id":"apartment-tower","pack":"kenney/commercial-2.1","file":"building-skyscraper-a","en":"Apartment tower","de":"Wohnhochhaus","category":"residential","cost":4200,"capacity":144,"rank":5},
 {"id":"residential-skyscraper","pack":"kenney/commercial-2.1","file":"building-skyscraper-c","en":"Residential skyscraper","de":"Wohnwolkenkratzer","category":"residential","cost":8800,"capacity":280,"rank":6},
 {"id":"office-tower","pack":"kenney/commercial-2.1","file":"building-skyscraper-b","en":"Office tower","de":"Büroturm","category":"commercial","cost":4600,"capacity":0,"rank":5},
 {"id":"business-skyscraper","pack":"kenney/commercial-2.1","file":"building-skyscraper-e","en":"Business skyscraper","de":"Geschäftswolkenkratzer","category":"commercial","cost":9800,"capacity":0,"rank":7},
 {"id":"botanical-garden","pack":"kenney/nature-2.1","file":"tree_oak_fall","en":"Botanical garden","de":"Botanischer Garten","category":"nature","cost":650,"capacity":0,"rank":2},
 {"id":"civic-plaza","pack":"kenney/nature-2.1","file":"statue_obelisk","en":"Civic plaza","de":"Stadtplatz","category":"nature","cost":1100,"capacity":0,"rank":3},
 {"id":"recreation-park","pack":"kenney/nature-2.1","file":"tree_detailed","en":"Recreation park","de":"Erholungspark","category":"nature","cost":850,"capacity":0,"rank":2},
 {"id":"materials-plant","file":"building-a","en":"Materials plant","de":"Baustoffwerk","cost":1800,"rank":2,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"metalworks","file":"building-r","en":"Metalworks","de":"Metallwerk","cost":2900,"rank":3,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"technology-plant","file":"building-s","en":"Technology plant","de":"Technologiewerk","cost":5800,"rank":5,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"distribution-center","file":"building-t","en":"Distribution center","de":"Verteilzentrum","cost":3300,"rank":4,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"wind-turbine","file":"windmill","en":"Wind turbine","de":"Windkraftanlage","cost":850,"rank":1,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"solar-farm","file":"solar-panel-landscape-group","en":"Solar array","de":"Solarpark","cost":1450,"rank":1,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"power-station","file":"building-f","en":"Power station","de":"Kraftwerk","cost":3900,"rank":3,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"water-tower","file":"water-tower","en":"Water tower","de":"Wasserturm","cost":750,"rank":1,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {"id":"waterworks","file":"building-l","en":"Waterworks","de":"Wasserwerk","cost":3200,"rank":3,"pack":"kenney/industrial-2.0","category":"industrial","capacity":0},
 {id:'landmark-hydro-plant',pack:'kenney/industrial-2.0',file:'building-f',en:'Hydroelectric powerhouse',de:'Wasserkraft-Maschinenhaus',category:'industrial',cost:0,capacity:0,rank:8},
 {id:'regional-power-station',pack:'kenney/industrial-2.0',file:'building-o',en:'Regional power station',de:'Regionalkraftwerk',category:'industrial',cost:9200,capacity:0,rank:5},
 {id:'regional-waterworks',pack:'kenney/industrial-2.0',file:'building-m',en:'Regional waterworks',de:'Regionales Wasserwerk',category:'industrial',cost:7800,capacity:0,rank:5},
 {id:'country-road',pack:'roads',file:'road-straight',en:'Country road',de:'Landstraße',category:'infrastructure',cost:15,capacity:0,rank:0},
 {id:'avenue',pack:'roads',file:'road-straight',en:'Main road',de:'Hauptstraße',category:'infrastructure',cost:75,capacity:0,rank:1},
 {id:'highway',pack:'roads',file:'road-straight',en:'Highway',de:'Highway',category:'infrastructure',cost:150,capacity:0,rank:2},
 {id:'bus-stop',pack:'city-kit-cc0',file:'bus-stop',en:'Bus stop',de:'Bushaltestelle',category:'infrastructure',cost:120,capacity:0,rank:1},
 {id:'cargo-harbor',pack:'city-kit-cc0',file:'cargo-harbor',en:'Cargo harbor',de:'Güterhafen',category:'infrastructure',cost:2400,capacity:0,rank:3},
 {id:'ferry-terminal',pack:'kenney/pirate-2.1',file:'structure-platform-dock',en:'Passenger landing',de:'Personenanleger',category:'infrastructure',cost:950,capacity:0,rank:2},
 {id:'fish-farm',pack:'city-kit-cc0',file:'fish-farm',en:'Fish farm',de:'Fischzucht',category:'industrial',cost:850,capacity:0,rank:2},
 {id:'waterfront-pier',pack:'kenney/pirate-2.1',file:'structure-platform-dock-small',en:'Leisure pier',de:'Freizeitsteg',category:'nature',cost:180,capacity:0,rank:1},
 {id:'waterfront-park',pack:'city-kit-cc0',file:'waterfront-park',en:'Waterfront park',de:'Uferpark',category:'nature',cost:420,capacity:0,rank:1},
 {id:'floating-garden',pack:'city-kit-cc0',file:'floating-garden',en:'Floating garden',de:'Schwimmender Garten',category:'nature',cost:280,capacity:0,rank:1},
 {id:'navigation-buoy',pack:'kenney/watercraft-2.1',file:'buoy',en:'Navigation buoy',de:'Navigationsboje',category:'nature',cost:45,capacity:0,rank:1},
 {id:'rail-track',pack:'kenney/train-1.1',file:'railroad-straight',en:'Railway track',de:'Bahngleis',category:'infrastructure',cost:65,capacity:0,rank:3},
 {id:'passenger-station',pack:'city-kit-cc0',file:'passenger-station',en:'Passenger station',de:'Personenbahnhof',category:'infrastructure',cost:1200,capacity:0,rank:3},
 {id:'landmark-freight-hub',pack:'city-kit-cc0',file:'freight-terminal',en:'Regional Freight Hub',de:'Regionales Frachtzentrum',category:'infrastructure',cost:0,capacity:0,rank:8},
 {id:'freight-terminal',pack:'city-kit-cc0',file:'freight-terminal',en:'Rail freight terminal',de:'Güterbahnhof',category:'infrastructure',cost:1700,capacity:0,rank:3},
 {id:'airport-runway',pack:'district-airport',file:'airport-runway',en:'Runway segment',de:'Landebahnsegment',category:'infrastructure',cost:250,capacity:0,rank:8},
 {id:'airport-taxiway',pack:'district-airport',file:'airport-taxiway',en:'Taxiway',de:'Rollweg',category:'infrastructure',cost:110,capacity:0,rank:8},
 {id:'airport-gate',pack:'district-airport',file:'airport-gate',en:'Aircraft stand',de:'Flugzeugstellplatz',category:'infrastructure',cost:650,capacity:0,rank:8},
 {id:'airport-terminal',pack:'district-airport',file:'airport-terminal',en:'Passenger terminal',de:'Passagierterminal',category:'infrastructure',cost:4800,capacity:0,rank:8},
 {id:'airport-tower',pack:'district-airport',file:'airport-tower',en:'Control tower',de:'Kontrolltower',category:'infrastructure',cost:2100,capacity:0,rank:8},
 {id:'district-food',pack:'kenney/industrial-2.0',file:'building-i',en:'Food grower',de:'Lebensmittelbetrieb',category:'industrial',cost:900,capacity:0,rank:8},
 {id:'district-consumer',pack:'industrial',file:'building-d',en:'Consumer goods works',de:'Konsumgüterwerk',category:'industrial',cost:1100,capacity:0,rank:8},
 {id:'district-industrial',pack:'industrial',file:'building-h',en:'Industrial goods works',de:'Industriegüterwerk',category:'industrial',cost:900,capacity:0,rank:8},
 {id:'district-materials',pack:'kenney/industrial-2.0',file:'building-a',en:'Specialized materials works',de:'Spezialisiertes Baustoffwerk',category:'industrial',cost:1800,capacity:0,rank:8},
 {id:'district-metals',pack:'kenney/industrial-2.0',file:'building-r',en:'Specialized metalworks',de:'Spezialisiertes Metallwerk',category:'industrial',cost:2900,capacity:0,rank:8},
 {id:'district-technology',pack:'kenney/industrial-2.0',file:'building-s',en:'Specialized technology works',de:'Spezialisiertes Technologiewerk',category:'industrial',cost:5800,capacity:0,rank:8},
 {id:'district-storage',pack:'kenney/industrial-2.0',file:'building-j',en:'District warehouse',de:'Quartierslager',category:'industrial',cost:650,capacity:0,rank:8},
 {id:'district-frontage',pack:'kenney/industrial-2.0',file:'building-p',en:'Industrial frontage',de:'Industrie-Nebengebäude',category:'industrial',cost:0,capacity:0,rank:8},
 {id:'avenue-oak',pack:'kenney/nature-2.1',file:'tree_oak_dark',en:'Avenue oak',de:'Alleeeiche',category:'nature',cost:250,capacity:0,rank:5},
 {id:'ornamental-palm',pack:'kenney/nature-2.1',file:'tree_palmDetailedTall',en:'Ornamental palm',de:'Zierpalme',category:'nature',cost:320,capacity:0,rank:6},
 {id:'ornamental-pine',pack:'kenney/nature-2.1',file:'tree_pineTallB_detailed',en:'Tall ornamental pine',de:'Hohe Zierkiefer',category:'nature',cost:280,capacity:0,rank:5},
 {id:'autumn-grove',pack:'kenney/nature-2.1',file:'tree_plateau_fall',en:'Autumn garden',de:'Herbstgarten',category:'nature',cost:1000,capacity:0,rank:7},
 {id:'shrub-garden',pack:'kenney/nature-2.1',file:'plant_bushLarge',en:'Ornamental shrubs',de:'Ziergehölze',category:'nature',cost:400,capacity:0,rank:5},
 {id:'flower-garden',pack:'kenney/nature-2.1',file:'flower_purpleC',en:'Flower garden',de:'Blumengarten',category:'nature',cost:550,capacity:0,rank:6},
 {id:'rock-garden',pack:'kenney/nature-2.1',file:'rock_largeC',en:'Rock garden',de:'Steingarten',category:'nature',cost:850,capacity:0,rank:7},
 {id:'monument-garden',pack:'kenney/nature-2.1',file:'statue_ring',en:'Monument garden',de:'Monumentgarten',category:'nature',cost:2200,capacity:0,rank:8},
 {id:'column-plaza',pack:'kenney/nature-2.1',file:'statue_column',en:'Column plaza',de:'Säulenplatz',category:'nature',cost:1600,capacity:0,rank:8},
 {"id":"metro-site-power","pack":"kenney/industrial-2.0","file":"building-o","en":"Metropolitan Power Complex · site","de":"Metropolkraftwerk · Baufläche","category":"infrastructure","cost":40000000,"capacity":0,"rank":8},
 {"id":"metro-power","pack":"kenney/industrial-2.0","file":"building-o","en":"Metropolitan Power Complex","de":"Metropolkraftwerk","category":"industrial","cost":40000000,"capacity":0,"rank":8},
 {"id":"metro-site-water","pack":"kenney/industrial-2.0","file":"building-m","en":"Water Treatment Megaplex · site","de":"Wasseraufbereitungszentrum · Baufläche","category":"infrastructure","cost":28000000,"capacity":0,"rank":8},
 {"id":"metro-water","pack":"kenney/industrial-2.0","file":"building-m","en":"Water Treatment Megaplex","de":"Wasseraufbereitungszentrum","category":"industrial","cost":28000000,"capacity":0,"rank":8},
 {"id":"metro-site-health","pack":"kenney/commercial-2.1","file":"building-m","en":"Metropolitan Medical Center · site","de":"Metropolklinikum · Baufläche","category":"infrastructure","cost":18000000,"capacity":0,"rank":8},
 {"id":"metro-health","pack":"kenney/commercial-2.1","file":"building-m","en":"Metropolitan Medical Center","de":"Metropolklinikum","category":"services","cost":18000000,"capacity":0,"rank":8},
 {"id":"metro-site-police","pack":"kenney/commercial-2.1","file":"building-e","en":"Central Security Headquarters · site","de":"Zentrales Polizeipräsidium · Baufläche","category":"infrastructure","cost":12000000,"capacity":0,"rank":8},
 {"id":"metro-police","pack":"kenney/commercial-2.1","file":"building-e","en":"Central Security Headquarters","de":"Zentrales Polizeipräsidium","category":"services","cost":12000000,"capacity":0,"rank":8},
 {"id":"metro-site-fire","pack":"kenney/industrial-2.0","file":"building-p","en":"Emergency Response Center · site","de":"Katastrophenschutzzentrum · Baufläche","category":"infrastructure","cost":14000000,"capacity":0,"rank":8},
 {"id":"metro-fire","pack":"kenney/industrial-2.0","file":"building-p","en":"Emergency Response Center","de":"Katastrophenschutzzentrum","category":"services","cost":14000000,"capacity":0,"rank":8},
 {"id":"metro-site-education","pack":"kenney/commercial-2.1","file":"building-k","en":"Metropolitan Education Campus · site","de":"Metropol-Bildungscampus · Baufläche","category":"infrastructure","cost":16000000,"capacity":0,"rank":8},
 {"id":"metro-education","pack":"kenney/commercial-2.1","file":"building-k","en":"Metropolitan Education Campus","de":"Metropol-Bildungscampus","category":"services","cost":16000000,"capacity":0,"rank":8},
 {"id":"metro-pad","pack":"kenney/commercial-2.1","file":"building-n","en":"Metropolitan site","de":"Großbaufläche","category":"infrastructure","cost":0,"capacity":0,"rank":8},
 {id:'research-center',pack:'kenney/commercial-2.1',file:'building-n',en:'Industrial Research Center (6 × 6)',de:'Industrieforschungszentrum (6 × 6)',category:'infrastructure',cost:12000,capacity:0,rank:8},
 {id:'research-pad',pack:'kenney/commercial-2.1',file:'building-n',en:'Research campus site',de:'Forschungscampus',category:'infrastructure',cost:0,capacity:0,rank:8},
] as const;
export type ModelAsset={id:string;pack:string;file:string};
export const ROAD_MODELS=[
 {id:'road-end',pack:'roads',file:'road-end'},
 {id:'road-bend',pack:'roads',file:'road-bend'},
 {id:'road-intersection',pack:'roads',file:'road-intersection'},
 {id:'road-crossroad',pack:'roads',file:'road-crossroad'},
 {id:'road-bridge-deck',pack:'kenney/roads-2.2',file:'road-bridge'},
] as const;
// Variant IDs are renderer-only; saved lots keep their existing functional kind.
const VARIANT_FILES:Partial<Record<Kind,readonly [string,readonly string[]]>>={"house-a":["suburban-2.0",["building-type-i","building-type-n"]],"house-b":["suburban-2.0",["building-type-m","building-type-s"]],"house-c":["suburban-2.0",["building-type-j","building-type-r"]],"house-d":["suburban-2.0",["building-type-h","building-type-t"]],"house-e":["suburban-2.0",["building-type-o","building-type-u"]],"house-f":["suburban-2.0",["building-type-k","building-type-l"]],"house-g":["suburban-2.0",["building-type-p","building-type-q"]],"shop":["commercial-2.1",["building-c","building-d","building-h"]],"office":["commercial-2.1",["building-f","building-g","building-i","building-l"]],"apartment-tower":["commercial-2.1",["building-l","building-skyscraper-c","building-skyscraper-e"]],"residential-skyscraper":["commercial-2.1",["building-skyscraper-d","building-skyscraper-a","building-skyscraper-e"]],"office-tower":["commercial-2.1",["building-skyscraper-a","building-skyscraper-e","building-l"]],"business-skyscraper":["commercial-2.1",["building-skyscraper-b","building-skyscraper-d","building-skyscraper-c"]],"workshop":["industrial-2.0",["building-k","building-g"]],"factory":["industrial-2.0",["building-b","building-e"]],"large-factory":["industrial-2.0",["building-c","building-q"]],"logistics":["industrial-2.0",["building-n","building-g"]],"warehouse":["industrial-2.0",["building-g","building-k"]],"materials-plant":["industrial-2.0",["building-c","building-b"]],"metalworks":["industrial-2.0",["building-e","building-b"]],"technology-plant":["industrial-2.0",["building-n","building-c"]],"distribution-center":["industrial-2.0",["building-g","building-b"]]};
const variantAssets:ModelAsset[]=[];
const variantIds=new Map<Kind,readonly string[]>();
// Share normalized meshes for identical existing files. Variant identifiers
// never enter the simulation or saved lots.
const visualAssetIds=new Map<string,string>();
for(const b of BUILDINGS)if(!b.id.startsWith('district-')&&!b.id.startsWith('metro-')&&b.id!=='research-center'&&b.id!=='research-pad'&&b.id!=='farm-field')visualAssetIds.set(b.pack+'/'+b.file,b.id);
for(const [kind,[pack,files]] of Object.entries(VARIANT_FILES) as [Kind,readonly [string,readonly string[]]][]){
 const ids:string[]=[kind];
 for(const [i,file] of files.entries()){
  const fullPack='kenney/'+pack,key=fullPack+'/'+file;
  let id=visualAssetIds.get(key);
  if(!id){id=kind+'-variant-'+i;visualAssetIds.set(key,id);variantAssets.push({id,pack:fullPack,file});}
  if(!ids.includes(id))ids.push(id);
 }
 variantIds.set(kind,ids);
}
export const URBAN_COMPLEX_MODELS:readonly ModelAsset[]=[
 {id:'urban-residential-complex',pack:'kenney/commercial-2.1',file:'building-l'},
 {id:'urban-residential-court',pack:'kenney/commercial-2.1',file:'low-detail-building-wide-b'},
 {id:'urban-business-complex',pack:'kenney/commercial-2.1',file:'building-j'},
 {id:'urban-business-court',pack:'kenney/commercial-2.1',file:'low-detail-building-wide-a'}
];
export const FOREST_MODELS=["tree_oak","tree_default","tree_pineTallA","tree_pineRoundB","tree_fat"] as const;
export const CROP_MODELS=["crops_wheatStageB","crops_cornStageD","crops_leafsStageB","crop_pumpkin"] as const;
export const PARK_MODELS=["flower_yellowA","flower_purpleB","plant_bushSmall","rock_smallFlatA","flower_redC"] as const;
const natureAssets:ModelAsset[]=[...FOREST_MODELS,...CROP_MODELS,...PARK_MODELS].map(file=>({id:file,pack:'kenney/nature-2.1',file}));
export const RAIL_MODELS:readonly ModelAsset[]=[
 {id:'shipping-container',pack:'quaternius-container',file:'shipping-container'},
 {id:'rail-corner',pack:'kenney/train-1.1',file:'railroad-corner-small'},
 {id:'rail-overlay',pack:'kenney/train-1.1',file:'railroad-rail-straight'},
 {id:'rail-switch-curve',pack:'kenney/train-1.1',file:'railroad-rail-corner-small'},
 ...['train-diesel-b','train-electric-city-a','train-electric-city-b','train-carriage-box','train-carriage-container-blue'].map(file=>({id:file,pack:'kenney/train-1.1',file}))
];
export const WATER_MODELS:readonly ModelAsset[]=[...['ship-cargo-c','ship-ocean-liner-small','boat-fishing-small','boat-sail-a'].map(file=>({id:file,pack:'kenney/watercraft-2.1',file})),{id:'harbor-dock',pack:'kenney/pirate-2.1',file:'structure-platform-dock-small'}];
export const AIRPORT_MODELS:readonly ModelAsset[]=['airport-runway-end','airport-taxi-straight','airport-taxi-bend','airport-taxi-end','airport-taxi-t','airport-aircraft'].map(file=>({id:file,pack:'district-airport',file}));
export const DISTRICT_INDUSTRY_MODELS={'district-food':'farm','district-consumer':'factory','district-industrial':'workshop','district-materials':'materials-plant','district-metals':'metalworks','district-technology':'technology-plant','district-storage':'warehouse','district-frontage':'district-frontage-model'} as const;
export type DistrictIndustryKind=keyof typeof DISTRICT_INDUSTRY_MODELS;
export const isDistrictIndustry=(kind:Kind):kind is DistrictIndustryKind=>Object.prototype.hasOwnProperty.call(DISTRICT_INDUSTRY_MODELS,kind);
export function isResearch(kind:Kind){return kind==='research-center'||kind==='research-pad';}
export const MODELS=[...BUILDINGS.filter(b=>!isResearch(b.id)&&!isDistrictIndustry(b.id)&&b.id!=='farm-field'&&(b.pack!=='roads'||b.id==='road')),...ROAD_MODELS,...variantAssets,...URBAN_COMPLEX_MODELS,...natureAssets,...RAIL_MODELS,...WATER_MODELS,...AIRPORT_MODELS,{id:'research-landmark',pack:'kenney/commercial-2.1',file:'building-n'},{id:'district-frontage-model',pack:'kenney/industrial-2.0',file:'building-p'}];
export function visualHash(x:number,z:number){return ((Math.imul(x+1,73856093)^Math.imul(z+1,19349663))>>>0);}
// Avalanche the coordinate hash to prevent repeating stripes in long rows.
export function architectureHash(x:number,z:number,seed=0){
 let h=(visualHash(x,z)^Math.imul(seed|0,0x9e3779b1))>>>0;
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return (h^(h>>>16))>>>0;
}
export function architectureDistrict(x:number,z:number,seed=0){
 return architectureHash(Math.floor(x/10),Math.floor(z/10),seed^0x45d9f3b)%4;
}
export function visualModel(lot:Lot,seed=0):string{
 if(isResearch(lot.kind))return 'research-landmark';
 if(isDistrictIndustry(lot.kind))return DISTRICT_INDUSTRY_MODELS[lot.kind];
 const ids=variantIds.get(lot.kind);if(!ids||ids.length<2)return lot.kind;
 const h=architectureHash(lot.x,lot.z,seed),district=architectureDistrict(lot.x,lot.z,seed);
 // Districts favor neighboring styles, with individual variation mixed in.
 const index=h%5<3?(district+((h>>>8)%2))%ids.length:(h>>>16)%ids.length;
 return ids[index];
}
export function visualVariantCount(kind:Kind){return variantIds.get(kind)?.length??1;}
export type Kind=typeof BUILDINGS[number]['id'];
const metroByKind=new Map<Kind,MetroSpec>();
for(const spec of METRO_SPECS){metroByKind.set(spec.site,spec);metroByKind.set(spec.kind,spec);}
export const metroSpec=(kind:Kind):MetroSpec|undefined=>metroByKind.get(kind);
export const isMetroSite=(kind:Kind|'erase'):kind is MetroSpec['site']=>kind!=='erase'&&metroSpec(kind)?.site===kind;
export const isMetroActive=(kind:Kind):kind is MetroSpec['kind']=>metroSpec(kind)?.kind===kind;
export const isMetro=(kind:Kind)=>kind==='metro-pad'||metroByKind.has(kind);
export function metroCells(c:Cell,size:number):Cell[]{const offset=size/2-1;return Array.from({length:size*size},(_,i)=>({x:c.x+i%size-offset,z:c.z+Math.floor(i/size)-offset}));}
export function metroAnchor(city:City,c:Cell):Lot|undefined{
 const lot=at(city,c);if(!lot||!isMetro(lot.kind))return;
 if(lot.kind!=='metro-pad')return lot;
 // All projects are at most 6x6; use the existing indexed tile lookup.
 for(let dz=-3;dz<=2;dz++)for(let dx=-3;dx<=2;dx++){const root=at(city,{x:c.x+dx,z:c.z+dz});if(!root)continue;const spec=metroSpec(root.kind);if(spec){const lo=1-spec.size/2,hi=spec.size/2;if(c.x>=root.x+lo&&c.x<=root.x+hi&&c.z>=root.z+lo&&c.z<=root.z+hi)return root;}}
}
export const SERVICE_KINDS=['police-station','fire-station','hospital','school'] as const;
export type ServiceKind=typeof SERVICE_KINDS[number];
export const SERVICE_RULES={
 'police-station':{en:'Police',de:'Polizei',jobs:6,capacity:700,range:76,maintenance:8,tint:[.60,.79,1] as const,icon:'✦',color:'#69aaff'},
 'fire-station':{en:'Fire',de:'Feuerwehr',jobs:8,capacity:850,range:84,maintenance:10,tint:[1,.49,.39] as const,icon:'▲',color:'#ff795a'},
 hospital:{en:'Health',de:'Gesundheit',jobs:12,capacity:1200,range:96,maintenance:16,tint:[.83,1,.92] as const,icon:'✚',color:'#8ee5cf'},
 school:{en:'Education',de:'Bildung',jobs:8,capacity:800,range:64,maintenance:9,tint:[1,.86,.48] as const,icon:'◆',color:'#e4c66c'}
} as const;
export type ServiceTier=1|2|3;
type ServiceUpgrade={capacity:number;jobs:number;maintenance:number;cost:number};
export const SERVICE_UPGRADES:Record<ServiceKind,Record<2|3,ServiceUpgrade>>={
 'police-station':{2:{capacity:2500,jobs:14,maintenance:20,cost:6000},3:{capacity:7000,jobs:30,maintenance:42,cost:18000}},
 'fire-station':{2:{capacity:3000,jobs:18,maintenance:24,cost:7500},3:{capacity:8000,jobs:38,maintenance:50,cost:21000}},
 hospital:{2:{capacity:4500,jobs:28,maintenance:38,cost:10000},3:{capacity:12000,jobs:60,maintenance:84,cost:30000}},
 school:{2:{capacity:3000,jobs:18,maintenance:22,cost:6500},3:{capacity:8000,jobs:40,maintenance:48,cost:20000}}
};
export function serviceRules(kind:ServiceKind,tier:ServiceTier=1){
 const base=SERVICE_RULES[kind];return tier===1?{...base,cost:0}:{...base,...SERVICE_UPGRADES[kind][tier],range:Math.round(base.range*(tier===2?1.4:1.96))};
}
export const serviceTier=(lot:Lot):ServiceTier=>lot.serviceTier??1;
export function serviceCategory(kind:Kind):ServiceKind|undefined{return isService(kind)?kind:isMetroActive(kind)?metroSpec(kind)?.service??undefined:undefined;}
export function facilityRules(kind:Kind,tier:ServiceTier=1){
 const spec=isMetroActive(kind)?metroSpec(kind):undefined,service=serviceCategory(kind);
 if(!service)return undefined;
 return spec?{...SERVICE_RULES[service],capacity:spec.capacity,jobs:spec.jobs,range:spec.range,maintenance:spec.maintenance,cost:spec.cost}:serviceRules(service,tier);
}
export const nextServiceTier=(tier:ServiceTier):2|3|null=>tier===1?2:tier===2?3:null;
export const isService=(kind:Kind):kind is ServiceKind=>(SERVICE_KINDS as readonly Kind[]).includes(kind);
export type RoadKind='country-road'|'road'|'avenue'|'highway';
export const isRoad=(kind:Kind|'erase'):kind is RoadKind=>kind==='road'||kind==='country-road'||kind==='avenue'||kind==='highway';
export const UTILITY_RULES={
 'wind-turbine':{power:100,water:0,jobs:2,maintenance:3,clean:true},
 'solar-farm':{power:260,water:0,jobs:3,maintenance:6,clean:true},
 'power-station':{power:1200,water:0,jobs:12,maintenance:22,clean:false},
 'water-tower':{power:0,water:150,jobs:2,maintenance:3,clean:true},
 waterworks:{power:0,water:1100,jobs:8,maintenance:18,clean:true},
 'landmark-water-tower':{power:0,water:100,jobs:2,maintenance:2,clean:true},
 'landmark-hydro-plant':{power:500,water:0,jobs:6,maintenance:10,clean:true},
 'regional-power-station':{power:3600,water:0,jobs:24,maintenance:54,clean:false},
 'regional-waterworks':{power:0,water:3400,jobs:18,maintenance:42,clean:true},
 'metro-power':{power:240000,water:0,jobs:800,maintenance:55000,clean:false},
 'metro-water':{power:0,water:300000,jobs:550,maintenance:38000,clean:true}
} as const;
export type UtilityKind=keyof typeof UTILITY_RULES;
export const AIRPORT_KINDS=['airport-runway','airport-taxiway','airport-gate','airport-terminal','airport-tower'] as const;
export type AirportKind=typeof AIRPORT_KINDS[number];
export const isAirport=(kind:Kind):kind is AirportKind=>(AIRPORT_KINDS as readonly Kind[]).includes(kind);
export const isAirportPavement=(kind:Kind)=>kind==='airport-runway'||kind==='airport-taxiway'||kind==='airport-gate';
export const isRail=(kind:Kind):kind is 'rail-track'=>kind==='rail-track';
export type RouteBuildKind=RoadKind|'rail-track'|'airport-runway'|'airport-taxiway'|'erase';
export const isFreightTerminal=(kind:Kind)=>kind==='freight-terminal'||kind==='landmark-freight-hub';
export const hubTrackCell=(l:Cell&{rotation:number}):Cell=>l.rotation===3?{x:l.x-2,z:l.z}:{x:l.x,z:l.z-2};
export const hubSiteCells=(l:Cell&{rotation:number}):Cell[]=>{const t=hubTrackCell(l);return Array.from({length:25},(_,i)=>({x:t.x+i%5-2,z:t.z+Math.floor(i/5)-2}));};
export const isRailStation=(kind:Kind):kind is 'passenger-station'|'freight-terminal'=>kind==='passenger-station'||kind==='freight-terminal';
export const isUtility=(kind:Kind):kind is UtilityKind=>Object.prototype.hasOwnProperty.call(UTILITY_RULES,kind);
export const isOffice=(kind:Kind)=>kind==='office'||kind==='office-tower'||kind==='business-skyscraper';
export const isWaterDecoration=(kind:Kind)=>kind==='floating-garden'||kind==='navigation-buoy';
export const isShoreBuilding=(kind:Kind)=>kind==='cargo-harbor'||kind==='ferry-terminal'||kind==='fish-farm'||kind==='waterfront-pier'||kind==='waterfront-park';
export const isWaterBuilding=(kind:Kind)=>isShoreBuilding(kind)||isWaterDecoration(kind);
export const isRecreation=(kind:Kind)=>kind==='landmark-market-square'||kind==='landmark-botanical-garden'||kind==='landmark-observatory'||kind==='waterfront-park'||kind==='floating-garden'||kind==='waterfront-pier'||kind==='botanical-garden'||kind==='civic-plaza'||kind==='recreation-park'||kind==='autumn-grove'||kind==='flower-garden'||kind==='rock-garden'||kind==='monument-garden'||kind==='column-plaza';
export const isAccessRoad=(kind:Kind)=>isRoad(kind)&&kind!=='highway';
export const roadSpeed:Record<RoadKind,number>={'country-road':.6,road:1,avenue:1.6,highway:2.4};
export type RoadLevel=0|1|2;
export type RoadDirection=0|1|2|3;
export type Cell={x:number;z:number;level?:RoadLevel};
export type Lot=Cell & {kind:Kind;rotation:number;ramp?:RoadDirection;developer?:true;rail?:0|1;platform?:true;serviceTier?:ServiceTier};
export type City=readonly Lot[];
export const asset=(b:ModelAsset,preview=false)=>'/district/'+b.pack+'/'+(preview?'previews/':'')+b.file+(preview?'.png':'.obj');
export const validCell=({x,z}:Cell,size=GRID)=>Number.isInteger(x)&&Number.isInteger(z)&&x>=0&&z>=0&&x<size&&z<size;
const cityIndices=new WeakMap<City,Map<string,Lot>>();
export const at=(city:City,cell:Cell)=>{
 let index=cityIndices.get(city);if(!index){index=new Map(city.map(l=>[cellKey(l),l]));cityIndices.set(city,index);}
 return index.get(cellKey(cell));
};
export function editCity(city:City,cell:Cell,kind:Kind|'erase',rotation=0,size=GRID):City{
 if(!validCell(cell,size))return city;
 const existing=at(city,cell);
 if(kind==='erase')return existing?city.filter(l=>l!==existing):city;
 if(existing||!BUILDINGS.some(b=>b.id===kind))return city;
 return [...city,{...cell,kind,rotation:((Math.trunc(rotation)%4)+4)%4}];
}
export const farmCells=(c:Cell):Cell[]=>Array.from({length:9},(_,i)=>({x:c.x+i%3-1,z:c.z+Math.floor(i/3)-1}));
export function farmAnchor(city:City,c:Cell):Lot|undefined{return farmCells(c).map(p=>at(city,p)).find(l=>l?.kind==='farm');}
export function stationTrackCell(l:Lot):Cell{const d=NEIGHBORS[(3+l.rotation)%4];return {x:l.x+d.x,z:l.z+d.z};}
export function stationLots(l:Lot):Lot[]{return [l,{...stationTrackCell(l),kind:'rail-track',rotation:(l.rotation+1)%4,platform:true}];}
export function stationAnchor(city:City,c:Cell):Lot|undefined{const l=at(city,c);if(!l)return undefined;if(isRailStation(l.kind))return l;if(!l.platform)return undefined;return NEIGHBORS.map(d=>at(city,{x:c.x+d.x,z:c.z+d.z})).find((a):a is Lot=>!!a&&isRailStation(a.kind)&&cellKey(stationTrackCell(a))===cellKey(c));}
export function researchCells(c:Cell):Cell[]{return Array.from({length:36},(_,i)=>({x:c.x+i%6-2,z:c.z+Math.floor(i/6)-2}));}
export function researchAnchor(city:City,c:Cell):Lot|undefined{const lot=at(city,c);if(!lot||!isResearch(lot.kind))return;return city.find(l=>l.kind==='research-center'&&c.x>=l.x-2&&c.x<=l.x+3&&c.z>=l.z-2&&c.z<=l.z+3);}
export function frontageCells(l:Lot):Cell[]{
 const early=earlySpec(l.kind);if(early){const r=(early.size-1)/2,cells:Cell[]=[];for(let i=-r;i<=r;i++)cells.push({x:l.x+i,z:l.z-r-1},{x:l.x+i,z:l.z+r+1},{x:l.x-r-1,z:l.z+i},{x:l.x+r+1,z:l.z+i});return cells;}
 if(l.kind==='landmark-freight-hub'){const c=hubTrackCell(l);return Array.from({length:5},(_,i)=>l.rotation===3?{x:c.x+3,z:c.z+i-2}:{x:c.x+i-2,z:c.z+3});}
 const metro=metroSpec(l.kind);
 if(metro){const cells:Cell[]=[],lo=1-metro.size/2,hi=metro.size/2;for(let i=lo;i<=hi;i++)cells.push({x:l.x+i,z:l.z+lo-1},{x:l.x+i,z:l.z+hi+1},{x:l.x+lo-1,z:l.z+i},{x:l.x+hi+1,z:l.z+i});return cells;}
 if(l.kind==='research-center'){const cells:Cell[]=[];for(let i=-2;i<=3;i++)cells.push({x:l.x+i,z:l.z-3},{x:l.x+i,z:l.z+4},{x:l.x-3,z:l.z+i},{x:l.x+4,z:l.z+i});return cells;}

 if(l.kind!=='farm')return NEIGHBORS.map(d=>({x:l.x+d.x,z:l.z+d.z}));
 const cells:Cell[]=[];for(let i=-1;i<=1;i++){cells.push({x:l.x+i,z:l.z-2},{x:l.x+i,z:l.z+2},{x:l.x-2,z:l.z+i},{x:l.x+2,z:l.z+i});}return cells;
}
export type HighwayGateway={id:string;cell:Cell;direction:Cell;cells:Cell[]};
export function highwayGateways(size:number):HighwayGateway[]{
 const middle=Math.floor(size/2),north:HighwayGateway={id:'north',cell:{x:middle,z:0},direction:{x:0,z:-1},cells:Array.from({length:9},(_,i)=>({x:middle-4+i,z:0}))};
 const south={x:Math.floor(size*.25),z:size-1};
 return size>=60?[north,{id:'south',cell:south,direction:{x:0,z:1},cells:[south]}]:[north];
}
export const gatewayCells=(size:number):Cell[]=>highwayGateways(size).flatMap(g=>g.cells);
export const isOriginalGateway=(c:Cell,size:number)=>c.z===0&&Math.abs(c.x-Math.floor(size/2))<=4;
export const isGateway=(c:Cell,size:number)=>isOriginalGateway(c,size)||size>=60&&c.z===size-1&&c.x===Math.floor(size*.25);
export const externalRailEntry=(size:number):Cell=>({x:Math.round(size*.095),z:0});
export const externalRailExit=(size:number):Cell=>({x:0,z:Math.round(size*.145)});
const publicRailCache=new Map<number,Lot[]>(),publicRailKeys=new Map<number,Set<string>>();
// Cut across the north-west corner, not around the outside of the board.
// Two gently staggered grid bends approximate the requested corner arc.
export function externalRailLots(size:number):Lot[]{
 // Classic 60-tile maps may have their original settlement in this corner.
 // Keep their player-built regional edge exits; the public arc belongs to expanded maps.
 if(size<=60)return [];
 const cached=publicRailCache.get(size);if(cached)return cached;
 const entry=externalRailEntry(size),exit=externalRailExit(size),lots:Lot[]=[{...exit,kind:'rail-track',rotation:1}];
 const midX=Math.round(size*.055),midZ=Math.round(size*.085);
 let x=exit.x,z=exit.z;
 const walk=(axis:'x'|'z',end:number)=>{while((axis==='x'?x:z)!==end){if(axis==='x')x+=Math.sign(end-x);else z+=Math.sign(end-z);lots.push({x,z,kind:'rail-track',rotation:axis==='x'?1:0});}};
 walk('x',midX);walk('z',midZ);walk('x',entry.x);walk('z',0);
 publicRailCache.set(size,lots);publicRailKeys.set(size,new Set(lots.map(cellKey)));return lots;
}
export function isPublicRail(c:Cell,size:number){if(size<=60)return false;externalRailLots(size);return publicRailKeys.get(size)!.has(cellKey(c));}
export const isPublicRoute=(c:Cell,size:number)=>isGateway(c,size)||isPublicRail(c,size);

/** A private last-mile connection is NOT a road. Its parent chain stays inside
 * designated land or previously developed private lots. Multiple road seeds
 * compete at distance 1, then 2, then 3; sorted seeds resolve ties consistently.
 * No connection through water, public buildings, or unowned tiles can be added
 * by zoning (placement validates the allowed cells before this search). */
export const MAX_ZONE_DEPTH=3;
// The old 240-place ceiling stopped metropolitan construction even when
// almost every home was occupied. Keep the early-city reserve and scale the
// extra buffer with city size; cap the additional employment-driven reserve.
export {housingReserveTarget} from './districtScaling';
export type AccessLink={cell:Cell;road:string;parent:Cell;depth:number};
export function zoneAccess(city:City,cells:readonly Cell[]):ReadonlyMap<string,AccessLink>{
 const allowed=new Map<string,Cell>();
 for(const c of cells){const l=at(city,c);if(!l||l.developer)allowed.set(cellKey(c),{x:c.x,z:c.z});}
 for(const l of city)if(l.developer)allowed.set(cellKey(l),{x:l.x,z:l.z});
 const links=new Map<string,AccessLink>(),queue:AccessLink[]=[];
 const streets=city.filter(groundFrontage).sort((a,b)=>a.z-b.z||a.x-b.x);
 for(const road of streets)for(const d of NEIGHBORS){const key=cellKey({x:road.x+d.x,z:road.z+d.z}),cell=allowed.get(key);if(!cell||links.has(key))continue;const link={cell,road:cellKey(road),parent:{x:road.x,z:road.z},depth:1};links.set(key,link);queue.push(link);}
 for(let i=0;i<queue.length;i++){const a=queue[i];if(a.depth>=MAX_ZONE_DEPTH)continue;for(const d of NEIGHBORS){const key=cellKey({x:a.cell.x+d.x,z:a.cell.z+d.z}),cell=allowed.get(key);if(!cell||links.has(key))continue;const link={cell,road:a.road,parent:a.cell,depth:a.depth+1};links.set(key,link);queue.push(link);}}
 return links;
}
const privateAccess=new WeakMap<City,ReadonlyMap<string,AccessLink>>();
const preparedCities=new WeakMap<City,WeakMap<readonly Cell[],City>>();
const EMPTY_ZONES:readonly Cell[]=[];
// Derived, immutable simulation view; never serialized. Identity changes only
// when the actual lots or zoning change, preserving existing topology caches.
export function accessCity(city:City,zones:readonly Cell[]=EMPTY_ZONES):City{
 if(!zones.length&&!city.some(l=>l.developer))return city;
 let byZone=preparedCities.get(city);if(!byZone){byZone=new WeakMap();preparedCities.set(city,byZone);}
 const old=byZone.get(zones);if(old)return old;
 const view=[...city];privateAccess.set(view,zoneAccess(city,zones));byZone.set(zones,view);return view;
}
export function accessLinks(city:City):ReadonlyMap<string,AccessLink>{
 let links=privateAccess.get(city);if(!links){links=zoneAccess(city,[]);privateAccess.set(city,links);}return links;
}
export function accessRoadKeys(city:City,lot:Lot):string[]{
 const direct=frontageCells(lot).map(cellKey).filter(key=>{const [x,z]=key.split(':').map(Number),r=at(city,{x,z});return !!r&&groundFrontage(r);});
 if(direct.length||!lot.developer)return direct;
 const link=accessLinks(city).get(cellKey(lot));return link?[link.road]:[];
}

const networks=new WeakMap<City,Map<number,City>>();
export function networkCity(city:City,size:number):City{
 let cache=networks.get(city);if(!cache){cache=new Map();networks.set(city,cache);}
 const old=cache.get(size);if(old)return old;
 const roads:Lot[]=gatewayCells(size).filter(c=>!at(city,c)).map(c=>({...c,kind:'highway',rotation:c.z===size-1?1:0}));
 const result=[...city,...roads,...externalRailLots(size).filter(c=>!at(city,c))];const access=privateAccess.get(city);if(access)privateAccess.set(result,access);cache.set(size,result);return result;
}
export function cameraBasis(turn:number){const a=Math.PI/4+turn*Math.PI/2;return [Math.cos(a),Math.sin(a)] as const;}
export function groundCell(px:number,py:number,width:number,height:number,turn:number,scale:number,size=GRID,panX=0,panY=0):Cell|null{
 if(scale<=0)return null;
 const [c,s]=cameraBasis(turn),a=(px-width/2-panX)/scale,b=(py-height/2-panY)/scale/.5;
 const x=Math.floor(a*c+b*s+size/2),z=Math.floor(-a*s+b*c+size/2);
 const cell={x,z};return validCell(cell,size)?cell:null;
}
// Preserve original diffuse colors for packs that use MTL rather than an image atlas.
export function materialPalette(text:string){
 const colors=new Map<string,readonly [number,number,number]>();let current='';
 for(const raw of text.split(/\r?\n/)){const [type,...parts]=raw.trim().split(/\s+/);if(type==='newmtl')current=parts.join(' ');if(type==='Kd'&&current){const c=parts.slice(0,3).map(Number);if(c.length===3&&c.every(Number.isFinite))colors.set(current,[c[0],c[1],c[2]]);}}
 const entries=[...colors];if(!entries.length)throw Error('Missing diffuse materials');
 const pixels=new Uint8Array(entries.length*4),uv=new Map<string,readonly [number,number]>();
 entries.forEach(([name,c],i)=>{pixels.set([...c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255)),255],i*4);uv.set(name,[(i+.5)/entries.length,.5]);});
 return {pixels,uv,width:entries.length};
}
export function parseObj(text:string,footprint=.94,materials?:ReadonlyMap<string,readonly [number,number]>):Float32Array{
 const vertices:number[][]=[],uvs:number[][]=[],out:number[]=[];let material='';
 for(const raw of text.split(/\r?\n/)){
  const [type,...parts]=raw.trim().split(/\s+/);
  if(type==='v')vertices.push(parts.slice(0,3).map(Number));
  if(type==='vt')uvs.push(parts.slice(0,2).map(Number));
  if(type==='usemtl')material=parts.join(' ');
  if(type!=='f')continue;
  const refs=parts.map(p=>p.split('/').map(Number));
  for(let i=1;i+1<refs.length;i++){
   const tri=[refs[0],refs[i],refs[i+1]];
   const vs=tri.map(r=>vertices[r[0]>0?r[0]-1:vertices.length+r[0]]);
   if(vs.some(v=>!v||v.length<3||v.some(n=>!Number.isFinite(n))))continue;
   const a=vs[0],b=vs[1],c=vs[2],u=b.map((n,j)=>n-a[j]),v=c.map((n,j)=>n-a[j]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const len=Math.hypot(...n);if(len<1e-10)continue;
   for(let j=0;j<3;j++){const ti=tri[j][1];const uv=materials?(materials.get(material)??[.5,.5]):uvs[ti>0?ti-1:uvs.length+ti]??[0,0];out.push(...vs[j],...uv,...n.map(x=>x/len));}
  }
 }
 if(!out.length)throw Error('Empty OBJ mesh');
 // Normalize the footprint to one lot, retaining original proportions and centering.
 let minX=Infinity,maxX=-Infinity,minY=Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let i=0;i<out.length;i+=8){minX=Math.min(minX,out[i]);maxX=Math.max(maxX,out[i]);minY=Math.min(minY,out[i+1]);minZ=Math.min(minZ,out[i+2]);maxZ=Math.max(maxZ,out[i+2]);}
 const scale=footprint/Math.max(1,maxX-minX,maxZ-minZ);
 for(let i=0;i<out.length;i+=8){out[i]=(out[i]-(minX+maxX)/2)*scale;out[i+1]=(out[i+1]-minY)*scale;out[i+2]=(out[i+2]-(minZ+maxZ)/2)*scale;}
 return new Float32Array(out);
}

export const cellKey=({x,z,level}:Cell)=>x+':'+z+(level?':'+level:'');
export const groundKey=({x,z}:Cell)=>x+':'+z;
export const roadLevel=(c:Cell):RoadLevel=>c.level??0;
export const groundFrontage=(l:Lot)=>isAccessRoad(l.kind)&&!roadLevel(l)&&l.ramp===undefined;
export function hasOverhead(city:City,c:Cell){return !!at(city,{x:c.x,z:c.z,level:1})||!!at(city,{x:c.x,z:c.z,level:2});}
export const NEIGHBORS=[{x:1,z:0},{x:0,z:1},{x:-1,z:0},{x:0,z:-1}] as const;
export function roadMask(lot:Cell,roads:ReadonlySet<string>){return NEIGHBORS.reduce((mask,d,i)=>mask|(roads.has(cellKey({x:lot.x+d.x,z:lot.z+d.z}))?1<<i:0),0);}
export function roadShape(mask:number,rotation=0):{id:string;rotation:number}{
 if(!mask)return {id:'road',rotation};
 if(mask===15)return {id:'road-crossroad',rotation:0};
 for(let r=0;r<4;r++){
  const rotate=(m:number)=>((m<<r)|(m>>(4-r)))&15;
  for(const [id,base] of [['road-end',1],['road',5],['road-bend',6],['road-intersection',7]] as const)if(rotate(base)===mask)return {id,rotation:r};
 }
 return {id:'road',rotation};
}

// The original small curve joins the negative X and Z sides at a 0.5-tile radius.
export function railShape(mask:number,rotation=0):{id:string;rotation:number}{
 if(!mask)return {id:'rail-track',rotation};
 for(let r=0;r<4;r++){const rotated=((12<<r)|(12>>(4-r)))&15;if(mask===rotated)return {id:'rail-corner',rotation:r};}
 return {id:'rail-track',rotation:mask&5?1:0};
}
// A crossing stores the railway axis on the original road lot (0=Z, 1=X).
export const hasRail=(lot:Lot)=>isRail(lot.kind)||lot.rail!==undefined;
export const railAllows=(lot:Lot,other:Cell)=>lot.platform?(lot.rotation%2===0?other.x===lot.x:other.z===lot.z):lot.rail===undefined|| (lot.rail===0?other.x===lot.x:other.z===lot.z);
export const roadAllows=(lot:Lot,other:Cell)=>(lot.rail===undefined|| (lot.rail===0?other.z===lot.z:other.x===lot.x))&&(lot.ramp===undefined||(NEIGHBORS[lot.ramp].x?other.z===lot.z:other.x===lot.x));
 // Ramps occupy the lower deck's tile, with their two opposite edges at
 // different elevations. Connections are based on shared edge elevation.
 export function roadEdgeLevel(lot:Lot,direction:number):number|null{
  const d=NEIGHBORS[direction],other={x:lot.x+d.x,z:lot.z+d.z};
  if(!roadAllows(lot,other))return null;
  if(lot.ramp===undefined)return roadLevel(lot);
  if(direction===lot.ramp)return roadLevel(lot)+1;
  return direction===(lot.ramp+2)%4?roadLevel(lot):null;
 }
 export function roadNeighbor(city:City,lot:Lot,direction:number):Lot|undefined{
  const h=roadEdgeLevel(lot,direction);if(h===null)return;
  const d=NEIGHBORS[direction],x=lot.x+d.x,z=lot.z+d.z;
  for(const level of [h,h-1]){if(level<0||level>2)continue;const other=at(city,{x,z,level:level as RoadLevel});if(other&&isRoad(other.kind)&&roadEdgeLevel(other,(direction+2)%4)===h)return other;}
 }
 export function roadConnectionMask(city:City,lot:Lot){return NEIGHBORS.reduce((mask,_,i)=>mask|(roadNeighbor(city,lot,i)?1<<i:0),0);}
 export const ROAD_LEVEL_HEIGHT=.85;
 export function roadElevation(lot:Cell&{ramp?:RoadDirection},x=lot.x,z=lot.z){
  const d=lot.ramp===undefined?undefined:NEIGHBORS[lot.ramp];
  return ROAD_LEVEL_HEIGHT*(roadLevel(lot)+(d?Math.max(0,Math.min(1,.5+(x-lot.x)*d.x+(z-lot.z)*d.z)):0));
 }
export function railNeighbors(city:City,lot:Lot):Lot[]{return NEIGHBORS.flatMap(d=>{const other=at(city,{x:lot.x+d.x,z:lot.z+d.z});return other&&hasRail(other)&&railAllows(lot,other)&&railAllows(other,lot)?[other]:[];});}
export function railMask(city:City,lot:Lot){return roadMask(lot,new Set(railNeighbors(city,lot).map(cellKey)));}
export function railVisuals(mask:number,rotation=0,crossing=false):{id:string;rotation:number}[]{
 if(crossing)return [{id:'rail-overlay',rotation}];
 const count=NEIGHBORS.filter((_,i)=>mask&(1<<i)).length;
 if(count<=2)return [railShape(mask,rotation)];
 const shapes:{id:string;rotation:number}[]=[];
 if((mask&5)===5)shapes.push({id:'rail-track',rotation:1});
 if((mask&10)===10)shapes.push({id:'rail-track',rotation:0});
 for(let r=0;r<4;r++){const pair=((12<<r)|(12>>(4-r)))&15;if((mask&pair)===pair)shapes.push({id:'rail-switch-curve',rotation:r});}
 return shapes;
}
// Retained for compatibility with callers: junctions are no longer degree-limited.
export function railDegreeValid(city:City,cells:readonly Cell[]):boolean{
 return cells.every(c=>{const lot=at(city,c);return !lot||lot.rail===undefined||isAccessRoad(lot.kind);});
}
