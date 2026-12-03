import {StatusGlyph} from './GambitHud';

type Language='en'|'de';
export type ClassRule={id:number;kind:string;amount:number};
export type Archetype={hero:number;starter:number;name:string;nameDe:string;description:string;descriptionDe:string;deck:number[];synergies:number[]};
export type ClassRun={balanceVersion?:number;hero:number;starter?:number;classVersion?:number;archetypeTriggers?:number;classResource?:number;reagent?:string;classEvent?:string;classEventAmount?:number};
const names=[['Resolve','Entschlossenheit'],['Combo','Kombo'],['Arcane charge','Arkane Ladung'],['Reagents','Reagenzien']];
const shortNames=[['Resolve','Entschl.'],['Combo','Kombo'],['Charge','Ladung']];
const icons=['shield','blade','spark','flask'];
const reagentNames:Record<string,[string,string,string]>={toxin:['Toxin','Toxin','flask'],catalyst:['Catalyst','Katalysator','spark'],essence:['Essence','Essenz','heart']};
const localized=(pair:readonly string[],language:Language)=>pair[language==='de'?1:0];
export const className=(hero:number,language:Language)=>localized(names[hero]??names[0],language);
export function classDescription(hero:number,language:Language,starter?:number,balanceVersion=0){
 const details=[
  ['Gain Resolve from defensive and setup cards and each attack you absorb with Block. Finishers consume it for +2 damage per point. Max 6.','Erhalte Entschlossenheit durch defensive und Aufbaukarten und jeden Angriff, den du mit Block abfängst. Finisher verbrauchen sie für +2 Schaden je Punkt. Max. 6.'],
  ['Build up to 5 Combo with setup cards. Finishers consume all points for +3 damage each.','Sammle bis zu 5 Kombopunkte mit Aufbaukarten. Finisher verbrauchen alle Punkte für jeweils +3 Schaden.'],
  ['Build up to 5 Arcane charges. Discharge spells consume them for +2 damage each; spending at least 3 refunds 1 energy.','Sammle bis zu 5 arkane Ladungen. Entladungen verbrauchen sie für +2 Schaden je Punkt; ab 3 verbrauchten Ladungen erhältst du 1 Energie zurück.'],
  ['Store one reagent. Mixing two different types triggers a reaction: Toxin + Catalyst = 5 Poison on the selected living foe; Toxin + Essence = 6 Block; Catalyst + Essence = 1 Energy.','Speichere ein Reagenz. Zwei verschiedene Typen reagieren: Toxin + Katalysator = 5 Gift auf das gewählte lebende Ziel; Toxin + Essenz = 6 Block; Katalysator + Essenz = 1 Energie.']
 ];
 if(hero===1&&balanceVersion>=2)return language==='de'?'Sammle bis zu 5 Kombopunkte. Finisher verbrauchen alle Punkte für +2 Schaden je Punkt.':'Build up to 5 Combo. Finishers consume all points for +2 damage each.';
 if(hero===3&&starter!==undefined){const poison=starter===0?4:starter===1&&balanceVersion>=2?2:3,block=starter===1?(balanceVersion>=1?3:5):4;return language==='de'?`Toxin + Katalysator = ${poison} Gift; Toxin + Essenz = ${block} Block; Katalysator + Essenz = 1 Energie. Mischungen lösen einmal je Karte aus.`:`Toxin + Catalyst = ${poison} Poison; Toxin + Essence = ${block} Block; Catalyst + Essence = 1 Energy. Reactions resolve once per card.`;}
 return localized(details[hero]??details[0],language);
}
export function classCardLabel(rule:ClassRule|undefined,hero:number,language:Language,resource?:number,starter?:number,balanceVersion=0){
 if(!rule||rule.kind==='none')return null;
 const de=language==='de',name=localized(shortNames[hero]??shortNames[0],language);
 if(rule.kind==='gain')return {text:'+'+rule.amount+' '+name,detail:de?'Erhalte '+rule.amount+' '+className(hero,language)+' (bis zum Maximum).':'Gain '+rule.amount+' '+className(hero,language)+' (up to the cap).',icon:icons[hero]};
 if(rule.kind==='spend')return {text:resource!==undefined&&resource>0?'+'+resource*rule.amount+' '+(de?'Bonusschaden':'bonus damage'):(de?'Verbraucht ':'Spend ')+name,detail:(de?'Verbraucht alle Punkte: +':'Spend all points: +')+rule.amount+(de?' Schaden je Punkt.':' damage per point.')+(hero===2?(de?' Ab 3 Punkten +1 Energie.':' At 3+ points, refund 1 energy.'):'')+(resource!==undefined?(de?' Aktueller Bonus: ':' Current bonus: ')+resource*rule.amount:''),icon:icons[hero]};
 const reagent=reagentNames[rule.kind];
 return reagent?{text:localized(reagent,language),detail:(de?'Reagenz: ':'Reagent: ')+localized(reagent,language)+'. '+classDescription(3,language,starter,balanceVersion),icon:reagent[2]}:null;
}
export function classEventText(run:ClassRun,language:Language){
 const n=run.classEventAmount??0,de=language==='de';
 switch(run.classEvent){
  case 'gain':return '+'+n+' '+className(run.hero,language);
  case 'spend':return (de?'Verbraucht: ':'Spent: ')+n+(run.hero===2&&n>=3?(de?' · +1 Energie':' · +1 Energy'):'');
  case 'store':return de?'Reagenz gespeichert':'Reagent stored';
  case 'toxic':return (de?'Giftreaktion: +':'Toxic reaction: +')+n+(de?' Gift':' Poison');
  case 'neutralize':return (de?'Neutralisierung: +':'Neutralization: +')+n+' Block';
  case 'distill':return (de?'Destillation: +':'Distillation: +')+n+(de?' Energie':' Energy');
  default:return '';
 }
}
export function ClassIdentity({run,language,archetype,projectedResource,projectedReagent}:{run:ClassRun;language:Language;archetype?:Archetype;projectedResource?:number;projectedReagent?:string}){
 const de=language==='de',cap=run.hero===0?6:run.hero===3?0:5,resource=run.classResource??0,detail=classDescription(run.hero,language,run.classVersion===1?run.starter:undefined,run.balanceVersion??0)+(archetype?' · '+localized([archetype.description,archetype.descriptionDe],language):''),event=classEventText(run,language);
 const reagent=run.reagent??'none',reagentName=reagentNames[reagent];
 return <div className={'gambit-class-identity class-'+run.hero} title={detail} tabIndex={0} aria-label={className(run.hero,language)+'. '+detail}>
  <div className="gambit-class-heading"><StatusGlyph kind={icons[run.hero]}/><strong>{className(run.hero,language)}</strong>{cap>0&&<b>{resource}/{cap}</b>}</div>
  {cap>0?<div className="gambit-class-pips" aria-hidden="true">{Array.from({length:cap},(_,i)=><i key={i} className={(i<resource?'filled':'')+(projectedResource!==undefined&&i<resource&&i>=projectedResource?' forecast-spend':projectedResource!==undefined&&i>=resource&&i<projectedResource?' forecast-gain':'')}/>)}</div>:<div className="gambit-reagent-row">{Object.entries(reagentNames).map(([key,v])=><span key={key} className={(key===reagent?'stored':'')+(projectedReagent!==undefined&&projectedReagent!==reagent&&key===projectedReagent?' forecast-gain':'')} title={localized(v,language)}><StatusGlyph kind={v[2]}/>{localized(v,language)}</span>)}</div>}
  {archetype&&<small className="gambit-archetype-state" title={localized([archetype.description,archetype.descriptionDe],language)}>{localized([archetype.name,archetype.nameDe],language)} · {run.archetypeTriggers?(de?'Verbraucht':'Used'):(de?'Bereit':'Ready')}</small>}
  <small className="gambit-class-event" aria-live="polite">{event||(cap>0?(de?'Kampfressource':'Combat resource'):reagentName?(de?'Gespeichert: ':'Stored: ')+localized(reagentName,language):(de?'Noch kein Reagenz':'No reagent stored'))}</small>
 </div>;
}
