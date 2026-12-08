import type {Localized} from './hotlineContent';
import type {InvestigationState,Line} from './hotlineInvestigation';
const L=(de:string,en:string):Localized=>[de,en];
const beats:readonly {after:number;lines:Localized[]}[]=[
 {after:4,lines:[L('Einen Moment, ich muss kurz den Kollegen antworten.','One moment, I need to answer the team.'),L('So. Die Leitung steht noch. Arbeiten Sie in Ihrem Tempo weiter.','Right. The line is still open. Keep working at your own pace.')]},
 {after:9,lines:[L('Entschuldigen Sie das Papiergeraschel. Der Drucker hier macht heute mehr Arbeit als er uns abnimmt.','Sorry about the rustling. The printer here has been more trouble than help tonight.')]},
 {after:15,lines:[L('Ich hole mir gerade den dritten Kaffee. Keine Eile auf Ihrer Seite.','I am on my third coffee. No rush on your side.')]},
 {after:23,lines:[L('Die Ablösung ist auf dem Flur. Ich bleibe an der Leitung, bis Sie mit Ihrer Auswertung fertig sind.','The relief team is in the corridor. I will stay on the line until you finish your review.')]},
 {after:32,lines:[L('Meine Arbeitskopie wird langsam dicker. Gut, dass wir die Originale getrennt behalten.','My working copy is getting rather thick. Good thing we are keeping the originals separate.')]},
 {after:44,lines:[L('Die Kollegen wissen, dass ich heute später rauskomme. Machen Sie Ihre Arbeit ordentlich, nicht schnell.','The team knows I will be out late tonight. Do your work carefully, not quickly.')]}
];
export function conversationBeats(s:InvestigationState,freshCount:number,newFlags:readonly string[]):Line[]{
 if(!freshCount)return [];
 const seen=new Set<string>();let before=0;
 for(const entry of s.submissions){const fresh=entry.ids.some(id=>!seen.has(id));entry.ids.forEach(id=>seen.add(id));if(fresh)before++;}
 const lines:Line[]=[];const beat=beats.find(b=>b.after===before+1);
 if(beat&&!newFlags.includes('admission'))lines.push(...beat.lines.map(text=>({speaker:'cross' as const,text,kind:'aside' as const})));
 if(newFlags.includes('internal-revealed'))lines.push({speaker:'cross',kind:'aside',text:L('… Entschuldigen Sie. Ich habe gerade die Tür geschlossen.','… Sorry. I just closed the door.')});
 return lines;
}
