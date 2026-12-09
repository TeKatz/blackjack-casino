import type {PokerTable,PokerEvent} from './pokerBridge';
export function handNet(t:PokerTable):number|null{
 return t.complete&&t.heroContributionAtFinish!=null?t.seats[0].award-t.heroContributionAtFinish:null;
}
export function openingBet(t:PokerTable):boolean{
 return (t.currentBet??(t.street===0?Math.max(t.bigBlind,...t.seats.map(s=>s.streetBet)):Math.max(...t.seats.map(s=>s.streetBet))))===0;
}
// Presentation-only playback of public native events. The final snapshot
// remains authoritative. Never reveal an opponent's private cards during replay.
export function replayEvent(frame:PokerTable,event:PokerEvent,final:PokerTable):PokerTable{
 if(event.action==='street'){
  return {...frame,street:event.street,board:final.board.slice(0,event.street===0?0:event.street+2),currentBet:0,
   seats:frame.seats.map(s=>({...s,streetBet:0,rankCategory:undefined,action:s.folded?s.action:''}))};
 }
 if(event.seat<0||event.action==='payout')return frame;
 const seats=frame.seats.map((s,i)=>i===event.seat?{...s,action:event.action,folded:s.folded||event.action==='fold',
  stack:Math.max(0,s.stack-event.amount),streetBet:s.streetBet+event.amount,contribution:s.contribution+event.amount}:s);
 return {...frame,seats,pot:seats.reduce((sum,s)=>sum+s.contribution,0)};
}
export function replayStart(final:PokerTable):PokerTable|null{
 const events=final.events??[];
 // Only reconstruct a new hand if the public trace begins with both blinds.
 // Truncated traces still receive event feedback, but no invented chip stacks.
 if(events[0]?.action!=='small-blind'||events[1]?.action!=='big-blind')return null;
 const seats=final.seats.map((s,i)=>{
  const paid=events.filter(e=>e.seat===i&&e.action!=='payout').reduce((n,e)=>n+e.amount,0);
  return {...s,stack:s.stack+paid-(final.complete?s.award:0),award:0,streetBet:0,contribution:0,
   action:'',folded:!s.hasCards,cards:i===0?s.cards:[],rankCategory:undefined};
 });
 if(seats.some(s=>s.stack<0))return null;
 return {...final,seats,street:0,board:[],pot:0,complete:false,showdown:false,placement:0,canNext:false,canCashout:false,currentBet:0};
}
