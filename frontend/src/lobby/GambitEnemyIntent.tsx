import {StatusGlyph} from './GambitHud';
import type {CombatFoe} from './gambitAssets';
type Language='en'|'de';
export type EnemyProfile={id:number;role:string;roleDe:string;description:string;descriptionDe:string};
const moves:Record<string,[string,string,string]>={attack:['Attack','Angriff','blade'],heavy:['Heavy strike','Schwerer Schlag','blade'],weaken:['Weaken','Schwächen','moon'],guard:['Guard','Blocken','shield'],fortify:['Fortify','Gruppenschutz','shield'],heal:['Heal allies','Verbündete heilen','heart'],rally:['Rally','Stärken','flame'],poison:['Venom','Giftangriff','flask'],freeze:['Frost','Frost','spark'],double:['Double strike','Doppelschlag','blade'],judgment:['Judgment','Urteil','eye'],mirror:['Mirror ward','Spiegelwall','shield'],summon:['Summon','Verstärkung','crown']};
export function enemyIntent(f:CombatFoe,language:Language){
 const de=language==='de',kind=f.intent??'attack',move=moves[kind]??moves.attack,n=f.intentAmount??0,extra=f.intentExtra??0,hits=f.intentHits??1;
 const attack=['attack','heavy','weaken','poison','freeze','double','judgment'].includes(kind);
 let detail=attack?(de?'Schaden: ':'Damage: ')+(hits>1?hits+' × ':'')+n:move[de?1:0]+': '+n;
 if(kind==='weaken')detail+=de?' · 1 Zug Schwäche':' · 1 turn Weak';
 if(kind==='poison')detail+=' · +'+extra+(de?' Spielergift':' player Poison');
 if(kind==='freeze')detail+=de?' · Nächste Karte kostet +1 Energie':' · Next card costs +1 Energy';
 if(kind==='judgment')detail+=de?' · Steigt mit bis zu 4 Karten':' · Scales with up to 4 cards';
 if(kind==='mirror')detail+=de?' · '+extra+' Block; nächster Schadenskartentreffer reflektiert '+n:' · '+extra+' Block; reflects '+n+' on next damaging card';
 if(kind==='summon')detail=de?'Ruft einen Gegner mit '+n+' LP (einmalig)':'Summons one enemy with '+n+' HP (once)';
 if(kind==='fortify')detail=de?'Alle lebenden Gegner erhalten '+n+' Block':'All living foes gain '+n+' Block';
 if(kind==='heal'||kind==='rally')detail+=de?' · Verbündete, allein sich selbst':' · Allies, or self when alone';
 const secondary=kind==='poison'?'+'+extra+(de?' Gift':' Poison'):kind==='freeze'?(de?'+1 Kartenkosten':'+1 card cost'):kind==='weaken'?(de?'1 Zug Schwäche':'1 turn Weak'):kind==='mirror'?'+'+extra+' Block':kind==='summon'?(de?'LP Verstärkung':'HP reinforcement'):'';
 return {kind,icon:move[2],label:move[de?1:0],amount:hits>1?hits+'×'+n:String(n),detail,secondary};
}
export function EnemyIntent({foe,language}:{foe:CombatFoe;language:Language}){
 const x=enemyIntent(foe,language);
 return <div className={'gambit-intent '+x.kind} title={x.detail} aria-label={x.detail}><StatusGlyph kind={x.icon}/><b>{x.amount}</b><span className="gambit-intent-copy"><small>{x.label}</small>{x.secondary&&<small className="gambit-intent-secondary">{x.secondary}</small>}</span></div>;
}
export function BossPhase({foe,language}:{foe:CombatFoe;language:Language}){
 const count=foe.phaseCount??1,phase=foe.bossPhase??1;
 if(count<=1)return null;
 return <span className="gambit-boss-phase" title={(language==='de'?'Bossphase ':'Boss phase ')+phase+'/'+count}>{Array.from({length:count},(_,i)=><i key={i} className={i===phase-1?'active':i<phase-1?'past':''}/>)}<small>{language==='de'?'Phase':'Phase'} {phase}/{count}</small></span>;
}
export const effectiveCardCost=(cost:number,frost:number|undefined)=>cost+(frost===1?1:0);
