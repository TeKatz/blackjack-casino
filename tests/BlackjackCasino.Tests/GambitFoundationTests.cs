using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitFoundationTests
{
    private static GambitProgress Battle(int hero,params int[] hand)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,0,42);
        p=Gambit.Apply(p,"route",0,hero,0,0,0);
        var r=p.Run!;r.ClassVersion=0;r.ArchetypeTriggers=0;r.Block=0;r.Foes=[new(){Slot=0,Enemy=2,Health=100,MaxHealth=100,IntentScale=100}];
        r.Hand=[..hand];r.Draw.Clear();r.Discard.Clear();r.Energy=20;GambitCombat.Sync(r);return p;
    }
    [Fact] public void RandomStreamsAreIndependentAndReplayAfterSerialization()
    {
        var a=Gambit.Start(0,0,0,42);var b=a.Copy();
        for(int i=0;i<100;i++)GambitRandom.Next(a,7,GambitRandomStream.Shuffle);
        Assert.Equal(GambitRandom.Next(a,1000,GambitRandomStream.Loot),GambitRandom.Next(b,1000,GambitRandomStream.Loot));
        var restored=JsonSerializer.Deserialize<GambitRun>(JsonSerializer.Serialize(a))!;
        for(int i=0;i<50;i++)Assert.Equal(GambitRandom.Next(a,11,GambitRandomStream.Shuffle),GambitRandom.Next(restored,11,GambitRandomStream.Shuffle));
        var orders=new HashSet<string>();
        for(uint seed=0;seed<4096;seed++)
        {
            var r=Gambit.Start(0,0,0,seed);int[] cards=[0,1,2,3,4];
            for(int i=4;i>0;i--){int j=GambitRandom.Next(r,i+1,GambitRandomStream.Shuffle);(cards[i],cards[j])=(cards[j],cards[i]);}
            orders.Add(string.Join(",",cards));
        }
        Assert.Equal(120,orders.Count);
    }
    [Fact] public void EveryUpgradeHasAnEffectAndStableIdentity()
    {
        foreach(var c in GambitCatalog.Cards)
        {
            var upgraded=GambitCards.Effective(c.Id+80);
            Assert.Equal(c.Id,upgraded.Id);Assert.NotEqual(c,upgraded);
        }
        Assert.Equal(3,GambitCards.Effective(124).Draw);
        Assert.Equal(0,GambitCards.Effective(117).Cost);
    }
    [Fact] public void ResolvedCardCannotImmediatelyDrawItself()
    {
        var p=Battle(2,47);var after=Gambit.Apply(p,"play",0,0,0,0,0,0).Run!;
        Assert.Empty(after.Hand);Assert.Equal(47,Assert.Single(after.Discard));
    }
    [Fact] public void NativePreviewMatchesDirectDamageWithoutMutation()
    {
        var p=Battle(0,91);var r=p.Run!;r.ClassResource=4;r.Strength=2;r.Foes[0].Vulnerable=1;r.Foes[0].Block=7;r.Relics=[52];GambitCombat.Sync(r);
        string before=JsonSerializer.Serialize(p);var preview=Assert.Single(Gambit.Preview(r));
        Assert.Equal(before,JsonSerializer.Serialize(p));
        var after=Gambit.Apply(p,"play",0,0,0,0,0,0).Run!;
        Assert.Equal(100-after.Foes[0].Health,Assert.Single(preview.Targets).HealthLoss);
        Assert.Equal(2,preview.Cost);
    }
    [Fact] public void RetainedAndPowerCardsPersistAndExhaustIsTracked()
    {
        var p=Battle(0,13,17,7);
        p=Gambit.Apply(p,"play",1,0,0,0,0);
        p=Gambit.Apply(p,"play",1,0,0,0,0);
        Assert.Equal(17,Assert.Single(p.Run!.Powers));Assert.Equal(7,Assert.Single(p.Run!.Exhausted));
        var next=Gambit.Apply(p,"end",-1,0,0,0,0).Run!;
        Assert.Contains(13,next.Hand);Assert.Equal(2,next.Block);
        Assert.Equal(17,Assert.Single(next.Powers));Assert.Equal(7,Assert.Single(next.Exhausted));
    }
    [Fact] public void EncounterBudgetRespectsEnemyRolesAndSummoningDoesNotWeakenLeader()
    {
        var r=Gambit.Start(0,0,0,42);
        GambitCombat.Spawn(r,3,2,1);
        Assert.Equal(33,r.Foes.Sum(f=>f.MaxHealth));Assert.True(r.Foes[1].MaxHealth>r.Foes[0].MaxHealth);
        var p=Battle(0,1);var battle=p.Run!;battle.Foes[0].Enemy=24;GambitCombat.Sync(battle);
        var next=Gambit.Apply(p,"end",-1,0,0,0,0).Run!;
        Assert.Equal(2,next.Foes.Count);Assert.Equal(100,next.Foes[0].IntentScale);Assert.Equal(65,next.Foes[1].IntentScale);
    }
    [Fact] public void MultiHitUsesPerHitStrengthAndNativePreview()
    {
        var p=Battle(1,26);var r=p.Run!;r.Strength=3;r.Foes[0].Block=5;GambitCombat.Sync(r);
        var preview=Assert.Single(Assert.Single(Gambit.Preview(r)).Targets);
        Assert.Equal(17,preview.HealthLoss);Assert.Equal(5,preview.BlockLoss);
        var after=Gambit.Apply(p,"play",0,0,0,0,0,0).Run!;
        Assert.Equal(83,after.Foes[0].Health);Assert.Equal(5,after.Foes[0].Poison);
    }
    [Fact] public void EndTurnForecastIsExactAndDoesNotMutateSave()
    {
        var p=Battle(0,1);var r=p.Run!;r.PlayerPoison=2;r.Foes[0].Enemy=3;GambitCombat.Sync(r);
        string before=JsonSerializer.Serialize(p);var forecast=Gambit.PreviewEnd(r)!;
        Assert.Equal(before,JsonSerializer.Serialize(p));
        var after=Gambit.Apply(p,"end",-1,0,0,0,0).Run!;
        Assert.Equal(after.Health,forecast.Health);Assert.Equal(after.Phase,forecast.Phase);
    }
    [Fact] public void RemovalPricesIncreaseAndUseBlackMarketDiscount()
    {
        var r=Gambit.Start(0,0,0,42);r.Removals=2;
        Assert.Equal(55,GambitWorld.RemovePrice(r));r.Phase="shop";r.Path=["blackmarket"];
        Assert.Equal(45,GambitWorld.RemovePrice(r));
    }
}
