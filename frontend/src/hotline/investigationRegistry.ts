import {portraitTiles} from './personnelPortraits';
import {historicalClues,historicalCases} from './investigationCaseIndex';
import {backgroundWork,backgroundName,backgroundAddress,profileForBackground,principalDetails,detailValue,extraFields,isoDate,L} from './personnelProfiles';
import type {ProfileDetails,Means,LifeStatus} from './personnelProfiles';
import type {Localized,Language} from './hotlineContent';
import type {Clue} from './hotlineInvestigation';
export type Person={id:string;name:string;birth:string;age:number;sex:'F'|'M';height:number;hair:Localized;eyes:Localized;build:Localized;marks:Localized;occupation:Localized;address:string;alias:string;reference:string;status:Localized;history:Localized;contacts:string[];details:ProfileDetails};
export type Vehicle={id:string;owner:string;plate:string;make:string;model:string;year:number;color:Localized;kind:Localized;marks:Localized;status:Localized;lastSeen:Localized;registeredOn?:string;ownershipStart?:string;ownershipEnd?:string;registration:Localized;condition:Localized;use:Localized;costBand:'economy'|'standard'|'premium'|'utility';keeperType:Localized};
const brown=L('Dunkelbraun','Dark brown'),light=L('Hellbraun','Light brown'),green=L('Grün','Green'),blue=L('Blau','Blue'),grey=L('Grau','Grey'),black=L('Schwarz','Black'),normal=L('Durchschnittlich','Average'),none=L('Keine vermerkt','None recorded'),clear=L('Registriert','Registered'),noRecord=L('Keine Vorstrafen vermerkt','No convictions recorded');
const makePerson=(id:string,name:string,birth:string,age:number,sex:Person['sex'],height:number,extra:Partial<Person>={}):Person=>({id,name,birth,age,sex,height,hair:brown,eyes:blue,build:normal,marks:none,occupation:L('Angestellt','Employed'),address:'12 Station Road',alias:'—',reference:'—',status:clear,history:noRecord,contacts:[],details:principalDetails[id]??profileForBackground(Number(id.slice(2))-2000,age).details,...extra});
const principals:Person[]=[
 makePerson('P-1028','Richard Mulligan','21.04.1968',36,'M',181,{hair:light,eyes:grey,marks:L('Narbe über rechter Augenbraue; Metallbrille','Scar above right eyebrow; metal-frame glasses'),occupation:L('IT-Techniker','IT technician'),address:'36 Fern Road',reference:'IT-2048',status:L('Ermittlungsakte vorhanden','Investigation file on record'),history:L('Mehrere offene Betrugsanzeigen','Several open fraud complaints'),contacts:['P-1074','P-1039','P-1061']}),
 makePerson('P-1053','Tina Hollander','15.03.1975',29,'F',168,{eyes:green,marks:L('Narbe am linken Handgelenk','Scar on left wrist'),occupation:L('Versicherungsangestellte','Insurance clerk'),address:'7 Birch Row'}),
 makePerson('P-1074','Victor Hale','11.02.1965',39,'M',186,{hair:black,occupation:L('Lagerleiter','Warehouse supervisor'),address:'21 Forge Lane',history:L('Körperverletzung, 2002','Assault, 2002'),status:L('Vorstrafe','Prior conviction'),contacts:['P-1028']}),
 makePerson('P-1036','Sarah Bennett','08.05.1972',32,'F',171,{hair:L('Rotbraun','Auburn'),occupation:L('Verkäuferin','Shop assistant'),address:'24 Willow Road',contacts:['P-1028']}),
 makePerson('P-1039','Daniel Mercer','03.01.1970',34,'M',179,{hair:L('Blond','Blond'),marks:L('Rechteckige Brille','Rectangular glasses'),occupation:L('IT-Techniker','IT technician'),address:'17 Elm Rise',reference:'IT-2071',contacts:['P-1028']}),
 makePerson('P-1061','Adrian Webb','24.06.1977',27,'M',175,{hair:L('Rasiert','Shaved'),occupation:L('Ohne Beschäftigung','Unemployed'),address:'5 Quarry Road',status:L('Gesucht','Wanted'),history:L('Betrugsverfahren offen','Open fraud investigation'),contacts:['P-1028']}),
 makePerson('P-1019','Emily Hollander','19.02.1978',23,'F',166,{occupation:L('Studentin','Student'),address:'7 Birch Row',status:L('Verstorben 2001','Deceased 2001'),contacts:['P-1053']}),
 makePerson('P-1047','Oliver Finch','18.07.1973',31,'M',182,{hair:light,marks:L('Narbe über rechter Augenbraue','Scar above right eyebrow'),occupation:L('Techniker','Technician'),reference:'IT-2048',address:'18 Quarry Road'}),
 makePerson('P-1082','Rebecca Ward','12.09.1976',28,'F',170,{address:'12 Cedar Close'}),
 makePerson('P-1012','Martin Rhodes','02.03.1967',37,'M',180,{hair:light,marks:L('Metallbrille','Metal-frame glasses'),occupation:L('IT-Techniker','IT technician'),reference:'IT-2048',address:'8 Mill Terrace'})
];
const backgroundMarks=[none,none,none,L('Narbe am Unterarm','Forearm scar'),none,L('Tätowierung am Handgelenk','Wrist tattoo')];
const hairByCode:Record<string,Localized>={d:brown,l:light,b:L('Blond','Blond'),k:black,a:L('Rotbraun','Auburn'),g:grey,s:L('Rasiert','Shaved')};
const aliases=['NorthLine','CopperNet','ByteMarket','RiverTalk','QuietLine','SilverNode','BlueWire','WestGate','MapleDesk','OldSignal','PixelHarbour','RailFan','CopperKey','NetGarden','BookShelf','EastRelay','MossWire','AmberPost'];
const backgroundData=Array.from({length:90},(_,i)=>{const id='P-'+(2000+i),photo=portraitTiles[id],age=photo.age??(26+(i*17)%40),sex=photo.sex??(i%2===0?'F':'M');return {id,i,photo,age,sex,profile:profileForBackground(i,age)};});
const backgrounds=backgroundData.map(({id,i,photo,age,sex,profile})=>{
 const w=backgroundWork(i,age),colleagues=backgroundData.filter(x=>x.id!==id&&x.profile.sector===profile.sector&&x.profile.details.life!=='deceased'&&profile.details.life!=='deceased'&&x.profile.details.employer&&x.profile.details.employer===profile.details.employer);
 const neighbours=backgroundData.filter(x=>x.id!==id&&backgroundAddress(x.i).replace(/^\d+ /,'')===backgroundAddress(i).replace(/^\d+ /,'')&&x.profile.details.life!=='deceased');
 const links=i%6===0?colleagues.slice(0,2):i%4===0?colleagues.slice(-1):i%7===0&&profile.details.life!=='deceased'?neighbours.slice(0,1):[];
 const canAlias=['it','trader','accounting','library','engineering','insurance'].includes(w.sector)||i%11===0;
 return makePerson(id,backgroundName(i),profile.birth,age,sex,157+(i*11)%37,{hair:hairByCode[photo.hair??'d']??brown,eyes:[blue,green,grey,L('Braun','Brown')][i%4],build:[normal,L('Schlank','Slim'),L('Kräftig','Stocky')][i%3],marks:photo.glasses?L('Brillenträger','Wears glasses'):backgroundMarks[(i*5)%backgroundMarks.length],occupation:profile.occupation,address:backgroundAddress(i),alias:canAlias&&i%3!==1?aliases[i%aliases.length]:'—',contacts:links.map(x=>x.id),reference:i%9===5&&w.sector==='it'?(i%2===1?'IT-2048':'IT-'+(2100+i)):'—',status:profile.status,history:profile.history,details:profile.details});
});
export const people:readonly Person[]=[...principals,...backgrounds].sort((a,b)=>a.name.localeCompare(b.name));
// Public references deliberately share a single numbering space. Internal identifiers remain stable for saved games.
const reservedPeople=new Set(principals.map(x=>x.id));
const freePeople=Array.from({length:100},(_,i)=>'P-'+(1000+i)).filter(id=>!reservedPeople.has(id));
const personReferences=new Map(backgrounds.map((x,i)=>[x.id,freePeople[(i*37+19)%freePeople.length]]));
export const personRecordReference=(id:string)=>personReferences.get(id)??id;
const darkGreen=L('Dunkelgrün','Dark green'),darkBlue=L('Dunkelblau','Dark blue'),compact=L('Kleinwagen','Compact'),registered=L('Zugelassen','Registered');
const makeVehicle=(id:string,owner:string,plate:string,make:string,model:string,year:number,color:Localized,extra:Partial<Vehicle>={}):Vehicle=>({id,owner,plate,make,model,year,color,kind:compact,marks:none,status:registered,lastSeen:L('Keine aktuelle Meldung','No recent report'),registration:registered,condition:L('Keine Zustandsprüfung übermittelt','No condition inspection supplied'),use:L('Privat','Private'),costBand:'standard',keeperType:L('Privathalter','Private keeper'),...extra});
const mainVehicleInfo:Record<string,Partial<Vehicle>>={
 'V-4728':{registeredOn:'2000-06-15',ownershipStart:'2002-03-19',condition:L('Gebrauchtfahrzeug; Schaden laut Versicherung','Used vehicle; damage recorded by insurer')},
 'V-4712':{registeredOn:'1997-04-04',ownershipStart:'2003-05-12',costBand:'economy',condition:L('Gebrauchtwagen; altersübliche Abnutzung','Used vehicle; age-related wear')},
 'V-4703':{registeredOn:'1999-08-25',ownershipStart:'2001-02-13',condition:L('Keine Zustandsprüfung übermittelt','No condition inspection supplied')},
 'V-4791':{registeredOn:'2001-10-12',condition:L('Gebraucht; keine wesentlichen Schäden gemeldet','Used; no major damage reported')},
 'V-2947':{registeredOn:'1999-02-18',ownershipStart:'2003-07-07',costBand:'economy',condition:L('Gebrauchtwagen; altersübliche Abnutzung','Used vehicle; age-related wear')},
 'V-3921':{ownershipStart:'2002-05-27',condition:L('Gebraucht; keine wesentlichen Schäden gemeldet','Used; no major damage reported')},
 'V-5538':{registeredOn:'2002-01-19',ownershipStart:'2002-01-19',condition:L('Keine Zustandsprüfung übermittelt','No condition inspection supplied')},
 'V-2391':{registeredOn:'2000-09-11',ownershipStart:'2001-08-16',condition:L('Gebraucht; keine wesentlichen Schäden gemeldet','Used; no major damage reported')}
};
const principalVehicles=[
 makeVehicle('V-4728','P-1053','KJ-4786','Volkswagen','Golf IV',2000,darkGreen,{marks:L('Schaden an linker Rückleuchtenabdeckung (Versicherungsakte)','Damage to left rear lamp cover (insurance record)')}),
 makeVehicle('V-4712','P-1061','KJ-4712','Volkswagen','Golf III',1997,darkGreen,{status:L('Fahndungsvermerk','Wanted notice')}),
 makeVehicle('V-4703','P-1047','KJ-4703','Volkswagen','Polo',1999,darkBlue),
 makeVehicle('V-4791','P-1082','KJ-4791','Ford','Fiesta',2001,black),
 makeVehicle('V-2947','P-1036','LP-2947','Opel','Astra',1999,darkBlue),
 makeVehicle('V-3921','P-1074','NC-3921','BMW','3er',1998,black,{kind:L('Limousine','Saloon')}),
 makeVehicle('V-5538','P-1039','DF-5538','Ford','Focus',2002,L('Silber','Silver')),
 makeVehicle('V-2391','P-1028','RM-2391','Volvo','S40',2000,grey,{kind:L('Limousine','Saloon')})
].map(v=>({...v,...mainVehicleInfo[v.id]}));
const oldPlatePrefixes=['AB','CT','ED','FR','HL','KP','LM','NR','SW','TY'];
const platePrefixes=['AB','CT','ED','FR','HL','KP','LM','NR','SW','TY','NC','LP','DF','RM','BD','GF','KS','TR','WL','PX'];
const backgroundPlate=(i:number)=>platePrefixes[(i*7+3)%platePrefixes.length]+'-'+(1000+(i*137+2671)%9000);
type Model={make:string;model:string;first:number;last:number;kind:Localized;band:Vehicle['costBand']};
const model=(make:string,name:string,first:number,last:number,band:Vehicle['costBand'],kind=compact):Model=>({make,model:name,first,last,band,kind});
const economy=[model('Ford','Fiesta',1989,2001,'economy'),model('Opel','Corsa B',1993,2000,'economy'),model('Volkswagen','Polo',1994,2001,'economy'),model('Renault','Clio',1990,2001,'economy'),model('Peugeot','106',1991,2003,'economy'),model('Fiat','Punto',1993,1999,'economy'),model('Volkswagen','Golf III',1991,1997,'economy'),model('Nissan','Micra',1992,2002,'economy'),model('Škoda','Felicia',1994,2001,'economy'),model('Opel','Astra F',1991,1998,'economy')];
const standard=[model('Volkswagen','Golf IV',1997,2004,'standard'),model('Ford','Focus',1998,2004,'standard'),model('Opel','Astra G',1998,2004,'standard'),model('Toyota','Corolla',1997,2004,'standard'),model('Volvo','V40',1995,2004,'standard',L('Kombi','Estate')),model('Honda','Civic',1995,2004,'standard'),model('Peugeot','206',1998,2004,'standard'),model('Ford','Mondeo',1996,2004,'standard',L('Kombi','Estate')),model('Škoda','Octavia',1996,2004,'standard',L('Limousine','Saloon'))];
const premium=[model('Mercedes-Benz','C-Klasse W203',2000,2004,'premium',L('Limousine','Saloon')),model('BMW','5er E39',1995,2003,'premium',L('Limousine','Saloon')),model('Audi','A6 C5',1997,2004,'premium',L('Limousine','Saloon')),model('Volvo','S80',1998,2004,'premium',L('Limousine','Saloon'))];
const utility=[model('Ford','Transit',1994,2004,'utility',L('Transporter','Van')),model('Volkswagen','Transporter T4',1990,2003,'utility',L('Transporter','Van')),model('Renault','Kangoo',1997,2004,'utility',L('Kastenwagen','Panel van')),model('Opel','Combo',1994,2004,'utility',L('Kastenwagen','Panel van'))];
const tradeSectors=new Set(['garage','electrical','construction','delivery','farm','trader','warehouse','transport']);
const noLicence=(p:Person)=>p.details.licence?.[1]==='No driving licence recorded';
const effectiveMeans=(p:Person):Means=>p.details.means??backgroundWork(Number(p.id.slice(2))-2000,p.age).means;
const activeOwners=backgrounds.filter(p=>{const i=Number(p.id.slice(2))-2000,means=effectiveMeans(p);return p.details.life!=='deceased'&&!noLicence(p)&&!(means==='limited'&&i%3===1)&&!(means==='ordinary'&&i%11===4);});
const historicalOwners=backgrounds.filter(p=>p.details.life==='deceased');
const owners:Person[]=[...activeOwners,...historicalOwners.filter((_,i)=>i%2===0)];
const additionalOwners=activeOwners.filter(p=>effectiveMeans(p)!=='limited').sort((a,b)=>{const ai=Number(a.id.slice(2))-2000,bi=Number(b.id.slice(2))-2000;const weight=(p:Person,i:number)=>(effectiveMeans(p)==='affluent'?40:effectiveMeans(p)==='comfortable'?20:0)+(tradeSectors.has(backgroundWork(i,p.age).sector)?12:0)+(i*13)%11;return weight(b,bi)-weight(a,ai);});
for(const p of additionalOwners)if(owners.length<112)owners.push(p);
for(const p of additionalOwners.filter(p=>effectiveMeans(p)==='affluent'||tradeSectors.has(backgroundWork(Number(p.id.slice(2))-2000,p.age).sector)))if(owners.length<112)owners.push(p);
if(owners.length!==112)throw new Error('Background vehicle allocation must retain 112 stable records');
const vehicleColors=[darkGreen,darkBlue,black,grey,L('Rot','Red'),L('Silber','Silver'),L('Weiß','White'),L('Beige','Beige')];
const marksPool=[none,none,L('Kratzer an Stoßfänger','Scratched bumper'),none,L('Abdeckung der Rückleuchte gesprungen','Cracked rear lamp cover'),L('Delle an Seitentür','Dent in side door'),none,L('Dachträger montiert','Roof rack fitted'),L('Lackschaden am Kotflügel','Paint damage on wing')];
export const vehicles:readonly Vehicle[]=[...principalVehicles,...owners.map((p,i)=>{
 const personIndex=Number(p.id.slice(2))-2000,w=backgroundWork(personIndex,p.age),means=effectiveMeans(p),dead=p.details.deathDate,priorYear=dead?Number(dead.slice(0,4)):2004,ownedBefore=owners.slice(0,i).filter(x=>x.id===p.id).length;
 const useUtility=tradeSectors.has(w.sector)&&w.employment[1]==='Self-employed'&&(ownedBefore>0||personIndex%5===0)&&means!=='limited';
 const choices=useUtility?utility:means==='limited'?economy:means==='affluent'&&personIndex%3!==0?premium:ownedBefore===0&&personIndex%4===0?economy:standard;
 const eligible=choices.filter(x=>x.first<=priorYear),m=eligible[(i*7+personIndex)%eligible.length],latest=Math.min(m.last,priorYear,means==='limited'?2000:2004),year=Math.max(m.first,latest-((i*3+personIndex)%5));
 const birthYear=Number(p.birth.split('.')[2]);const ownershipStart=isoDate(Math.min(priorYear,Math.max(year,birthYear+19,year+i%4)),1,15);
 const date=dead?dead:isoDate(Math.min(2004,Math.max(Number(ownershipStart.slice(0,4)),year+1+i%3)),2+i%6,4+i%22);
 const old=!!dead,activeStatus=old?L('Historisch – Zulassung beendet','Historical – registration ended'):registered;
 return makeVehicle('V-'+(6000+i),p.id,backgroundPlate(i),m.make,m.model,year,vehicleColors[(i*5+personIndex)%vehicleColors.length],{kind:m.kind,marks:marksPool[(i*7+personIndex)%marksPool.length],status:activeStatus,registration:activeStatus,registeredOn:i%11===5&&!old?undefined:isoDate(year,1,12),ownershipStart:i%9===4&&!old?undefined:ownershipStart,ownershipEnd:dead,condition:i%4===1?L('Keine Zustandsprüfung übermittelt','No condition inspection supplied'):means==='limited'?L('Gebrauchtwagen; altersübliche Abnutzung','Used vehicle; age-related wear'):L('Gebraucht; keine wesentlichen Schäden gemeldet','Used; no major damage reported'),use:useUtility?L('Gewerblich','Commercial'):L('Privat','Private'),costBand:m.band,keeperType:useUtility?L('Einzelgewerbe','Sole trader'):L('Privathalter','Private keeper'),lastSeen:old?L('Historische Halterauskunft bis '+date,'Historical keeper record until '+date):i%5===0?L('Letzte Halterauskunft '+date,'Last ownership verification '+date):L('Keine aktuelle Meldung','No recent report')});
})].sort((a,b)=>a.plate.localeCompare(b.plate));
const reservedVehicles=new Set(principalVehicles.map(x=>x.id));
const vehicleReferences=new Map<string,string>();for(let i=0;i<112;i++){let number=1000+(i*149+3827)%9000;while(reservedVehicles.has('V-'+number))number=1000+(number-999)%9000;const ref='V-'+number;reservedVehicles.add(ref);vehicleReferences.set('V-'+(6000+i),ref);}
export function recordReference(id:string):string{return personRecordReference(vehicleReferences.get(id)??id);}
export const personById=(id:string)=>people.find(x=>x.id===id);
export const vehicleById=(id:string)=>vehicles.find(x=>x.id===id);
export const personVehicles=(id:string)=>vehicles.filter(x=>x.owner===id);
export const personCases=(id:string)=>historicalCases.filter(c=>c.subject===personById(id)?.name);
export function contactRelationship(p:Person,id:string):Localized{const other=personById(id);if(p.id==='P-1019'&&id==='P-1053')return L('Angehörige','Family member');if(p.details.employer&&p.details.employer===other?.details.employer)return L('Beruflicher Kontakt','Work contact');if(p.address.replace(/^\d+ /,'')===other?.address.replace(/^\d+ /,''))return L('Nachbarschaft','Neighbourhood');return L('Kontakt in Vorgangsakte','Contact in incident file');}
export function searchPeople(query:string,sex:string,minAge:number,maxAge:number,minHeight:number,maxHeight:number,language:Language,life:LifeStatus|''=''){const l=language==='de'?0:1,terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return people.filter(x=>(!sex||x.sex===sex)&&(!life||x.details.life===life)&&x.age>=minAge&&x.age<=maxAge&&x.height>=minHeight&&x.height<=maxHeight&&terms.every(t=>[x.name,personRecordReference(x.id),x.birth,x.address,x.alias,x.reference,x.hair[l],x.eyes[l],x.build[l],x.marks[l],x.occupation[l],x.status[l],x.history[l],...extraFields.map(f=>detailValue(x.details,f.key)?.[l]??''),...personCases(x.id).map(c=>c.id)].join(' ').toLowerCase().includes(t)||t===x.id.toLowerCase()));}
export function searchVehicles(query:string,plate:string,language:Language){const l=language==='de'?0:1,terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean),part=plate.toUpperCase().replace(/[^A-Z0-9]/g,'');return vehicles.filter(x=>(x.plate.replace('-','').includes(part)||x.id.startsWith('V-6')&&part===oldPlatePrefixes[(Number(x.id.slice(2))-6000)%10]+x.id.slice(2))&&terms.every(t=>[x.make,x.model,x.color[l],x.kind[l],x.marks[l],x.status[l],x.year,personById(x.owner)?.name,recordReference(x.id),x.use[l],x.condition[l],x.registration[l],x.registeredOn,x.ownershipStart,x.ownershipEnd,x.keeperType[l]].join(' ').toLowerCase().includes(t)||t===x.id.toLowerCase()));}
const field=(source:'person'|'vehicle',recordId:string,key:string,label:Localized,value:Localized):Clue=>({id:source+':'+recordId+':'+key,source,recordId,label,value});
export const registryClues:readonly Clue[]=[...historicalClues,...people.flatMap(x=>[field('person',x.id,'record',L('Personenakte','Person record'),L(x.name+' · '+x.sex+' · '+x.age+' J. · '+x.height+' cm · '+x.hair[0]+' · '+x.marks[0]+' · '+x.reference,x.name+' · '+x.sex+' · '+x.age+' yrs · '+x.height+' cm · '+x.hair[1]+' · '+x.marks[1]+' · '+x.reference)),field('person',x.id,'name',L('Name','Name'),L(x.name,x.name)),field('person',x.id,'description',L('Personenbeschreibung','Physical description'),L(x.sex+' · '+x.age+' J. · '+x.height+' cm · '+x.hair[0],x.sex+' · '+x.age+' yrs · '+x.height+' cm · '+x.hair[1])),field('person',x.id,'marks',L('Körpermerkmale','Physical marks'),x.marks),field('person',x.id,'reference',L('Geschäftsreferenz','Business reference'),L(x.reference,x.reference)),field('person',x.id,'address',L('Adresse','Address'),L(x.address,x.address)),field('person',x.id,'history',L('Vorgeschichte','History'),x.history),field('person',x.id,'alias',L('Alias','Alias'),L(x.alias,x.alias)),...extraFields.flatMap(f=>{const value=detailValue(x.details,f.key);return value?[field('person',x.id,f.key,f.label,value)]:[]}),...personCases(x.id).map(c=>field('person',x.id,'case-'+c.id,L('Verknüpfte Akte','Linked case'),L(c.id+' · '+c.category[0],c.id+' · '+c.category[1])))]),...vehicles.flatMap(x=>[field('vehicle',x.id,'record',L('Fahrzeugakte','Vehicle record'),L(x.plate+' · '+x.make+' '+x.model+' · '+x.color[0]+' · '+personById(x.owner)?.name,x.plate+' · '+x.make+' '+x.model+' · '+x.color[1]+' · '+personById(x.owner)?.name)),field('vehicle',x.id,'model',L('Fahrzeugmodell','Vehicle model'),L(x.make+' '+x.model,x.make+' '+x.model)),field('vehicle',x.id,'plate',L('Kennzeichen','Registration'),L(x.plate,x.plate)),field('vehicle',x.id,'marks',L('Fahrzeugmerkmale','Vehicle features'),x.marks),field('vehicle',x.id,'owner',L('Halter','Owner'),L(personById(x.owner)?.name??x.owner,personById(x.owner)?.name??x.owner)),field('vehicle',x.id,'color',L('Farbe','Color'),x.color),field('vehicle',x.id,'registration',L('Zulassung','Registration status'),x.registration),field('vehicle',x.id,'use',L('Nutzung','Use'),x.use),...(x.registeredOn?[field('vehicle',x.id,'registeredOn',L('Erstzulassung (Register)','Registration date (file)'),L(x.registeredOn,x.registeredOn))]:[]),...(x.ownershipStart?[field('vehicle',x.id,'ownershipStart',L('Halterzuordnung seit','Keeper record since'),L(x.ownershipStart,x.ownershipStart))]:[]),...(x.ownershipEnd?[field('vehicle',x.id,'ownershipEnd',L('Ende der Halterzuordnung','Keeper record ended'),L(x.ownershipEnd,x.ownershipEnd))]:[])])];

export type ClueSearch={kind:'person'|'vehicle';cases?:boolean;query?:string;plate?:string};
export function searchForClue(clue:Clue):ClueSearch|undefined{
 if(['doc:H05-19','doc:H05-21','doc:H05-22','doc:H05-31','doc:H05-65'].includes(clue.id))return {kind:'person',cases:true};
 if(clue.id==='reference'||clue.id==='doc:H05-12'||clue.id==='doc:H05-53'||clue.id.startsWith('obs:H05-53:'))return {kind:'person'};
 if(clue.id==='doc:H05-05'||clue.source==='vehicle'&&clue.id.endsWith(':plate'))return {kind:'vehicle'};
 if(clue.source==='person'&&clue.id.endsWith(':reference')&&clue.value[1]!=='—')return {kind:'person'};
 return undefined;
}
