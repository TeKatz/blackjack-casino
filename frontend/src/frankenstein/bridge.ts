import {isRecord as obj,isNonnegativeSafeInteger as int,isUnsignedDecimal} from '../bridge/guards';
import {sendVersionedIntent,subscribeWebViewMessage} from '../bridge/transport';

type Win={line:number;count:number;amount:number};
export type Pulse={cells:number[];remaining:number};
export type Spin={id:string;purchased:boolean;coinCells:number[];bet:number;bonus:number;payout:number;grid:number[];wins:Win[];pulses:Pulse[]};
export type State={
  coins:number;averageBet:number;sample:number;price:number;coinPercent:number;
  german:boolean;soundEnabled:boolean;animationsEnabled:boolean;bankroll:string;bet:number;
  bets:number[];lines:number[][];paytable:number[][];spins:number;biggestPayout:number;last:Spin|null;
};
export type Snapshot={session:string;revision:number;state:State};
export type Intent={action:'spin'|'bonus.buy'|'bet.set'|'sound.set'|'animations.set';value?:string};
const cash=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const vector=(v:unknown,n:number,predicate:(x:unknown)=>boolean)=>Array.isArray(v)&&v.length===n&&v.every(predicate);
function isSpin(x:unknown):x is Spin{
  return obj(x)&&typeof x.id==='string'&&cash(x.bet)&&cash(x.bonus)&&cash(x.payout)
    &&typeof x.purchased==='boolean'&&Array.isArray(x.coinCells)&&x.coinCells.length<=15
    &&x.coinCells.every(n=>int(n)&&n<15)&&new Set(x.coinCells).size===x.coinCells.length
    &&vector(x.grid,15,n=>int(n)&&n<=8)&&Array.isArray(x.wins)&&x.wins.length<=10
    &&x.wins.every(w=>obj(w)&&int(w.line)&&w.line<10&&int(w.count)&&w.count>=3&&w.count<=5&&cash(w.amount))
    &&Array.isArray(x.pulses)&&x.pulses.length<=40&&x.pulses.every(p=>obj(p)&&int(p.remaining)
      &&p.remaining<=3&&vector(p.cells,15,cash));
}
export function valid(x:unknown):x is Snapshot{
  if(!obj(x)||x.version!==1||typeof x.session!=='string'||!int(x.revision)||!obj(x.state))return false;
  const s=x.state;
  return typeof s.german==='boolean'&&typeof s.soundEnabled==='boolean'&&typeof s.animationsEnabled==='boolean'
    &&isUnsignedDecimal(s.bankroll)&&cash(s.bet)&&Array.isArray(s.bets)&&s.bets.every(cash)&&s.bets.includes(s.bet)
    &&int(s.coins)&&cash(s.averageBet)&&int(s.sample)&&s.sample<=100
    &&int(s.price)&&s.price>0&&int(s.coinPercent)&&s.coinPercent<=100
    &&int(s.spins)&&cash(s.biggestPayout)&&vector(s.lines,10,v=>vector(v,5,n=>int(n)&&n<15))
    &&vector(s.paytable,7,v=>vector(v,3,cash))&&(s.last===null||isSpin(s.last));
}
export function listen(snapshot:(s:Snapshot)=>void,failed:(id:string)=>void){
  return subscribeWebViewMessage(event=>{
    const m:unknown=event.data;
    if(!obj(m))return;
    if(m.type==='frankenstein.snapshot'&&valid(m.data))snapshot(m.data);
    if(m.type==='frankenstein.result'&&obj(m.data)&&m.data.success===false
      &&typeof m.data.requestId==='string')failed(m.data.requestId);
  });
}
export const send=(s:Snapshot,intent:Intent)=>sendVersionedIntent('frankenstein.command',s.session,s.revision,intent);
export const post=(type:string)=>window.chrome?.webview?.postMessage({type:'frankenstein.'+type});
