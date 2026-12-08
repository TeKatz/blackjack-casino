import {StatusGlyph} from './GambitHud';
import type {CombatFoe} from './gambitAssets';
import type {FoeForecast} from './gambitBattleForecast';
type Language='en'|'de';
export type EnemyProfile={id:number;role:string;roleDe:string;description:string;descriptionDe:string};
const moves:Record<string,[string,string,string]>={attack:['Attack','Angriff','blade'],heavy:['Heavy strike','Schwerer Schlag','blade'],weaken:['Weaken','Schwächen','moon'],guard:['Guard','Blocken','shield'],fortify:['Fortify','Gruppenschutz','shield'],heal:['Heal allies','Verbündete heilen','heart'],rally:['Rally','Stärken','flame'],poison:['Venom','Giftangriff','flask'],freeze:['Frost','Frost','spark'],double:['Double strike','Doppelschlag','blade'],judgment:['Judgment','Urteil','eye'],mirror:['Mirror ward','Spiegelwall','shield'],summon:['Summon','Verstärkung','crown'],dealerSummon:['Deal a hand','Neue Hand','crown'],dealerCollect:['Collect debt','Schulden eintreiben','flame'],ash:['Ash ritual','Ascheritual','flask'],timeLock:['Time lock','Zeitsperre','spark'],prism:['Prismatic ward','Prismaschild','shield'],edict:['Royal edict','Königlicher Erlass','crown'],finalWager:['Final wager','Letzter Einsatz','eye']};
export function enemyIntent(f:CombatFoe,language:Language,ascension=0){
 const de=language==='de',kind=f.intent??'attack',move=moves[kind]??moves.attack,n=f.intentAmount??0,extra=f.intentExtra??0,hits=f.intentHits??1;
 const attack=['attack','heavy','weaken','poison','freeze','double','judgment'].includes(kind);
 let detail=attack?(de?'Schaden: ':'Damage: ')+(hits>1?hits+' × ':'')+n:move[de?1:0]+': '+n;
 if(kind==='weaken')detail+=' · '+Math.max(1,extra)+(de?' Zug/Züge Schwäche':' turn(s) Weak');
 if(kind==='poison')detail+=' · +'+extra+(de?' Spielergift':' player Poison');
 if(kind==='freeze')detail+=de?' · Nächste Karte kostet +1 Energie':' · Next card costs +1 Energy';
 if(kind==='judgment')detail+=de?' · Steigt mit bis zu 4 Karten':' · Scales with up to 4 cards';
 if(kind==='mirror')detail+=de?' · '+extra+' Block; nächster Schadenskartentreffer reflektiert '+n:' · '+extra+' Block; reflects '+n+' on next damaging card';
 if(kind==='summon')detail=de?'Ruft einen Gegner mit '+n+' LP (einmalig)':'Summons one enemy with '+n+' HP (once)';
 if(kind==='fortify')detail=de?'Alle lebenden Gegner erhalten '+n+' Block':'All living foes gain '+n+' Block';
 if(kind==='heal'||kind==='rally')detail+=de?' · Verbündete, allein sich selbst':' · Allies, or self when alone';
 const specials:Record<string,[string,string]>={dealerSummon:[`Summon a guard with ${n} HP`,`Ruft eine Wache mit ${n} LP`],dealerCollect:[`Gain ${n} Power (more with living allies)`,`Erhält ${n} Kraft (mehr mit lebenden Verbündeten)`],ash:[`Apply ${n} player Poison, remove 3 own Poison, gain 5 Block`,`Fügt ${n} Spielergift zu, entfernt 3 eigenes Gift, erhält 5 Block`],timeLock:[`Next turn: lose ${n} Energy${extra===3?', add Dazed':''}`,`Nächster Zug: −${n} Energie${extra===3?', Benommen ins Deck':''}`],prism:[`Gain ${n} Block, reflect ${n}, halve next direct hit`,`Erhält ${n} Block, reflektiert ${n}, halbiert nächsten direkten Treffer`],edict:[`Gain ${n} Power, add Wound${extra===3?', apply Weak':''}`,`Erhält ${n} Kraft, fügt Wunde hinzu${extra===3?', verursacht Schwäche':''}`],finalWager:[`Next turn: lose ${n} HP if at least 4 cards played`,`Nächster Zug: −${n} LP ab 4 ausgespielten Karten`]};
 if(specials[kind])detail=specials[kind][de?1:0];
 if(specials[kind]&&ascension>=6)detail+=de?' · +2 Kraft, +4 Block':' · +2 Power, +4 Block';
 const secondary=specials[kind]?detail:kind==='poison'?'+'+extra+(de?' Gift':' Poison'):kind==='freeze'?(de?'+1 Kartenkosten':'+1 card cost'):kind==='weaken'?(Math.max(1,extra)+(de?' Zug/Züge Schwäche':' turn(s) Weak')):kind==='mirror'?'+'+extra+' Block':kind==='summon'?(de?'LP Verstärkung':'HP reinforcement'):'';
 return {kind,icon:move[2],label:move[de?1:0],amount:hits>1?hits+'×'+n:String(n),detail,secondary};
}
export function EnemyIntent({foe,language,ascension=0,projected}:{foe:CombatFoe;language:Language;ascension?:number;projected?:FoeForecast}){
 const x=enemyIntent(foe,language,ascension),next=projected?.intent?enemyIntent({...foe,...projected},language,ascension):undefined;
 const change=projected?.health===0?(language==='de'?'Besiegt':'Defeated'):next&&(next.amount!==x.amount||next.kind!==x.kind||next.secondary!==x.secondary)?next.amount+' '+next.label:undefined;
 return <div className={'gambit-intent '+x.kind+(['dealerSummon','dealerCollect','ash','timeLock','prism','edict','finalWager'].includes(x.kind)?' guardian-signature':'')} title={x.detail+(change?' → '+change:'')} aria-label={x.detail+(change?' → '+change:'')}><StatusGlyph kind={x.icon}/><b>{x.amount}</b><span className="gambit-intent-copy"><small>{x.label}</small>{x.secondary&&<small className="gambit-intent-secondary">{x.secondary}</small>}</span><small className="gambit-intent-forecast" style={{opacity:change?1:0}}>{change?'→ '+change:''}</small></div>;
}
export function BossPhase({foe,language}:{foe:CombatFoe;language:Language}){
 const count=foe.phaseCount??1,phase=foe.bossPhase??1;
 if(count<=1)return null;
 return <span className="gambit-boss-phase" title={(language==='de'?'Bossphase ':'Boss phase ')+phase+'/'+count}>{Array.from({length:count},(_,i)=><i key={i} className={i===phase-1?'active':i<phase-1?'past':''}/>)}<small>Phase {phase}/{count}{foe.mechanicPhase!==undefined&&foe.mechanicPhase>=0&&foe.mechanicPhase<phase?' · '+(language==='de'?'Spezialzug':'Signature'):''}</small></span>;
}
export const effectiveCardCost=(cost:number,frost:number|undefined)=>cost+(frost===1?1:0);
