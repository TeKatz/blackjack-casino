import {useEffect,useState} from 'react';
const base='/gambit/external/';
export function useGambitExternal(){
 const [paths,setPaths]=useState<ReadonlySet<string>>(new Set());
 useEffect(()=>{let active=true;fetch(base+'catalog.json').then(r=>r.ok?r.json():null).then((c:{paths?:unknown}|null)=>{if(active&&Array.isArray(c?.paths))setPaths(new Set(c.paths.filter((p):p is string=>typeof p==='string')));}).catch(()=>{});return()=>{active=false;};},[]);
 return paths;
}
type Card={id:number;hero:number;damage:number;block:number;draw:number;heal:number;poison:number;strength:number;energy:number;weak:number;vulnerable:number};
export function externalCardArt(card:Card,paths:ReadonlySet<string>){
 const options=card.poison?['poison_knife_a','poison_coating_b','arrow_poison']:card.heal?['potion_a','steak_a','potion_b']:card.block&&card.damage?['shield_bashing_a','pommel_bash','shield_bashing_b']:card.block?['strong_block_a','block_a','strong_block_c','block_b']:card.damage?card.hero===2?['arrow_fire','arrow_ice','arrow_explosive','charged_up_a']:card.hero===3?['bomb','portable_canon','arrow_explosive']:['slash_a','heavy_swing','thrust','spinning-slash','dagger_a','smash_a']:card.draw?['quick_thinking_a','quick_thinking_b','meditation']:card.energy||card.strength?['charged_up_a','charged_up_b','meditation']:['luck_a','dodge','chain_toss_a'];
 const p='icons/'+options[card.id%options.length]+'.png';
 return paths.has(p)?base+p:null;
}
export function externalUrl(paths:ReadonlySet<string>,p:string){return paths.has(p)?base+p:undefined;}
