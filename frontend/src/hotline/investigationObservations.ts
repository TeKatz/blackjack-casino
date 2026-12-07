import type {Localized} from './hotlineContent';
import type {Clue,InvestigationState} from './hotlineInvestigation';
const L=(de:string,en:string):Localized=>[de,en];
export type ObservationOption={id:string;value:Localized};
export type ObservationDefinition={recordId:string;kind:'image'|'audio';question:Localized;options:readonly ObservationOption[]};
const option=(id:string,de:string,en:string):ObservationOption=>({id,value:L(de,en)});
const cadence=[option('short-long','Drei Impulse: kurze, dann längere Pause','Three pulses: short gap, then longer gap'),option('long-short','Drei Impulse: längere, dann kurze Pause','Three pulses: longer gap, then short gap'),option('equal','Drei Impulse mit gleichmäßigen Abständen','Three equally spaced pulses'),option('two','Zwei getrennte Impulse','Two distinct pulses'),option('uncertain','Keine eindeutige Beobachtung','No clear observation')];
export const observationDefinitions:readonly ObservationDefinition[]=[
 {recordId:'H05-53',kind:'image',question:L('Ablesbare Kennzeichnung','Readable identifier'),options:[option('2048','IT-2048','IT-2048'),option('2084','IT-2084','IT-2084'),option('2018','IT-2018','IT-2018'),option('2071','IT-2071','IT-2071'),option('uncertain','Nicht eindeutig lesbar','Not clearly legible')]},
 {recordId:'H05-54',kind:'image',question:L('Erkennbares Fahrzeugmerkmal','Visible vehicle feature'),options:[option('left-lamp','Linke Rückleuchtenabdeckung beschädigt','Left rear lamp cover damaged'),option('right-lamp','Rechte Rückleuchtenabdeckung beschädigt','Right rear lamp cover damaged'),option('bumper','Schaden am Stoßfänger','Bumper damage'),option('none','Kein entsprechender Schaden sichtbar','No corresponding damage visible'),option('uncertain','Nicht eindeutig erkennbar','Not clearly discernible')]},
 {recordId:'H05-66',kind:'audio',question:L('Zeitliche Folge der Impulse','Pulse timing pattern'),options:cadence},
 {recordId:'H05-67',kind:'audio',question:L('Zeitliche Folge der Impulse','Pulse timing pattern'),options:cadence}
];
export type Observation={id:string;range?:{start:number;end:number}};
export const observationClues:readonly Clue[]=observationDefinitions.flatMap(d=>d.options.map(o=>({id:'obs:'+d.recordId+':'+o.id,source:'evidence' as const,recordId:d.recordId,label:L('Eigene Beobachtung – '+d.question[0],'Personal observation – '+d.question[1]),value:o.value})));
export const observationDefinition=(id:string)=>observationDefinitions.find(d=>d.recordId===id);
export function observationClueId(recordId:string,optionId:string){return 'obs:'+recordId+':'+optionId;}
export function validObservation(o:unknown):o is Observation{
 if(!o||typeof o!=='object')return false;
 const a=o as Observation,c=observationClues.find(c=>c.id===a.id),d=c&&observationDefinition(c.recordId);if(!d)return false;
 return d.kind==='image'?a.range===undefined:!!a.range&&Number.isFinite(a.range.start)&&Number.isFinite(a.range.end)&&a.range.start>=0&&a.range.end<=8&&a.range.end-a.range.start>=.2;
}
export function recordObservation(s:InvestigationState,recordId:string,optionId:string,range?:Observation['range']):InvestigationState{
 if(!s.connected||s.report)return s;
 const d=observationDefinition(recordId),id=observationClueId(recordId,optionId);
 if(!d||!d.options.some(o=>o.id===optionId)||d.kind==='image'&&!s.layout?.marks[recordId])return s;
 const next:Observation={id,...(range?{range}:{})};if(!validObservation(next))return s;
 const prior=s.observations??[];
 if(prior.at(-1)?.id===id&&JSON.stringify(prior.at(-1))===JSON.stringify(next))return s;
 return {...s,observations:[...prior.filter(o=>o.id!==id),next]};
}

// Keep older notes for the transcript and board, but use only the last unambiguous
// submission per original recording for inference. A conflicting batch proves neither.
export function currentObservationIds(submissions:readonly {ids:readonly string[]}[]):string[]{
 const current=new Map<string,string>();
 for(const entry of submissions){const groups=new Map<string,string[]>();for(const id of entry.ids){if(!id.startsWith('obs:'))continue;const recordId=id.split(':')[1];groups.set(recordId,[...(groups.get(recordId)??[]),id]);}for(const [recordId,ids] of groups){if(ids.length===1)current.set(recordId,ids[0]);else current.delete(recordId);}}
 return [...current.values()];
}
export function hasConflictingObservations(ids:readonly string[]){const sources=ids.filter(id=>id.startsWith('obs:')).map(id=>id.split(':')[1]);return new Set(sources).size!==sources.length;}
