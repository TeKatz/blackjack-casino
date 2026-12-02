/** Pixel art from the user-selected CC0 packs. All atlases use zero-based row-major cells. */
export const PIXEL_ROOT='/gambit/pixel-pack/';
export const ABILITY_ATLAS=PIXEL_ROOT+'ability-atlas.png';
export const MAGIC_ATLAS=PIXEL_ROOT+'magic-atlas.png';
/** Single card-art source for all 80 base cards (20 per class). Indexes are native card IDs.
 * Alchemist: flask/liquid, catalyst, healing and toxic reaction motifs from the same pack.
 * Never substitute external item images or SVG art in card illustrations.
 */
export const CARD_ABILITY_IDS=[
 81,47,48,87,83,24,53,27,89,98,63,50,95,57,22,94,56,75,54,90, // Warden
 11,59,77,31,33,35,28,19,15,14,3,4,29,78,30,82,84,74,32,85, // Rogue
 6,66,36,42,16,37,40,8,18,12,70,7,67,68,9,34,45,97,17,10, // Arcanist
 38,86,1,2,79,88,100,25,23,43,21,69,76,26,5,13,99,80,55,62 // Alchemist
] as const;
import {baseCardId,cardIndex} from './gambitCardRules';
export const EXPANSION_ABILITY_IDS=[48,47,81,27,89,83,98,63,95,24,50,56,90,54,87,94,75,57,22,53,11,59,77,31,35,33,19,14,78,28,15,85,4,82,32,74,29,30,84,3,42,66,36,16,37,6,8,9,68,40,67,70,12,7,18,34,97,45,17,10,1,2,79,38,88,86,100,25,43,5,23,69,76,13,62,80,55,26,21,99] as const;
export const cardArtBaseId=baseCardId;
export const cardAbilityId=(id:number)=>[...CARD_ABILITY_IDS,...EXPANSION_ABILITY_IDS][cardIndex(id)];
export const STATUS_ABILITY_IDS:Readonly<Record<string,number>>={blade:81,shield:47,heart:38,flask:2,spark:37,flame:24,moon:34,eye:4,exhaust:32};
export function abilityPosition(id:number){const i=Math.max(0,Math.min(99,Math.trunc(id)-1));return `${(i%10)*100/9}% ${Math.floor(i/10)*100/9}%`;}
export const MAGIC_FRAMES={
 Earth_Spike:{first:0,count:9},Explosion:{first:9,count:7},Fire_Ball:{first:16,count:10},
 Molten_Spear:{first:26,count:12},Portal:{first:38,count:10},Rocks:{first:48,count:10},
 Tornado:{first:58,count:9},Water:{first:67,count:10},Water_Geyser:{first:77,count:13},Wind:{first:90,count:10}
} as const;
export type MagicEffect=keyof typeof MAGIC_FRAMES;
export type MagicCue={kind:string;cardId?:number;enemyLoss:number;playerLoss:number};
export function magicEffect(cue:MagicCue):{name:MagicEffect;tint:number;projectile:boolean}|null{
 const id=cue.cardId;
 if(id===43)return {name:'Fire_Ball',tint:0xffffff,projectile:true};
 if(id===49)return {name:'Molten_Spear',tint:0xffffff,projectile:true};
 if(id===42||id===46)return {name:'Earth_Spike',tint:0x9bdcff,projectile:false};
 if(id===53||id===59)return {name:'Portal',tint:0xd9b7ff,projectile:false};
 if(id===39||id===56)return {name:'Tornado',tint:id===39?0xc6f8b8:0xb8ccff,projectile:false};
 if(id===57)return {name:'Rocks',tint:0xd3c0ff,projectile:false};
 if(id===58||id===69||id===79)return {name:'Explosion',tint:0xffffff,projectile:false};
 if(id===73)return {name:'Water_Geyser',tint:0xffffff,projectile:false};
 if(cue.kind==='poison')return {name:'Water',tint:0x9aee72,projectile:false};
 if(cue.kind==='heal')return {name:'Water_Geyser',tint:0xc2ff9f,projectile:false};
 if(cue.kind==='guard')return {name:'Rocks',tint:0xc7d8ff,projectile:false};
 if(cue.kind==='energy')return {name:'Portal',tint:0xffdd9b,projectile:false};
 if(cue.kind==='magic')return {name:'Fire_Ball',tint:0xb9c7ff,projectile:true};
 if(cue.kind==='attack')return {name:'Wind',tint:0xffe6c1,projectile:false};
 return null;
}
export function magicFrame(name:MagicEffect,progress:number){
 const range=MAGIC_FRAMES[name],i=range.first+Math.min(range.count-1,Math.floor(Math.max(0,Math.min(1,progress))*range.count));
 return {x:(i%10)*64,y:Math.floor(i/10)*64,width:64,height:64};
}
