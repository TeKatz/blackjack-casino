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
export type StoryState={loginAt:number|null;supervisorMail:boolean;supervisorReached:boolean;read:string[];locations:Record<string,Folder>;incoming:IncomingCall[];call:Call|null};
export const initialStory=():StoryState=>({loginAt:null,supervisorMail:false,supervisorReached:false,read:[],locations:{},incoming:[],call:null});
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
export function storyMail(s:StoryState):readonly Mail[]{return s.supervisorMail?[supervisorMail,...initialMail]:initialMail;}
export function unreadMail(s:StoryState){return storyMail(s).filter(m=>(s.locations[m.id]??'inbox')==='inbox'&&!s.read.includes(m.id)).length;}
export type StoryAction=
 |{type:'login';password:string;now:number}
 |{type:'tick';now:number}
 |{type:'read';id:string}
 |{type:'move';id:string;folder:Folder}
 |{type:'dial';number:string;now:number}
 |{type:'hangup'}
 |{type:'incoming';call:IncomingCall}
 |{type:'accept';id:string;now:number};
export function storyReducer(s:StoryState,a:StoryAction):StoryState{
 switch(a.type){
 case 'login':return s.loginAt===null&&a.password===HOTLINE_PASSWORD?{...s,loginAt:a.now}:s;
 case 'tick':{
  const mail=s.supervisorMail||(s.loginAt!==null&&a.now>=s.loginAt+SUPERVISOR_MAIL_DELAY);
  const completed=s.call?.status==='dialing'&&a.now>=s.call.startedAt+CALL_CONNECT_MS;
  const call=completed&&s.call?{...s.call,status:s.call.number===SUPERVISOR_NUMBER&&mail?'connected' as const:'unavailable' as const}:s.call;
  const reached=s.supervisorReached||Boolean(completed&&call?.status==='connected'&&call.number===SUPERVISOR_NUMBER);
  return mail===s.supervisorMail&&call===s.call&&reached===s.supervisorReached?s:{...s,supervisorMail:mail,call,supervisorReached:reached};
 }
 case 'read':return s.read.includes(a.id)||!storyMail(s).some(m=>m.id===a.id)?s:{...s,read:[...s.read,a.id]};
 case 'move':return !storyMail(s).some(m=>m.id===a.id)?s:{...s,locations:{...s.locations,[a.id]:a.folder}};
 case 'dial':return s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||s.call||!/^\d{1,15}$/.test(a.number)?s:{...s,call:{direction:'outgoing',number:a.number,caller:'',status:'dialing',startedAt:a.now}};
 case 'hangup':return s.call?{...s,call:null}:s;
 case 'incoming':return s.incoming.some(c=>c.id===a.call.id)||s.call?.id===a.call.id?s:{...s,incoming:[...s.incoming,a.call]};
 case 'accept':{
  const call=s.incoming.find(c=>c.id===a.id);
  return !call||s.loginAt===null||a.now<s.loginAt+AUTH_LOAD_MS||s.call?s:{...s,incoming:s.incoming.filter(c=>c.id!==a.id),call:{...call,direction:'incoming',status:'connected',startedAt:a.now}};
 }
 }
}
