import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {EnemyIntent,BossPhase,enemyIntent,effectiveCardCost} from '../src/lobby/GambitEnemyIntent';
import type {CombatFoe} from '../src/lobby/gambitAssets';
const foe:CombatFoe={slot:0,enemy:26,health:30,maxHealth:100,block:0,poison:0,weak:2,vulnerable:0,intent:'double',intentAmount:4,intentHits:2,bossPhase:3,phaseCount:3};
describe('Gambit enemy intent',()=>{
 it('shows the native projected intent separately from the actual attack',()=>{const html=renderToStaticMarkup(<EnemyIntent foe={foe} language="en" projected={{slot:0,health:25,block:0,poison:0,weak:3,vulnerable:0,power:0,reflect:0,ward:0,intent:'double',intentAmount:3,intentHits:2}}/>);expect(html).toContain('2×4');expect(html).toContain('→ 2×3 Double strike');});
 it('does not apply weakness twice and shows both hits',()=>{expect(enemyIntent(foe,'en').amount).toBe('2×4');expect(renderToStaticMarkup(<EnemyIntent foe={foe} language="de"/>)).toContain('Doppelschlag');});
 it('renders the native boss phase and status effects',()=>{expect(renderToStaticMarkup(<BossPhase foe={foe} language="en"/>)).toContain('3/3');expect(enemyIntent({...foe,intent:'poison',intentHits:1,intentExtra:3},'en').detail).toContain('+3 player Poison');expect(renderToStaticMarkup(<EnemyIntent foe={{...foe,intent:'poison',intentHits:1,intentExtra:3}} language="en"/>)).toContain('+3 Poison');});
 it('explains guardian signatures without presenting them as attacks',()=>{expect(enemyIntent({...foe,intent:'timeLock',intentAmount:2,intentExtra:3,intentHits:1},'de').detail).toContain('−2 Energie');expect(enemyIntent({...foe,intent:'finalWager',intentAmount:6,intentHits:1},'en').detail).toContain('at least 4 cards');expect(enemyIntent({...foe,intent:'prism',intentAmount:6,intentHits:1},'en').detail).toContain('halve next direct hit');});
 it('raises every next-card cost, including zero-cost cards, exactly once',()=>{expect(effectiveCardCost(0,1)).toBe(1);expect(effectiveCardCost(2,1)).toBe(3);expect(effectiveCardCost(2,undefined)).toBe(2);});
});
