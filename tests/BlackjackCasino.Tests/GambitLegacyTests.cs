using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitLegacyTests
{
    private static GambitRun R(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Act(GambitProgress p,string action,int value=-1,int target=-1,int seconds=0)=>Gambit.Apply(p,action,value,0,0,0,0,target,activeSeconds:seconds);
    private static GambitProgress Start(int difficulty=0,int challenge=-1,int hero=0,int starter=0)=>Gambit.Apply(new(),"start",-1,hero,difficulty,starter,42,legacy:true,challenge:challenge,enforceUnlocks:false);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    private static GambitProgress TerminalReward(GambitProgress p)
    {
        // Use the real path to the final boss and normal reward-to-win transition.
        var r=R(p);var nodes=GambitMap.Nodes(r);
        var chain=new List<GambitMapNode>{nodes.Single(n=>n.Act==3&&n.Kind=="boss")};
        while(chain[0].Id/3>0)chain.Insert(0,nodes.First(n=>n.Next.Contains(chain[0].Id)));
        r.Act=3;r.Room=8;r.Path=chain.Select(n=>n.Kind).ToList();r.MapTrail=chain.Select(n=>n.Id).ToList();
        r.Phase="reward";r.Routes.Clear();r.Offers.Clear();r.Enemy=29;r.GuardiansWon=[24,26,29];r.Victories=10;
        return p;
    }
    [Fact] public void AscensionUnlockIsPerClassAndAWinCannotBeRecordedTwice()
    {
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(new(),"start",-1,0,1,0,42,legacy:true));
        var p=TerminalReward(Start());var won=Act(p,"reward");Assert.Equal("won",R(won).Phase);
        Assert.Equal(1,won.Wins);Assert.Equal(1,won.Career.Mastery[0].Wins);Assert.Equal(1,GambitLegacy.Unlocked(won.Career,0));Assert.Equal(0,GambitLegacy.Unlocked(won.Career,1));
        Assert.Single(won.Career.History);Assert.Equal("won",won.Career.History[0].Outcome);
        Assert.Throws<ArgumentException>(()=>Act(Restore(won),"reward"));
        var next=Gambit.Apply(Restore(won),"start",-1,0,1,1,42,legacy:true);
        Assert.Equal(1,R(next).Difficulty);Assert.Equal(2,next.Runs);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(won,"start",-1,1,1,0,42,legacy:true));
    }
    [Fact] public void AscensionsAreCumulativeAndOldRulesRemainUnchanged()
    {
        var old=Gambit.Start(0,7,0,42);var now=R(Start(7));
        Assert.DoesNotContain(GambitMechanics.Debt,old.Deck);Assert.Contains(GambitMechanics.Debt,now.Deck);
        Assert.All(Enumerable.Range(1,7),tier=>Assert.True(GambitLegacy.Tier(now,tier)));
        Assert.False(GambitLegacy.Tier(old,1));Assert.Equal(36,GambitLegacy.Price(now,30));Assert.Equal(30,GambitLegacy.Price(old,30));
        var normal=R(Act(Start(),"route",0));var high=R(Act(Start(7),"route",0));Assert.Equal(5,normal.Hand.Count);Assert.Equal(4,high.Hand.Count);
    }
    [Fact] public void FixedTrialsUseIndependentRecordsAndNeverUnlockAscension()
    {
        for(int i=0;i<6;i++)
        {
            var p=Start(challenge:i);Assert.Equal(GambitLegacy.Challenges[i].Seed,R(p).MapSeed);
            Assert.Equal(1,p.Career.Challenges[i].Runs);Assert.Equal(0,p.Career.Mastery[0].Runs);
            var won=Act(TerminalReward(p),"reward");Assert.Equal(1,won.Career.Challenges[i].Wins);
            Assert.Equal(0,won.Career.TotalXp);Assert.Equal(0,GambitLegacy.Unlocked(won.Career,0));Assert.Equal(-1,won.BestDifficulty);
        }
    }
    [Fact] public void ChallengeRulesApplyToActualNativeInventoryAndDeck()
    {
        var glass=R(Start(challenge:0));Assert.Equal(GambitCatalog.Heroes[0].Health/2,glass.MaxHealth);
        Assert.Equal(3,R(Start(challenge:1)).Deck.Count(id=>id==GambitMechanics.Debt));
        var collector=R(Start(challenge:2));Assert.Equal(10,GambitLegacy.Cap(collector));Assert.Equal(32,GambitLegacy.Price(collector,25,true));
        collector.Relics=Enumerable.Range(0,9).ToList();GambitEquipment.OfferRelic(collector,9);Assert.Equal(10,collector.Relics.Count);
        GambitEquipment.OfferRelic(collector,10);Assert.Equal(10,collector.PendingRelic);GambitEquipment.ChooseRelic(collector,0);Assert.Contains(10,collector.Relics);
        var purist=R(Start(challenge:4));Assert.Equal(-1,GambitEquipment.RollRelic(purist,_=>0));Assert.Throws<ArgumentException>(()=>GambitEquipment.OfferRelic(purist,0));
        var wild=R(Start(challenge:5));Assert.Equal(10,wild.Deck.Count);Assert.All(wild.Deck,id=>Assert.Equal(0,GambitCards.Get(id).Hero));
        Assert.Equal(wild.Deck,R(Start(challenge:5)).Deck);
    }
    [Fact] public void AlternateDeckUnlockIsEnforcedByNativeEngine()
    {
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(new(),"start",-1,0,0,0,42,legacy:true,alternate:true));
        var p=new GambitProgress();p.Career.Mastery[0]=new GambitMastery(Xp:200);
        var alt=R(Gambit.Apply(p,"start",-1,0,0,0,42,legacy:true,alternate:true));
        Assert.Equal(10,alt.Deck.Count);Assert.NotEqual(GambitArchetypes.Get(0,0).Deck,alt.Deck.ToArray());Assert.Equal(GambitCatalog.Heroes[0].Health,alt.MaxHealth);
    }
    [Fact] public void AbandonRecordsOneHistoryEntryAndClampsActiveTime()
    {
        var p=Start();var entered=Act(p,"route",0,seconds:10);
        var ended=Act(Restore(entered),"abandon",seconds:999);
        Assert.Equal(1,ended.Career.Abandoned);Assert.Equal(1,ended.Career.Finished);Assert.Equal(130,ended.Career.ActiveSeconds);
        var h=Assert.Single(ended.Career.History);Assert.Equal("abandoned",h.Outcome);Assert.Equal(130,h.ActiveSeconds);Assert.Equal(42u,h.Seed);
        Assert.Throws<ArgumentException>(()=>Act(ended,"abandon"));Assert.Equal(JsonSerializer.Serialize(ended),JsonSerializer.Serialize(Restore(ended)));
    }
    [Fact] public void GlobalAchievementClaimUsesExistingCasinoCoinsAndCanOnlyBeClaimedOnce()
    {
        var profile=new PlayerProfileState{GambitRecords=new GambitCareer{Runs=1,Wins=1,BestDifficulty=7}};
        profile.GambitRecords.Mastery[0]=new GambitMastery(Runs:1,Wins:1,Best:7);
        var service=new ProgressionService(profile);long coins=profile.Coins;
        var claim=service.ClaimChallenge("gambit-wins-1");Assert.True(claim.Success);Assert.True(profile.Coins>coins);
        long after=profile.Coins;Assert.False(service.ClaimChallenge("gambit-wins-1").Success);Assert.Equal(after,profile.Coins);
        Assert.True(service.ClaimChallenge("gambit-ascension-8").Success);Assert.Contains("title-gambit-midnight",profile.OwnedCosmeticIds);
        Assert.False(service.ClaimChallenge("gambit-all-archetypes").Success);
    }
    [Fact] public void LegacyCountersAppearInGlobalCasinoWithoutFabricatingHistory()
    {
        var p=new GambitProgress{Runs=12,Wins=3,Battles=75,CardsPlayed=1100,BestDifficulty=4};
        var c=GambitLegacy.Snapshot(p);Assert.Equal(12,c.Runs);Assert.Equal(3,c.Finished);Assert.Empty(c.History);Assert.Equal(0,c.WinningClasses);
        var profile=new PlayerProfileState{GambitRecords=c};ProfileNormalization.Normalize(profile);
        var challenges=ChallengeRegistry.All.Where(x=>x.Category==ChallengeCategory.MidnightGambit).ToArray();
        Assert.Equal(59,challenges.Length);Assert.Equal(59,challenges.Select(x=>x.Id).Distinct().Count());
        Assert.True(ChallengeRegistry.Complete(profile,challenges.Single(x=>x.Id=="gambit-wins-1")));
        Assert.False(ChallengeRegistry.Complete(profile,challenges.Single(x=>x.Id=="gambit-all-archetypes")));
        Assert.Equal(4,c.BestDifficulty);Assert.Equal(0m,ChallengeRegistry.Progress(profile,challenges.Single(x=>x.Id=="gambit-ascension-5")));
        Assert.All(challenges,x=>Assert.False(string.IsNullOrWhiteSpace(ExpandedChallengeCatalog.Localize(x,true).Description)));
    }
}
