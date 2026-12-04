import {describe,it,expect} from 'vitest';
import {initialPlots,nextDay,tendPlot,project,unproject,walkable} from '../src/lobby/valleyWorld';
describe('Midnight Valley prototype',()=>{
 it('starts with 20 distinct beds and five plant kinds',()=>{const p=initialPlots();expect(p).toHaveLength(20);expect(new Set(p.map(x=>x.x+':'+x.z)).size).toBe(20);expect(new Set(p.map(x=>x.kind).filter(Boolean)).size).toBe(5);});
 it('requires watering for growth and clears water each day',()=>{const p=initialPlots()[0];expect(nextDay([p])[0].stage).toBe(p.stage);const wet=tendPlot(p,'water','carrot').plot;expect(nextDay([wet])[0]).toMatchObject({stage:p.stage+1,wet:false});});
 it('plants only empty beds and harvests only ripe crops',()=>{const p=initialPlots()[19];const seed=tendPlot(p,'seed','tomato').plot;expect(seed).toMatchObject({kind:'tomato',stage:0});expect(tendPlot(seed,'seed','carrot').plot).toBe(seed);expect(tendPlot(seed,'harvest','carrot').harvested).toBe(false);expect(tendPlot({...seed,stage:4},'harvest','carrot')).toMatchObject({harvested:true,plot:{kind:null,stage:0}});});
 it('round trips the isometric ground projection',()=>{const [x,z]=unproject(...project(8.5,10.5));expect(x).toBeCloseTo(8.5);expect(z).toBeCloseTo(10.5);});
 it('keeps walkers out of house, pond and map edges',()=>{expect(walkable(4,4)).toBe(false);expect(walkable(14,3)).toBe(false);expect(walkable(0,8)).toBe(false);expect(walkable(8,8)).toBe(true);});
});