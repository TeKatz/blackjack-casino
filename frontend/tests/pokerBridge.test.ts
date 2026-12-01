import {describe,it,expect} from 'vitest';
import {isPokerSnapshot} from '../src/lobby/pokerBridge';
const state={valid:true,message:'',revision:0,bankroll:1000,hands:0,wins:0,tournaments:0,tournamentWins:0,net:0,bestPot:0,table:null};
describe('poker bridge',()=>{it('accepts native career state, rejects malformed or forged messages',()=>{expect(isPokerSnapshot(state)).toBe(true);expect(isPokerSnapshot({...state,bankroll:-1})).toBe(false);expect(isPokerSnapshot({...state,revision:1.5})).toBe(false);expect(isPokerSnapshot({...state,table:{}})).toBe(false);});});
