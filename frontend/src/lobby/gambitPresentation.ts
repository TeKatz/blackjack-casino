export type SceneRun={phase:string;hero:number;act:number;room:number;enemy:number;health:number;enemyHealth:number;gold:number;relics:number[]};
export function battleResult(before:SceneRun|null,after:SceneRun|null){
 if(!before||!after||before.phase!=='battle'||!['reward','lost'].includes(after.phase)||before.hero!==after.hero||before.act!==after.act||before.room!==after.room||before.enemy!==after.enemy)return null;
 return {won:after.phase==='reward',gold:Math.max(0,after.gold-before.gold),relics:after.relics.filter(id=>!before.relics.includes(id)),healed:Math.max(0,after.health-before.health)};
}
export function landscapeFit(width:number,height:number,sourceWidth:number,sourceHeight:number){
 // Preserve original aspect ratio and never upscale beyond the source pixels.
 const scale=Math.min(1,width/sourceWidth,height/sourceHeight);
 return {scale,x:width/2,y:height/2};
}
export function soundFor(kind:string){
 return ({attack:'blade_01',magic:'spell_fire_02',poison:'spell_02',guard:'metal_02',heal:'spell_01',energy:'item_gem_02',enemy:'blade_02',click:'book_01',victory:'item_coins_03',defeat:'creature_die_01',buy:'item_coins_01',reward:'item_gem_01',remove:'book_03'} as Record<string,string>)[kind]??'book_02';
}
export const MUSIC={menu:'dark_cavern_ambient_001',journey:'dungeon002',battle:'great_labyrinth_bpm160'} as const;
export type MusicScene=keyof typeof MUSIC;
export type GambitSettings={music:boolean;effects:boolean;volume:number;motion:boolean};
export const defaultSettings:GambitSettings={music:true,effects:true,volume:.7,motion:true};
export function readGambitSettings(raw:string|null):GambitSettings{
 try{const x=JSON.parse(raw??'null');if(!x||typeof x!=='object')return defaultSettings;return {music:typeof x.music==='boolean'?x.music:true,effects:typeof x.effects==='boolean'?x.effects:true,volume:typeof x.volume==='number'&&Number.isFinite(x.volume)?Math.max(0,Math.min(1,x.volume)):.7,motion:typeof x.motion==='boolean'?x.motion:true};}catch{return defaultSettings;}
}
