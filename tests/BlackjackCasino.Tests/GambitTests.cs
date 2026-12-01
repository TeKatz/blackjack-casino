using System.Text.Json;
using BlackjackCasino.Core.Gambit;
namespace BlackjackCasino.Tests;
public sealed class GambitTests
{
    [Fact] public void CatalogAndAllStarterDecksAreComplete()
    {
        Assert.Equal(80,GambitCatalog.Cards.Length);Assert.Equal(50,GambitCatalog.Relics.Length);Assert.Equal(30,GambitCatalog.Enemies.Length);Assert.Equal(20,GambitCatalog.Events.Length);
        for(int h=0;h<4;h++)for(int s=0;s<3;s++)for(int d=0;d<8;d++){var r=Gambit.Start(h,d,s,42);Assert.Equal(10,r.Deck.Count);Assert.All(r.Deck,c=>Assert.Equal(h,c/20));Assert.True(Gambit.Valid(new(){Run=r}));}
    }
    [Fact] public void DeterministicBattleAndSaveRoundTrip()
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42);
        var entered=Gambit.Apply(p,"route",0,0,0,0,0);
        Assert.Equal("battle",entered.Run!.Phase);Assert.Equal(5,entered.Run.Hand.Count);Assert.Equal("route",p.Run!.Phase);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(entered))!;
        Assert.True(Gambit.Valid(restored));
        var a=Gambit.Apply(entered,"play",0,0,0,0,0);var b=Gambit.Apply(restored,"play",0,0,0,0,0);
        Assert.Equal(JsonSerializer.Serialize(a),JsonSerializer.Serialize(b));Assert.Equal(1,a.CardsPlayed);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(a,"play",100,0,0,0,0));
    }
    [Fact] public void RewardsAdvanceActsAndFinalBossWinsExactlyOnce()
    {
        var r=Gambit.Start(0,0,0,42);r.Act=3;r.Room=6;r.Phase="reward";r.Offers=[1,2,3];
        var p=new GambitProgress{Run=r,Runs=1};
        var won=Gambit.Apply(p,"reward",0,0,0,0,0);
        Assert.Equal("won",won.Run!.Phase);Assert.Equal(1,won.Wins);Assert.Equal(11,won.Run.Deck.Count);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(won,"reward",0,0,0,0,0));
    }
    [Fact] public void ShopRejectsUnaffordableAndRestUpgradeIsPersisted()
    {
        var r=Gambit.Start(1,0,0,5);r.Phase="shop";r.Gold=0;r.Offers=[22,23,24];
        var p=new GambitProgress{Run=r,Runs=1};Assert.Throws<ArgumentException>(()=>Gambit.Apply(p,"buy",0,0,0,0,0));
        r.Phase="rest";var upgraded=Gambit.Apply(p,"upgrade",0,0,0,0,0);Assert.Equal(r.Deck[0]+80,upgraded.Run!.Deck[0]);Assert.Equal("route",upgraded.Run.Phase);
    }
}