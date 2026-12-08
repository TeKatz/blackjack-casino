import {moveBoardCard,toggleBoardLink,setImageMark} from './investigationLayout';
import type {ImageMark} from './investigationLayout';
import {recordObservation} from './investigationObservations';
import type {Observation} from './investigationObservations';
import {initialInvestigation,connectInvestigator,answerInvestigator,investigatorCaller,INVESTIGATOR_ID,investigationMails,clues,changeBoard,submitInvestigation,boardSubmissionAllowed,finishInvestigation,investigationLegacy} from './hotlineInvestigation';
import type {InvestigationState} from './hotlineInvestigation';
import {initialFour,shiftFourCases,allShiftFourCases,shiftFourCaseSlot,shiftFourCaller,shiftFourBriefing,shiftFourClosing,shiftFourScore,shiftFourLines,callerChecks,SHIFT_FOUR_BRIEFING_ID,ARCHIVE_MAIL_ID,SECRET_NUMBER,SECRET_ID,SECRET_CONNECT_MS,SECRET_END_MS,TRACE_MS,secretScript,isSecretCall} from './hotlineShiftFour';
import type {ShiftFourState} from './hotlineShiftFour';
import {shiftThreeCases} from './hotlineShiftThree';
import {caseEvidence,initialSetup,updateSetup,tickSetup,INSTALLER_MAIL_ID} from './hotlineEvidence';
import type {SetupState,SetupCommand} from './hotlineEvidence';
import {shiftTwoCases} from './hotlineShiftTwo';
import {briefing,cases,getCase,getIncident} from './hotlineContent';
import {FINAL_CALL_ID,CLOSING_CALL_ID,FINAL_DURATION,FINAL_LINE_OFFSETS,CLOSING_DELAY,finalCaller,closingCaller,closingLines,routineScore,shiftTwoScore,shiftTwoClosingLines,shiftTwoSupport,SHIFT_TWO_MAIL_DELAY,SHIFT_THREE_BRIEFING_ID,shiftThreeCaller,shiftThreeBriefing,shiftThreeScore,shiftThreeClosingLines} from './hotlineDay';
 // The workstation session owns the story, independently of individual app windows.
export const EMPLOYEE_NAME='Alex Morgan';
export const HOTLINE_PASSWORD='ASTER-4821';
export const SUPERVISOR_NUMBER='204';
export const AUTH_LOAD_MS=850;
export const SUPERVISOR_MAIL_DELAY=10000;
export const CALL_CONNECT_MS=1800;
export type Folder='inbox'|'archive'|'trash';
export type Mail={id:string;from:string;date:string;de:string;en:string;bodyDe:string;bodyEn:string};
export type IncomingCall={id:string;number:string;caller:string};
export type Call={direction:'outgoing'|'incoming';number:string;caller:string;status:'dialing'|'connected'|'unavailable';startedAt:number;id?:string};
export const FIRST_CALL_DELAY=5000;
export const NEXT_CALL_DELAY=8000;
export const THANK_YOU_DELAY=650;
export const GOODBYE_DELAY=3000;
export const MAIL_REPORT_DELAY=35000;
export const NEWS_REPORT_DELAY=55000;
export type CaseRecord={investigation?:{address?:string;asked:string[]};transcript?:import('./hotlineContent').Localized[];id:string;diagnosis:string;closedAt:number;reportAt:number;reported:boolean};
export type PendingDiagnosis={caseId:string;id:string;submittedAt:number;thanked:boolean};
export type StoryState={hollanderLegacy?:import('./hotlineInvestigation').HollanderLegacy;investigation:InvestigationState;four:ShiftFourState;setup:SetupState;briefingAt:number|null;receivedEvidence:string[];reviewedEvidence:string[];mysteryAt:number|null;mysteryMail:boolean;pendingDiagnosis:PendingDiagnosis|null;day:1|2|3|4|5;clearance:1|2|3;shiftEnded:boolean;finalLost:boolean;closingAt:number|null;paintWarning:boolean;paintWarningDay?:1|2|3|4|5;orientationDone:boolean;dialogStep:number;selectingCase:string|null;nextCaseAt:number|null;nextCaseIndex:number;records:CaseRecord[];loginAt:number|null;supervisorMail:boolean;supervisorReached:boolean;read:string[];locations:Record<string,Folder>;incoming:IncomingCall[];call:Call|null};
export const initialStory=():StoryState=>({investigation:initialInvestigation(),four:initialFour(),setup:initialSetup(),briefingAt:null,receivedEvidence:[],reviewedEvidence:[],mysteryAt:null,mysteryMail:false,pendingDiagnosis:null,day:1,clearance:1,shiftEnded:false,finalLost:false,closingAt:null,paintWarning:false,orientationDone:false,dialogStep:0,selectingCase:null,nextCaseAt:null,nextCaseIndex:0,records:[],loginAt:null,supervisorMail:false,supervisorReached:false,read:[],locations:{},incoming:[],call:null});
export const initialMail:readonly Mail[]=[
 {id:'welcome',from:'Personnel <hr@aster.internal>',date:'04.10.2004 · 18:04',de:'Willkommen bei ASTER',en:'Welcome to ASTER',
 bodyDe:'Guten Abend, '+EMPLOYEE_NAME+',\n\nwillkommen bei ASTER Response Services. Ihr Arbeitsplatz ist eingerichtet. Als Erstes müssen Sie sich in der ASTER Hotline anmelden. Ihre persönlichen Zugangsdaten finden Sie in der separaten Nachricht des IT-Service.\n\nBitte warten Sie nach der Anmeldung auf weitere Anweisungen.\n\nWir wünschen Ihnen eine ruhige erste Nachtschicht.\nPersonalabteilung',
 bodyEn:'Good evening, '+EMPLOYEE_NAME+',\n\nwelcome to ASTER Response Services. Your workstation is ready. First, sign in to ASTER Hotline. Your individual credentials are in a separate message from IT Service.\n\nPlease await further instructions after signing in.\n\nWe wish you a quiet first night shift.\nPersonnel department'},
 {id:'it',from:'IT Service <support@aster.internal>',date:'04.10.2004 · 19:21',de:'Ihre Zugangsdaten – ASTER Hotline',en:'Your credentials – ASTER Hotline',
 bodyDe:'Ihr persönlicher Hotline-Zugang wurde eingerichtet.\n\nBenutzer: '+EMPLOYEE_NAME+'\nPasswort: '+HOTLINE_PASSWORD+'\n\nÖffnen Sie die Hotline-Anwendung auf Ihrem Desktop. Ihr Benutzername ist bereits hinterlegt. Geben Sie das zugewiesene Passwort ein und warten Sie, bis die Verbindung hergestellt wurde.\n\nDiese Zugangsdaten gelten ausschließlich für das interne Hotline-System.\nIT-Service',
 bodyEn:'Your personal hotline account has been created.\n\nUser: '+EMPLOYEE_NAME+'\nPassword: '+HOTLINE_PASSWORD+'\n\nOpen the Hotline application on your desktop. Your username is already filled in. Enter your assigned password and wait for the connection to be established.\n\nThese credentials are for the internal hotline system only.\nIT Service'},
 {id:'shift',from:'Shift Control <dispatch@aster.internal>',date:'04.10.2004 · 22:36',de:'Hinweise zur Nachtschicht',en:'Night shift briefing',
 bodyDe:'Bitte dokumentieren Sie alle eingehenden Meldungen sachlich und vollständig. Nicht jeder ungewöhnliche Vorfall erfordert einen Einsatz. Verlassen Sie sich auf die freigegebenen internen Unterlagen.\n\nDie Kundentelefonleitung bleibt bis zum Abschluss der Einweisung geschlossen.\nSchichtleitung',
 bodyEn:'Please document incoming reports objectively and completely. Not every unusual incident requires a response team. Refer to the approved internal records.\n\nThe customer line remains closed until orientation is complete.\nShift Control'},
];
export const supervisorMail:Mail={id:'supervisor',from:'Night Supervisor <supervisor@aster.internal>',date:'04.10.2004 · 23:48',de:'Einweisung – bitte melden',en:'Orientation – please call me',
 bodyDe:'Guten Abend, '+EMPLOYEE_NAME+',\n\nIhr Zugang zur Telefonzentrale wurde soeben bestätigt. Bevor Sie Ihre ersten Kundenanrufe entgegennehmen, möchte ich Sie persönlich einweisen.\n\nÖffnen Sie ASTER Hotline, geben Sie die interne Durchwahl '+SUPERVISOR_NUMBER+' auf dem Wählfeld ein und drücken Sie Anrufen.\n\nIch warte auf Ihren Anruf.\nIhre Nachtschichtleitung',
 bodyEn:'Good evening, '+EMPLOYEE_NAME+',\n\nYour call center access has just been confirmed. Before you handle your first customer calls, I would like to brief you personally.\n\nOpen ASTER Hotline, enter internal extension '+SUPERVISOR_NUMBER+' on the dial pad, and press Call.\n\nI will be waiting for your call.\nNight Supervisor'};
export function reportMails(s:StoryState):Mail[]{
 return s.records.flatMap(record=>{
  const c=getCase(record.id);if(!record.reported||!c||c.channel!=='mail')return [];
  const outcome=record.diagnosis===c.answer?c.good:c.bad;
  return [{id:'report-'+record.id,from:'Night Supervisor <supervisor@aster.internal>',date:(allShiftFourCases.some(item=>item.id===record.id)?'08.10.2004':shiftThreeCases.some(item=>item.id===record.id)?'07.10.2004':shiftTwoCases.some(item=>item.id===record.id)?'06.10.2004':'05.10.2004')+' · 00:'+String((allShiftFourCases.some(item=>item.id===record.id)?shiftFourCaseSlot(record.id)+1:shiftThreeCases.some(item=>item.id===record.id)?Number(record.id)-15:Number(record.id))*3%60).padStart(2,'0'),de:'Rückmeldung – '+c.address,en:'Follow-up – '+c.address,bodyDe:'Morgan,\n\n'+outcome[0]+'\n\nSchichtleitung',bodyEn:'Morgan,\n\n'+outcome[1]+'\n\nNight Supervisor'}];
 });
}
const clearanceMail:Mail={id:'clearance-02',from:'Internal Administration <admin@aster.internal>',date:'05.10.2004 · 22:41',de:'Änderung Ihrer Sicherheitsfreigabe',en:'Change to your security clearance',bodyDe:'Guten Abend, Morgan.\n\nIhre Sicherheitsfreigabe wurde auf Level 02 angehoben. Im Rahmen Ihrer erweiterten Zuständigkeit wurden zusätzliche Einträge im internen Vorfallkatalog freigeschaltet. Bitte machen Sie sich mit den aktualisierten Verfahren vertraut. Die enthaltenen Informationen unterliegen der betrieblichen Vertraulichkeit.\n\nASTER Response Services\nInternal Administration',bodyEn:'Good evening, Morgan.\n\nYour security clearance has been raised to Level 02. Additional entries have been released in the internal incident catalogue. Please familiarize yourself with the updated procedures. All information is subject to corporate confidentiality.\n\nASTER Response Services\nInternal Administration'};
const paintMail:Mail={id:'paint-warning',from:'Night Supervisor <supervisor@aster.internal>',date:'04.10.2004 · 23:59',de:'Nutzung des Arbeitsplatzes',en:'Workstation usage',bodyDe:'Morgan,\n\nich habe festgestellt, dass sich inzwischen drei Zeichnungen auf Ihrem Desktop befinden. Die Zeichenanwendung ist zur gelegentlichen Nutzung vorgesehen, nicht zur Beschäftigung während Ihrer Schicht. Konzentrieren Sie sich bitte gefälligst auf Ihre Arbeit.\n\nSchichtleitung',bodyEn:'Morgan,\n\nI have noticed that three drawings are now on your desktop. The drawing application is intended for occasional use, not to occupy your entire shift. Kindly concentrate on your work.\n\nNight Supervisor'};
const unknownMail:Mail={id:'internal-unknown-02',from:'Unknown sender',date:'06.10.2004 · 00:14',de:'Bezüglich Ihrer Arbeit Mitarbeiter',en:'Regarding your work employee',bodyDe:'Guten Abend Mitarbeiter, Morgan.\n\nWir sind erfreut. Mit Ihrer Arbeit heute Sie haben die Arbeit korrekt der Firma ausgeführt.\n\nIhre Anwesenheit morgen wird gebeten zum anwesend sein. An dem gleichen Ort wo Sie jetzt anwesend sind.\n\nBitte machen Sie sich keine Sorge mit dem vorherigen Mitarbeiter. Es gibt keinen vorherigen Mitarbeiter mehr für Sorge.\n\nWir wünschen Ihnen eine ruhige erste Nachtschicht morgen wieder.\n\nVielen Dank für Ihr weiteres hier sein.\n\nMit freundlichen Grüßen,\nMitarbeiter',bodyEn:'Good evening employee, Morgan.\n\nWe are pleased. With your working today you have performed the work correctly of the company.\n\nYour presence tomorrow is requested for being present. At the same location where you are present now.\n\nPlease do not concern yourself with the previous employee. There is no previous employee anymore for concern.\n\nWe wish you a quiet first night shift tomorrow again.\n\nThank you for your continued being here.\n\nKind regards,\nEmployee'};
const archiveMail:Mail={id:ARCHIVE_MAIL_ID,from:'Night Supervisor <supervisor@aster.internal>',date:'07.10.2004 · 23:01',de:'Installation – Historisches Vorfallarchiv',en:'Installation – Historical Incident Archive',bodyDe:'Morgan,\n\ninstallieren Sie das Archivpaket über den internen Downloadlink. Es enthält die historischen Akten, die Standortabfrage der Hotline und die neuen Katalogeinträge. Ihre Sicherheitsfreigabe bleibt unverändert.\n\nSchichtleitung',bodyEn:'Morgan,\n\ninstall the archive package using the internal link. It includes the historical records, caller tracing and the new catalogue entries. Your clearance remains unchanged.\n\nNight Supervisor'};
const setupMail:Mail={id:INSTALLER_MAIL_ID,from:'Night Supervisor <supervisor@aster.internal>',date:'06.10.2004 · 23:01',de:'Installation – ASTER Evidence Analysis',en:'Installation – ASTER Evidence Analysis',bodyDe:'Morgan,\n\nwie besprochen erhalten Sie Zugriff auf das neue Analyseprogramm. Laden Sie das Installationspaket über den internen Link herunter, speichern Sie es auf Ihrem Desktop und führen Sie es aus. Folgen Sie dem Assistenten. Die Kundenleitung wird automatisch nach Abschluss der Installation aktiviert.\n\nNachtschichtleitung',bodyEn:'Morgan,\n\nas discussed, you have been granted access to the new analysis application. Download the setup package using the internal link, save it to your desktop and run it. Follow the setup wizard. The customer line will be enabled automatically once installation is complete.\n\nNight Supervisor'};
export function storyMail(s:StoryState):readonly Mail[]{return [...(s.day===5?[...investigationMails(s.investigation)].reverse():[]),...(s.day>=4&&s.four.archive.stage!=='locked'?[archiveMail]:[]),...(s.day>=3&&s.setup.stage!=='locked'?[setupMail]:[]),...(s.day>=2&&s.mysteryMail?[unknownMail]:[]),...(s.paintWarning?[{...paintMail,date:s.paintWarningDay===4?'07.10.2004 · 23:05':s.paintWarningDay===3?'06.10.2004 · 23:05':s.paintWarningDay===2?'05.10.2004 · 23:05':paintMail.date}]:[]),...(s.day>=2?[clearanceMail]:[]),...reportMails(s).reverse(),...(s.supervisorMail?[supervisorMail]:[]),...initialMail];}
export function availableIncident(s:StoryState,id:string){const e=getIncident(id);return !!e&&(e.category==='caller'?s.day>=4&&s.four.archive.stage==='installed':s.clearance>=2||e.category==='natural');}
export function isFinalCall(s:StoryState){return s.day===1&&s.call?.id===FINAL_CALL_ID&&s.call.status==='connected';}
export function isClosingCall(s:StoryState){return s.call?.id===CLOSING_CALL_ID&&s.call.status==='connected';}
export function conversationClosing(s:StoryState){return s.day===4?shiftFourClosing(shiftFourScore(s.records)):s.day===3?shiftThreeClosingLines(shiftThreeScore(s.records)):s.day===2?shiftTwoClosingLines(shiftTwoScore(s.records)):closingLines(routineScore(s.records));}
export function supervisorConversation(s:StoryState){return s.day===4?(s.call?.id===SHIFT_FOUR_BRIEFING_ID?shiftFourBriefing:shiftFourBriefing.slice(-2)):s.day===3?(s.call?.id===SHIFT_THREE_BRIEFING_ID?shiftThreeBriefing:shiftThreeBriefing.slice(-2)):s.day===2?shiftTwoSupport:briefing;}

export function nextStoryDeadline(s:StoryState):number|null{
 const deadlines:number[]=[];
 if(s.day===1&&s.loginAt!==null&&!s.supervisorMail)deadlines.push(s.loginAt+SUPERVISOR_MAIL_DELAY);
 if(s.call?.status==='dialing')deadlines.push(s.call.startedAt+(s.call.number===SECRET_NUMBER&&s.day===4?SECRET_CONNECT_MS:CALL_CONNECT_MS));
 if(s.nextCaseAt!==null)deadlines.push(s.nextCaseAt);
 if(s.closingAt!==null)deadlines.push(s.closingAt);
 if(s.mysteryAt!==null)deadlines.push(s.mysteryAt);
 if(s.briefingAt!==null)deadlines.push(s.briefingAt);
 if(s.setup.dueAt!==null)deadlines.push(s.setup.dueAt);
 if(s.four.archive.dueAt!==null)deadlines.push(s.four.archive.dueAt);
 if(s.four.investigation?.traceAt!=null)deadlines.push(s.four.investigation.traceAt);
 if(s.four.secretEndAt!==null)deadlines.push(s.four.secretEndAt);
 if(s.pendingDiagnosis)deadlines.push(s.pendingDiagnosis.submittedAt+THANK_YOU_DELAY+(s.pendingDiagnosis.thanked?GOODBYE_DELAY:0));
 if(isFinalCall(s)&&s.call){const next=FINAL_LINE_OFFSETS[s.dialogStep+1]??FINAL_DURATION;deadlines.push(s.call.startedAt+next);}
 for(const r of s.records)if(!r.reported)deadlines.push(r.reportAt);
 return deadlines.length?Math.min(...deadlines):null;
}
export function isSupervisorCall(s:StoryState){return s.call?.status==='connected'&&(s.call.id===SHIFT_THREE_BRIEFING_ID||s.call.id===SHIFT_FOUR_BRIEFING_ID||s.call.direction==='outgoing'&&s.call.number===SUPERVISOR_NUMBER);}
export function activeCase(s:StoryState){return s.call?.direction==='incoming'&&s.call.status==='connected'?getCase(s.call.id):undefined;}
export function customerLines(s:StoryState){const c=activeCase(s);return c?shiftFourLines(c,s.records):[];}
export function canSelectDiagnosis(s:StoryState){const c=activeCase(s);return !!c&&!s.pendingDiagnosis&&!isFinalCall(s)&&!isClosingCall(s)&&s.four.investigation?.traceAt==null&&s.dialogStep>=customerLines(s).length-1&&caseEvidence(c.id).every(e=>s.reviewedEvidence.includes(e.id));}

export function unreadMail(s:StoryState){return storyMail(s).filter(m=>(s.locations[m.id]??'inbox')==='inbox'&&!s.read.includes(m.id)).length;}
export type StoryAction=
 |{type:'login';password:string;now:number}
 |{type:'tick';now:number}
 |{type:'read';id:string}
 |{type:'move';id:string;folder:Folder}
 |{type:'dial';number:string;now:number}
 |{type:'hangup'}
 |{type:'incoming';call:IncomingCall}
 |{type:'accept';id:string;now:number}
 |{type:'advance';now:number}
 |{type:'openCatalogue'}
 |{type:'diagnose';id:string;caseId:string;now:number}
 |{type:'archiveSetup';command:SetupCommand;now:number}
 |{type:'trace';now:number}
 |{type:'ask';id:string}
 |{type:'secretAnswer';choice:number;now:number}
 |{type:'setup';command:SetupCommand;now:number}
 |{type:'reviewEvidence';id:string}
 |{type:'paintWarning'}
 |{type:'investigationBoard';id:string;add:boolean}
 |{type:'investigationMove';id:string;x:number;y:number}
 |{type:'investigationLink';a:string;b:string}
 |{type:'investigationMark';id:string;mark:ImageMark|null}
 |{type:'investigationObserve';id:string;option:string;range?:Observation['range']}
 |{type:'investigationAnswer';id:string;now:number}
 |{type:'investigationSubmit';ids:string[];now:number}
 |{type:'investigationFinish';suspect:string|null;now:number}
 |{type:'nextDay'};
export function storyReducer(s:StoryState,a:StoryAction):StoryState{
 if(s.day===5){
  if(a.type==='investigationAnswer'){const investigation=answerInvestigator(s.investigation,a.id,a.now);return investigation===s.investigation?s:{...s,investigation,receivedEvidence:[...new Set([...s.receivedEvidence,...investigationMails(investigation).map(m=>m.id).filter(id=>caseEvidence(id).length>0)])]};}
  if(a.type==='investigationObserve'){if(!s.reviewedEvidence.includes(a.id)||!s.receivedEvidence.some(id=>caseEvidence(id).some(e=>e.id===a.id)))return s;const investigation=recordObservation(s.investigation,a.id,a.option,a.range);return investigation===s.investigation?s:{...s,investigation};}
  if(a.type==='investigationMove'||a.type==='investigationLink'||a.type==='investigationMark'){if(a.type==='investigationMark'&&(!a.id.startsWith('H05-')||!s.receivedEvidence.some(id=>caseEvidence(id).some(e=>e.id===a.id&&e.kind==='image'))))return s;const investigation=a.type==='investigationMove'?moveBoardCard(s.investigation,a.id,a.x,a.y):a.type==='investigationLink'?toggleBoardLink(s.investigation,a.a,a.b):setImageMark(s.investigation,a.id,a.mark);return investigation===s.investigation?s:{...s,investigation};}
  if(a.type==='investigationFinish'){const investigation=finishInvestigation(s.investigation,a.suspect,a.now);return investigation===s.investigation?s:{...s,investigation,hollanderLegacy:investigationLegacy(investigation),shiftEnded:true,call:null,incoming:[]};}
  if(a.type==='investigationBoard'||a.type==='investigationSubmit'){const ids=a.type==='investigationBoard'?[a.id]:a.ids;if(a.type==='investigationSubmit'&&!boardSubmissionAllowed(s.investigation,a.ids))return s;if(!s.mysteryMail&&ids.includes('employee'))return s;if(ids.some(id=>{const c=clues.find(x=>x.id===id);return c?.source==='evidence'&&!s.reviewedEvidence.includes(c.recordId)||c?.source==='archive'&&s.four.archive.stage!=='installed';}))return s;const investigation=a.type==='investigationBoard'?changeBoard(s.investigation,a.id,a.add):submitInvestigation(s.investigation,a.ids,a.now);return investigation===s.investigation?s:{...s,investigation,receivedEvidence:[...new Set([...s.receivedEvidence,...investigationMails(investigation).map(m=>m.id).filter(id=>caseEvidence(id).length>0)])]};}
  if(a.type==='login')return s.loginAt===null&&a.password===HOTLINE_PASSWORD?{...s,loginAt:a.now,briefingAt:a.now+AUTH_LOAD_MS+FIRST_CALL_DELAY}:s;
  if(a.type==='accept'){if(a.id!==INVESTIGATOR_ID||s.call||s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||!s.incoming.some(c=>c.id===a.id))return s;return {...s,incoming:[],call:{...investigatorCaller,direction:'incoming',status:'connected',startedAt:a.now},investigation:connectInvestigator(s.investigation,a.now),receivedEvidence:[...new Set([...s.receivedEvidence,...investigationMails(connectInvestigator(s.investigation,a.now)).map(m=>m.id).filter(id=>caseEvidence(id).length>0)])]};}
  if(a.type==='tick'&&s.briefingAt!==null&&a.now>=s.briefingAt)return {...s,briefingAt:null,incoming:[investigatorCaller],records:s.records.map(r=>!r.reported&&a.now>=r.reportAt?{...r,reported:true}:r)};
  if(!['tick','read','move','paintWarning','reviewEvidence'].includes(a.type))return s;
 }
 switch(a.type){
 case 'investigationAnswer':case 'investigationBoard':case 'investigationSubmit':case 'investigationFinish':case 'investigationMove':case 'investigationLink':case 'investigationMark':case 'investigationObserve':return s;
 case 'archiveSetup':{if(s.day!==4)return s;const archive=updateSetup(s.four.archive,a.command,a.now);if(archive===s.four.archive)return s;return {...s,four:{...s.four,archive},nextCaseAt:archive.stage==='installed'?a.now+FIRST_CALL_DELAY:s.nextCaseAt};}
 case 'trace':{const c=activeCase(s),i=s.four.investigation;if(s.day!==4||s.four.archive.stage!=='installed'||!c||!callerChecks[c.id]||!i||i.caseId!==c.id||i.traced||i.traceAt!==null||s.pendingDiagnosis)return s;return {...s,four:{...s.four,investigation:{...i,traceAt:a.now+TRACE_MS}}};}
 case 'ask':{const c=activeCase(s),i=s.four.investigation,check=c&&callerChecks[c.id];if(s.day!==4||s.four.archive.stage!=='installed'||!c||!check||!i||i.caseId!==c.id||s.pendingDiagnosis||i.asked.includes(a.id))return s;const valid=a.id==='location'?i.traced&&check.address!==c.address&&!!check.clarification:check.questions.some(q=>q.id===a.id);return valid?{...s,four:{...s.four,investigation:{...i,asked:[...i.asked,a.id]}}}:s;}
 case 'secretAnswer':{const n=s.four.secretAnswers.length;if(!isSecretCall(s)||s.four.secretEndAt!==null||!secretScript[n]?.questions[a.choice]||!Number.isInteger(a.choice))return s;return {...s,four:{...s.four,secretAnswers:[...s.four.secretAnswers,a.choice],secretEndAt:n+1===secretScript.length?a.now+SECRET_END_MS:null}};}
 case 'setup':{
  if(s.day!==3)return s;
  const setup=updateSetup(s.setup,a.command,a.now);if(setup===s.setup)return s;
  return {...s,setup,nextCaseAt:setup.stage==='installed'?a.now+FIRST_CALL_DELAY:s.nextCaseAt};
 }
 case 'reviewEvidence':{
  if(s.setup.stage!=='installed'||s.reviewedEvidence.includes(a.id)||!s.receivedEvidence.some(id=>caseEvidence(id).some(e=>e.id===a.id)))return s;
  return {...s,reviewedEvidence:[...s.reviewedEvidence,a.id]};
 }
 case 'paintWarning':return s.paintWarning?s:{...s,paintWarning:true,paintWarningDay:s.day};
 case 'nextDay':return !s.shiftEnded||s.day===5||s.day===2&&!s.mysteryMail?s:{...s,day:s.day===1?2:s.day===2?3:s.day===3?4:5,clearance:s.day===4?3:2,shiftEnded:false,mysteryAt:null,briefingAt:null,setup:s.day>=3?s.setup:initialSetup(),four:s.day===4?{...s.four,investigation:null,secretEndAt:null}:initialFour(),investigation:initialInvestigation(),nextCaseIndex:0,pendingDiagnosis:null,loginAt:null,call:null,incoming:[],nextCaseAt:null,closingAt:null,selectingCase:null,dialogStep:0};
 case 'login':return s.loginAt===null&&a.password===HOTLINE_PASSWORD?{...s,loginAt:a.now,briefingAt:(s.day===3&&s.setup.stage==='locked'||s.day===4&&s.four.archive.stage==='locked')?a.now+AUTH_LOAD_MS+FIRST_CALL_DELAY:s.briefingAt,nextCaseAt:s.day===2&&!s.shiftEnded&&s.nextCaseIndex===0?a.now+AUTH_LOAD_MS+FIRST_CALL_DELAY:s.nextCaseAt}:s;
 case 'tick':{
  const mail=s.supervisorMail||(s.day===1&&s.loginAt!==null&&a.now>=s.loginAt+SUPERVISOR_MAIL_DELAY);
  const completed=s.call?.status==='dialing'&&a.now>=s.call.startedAt+(s.call.number===SECRET_NUMBER&&s.day===4?SECRET_CONNECT_MS:CALL_CONNECT_MS);
  const call=completed&&s.call?{...s.call,status:s.call.number===SUPERVISOR_NUMBER&&mail||s.day===4&&s.call.number===SECRET_NUMBER&&!s.four.secretDone?'connected' as const:'unavailable' as const,...(s.day===4&&s.call.number===SECRET_NUMBER&&!s.four.secretDone?{id:SECRET_ID,caller:'Unknown'}:{})}:s.call;
  const reached=s.supervisorReached||Boolean(completed&&call?.status==='connected'&&call.number===SUPERVISOR_NUMBER);
  let next={...s,supervisorMail:mail,call,supervisorReached:reached,dialogStep:completed&&call?.status==='connected'?0:s.dialogStep,setup:tickSetup(s.setup,a.now)};
  const archive=tickSetup(s.four.archive,a.now);if(archive!==s.four.archive)next={...next,four:{...next.four,archive}};
  const investigation=next.four.investigation;if(investigation?.traceAt!=null&&a.now>=investigation.traceAt)next={...next,four:{...next.four,investigation:{...investigation,traceAt:null,traced:true}}};
  if(next.four.secretEndAt!==null&&a.now>=next.four.secretEndAt)next={...next,call:null,dialogStep:0,four:{...next.four,secretDone:true,secretEndAt:null}};
  if(next.briefingAt!==null&&a.now>=next.briefingAt)next={...next,briefingAt:null,incoming:[...next.incoming,next.day===4?shiftFourCaller:shiftThreeCaller]};
  if(next.nextCaseAt!==null&&a.now>=next.nextCaseAt){
   const c=next.day===1?(next.nextCaseIndex===5?finalCaller:next.nextCaseIndex<5?cases[next.nextCaseIndex]:undefined):next.day===2?shiftTwoCases[next.nextCaseIndex]:next.day===3?shiftThreeCases[next.nextCaseIndex]:shiftFourCases[next.nextCaseIndex];
   next={...next,nextCaseAt:null,nextCaseIndex:c?next.nextCaseIndex+1:next.nextCaseIndex,incoming:c?[...next.incoming,{id:c.id,caller:c.caller,number:c.number}]:next.incoming};
  }
  if(isFinalCall(next)&&next.call){
   const elapsed=a.now-next.call.startedAt;
   if(elapsed>=FINAL_DURATION)next={...next,call:null,dialogStep:0,finalLost:true,selectingCase:null,closingAt:a.now+CLOSING_DELAY};
   else{const step=FINAL_LINE_OFFSETS.filter(t=>elapsed>=t).length-1;if(step>next.dialogStep)next={...next,dialogStep:step};}
  }
  if(next.closingAt!==null&&a.now>=next.closingAt)next={...next,closingAt:null,incoming:[...next.incoming,closingCaller]};
  const pending=next.pendingDiagnosis;
  if(pending&&a.now>=pending.submittedAt+THANK_YOU_DELAY+GOODBYE_DELAY){
   const c=getCase(pending.caseId);
   if(c&&next.call?.id===c.id){
    const closedAt=pending.submittedAt+THANK_YOU_DELAY+GOODBYE_DELAY;
    const check=callerChecks[c.id],i=next.four.investigation;
    next={...next,pendingDiagnosis:null,call:null,dialogStep:0,selectingCase:null,four:next.day===4?{...next.four,investigation:null}:next.four,records:[...next.records,{id:c.id,diagnosis:pending.id,...(next.day===4?{transcript:shiftFourLines(c,next.records),investigation:{address:i?.traced?check?.address:undefined,asked:i?.asked??[]}}:{}),closedAt,reportAt:closedAt+(c.channel==='mail'?MAIL_REPORT_DELAY:NEWS_REPORT_DELAY),reported:false}],nextCaseAt:next.nextCaseIndex<(next.day===1?6:next.day===2?shiftTwoCases.length:next.day===3?shiftThreeCases.length:shiftFourCases.length)?a.now+NEXT_CALL_DELAY:null,closingAt:next.day!==1&&next.nextCaseIndex===(next.day===2?shiftTwoCases.length:next.day===3?shiftThreeCases.length:shiftFourCases.length)?a.now+CLOSING_DELAY:next.closingAt};
   }else next={...next,pendingDiagnosis:null};
  }else if(pending&&!pending.thanked&&a.now>=pending.submittedAt+THANK_YOU_DELAY){next={...next,pendingDiagnosis:{...pending,thanked:true}};}
  if(next.mysteryAt!==null&&a.now>=next.mysteryAt)next={...next,mysteryAt:null,mysteryMail:true};
  if(next.records.some(r=>!r.reported&&a.now>=r.reportAt))next={...next,records:next.records.map(r=>!r.reported&&a.now>=r.reportAt?{...r,reported:true}:r)};
  return next.supervisorMail===s.supervisorMail&&next.call===s.call&&next.supervisorReached===s.supervisorReached&&next.nextCaseAt===s.nextCaseAt&&next.records===s.records&&next.dialogStep===s.dialogStep&&next.finalLost===s.finalLost&&next.closingAt===s.closingAt&&next.incoming===s.incoming&&next.pendingDiagnosis===s.pendingDiagnosis&&next.mysteryAt===s.mysteryAt&&next.mysteryMail===s.mysteryMail&&next.setup===s.setup&&next.briefingAt===s.briefingAt&&next.four===s.four?s:next;
 }
 case 'read':return s.read.includes(a.id)||!storyMail(s).some(m=>m.id===a.id)?s:{...s,read:[...s.read,a.id]};
 case 'move':return !storyMail(s).some(m=>m.id===a.id)?s:{...s,locations:{...s.locations,[a.id]:a.folder}};
 case 'dial':return s.shiftEnded||s.day===1&&s.finalLost||s.day===3&&s.setup.stage==='locked'||s.day===4&&s.four.archive.stage==='locked'&&a.number!==SECRET_NUMBER||s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||s.call||!/^\d{1,15}$/.test(a.number)?s:{...s,call:{direction:'outgoing',number:a.number,caller:'',status:'dialing',startedAt:a.now}};
 case 'hangup':return s.call&&!activeCase(s)&&!isClosingCall(s)&&s.call.id!==SHIFT_THREE_BRIEFING_ID&&s.call.id!==SHIFT_FOUR_BRIEFING_ID&&s.four.secretEndAt===null?{...s,call:null,dialogStep:0,selectingCase:null,four:isSecretCall(s)?{...s.four,secretAnswers:[]}:s.four}:s;
 case 'advance':{
  if(isClosingCall(s)){return s.dialogStep<conversationClosing(s).length-1?{...s,dialogStep:s.dialogStep+1}:{...s,call:null,dialogStep:0,shiftEnded:true,mysteryAt:s.day===2&&!s.mysteryMail?a.now+SHIFT_TWO_MAIL_DELAY:s.mysteryAt};}
  if(isFinalCall(s))return s;
  if(isSupervisorCall(s)){
   if(s.dialogStep<supervisorConversation(s).length-1)return {...s,dialogStep:s.dialogStep+1};
   if(s.call?.id===SHIFT_FOUR_BRIEFING_ID)return {...s,call:null,dialogStep:0,four:{...s.four,archive:{stage:'available',dueAt:null}}};
   if(s.call?.id===SHIFT_THREE_BRIEFING_ID)return {...s,call:null,dialogStep:0,setup:{stage:'available',dueAt:null}};
   return {...s,call:null,dialogStep:0,orientationDone:true,nextCaseAt:s.orientationDone||s.day!==1?s.nextCaseAt:a.now+FIRST_CALL_DELAY};
  }
  const c=activeCase(s);
  return c&&s.dialogStep<customerLines(s).length-1?{...s,dialogStep:s.dialogStep+1}:s;
 }
 case 'openCatalogue':return canSelectDiagnosis(s)&&s.call?.id?{...s,selectingCase:s.call.id}:s;
 case 'diagnose':{
  const c=activeCase(s);
  if(!c||!canSelectDiagnosis(s)||s.selectingCase!==c.id||a.caseId!==c.id||caseEvidence(c.id).some(e=>!s.reviewedEvidence.includes(e.id))||!availableIncident(s,a.id)||s.records.some(r=>r.id===c.id))return s;
  return {...s,selectingCase:null,pendingDiagnosis:{caseId:c.id,id:a.id,submittedAt:a.now,thanked:false}};
 }
 case 'incoming':return s.incoming.some(c=>c.id===a.call.id)||s.call?.id===a.call.id||s.records.some(r=>r.id===a.call.id)?s:{...s,incoming:[...s.incoming,a.call]};
 case 'accept':{
  const call=s.incoming.find(c=>c.id===a.id);
  return !call||s.shiftEnded||s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||s.call?s:{...s,incoming:s.incoming.filter(c=>c.id!==a.id),dialogStep:0,selectingCase:null,four:s.day===4?{...s.four,investigation:callerChecks[call.id]?{caseId:call.id,traceAt:null,traced:false,asked:[]}:null}:s.four,receivedEvidence:caseEvidence(call.id).length&&!s.receivedEvidence.includes(call.id)?[...s.receivedEvidence,call.id]:s.receivedEvidence,call:{...call,direction:'incoming',status:'connected',startedAt:a.now}};
 }
 }
}
