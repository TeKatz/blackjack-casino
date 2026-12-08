using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitArchetypeTests
{
    private static GambitRun R(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Battle(int hero,int starter,params int[] hand)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,starter,42);
        p=Gambit.Apply(p,"route",0,hero,0,starter,0);
        var r=R(p);r.Foes=[new(){Slot=0,Enemy=2,Health=200,MaxHealth=200,IntentScale=100}];
        r.Hand=[..hand];r.Draw.Clear();r.Discard.Clear();r.Energy=20;r.Block=0;r.ClassResource=0;r.ArchetypeTriggers=0;GambitCombat.Sync(r);return p;
    }
    private static GambitProgress Play(GambitProgress p)=>Gambit.Apply(p,"play",0,0,0,0,0,0);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    [Fact] public void AllTwelveDecksAreDistinctAndHaveOnlyClassCards()
    {
        Assert.Equal(12,GambitArchetypes.Catalog.Length);
        foreach(var a in GambitArchetypes.Catalog)
        {
            var r=Gambit.Start(a.Hero,0,a.Starter,42);
            Assert.Equal(a.Deck,r.Deck.ToArray());Assert.Equal(10,r.Deck.Count);
            Assert.All(r.Deck,id=>Assert.Equal(a.Hero,GambitCards.Get(id).Hero));
            Assert.All(a.Synergies,id=>Assert.Equal(a.Hero,GambitCards.Get(id).Hero));
            Assert.Equal(GambitArchetypes.CurrentVersion,r.ClassVersion);
        }
        foreach(var group in GambitArchetypes.Catalog.GroupBy(a=>a.Hero))
        foreach(var a in group)
        foreach(var b in group.Where(x=>x.Starter!=a.Starter))
            Assert.True(a.Deck.Except(b.Deck).Count()>=3);
    }
    [Theory]
    [InlineData(0,0,1,0,0,"block")]
    [InlineData(0,1,0,0,11,"damage")]
    [InlineData(0,2,2,3,11,"blockDraw")]
    [InlineData(1,0,23,3,21,"block")]
    [InlineData(1,1,22,0,4,"poison")]
    [InlineData(1,2,25,0,3,"evasion")]
    [InlineData(2,0,43,3,31,"damage")]
    [InlineData(2,1,204,0,0,"channel")]
    [InlineData(2,2,42,0,5,"block")]
    public void ArchetypePassivesTriggerExactlyOnceAndForecastMatches(int hero,int starter,int card,int resource,int expectedDamage,string effect)
    {
        var p=Battle(hero,starter,card,card);var r=R(p);r.ClassResource=resource;
        var forecast=Gambit.Preview(r)[0].Targets[0];
        var first=Play(p);var n=R(first);
        Assert.Equal(expectedDamage,200-n.Foes[0].Health);
        Assert.Equal(200-n.Foes[0].Health,forecast.HealthLoss);
        Assert.Equal(1,n.ArchetypeTriggers);Assert.Single(n.CombatEvents,e=>e.Kind=="archetype"&&e.Detail==effect);
        Assert.Equal(JsonSerializer.Serialize(first),JsonSerializer.Serialize(Play(Restore(p))));
        if(n.PendingKind!="")first=Gambit.Apply(first,"choice",-1,0,0,0,0);
        R(first).Hand=[card];R(first).ClassResource=resource;
        var second=Play(first);
        Assert.Single(R(second).CombatEvents,e=>e.Kind=="archetype");
        if(R(second).PendingKind!="")second=Gambit.Apply(second,"choice",-1,0,0,0,0);
        Assert.Equal(0,R(Gambit.Apply(second,"end",-1,0,0,0,0)).ArchetypeTriggers);
    }
    [Theory]
    [InlineData(0,60,65,"poison",5,0)]
    [InlineData(1,60,61,"cleanse",0,12)]
    [InlineData(2,61,65,"draw",0,7)]
    public void AlchemistSpecializationsHaveDifferentReactions(int starter,int firstCard,int secondCard,string effect,int poison,int block)
    {
        var p=Battle(3,starter,firstCard,secondCard);R(p).PlayerPoison=3;
        var a=Play(p);var b=Play(a);var r=R(b);
        Assert.Equal(poison,r.Foes[0].Poison);Assert.Equal(block,r.Block);
        Assert.Single(r.CombatEvents,e=>e.Kind=="archetype"&&e.Detail==effect);
        Assert.Equal(starter==1?1:3,r.PlayerPoison);
        Assert.Equal(JsonSerializer.Serialize(b),JsonSerializer.Serialize(Play(Restore(a))));
    }
    [Fact] public void LegacySaveUsesOldReactionAndNoSpecialization()
    {
        var p=Battle(3,0,60,65);R(p).ClassVersion=0;
        var r=R(Play(Play(Restore(p))));
        Assert.Equal(5,r.Foes[0].Poison);Assert.Equal(0,r.ArchetypeTriggers);
        Assert.DoesNotContain(r.CombatEvents,e=>e.Kind=="archetype");
    }
    [Fact] public void RewardSynergiesHaveBoundedWeightBonus()
    {
        var r=Gambit.Start(0,0,0,42);
        Assert.Equal(75,GambitArchetypes.RewardWeight(r,GambitCards.Get(1),50));
        Assert.Equal(50,GambitArchetypes.RewardWeight(r,GambitCards.Get(0),50));
        r.ClassVersion=0;Assert.Equal(50,GambitArchetypes.RewardWeight(r,GambitCards.Get(1),50));
    }
}
