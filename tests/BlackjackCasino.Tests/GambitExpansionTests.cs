using System.Text.Json;
using BlackjackCasino.Core.Gambit;

namespace BlackjackCasino.Tests;
public sealed class GambitExpansionTests
{
    private static GambitRun Run(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Battle(int hero,params int[] hand)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,0,42);
        var entered=Gambit.Apply(p,"route",0,hero,0,0,0);
        var r=Run(entered);r.Foes=[new(){Slot=0,Enemy=2,Health=100,MaxHealth=100}];
        r.ClassVersion=0;r.EquipmentVersion=0;r.ArchetypeTriggers=0;r.Hand=[..hand];r.Energy=20;r.Block=0;GambitCombat.Sync(r);return entered;
    }
    private static GambitProgress Play(GambitProgress p)=>Gambit.Apply(p,"play",0,0,0,0,0,0);
    private static GambitProgress End(GambitProgress p)=>Gambit.Apply(p,"end",-1,0,0,0,0);

    [Fact] public void AllOldAndNewIdsAndUpgradesRemainUnambiguous()
    {
        Assert.Equal(160,GambitCatalog.Cards.Length);
        Assert.Equal(160,GambitCatalog.Cards.Select(c=>c.Id).Distinct().Count());
        foreach(var c in GambitCatalog.Cards)
        {
            Assert.False(GambitCards.Upgraded(c.Id));Assert.True(GambitCards.Upgraded(c.Id+80));
            Assert.Equal(c,GambitCards.Get(c.Id+80));Assert.Equal(c.Id,GambitClass.Cards[GambitCards.Index(c.Id)].Id);
        }
        foreach(var h in Enumerable.Range(0,4))
        {
            var cards=GambitCatalog.Cards.Where(c=>c.Hero==h).ToArray();
            Assert.Equal(40,cards.Length);Assert.Equal(18,cards.Count(c=>c.Rarity=="common"));Assert.Equal(12,cards.Count(c=>c.Rarity=="uncommon"));Assert.Equal(7,cards.Count(c=>c.Rarity=="rare"));Assert.Equal(3,cards.Count(c=>c.Rarity=="legendary"));
        }
        Assert.Equal("Strike",GambitCards.Get(80).Name);Assert.Equal("Shield Tap",GambitCards.Get(240).Name);
        var p=Battle(0,240);var r=Run(p);r.Deck.Add(240);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))??throw new InvalidOperationException();
        Assert.True(Gambit.Valid(restored));Assert.Equal(93,Run(Play(restored)).Foes[0].Health);
    }

    [Fact] public void NewCardSpecialsUseActualNativeState()
    {
        var p=Battle(0,168);Run(p).Block=16;Assert.Equal(86,Run(Play(p)).Foes[0].Health);
        p=Battle(0,173);var r=Run(p);r.Foes[0].Block=30;r.Foes[0].Reflect=4;GambitCombat.Sync(r);
        var broken=Run(Play(p));Assert.Equal(82,broken.Foes[0].Health);Assert.Equal(0,broken.Foes[0].Reflect);Assert.Equal(r.Health,broken.Health);
        p=Battle(0,171);Run(p).PlayerPoison=5;Run(p).Frost=1;var cleansed=Run(Play(p));Assert.Equal(0,cleansed.PlayerPoison);Assert.Equal(0,cleansed.Frost);
        p=Battle(0,175);var kept=Run(End(Play(p)));Assert.Equal(22,kept.Block);Assert.False(kept.RetainBlock);
        p=Battle(1,188);Run(p).Foes[0].Poison=9;GambitCombat.Sync(Run(p));var venom=Run(Play(p));Assert.Equal(84,venom.Foes[0].Health);Assert.Equal(11,venom.Foes[0].Poison);
        p=Battle(0,176);Run(p).Foes[0].Health=45;GambitCombat.Sync(Run(p));Assert.Equal(19,Run(Play(p)).Foes[0].Health);
        Assert.True(GambitCombat.AllTargets(179));Assert.True(GambitCombat.AllTargets(259));Assert.False(GambitCombat.AllTargets(160));
    }

    [Fact] public void BloodContractPhantomAndClockHaveBoundedTriggers()
    {
        var p=Battle(0,0,0);var r=Run(p);r.Relics=[50,51,52];r.Energy=3;r.Frost=1;r.RelicCards=4;int hp=r.Health;
        var first=Play(p);var f=Run(first);
        Assert.Equal(3,f.Energy);Assert.Equal(hp-2,f.Health);Assert.Equal(86,f.Foes[0].Health);Assert.True(f.FirstAttackUsed);Assert.True(f.PhantomUsed);Assert.Equal(0,f.RelicCards);
        var second=Run(Play(first));Assert.Equal(2,second.Energy);Assert.Equal(hp-2,second.Health);Assert.Equal(79,second.Foes[0].Health);
    }

    [Fact] public void PhoenixPersistsAcrossBattlesAndDreamDoublesOnlyTheReaction()
    {
        var p=Battle(0,1);var r=Run(p);r.Relics=[54];r.Health=2;r.PlayerPoison=3;
        var saved=End(p);var after=Run(saved);Assert.Equal(1,after.Health);Assert.True(after.PhoenixUsed);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(saved))??throw new InvalidOperationException();
        GambitRelics.ResetBattle(Run(restored));Assert.True(Run(restored).PhoenixUsed);
        GambitRelics.DamagePlayer(Run(restored),1);Assert.Equal(0,Run(restored).Health);
        p=Battle(3,60,65);Run(p).Relics=[55];var reacted=Run(Play(Play(p)));
        Assert.Equal(10,reacted.Foes[0].Poison);Assert.Equal(10,reacted.ClassEventAmount);Assert.Equal("none",reacted.Reagent);
    }

    [Fact] public void MerchantExtraOfferAndRarityPricesAreAuthoritative()
    {
        var r=Gambit.Start(0,0,0,7);r.WorldVersion=0;r.MapSeed=null;r.Room=1;r.Path=["battle"];r.Routes=["shop","battle"];r.Relics=[53];r.Gold=100;
        var p=new GambitProgress{Run=r,Runs=1};var shop=Gambit.Apply(p,"route",0,0,0,0,0);var state=Run(shop);
        Assert.Equal(4,state.Offers.Count);Assert.Equal(4,state.Offers.Distinct().Count());
        Assert.All(state.Offers,id=>Assert.Equal(0,GambitCards.Get(id).Hero));
        Assert.Contains(GambitCards.Get(state.Offers[3]).Rarity,new[]{"rare","legendary"});
        int id=state.Offers[3],price=GambitCards.Price(id);state.Gold=price-1;
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(shop,"buy",3,0,0,0,0));
        state.Gold=price;var purchased=Run(Gambit.Apply(shop,"buy",3,0,0,0,0));
        Assert.Equal(0,purchased.Gold);Assert.Contains(id,purchased.Deck);Assert.Equal(3,purchased.Offers.Count);
    }

    [Fact] public void AegisAndVenomLensTriggerAtTurnBoundary()
    {
        var p=Battle(0,1);var r=Run(p);r.Relics=[56,57];r.Block=9;r.Foes[0].Poison=3;GambitCombat.Sync(r);
        var after=Run(End(p));Assert.Equal(4,after.Block);Assert.Equal(97,after.Foes[0].Health);Assert.Equal(4,after.Foes[0].Poison);
    }
}
