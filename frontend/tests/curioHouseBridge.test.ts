import {describe, expect, it} from 'vitest';
import {readSnapshot} from '../src/curioHouse/protocol';

const run = {
  day:1, week:1, rent:75, money:44, minutes:360, lesson:2, phase:0, visits:0,
  negotiated:false, story:'unknown', specialty:'', tools:{}, brushMinutes:15, repairMinutes:30, brushCost:3, clothCost:5,
  stockCapacity:6,equipmentLimit:0,equippedCount:0,dayMinuteLimit:360,clues:0,caravan:'',canHearRumor:false,canResolve:false,evidenceReward:14,
  market:[], stock:[{id:10,kind:0,maximum:100,state:'',equipped:false,equipBlock:null,discoveries:[],claim:false,claimOffer:0,jewelryDetail:null,cost:16,examined:false,restorationCost:0,risk:'surface',treatments:[],wear:51,benchU:null,benchV:null,condition:null,genuine:null,value:null}], buyer:null,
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

  it('accepts an examined antiquity and rejects unknown discovery actions',()=>{
    const piece={...run.stock[0],kind:14,examined:true,condition:55,genuine:true,value:24,treatments:[
      {action:'brush',cost:3,minutes:15,condition:73,wear:0,value:30,block:null},
      {action:'cloth',cost:5,minutes:30,condition:85,wear:51,value:32,block:'dirty'},
    ],discoveries:[{action:'open-journal',minutes:0,condition:45,maximum:90,coins:0,block:null}]};
    expect(readSnapshot(envelope({...snapshot,run:{...run,stock:[piece]}}))?.run?.stock[0].discoveries[0].maximum).toBe(90);
    expect(readSnapshot(envelope({...snapshot,run:{...run,stock:[{...piece,discoveries:[{...piece.discoveries[0],action:'invalid'}]}]}}))).toBeNull();
  });

  it('rejects unknown versions, malformed sessions and invalid item sprite indices',()=>{
    expect(readSnapshot(envelope({...snapshot,version:2}))).toBeNull();
    expect(readSnapshot(envelope({...snapshot,session:'previous'}))).toBeNull();
    expect(readSnapshot(envelope({...snapshot,run:{...run,stock:[{...run.stock[0],kind:16}]}}))).toBeNull();
  });
});
