import {isRecord as rec} from '../bridge/guards';
export type PokerSeat={stack:number;streetBet:number;contribution:number;folded:boolean;action:string;award:number;cards:number[];hasCards:boolean;rankCategory?:number};
export type PokerTable={id:string;mode:'cash'|'sitgo'|'tournament';difficulty:number;buyIn:number;hand:number;dealer:number;bigBlind:number;street:number;board:number[];complete:boolean;showdown:boolean;placement:number;pot:number;toCall:number;minRaise:number;maxRaise:number;canRaise:boolean;canNext:boolean;canCashout:boolean;cashout:number;seats:PokerSeat[]};
export type PokerSnapshot={language?:'de'|'en';motion?:boolean;valid:boolean;message:string;revision:number;bankroll:number;hands:number;wins:number;tournaments:number;tournamentWins:number;net:number;bestPot:number;table:PokerTable|null};
export type PokerIntent={action:'start';mode:PokerTable['mode'];seats:number;buyIn:number;difficulty:number}|{action:'call'|'fold'|'next'|'cashout'}|{action:'raise';amount:number};
const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const int=(v:unknown,max=200000000)=>number(v)&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const cards=(v:unknown):v is number[]=>Array.isArray(v)&&v.length<=5&&v.every(x=>int(x,51))&&new Set(v).size===v.length;
const seat=(v:unknown):v is PokerSeat=>rec(v)&&['stack','streetBet','contribution','award'].every(k=>int(v[k]))&&typeof v.folded==='boolean'&&typeof v.hasCards==='boolean'&&typeof v.action==='string'&&cards(v.cards)&&[0,2].includes(v.cards.length)&&(v.rankCategory===undefined||v.rankCategory===-1||int(v.rankCategory,8));
export function isPokerSnapshot(v:unknown):v is PokerSnapshot{
 if(!rec(v)||(v.language!==undefined&&v.language!=='de'&&v.language!=='en')||(v.motion!==undefined&&typeof v.motion!=='boolean')||typeof v.valid!=='boolean'||typeof v.message!=='string'||v.message.length>500||!int(v.revision,Number.MAX_SAFE_INTEGER)||!number(v.bankroll)||v.bankroll<0||!number(v.net)||!['hands','wins','tournaments','tournamentWins','bestPot'].every(k=>int(v[k],Number.MAX_SAFE_INTEGER)))return false;
 if(v.table===null)return true;
 const t=v.table;if(!rec(t)||typeof t.id!=='string'||!['cash','sitgo','tournament'].includes(String(t.mode))||!cards(t.board)||![0,3,4,5].includes(t.board.length)||!Array.isArray(t.seats)||![2,6,9].includes(t.seats.length)||!t.seats.every(seat)||!int(t.dealer,t.seats.length-1)||!int(t.street,3)||!int(t.difficulty,3)||!number(t.cashout)||t.cashout<0)return false;
 return ['buyIn','hand','bigBlind','placement','pot','toCall','minRaise','maxRaise'].every(k=>int(t[k]))&&['complete','showdown','canRaise','canNext','canCashout'].every(k=>typeof t[k]==='boolean')&&t.seats.every((s,i)=>i===0||t.showdown||s.cards.length===0);
}
export function pokerCommand(revision:number,intent:PokerIntent){
 window.chrome?.webview?.postMessage({type:'poker.command',version:1,requestId:crypto.randomUUID(),revision,...intent});
}
