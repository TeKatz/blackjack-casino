import type {Localized} from './hotlineContent';
import type {HistoricalCase} from './investigationCaseIndex';
export const L=(de:string,en:string):Localized=>[de,en];
export type Means='limited'|'ordinary'|'comfortable'|'affluent';
export type LifeStatus='recorded'|'deceased'|'unverified';
export type ProfileDetails={
 life:LifeStatus;updated:string;source:Localized;employment:Localized;means?:Means;employer?:string;workplace?:string;phone?:string;email?:string;formerAddress?:string;housing?:Localized;marital?:Localized;dependants?:number;licence?:Localized;lastContact?:string;notes?:Localized;deathDate?:string;deathCause?:Localized;photoDate?:string;
};
type Work={job:Localized;company?:string;site?:string;means:Means;sector:string;employment:Localized};
const employed=L('Beschäftigt','Employed'),self=L('Selbstständig','Self-employed'),part=L('Teilzeit','Part-time'),unemployed=L('Ohne Beschäftigung','Unemployed'),retired=L('Im Ruhestand','Retired'),seasonal=L('Gelegenheitsarbeit','Casual work');
const work=(de:string,en:string,means:Means,sector:string,company?:string,site?:string,employment=employed):Work=>({job:L(de,en),company,site,means,sector,employment});
const roles=[
 work('Lagerarbeiter','Warehouse worker','ordinary','warehouse','Hale & Rowe Distribution','21 Forge Lane'),
 work('Büroangestellte/r','Office clerk','ordinary','insurance','Northbridge Mutual','14 Market Street'),
 work('Automechaniker/in','Motor mechanic','ordinary','garage','Riverside Motors','8 Bridge Street'),
 work('Lehrkraft','Teacher','comfortable','school','Northbridge Secondary School','5 Church Lane'),
 work('Kurierfahrer/in','Courier','limited','delivery','County Parcel Service','19 Railway Row'),
 work('IT-Techniker/in','IT technician','ordinary','it','West County Computer Services','32 Station Road'),
 work('Verkäufer/in','Shop assistant','limited','retail','Cooper Food Stores','9 Market Street',part),
 work('Hausmeister/in','Caretaker','ordinary','school','Northbridge Secondary School','5 Church Lane'),
 work('Pflegekraft','Care worker','ordinary','care','St Anne Care Home','16 Oak Terrace'),
 work('Buchhalter/in','Accountant','comfortable','accounting','Fletcher Accounts','28 Park Avenue'),
 work('Bauhelfer/in','Construction labourer','limited','construction','Barton Building Services','4 Mill Terrace',seasonal),
 work('Gastronomieaushilfe','Restaurant assistant','limited','restaurant','The Railway Arms','2 Railway Row',part),
 work('Elektriker/in','Electrician','comfortable','electrical','Vale Electrical','17 Alder Road',self),
 work('Friseur/in','Hairdresser','ordinary','salon','Cedar Hair Studio','3 Cedar Close',self),
 work('Busfahrer/in','Bus driver','ordinary','transport','County Bus Depot','11 Station Road'),
 work('Apotheker/in','Pharmacist','comfortable','pharmacy','Market Street Pharmacy','21 Market Street'),
 work('Reinigungskraft','Cleaner','limited','care','St Anne Care Home','16 Oak Terrace',part),
 work('Immobilienverwalter/in','Property manager','affluent','property','Linden Property Office','31 Park Avenue',self),
 work('Werkstattinhaber/in','Garage proprietor','comfortable','garage','Riverside Motors','8 Bridge Street',self),
 work('Technische/r Zeichner/in','Draughtsperson','comfortable','engineering','Firth Engineering','44 Mill Terrace'),
 work('Näher/in','Alterations worker','limited','retail','Cooper Food Stores','9 Market Street',part),
 work('Bäcker/in','Baker','ordinary','bakery','Hearth Bakery','10 Church Lane'),
 work('Versicherungsberater/in','Insurance adviser','comfortable','insurance','Northbridge Mutual','14 Market Street'),
 work('Landwirt/in','Farmer','ordinary','farm','Alder Farm','County Road 6',self),
 work('Speditionsleitung','Transport manager','affluent','warehouse','Hale & Rowe Distribution','21 Forge Lane'),
 work('Bibliotheksangestellte/r','Library assistant','ordinary','library','County Library','7 Church Lane'),
 work('Metallarbeiter/in','Metalworker','ordinary','engineering','Firth Engineering','44 Mill Terrace'),
 work('Zeitungsausträger/in','Newspaper delivery worker','limited','delivery','County Gazette','12 Wren Street',part),
 work('Versandhändler/in','Mail-order trader','ordinary','trader',undefined,undefined,self),
 work('Ohne festen Beruf','No regular occupation','limited','none',undefined,undefined,unemployed)
];
const assignment=[6,0,8,10,1,5,13,29,25,26,22,12,16,5,8,14,9,2,11,7,28,29,3,14,6,4,1,19,13,12,8,26,25,5,16,10,22,24,15,19,23,9,5,4,1,2,25,17,13,14,11,18,8,29,3,5,16,10,6,7,13,0,9,4,8,24,15,23,28,19,22,26,3,2,25,29,6,7,1,17,16,12,13,29,9,14,11,18,15,23];
const deceased:Record<number,{date:string;cause?:Localized}>={2:{date:'2003-11-18',cause:L('Natürliche Todesursache','Natural causes')},19:{date:'2002-12-09',cause:L('Verkehrsunfall','Road traffic collision')},32:{date:'2001-10-24',cause:L('Krankheit','Illness')},46:{date:'2004-09-29'},59:{date:'2000-12-15',cause:L('Natürliche Todesursache','Natural causes')},77:{date:'2003-10-11',cause:L('Krankheit','Illness')}};
const unknown=new Set([7,21,35,53,75,83]);
const wanted=new Set([7,21,53,75]);
const prior=new Set([3,10,17,24,35,43,57,63,71,83,87]);
const historyEntries:Localized[]=[
 L('1999: als Zeuge eines Einbruchs befragt. Keine Beschuldigung.','1999: interviewed as a burglary witness. No allegation.'),
 L('2002: Verlust einer Geldbörse gemeldet; Dokumente ersetzt.','2002: reported a lost wallet; documents replaced.'),
 L('2001: Mietstreit an die Zivilstelle verwiesen.','2001: tenancy dispute referred to civil authorities.'),
 L('2003: Parkschaden gemeldet; Versicherungsabwicklung abgeschlossen.','2003: parking damage reported; insurance settlement complete.'),
 L('2000: Anzeige wegen nicht gelieferter Ware; Rückzahlung bestätigt.','2000: complaint over undelivered goods; refund confirmed.'),
 L('2003: alte Meldeadresse berichtigt, keine weiteren Vorgänge.','2003: previous address corrected, no further matters.'),
 L('2002: Auskunft zu einem Fundgegenstand erteilt.','2002: provided information about found property.'),
 L('2001: Beschwerde wegen unerwünschter Anrufe archiviert.','2001: complaint about unwanted calls archived.'),
 L('Keine strafrechtlichen Einträge.','No criminal entries.'),
 L('2004: Meldeauskunft im Rahmen einer Verkehrssache; keine Beschuldigung.','2004: registration inquiry in a traffic matter; no allegation.'),
 L('2002: als Auskunftsperson zu einer Vermögenssache befragt.','2002: interviewed as an information source in a property matter.'),
 L('2003: Verlustmeldung eines Führerscheins abgeschlossen.','2003: lost driving licence report closed.'),
 L('2001: Streit über eine Reparaturrechnung, zivilrechtlich beigelegt.','2001: repair invoice dispute, civil settlement.'),
 L('Keine Vorstrafen vermerkt; Meldeakte übernommen.','No convictions recorded; registration file imported.'),
 L('2004: Eigentümerauskunft nach Umzug aktualisiert.','2004: ownership information updated following relocation.')
];
export function backgroundWork(i:number,age:number):Work{
 if(age>=64&&i%3!==1)return work('Rentner/in','Pensioner','ordinary','retired',undefined,undefined,retired);
 if(wanted.has(i)&&i!==53)return roles[29];
 if(i%9===5)return roles[5];
 return roles[assignment[i]];
}
const fmt=(n:number)=>String(n).padStart(2,'0');
export const isoDate=(year:number,month:number,day:number)=>year+'-'+fmt(month)+'-'+fmt(day);
const dateBefore=(a:string,b:string)=>a<=b?a:b;
export function backgroundName(i:number){const first=['Alice','Arthur','Beatrice','Colin','Diana','Edward','Fiona','Graham','Helen','Ian','Julia','Keith','Laura','Martin','Nora','Oscar','Paula','Robert','Sylvia','Thomas'];const last=['Abbott','Barker','Clarke','Doyle','Ellis','Ford','Grant','Hart','Irving','Jones','Kent','Lewis','Moss','Nash','Orton','Price','Reed','Scott','Turner','Vale','West','Young'];return first[i%first.length]+' '+last[(Math.floor(i/first.length)+i*3)%last.length];}
export function backgroundAddress(i:number){const streets=['Alder Road','Cedar Close','Mill Terrace','Church Lane','Railway Row','Brook Lane','Station Road','Meadow End','Park Avenue','Bridge Street','Wren Street','Oak Terrace'];return (3+(i*7)%89)+' '+streets[i%streets.length];}
export function birthForAge(age:number,asOf:string,i:number){const [year,month,day]=asOf.split('-').map(Number);const m=1+(i*7)%12,d=1+(i*11)%27;return fmt(d)+'.'+fmt(m)+'.'+(year-age-(m>month||m===month&&d>day?1:0));}
export function ageOn(birth:string,date:string){const [d,m,y]=birth.split('.').map(Number),[year,month,day]=date.split('-').map(Number);return year-y-(month<m||month===m&&day<d?1:0);}
export function profileForBackground(i:number,age:number):{details:ProfileDetails;occupation:Localized;status:Localized;history:Localized;sector:string;birth:string}{
 const w=backgroundWork(i,age),death=deceased[i],life:LifeStatus=death?'deceased':unknown.has(i)?'unverified':'recorded';
 const updated=death?dateBefore(isoDate(Number(death.date.slice(0,4))+1,2,12),'2004-10-08'):isoDate(2003+i%2,1+(i*7)%9,1+(i*11)%26);
 const historicalContact=death?isoDate(Number(death.date.slice(0,4))-1,4+i%4,1+i%24):updated;
 const lastContact=dateBefore(isoDate(2002+i%3,1+(i*5)%9,1+(i*3)%25),historicalContact);
 const source=death?L('Standesamt / Altakte','Civil registry / historical file'):wanted.has(i)?L('Fahndungsakte / Meldeauskunft','Wanted file / registration inquiry'):i%3===0?L('Polizeiliche Vorgangsakte','Police incident record'):i%3===1?L('Meldeauskunft','Civil registration extract'):L('Verkehrs- und Adressregister','Traffic and address register');
 const limited=w.means==='limited',affluent=w.means==='affluent',hasContact=!death&&!unknown.has(i);
 const housing=limited?i%3===0?L('Untermiete','Lodger'):L('Mietwohnung','Rented flat'):affluent?L('Eigenheim','Owner-occupied house'):i%4===0?L('Eigenheim','Owner-occupied house'):L('Mietwohnung','Rented accommodation');
 const marital=age<30?i%3===0?L('Verheiratet','Married'):L('Ledig','Single'):i%7===0?L('Geschieden','Divorced'):i%9===0&&age>50?L('Verwitwet','Widowed'):i%4===0?L('Ledig','Single'):L('Verheiratet','Married');
 const notes=death?L('Kontaktangaben und frühere Beschäftigung nur historisch gültig.','Contact details and former employment are historical only.'):unknown.has(i)?L('Letzte Anschrift nicht erneut bestätigt; keine aktuelle Erreichbarkeit belegt.','Last address not reverified; current whereabouts unconfirmed.'):i%8===0?L('Telefonische Auskunft nur nach Identitätsabgleich.','Telephone information requires identity verification.'):undefined;
 const details:ProfileDetails={life,updated,source,employment:death?L('Ehemalige Beschäftigung','Former employment'):w.employment,means:death||i%4===1?undefined:w.means,employer:w.company,workplace:w.site,phone:hasContact&&i%4!==1?'555-01'+fmt(i):undefined,email:hasContact&&i%3!==1&&['it','insurance','accounting','engineering','trader','property','school','electrical'].includes(w.sector)?backgroundName(i).toLowerCase().replace(' ','.')+'@mail.example':undefined,formerAddress:i%3===0?backgroundAddress((i+31)%90):undefined,housing:i%4!==2?housing:undefined,marital:i%5!==2?marital:undefined,dependants:!death&&age<58&&i%5!==3&&marital[1]==='Married'?i%3:undefined,licence:death?L('Mit Todesmeldung ungültig','Invalidated on death notification'):wanted.has(i)&&i%2===1?undefined:i%8===3?L('Keine Fahrerlaubnis vermerkt','No driving licence recorded'):i%5===1?undefined:L('Klasse B','Class B'),lastContact:i%4===2&&!death?undefined:lastContact,notes,deathDate:death?.date,deathCause:death?.cause,photoDate:dateBefore(isoDate(2000+i%3,1+i%9,8),death?.date??'2004-10-08')};
 const status=death?L('Verstorben '+death.date.slice(0,4),'Deceased '+death.date.slice(0,4)):wanted.has(i)?L('Gesucht','Wanted'):unknown.has(i)?L('Aufenthalt ungeklärt','Whereabouts unconfirmed'):prior.has(i)?L('Ermittlungsakte vorhanden','Investigation file on record'):L('Registriert','Registered');
 const history=death?L('Altakte aufbewahrt; Todesmeldung vom '+death.date+'. Keine aktuellen Fahndungsmaßnahmen.','Historical file retained; death notification '+death.date+'. No active wanted notice.'):wanted.has(i)?(i===21||i===75?L('Offenes Verfahren wegen unerlaubten Betäubungsmittelhandels; keine Verurteilung in dieser Sache.','Open drug supply proceedings; no conviction in this matter.'):L('Offenes Vermögensdelikt; aktuelle Anschrift ungeklärt.','Open property offence; current address unconfirmed.')):prior.has(i)?(i%2===0?L('2002: Ladendiebstahl; Verfahren abgeschlossen, Geldstrafe vermerkt.','2002: shoplifting; proceedings concluded, fine recorded.'):L((i===3?'2002':'2003')+': Streit mit Anzeige wegen Körperverletzung; Verfahrensausgang nicht übermittelt.',(i===3?'2002':'2003')+': dispute with assault complaint; disposition not supplied.')):historyEntries[(i*7+Math.floor(i/5))%historyEntries.length];
 return {details,occupation:w.job,status,history,sector:w.sector,birth:birthForAge(age,death?.date??'2004-10-08',i)};
}
const principalBase:ProfileDetails={life:'recorded',updated:'2004-09-14',source:L('Meldeauskunft / Vorgangsakte','Registration extract / incident file'),employment:employed};
export const principalDetails:Record<string,ProfileDetails>={
 'P-1028':{...principalBase,updated:'2004-07-12',means:'comfortable',employment:self,employer:'Mulligan Computer Repairs',workplace:'36 Fern Road',phone:'555-0190',email:'r.mulligan@westnet.example',housing:L('Mietwohnung mit Werkraum','Rented flat with workshop'),marital:L('Ledig','Single'),licence:L('Klasse B','Class B'),lastContact:'2004-07-12',photoDate:'2003-06-11'},
 'P-1053':{...principalBase,updated:'2004-08-16',means:'ordinary',employer:'Northbridge Mutual',workplace:'14 Market Street',phone:'555-0191',housing:L('Mietwohnung','Rented flat'),marital:L('Ledig','Single'),licence:L('Klasse B','Class B'),photoDate:'2003-11-20'},
 'P-1074':{...principalBase,updated:'2004-06-28',means:'ordinary',employer:'Hale & Rowe Distribution',workplace:'21 Forge Lane',phone:'555-0192',formerAddress:'9 Brook Lane',housing:L('Mietwohnung','Rented flat'),licence:L('Klasse B','Class B'),photoDate:'2002-03-10'},
 'P-1036':{...principalBase,updated:'2003-11-21',means:'limited',employment:part,employer:'Cooper Food Stores',workplace:'9 Market Street',housing:L('Mietwohnung','Rented flat'),licence:L('Klasse B','Class B'),lastContact:'2003-11-21',photoDate:'2002-08-17'},
 'P-1039':{...principalBase,means:'ordinary',employer:'West County Computer Services',workplace:'32 Station Road',phone:'555-0193',email:'d.mercer@westnet.example',marital:L('Verheiratet','Married'),licence:L('Klasse B','Class B'),photoDate:'2004-01-03'},
 'P-1061':{...principalBase,life:'unverified',updated:'2004-09-30',means:'limited',employment:unemployed,housing:L('Untermiete','Lodger'),formerAddress:'11 Quarry Road',notes:L('Anschrift bei letzter Prüfung nicht bestätigt.','Address not confirmed at last check.'),licence:L('Klasse B','Class B'),photoDate:'2003-09-21'},
 'P-1019':{...principalBase,life:'deceased',updated:'2001-11-19',employment:L('Ehemalige Studentin','Former student'),deathDate:'2001-06-14',deathCause:L('Suizid (Altakte)','Suicide (historical file)'),source:L('Standesamt / Altakte','Civil registry / historical file'),lastContact:'2001-06-02',licence:L('Mit Todesmeldung ungültig','Invalidated on death notification'),photoDate:'2001-02-19',notes:L('Historische Meldeadresse; keine aktuellen Kontaktdaten.','Historical registered address; no current contact details.')},
 'P-1047':{...principalBase,means:'ordinary',employer:'Firth Engineering',workplace:'44 Mill Terrace',phone:'555-0194',licence:L('Klasse B','Class B'),photoDate:'2003-07-11'},
 'P-1082':{...principalBase,means:'ordinary',employment:part,employer:'County Library',workplace:'7 Church Lane',marital:L('Ledig','Single'),licence:L('Klasse B','Class B'),photoDate:'2004-03-06'},
 'P-1012':{...principalBase,means:'comfortable',employer:'West County Computer Services',workplace:'32 Station Road',email:'m.rhodes@westnet.example',housing:L('Eigenheim','Owner-occupied house'),licence:L('Klasse B','Class B'),photoDate:'2004-02-03'}
};
export const meansLabel:Record<Means,Localized>={limited:L('Begrenzte Mittel (Aktenhinweis)','Limited means (file note)'),ordinary:L('Regelmäßiges Einkommen vermerkt','Regular income recorded'),comfortable:L('Gesicherte wirtschaftliche Verhältnisse','Stable financial circumstances'),affluent:L('Vermögen / Geschäftsbesitz vermerkt','Assets / business ownership recorded')};
export const lifeLabel:Record<LifeStatus,Localized>={recorded:L('Keine Todesmeldung','No death notice'),deceased:L('Verstorben','Deceased'),unverified:L('Aufenthalt ungeklärt','Whereabouts unconfirmed')};
export const extraFields:readonly {key:keyof ProfileDetails;label:Localized;group:'contact'|'employment'|'family'|'record'}[]=[
 {key:'phone',label:L('Telefon','Telephone'),group:'contact'},{key:'email',label:L('E-Mail','Email'),group:'contact'},{key:'formerAddress',label:L('Frühere Anschrift','Previous address'),group:'contact'},{key:'lastContact',label:L('Letzter bestätigter Kontakt','Last verified contact'),group:'contact'},
 {key:'employment',label:L('Beschäftigungsstatus','Employment status'),group:'employment'},{key:'employer',label:L('Arbeitgeber / Betrieb','Employer / business'),group:'employment'},{key:'workplace',label:L('Arbeitsanschrift','Work address'),group:'employment'},{key:'means',label:L('Wirtschaftliche Verhältnisse','Financial circumstances'),group:'employment'},{key:'licence',label:L('Fahrerlaubnis','Driving licence'),group:'employment'},
 {key:'housing',label:L('Wohnverhältnis','Housing'),group:'family'},{key:'marital',label:L('Familienstand','Marital status'),group:'family'},{key:'dependants',label:L('Unterhaltsberechtigte','Dependants'),group:'family'},
 {key:'life',label:L('Lebensstatus','Life status'),group:'record'},{key:'deathDate',label:L('Sterbedatum','Date of death'),group:'record'},{key:'deathCause',label:L('Todesursache (Aktenangabe)','Cause of death (recorded)'),group:'record'},{key:'updated',label:L('Letzte Aktenaktualisierung','Last record update'),group:'record'},{key:'source',label:L('Datenquelle','Record source'),group:'record'},{key:'photoDate',label:L('Aufnahmedatum des Fotos','Photo date'),group:'record'},{key:'notes',label:L('Vermerk','Record note'),group:'record'}
];
export function detailValue(d:ProfileDetails,key:keyof ProfileDetails):Localized|undefined{
 const v=d[key];if(v===undefined)return undefined;if(key==='means')return meansLabel[v as Means];if(key==='life')return lifeLabel[v as LifeStatus];if(Array.isArray(v))return v as Localized;return L(String(v),String(v));
}
const caseSpecs:readonly [number,number,number,Localized,Localized,Localized][]=[
 [0,2001,110,L('Fundsache','Found property'),L('Archiviert','Archived'),L('Gefundenes Dokument bei der Dienststelle abgegeben. Keine Beschuldigung.','Found document handed to station. No allegation.')],
 [3,2002,224,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Anzeige nach einem Streit aufgenommen; Verfahrensausgang nicht übermittelt.','Complaint recorded after a dispute; disposition not supplied.')],
 [7,2003,819,L('Vermögensdelikt','Property offence'),L('Offen','Open'),L('Anschrift konnte bei der letzten Prüfung nicht bestätigt werden.','Address could not be confirmed at last review.')],
 [10,2002,416,L('Ladendiebstahl','Shoplifting'),L('Abgeschlossen','Closed'),L('Geldstrafe vermerkt; keine aktuelle Fahndung.','Fine recorded; no active wanted notice.')],
 [12,2003,514,L('Zivilstreit','Civil dispute'),L('Archiviert','Archived'),L('Beschwerde über Dienstleistung an Zivilstelle verwiesen.','Service complaint referred to civil authority.')],
 [17,2003,722,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Aussagen zum Streit aufgenommen. Kein Urteil in der Kopie.','Statements about dispute taken. No judgment in copy.')],
 [19,2002,1209,L('Verkehrsunfall','Traffic collision'),L('Abgeschlossen','Closed'),L('Todesmeldung und Unfallakte abgeglichen; kein aktuelles Verfahren.','Death notice matched to collision record; no active proceeding.')],
 [21,2004,221,L('Betäubungsmittelverfahren','Drug offence proceedings'),L('Offen','Open'),L('Beschuldigtenanschrift nicht aktuell bestätigt.','Accused person’s address not currently verified.')],
 [24,2002,619,L('Ladendiebstahl','Shoplifting'),L('Abgeschlossen','Closed'),L('Geldstrafe abgeschlossen; keine Fahndung.','Fine settled; no wanted notice.')],
 [28,2000,815,L('Warenreklamation','Goods complaint'),L('Archiviert','Archived'),L('Rückzahlung über Verkäufer dokumentiert.','Refund documented through seller.')],
 [31,2003,611,L('Verkehrssache','Traffic matter'),L('Abgeschlossen','Closed'),L('Halterauskunft im abgeschlossenen Vorgang.','Ownership inquiry in closed matter.')],
 [35,2003,510,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Ergänzende Entscheidung nicht in der Übertragung enthalten.','Supplementary decision not included in transferred file.')],
 [43,2003,917,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Anzeige aufgenommen; Ausgang nicht übermittelt.','Complaint recorded; disposition not supplied.')],
 [46,2004,929,L('Todesmeldung','Death notification'),L('Archiviert','Archived'),L('Standesamtliche Meldung übernommen. Keine Ursache im Registerauszug.','Civil registry notice imported. No cause in extract.')],
 [53,2004,408,L('Vermögensdelikt','Property offence'),L('Offen','Open'),L('Ermittlungsakte offen; Aufenthaltsort nicht bestätigt.','Investigation remains open; whereabouts unconfirmed.')],
 [57,2003,329,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Befragung protokolliert, kein Urteil in Kopie.','Interview recorded; no judgment in copy.')],
 [63,2003,625,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Ausgang des Verfahrens nicht übermittelt.','Disposition not supplied.')],
 [71,2003,313,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Streit dokumentiert; weitere Entscheidung fehlt.','Dispute documented; further decision absent.')],
 [75,2004,615,L('Betäubungsmittelverfahren','Drug offence proceedings'),L('Offen','Open'),L('Verfahren offen. Keine Verurteilung in dieser Sache.','Proceedings open. No conviction in this matter.')],
 [77,2003,1011,L('Todesmeldung','Death notification'),L('Archiviert','Archived'),L('Meldeakte historisch abgelegt.','Registration file archived as historical.')],
 [83,2003,823,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Frühere Anzeige; Aufenthalt aktuell ungeklärt.','Earlier complaint; current whereabouts unconfirmed.')],
 [87,2003,307,L('Körperverletzung','Assault complaint'),L('Ausgang unbekannt','Disposition unknown'),L('Verfahrensausgang nicht übermittelt.','Disposition not supplied.')]
];
export const supplementalCases:readonly HistoricalCase[]=caseSpecs.map(([i,year,seq,category,status,summary])=>({id:'CR-'+year+'-R'+String(seq).padStart(4,'0'),date:isoDate(year,Math.floor(seq/100),seq%100).split('-').reverse().join('.'),subject:backgroundName(i),alias:'—',category,status,summary}));
