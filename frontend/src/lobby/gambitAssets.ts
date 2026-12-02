import {baseCardId,cardIndex} from './gambitCardRules';
export const HERO_UNITS=['f1_general','f2_general','f2_mage4winds','neutral_bloodstonealchemist'] as const;
export const ENEMY_UNITS=['neutral_critterc','neutral_arakiheadhunter','neutral_ironclad','neutral_ghostlynx','neutral_gambler','neutral_geargrinder','neutral_ashmephyt','neutral_beastphasehound','neutral_astralcrusader','neutral_darknemesis','boss_serpenti','neutral_golemsteel','neutral_dreamgazer','neutral_crimsonmystic','neutral_golemrunesand','neutral_inquisitorkron','neutral_golemstone','neutral_bonereaper','neutral_blueconjurer','neutral_chaoselemental','neutral_firestarter','neutral_golemdragonbone','neutral_goldenjusticar','neutral_capriciouswarrior','boss_chaosknight','boss_cindera','boss_kron','boss_crystal','boss_shadowlord','boss_solfist','neutral_gambler','neutral_arakiheadhunter','neutral_bloodstonealchemist','neutral_inquisitorkron','neutral_bonereaper','neutral_golemdragonbone'] as const;
export type UnitFrame={i:number;frame:[number,number,number,number];source:[number,number];trim:[number,number,number,number];rotated:boolean};
export type AnimationName='idle'|'breathing'|'attack'|'hit'|'death'|'run';
export type UnitAtlas={source:string;sha:string;frames:Partial<Record<AnimationName,UnitFrame[]>>};
export const guardianEnemy=(id:number)=>id>=24&&id<=29;
export const eliteEnemy=(id:number)=>id>=30&&id<=35;
export const unitName=(hero:number,enemy?:number)=>enemy===undefined?HERO_UNITS[hero]:ENEMY_UNITS[enemy];
export const unitUrl=(name:string,extension:'png'|'json')=>'/gambit/units/'+name+'.'+extension;
// Standalone panoramic compositions; original parallax layers are retained as source assets.
export const sceneUrl=(act:number,foreground=false)=>foreground?'/gambit/scenes/act-'+act+'-front.png':'/gambit/scenes/act-'+act+'-arena.svg';
export const titleSceneUrl='/gambit/scenes/title-gate.svg';
const panorama=(name:string)=>'/gambit/pixel-pack/'+name+'.png';
export function battleSceneUrl(act:number,enemy:number,elite:boolean){
 if(act===1&&(elite||enemy===6||enemy===25))return panorama('lava-cavern');
 if(act===2&&(elite||enemy===14||enemy>=24))return panorama('treasure-hoard');
 return sceneUrl(act);
}
export function roomSceneUrl(act:number,phase:string,enemy:number,elite:boolean,room?:string){
 if(phase==='event'&&room==='cache')return panorama('treasure-hoard');
 if(phase==='event'&&room==='shrine')return panorama('forest-road');
 if(phase==='event'&&room==='forge')return panorama('lava-cavern');
 if(phase==='event'&&room==='rift')return panorama('mist-forest');
 if(phase==='shop')return panorama('treasure-hoard');
 if(phase==='rest')return panorama('forest-road');
 if(phase==='route')return panorama('mist-forest');
 if(phase==='reward')return battleSceneUrl(act,enemy,elite);
 return sceneUrl(act);
}
export function idleFrames(atlas:UnitAtlas){return atlas.frames.breathing?.length?atlas.frames.breathing:atlas.frames.idle??[];}
const metadata=new Map<string,Promise<UnitAtlas>>();
export function loadAtlas(name:string):Promise<UnitAtlas>{
 let promise=metadata.get(name);
 if(!promise){
  promise=fetch(unitUrl(name,'json')).then(async r=>{if(!r.ok)throw Error('Missing Gambit atlas '+name);const data=await r.json() as UnitAtlas;if(!data.frames||!idleFrames(data).length)throw Error('Invalid Gambit atlas '+name);return data;});
  metadata.set(name,promise);promise.catch(()=>metadata.delete(name));
 }
 return promise;
}
export type CombatFoe={slot:number;enemy:number;health:number;maxHealth:number;block:number;poison:number;weak:number;vulnerable:number;intent?:string;intentAmount?:number;intentExtra?:number;intentHits?:number;power?:number;reflect?:number;bossPhase?:number;phaseCount?:number;ward?:number;mechanicPhase?:number};
export const allTargets=(id:number)=>[11,39,58,79,170,179,189,191,195,208,214,218,229,234,239].includes(baseCardId(id));
export type CombatCue={revision:number;kind:'attack'|'magic'|'poison'|'guard'|'heal'|'energy'|'enemy';enemyLoss:number;playerLoss:number;dead:boolean;cardId?:number;foeHits?:{slot:number;loss:number;dead:boolean}[];targetSlot?:number;actorSlots?:number[]};
export type CueRun={hero:number;act:number;room:number;enemy:number;phase:string;played:number;turn:number;enemyHealth:number;health:number;log:string[];block:number;potions?:number[];foes?:CombatFoe[]};
export function confirmedCue(before:CueRun|null,after:CueRun|null,revision:number,cards:readonly {damage:number;poison:number;block:number;heal:number;energy:number;hero:number}[]):CombatCue|null{
 if(!before||!after||before.phase!=='battle'||before.hero!==after.hero||before.act!==after.act||before.room!==after.room||before.enemy!==after.enemy||after.played<before.played||after.turn<before.turn)return null;
 const played=after.played>before.played;
 const potionUsed=!played&&before.turn===after.turn&&!!before.potions&&!!after.potions&&(before.potions.length>after.potions.length||after.phase==='reward')&&after.log.some(x=>x.startsWith('potion:'));
 const potion=potionUsed?Number(after.log.slice().reverse().find(x=>x.startsWith('potion:'))?.slice(7)):-1;
 if(!played&&!potionUsed&&after.turn===before.turn&&after.phase==='battle'&&before.health===after.health&&before.enemyHealth===after.enemyHealth)return null;
 const last=played?after.log.slice().reverse().find(x=>x.startsWith('card:')):null,c=last?cards[cardIndex(Number(last.slice(5)))]:undefined;
 const kind:CombatCue['kind']=potionUsed?(potion===0||potion===5?'heal':potion===1||potion===7?'guard':potion===3?'poison':potion===4?'magic':'energy'):!played?'enemy':c?.poison?'poison':c?.damage?(c.hero>=2?'magic':'attack'):c?.heal?'heal':c?.block?'guard':'energy';
 const foeHits=after.foes?.length?after.foes.map(f=>{const prev=before.foes?.find(x=>x.slot===f.slot);return {slot:f.slot,loss:Math.max(0,(prev?.health??(f.slot===0?before.enemyHealth:f.health))-f.health),dead:f.health===0&&(prev?.health??before.enemyHealth)>0};}).filter(f=>f.loss>0||f.dead):undefined;
 const readSlots=(prefix:string)=>{const entry=after.log.slice().reverse().find(x=>x.startsWith(prefix));return entry===undefined?undefined:entry.slice(prefix.length).split(',').filter(Boolean).map(Number);};
 const targets=played||potionUsed?readSlots('targets:')?.filter(x=>x>=0):undefined;
 const actorSlots=!played&&!potionUsed?readSlots('actors:')??before.foes?.filter(f=>f.health>0).map(f=>f.slot):undefined;
 return {revision,kind,...(foeHits?{foeHits,targetSlot:targets?.[0]??foeHits[0]?.slot,actorSlots}:{}),...(c&&last?{cardId:baseCardId(Number(last.slice(5)))}:{}),enemyLoss:Math.max(0,before.enemyHealth-after.enemyHealth),playerLoss:Math.max(0,before.health-after.health),dead:after.enemyHealth===0};
}
