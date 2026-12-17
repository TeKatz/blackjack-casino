import {describe,it,expect} from 'vitest';
import {isAlbum,isAlbumResult,previewAlbum} from './albumBridge';
import {filterChallenges,isChallenges,isStatistics,isAccount,isPrestigeOutcome,isHistory,isVault,previewChallenges,previewStatistics,previewAccount,previewHistory,previewVault} from './recordsBridge';
describe('Growing challenge catalogues',()=>{
  it('accepts new categories and milestones while checking every entry',()=>{
    const categories=Array.from({length:36},(_,i)=>i===35?'Bounce':'Game '+i);
    const entries=Array.from({length:1020},(_,i)=>({
      ...previewChallenges.entries[2],id:'challenge-'+i,category:categories[i%categories.length],
    }));
    const data={...previewChallenges,entries,categories,total:entries.length,complete:0,ready:0,readyCoins:0};
    expect(isChallenges(data)).toBe(true);
    expect(isChallenges({...data,total:1000})).toBe(false);
    entries[1019].coinReward=-1;
    expect(isChallenges(data)).toBe(false);
  });
});
describe('Album bridge',()=>{
 it('rejects incomplete catalogues and forged pack receipts',()=>{
   expect(isAlbum(previewAlbum)).toBe(false);
   expect(isAlbumResult({operation:'open',id:'Common',success:true,message:'Opened'})).toBe(true);
   expect(isAlbumResult({operation:'grant',id:'Common',success:true,message:'fake'})).toBe(false);
   expect(isAlbumResult({operation:'complete',id:'a',success:'yes',message:'fake'})).toBe(false);
 });
});
describe('Challenges and Statistics bridge',()=>{
  it('validates native data and rejects malformed rewards',()=>{
    expect(isChallenges(previewChallenges)).toBe(true);
    expect(isStatistics(previewStatistics)).toBe(true);
    expect(isAccount(previewAccount)).toBe(true);
    expect(isPrestigeOutcome({success:true,message:'Prestige reached',prestige:4,level:0,
      reward:{prestige:4,coinsEarned:500}})).toBe(true);
    expect(isPrestigeOutcome({success:true,message:'Forged payout',prestige:4,level:0,
      reward:{prestige:4,coinsEarned:500000}})).toBe(false);
    expect(isPrestigeOutcome({success:'yes',message:'x',prestige:4,level:0,reward:null})).toBe(false);
    expect(isHistory(previewHistory)).toBe(true);
    expect(isVault(previewVault)).toBe(true);
    expect(isVault({...previewVault,progress:1.8})).toBe(false);
    expect(isAccount({...previewAccount,portraits:[{id:'x',name:3,description:'a'}]})).toBe(false);
    expect(isHistory({total:1,entries:[{id:'x',hands:[{name:'x',cards:'x'}]}]})).toBe(false);
    expect(isChallenges({...previewChallenges,entries:[{...previewChallenges.entries[0],coinReward:-100}]})).toBe(false);
    expect(isChallenges({...previewChallenges,entries:[{...previewChallenges.entries[0],id:'../../escape'}]})).toBe(false);
    expect(isStatistics({...previewStatistics,games:[{...previewStatistics.games[0],metrics:[{label:'A',value:3}]}]})).toBe(false);
  });
  it('accepts typed exclusive title rewards without treating them as portraits',()=>{
    const entries=previewChallenges.entries.map((entry,i)=>i===0?{...entry,cosmeticReward:'Dice Virtuoso',cosmeticRewardVariant:'title-gold',cosmeticRewardKind:'Title'}:entry);
    expect(isChallenges({...previewChallenges,entries})).toBe(true);
    expect(isChallenges({...previewChallenges,entries:entries.map((entry,i)=>i===0?{...entry,cosmeticRewardKind:'invalid'}:entry)})).toBe(false);
  });
  it('respects category, claim state and search together',()=>{
    expect(filterChallenges(previewChallenges.entries,'Blackjack','ready','seat').map(e=>e.id)).toEqual(['bj-50']);
    expect(filterChallenges(previewChallenges.entries,'All','progress','master').map(e=>e.id)).toEqual(['bj-1000']);
    expect(filterChallenges(previewChallenges.entries,'Midnight Manor','ready','')).toEqual([]);
  });
});
