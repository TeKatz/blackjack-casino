import {upgradedCard} from './gambitCardRules';
export type CardMechanic={innate?:boolean;ethereal?:boolean;xCost?:boolean;scry?:number;discover?:boolean;transform?:boolean;echo?:boolean;channel?:number;stance?:string;evasion?:number};
export type CombatEvent={turn:number;kind:string;slot:number;card:number;amount:number;secondary:number;detail:string};
type Language='en'|'de';
export const negativeCard=(id:number)=>id>=320&&id<=322;
export const upgradeableCard=(id:number)=>id>=0&&id<320&&!upgradedCard(id);
export function mechanicLabels(id:number,m:CardMechanic|undefined,up:boolean,language:Language):string[]{
 const de=language==='de',t=(en:string,ger:string)=>de?ger:en,labels:string[]=[];
 if(negativeCard(id))labels.push(t('Unplayable','Nicht spielbar'));
 if(id===322)labels.push(t('Lose 2 HP if held at turn end','−2 LP am Zugende auf der Hand'));
 if(m?.innate)labels.push(t('Innate: opening hand','Angeboren: Starthand'));
 if(m?.ethereal)labels.push(t('Ethereal: exhaust if unplayed','Ätherisch: verfällt am Zugende'));
 if(m?.xCost)labels.push(t('X: spend all energy (up to 6 hits)','X: alle Energie (max. 6 Treffer)'));
 if(m?.scry)labels.push(t('Scry','Vorausschau')+' '+Math.min(3,m.scry+(up?1:0)));
 if(m?.discover)labels.push(t('Discover 1 of 3 cards','Entdecke 1 von 3 Karten'));
 if(m?.transform)labels.push(t('Transform a card this battle','Verwandle eine Karte für diesen Kampf'));
 if(m?.echo)labels.push(t('Echo: repeat next non-power card effects','Echo: nächste Nicht-Macht-Karte wirkt doppelt'));
 if(m?.channel)labels.push(t('Next turn energy +','Nächster Zug: Energie +')+m.channel);
 if(m?.evasion)labels.push(t('Evade next hit ×','Nächsten Treffer ausweichen ×')+m.evasion);
 if(m?.stance==='guard')labels.push(t('Guard: +2 card Block, −10% attack damage','Schutz: +2 Kartenblock, −10% Angriffsschaden'));
 if(m?.stance==='assault')labels.push(t('Assault: +2 damage dealt and taken per hit','Angriff: +2 ausgeteilter und erlittener Schaden je Treffer'));
 if(m?.stance==='neutral')labels.push(t('Return to neutral stance','Zur neutralen Haltung wechseln'));
 return labels;
}
export function choiceTitle(kind:string,language:Language){
 const de=language==='de';
 return kind==='scry'?(de?'Vorausschau':'Scry'):kind==='discover'?(de?'Entdecken':'Discover'):(de?'Verwandeln':'Transform');
}
export function choiceHelp(kind:string,language:Language){
 const de=language==='de';
 return kind==='scry'?(de?'Wähle Karten zum Ablegen. Die übrigen werden in gezeigter Reihenfolge gezogen.':'Discard selected cards. Remaining cards are drawn in the displayed order.'):kind==='discover'?(de?'Wähle eine zusätzliche Karte für diesen Kampf.':'Choose an extra card for this battle.'):(de?'Ersetze eine Handkarte bis zum Kampfende durch eine zufällige Karte gleicher Seltenheit.':'Replace a hand card with a random card of the same rarity for this battle.');
}
export function combatEventText(e:CombatEvent,language:Language,card:(id:number)=>string,foe:(slot:number)=>string,equipment?:(kind:string,id:number)=>string){
 const de=language==='de',t=(en:string,ger:string)=>de?ger:en,c=e.card>=0?card(e.card):'',target=e.slot>=0?foe(e.slot):t('You','Du'),signed=e.amount>=0?'+'+e.amount:String(e.amount);
 switch(e.kind){
 case 'encounter':return t('Encounter started','Kampf begonnen')+' · '+e.amount+' '+t('enemies','Gegner');
 case 'play':return c+' · '+e.amount+' '+t('energy spent','Energie verbraucht');
 case 'hit':return c+' → '+target+': −'+e.amount+' HP · −'+e.secondary+' '+t('Block','Block');
 case 'enemyHit':return target+' → '+t('you','dich')+': −'+e.amount+' HP · '+e.secondary+' '+t('blocked','geblockt');
 case 'draw':case 'innate':return t('Draw: ','Gezogen: ')+c;
 case 'poisonApplied':case 'weakApplied':case 'vulnerableApplied':return target+' · +'+e.amount+' '+(e.kind==='poisonApplied'?t('Poison','Gift'):e.kind==='weakApplied'?t('Weak','Schwäche'):t('Vulnerable','Verwundbar'));
 case 'poisonTick':return target+' · −'+e.amount+' HP ('+t('poison','Gift')+')';
 case 'health':case 'block':case 'energy':return c+' · '+signed+' '+(e.kind==='health'?'HP':e.kind==='block'?'Block':t('Energy','Energie'));
 case 'ethereal':case 'exhaust':return c+' · '+t('Exhausted','Verbraucht');
 case 'power':return c+' · '+t('Power activated','Macht aktiviert');
 case 'choice':return c+' · '+choiceTitle(e.detail,language);
 case 'scryDiscard':return t('Discarded: ','Abgelegt: ')+c;
 case 'discover':return t('Discovered: ','Entdeckt: ')+c;
 case 'transform':return card(e.secondary)+' → '+c;
 case 'echo':return c+' · '+t('Echo triggered','Echo ausgelöst');
 case 'potion':return t('Potion used','Trank benutzt')+' · '+(equipment?.('potion',e.amount)??e.amount)+(e.slot>=0?' → '+target:'');
 case 'guardian':return target+' · '+({dealerSummon:t('Deal a hand','Neue Hand'),dealerCollect:t('Collect debt','Schulden eintreiben'),ash:t('Ash ritual','Ascheritual'),timeLock:t('Time lock','Zeitsperre'),prism:t('Prismatic ward','Prismaschild'),edict:t('Royal edict','Königlicher Erlass'),finalWager:t('Final wager','Letzter Einsatz')} as Record<string,string>)[e.detail]+' · '+e.amount;
 case 'ward':return target+' · '+t('Prism absorbed half the hit','Prisma halbierte den Treffer');
 case 'timeDebt':return t('Time lock: −','Zeitsperre: −')+e.amount+' '+t('Energy','Energie');
 case 'wager':return t('Wager penalty','Einsatzstrafe')+' · −'+e.amount+' HP';
 case 'relic':return t('Relic triggered','Relikt ausgelöst')+' · '+(equipment?.('relic',e.amount)??e.amount);
 case 'archetype':return t('Archetype triggered: ','Archetyp ausgelöst: ')+({block:t('Block','Block'),damage:t('Damage','Schaden'),blockDraw:t('Block and draw','Block und Kartenziehen'),poison:t('Poison','Gift'),evasion:t('Evasion','Ausweichen'),channel:t('Channel','Kanalisierung'),cleanse:t('Cleanse','Reinigen'),draw:t('Draw','Ziehen')} as Record<string,string>)[e.detail]+' · '+e.amount;
 case 'playerStatus':return target+' · '+({weak:t('Weak','Schwäche'),poison:t('Poison','Gift'),frost:t('Frost','Frost')} as Record<string,string>)[e.detail]+' '+e.amount;
 case 'echoReady':return t('Echo ready','Echo bereit');
 case 'channel':case 'channelRelease':return t('Channel','Kanalisierung')+' · '+e.amount;
 case 'stance':return t('Stance: ','Haltung: ')+(e.detail==='guard'?t('Guard','Schutz'):e.detail==='assault'?t('Assault','Angriff'):t('Neutral','Neutral'));
 case 'evasion':return t('Evasion','Ausweichen')+' · '+e.amount;
 case 'evade':return t('Evaded attack: ','Angriff ausgewichen: ')+e.amount;
 case 'curseDamage':return c+' · −'+e.amount+' HP';
 case 'statusCard':return t('Status added: ','Status hinzugefügt: ')+c;
 case 'cleanse':return c+' · '+t('Cleansed','Gereinigt');
 case 'shatter':return c+' · '+target+' · '+t('Ward shattered','Schutz gebrochen');
 case 'reflection':return t('Reflection','Reflexion')+' · −'+e.amount+' HP';
 case 'support':return target+' · '+(({guard:t('Guard','Block'),fortify:t('Fortify','Verstärken'),heal:t('Heal','Heilen'),rally:t('Rally','Stärken'),mirror:t('Mirror','Spiegel'),summon:t('Summon','Beschwören')} as Record<string,string>)[e.detail]??t('Support','Unterstützung'))+' '+e.amount;
 case 'startTurn':return t('Turn started','Zug begonnen');
 case 'endTurn':return t('Turn ended','Zug beendet');
 case 'victory':return t('Victory','Sieg');
 case 'defeat':return t('Defeat','Niederlage');
 default:return c||t('Combat effect','Kampfeffekt');
 }
}
