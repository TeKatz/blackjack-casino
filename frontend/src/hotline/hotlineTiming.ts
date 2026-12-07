export const appDelays={phone:1050,catalog:1450,cases:900,mail:1250,notes:240,calculator:180,paint:650,news:1120,trash:320,setup:420,evidence:1580,archiveSetup:440,archive:1720,investigation:1850,persons:1930,vehicles:2010} as const;
export type TimedApp=keyof typeof appDelays;
export function showsLaunchBar(id:TimedApp){return id!=='calculator'&&id!=='trash'&&id!=='notes'&&id!=='paint'&&id!=='setup'&&id!=='archiveSetup';}
export function appLaunchDelay(id:TimedApp):number{return appDelays[id];}
const text={
 phone:['Telefonmodul verbinden…','Connecting telephone module…'],
 catalog:['Index der Vorfalldatenbank laden…','Loading incident database index…'],
 cases:['Fallakten werden eingelesen…','Reading case records…'],
 mail:['Verbindung zum internen Postserver…','Connecting to internal mail server…'],
 notes:['Notizblock wird gestartet…','Starting notepad…'],
 calculator:['Rechner wird gestartet…','Starting calculator…'],
 paint:['Zeichenwerkzeuge laden…','Loading drawing tools…'],
 news:['Lokale Nachrichten laden…','Loading local news…'],
 trash:['Papierkorb wird eingelesen…','Reading recycle bin…'],
 setup:['Installationsprogramm wird geöffnet…','Opening setup…'],
 evidence:['Beweismittelverzeichnis laden…','Loading evidence registry…'],
 archiveSetup:['Installationsprogramm wird geöffnet…','Opening setup…'],
 persons:['Personenregister verbinden…','Connecting criminal records…'],
 vehicles:['Fahrzeugregister verbinden…','Connecting vehicle records…'],
 investigation:['Ermittlungsarbeitsplatz laden…','Loading investigation workspace…'],
 archive:['Historischen Aktenindex laden…','Loading historical record index…'],
} as const;
export function appLaunchText(id:TimedApp,language:'de'|'en'){return text[id][language==='de'?0:1];}
export const BOOT_DURATION=4600;
export const bootStages=[
 {at:0,progress:5,de:'Systemprüfung…',en:'Checking system…'},
 {at:620,progress:19,de:'ASTER Workstation 2004 wird gestartet…',en:'Starting ASTER Workstation 2004…'},
 {at:1420,progress:41,de:'Benutzerprofil und Einstellungen laden…',en:'Loading user profile and settings…'},
 {at:2440,progress:65,de:'Verbindung mit ASTER Intranet herstellen…',en:'Connecting to ASTER intranet…'},
 {at:3460,progress:88,de:'Desktop und Anwendungen vorbereiten…',en:'Preparing desktop and applications…'},
 {at:4230,progress:100,de:'Arbeitsplatz bereit.',en:'Workstation ready.'},
] as const;
export function bootStageAt(elapsed:number){return [...bootStages].reverse().find(s=>elapsed>=s.at)??bootStages[0];}
