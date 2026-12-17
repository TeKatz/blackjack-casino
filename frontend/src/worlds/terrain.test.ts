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
