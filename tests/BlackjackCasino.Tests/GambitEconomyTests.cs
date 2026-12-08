using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitEconomyTests
{
    private static GambitRun R(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Act(GambitProgress p,string action,int value=-1)=>Gambit.Apply(p,action,value,0,0,0,0);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    private static GambitProgress At(string kind,uint seed=42,int act=1,int version=2)
    {
        var r=Gambit.Start(0,0,0,seed);r.WorldVersion=version;
        var nodes=GambitMap.Nodes(r);var target=nodes.First(n=>n.Act==act&&n.Kind==kind);
        var chain=new List<GambitMapNode>{target};
        while(chain[0].Id/3>0)chain.Insert(0,nodes.First(n=>n.Next.Contains(chain[0].Id)));
        var previous=chain.Take(chain.Count-1).ToArray();
        r.Act=act;r.Room=target.Room-1;r.Path=previous.Select(n=>n.Kind).ToList();r.MapTrail=previous.Select(n=>n.Id).ToList();
        r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();r.Gold=200;
        var p=new GambitProgress{Run=r,Runs=1};Assert.True(Gambit.Valid(p));return Act(p,"routeNode",target.Id);
    }

    [Fact] public void VariableTopologyPreservesEveryPathAndSpecialRoom()
    {
        var counts=new HashSet<int>();var orders=new HashSet<string>();
        for(uint seed=0;seed<256;seed++)
        {
            var r=Gambit.Start(0,0,0,seed);var graph=GambitMap.Nodes(r);
            Assert.Equal(2,r.WorldVersion);counts.Add(graph.Length);
            Assert.Equal(graph.Length,graph.Select(n=>n.Id).Distinct().Count());
            Assert.Equal(3,graph.Count(n=>n.Kind=="boss"));
            foreach(int act in Enumerable.Range(1,3))
            {
                var region=graph.Where(n=>n.Act==act).ToArray();orders.Add(string.Join(",",region.Where(n=>n.Room==4).Select(n=>n.Kind)));
                foreach(string kind in new[]{"cache","shrine","forge","blackmarket","rift","rest","shop","battle","elite"})Assert.Contains(region,n=>n.Kind==kind);
                foreach(var n in region)
                {
                    if(n.Id/3>0)Assert.Contains(graph,m=>m.Next.Contains(n.Id));
                    if(n.Room<8)Assert.NotEmpty(n.Next);
                    var visited=new HashSet<int>();var queue=new Queue<int>();queue.Enqueue(n.Id);
                    while(queue.TryDequeue(out int id)){if(!visited.Add(id))continue;foreach(int next in graph.Single(x=>x.Id==id).Next)queue.Enqueue(next);}
                    Assert.Contains(region.Single(x=>x.Kind=="boss").Id,visited);
                }
            }
            Assert.Equal(JsonSerializer.Serialize(graph),JsonSerializer.Serialize(GambitMap.Nodes(R(Restore(new(){Run=r})))));
            r.WorldVersion=1;Assert.Equal(66,GambitMap.Nodes(r).Length);
        }
        Assert.True(counts.Count>1);Assert.True(orders.Count>1);
    }
    [Fact] public void RandomEventsAreDrawnWithoutReplacementAndReloadDoesNotReroll()
    {
        var r=Gambit.Start(0,0,0,42);
        for(int i=0;i<20;i++)GambitEconomy.NextEvent(r,_=>0);
        Assert.Equal(Enumerable.Range(0,20),r.SeenEvents);
        var p=new GambitProgress{Run=r};var copy=R(Restore(p));Assert.Equal(0,GambitEconomy.NextEvent(copy,_=>0));Assert.Single(copy.SeenEvents);Assert.Equal(20,r.SeenEvents.Count);
        var e=At("event");var v=GambitWorld.View(R(e))!;Assert.Equal(3,v.Choices.Length);
        Assert.Contains(R(e).Event,R(e).SeenEvents);
        Assert.Equal(JsonSerializer.Serialize(v),JsonSerializer.Serialize(GambitWorld.View(R(Restore(e)))));
    }
    [Fact] public void ShrineCurseRemovalIsConditionalAndAtomic()
    {
        var p=At("shrine");var r=R(p);
        Assert.False(GambitWorld.View(r)!.Choices[2].Enabled);Assert.Throws<ArgumentException>(()=>Act(p,"event",2));
        r.Deck.Add(GambitMechanics.Debt);Assert.True(GambitWorld.View(r)!.Choices[2].Enabled);
        var after=Act(Restore(p),"event",2);Assert.DoesNotContain(GambitMechanics.Debt,R(after).Deck);
        Assert.Equal(r.Gold-15,R(after).Gold);Assert.Equal("route",R(after).Phase);Assert.Throws<ArgumentException>(()=>Act(after,"event",2));
        Assert.Contains(GambitMechanics.Debt,r.Deck);
    }
    [Fact] public void MedicineChestChecksCapacityAndGivesExactlyOnePotion()
    {
        var p=At("cache");var r=R(p);r.Potions=[1,2,3];
        Assert.False(GambitWorld.View(r)!.Choices[2].Enabled);Assert.Throws<ArgumentException>(()=>Act(p,"event",2));
        r.Potions.RemoveAt(2);var after=Act(p,"event",2);Assert.Equal(new[]{1,2,0},R(after).Potions);
        Assert.Equal(r.Gold-12,R(after).Gold);Assert.Equal("route",R(after).Phase);
    }
    [Fact] public void EventCanSellOneExplicitBasicCardButNotShrinkBelowFive()
    {
        var p=At("event");var r=R(p);r.Event=1;int old=r.Deck[0];
        var after=Act(p,"event",2);Assert.Equal(r.Gold+21,R(after).Gold);
        Assert.Equal(r.Deck.Skip(1),R(after).Deck);Assert.Equal(0,old);
        r.Deck=r.Deck.Take(5).ToList();Assert.False(GambitWorld.View(r)!.Choices[2].Enabled);
    }
    [Theory]
    [InlineData("shop")]
    [InlineData("blackmarket")]
    public void SalePriceAndRefreshArePersistedAndCannotBeReused(string room)
    {
        var p=At(room);var r=R(p);var merchant=GambitEconomy.View(r)!;
        Assert.InRange(r.MerchantKind,0,2);Assert.Equal(4,r.Offers.Count);Assert.Contains(merchant.SaleCard,r.Offers);
        int price=GambitWorld.Price(r,merchant.SaleCard);int saleIndex=r.Offers.IndexOf(merchant.SaleCard);
        var bought=Act(Restore(p),"buy",saleIndex);Assert.Equal(r.Gold-price,R(bought).Gold);Assert.Equal(-1,R(bought).ShopSaleCard);
        var refreshed=Act(Restore(p),"refreshShop");var n=R(refreshed);Assert.Equal(r.Gold-merchant.RefreshPrice,n.Gold);
        Assert.Equal(4,n.Offers.Count);Assert.Empty(r.Offers.Intersect(n.Offers));Assert.Equal(r.ShopPotions,n.ShopPotions);Assert.Equal(r.ShopRelic,n.ShopRelic);
        Assert.Contains(n.ShopSaleCard,n.Offers);Assert.False(GambitEconomy.View(n)!.CanRefresh);
        Assert.Throws<ArgumentException>(()=>Act(refreshed,"refreshShop"));
        var route=Act(refreshed,"leave");Assert.Equal(-1,R(route).MerchantKind);Assert.False(R(route).ShopRefreshed);
    }
    [Fact] public void TreatmentAndTargetedUpgradeChargeOnceAndNeverAdvanceTheRoom()
    {
        var p=At("shop");var r=R(p);r.Health=40;int room=r.Room;
        var v=GambitEconomy.View(r)!;r.Gold=v.HealPrice-1;Assert.Throws<ArgumentException>(()=>Act(p,"shopHeal"));
        r.Gold=200;var healed=Act(Restore(p),"shopHeal");var h=R(healed);
        Assert.Equal(40+v.HealAmount,h.Health);Assert.Equal(200-v.HealPrice,h.Gold);Assert.Equal(room,h.Room);
        Assert.Throws<ArgumentException>(()=>Act(healed,"shopHeal"));
        int card=h.Deck[0];var upgraded=Act(Restore(healed),"shopUpgrade",0);var u=R(upgraded);
        Assert.Equal(card+80,u.Deck[0]);Assert.Equal(h.Gold-v.UpgradePrice,u.Gold);Assert.Equal(room,u.Room);
        Assert.Throws<ArgumentException>(()=>Act(upgraded,"shopUpgrade",1));
        Assert.Throws<ArgumentException>(()=>Act(healed,"shopUpgrade",99));
    }
    [Fact] public void MerchantSpecialtiesDiscountTheAppropriateEquipment()
    {
        var r=R(At("shop"));r.MerchantKind=0;
        int relic=GambitEquipment.RelicPrice(r,52),potion=GambitEquipment.PotionPrice(r,0);
        r.MerchantKind=1;Assert.Equal(relic-5,GambitEquipment.RelicPrice(r,52));Assert.Equal(potion,GambitEquipment.PotionPrice(r,0));
        r.MerchantKind=2;Assert.Equal(relic,GambitEquipment.RelicPrice(r,52));Assert.Equal(potion-4,GambitEquipment.PotionPrice(r,0));
    }
    [Fact] public void VersionOneRetainsTwoChoicesAndHasNoNewServices()
    {
        var p=At("shop",version:1);Assert.Null(GambitEconomy.View(R(p)));Assert.Throws<ArgumentException>(()=>Act(p,"refreshShop"));
        var e=At("cache",version:1);Assert.Equal(2,GambitWorld.View(R(e))!.Choices.Length);Assert.Throws<ArgumentException>(()=>Act(e,"event",2));
    }
}
