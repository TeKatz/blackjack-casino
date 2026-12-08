import type {DiceGame,DiceReply,DiceScore,DiceSnapshot} from './bridge';

// The unchanged native DiceRoll cue is 620 ms, with impacts at 15, 85,
// 170, 290 and 430 ms. Keep motion/settling inside that same window.
export const DICE_ROLL_MS=620;
export const DICE_ROLL_FALLBACK_MS=DICE_ROLL_MS+180;
export type PresentedRoll={token:number;indices:readonly number[];previous:DiceGame};
export function nextPresentedRoll(previous:DiceSnapshot|null,next:DiceSnapshot,motion:boolean):PresentedRoll|null{
 if(!motion||!previous||previous.session!==next.session
   ||previous.state.game.gameId!==next.state.game.gameId||previous.state.mode!==next.state.mode
   ||next.state.rollToken<=previous.state.rollToken||next.state.rollingIndices.length===0)return null;
 return {token:next.state.rollToken,indices:next.state.rollingIndices,previous:previous.state.game};
}
export function receiptHasSnapshot(reply:DiceReply,snapshot:DiceSnapshot|null):boolean{
 return snapshot!==null&&snapshot.revision>=reply.revision;
}
export function scoreKind(row:DiceScore,canScore:boolean):'filled'|'positive'|'scratch'|'unavailable'{
 if(row.stored!==null)return 'filled';
 if(!canScore||row.preview===null)return 'unavailable';
 return row.preview>0?'positive':'scratch';
}
export function samePalette(a:import('./bridge').DicePalette,b:import('./bridge').DicePalette):boolean{
 return a.top===b.top&&a.bottom===b.bottom&&a.pips===b.pips&&a.edge===b.edge
  &&a.glow===b.glow&&a.engraved===b.engraved;
}
export function dieOrientation(value:number):readonly [number,number]{
 switch(value){case 2:return [0,-90];case 3:return [-90,0];case 4:return [90,0];
 case 5:return [0,90];case 6:return [0,180];default:return [0,0];}
}

// Unwrap target angles so every throw rotates forward even when the native
// result switches between opposite faces. Extra complete turns are cosmetic.
export function dieSpin(start:number,finish:number):number{
 return finish+360*Math.ceil((start+360-finish)/360)-start;
}
