export const upgradedCard=(id:number)=>(id>=80&&id<160)||(id>=240&&id<320);
export const baseCardId=(id:number)=>upgradedCard(id)?id-80:id;
export const cardIndex=(id:number)=>baseCardId(id)<80?baseCardId(id):baseCardId(id)-80;
export const cardPrice=(rarity:string|undefined)=>(({common:25,uncommon:35,rare:50,legendary:70} as Record<string,number>)[rarity??'common']??25);
type CostRun={frost?:number;firstAttackUsed?:boolean;relics:number[]};
export const bloodContractActive=(card:{damage:number},run?:CostRun|null)=>!!run&&run.relics.includes(50)&&!run.firstAttackUsed&&card.damage>0;
export const battleCardCost=(card:{cost:number;damage:number},run?:CostRun|null)=>(bloodContractActive(card,run)?0:card.cost)+(run?.frost===1?1:0);
export const rarityName=(rarity:string|undefined,language:'en'|'de')=>(({common:['Common','Gewöhnlich'],uncommon:['Uncommon','Ungewöhnlich'],rare:['Rare','Selten'],legendary:['Legendary','Legendär'],status:['Status','Status'],curse:['Curse','Fluch']} as Record<string,[string,string]>)[rarity??'common']??['Common','Gewöhnlich'])[language==='de'?1:0];
export const specialDescription=(special:string|undefined,language:'en'|'de')=>(({
 blockstrike:['+1 damage per 2 current Block (max 12).','+1 Schaden je 2 aktuellen Block (max. 12).'],
 venomstrike:['+1 damage per target Poison (max 12).','+1 Schaden je Gift des Ziels (max. 12).'],
 execute:['+8 damage against targets at half HP or below.','+8 Schaden gegen Ziele mit höchstens halben LP.'],
 mirrorbreak:['Remove target Block and reflection before damage.','Entfernt Block und Reflexion vor dem Treffer.'],
 cleanse:['Remove your Poison and Frost.','Entfernt eigenes Gift und Frost.'],
 retain:['Keep remaining Block at the next turn start.','Behält übrigen Block bis zum nächsten Zug.']
} as Record<string,[string,string]>)[special??'']??['',''])[language==='de'?1:0];
export const specialLabel=(special:string|undefined,language:'en'|'de')=>(({blockstrike:['Block damage','Blockschaden'],venomstrike:['Poison damage','Giftschaden'],execute:['Execute','Hinrichten'],mirrorbreak:['Shatter ward','Wall brechen'],cleanse:['Cleanse','Reinigen'],retain:['Retain Block','Block behalten']} as Record<string,[string,string]>)[special??'']??['',''])[language==='de'?1:0];

export function uniqueRelicStatus(id:number,run:{firstAttackUsed?:boolean;phantomUsed?:boolean;phoenixUsed?:boolean;relicCards?:number},language:'en'|'de'){
 const de=language==='de',ready=de?'Bereit':'Ready',spent=de?'Verbraucht':'Spent';
 switch(id){case 50:return run.firstAttackUsed?spent:ready;case 51:return (run.relicCards??0)+'/5';case 52:return run.phantomUsed?spent:ready;case 54:return run.phoenixUsed?spent:ready;default:return '';}
}
