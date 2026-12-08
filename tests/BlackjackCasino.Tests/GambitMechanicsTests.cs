using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitMechanicsTests
{
    private static GambitProgress Battle(int hero,params int[] hand)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,0,42);
        p=Gambit.Apply(p,"route",0,hero,0,0,0);
        var r=p.Run!;r.ClassVersion=0;r.ArchetypeTriggers=0;r.Foes=[new(){Slot=0,Enemy=2,Health=100,MaxHealth=100,IntentScale=100}];r.Hand=[..hand];r.Draw.Clear();r.Discard.Clear();r.Energy=20;r.Block=0;GambitCombat.Sync(r);return p;
    }
    private static GambitProgress Act(GambitProgress p,string action,int value=-1)=>Gambit.Apply(p,action,value,0,0,0,0,0);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    private static GambitRun R(GambitProgress p)=>p.Run??throw new InvalidOperationException("Run missing.");
    [Fact] public void HoverForecastReturnsEveryFoeAndActualPlayerStateWithoutMutatingSave()
    {
        var p=Battle(0,11);var r=R(p);r.Foes.Add(new(){Slot=1,Enemy=3,Health=100,MaxHealth=100,Block=4,IntentScale=65});GambitCombat.Sync(r);
        var before=JsonSerializer.Serialize(p);var forecast=Gambit.Preview(r)[0].Targets.Single(x=>x.Slot==1);
        Assert.Equal(before,JsonSerializer.Serialize(p));var played=Gambit.Apply(p,"play",0,0,0,0,0,1).Run!;
        Assert.NotNull(forecast.Player);Assert.Equal(played.Health,forecast.Player.Health);Assert.Equal(played.Block,forecast.Player.Block);Assert.Equal(played.Energy,forecast.Player.Energy);
        Assert.NotNull(forecast.Foes);Assert.Equal(2,forecast.Foes.Length);
        foreach(var foe in played.Foes){var next=forecast.Foes.Single(x=>x.Slot==foe.Slot);Assert.Equal(foe.Health,next.Health);Assert.Equal(foe.Block,next.Block);Assert.Equal(foe.Poison,next.Poison);Assert.Equal(foe.Weak,next.Weak);Assert.Equal(foe.Vulnerable,next.Vulnerable);}
    }
    [Fact] public void ForecastIncludesPoisonWeakAndCleansedPlayerStatuses()
    {
        var p=Battle(3,62,67);var r=R(p);r.PlayerPoison=5;r.Weak=2;r.Frost=1;r.Health=50;
        var previews=Gambit.Preview(r);var acid=previews[0].Targets[0];var cleanse=previews[1].Targets[0];
        Assert.NotNull(acid.Foes);Assert.True(acid.Foes[0].Poison>0);
        var actual=Gambit.Apply(p,"play",1,0,0,0,0,0).Run!;
        Assert.NotNull(cleanse.Player);Assert.Equal(actual.PlayerPoison,cleanse.Player.PlayerPoison);Assert.Equal(actual.Weak,cleanse.Player.Weak);Assert.Equal(actual.Frost,cleanse.Player.Frost);Assert.Equal(actual.Health,cleanse.Player.Health);Assert.Equal(actual.Energy,cleanse.Player.Energy);
        Assert.Equal(5,r.PlayerPoison);Assert.Equal(2,r.Weak);Assert.Equal(1,r.Frost);
    }
    [Fact] public void All160UpgradesAreExplicitAndImproveWithoutChangingIdentity()
    {
        Assert.Equal(160,GambitCatalog.Cards.Length);
        foreach(var c in GambitCatalog.Cards)
        {
            var u=GambitCards.Effective(c.Id+80);Assert.NotEqual(c,u);Assert.Equal(c.Id,u.Id);
            Assert.Equal(c.Hero,u.Hero);Assert.Equal(c.Area,u.Area);Assert.Equal(c.Rarity,u.Rarity);
            Assert.InRange(u.Cost,0,c.Cost);
        }
        Assert.False(GambitMechanics.Upgradeable(GambitMechanics.Debt));
    }
    [Fact] public void ScryIsAnExplicitSaveStableDecisionAndCannotBeBypassed()
    {
        var p=Battle(2,203,40);R(p).Draw=[43,42,41,40];
        var played=Act(p,"play",0);var r=R(played);Assert.Equal("scry",r.PendingKind);
        Assert.Equal(new[]{41,42,43},r.PendingCards);
        Assert.Throws<ArgumentException>(()=>Act(played,"end"));Assert.Throws<ArgumentException>(()=>Act(played,"play",0));
        Assert.Throws<ArgumentException>(()=>Act(played,"choice",99));
        var discarded=Act(played,"choice",1);
        Assert.Equal(new[]{41,43},R(discarded).PendingCards);Assert.Contains(42,R(discarded).Discard);
        var result=Act(discarded,"choice");Assert.Equal("",R(result).PendingKind);Assert.Equal(new[]{43,41},R(result).Draw);
        Assert.Equal(JsonSerializer.Serialize(result),JsonSerializer.Serialize(Act(Restore(discarded),"choice")));
    }
    [Fact] public void DiscoverIsBoundedAndDeterministicAndDoesNotModifyPermanentDeck()
    {
        var p=Battle(3,231);var d=Act(p,"play",0);var r=R(d);
        Assert.Equal("discover",r.PendingKind);Assert.Equal(3,r.PendingCards.Distinct().Count());
        Assert.All(r.PendingCards,id=>Assert.Equal(3,GambitCards.Get(id).Hero));
        var pick=Act(d,"choice",1);Assert.Equal(r.PendingCards[1],Assert.Single(R(pick).Hand));Assert.Equal(1,R(pick).Generated);
        Assert.Equal(R(p).Deck,R(pick).Deck);
        Assert.Equal(JsonSerializer.Serialize(pick),JsonSerializer.Serialize(Act(Restore(d),"choice",1)));
        Assert.Throws<ArgumentException>(()=>Act(pick,"choice",1));
    }
    [Fact] public void TransformIsTemporaryAndDoesNotAcceptNegativeCards()
    {
        var p=Battle(3,224,220,GambitMechanics.Debt);
        var choice=Act(p,"play",0);Assert.Equal("transform",R(choice).PendingKind);
        Assert.Throws<ArgumentException>(()=>Act(choice,"choice",1));
        var transformed=Act(choice,"choice",0);Assert.NotEqual(220,R(transformed).Hand[0]);
        Assert.Equal("common",GambitCards.Get(R(transformed).Hand[0]).Rarity);Assert.Equal(R(p).Deck,R(transformed).Deck);
        Assert.Equal(JsonSerializer.Serialize(transformed),JsonSerializer.Serialize(Act(Restore(choice),"choice",0)));
    }
    [Fact] public void XCostUsesAllEnergyAndForecastMatchesResolvedHits()
    {
        var p=Battle(2,218);var r=R(p);r.Energy=4;r.Frost=1;
        string original=JsonSerializer.Serialize(p);
        var forecast=Assert.Single(Gambit.Preview(r));Assert.Equal(4,forecast.Cost);Assert.True(forecast.Playable);
        Assert.Equal(original,JsonSerializer.Serialize(p));
        var played=R(Act(p,"play",0));Assert.Equal(0,played.Energy);Assert.Equal(0,played.Frost);
        Assert.Equal(3,played.CombatEvents.Count(e=>e.Kind=="hit"&&e.Card==218));
        Assert.Equal(100-played.Foes[0].Health,Assert.Single(forecast.Targets).HealthLoss);
    }
    [Fact] public void EtherealCardsExhaustAndCurseDamagesOnlyWhenHeld()
    {
        var p=Battle(0,178,GambitMechanics.Dazed,GambitMechanics.Debt);var r=R(p);
        Assert.False(Gambit.Preview(r)[1].Playable);Assert.Throws<ArgumentException>(()=>Act(p,"play",1));
        var result=R(Act(p,"end"));Assert.Contains(178,result.Exhausted);Assert.Contains(GambitMechanics.Dazed,result.Exhausted);
        Assert.Equal(r.Health-2,result.Health);
        Assert.Contains(result.CombatEvents,e=>e.Kind=="curseDamage"&&e.Amount==2);
    }
    [Fact] public void InnateIsGuaranteedInOpeningHandAndDoesNotAddExtraCards()
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,123);R(p).Deck[0]=165;
        var r=R(Act(p,"route",0));Assert.Contains(165,r.Hand);Assert.Equal(5,r.Hand.Count);
    }
    [Fact] public void ChannelAndEchoResolveOnceAcrossSaveAndRestore()
    {
        var p=Battle(2,204);var ch=Act(p,"play",0);Assert.Equal(1,R(ch).ChannelEnergy);
        var n=R(Act(Restore(ch),"end"));Assert.Equal(4,n.Energy);Assert.Equal(0,n.ChannelEnergy);
        p=Battle(3,235,60);var echoed=Act(p,"play",0);Assert.Equal(1,R(echoed).Echo);
        var hit=R(Act(Restore(echoed),"play",0));Assert.Equal(0,hit.Echo);Assert.Equal(86,hit.Foes[0].Health);
        Assert.Equal(2,hit.CombatEvents.Count(e=>e.Kind=="hit"&&e.Card==60));
    }
    [Fact] public void StanceAndEvasionAreAuthoritative()
    {
        var p=Battle(0,164,1,165);var guarded=Act(p,"play",0);Assert.Equal("guard",R(guarded).Stance);
        int block=R(guarded).Block;var defend=Act(guarded,"play",0);Assert.Equal(block+9,R(defend).Block);
        var assault=Act(defend,"play",0);Assert.Equal("assault",R(assault).Stance);
        p=Battle(1,181);R(p).Foes[0].Enemy=3;GambitCombat.Sync(R(p));var evade=Act(p,"play",0);Assert.Equal(1,R(evade).Evasion);
        var end=R(Act(evade,"end"));Assert.Equal(0,end.Evasion);Assert.Single(end.CombatEvents,e=>e.Kind=="evade");
    }
    [Fact] public void CurseEventAddsPermanentDebtAndStatusCardsCannotEnterDeck()
    {
        var r=Gambit.Start(0,0,0,42);r.Path=["event"];r.Phase="event";r.Event=13;int gold=r.Gold;
        Assert.Contains("Cursed Debt",GambitWorld.View(r)!.Choices[0].Detail);
        Assert.False(GambitWorld.Resolve(r,0,_=>0,()=>{}));
        Assert.Equal(gold+65,r.Gold);Assert.Contains(GambitMechanics.Debt,r.Deck);
        var p=Battle(0,1);R(p).Deck.Add(GambitMechanics.Wound);Assert.False(Gambit.Valid(p));R(p).Deck.RemoveAt(R(p).Deck.Count-1);
        R(p).PendingKind="discover";R(p).PendingCards=[0,0];Assert.False(Gambit.Valid(p));
    }
    [Fact] public void StatusRegistryPreservesStackAndRefreshRules()
    {
        Assert.Equal(10000,GambitStatusRules.Stack(GambitStatusKind.Poison,9999,5));
        Assert.Equal(4,GambitStatusRules.Stack(GambitStatusKind.Weak,4,2,GambitStatusStacking.Refresh));
        Assert.Equal(1,GambitStatusRules.Decay(GambitStatusKind.Frost,1));
        Assert.Equal(3,GambitStatusRules.Stack(GambitStatusKind.Channel,2,2));
    }
}
