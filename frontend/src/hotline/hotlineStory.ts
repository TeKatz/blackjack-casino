import {briefing,cases,getCase,getIncident} from './hotlineContent';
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
export const MAIL_REPORT_DELAY=35000;
export const NEWS_REPORT_DELAY=55000;
export type CaseRecord={id:string;diagnosis:string;closedAt:number;reportAt:number;reported:boolean};
export type StoryState={orientationDone:boolean;dialogStep:number;selectingCase:string|null;nextCaseAt:number|null;nextCaseIndex:number;records:CaseRecord[];loginAt:number|null;supervisorMail:boolean;supervisorReached:boolean;read:string[];locations:Record<string,Folder>;incoming:IncomingCall[];call:Call|null};
export const initialStory=():StoryState=>({orientationDone:false,dialogStep:0,selectingCase:null,nextCaseAt:null,nextCaseIndex:0,records:[],loginAt:null,supervisorMail:false,supervisorReached:false,read:[],locations:{},incoming:[],call:null});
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
  return [{id:'report-'+record.id,from:'Night Supervisor <supervisor@aster.internal>',date:'05.10.2004 · Nachtschicht',de:'Rückmeldung – '+c.address,en:'Follow-up – '+c.address,bodyDe:'Morgan,\n\n'+outcome[0]+'\n\nSchichtleitung',bodyEn:'Morgan,\n\n'+outcome[1]+'\n\nNight Supervisor'}];
 });
}
export function storyMail(s:StoryState):readonly Mail[]{return [...reportMails(s).reverse(),...(s.supervisorMail?[supervisorMail]:[]),...initialMail];}
export function nextStoryDeadline(s:StoryState):number|null{
 const deadlines:number[]=[];
 if(s.loginAt!==null&&!s.supervisorMail)deadlines.push(s.loginAt+SUPERVISOR_MAIL_DELAY);
 if(s.call?.status==='dialing')deadlines.push(s.call.startedAt+CALL_CONNECT_MS);
 if(s.nextCaseAt!==null)deadlines.push(s.nextCaseAt);
 for(const r of s.records)if(!r.reported)deadlines.push(r.reportAt);
 return deadlines.length?Math.min(...deadlines):null;
}
export function isSupervisorCall(s:StoryState){return s.call?.direction==='outgoing'&&s.call.status==='connected'&&s.call.number===SUPERVISOR_NUMBER;}
export function activeCase(s:StoryState){return s.call?.direction==='incoming'&&s.call.status==='connected'?getCase(s.call.id):undefined;}
export function canSelectDiagnosis(s:StoryState){const c=activeCase(s);return !!c&&s.dialogStep>=c.lines.length-1;}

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
 |{type:'diagnose';id:string;caseId:string;now:number};
export function storyReducer(s:StoryState,a:StoryAction):StoryState{
 switch(a.type){
 case 'login':return s.loginAt===null&&a.password===HOTLINE_PASSWORD?{...s,loginAt:a.now}:s;
 case 'tick':{
  const mail=s.supervisorMail||(s.loginAt!==null&&a.now>=s.loginAt+SUPERVISOR_MAIL_DELAY);
  const completed=s.call?.status==='dialing'&&a.now>=s.call.startedAt+CALL_CONNECT_MS;
  const call=completed&&s.call?{...s.call,status:s.call.number===SUPERVISOR_NUMBER&&mail?'connected' as const:'unavailable' as const}:s.call;
  const reached=s.supervisorReached||Boolean(completed&&call?.status==='connected'&&call.number===SUPERVISOR_NUMBER);
  let next={...s,supervisorMail:mail,call,supervisorReached:reached,dialogStep:completed&&call?.status==='connected'?0:s.dialogStep};
  if(next.nextCaseAt!==null&&a.now>=next.nextCaseAt){
   const c=cases[next.nextCaseIndex];
   next={...next,nextCaseAt:null,nextCaseIndex:c?next.nextCaseIndex+1:next.nextCaseIndex,incoming:c?[...next.incoming,{id:c.id,caller:c.caller,number:c.number}]:next.incoming};
  }
  if(next.records.some(r=>!r.reported&&a.now>=r.reportAt))next={...next,records:next.records.map(r=>!r.reported&&a.now>=r.reportAt?{...r,reported:true}:r)};
  return next.supervisorMail===s.supervisorMail&&next.call===s.call&&next.supervisorReached===s.supervisorReached&&next.nextCaseAt===s.nextCaseAt&&next.records===s.records?s:next;
 }
 case 'read':return s.read.includes(a.id)||!storyMail(s).some(m=>m.id===a.id)?s:{...s,read:[...s.read,a.id]};
 case 'move':return !storyMail(s).some(m=>m.id===a.id)?s:{...s,locations:{...s.locations,[a.id]:a.folder}};
 case 'dial':return s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||s.call||!/^\d{1,15}$/.test(a.number)?s:{...s,call:{direction:'outgoing',number:a.number,caller:'',status:'dialing',startedAt:a.now}};
 case 'hangup':return s.call&&!activeCase(s)?{...s,call:null,dialogStep:0,selectingCase:null}:s;
 case 'advance':{
  if(isSupervisorCall(s)){
   if(s.dialogStep<briefing.length-1)return {...s,dialogStep:s.dialogStep+1};
   return {...s,call:null,dialogStep:0,orientationDone:true,nextCaseAt:s.orientationDone?s.nextCaseAt:a.now+FIRST_CALL_DELAY};
  }
  const c=activeCase(s);
  return c&&s.dialogStep<c.lines.length-1?{...s,dialogStep:s.dialogStep+1}:s;
 }
 case 'openCatalogue':return canSelectDiagnosis(s)&&s.call?.id?{...s,selectingCase:s.call.id}:s;
 case 'diagnose':{
  const c=activeCase(s);
  if(!c||!canSelectDiagnosis(s)||s.selectingCase!==c.id||a.caseId!==c.id||!getIncident(a.id)||s.records.some(r=>r.id===c.id))return s;
  return {...s,call:null,dialogStep:0,selectingCase:null,records:[...s.records,{id:c.id,diagnosis:a.id,closedAt:a.now,reportAt:a.now+(c.channel==='mail'?MAIL_REPORT_DELAY:NEWS_REPORT_DELAY),reported:false}],nextCaseAt:s.nextCaseIndex<cases.length?a.now+NEXT_CALL_DELAY:null};
 }
 case 'incoming':return s.incoming.some(c=>c.id===a.call.id)||s.call?.id===a.call.id||s.records.some(r=>r.id===a.call.id)?s:{...s,incoming:[...s.incoming,a.call]};
 case 'accept':{
  const call=s.incoming.find(c=>c.id===a.id);
  return !call||s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||s.call?s:{...s,incoming:s.incoming.filter(c=>c.id!==a.id),dialogStep:0,selectingCase:null,call:{...call,direction:'incoming',status:'connected',startedAt:a.now}};
 }
 }
}
