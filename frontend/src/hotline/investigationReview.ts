import type {Localized} from './hotlineContent';
import type {InvestigationState} from './hotlineInvestigation';
const L=(de:string,en:string):Localized=>[de,en];
export function outstandingEvidence(s:InvestigationState):Localized[]{
 const has=(id:string)=>s.flags.includes(id),sent=new Set(s.submissions.flatMap(x=>x.ids)),missing:Localized[]=[];
 if(has('admission'))return missing;
 if(!has('time-window'))missing.push(L('Tatzeit: Der vorläufige forensische Befund wurde noch nicht ausgewertet und übermittelt.','Time of death: the preliminary forensic assessment has not been evaluated and submitted.'));
 if(!has('motive'))missing.push(has('history-open')?L('Motiv: Die historische Anzeige, die Angehörigenbeziehung und der damalige Verfahrensausgang müssen zusammen belegt werden.','Motive: connect the historical complaint, family relationship and outcome of the earlier case.'):L('Motiv: Ein möglicher Zusammenhang mit früheren Vorgängen ist noch nicht ausreichend belegt.','Motive: a possible connection to earlier proceedings is not yet sufficiently supported.'));
 if(!has('scene-link'))missing.push(has('vehicle-lead')?L('Tatortbezug: Der Fahrzeugtreffer muss durch einen unabhängigen Vergleich und die Halterzuordnung gestützt werden.','Scene connection: corroborate the vehicle match with an independent comparison and keeper association.'):L('Tatortbezug: Zeugenaussagen und passende Registermerkmale müssen abgeglichen werden.','Scene connection: compare witness accounts with matching registry details.'));
 if(!has('contradiction'))missing.push(has('followup-requested')?L('Aussagen: Die ergänzende Befragung wurde noch nicht als Widerspruch dokumentiert.','Statements: the follow-up interview has not yet been documented as a contradiction.'):has('tina-checked')?L('Aussagen: Gleichen Sie die erste Befragung mit der gesicherten Korrespondenz ab.','Statements: compare the initial interview with the verified correspondence.'):L('Aussagen: Die Anwesenheit und die Angaben einer verdächtigen Person sind noch nicht unabhängig überprüft.','Statements: a suspect’s whereabouts and account have not yet been independently verified.'));
 if(has('tina-checked')&&!sent.has('doc:H05-35'))missing.push(L('Zeugen: Die ergänzende Beobachtung am Fundort fehlt in den übermittelten Belegen.','Witnesses: the additional observation at the scene is missing from the submitted evidence.'));
 if(has('followup-requested')&&!sent.has('doc:H05-38'))missing.push(L('Tatortprüfung: Der ergänzende Abgleich mit den Zeugenaussagen fehlt.','Scene review: the follow-up comparison with witness accounts is missing.'));
 return missing;
}
