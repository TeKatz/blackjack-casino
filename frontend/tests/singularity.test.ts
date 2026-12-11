import {describe,it,expect} from 'vitest';
import {advance,buy,cost,earn,fresh,makeDust,normalize,production,recover,stepDust,upgrade} from '../src/lounge/singularityModel';
describe('Midnight Singularity economy',()=>{
 it('starts empty and buys structures only when affordable',()=>{let s=fresh(0);expect(buy(s,0)).toBe(s);s=buy(earn(s,12),0);expect(s.matter).toBe(0);expect(production(s)).toBeCloseTo(1.2);expect(cost(s,0)).toBeGreaterThan(12);expect(buy(s,1)).toBe(s);});
 it('doubles output at ten structures and compounds research',()=>{let s=earn(fresh(0),100000);for(let i=0;i<10;i++)s=buy(s,0);expect(production(s)).toBeCloseTo(24);s=upgrade(s,'gravity');expect(production(s)).toBeCloseTo(30.72);});
 it('caps offline credit and clears pending matter once',()=>{const s={...buy(earn(fresh(0),12),0),pending:4};const restored=recover(s,36000000);expect(restored.matter).toBeCloseTo(1.2*28800+4);expect(recover(restored,36000000)).toEqual(restored);});
 it('normalizes corrupt numeric fields',()=>{const s=normalize({version:1,matter:NaN,total:-5,levels:[Infinity,1.8],savedAt:900},100);expect(s.matter).toBe(0);expect(s.levels.slice(0,2)).toEqual([0,1]);expect(s.savedAt).toBe(100);});
 it('captures an inward moving dust particle with finite coordinates',()=>{const p=makeDust(1.2,180,2);let captured=false;for(let i=0;i<600&&!captured;i++)captured=stepDust(p,1/60,300000,17);expect(captured).toBe(true);expect(Number.isFinite(p.x+p.y)).toBe(true);});
});
