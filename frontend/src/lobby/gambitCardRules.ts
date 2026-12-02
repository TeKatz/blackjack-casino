export const upgradedCard=(id:number)=>(id>=80&&id<160)||(id>=240&&id<320);
export const baseCardId=(id:number)=>upgradedCard(id)?id-80:id;
export const cardIndex=(id:number)=>baseCardId(id)<80?baseCardId(id):baseCardId(id)-80;
export const cardPrice=(rarity:string|undefined)=>({common:25,uncommon:35,rare:50,legendary:70}[rarity??'common']??25);
export const battleCardCost=(card:{cost:number;damage:number},run?:{frost?:number;firstAttackUsed?:boolean;relics:number[]}|null)=>(run?.relics.includes(50)&&!run.firstAttackUsed&&card.damage>0?0:card.cost)+(run?.frost===1?1:0);
export const rarityName=(rarity:string|undefined,language:'en'|'de')=>({common:['Common','Gewöhnlich'],uncommon:['Uncommon','Ungewöhnlich'],rare:['Rare','Selten'],legendary:['Legendary','Legendär']}[rarity??'common']??['Common','Gewöhnlich'])[language==='de'?1:0];
export const specialDescription=(special:string|undefined,language:'en'|'de')=>({
 blockstrike:['+1 damage per 2 current Block (max 12).','+1 Schaden je 2 aktuellen Block (max. 12).'],
 venomstrike:['+1 damage per target Poison (max 12).','+1 Schaden je Gift des Ziels (max. 12).'],
 execute:['+8 damage against targets at half HP or below.','+8 Schaden gegen Ziele mit höchstens halben LP.'],
 mirrorbreak:['Remove target Block and reflection before damage.','Entfernt Block und Reflexion vor dem Treffer.'],
 cleanse:['Remove your Poison and Frost.','Entfernt eigenes Gift und Frost.'],
 retain:['Keep remaining Block at the next turn start.','Behält übrigen Block bis zum nächsten Zug.']
}[special??'']??['',''])[language==='de'?1:0];
export const specialLabel=(special:string|undefined,language:'en'|'de')=>({blockstrike:['Block damage','Blockschaden'],venomstrike:['Poison damage','Giftschaden'],execute:['Execute','Hinrichten'],mirrorbreak:['Shatter ward','Wall brechen'],cleanse:['Cleanse','Reinigen'],retain:['Retain Block','Block behalten']}[special??'']??['',''])[language==='de'?1:0];
