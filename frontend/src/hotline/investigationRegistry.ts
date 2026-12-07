import {historicalClues} from './investigationCaseIndex';
import type {Localized,Language} from './hotlineContent';
import type {Clue} from './hotlineInvestigation';
export type Person={id:string;name:string;birth:string;age:number;sex:'F'|'M';height:number;hair:Localized;eyes:Localized;build:Localized;marks:Localized;occupation:Localized;address:string;alias:string;reference:string;status:Localized;history:Localized;contacts:string[]};
export type Vehicle={id:string;owner:string;plate:string;make:string;model:string;year:number;color:Localized;kind:Localized;marks:Localized;status:Localized;lastSeen:Localized};
const L=(de:string,en:string):Localized=>[de,en];
const brown=L('Dunkelbraun','Dark brown'),light=L('Hellbraun','Light brown'),green=L('Grün','Green'),blue=L('Blau','Blue'),grey=L('Grau','Grey'),black=L('Schwarz','Black'),normal=L('Durchschnittlich','Average'),none=L('Keine vermerkt','None recorded'),clear=L('Registriert','Registered'),noRecord=L('Keine Vorstrafen vermerkt','No convictions recorded');
const makePerson=(id:string,name:string,birth:string,age:number,sex:Person['sex'],height:number,extra:Partial<Person>={}):Person=>({id,name,birth,age,sex,height,hair:brown,eyes:blue,build:normal,marks:none,occupation:L('Angestellt','Employed'),address:'12 Station Road',alias:'—',reference:'—',status:clear,history:noRecord,contacts:[],...extra});
const principals:Person[]=[
 makePerson('P-1028','Richard Mulligan','21.04.1968',36,'M',181,{hair:light,eyes:grey,marks:L('Narbe über rechter Augenbraue; Metallbrille','Scar above right eyebrow; metal-frame glasses'),occupation:L('IT-Techniker','IT technician'),address:'36 Fern Road',reference:'IT-2048',status:L('Ermittlungsakte vorhanden','Investigation file on record'),history:L('Mehrere offene Betrugsanzeigen','Several open fraud complaints'),contacts:['P-1074','P-1039','P-1061']}),
 makePerson('P-1053','Tina Hollander','15.03.1975',29,'F',168,{eyes:green,marks:L('Narbe am linken Handgelenk','Scar on left wrist'),occupation:L('Versicherungsangestellte','Insurance clerk'),address:'7 Birch Row'}),
 makePerson('P-1074','Victor Hale','11.02.1965',39,'M',186,{hair:black,occupation:L('Lagerleiter','Warehouse supervisor'),address:'21 Forge Lane',history:L('Körperverletzung, 2002','Assault, 2002'),status:L('Vorstrafe','Prior conviction'),contacts:['P-1028']}),
 makePerson('P-1036','Sarah Bennett','08.05.1972',32,'F',171,{hair:L('Rotbraun','Auburn'),occupation:L('Verkäuferin','Shop assistant'),address:'24 Willow Road',contacts:['P-1028']}),
 makePerson('P-1039','Daniel Mercer','03.01.1970',34,'M',179,{hair:L('Blond','Blond'),marks:L('Rechteckige Brille','Rectangular glasses'),occupation:L('IT-Techniker','IT technician'),address:'17 Elm Rise',reference:'IT-2071',contacts:['P-1028']}),
 makePerson('P-1061','Adrian Webb','24.06.1977',27,'M',175,{hair:L('Rasiert','Shaved'),occupation:L('Ohne Beschäftigung','Unemployed'),address:'5 Quarry Road',status:L('Gesucht','Wanted'),history:L('Betrugsverfahren offen','Open fraud investigation'),contacts:['P-1028']}),
 makePerson('P-1019','Emily Hollander','19.02.1978',23,'F',166,{occupation:L('Studentin','Student'),address:'7 Birch Row',status:L('Verstorben 2001','Deceased 2001'),contacts:['P-1053']}),
 makePerson('P-1047','Oliver Finch','18.07.1973',31,'M',182,{hair:light,marks:L('Narbe über rechter Augenbraue','Scar above right eyebrow'),occupation:L('Techniker','Technician'),reference:'IT-2084',address:'18 Quarry Road'}),
 makePerson('P-1082','Rebecca Ward','12.09.1976',28,'F',170,{address:'12 Cedar Close'}),
 makePerson('P-1012','Martin Rhodes','02.03.1967',37,'M',180,{hair:light,marks:L('Metallbrille','Metal-frame glasses'),occupation:L('IT-Techniker','IT technician'),reference:'IT-2018',address:'8 Mill Terrace'})
];
const first=['Alice','Arthur','Beatrice','Colin','Diana','Edward','Fiona','Graham','Helen','Ian','Julia','Keith','Laura','Martin','Nora','Oscar','Paula','Robert','Sylvia','Thomas'];
const last=['Abbott','Barker','Clarke','Doyle','Ellis','Ford','Grant','Hart','Irving','Jones','Kent','Lewis','Moss','Nash','Orton','Price','Reed','Scott','Turner','Vale','West','Young'];
const streets=['Alder Road','Cedar Close','Mill Terrace','Church Lane','Railway Row','Brook Lane','Station Road','Meadow End','Park Avenue','Bridge Street','Wren Street','Oak Terrace'];
const jobs=[L('Elektriker','Electrician'),L('Büroangestellte','Office clerk'),L('Mechaniker','Mechanic'),L('Lehrkraft','Teacher'),L('Kurier','Courier'),L('IT-Techniker','IT technician'),L('Verkauf','Retail'),L('Hausmeister','Caretaker'),L('Pflegekraft','Care worker')];
const hairs=[brown,light,black,L('Blond','Blond'),L('Rotbraun','Auburn'),grey];
const marks=[none,none,L('Metallbrille','Metal-frame glasses'),L('Narbe am Unterarm','Forearm scar'),L('Narbe über rechter Augenbraue','Scar above right eyebrow'),L('Tätowierung am Handgelenk','Wrist tattoo')];
const aliases=['','NorthLine','CopperNet','ByteMarket','RiverTalk','QuietLine','SilverNode','BlueWire','WestGate'];
const histories=[L('Adressabgleich 2001 abgeschlossen','Address verification completed 2001'),L('Verlustmeldung 2003 abgeschlossen','Loss report closed 2003'),L('Verkehrsvorfall ohne offene Forderung','Traffic incident with no open claim'),L('Routineabgleich 2004','Routine verification 2004'),L('Frühere Beschwerde archiviert','Earlier complaint archived')];
const backgrounds=Array.from({length:90},(_,i)=>{const a=26+(i*17)%40,sex=i%2===0?'F':'M';const id='P-'+(2000+i);return makePerson(id,first[i%first.length]+' '+last[(Math.floor(i/first.length)+i*3)%last.length],String(1+i%24).padStart(2,'0')+'.'+String(1+i%9).padStart(2,'0')+'.'+(2004-a),a,sex,157+(i*11)%37,{hair:hairs[i%hairs.length],eyes:[blue,green,grey,L('Braun','Brown')][i%4],build:[normal,L('Schlank','Slim'),L('Kräftig','Stocky')][i%3],marks:marks[(i*5)%marks.length],occupation:jobs[i%jobs.length],address:(3+(i*7)%89)+' '+streets[i%streets.length],alias:i%5===0?aliases[1+(i%8)]:'—',contacts:i%4===0?['P-'+(2000+(i+1)%90)]:i%7===0?['P-'+(2000+(i+7)%90)]:[],reference:i%9===5?'IT-'+(2100+i):'—',status:i%13===0?L('Gesucht','Wanted'):i%7===0?L('Ermittlungsakte vorhanden','Investigation file on record'):clear,history:i%13===0?L('Offene Vermögensdelikte','Open property offence investigation'):i%7===0?L('Verfahren archiviert','Archived proceedings'):histories[i%histories.length]});});
export const people:readonly Person[]=[...principals,...backgrounds].sort((a,b)=>a.name.localeCompare(b.name));
const darkGreen=L('Dunkelgrün','Dark green'),darkBlue=L('Dunkelblau','Dark blue'),compact=L('Kleinwagen','Compact'),registered=L('Zugelassen','Registered');
const makeVehicle=(id:string,owner:string,plate:string,make:string,model:string,year:number,color:Localized,extra:Partial<Vehicle>={}):Vehicle=>({id,owner,plate,make,model,year,color,kind:compact,marks:none,status:registered,lastSeen:L('Keine aktuelle Meldung','No recent report'),...extra});
const principalVehicles=[
 makeVehicle('V-4728','P-1053','KJ-4786','Volkswagen','Golf IV',2000,darkGreen,{marks:L('Schaden an linker Rückleuchtenabdeckung (Versicherungsakte)','Damage to left rear lamp cover (insurance record)')}),
 makeVehicle('V-4712','P-1061','KJ-4712','Volkswagen','Golf III',1997,darkGreen,{status:L('Fahndungsvermerk','Wanted notice')}),
 makeVehicle('V-4703','P-1047','KJ-4703','Volkswagen','Polo',1999,darkBlue),
 makeVehicle('V-4791','P-1082','KJ-4791','Ford','Fiesta',2001,black),
 makeVehicle('V-2947','P-1036','LP-2947','Opel','Astra',1999,darkBlue),
 makeVehicle('V-3921','P-1074','NC-3921','BMW','3er',1998,black,{kind:L('Limousine','Saloon')}),
 makeVehicle('V-5538','P-1039','DF-5538','Ford','Focus',2002,L('Silber','Silver')),
 makeVehicle('V-2391','P-1028','RM-2391','Volvo','S40',2000,grey,{kind:L('Limousine','Saloon')})
];
const models=[['Volkswagen','Golf III'],['Volkswagen','Golf IV'],['Volkswagen','Polo'],['Ford','Fiesta'],['Ford','Focus'],['Opel','Astra'],['Renault','Clio'],['Peugeot','206'],['Toyota','Corolla'],['Volvo','V40']];
export const vehicles:readonly Vehicle[]=[...principalVehicles,...Array.from({length:112},(_,i)=>{const model=models[i%models.length];return makeVehicle('V-'+(6000+i),backgrounds[i%backgrounds.length].id,['AB','CT','ED','FR','HL','KP','LM','NR','SW','TY'][i%10]+'-'+(6000+i),model[0],model[1],1995+i%10,[darkGreen,darkBlue,black,grey,L('Rot','Red'),L('Silber','Silver')][(i*5)%6],{kind:i%10===9?L('Kombi','Estate'):compact,marks:i%8===0?L('Kratzer an Stoßfänger','Scratched bumper'):none});})].sort((a,b)=>a.plate.localeCompare(b.plate));
export const personById=(id:string)=>people.find(x=>x.id===id);
export const vehicleById=(id:string)=>vehicles.find(x=>x.id===id);
export const personVehicles=(id:string)=>vehicles.filter(x=>x.owner===id);
export function searchPeople(query:string,sex:string,minAge:number,maxAge:number,minHeight:number,maxHeight:number,language:Language){const l=language==='de'?0:1,terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return people.filter(x=>(!sex||x.sex===sex)&&x.age>=minAge&&x.age<=maxAge&&x.height>=minHeight&&x.height<=maxHeight&&terms.every(t=>[x.name,x.id,x.address,x.alias,x.reference,x.hair[l],x.eyes[l],x.build[l],x.marks[l],x.occupation[l],x.status[l],x.history[l]].join(' ').toLowerCase().includes(t)));}
export function searchVehicles(query:string,plate:string,language:Language){const l=language==='de'?0:1,terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean),part=plate.toUpperCase().replace(/[^A-Z0-9]/g,'');return vehicles.filter(x=>x.plate.replace('-','').includes(part)&&terms.every(t=>[x.make,x.model,x.color[l],x.kind[l],x.marks[l],x.status[l],x.year,personById(x.owner)?.name,x.id].join(' ').toLowerCase().includes(t)));}
const field=(source:'person'|'vehicle',recordId:string,key:string,label:Localized,value:Localized):Clue=>({id:source+':'+recordId+':'+key,source,recordId,label,value});
export const registryClues:readonly Clue[]=[...historicalClues,...people.flatMap(x=>[field('person',x.id,'record',L('Personenakte','Person record'),L(x.name+' · '+x.age+' J. · '+x.height+' cm · '+x.reference,x.name+' · '+x.age+' yrs · '+x.height+' cm · '+x.reference)),field('person',x.id,'marks',L('Körpermerkmale','Physical marks'),x.marks),field('person',x.id,'reference',L('Geschäftsreferenz','Business reference'),L(x.reference,x.reference)),field('person',x.id,'address',L('Adresse','Address'),L(x.address,x.address)),field('person',x.id,'history',L('Vorgeschichte','History'),x.history),field('person',x.id,'alias',L('Alias','Alias'),L(x.alias,x.alias))]),...vehicles.flatMap(x=>[field('vehicle',x.id,'record',L('Fahrzeugakte','Vehicle record'),L(x.plate+' · '+x.make+' '+x.model+' · '+x.color[0]+' · '+personById(x.owner)?.name,x.plate+' · '+x.make+' '+x.model+' · '+x.color[1]+' · '+personById(x.owner)?.name)),field('vehicle',x.id,'plate',L('Kennzeichen','Registration'),L(x.plate,x.plate)),field('vehicle',x.id,'marks',L('Fahrzeugmerkmale','Vehicle features'),x.marks),field('vehicle',x.id,'owner',L('Halter','Owner'),L(personById(x.owner)?.name??x.owner,personById(x.owner)?.name??x.owner)),field('vehicle',x.id,'color',L('Farbe','Color'),x.color)])];

export type ClueSearch={kind:'person'|'vehicle';cases?:boolean;query?:string;plate?:string};
export function searchForClue(clue:Clue):ClueSearch|undefined{
 if(['doc:H05-19','doc:H05-21','doc:H05-22','doc:H05-31'].includes(clue.id))return {kind:'person',cases:true,query:'GreySocket'};
 if(clue.id==='reference'||clue.id==='doc:H05-12'||clue.id==='doc:H05-53')return {kind:'person',query:clue.value[1]};
 if(clue.id==='doc:H05-05'||clue.source==='vehicle'&&clue.id.endsWith(':plate'))return {kind:'vehicle',plate:clue.value[1]};
 if(clue.source==='person'&&clue.id.endsWith(':reference')&&clue.value[1]!=='—')return {kind:'person',query:clue.value[1]};
 return undefined;
}
