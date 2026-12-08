using System.Text.Json;
using BlackjackCasino.Core.Gambit;

namespace BlackjackCasino.Tests;
public sealed class GambitWorldTests
{
    private static GambitRun Run(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Act(GambitProgress p,string action,int value=-1)=>Gambit.Apply(p,action,value,0,0,0,0);
    // Construct a valid route history to a real generated node without scripting combat.
    private static GambitProgress At(string kind,uint seed=42)
    {
        var r=Gambit.Start(0,0,0,seed);r.EquipmentVersion=0;r.WorldVersion=1;r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();var nodes=GambitMap.Nodes(r);
        var target=nodes.First(n=>n.Act==1&&n.Kind==kind);
        var chain=new List<GambitMapNode>{target};
        while(chain[0].Room>1)chain.Insert(0,nodes.First(n=>n.Next.Contains(chain[0].Id)));
        var previous=chain.Take(chain.Count-1).ToArray();
        r.Room=previous.Length;r.Path=previous.Select(n=>n.Kind).ToList();r.MapTrail=previous.Select(n=>n.Id).ToList();
        r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();r.Gold=100;
        var p=new GambitProgress{Run=r,Runs=1};Assert.True(Gambit.Valid(p));
        return Act(p,"routeNode",target.Id);
    }

    [Fact] public void NewWorldContainsFiveSpecialRoomTypesAndLegacyGraphIsPreserved()
    {
        for(uint seed=0;seed<32;seed++)
        {
            var r=Gambit.Start(0,0,0,seed);r.WorldVersion=1;r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();Assert.Equal(8,GambitWorld.Depth(r));
            var nodes=GambitMap.Nodes(r);Assert.Equal(66,nodes.Length);
            for(int act=1;act<=3;act++)
            {
                var set=nodes.Where(n=>n.Act==act).ToArray();
                Assert.Equal(22,set.Length);Assert.Equal(8,Assert.Single(set,n=>n.Kind=="boss").Room);
                foreach(var kind in new[]{"cache","shrine","forge","blackmarket","rift"})Assert.Contains(set,n=>n.Kind==kind);
            }
            r.WorldVersion=0;r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();
            Assert.Equal(6,GambitWorld.Depth(r));Assert.Equal(48,GambitMap.Nodes(r).Length);
            Assert.True(Gambit.Valid(new(){Run=r}));Assert.DoesNotContain(GambitMap.Nodes(r),n=>n.Kind=="rift");
        }
    }

    [Fact] public void VaultChoiceIsSingleUseAndFullRelicInventoryDisablesReward()
    {
        var p=At("cache");var r=Run(p);var view=GambitWorld.View(r)??throw new InvalidOperationException();
        Assert.Equal("Hidden Vault",view.Name);Assert.Equal(2,view.Choices.Length);
        int gold=r.Gold;
        var next=Act(p,"event",0);Assert.Equal(gold+45,Run(next).Gold);Assert.Equal("route",Run(next).Phase);
        Assert.Throws<ArgumentException>(()=>Act(next,"event",0));
        Assert.Equal(gold,r.Gold);
        r.Relics=Enumerable.Range(0,8).ToList();
        Assert.False(GambitWorld.View(r)?.Choices[1].Enabled??true);
        Assert.Throws<ArgumentException>(()=>Act(p,"event",1));
        r.Relics=[];var relic=Act(p,"event",1);
        Assert.Single(Run(relic).Relics);Assert.True(Gambit.Valid(relic));
    }

    [Fact] public void ForgeUpgradesTwoDistinctDeckSlotsAndValidatesCost()
    {
        var p=At("forge");var r=Run(p);r.Gold=29;
        Assert.Throws<ArgumentException>(()=>Act(p,"event",0));Assert.Equal(29,r.Gold);
        r.Gold=30;var next=Act(p,"event",0);var after=Run(next);
        Assert.Equal(0,after.Gold);Assert.Equal(2,after.Deck.Count(GambitCards.Upgraded));
        Assert.Equal(r.Deck.Count,after.Deck.Count);Assert.Equal(0,r.Deck.Count(GambitCards.Upgraded));
    }

    [Fact] public void BlackMarketPersistsStockAndRejectsDuplicateRelicPurchase()
    {
        var p=At("blackmarket");var r=Run(p);
        Assert.Equal(4,r.Offers.Count);Assert.Equal(4,r.Offers.Distinct().Count());
        Assert.All(r.Offers.Take(2),id=>Assert.Contains(GambitCards.Get(id).Rarity,new[]{"rare","legendary"}));
        int id=r.ShopRelic;Assert.InRange(id,50,57);
        int card=r.Offers[0],price=GambitWorld.Price(r,card);Assert.Equal(GambitCards.Price(card)-10,price);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))??throw new InvalidOperationException();
        Assert.True(Gambit.Valid(restored));Assert.Equal(id,Run(restored).ShopRelic);
        var bought=Act(restored,"buyRelic",id);var after=Run(bought);
        Assert.Contains(id,after.Relics);Assert.Equal(35,after.Gold);Assert.Equal(-1,after.ShopRelic);
        Assert.Throws<ArgumentException>(()=>Act(bought,"buyRelic",id));
        Assert.Equal("lost",Run(Act(p,"abandon")).Phase);
        var removed=Run(Act(bought,"remove",0));Assert.Equal(10,removed.Gold);
    }

    [Fact] public void RiftBattleConsumesNoExtraMapRoomAndGrantsRelicOnce()
    {
        var p=At("rift");var r=Run(p);int room=r.Room,trail=r.MapTrail.Count;
        var entered=Act(p,"event",0);var battle=Run(entered);
        Assert.True(battle.Elite);Assert.Equal("battle",battle.Phase);Assert.Equal(room,battle.Room);Assert.Equal(trail,battle.MapTrail.Count);
        foreach(var f in battle.Foes){f.Health=1;f.Block=0;f.Reflect=0;}
        GambitCombat.Sync(battle);battle.Hand=[11];battle.Energy=3;
        var won=Act(entered,"play",0);var reward=Run(won);
        Assert.Equal("reward",reward.Phase);Assert.Single(reward.Relics);Assert.Equal(1,won.Battles);
        var next=Act(won,"reward");Assert.Equal(room,Run(next).Room);Assert.Equal(trail,Run(next).MapTrail.Count);Assert.True(Gambit.Valid(next));
        Assert.Throws<ArgumentException>(()=>Act(next,"event",0));
    }

    [Fact] public void AllTwentyEventsHaveLocalizedChoicesAndDeterministicSaveReplay()
    {
        var p=At("event");var r=Run(p);r.Health=40;
        var stories=new HashSet<string>();
        for(int i=0;i<20;i++)
        {
            r.Event=i;var view=GambitWorld.View(r)??throw new InvalidOperationException();
            Assert.True(stories.Add(view.Story));Assert.NotEqual(view.Story,view.StoryDe);
            Assert.Equal(2,view.Choices.Length);Assert.All(view.Choices,c=>{Assert.NotEmpty(c.Detail);Assert.NotEmpty(c.DetailDe);});
            var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))??throw new InvalidOperationException();
            foreach(var c in view.Choices.Where(c=>c.Enabled))
                Assert.Equal(JsonSerializer.Serialize(Act(p,"event",c.Id)),JsonSerializer.Serialize(Act(restored,"event",c.Id)));
        }
    }

    [Fact] public void ExpandedFinalBossEndsExactlyAtRoomEight()
    {
        var r=Gambit.Start(0,0,0,7);var nodes=GambitMap.Nodes(r);
        var end=nodes.Single(n=>n.Act==3&&n.Kind=="boss");
        var chain=new List<GambitMapNode>{end};
        while(chain[0].Id/3>0)chain.Insert(0,nodes.First(n=>n.Next.Contains(chain[0].Id)));
        r.Act=3;r.Room=8;r.MapTrail=chain.Select(n=>n.Id).ToList();r.Path=chain.Select(n=>n.Kind).ToList();
        r.Phase="reward";r.Routes.Clear();r.Offers=[160,161,162];
        var p=new GambitProgress{Run=r,Runs=1};Assert.True(Gambit.Valid(p));
        var result=Act(p,"reward",0);Assert.Equal("won",Run(result).Phase);Assert.Equal(1,result.Wins);Assert.Contains(160,Run(result).Deck);
    }
}
