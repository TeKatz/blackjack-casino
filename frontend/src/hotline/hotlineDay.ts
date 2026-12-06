import {cases} from './hotlineContent';
import type {Localized} from './hotlineContent';
export const FINAL_CALL_ID='006';
export const CLOSING_CALL_ID='shift-close';
export const FINAL_DURATION=60000;
export const FINAL_LINE_OFFSETS=[0,13500,29000,44000,55000] as const;
export const CLOSING_DELAY=5000;
export const FINAL_LINES:Localized[]=[
 ['Guten Abend. Ich weiß nicht, ob ich bei Ihnen richtig bin. Ich höre seit ungefähr einer Stunde meinen Mann im Wohnzimmer reden.','Good evening. I am not sure I have the right number. For about an hour I have heard my husband talking in the living room.'],
 ['Das Problem ist, dass mein Mann neben mir sitzt. Wir hören es beide. Es ist eindeutig seine Stimme.','The problem is that my husband is sitting beside me. We both hear it. It is definitely his voice.'],
 ['Es wiederholt unser Gespräch. Alles, was wir vorhin gesagt haben. Sogar die Pausen dazwischen.','It is repeating our conversation. Everything we said earlier. Even the pauses.'],
 ['Moment ... jetzt sagt es etwas anderes. Es spricht meinen Namen aus. Mein Mann hat gerade nichts gesagt.','Wait ... now it is saying something else. It is saying my name. My husband has not said anything.'],
 ['Es ist jetzt direkt hinter der Tür. Ich kann die Stimme meines Mannes und meine eigene gleichzeitig hören. Bitte ...','It is right behind the door now. I can hear my husband’s voice and my own at the same time. Please ...'],
];
export const LOST_LINE:Localized=['[Nicht identifizierbares Geräusch. Verbindung unterbrochen.]','[Unidentified noise. Connection lost.]'];
export const finalCaller={id:FINAL_CALL_ID,caller:'Evelyn Shaw',number:'5501006',address:'14 Brook Lane'};
export const closingCaller={id:CLOSING_CALL_ID,caller:'Night Supervisor',number:'204'};
export function assessment(count:number):Localized{
 if(count>=5)return ['Ihre fünf regulären Fälle wurden sorgfältig bearbeitet. Eine ausgezeichnete erste Schicht, Morgan.','All five routine cases were handled carefully. An excellent first shift, Morgan.'];
 if(count===4)return ['Insgesamt gute Arbeit. Eine Weiterleitung musste korrigiert werden. Achten Sie morgen etwas genauer auf die Merkmale.','Good work overall. One referral required correction. Pay closer attention to the indicators tomorrow.'];
 if(count>=2)return ['Einige Ihrer Weiterleitungen waren zielführend, andere nicht. Nehmen Sie sich künftig mehr Zeit für den Katalog.','Some of your referrals were appropriate, others were not. Take more time with the catalogue in future.'];
 return ['Ihre heutigen Weiterleitungen werden genauer geprüft. Ich erwarte morgen deutlich gründlichere Recherche.','Your referrals today will require closer review. I expect considerably more thorough research tomorrow.'];
}
export function routineScore(records:readonly {id:string;diagnosis:string}[]){return records.filter(r=>cases.slice(0,5).some(c=>c.id===r.id&&c.answer===r.diagnosis)).length;}
export function closingLines(count:number):Localized[]{return [
 ['Morgan. Hier ist die Nachtschichtleitung. Ihre erste Schicht ist damit beendet.','Morgan. Night Supervisor here. Your first shift is now complete.'],
 assessment(count),
 ['Was die zuletzt unterbrochene Verbindung betrifft: Die weitere Bearbeitung übernimmt eine andere Abteilung. Sie brauchen keine Diagnose einzureichen.','Regarding the last interrupted connection: another department will handle the matter. You do not need to submit a diagnosis.'],
 ['Ihre Sicherheitsfreigabe wird für morgen auf Stufe 02 angehoben. Die aktualisierten Unterlagen stehen Ihnen bei der nächsten Anmeldung zur Verfügung.','Your clearance will be raised to Level 02 tomorrow. The updated documents will be available when you next sign in.'],
 ['Beenden Sie Ihre Arbeit eigenständig: Öffnen Sie das Startmenü und wählen Sie Herunterfahren und abmelden. Erst dann ist Ihre Sitzung beendet. Wir sehen uns morgen Abend.','Finish your work yourself: open the Start menu and choose Shut down and sign out. Only then will your session end. We will see you tomorrow evening.'],
];}
