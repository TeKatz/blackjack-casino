import type {Localized} from './hotlineContent';
import type {Clue,InvestigationState} from './hotlineInvestigation';
const L=(de:string,en:string):Localized=>[de,en];
// These are alternative reactions, not a hint scheduler. Nothing plays merely because the operator is idle.
export const exhibitDialogue:Readonly<Record<string,readonly Localized[]>>={
 'H05-01':[L('Der Bericht ist vorläufig. Ich warte noch auf die offizielle Identifizierung.','The report is preliminary. I am still waiting for official identification.'),L('Diese Beschreibung stammt von den Kollegen am Fundort, nicht aus einer bestätigten Personalakte.','That description comes from the officers at the discovery site, not a verified personnel record.')],
 'H05-02':[L('Die Gegenstände sind inventarisiert. Keiner davon ist ein amtlicher Ausweis.','The possessions have been inventoried. None is official identification.'),L('Ich trenne die Asservatenliste vom eigentlichen Tatortbericht.','I am keeping the property inventory separate from the scene report.')],
 'H05-03':[L('Preston hat den Mann gefunden. Er behauptet nicht, die Tat beobachtet zu haben.','Preston found the man. He does not claim to have witnessed the offence.'),L('Die Fundmeldung ist bestätigt. Mehr lässt sich aus dieser Aussage allein nicht ableiten.','The discovery report is confirmed. This statement alone establishes nothing more.')],
 'H05-04':[L('Die Identität ist inzwischen amtlich abgeglichen. Der Name ist gesichert.','The identity has now been officially checked. The name is confirmed.'),L('Wir behandeln Mulligan jetzt als identifiziert, nicht bloß als Datenbanktreffer.','We now treat Mulligan as identified, not merely a database match.')],
 'H05-05':[L('Preston war sich beim Kennzeichen nur teilweise sicher. Ich halte die Angabe als solche fest.','Preston was only partly sure of the registration. I will record it as such.'),L('Die erste Aussage enthält eine Erinnerung, keine vollständige Registrierung.','The first statement contains a recollection, not a complete registration.')],
 'H05-06':[L('Lewis unterscheidet ausdrücklich zwischen dem, was sie sah, und dem, was sie vermutet.','Lewis explicitly distinguishes what she saw from what she assumes.'),L('Die Angabe zur Rückleuchte ist aufgenommen. Die Farbe bleibt unsicher.','The rear-lamp detail is recorded. Color remains uncertain.')],
 'H05-07':[L('Einige Namen stehen in mehreren Vorgängen. Das macht sie nicht automatisch zu Mordverdächtigen.','Several names occur in multiple proceedings. That does not automatically make them murder suspects.'),L('Die Liste stammt aus älteren Ermittlungen, nicht aus einer aktuellen Fahndung nach dem Täter.','The list comes from earlier inquiries, not a current search for the killer.')],
 'H05-08':[L('Ein Konflikt am Arbeitsplatz kann lange nachwirken. Ich notiere das Datum.','A workplace dispute can linger. I am noting the date.'),L('Das Beschäftigungsverhältnis war bereits 2003 beendet.','The employment relationship ended in 2003.')],
 'H05-09':[L('Der Abgleich ist eine separate Beobachtung. Ich werde ihn entsprechend dokumentieren.','The comparison is a separate observation. I will document it accordingly.'),L('Die Kollegen haben ihre eigene Auswertung geliefert. Der Halter ist damit noch nicht automatisch identifiziert.','The officers supplied their own assessment. That does not automatically identify the owner.')],
 'H05-10':[L('Das ist eine ältere Versicherungsangabe, keine aktuelle Anwesenheitsbestätigung.','That is an older insurance record, not a current confirmation of presence.'),L('Ich trage den registrierten Halter ein und lasse die Frage nach der Fahrerin offen.','I am entering the registered owner and leaving the driver question open.')],
 'H05-11':[L('Die Zeichnung dient der Orientierung. Sie ist nicht als maßstabsgerechte Vermessung gedacht.','The drawing is for orientation. It is not a measured survey.'),L('Die Markierungen stammen aus der ersten Dokumentation des Fundbereichs.','The markings come from the initial documentation of the discovery area.')],
 'H05-12':[L('Die Referenz ist im Asservatenverzeichnis festgehalten. Ich kann die Abschrift bestätigen.','The reference is in the property record. I can confirm the transcription.'),L('Das Detailbild zeigt den Anhänger, nicht den Besitzer.','The detail image shows the tag, not its owner.')],
 'H05-13':[L('Zwei Zeugen, zwei etwas unterschiedliche Erinnerungen. Das ist bei solchen Aussagen nicht ungewöhnlich.','Two witnesses, two slightly different recollections. That is not unusual in these statements.'),L('Ich werde die ursprünglichen Aussagen neben dieser Zusammenfassung behalten.','I will retain the original statements alongside this summary.')],
 'H05-14':[L('Die Kontaktliste ist ein Arbeitsstand. Zu keinem Namen ist hier ein Tatnachweis aufgeführt.','The contact list is a working record. It contains no proof of the offence against any name.'),L('Ich habe die Herkunft der einzelnen Kontakte vermerkt.','I noted the source of each contact.')],
 'H05-15':[L('Das ist die zeichnerische Gegenüberstellung der Kollegen. Keine Originalaufnahme.','That is the officers’ illustrated comparison. Not an original photograph.'),L('Die Skizze ergänzt den schriftlichen Fahrzeugabgleich.','The sketch supplements the written vehicle comparison.')],
 'H05-16':[L('Hale hat sich bei der Befragung sehr über Mulligan geärgert. Das ist zunächst seine Aussage.','Hale was very angry about Mulligan during the interview. For now, that is his statement.'),L('Sein Bericht und der Zeitnachweis sind getrennte Quellen.','His account and the attendance record are separate sources.')],
 'H05-17':[L('Die Stempelzeiten zeigen Beginn und Ende, nicht den Aufenthalt dazwischen.','The clock entries show start and finish, not whereabouts in between.'),L('Ich bewahre die beiden Zeitbuchungen auf. Was dazwischen geschah, bleibt offen.','I will retain the two clock entries. What happened between them remains open.')],
 'H05-18':[L('Der Streit war laut und offenbar persönlich. Der Zeuge berichtet aber keine Tatbeobachtung.','The argument was loud and apparently personal. But the witness reports no observation of the offence.'),L('Die Drohung bleibt als Hintergrund relevant. Ich halte sie nicht für einen eigenständigen Beweis.','The threat remains relevant background. I do not consider it independent proof.')],
 'H05-19':[L('Bennett hat den Benutzernamen ausdrücklich genannt. Die Aussage ist protokolliert.','Bennett explicitly named the username. Her statement is recorded.'),L('Sie wollte vor allem, dass ihre frühere Anzeige ernst genommen wird.','Above all, she wanted her previous complaint taken seriously.')],
 'H05-20':[L('Die Aufnahmeverwaltung bestätigt den stationären Status, nicht ihre Anwesenheit in jeder Stunde.','Admissions confirms inpatient status, not her whereabouts every hour.'),L('Der medizinische Grund für ihren Aufenthalt ist für unseren Fall nicht erforderlich.','The medical reason for her stay is not needed for this case.')],
 'H05-21':[L('Die ältere Anzeige wurde gegen Unbekannt aufgenommen. Der Alias ist Teil der damaligen Aussage.','The earlier complaint was filed against an unknown person. The alias forms part of that statement.'),L('Wir müssen zwischen dem heutigen Kenntnisstand und dem damaligen unterscheiden.','We must distinguish what is known today from what was known then.')],
 'H05-22':[L('Mercer kennt die berufliche Seite von Mulligan. Ich notiere, was er tatsächlich selbst weiß.','Mercer knows Mulligan’s professional side. I am recording what he actually knows himself.'),L('Der Benutzername ist in seiner Aussage eindeutig angegeben.','The username is clearly stated in his account.')],
 'H05-23':[L('Die Unterschrift belegt das Ende des Auftrags. Die Ankunftszeit fehlt.','The signature establishes the end of the job. Arrival time is missing.'),L('Der Auftragsbogen ist ein Anfang, aber kein lückenloser Anwesenheitsnachweis.','The work order is a start, but not continuous proof of presence.')],
 'H05-24':[L('Die Beendigung des Arbeitsverhältnisses ist dokumentiert. Die Gründe sind nicht vollständig in dieser Kopie enthalten.','The end of employment is documented. The reasons are not fully contained in this copy.'),L('Die Akte sagt nichts darüber, wo er heute war.','The file says nothing about where he was today.')],
 'H05-25':[L('Das Gewahrsamsprotokoll ist bei der Dienststelle geführt worden.','The custody record was maintained at the station.'),L('Sein anderer Vorgang bleibt bestehen. Das ist nicht unser heutiger Fall.','His other proceedings remain open. That is not our case tonight.')],
 'H05-26':[L('Das Fahrzeug wurde separat überprüft. Die Kollegen melden eine Abweichung.','The vehicle was checked separately. Officers report a discrepancy.'),L('Ich notiere das Ergebnis, auch wenn es einer früheren Annahme widerspricht.','I will record the result even though it contradicts an earlier assumption.')],
 'H05-27':[L('Der Betrugsvorgang gehört zu einem anderen Dezernat. Ich lasse die Akten getrennt.','The fraud matter belongs to another department. I will keep the files separate.'),L('Ein offenes Verfahren ist nicht dasselbe wie eine Verurteilung.','Open proceedings are not the same as a conviction.')],
 'H05-28':[L('Diese Anzeige ist über drei Jahre alt. Damals konnte niemand den Beschuldigten eindeutig benennen.','This complaint is over three years old. Nobody could identify the accused at the time.'),L('Die Kopie stammt aus der ursprünglichen Papierakte.','The copy comes from the original paper file.')],
 'H05-29':[L('Eine Angehörige wurde damals ausführlich befragt. Ich habe das Verwandtschaftsverhältnis aufgenommen.','A family member was interviewed at length. I have recorded the relationship.'),L('Sie wollte, dass die Ermittlungen weitergeführt werden. Das geht aus dem Protokoll hervor.','She wanted the inquiry to continue. That is clear from the record.')],
 'H05-30':[L('Der Einstellungsvermerk ist knapp. Für die Familie muss das damals ein furchtbarer Abschluss gewesen sein.','The closure note is brief. It must have been a terrible ending for the family.'),L('Die Entscheidung von 2001 bleibt Teil des historischen Vorgangs.','The 2001 decision remains part of the historical record.')],
 'H05-31':[L('Ich nehme nur den dokumentierten Inhalt in den Bericht auf. Emilys private Daten bleiben geschützt.','I will include only the documented content in the report. Emily’s private data remain protected.'),L('Die Nachrichten müssen im Zusammenhang mit der alten Anzeige gelesen werden.','The messages must be read in the context of the old complaint.')],
 'H05-32':[L('Ihre erste Befragung ist wortgetreu festgehalten. Ich habe die entscheidenden Aussagen separat notiert.','Her first interview is recorded verbatim. I noted the principal statements separately.'),L('Bislang ist das eine nicht unabhängig bestätigte Aussage.','So far that is an independently unconfirmed statement.')],
 'H05-33':[L('Eine alte Rechnung. Das erklärt den angegebenen Anlass, aber nicht unbedingt ihre tatsächliche Absicht.','An old invoice. That explains the stated reason, but not necessarily her actual intention.'),L('Wir haben einen belegten Austausch vor dem Tod. Ich trenne ihn von späteren Erinnerungen.','We have documented communication before the death. I am separating it from later recollections.')],
 'H05-34':[L('Ich lasse beide Versionen ihrer Aussage in der Akte. Keine wird nachträglich überschrieben.','I will retain both versions of her statement. Neither will be overwritten.'),L('Die Korrektur ist protokolliert. Sie ist für sich genommen noch kein Geständnis.','The correction is recorded. On its own it is not an admission.')],
 'H05-35':[L('Die zweite Beobachtung ist nicht präzise genug für eine sichere Personenidentifizierung.','The second observation is not precise enough for reliable personal identification.'),L('Ich habe die Einschränkungen des Zeugen ausdrücklich vermerkt.','I expressly recorded the witness’s limitations.')],
 'H05-36':[L('Das Zeitfenster ist vorläufig. Wenn eine Aussage nur einen Teil davon abdeckt, bleibt eine Lücke.','The time window is preliminary. If a statement covers only part of it, a gap remains.'),L('Die forensische Bewertung gehört den zuständigen Kollegen.','The forensic assessment belongs to the responsible specialists.')],
 'H05-37':[L('Die Übergabe der Asservate ist dokumentiert. Das Material bleibt in amtlicher Verwahrung.','The transfer of exhibits is documented. The material remains in official custody.'),L('Ein ausstehendes Ergebnis ist kein negatives Ergebnis.','A pending result is not a negative result.')],
 'H05-38':[L('Die Ergänzung stammt aus der Tatortprüfung, nicht aus einer weiteren Befragung.','The supplement comes from the scene review, not another interview.'),L('Ich halte den Abgleich als eigenständige Quelle fest.','I will retain the comparison as an independent source.')],
 'H05-39':[L('Das ist ein Verzeichnis, noch kein Nachweis über den Inhalt jeder Nachricht.','That is an index, not yet evidence of each message’s contents.'),L('Der Zeitabschnitt ist erfasst. Ich lasse auch die Routinenachrichten im Originalbestand.','The time period is recorded. I will retain the routine messages in the original collection too.')],
 'H05-40':[L('Ich habe die zweite Seite des Postfachindexes erhalten.','I received the second page of the mailbox index.'),L('Der Index zeigt verschiedene Nachrichtentypen. Die tatsächlichen Inhalte stehen in den jeweiligen Kopien.','The index shows different kinds of messages. Their actual contents are in the individual copies.')],
 'H05-41':[L('Die Dienststelle hat damals keine neuen Erkenntnisse gemeldet.','The station reported no new information at that time.'),L('Das Schreiben ist eine Rückmeldung zur alten Anzeige, keine Entscheidung zum heutigen Fall.','The letter is a response to the old complaint, not a decision on tonight’s case.')],
 'H05-42':[L('Das sieht nach gewöhnlicher Vertragskorrespondenz aus. Ich notiere den Eingang.','That appears to be routine policy correspondence. I will note receipt.'),L('Der Inhalt enthält keine direkte Angabe zum heutigen Vorgang.','The contents make no direct reference to tonight’s matter.')],
 'H05-43':[L('Diese Formulierungen sind ungewöhnlich. Ich habe noch keine gesicherte Erklärung dafür.','Those expressions are unusual. I do not have a verified explanation yet.'),L('Ich werde den Absender nicht ohne Überprüfung einer bestimmten Person zuordnen.','I will not attribute the sender to a particular person without verification.')],
 'H05-44':[L('Der Entwurf ist datiert. Er zeigt, womit Hollander sich damals beschäftigt hat.','The draft is dated. It shows what Hollander was looking into at the time.'),L('Eine persönliche Notiz ist nicht zwingend eine Nachricht an eine andere Person.','A personal note is not necessarily a message to another person.')],
 'H05-45':[L('Die Kollegen bestätigen die Echtheit dieser Korrespondenz.','The officers confirm the authenticity of this correspondence.'),L('Ich werde den Inhalt neben den Befragungsprotokollen aufbewahren.','I will retain the contents alongside the interview records.')],
 'H05-46':[L('Ein geplanter Dienst und tatsächliche Anwesenheit sind verschiedene Dinge.','Scheduled work and actual attendance are different things.'),L('Der Dienstplan allein bestätigt kein Alibi.','The schedule alone confirms no alibi.')],
 'H05-47':[L('Das Prüfergebnis ist deutlich. Ich kann den fehlenden Kontoeintrag nicht erklären.','The result is clear. I cannot explain the missing account entry.'),L('Ich habe die Rückmeldung unter ihrer ursprünglichen Referenz archiviert.','I archived the response under its original reference.')],
 'H05-48':[L('Die Freigabe wurde verweigert. Mehr steht offiziell nicht in der Antwort.','Authorization was denied. Officially, the response says no more.'),L('Ich bewahre die Mitteilung separat vom kriminalistischen Abschluss auf.','I will keep the notice separate from the criminal investigation conclusion.')],
 'H05-49':[L('Die Aussage ist dokumentiert. Die Prüfung bleibt Sache der zuständigen Ermittler.','The statement is documented. Verification remains the responsibility of the assigned investigators.'),L('Das Geständnis ersetzt nicht die Aufbewahrung der übrigen Belege.','The admission does not replace preservation of the other evidence.')],
 'H05-51':[L('Das ist die Übersicht des Fundbereichs. Keine Person ist darauf zu erkennen.','That is the overview of the discovery area. No person is visible.'),L('Die Aufnahme dokumentiert die Umgebung, nicht die Tat selbst.','The photograph documents the surroundings, not the offence itself.')],
 'H05-52':[L('Die drei Gegenstände sind in der Asservatenliste erfasst.','All three objects are included in the property inventory.'),L('Das Foto und die schriftliche Inventarisierung stimmen überein.','The photograph and written inventory agree.')],
 'H05-53':[L('Die eingeprägte Referenz ist auf der Detailaufnahme lesbar.','The stamped reference is legible in the close-up.'),L('Der Anhänger ist fotografisch dokumentiert.','The tag is documented photographically.')],
 'H05-54':[L('Die Kollegen haben den Wagen kontrolliert. Das Foto zeigt nicht, wer ihn zur fraglichen Zeit fuhr.','Officers inspected the car. The photo does not show who drove it at the relevant time.'),L('Die beschädigte Abdeckung ist sichtbar. Ich vermerke die Kontrollaufnahme als separate Quelle.','The damaged cover is visible. I will record the inspection photograph as a separate source.')],
 'H05-55':[L('Die Aufnahme enthält nur Umgebungsgeräusche.','The recording contains ambient sounds only.'),L('Es ist kein Gespräch darauf zu hören.','There is no conversation audible.')],
 'H05-56':[L('Das Funkgerät hat nur Trägersignale erfasst.','The radio recorded carrier signals only.'),L('Kein verständlicher Sprachinhalt. Ich bewahre die Aufnahme dennoch auf.','No intelligible speech. I will preserve the recording nonetheless.')],
 'H05-57':[L('Das ist der Raumton vor Beginn der Befragung.','That is the room tone before the interview.'),L('Der eigentliche Gesprächsinhalt steht im Protokoll.','The actual interview contents are in the transcript.')],
 'H05-58':[L('Der Schichtleiter war selbst an der Verladung beteiligt. Das ist mehr als ein Eintrag im Zeitsystem.','The supervisor worked on the loading himself. That is more than a time-system entry.'),L('Das Ladebuch stützt seine Erinnerung.','The loading book supports his recollection.')],
 'H05-59':[L('Das ist eine Auskunft aus eigener Beobachtung, nicht bloß ein Verwaltungsstatus.','That is a statement from personal observation, not just an administrative status.'),L('Die medizinischen Einzelheiten brauchen wir nicht. Die Zeitangabe genügt.','We do not need medical details. The timing is sufficient.')],
 'H05-60':[L('Der Kunde nennt beide Zeiten aus eigener Erinnerung.','The client gives both times from personal recollection.'),L('Der Auftraggeber bestätigt auch, dass Mercer nicht zwischendurch gegangen ist.','The client also confirms Mercer did not leave in between.')],
 'H05-61':[L('Die Dienststelle bestätigt, dass es keine Ausführung gab.','The station confirms there was no escorted departure.'),L('Jetzt lässt sich der gesamte Gewahrsam nachvollziehen.','Now the entire custody interval can be accounted for.')],
 'H05-62':[L('Die Kontrolle betrifft einen konkreten Wagen, nicht sämtliche Polos.','The inspection concerns a specific car, not every Polo.'),L('Die beiden Rückleuchten sind unbeschädigt.','Both rear lamps are undamaged.')],
 'H05-63':[L('Der Schaden sitzt an einer anderen Stelle. Das ist ein wichtiger Unterschied.','The damage is in a different location. That is an important distinction.'),L('Die Kontrolle sagt nichts darüber, wer zur fraglichen Zeit fuhr.','The inspection says nothing about who was driving at the relevant time.')],
 'H05-64':[L('Die Rechnung erklärt den Streit, aber noch nicht die Ereignisse am achten Oktober.','The invoice explains the dispute, not the events on October eighth.'),L('Ein offener Betrag ist ein Hintergrunddetail, kein Tatnachweis.','An outstanding payment is background, not proof of the offence.')],
 'H05-65':[L('Die alte Supportnachricht verbindet den Namen mit dem Alias. Sie stammt aus einem anderen Zusammenhang als die Anzeigen.','The old support message links the name to the alias. It comes from a different context than the complaints.'),L('Der Absender ist dokumentiert; die früheren Vorwürfe müssen getrennt geprüft werden.','The sender is documented; earlier allegations need separate examination.')],
 'H05-50':[L('Die Übergabe ist vorbereitet. Eine gerichtliche Entscheidung ist das nicht.','The handover is prepared. It is not a court decision.'),L('Die noch offenen Laborprüfungen stehen ausdrücklich im Vermerk.','The outstanding laboratory reviews are explicitly listed in the note.')]
};
const repeats=[
 L('Ist bereits in meiner Akte, Morgan.','Already in my file, Morgan.'),
 L('Bestätige erneut den Empfang. Am Inhalt hat sich nichts geändert.','Acknowledging receipt again. The contents have not changed.'),
 L('Die Kopie habe ich. Ich speichere kein zweites Exemplar desselben Belegs.','I have the copy. I will not file a second copy of the same exhibit.'),
 L('Das hatten wir vorhin. Die ursprüngliche Quelle bleibt vermerkt.','We had that earlier. The original source remains recorded.'),
 L('Verstanden. Es handelt sich um bereits übermitteltes Material.','Understood. This is previously submitted material.'),
 L('Ich habe meine Notizen überprüft. Der Datensatz ist vorhanden.','I checked my notes. The record is already there.'),
 L('Der Beleg ist nicht verloren gegangen.','The exhibit has not been lost.'),
 L('Ich bestätige die frühere Übermittlung.','I confirm the previous submission.')
];
const batches=[
 L('Unterlagen angekommen. Ich dokumentiere die Quellen getrennt.','Material received. I am recording the sources separately.'),
 L('Ich habe die Zusammenstellung erhalten. Ich behandle sie als einen gemeinsamen Vorgang.','I received the collection. I am treating it as a single submission.'),
 L('Die Unterlagen sind lesbar. Ihre Schlussfolgerung wird anhand der Quellen geprüft.','The material is legible. Your conclusion will be assessed against the sources.'),
 L('Ich habe den Abgleich in meiner Arbeitsakte festgehalten.','I recorded the comparison in my working file.'),
 L('Mehrere Quellen, verstanden. Ich trenne bestätigte Angaben von Vermutungen.','Several sources, understood. I am separating confirmed details from assumptions.'),
 L('Das Paket ist angekommen. Ich nehme keine weiteren Annahmen ohne Beleg vor.','The packet arrived. I will not make further assumptions without support.')
];
const trustLow=[
 L('Ich möchte die nächste Übermittlung sauber dokumentiert haben, Morgan.','I want the next submission properly documented, Morgan.'),
 L('Wir haben einige nicht bestätigte Spuren. Ich werde Ihre Unterlagen einzeln prüfen.','We have several unconfirmed leads. I will review your material individually.'),
 L('Ich bin noch nicht überzeugt. Der Vorgang bleibt offen.','I am not convinced yet. The matter remains open.'),
 L('Das ist keine bestätigte Feststellung. So halte ich es auch fest.','That is not a confirmed finding. I will record it as such.')
];
const trustHigh=[
 L('Ihre Unterlagen sind bisher sauber nachvollziehbar.','Your material has been traceable so far.'),
 L('Danke, Morgan. Die getrennten Quellen helfen uns.','Thank you, Morgan. Keeping the sources separate helps us.'),
 L('Ich weiß Ihre Sorgfalt zu schätzen.','I appreciate your care.'),
 L('Gut dokumentiert. Ich nehme das in den Vorgang auf.','Well documented. I will add it to the file.')
];
const person=[
 L('Die Personalakte ist angekommen. Ein Name allein beweist keine Beteiligung.','The personnel record arrived. A name alone establishes no involvement.'),
 L('Ich habe die Angaben zur Person erfasst.','I recorded the personal details.'),
 L('Die Registerdaten sind eine Momentaufnahme. Ich behandle sie nicht als Aussage eines Zeugen.','Registry data are a snapshot. I do not treat them as witness testimony.'),
 L('Der Datensatz wird als Rechercheergebnis dokumentiert.','The record will be documented as a research result.'),
 L('Der registrierte Wohnort ist kein Nachweis des aktuellen Aufenthalts.','The registered address does not establish current whereabouts.'),
 L('Ich kann aus diesen Angaben allein keinen begründeten Tatverdacht ableiten.','I cannot establish reasonable suspicion from these details alone.')
];
const vehicle=[
 L('Ich habe den Fahrzeugdatensatz erhalten.','I received the vehicle record.'),
 L('Zulassung und tatsächliche Nutzung sind unterschiedliche Dinge.','Registration and actual use are different things.'),
 L('Das Register ist eine Quelle neben den Aussagen.','The registry is one source alongside the statements.'),
 L('Ich notiere die Fahrzeugmerkmale ohne eine Person vorschnell zuzuordnen.','I am noting the vehicle features without prematurely attributing them to a person.'),
 L('Das ist eine registrierte Angabe, keine unabhängige Sichtung.','That is a registry detail, not an independent sighting.'),
 L('Der Datensatz wird zur Vergleichsliste hinzugefügt.','The record will be added to the comparison list.')
];
const other=[
 L('Ich nehme das als eigenständige Quelle auf.','I will record that as a separate source.'),
 L('Empfang bestätigt. Ich dokumentiere keine Schlussfolgerung, die daraus nicht hervorgeht.','Receipt confirmed. I will document no conclusion not supported by it.'),
 L('Das Material bleibt im Vorgang verfügbar.','The material remains available in the file.'),
 L('Ich notiere den Bezug und die ursprüngliche Herkunft.','I am noting the reference and original origin.'),
 L('Verstanden. Die Information ist aufgenommen.','Understood. The information is recorded.'),
 L('Der Eintrag liegt jetzt in meiner Arbeitsakte.','The entry is now in my working file.')
];
function choose(pool:readonly Localized[],seed:number):Localized{return pool[Math.abs(seed)%pool.length];}
export function investigationReply(s:InvestigationState,fresh:readonly Clue[],chosen:readonly Clue[],specific:Readonly<Record<string,Localized[]>>,basic:Readonly<Record<string,Localized>>):Localized[]{
 const count=s.submissions.length;
 if(!fresh.length)return [choose(repeats,s.submissions.filter(x=>x.ids.some(id=>chosen.some(c=>c.id===id))).length)];
 if(fresh.length>1){const response=[choose(batches,count)];if(s.trust<35)response.push(choose(trustLow,count));return response;}
 const c=fresh[0],pool=c.source==='evidence'?exhibitDialogue[c.recordId]:undefined;
 const options=[...(basic[c.id]?[basic[c.id]]:[]),...(specific[c.id]??[]),...(pool??[])];
 const result=[choose(options.length?options:c.source==='vehicle'?vehicle:c.source==='person'?person:other,count)];
 if(!options.length&&count%4===0&&s.trust<35)result.push(choose(trustLow,count));
 else if(!options.length&&count%5===0&&s.trust>=75)result.push(choose(trustHigh,count));
 return result;
}
