import {initial,progress,research,price,restoreProgress} from './discovery';
import {biosphere} from './life';
import {expect,it} from 'vitest';
import {decode,encode,genesis,globe,sculpt} from './terrain';

it('restores edited terrain and sea level exactly and rejects incompatible maps',()=>{
 const {points}=globe(12);
 const world=genesis(points,273);
 const original=world.heights.slice();
 world.sea=.034;
 sculpt(points,world,[0,0,1],'raise',.25,.8,0);
 expect(world.heights).not.toEqual(original);
 const saved=encode(world);
 expect(decode(saved,original.length)).toEqual(world);
 expect(decode(saved,original.length+1)).toBeNull();
 world.heights[0]=NaN;
 expect(decode(encode(world),original.length)).toBeNull();
});

it('welds the globe across all face boundaries with opposite edge orientations',()=>{
 const {indices}=globe(8);
 const edges=new Set<string>();
 for(let i=0;i<indices.length;i+=3){
  for(let j=0;j<3;j++){
   const a=indices[i+j],b=indices[i+(j+1)%3];
   if(!edges.delete(a+'-'+b))edges.add(b+'-'+a);
  }
 }
 expect(edges.size).toBe(0);
});

it('restores populations and lineage names and rejects out-of-range animals',()=>{
 const {points,indices}=globe(32),world=genesis(points,273);
 const life=biosphere(points,indices);
 life.update(world);
 life.fauna.rename(0,'Orion');
 for(let i=0;i<60;i++)life.tick(world,.1,.6);
 const saved=life.snapshot(),before=life.stats();
 expect(before.count).toBeGreaterThan(0);
 life.update(world,true);
 expect(life.restore(world,saved)).toBe(true);
 expect(life.stats().nodes).toEqual(before.nodes);
 const invalid=JSON.parse(saved);
 invalid.fauna.herds[0][0].at=-1;
 expect(life.restore(world,JSON.stringify(invalid))).toBe(false);
 expect(life.stats().count).toBe(before.count);
});

it('loads the original two-channel biosphere and retains local climate shifts',()=>{
 const {points,indices}=globe(16),world=genesis(points,273);
 const life=biosphere(points,indices);
 life.update(world);
 const archive=JSON.parse(life.snapshot());
 archive.plants=btoa(atob(archive.plants).slice(0,world.heights.length*2));
 expect(life.restore(world,JSON.stringify(archive))).toBe(true);
 const before=life.climate[0];
 life.strike(world,{kind:'frost',centre:[points[0],points[1],points[2]],radius:.25,strength:.8});
 expect(before-life.climate[0]).toBeGreaterThan(40);
 const saved=life.snapshot();
 life.update(world,true);
 expect(life.restore(world,saved)).toBe(true);
 expect(before-life.climate[0]).toBeGreaterThan(40);
});

it('grants discovery rewards once, enforces research dependencies and preserves creative access',()=>{
 const {points,indices}=globe(16);
 const life=biosphere(points,indices);
 life.update(genesis(points,273));
 const start={seed:273,creative:false,name:'Gaia'};
 const p=initial(start);
 p.seen.push(0,2,4);
 progress(p,life,0);
 const saved=restoreProgress(start,JSON.parse(JSON.stringify(p)));
 progress(saved,life,0);
 expect(saved).toEqual(p);
 expect(research(saved,'flora')).toBe(false);
 expect(research(saved,'hydro')).toBe(true);
 expect(research(saved,'hydro')).toBe(false);
 expect(price(saved,'rain')).toBe(3);
 expect(price(saved,'impact')).toBe(Infinity);
 expect(price(initial({...start,creative:true}),'impact')).toBe(0);
});
