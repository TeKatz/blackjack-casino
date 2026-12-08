import {Icon} from './GambitArt';
export type WorldChoice={id:number;name:string;nameDe:string;detail:string;detailDe:string;enabled:boolean;reason:string;reasonDe:string};
export type MerchantView={name:string;nameDe:string;description:string;descriptionDe:string;saleCard:number;refreshPrice:number;canRefresh:boolean;healPrice:number;healAmount:number;canHeal:boolean;upgradePrice:number;canUpgrade:boolean};
export type WorldView={name:string;nameDe:string;story:string;storyDe:string;choices:WorldChoice[]};
export function WorldEncounter({world,language,pending,onChoose,onLeave}:{world:WorldView;language:'en'|'de';pending:boolean;onChoose:(id:number)=>void;onLeave:()=>void}){
 const de=language==='de';
 return <section className="gambit-world-encounter"><p className="gambit-world-story">{de?world.storyDe:world.story}</p><div className="gambit-world-choices">{world.choices.map(c=><button type="button" key={c.id} disabled={pending||!c.enabled} onClick={()=>onChoose(c.id)}><Icon kind={c.id===0?'spark':c.id===1?'eye':'coin'}/><strong>{de?c.nameDe:c.name}</strong><small>{de?c.detailDe:c.detail}</small>{!c.enabled&&<small className="gambit-world-reason">{de?c.reasonDe:c.reason}</small>}</button>)}</div><button type="button" disabled={pending} onClick={onLeave}>{de?'Ohne Entscheidung weiterziehen':'Continue without choosing'} →</button></section>;
}
export const isBlackMarket=(run:{phase:string;path:string[]})=>run.phase==='shop'&&run.path.at(-1)==='blackmarket';
export const worldCardPrice=(price:number,rarity:string|undefined,black:boolean)=>price-(black&&(rarity==='rare'||rarity==='legendary')?10:0);
export const worldDepth=(run:{worldVersion?:number;story?:boolean;act?:number})=>run.story?(run.act===3?3:4):(run.worldVersion??0)>=1?8:6;
