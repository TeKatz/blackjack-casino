import type {NineLivesSpin} from './bridge';
import type {NineReelSpeed} from './reelMotion';
export type NineOutcome='win'|'loss'|'partial'|'even'|'bonus'|'neutral';
export function nineOutcome(spin:Pick<NineLivesSpin,'net'|'payout'|'stake'|'bonusSpinsAwarded'|'fullGridFrenzy'>):NineOutcome{
 if(spin.bonusSpinsAwarded>0||spin.fullGridFrenzy)return 'bonus';
 const net=Number(spin.net);
 if(net>0)return 'win';
 if(net<0)return Number(spin.payout)>0?'partial':'loss';
 return Number(spin.stake)>0?'even':'neutral';
}
export const moneyText=(v:number|string)=>'$'+Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const signedMoney=(v:number|string)=>(Number(v)>0?'+':Number(v)<0?'−':'')+moneyText(Math.abs(Number(v)));
export const afterStake=(spin:Pick<NineLivesSpin,'bankrollBefore'|'stake'>)=>String(Math.max(0,Math.round((Number(spin.bankrollBefore)-Number(spin.stake))*100)/100));
export const balanceDuration=(speed:NineReelSpeed)=>speed==='turbo'?100:speed==='fast'?190:340;
export function interpolateBalance(from:number,to:number,progress:number):number{
 const p=Math.max(0,Math.min(1,progress));return p===1?to:Math.round((from+(to-from)*(1-Math.pow(1-p,3)))*100)/100;
}
