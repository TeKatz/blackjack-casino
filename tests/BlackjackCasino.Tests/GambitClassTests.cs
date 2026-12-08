using System.Text.Json;
using BlackjackCasino.Core.Gambit;

namespace BlackjackCasino.Tests;
public sealed class GambitClassTests
{
    private static GambitRun Run(GambitProgress p)=>p.Run??throw new InvalidOperationException("Expected active run.");
    private static GambitProgress Battle(int hero,params int[] hand)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,0,42);
        var entered=Gambit.Apply(p,"route",0,hero,0,0,0);
        var r=Run(entered);r.ClassVersion=0;r.ArchetypeTriggers=0;r.Block=0;GambitCombat.Spawn(r,0,2,1);
        foreach(var f in r.Foes){f.MaxHealth=100;f.Health=100;}
        GambitCombat.Sync(r);r.Hand=[..hand];r.Energy=20;
        return entered;
    }
    private static GambitProgress Play(GambitProgress p,int i=0,int target=0)=>Gambit.Apply(p,"play",i,0,0,0,0,target);

    [Fact] public void WardenBuildsResolveFromDefenseAndSpendsItOnFinisher()
    {
        var p=Battle(0,1,2);
        var guard=Play(p);Assert.Equal(1,Run(guard).ClassResource);
        var r=Run(guard);r.Foes[0].Enemy=0;r.Foes[1].Enemy=1;r.Turn=3;r.Block=30;GambitCombat.Sync(r);
        var next=Gambit.Apply(guard,"end",-1,0,0,0,0);
        var after=Run(next);Assert.Equal(3,after.ClassResource);Assert.Equal(2,after.ClassEventAmount);
        after.Hand=[2];var finisher=Play(next,0,1);var final=Run(finisher);
        Assert.Equal(0,final.ClassResource);Assert.Equal("spend",final.ClassEvent);Assert.Equal(3,final.ClassEventAmount);
        Assert.Equal(100,final.Foes[0].Health);Assert.Equal(89,final.Foes[1].Health);
    }

    [Fact] public void RogueComboCapsAndAreaFinisherSpendsOnce()
    {
        var p=Battle(1,20,25,25,39);p=Play(p);p=Play(p);p=Play(p);
        var before=Run(p);Assert.Equal(5,before.ClassResource);
        int a=before.Foes[0].Health,b=before.Foes[1].Health;
        var next=Play(p);var r=Run(next);
        Assert.Equal(0,r.ClassResource);Assert.Equal(a-47,r.Foes[0].Health);Assert.Equal(b-47,r.Foes[1].Health);
        Assert.Equal(8,r.Block);Assert.Equal(5,r.Foes[0].Poison);Assert.Equal(5,r.Foes[1].Poison);
    }

    [Fact] public void ArcanistDischargeRefundsEnergyAtThreeCharges()
    {
        var p=Battle(2,40,44,43);p=Play(p);p=Play(p);
        var before=Run(p);Assert.Equal(3,before.ClassResource);
        int energy=before.Energy,hp=before.Foes[1].Health;
        var next=Play(p,0,1);var r=Run(next);
        Assert.Equal(0,r.ClassResource);Assert.Equal(energy-1,r.Energy);Assert.Equal(hp-27,r.Foes[1].Health);
    }

    [Fact] public void AlchemistReactionsAreOrderIndependentAndResolveOnce()
    {
        foreach(bool reverse in new[]{false,true})
        {
            var p=Battle(3,reverse?65:60,reverse?60:65);
            p=Play(p,0,1);Assert.NotEqual("none",Run(p).Reagent);
            var next=Play(p,0,1);var r=Run(next);
            Assert.Equal("none",r.Reagent);Assert.Equal("toxic",r.ClassEvent);Assert.Equal(5,r.Foes[1].Poison);Assert.Equal(0,r.Foes[0].Poison);
        }
        var neutral=Play(Play(Battle(3,60,61)));
        Assert.Equal(13,Run(neutral).Block);Assert.Equal("neutralize",Run(neutral).ClassEvent);
        var distill=Play(Play(Battle(3,61,65)));
        Assert.Equal(21,Run(distill).Energy);Assert.Equal("distill",Run(distill).ClassEvent);
        var repeat=Play(Play(Battle(3,60,60)));
        Assert.Equal("toxin",Run(repeat).Reagent);Assert.Equal("store",Run(repeat).ClassEvent);
    }

    [Fact] public void ClassStatePersistsAndInvalidStateIsRejected()
    {
        var p=Play(Battle(3,60,65));var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))??throw new InvalidOperationException();
        Assert.True(Gambit.Valid(restored));Assert.Equal("toxin",Run(restored).Reagent);
        Assert.Equal(JsonSerializer.Serialize(Play(p)),JsonSerializer.Serialize(Play(restored)));
        Run(restored).ClassResource=1;Assert.False(Gambit.Valid(restored));
        var old=Battle(0,1);Assert.Equal(0,Run(old).ClassResource);Assert.Equal("none",Run(old).Reagent);
        var saved=Play(old);var r=Run(saved);r.Phase="reward";r.Offers=[];
        var route=Gambit.Apply(saved,"reward",-1,0,0,0,0);
        Assert.Equal(0,Run(route).ClassResource);Assert.Equal("",Run(route).ClassEvent);
    }

    [Fact] public void AllClassRulesReferToTheNativeCatalogAndUpgradesUseBaseRule()
    {
        Assert.Equal(160,GambitClass.Cards.Length);
        Assert.All(GambitClass.Cards,c=>Assert.Equal(c.Id,GambitCards.Get(c.Id).Id));
        var p=Battle(0,81,82);p=Play(p);Assert.Equal(1,Run(p).ClassResource);
        var next=Play(p);Assert.Equal(90,Run(next).Foes[0].Health);
        Assert.Equal(0,Run(next).ClassResource);
    }
}
