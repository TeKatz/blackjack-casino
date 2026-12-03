/** Slots are presentation-only. Never use slot indices for native buy commands. */
type ShopRun={phase:string;seed:number;act:number;room:number;offers:number[];shopRelic?:number;shopPotions?:number[]};
export type MerchantSlots={key:string;cards:(number|null)[];potions:(number|null)[];relic:number|null};
const pad=(items:readonly number[],count:number)=>Array.from({length:count},(_,i)=>items[i]??null);
export function updateMerchantSlots(previous:MerchantSlots|null,run:ShopRun|null|undefined,refresh=false):MerchantSlots|null{
 if(!run||run.phase!=='shop')return null;
 const key=[run.seed,run.act,run.room].join(':');
 if(!previous||previous.key!==key)return {key,cards:pad(run.offers,4),potions:pad(run.shopPotions??[],2),relic:(run.shopRelic??-1)>=0?run.shopRelic!:null};
 // Native offers shrink on purchase. Retain the original slots; only a stock refresh changes card positions.
 const cards=refresh||run.offers.some(id=>!previous.cards.includes(id))?pad(run.offers,4):previous.cards;
 const potions=(run.shopPotions??[]).some(id=>!previous.potions.includes(id))?pad(run.shopPotions??[],2):previous.potions;
 return {key,cards,potions,relic:previous.relic??((run.shopRelic??-1)>=0?run.shopRelic!:null)};
}
