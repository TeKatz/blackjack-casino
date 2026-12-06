import {cases} from './hotlineContent';
import {shiftTwoCases} from './hotlineShiftTwo';
import {shiftThreeCases} from './hotlineShiftThree';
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

export const SHIFT_TWO_MAIL_DELAY=5000;
export const shiftTwoSupport:Localized[]=[
 ['Nachtschichtleitung, Morgan. Die aktualisierten Verfahren stehen Ihnen im Katalog zur Verfügung.','Night Supervisor, Morgan. The updated procedures are available in your catalogue.'],
 ['Bearbeiten Sie die Anrufe wie gestern. Bei ungewöhnlichen Meldungen gelten die hinterlegten Verfahren. Ich muss jetzt wieder an die Arbeit.','Handle the calls as you did yesterday. For unusual reports, follow the procedures in the catalogue. I need to get back to work now.'],
];
export function shiftTwoScore(records:readonly {id:string;diagnosis:string}[]){return records.filter(r=>shiftTwoCases.some(c=>c.id===r.id&&c.answer===r.diagnosis)).length;}
export function shiftTwoAssessment(count:number):Localized{
 if(count>=8)return ['Alle acht Weiterleitungen waren zielführend. Sie haben sich mit den neuen Unterlagen offenbar gründlich vertraut gemacht. Gute Arbeit.','All eight referrals were appropriate. You clearly familiarized yourself with the updated material. Good work.'];
 if(count>=6)return ['Die meisten Ihrer Weiterleitungen waren zielführend. Es gab einzelne Abweichungen, die wir intern korrigiert haben. Insgesamt eine gute Schicht.','Most of your referrals were appropriate. There were a few discrepancies that we corrected internally. A good shift overall.'];
 if(count>=3)return ['Mehrere Vorgänge mussten wir nachbearbeiten. Vergleichen Sie künftig die konkreten Merkmale, bevor Sie eine Weiterleitung bestätigen.','Several referrals required further review. Compare the specific indicators before confirming a referral in future.'];
 return ['Ein erheblicher Teil Ihrer Vorgänge musste erneut bearbeitet werden. Ich erwarte, dass Sie die freigegebenen Verfahren vor Ihrer nächsten Schicht noch einmal durchgehen.','A substantial portion of your referrals required reprocessing. I expect you to review the approved procedures before your next shift.'];
}
export function shiftTwoClosingLines(count:number):Localized[]{return [
 ['Morgan. Sie haben die heutigen Kundenanrufe abgeschlossen. Ich habe mir Ihre Weiterleitungen angesehen.','Morgan. You have completed tonight’s customer calls. I have reviewed your referrals.'],
 shiftTwoAssessment(count),
 ['Für die ungewöhnlichen Vorgänge gelten die gleichen Dokumentationsregeln wie für alle anderen. Die weitere Bearbeitung liegt bei den zuständigen Abteilungen.','The same documentation rules apply to unusual incidents as to any other. Further handling is the responsibility of the appropriate departments.'],
 ['Ihre Sicherheitsfreigabe bleibt unverändert auf Stufe 02. Für heute sind keine weiteren Anrufe vorgesehen.','Your clearance remains at Level 02. No further calls are scheduled for tonight.'],
 ['Melden Sie sich wie gewohnt über das Startmenü ab, wenn Sie fertig sind. Einen schönen Feierabend, Morgan.','Sign out through the Start menu as usual when you are finished. Have a pleasant evening, Morgan.'],
];}

export const SHIFT_THREE_BRIEFING_ID='shift-three-briefing';
export const shiftThreeCaller={id:SHIFT_THREE_BRIEFING_ID,caller:'Night Supervisor',number:'204'};
export const shiftThreeBriefing:Localized[]=[
 ['Guten Abend, Morgan. Bevor Sie die Kundenleitung übernehmen, habe ich eine kurze Einweisung für Sie.','Good evening, Morgan. Before you take over the customer line, I have a short briefing for you.'],
 ['Einige Kunden übermitteln uns inzwischen Bilder und Tonaufnahmen über unser Serviceportal. Nicht immer stimmt deren Beschreibung mit dem Material überein.','Some customers now submit photographs and recordings through our service portal. Their descriptions do not always match the evidence.'],
 ['Dafür erhalten Sie heute ASTER Evidence Analysis. Ich sende Ihnen unmittelbar nach diesem Gespräch einen internen Downloadlink. Laden Sie das Installationspaket herunter und führen Sie es auf Ihrem Arbeitsplatz aus.','Today you will receive ASTER Evidence Analysis. I will send you an internal download link immediately after this call. Download the setup package and run it on your workstation.'],
 ['Bei einer Meldung mit Beweismaterial öffnen Sie die Dateien über die Hotline. Sie können Aufnahmen wiederholen, ihre Geschwindigkeit und Frequenzen verändern und Bilder miteinander vergleichen.','When a report includes evidence, open its files from the hotline. You can replay recordings, adjust their speed and frequency range, and compare images.'],
 ['Die Diagnose erfolgt weiterhin über den Vorfallkatalog. Nicht jedes ungewöhnliche Geräusch ist ein ungewöhnlicher Vorfall. Vergewissern Sie sich, dass Sie alle verfügbaren Dateien geprüft haben.','Diagnosis still takes place in the incident catalogue. Not every unusual sound is an unusual incident. Make sure you have reviewed all available files.'],
 ['Ihre Kundenleitung wird nach Abschluss der Installation freigeschaltet. Ihre Sicherheitsfreigabe bleibt unverändert. Vielen Dank.','Your customer line will be enabled once installation is complete. Your security clearance remains unchanged. Thank you.'],
];
export function shiftThreeScore(records:readonly {id:string;diagnosis:string}[]){return records.filter(r=>shiftThreeCases.some(c=>c.id===r.id&&c.answer===r.diagnosis)).length;}
export function shiftThreeClosingLines(count:number):Localized[]{return [
 ['Morgan. Damit ist die dritte Schicht abgeschlossen. Die übermittelten Vorgänge befinden sich bei den zuständigen Abteilungen.','Morgan. That concludes your third shift. The submitted cases are with the appropriate departments.'],
 shiftTwoAssessment(count),
 ['Verwenden Sie das Analyseprogramm auch in Zukunft, wenn Ihnen zusätzliches Material zur Verfügung steht. Die Dokumentation wird zentral gespeichert.','Continue using the analysis application whenever additional material is available. The documentation is stored centrally.'],
 ['Für heute sind keine weiteren Kundenanrufe vorgesehen. Sie können den Arbeitsplatz wie gewohnt herunterfahren.','No further customer calls are scheduled tonight. You may shut down your workstation as usual.'],
];}
