import {documents as investigationDocuments} from './investigationDocuments';
import type {Localized} from './hotlineContent';
export type EvidenceKind='audio'|'image'|'plan';
export type EvidenceFile={id:string;caseId:string;name:string;kind:EvidenceKind;capture:string;description:Localized;source:'investigation-scan'|'gate'|'knock-a'|'knock-b'|'saw'|'reflection-a'|'reflection-b'|'door-a'|'door-b'|'plan'|'temperature-log'|'timer-display'|'timer-manual'|'radio-a'|'radio-b'|'hotel-notice'|'hotel-ledger'};
export const evidenceFiles:readonly EvidenceFile[]=[...investigationDocuments.map((d):EvidenceFile=>({id:d.id,caseId:d.mailId,name:d.name,kind:d.audio?'audio':'image',capture:({'H05-28':'18.05.2001','H05-29':'02.06.2001','H05-30':'19.11.2001','H05-31':'05.2001','H05-33':'03.10.2004','H05-41':'12.09.2004','H05-42':'18.09.2004','H05-43':'17.09.2004 · 03:17','H05-44':'20.09.2004','H05-45':'03.10.2004','H05-46':'06.10.2004','H05-65':'11.03.2003'} as Record<string,string>)[d.id]??'08.10.2004',description:d.title,source:'investigation-scan'})),
 {id:'016-a',caseId:'016',name:'REC_016.ogg',kind:'audio',capture:'06.10.2004 · 22:26',description:['Aufnahme am Hintereingang.','Recording by the rear entrance.'],source:'gate'},
 {id:'018-a',caseId:'018',name:'REC_018_A.wav',kind:'audio',capture:'05.10.2004 · 23:11',description:['Erste Aufnahme, ohne Kontaktversuch.','First recording, without contact attempt.'],source:'knock-a'},
 {id:'018-b',caseId:'018',name:'REC_018_B.wav',kind:'audio',capture:'05.10.2004 · 23:14',description:['Der einzelne Schlag zu Beginn stammt von der Anruferin.','The single knock at the start is from the caller.'],source:'knock-b'},
 {id:'019-a',caseId:'019',name:'REC_019.ogg',kind:'audio',capture:'06.10.2004 · 21:55',description:['Aufnahme an der Schlafzimmerwand.','Recording against the bedroom wall.'],source:'saw'},
 {id:'020-a',caseId:'020',name:'IMG_020_A.jpg',kind:'image',capture:'06.10.2004 · 20:10',description:['Lagerraum, Gesamtaufnahme. Auffälliger heller Bereich oberhalb der Regale.','Storage room, full frame. Bright area above the shelves.'],source:'reflection-a'},
 {id:'020-b',caseId:'020',name:'IMG_020_B.jpg',kind:'image',capture:'06.10.2004 · 20:10',description:['Detailausschnitt derselben Aufnahme: Deckenbeleuchtung und oberer Regalbereich.','Detail crop of the same photograph: ceiling lights and upper shelving.'],source:'reflection-b'},
 {id:'023-a',caseId:'023',name:'IMG_023_A.bmp',kind:'image',capture:'06.10.2004 · 19:33',description:['Kontrollaufnahme des Korridors. Aufnahme vom markierten Kamerastandpunkt.','Corridor inspection photograph. Taken from the marked camera position.'],source:'door-a'},
 {id:'023-b',caseId:'023',name:'IMG_023_B.bmp',kind:'image',capture:'06.10.2004 · 19:33',description:['Detailausschnitt der linken Wand aus derselben Kontrollaufnahme.','Detail crop of the left wall from the same inspection photograph.'],source:'door-b'},
 {id:'023-p',caseId:'023',name:'PLAN_023.bmp',kind:'plan',capture:'12.08.1999 · 09:00',description:['Freigegebener Bestandsplan von 1999. Kamerastandpunkt und betroffene Wand W-01 markiert.','Approved 1999 floor plan. Camera position and affected wall W-01 marked.'],source:'plan'},
 {id:'024-a',caseId:'024',name:'REC_016.ogg',kind:'audio',capture:'06.10.2004 · 22:26',description:['Erneut übermittelte Aufnahme aus Fall 016.','Resubmitted recording from case 016.'],source:'gate'},
 {id:'026-a',caseId:'026',name:'IMG_020_A.jpg',kind:'image',capture:'06.10.2004 · 20:10',description:['Erneut übermittelte Gesamtaufnahme aus Fall 020.','Resubmitted full frame from case 020.'],source:'reflection-a'},
 {id:'026-b',caseId:'026',name:'IMG_020_B.jpg',kind:'image',capture:'06.10.2004 · 20:10',description:['Erneut übermittelter Ausschnitt aus Fall 020.','Resubmitted detail crop from case 020.'],source:'reflection-b'},
 {id:'032-a',caseId:'032',name:'IMG_023_A.bmp',kind:'image',capture:'06.10.2004 · 19:33',description:['Unveränderte Kontrollaufnahme aus Fall 023.','Unchanged inspection photograph from case 023.'],source:'door-a'},
 {id:'032-p',caseId:'032',name:'PLAN_023.bmp',kind:'plan',capture:'12.08.1999 · 09:00',description:['Freigegebener Bestandsplan aus Fall 023.','Approved floor plan from case 023.'],source:'plan'},
 {id:'034-a',caseId:'034',name:'TEMP_LOG_0710.bmp',kind:'image',capture:'07.10.2004 · 22:54',description:['Scan des Hausbuchs mit Temperaturmessungen und protokollierten Geräuschen.','Scanned maintenance log with temperature readings and recorded noises.'],source:'temperature-log'},
 {id:'035-a',caseId:'035',name:'VCR_TIMER.bmp',kind:'image',capture:'07.10.2004 · 21:14',description:['Fax des Bedienfelds im Timer-Menü.','Fax of the control panel in timer mode.'],source:'timer-display'},
 {id:'035-b',caseId:'035',name:'VCR_MANUAL.bmp',kind:'image',capture:'07.10.2004 · 21:15',description:['Fax der relevanten Bedienungsanleitung.','Fax of the relevant instruction manual.'],source:'timer-manual'},
 {id:'037-a',caseId:'037',name:'MONITOR_A.wav',kind:'audio',capture:'07.10.2004 · 22:01',description:['Aufnahme bei eingestelltem Empfangskanal A.','Recording with receiver channel A selected.'],source:'radio-a'},
 {id:'037-b',caseId:'037',name:'MONITOR_B.wav',kind:'audio',capture:'07.10.2004 · 22:02',description:['Vergleichsaufnahme bei eingestelltem Empfangskanal B.','Comparison recording with receiver channel B selected.'],source:'radio-b'},
 {id:'038-a',caseId:'038',name:'HOTEL_NOTICE.bmp',kind:'image',capture:'07.10.2004 · 23:21',description:['Übermittelte Renovierungsankündigung. Zeitpunkt des Eingangs, nicht der Erstellung.','Submitted renovation notice. Timestamp is receipt time, not creation time.'],source:'hotel-notice'},
 {id:'038-b',caseId:'038',name:'HOTEL_LEDGER.bmp',kind:'image',capture:'07.10.2004 · 23:21',description:['Übermittelter Tagesabschluss der Rezeption.','Submitted reception closing statement.'],source:'hotel-ledger'},
];
export function caseEvidence(caseId:string|undefined){return evidenceFiles.filter(e=>e.caseId===caseId);}
export function canAccessEvidence(file:EvidenceFile,received:readonly string[]){return received.includes(file.caseId);}
export const INSTALLER_NAME='ASTER_Evidence_1_0.exe';
export const INSTALLER_MAIL_ID='evidence-setup-03';
export const DOWNLOAD_MS=4800,INSTALL_MS=6200;
export type SetupStage='locked'|'available'|'downloading'|'downloaded'|'welcome'|'license'|'directory'|'installing'|'complete'|'installed';
export const setupStages:readonly SetupStage[]=['locked','available','downloading','downloaded','welcome','license','directory','installing','complete','installed'];
export type SetupState={stage:SetupStage;dueAt:number|null};
export const initialSetup=():SetupState=>({stage:'locked',dueAt:null});
export type SetupCommand='download'|'run'|'next'|'acceptLicense'|'back'|'cancel'|'install'|'finish';
export function updateSetup(s:SetupState,command:SetupCommand,now:number):SetupState{
 const to=(stage:SetupStage,dueAt:number|null=null)=>({stage,dueAt});
 switch(command){
 case 'download':return s.stage==='available'?to('downloading',now+DOWNLOAD_MS):s;
 case 'run':return s.stage==='downloaded'?to('welcome'):s;
 case 'next':return s.stage==='welcome'?to('license'):s;
 case 'acceptLicense':return s.stage==='license'?to('directory'):s;
 case 'back':return s.stage==='license'?to('welcome'):s.stage==='directory'?to('license'):s;
 case 'cancel':return s.stage==='downloading'?to('available'):['welcome','license','directory','installing'].includes(s.stage)?to('downloaded'):s;
 case 'install':return s.stage==='directory'?to('installing',now+INSTALL_MS):s;
 case 'finish':return s.stage==='complete'?to('installed'):s;
 }
}
export function tickSetup(s:SetupState,now:number):SetupState{
 if(s.dueAt===null||now<s.dueAt)return s;
 return {stage:s.stage==='downloading'?'downloaded':s.stage==='installing'?'complete':s.stage,dueAt:null};
}
