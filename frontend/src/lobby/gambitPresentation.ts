export type SceneRun={phase:string;hero:number;act:number;room:number;enemy:number;health:number;enemyHealth:number;gold:number;relics:number[];potions?:number[]};
export function battleResult(before:SceneRun|null,after:SceneRun|null){
 if(!before||!after||before.phase!=='battle'||!['reward','lost'].includes(after.phase)||before.hero!==after.hero||before.act!==after.act||before.room!==after.room||before.enemy!==after.enemy)return null;
 const previous=[...(before.potions??[])];const potions=(after.potions??[]).filter(id=>{const i=previous.indexOf(id);if(i<0)return true;previous.splice(i,1);return false;});
 return {won:after.phase==='reward',gold:Math.max(0,after.gold-before.gold),relics:after.relics.filter(id=>!before.relics.includes(id)),healed:Math.max(0,after.health-before.health),...(potions.length?{potions}:{})};
}
export function landscapeFit(width:number,height:number,sourceWidth:number,sourceHeight:number){
 // Preserve original aspect ratio and never upscale beyond the source pixels.
 const scale=Math.min(1,width/sourceWidth,height/sourceHeight);
 return {scale,x:width/2,y:height/2};
}
export function soundFor(kind:string){
 return ({knock:'item_stone_02',jeton:'item_coins_02',drip:'item_gem_02',tick:'metal_02',receipt:'book_04',attack:'blade_01',magic:'spell_fire_02',poison:'spell_02',guard:'metal_02',heal:'spell_01',energy:'item_gem_02',enemy:'blade_02',click:'book_01',victory:'item_coins_03',defeat:'creature_die_01',buy:'item_coins_01',reward:'item_gem_01',remove:'book_03'} as Record<string,string>)[kind]??'book_02';
}
export const MUSIC={menu:'dark_cavern_ambient_001',journey:'dungeon002',battle:'great_labyrinth_bpm160'} as const;
export type MusicScene=keyof typeof MUSIC;
export type GambitSettings={music:boolean;effects:boolean;volume:number;motion:boolean};
export const defaultSettings:GambitSettings={music:true,effects:true,volume:.7,motion:true};
export function readGambitSettings(raw:string|null):GambitSettings{
 try{const x=JSON.parse(raw??'null');if(!x||typeof x!=='object')return defaultSettings;return {music:typeof x.music==='boolean'?x.music:true,effects:typeof x.effects==='boolean'?x.effects:true,volume:typeof x.volume==='number'&&Number.isFinite(x.volume)?Math.max(0,Math.min(1,x.volume)):.7,motion:typeof x.motion==='boolean'?x.motion:true};}catch{return defaultSettings;}
}

/** Keep the combat score through the victory screen and card selection. */
export function musicScene(view:'menu'|'setup'|'play',phase?:string):MusicScene{
 return view!=='play'||phase==='won'||phase==='lost'?'menu':phase==='battle'||phase==='reward'?'battle':'journey';
}
/** Descriptions mirror the native GambitRun relic effect switch, not estimated bonuses. */
export function relicDescription(effect:number,value:number,language:'en'|'de'){
 const de=language==='de',n=value;
 const en=[`Damage-dealing cards deal +${n} damage.`,`Start each battle with ${n} Block.`,`Restore ${n} HP after winning a battle.`,`Gain ${n} additional gold per victory.`,`Draw ${n} additional cards at the start of battle.`,`Poison cards apply ${n} additional Poison.`,`Start each battle with ${n} additional Energy.`,`Start each battle with ${n} Strength.`,`Deal ${n} damage to the attacker when an attack damages your HP.`,`Reduce the first surviving enemy's HP by ${n} at the end of each turn.`];
 const ger=[`Schadenskarten verursachen +${n} Schaden.`,`Beginne jeden Kampf mit ${n} Block.`,`Heile nach einem gewonnenen Kampf ${n} LP.`,`Erhalte pro Sieg ${n} zusätzliches Gold.`,`Ziehe zu Kampfbeginn ${n} zusätzliche Karten.`,`Giftkarten verursachen ${n} zusätzliches Gift.`,`Beginne jeden Kampf mit ${n} zusätzlicher Energie.`,`Beginne jeden Kampf mit ${n} Stärke.`,`Verursache ${n} Schaden am Angreifer, wenn ein Angriff deine LP reduziert.`,`Reduziere am Zugende die LP des ersten überlebenden Gegners um ${n}.`];
 const uniqueEn=["The first damaging card each turn has zero base cost but costs 2 HP. Frost still applies.","Every fifth card played in a battle grants 1 Energy.","The first damaging card in a battle repeats its damage (not other effects).","Merchants offer a fourth card of rare or legendary rarity.","Once per campaign, prevent a lethal hit and remain at 1 HP.","Alchemist reactions have double effect.","Keep up to 4 remaining Block between turns.","After enemy actions, add 2 Poison to the first living poisoned enemy."],uniqueDe=["Die erste Schadenskarte pro Zug kostet keine Basisenergie, aber 2 LP. Frost gilt weiterhin.","Jede fünfte ausgespielte Karte eines Kampfes gibt 1 Energie.","Die erste Schadenskarte eines Kampfes wiederholt ihren Schaden, nicht die übrigen Effekte.","Händler bieten eine vierte seltene oder legendäre Karte an.","Verhindert einmal pro Kampagne tödlichen Schaden und lässt dich mit 1 LP weiterkämpfen.","Alchemistenreaktionen haben doppelte Wirkung.","Behält bis zu 4 übrigen Block zwischen Zügen.","Nach Gegneraktionen erhält der erste lebende vergiftete Gegner 2 Gift."];
 return effect>=10?(de?uniqueDe:uniqueEn)[effect-10]??'':(de?ger:en)[effect]??'';
}
/** Bounded RMS matching with peak headroom; empty or silent assets cannot amplify noise. */
export function normalizedEffectGain(rms:number,peak:number){
 if(!Number.isFinite(rms)||!Number.isFinite(peak)||rms<.001||peak<=0)return 1;
 return Math.min(2.5,.14/rms,.85/peak);
}

/** Presentation timing only; native revisions and game rules stay authoritative. */
export const GAMBIT_TIMING={fadeOut:240,fadeIn:420,combat:920,feedback:1450,battleResult:1500} as const;
export function sceneChanged(before:SceneRun|null,after:SceneRun|null){
 if(!before||!after)return before!==after;
 return before.hero!==after.hero||before.act!==after.act||before.room!==after.room||before.phase!==after.phase;
}
