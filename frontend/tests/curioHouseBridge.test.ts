import {describe, expect, it} from 'vitest';
import {readSnapshot} from '../src/curioHouse/protocol';

const run = {
  day:1, week:1, rent:75, money:44, minutes:360, lesson:2, phase:0, visits:0,
  negotiated:false, story:'unknown', specialty:'', tools:{}, brushMinutes:15, repairMinutes:30, brushCost:3, clothCost:5,
  market:[], stock:[{id:10,kind:0,cost:16,examined:false,restorationCost:0,risk:'surface',treatments:[],wear:51,benchU:null,benchV:null,condition:null,genuine:null,value:null}], buyer:null,
};
const snapshot = {
  version:1, revision:3, session:'a'.repeat(32), status:'valid', error:'', run,
};
const envelope = (data:unknown) => ({type:'lobby.curio-house.snapshot',data});

describe('Curio House snapshots',()=>{
  it('accepts a profile menu and a run with concealed item details',()=>{
    expect(readSnapshot(envelope({...snapshot,run:null}))?.run).toBeNull();
    expect(readSnapshot(envelope(snapshot))?.run?.stock[0]).toEqual(run.stock[0]);
  });

  it('rejects unknown versions, malformed sessions and invalid item sprite indices',()=>{
    expect(readSnapshot(envelope({...snapshot,version:2}))).toBeNull();
    expect(readSnapshot(envelope({...snapshot,session:'previous'}))).toBeNull();
    expect(readSnapshot(envelope({...snapshot,run:{...run,stock:[{...run.stock[0],kind:6}]}}))).toBeNull();
  });
});
