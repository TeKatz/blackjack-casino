export type PlayerForecast={health:number;block:number;energy:number;strength:number;weak:number;playerPoison:number;frost:number;channelEnergy:number;echo:number;evasion:number;classResource:number;reagent:string;stance:string;archetypeTriggers:number;drawCount:number;discardCount:number;exhaustedCount:number;powersCount:number;phase:string};
export type FoeForecast={slot:number;health:number;block:number;poison:number;weak:number;vulnerable:number;power:number;reflect:number;ward:number;intent?:string;intentAmount?:number;intentExtra?:number;intentHits?:number};
export type DamageForecast={slot:number;healthLoss:number;blockLoss?:number;poisonDelta?:number;weakDelta?:number;vulnerableDelta?:number;playerHealthDelta?:number;playerBlockDelta?:number;playerEnergyDelta?:number;player?:PlayerForecast|null;foes?:FoeForecast[]|null};
export type CardForecast={handIndex:number;cost:number;playable?:boolean;reason?:string;targets:DamageForecast[]};
export type HoverCard={index:number;id:number;revision:number};
/** No client-side combat simulation: use the native outcome for this exact revision, card and target. */
export function battleForecast(previews:CardForecast[]|undefined,hover:HoverCard|null,revision:number,hand:number[],slot:number|undefined,enabled:boolean){
 if(!enabled||!hover||hover.revision!==revision||hand[hover.index]!==hover.id)return undefined;
 const preview=previews?.find(p=>p.handIndex===hover.index);
 if(!preview||preview.playable===false)return undefined;
 return preview.targets.find(t=>t.slot===slot)??(slot===undefined?preview.targets[0]:undefined);
}
export const forecastDelta=(value:number,projected?:number)=>projected===undefined?0:projected-value;
