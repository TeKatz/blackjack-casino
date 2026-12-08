using BlackjackCasino.Core.Gambit;
using System.Text.Json;
namespace BlackjackCasino.Tests;

public sealed class GambitEquipmentTests
{
    private static GambitRun R(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Act(GambitProgress p,string action,int value=-1,int target=-1)=>Gambit.Apply(p,action,value,0,0,0,0,target);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    private static GambitProgress At(string kind)
    {
        var r=Gambit.Start(0,0,0,42);var nodes=GambitMap.Nodes(r);
        var target=nodes.First(n=>n.Act==1&&n.Kind==kind);var chain=new List<GambitMapNode>{target};
        while(chain[0].Room>1)chain.Insert(0,nodes.First(n=>n.Next.Contains(chain[0].Id)));
        var previous=chain.Take(chain.Count-1).ToArray();
        r.Room=previous.Length;r.Path=previous.Select(n=>n.Kind).ToList();r.MapTrail=previous.Select(n=>n.Id).ToList();
        r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();r.Gold=100;
        return Act(new(){Run=r,Runs=1},"routeNode",target.Id);
    }
    private static GambitProgress Battle(int hero=0,int starter=0)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,starter,42);p=Act(p,"route",0);
        var r=R(p);r.Foes=[new(){Slot=0,Enemy=2,Health=100,MaxHealth=100,IntentScale=100},new(){Slot=1,Enemy=3,Health=100,MaxHealth=100,IntentScale=65}];
        r.Hand=[1];r.Draw=[0,1,2];r.Discard.Clear();r.Block=0;r.Energy=3;GambitCombat.Sync(r);return p;
    }
    [Fact] public void AllRelicsAndPotionsHaveStableIdsAndLocalizedMetadata()
    {
        Assert.Equal(73,GambitEquipment.Relics.Length);Assert.Equal(73,GambitCatalog.Relics.Length);Assert.Equal(8,GambitEquipment.Potions.Length);
        Assert.Equal(Enumerable.Range(0,73),GambitEquipment.Relics.Select(x=>x.Id));
        Assert.Equal(Enumerable.Range(0,8),GambitEquipment.Potions.Select(x=>x.Id));
        Assert.All(GambitEquipment.Relics.Skip(58),x=>{Assert.NotEmpty(x.Description);Assert.NotEmpty(x.DescriptionDe);});
        Assert.All(GambitEquipment.Potions,x=>{Assert.NotEmpty(x.Description);Assert.NotEmpty(x.DescriptionDe);Assert.True(x.Price>0);});
    }
    [Fact] public void PoolsExcludeWrongArchetypesAndOwnedRelics()
    {
        for(int h=0;h<4;h++)for(int s=0;s<3;s++)
        {
            var r=Gambit.Start(h,0,s,42);int own=58+h*3+s;
            Assert.True(GambitEquipment.Eligible(r,own));
            Assert.Equal(h==3,GambitEquipment.Eligible(r,55));
            for(int id=58;id<70;id++)Assert.Equal(id==own,GambitEquipment.Eligible(r,id));
            for(uint seed=0;seed<128;seed++)
            {
                GambitRandom.Initialize(r,seed);
                int id=GambitEquipment.RollRelic(r,n=>GambitRandom.Next(r,n,GambitRandomStream.Loot),true);
                Assert.True(GambitEquipment.Eligible(r,id));
            }
            r.Relics.Add(own);Assert.False(GambitEquipment.Eligible(r,own));
        }
    }
    [Fact] public void FullInventoryVaultOfferCanBeSwappedAfterSaveAndCannotBeRerolled()
    {
        var p=At("cache");R(p).Relics=Enumerable.Range(0,8).ToList();
        var offered=Act(p,"event",1);var r=R(offered);int id=r.PendingRelic;Assert.True(id>=8);Assert.Equal(8,r.Relics.Count);
        Assert.Throws<ArgumentException>(()=>Act(offered,"route",0));
        Assert.Throws<ArgumentException>(()=>Act(offered,"relicChoice",8));
        var replaced=Act(Restore(offered),"relicChoice",3);Assert.Equal(id,R(replaced).Relics[3]);Assert.Equal(8,R(replaced).Relics.Count);Assert.Equal(-1,R(replaced).PendingRelic);
        Assert.Throws<ArgumentException>(()=>Act(replaced,"relicChoice",3));
        var declined=Act(offered,"relicChoice",-1);Assert.Equal(r.Relics,R(declined).Relics);
    }
    [Theory]
    [InlineData("shop")]
    [InlineData("blackmarket")]
    public void ShopStockAndRelicPurchaseAreAtomic(string room)
    {
        var p=At(room);var r=R(p);Assert.Equal(2,r.ShopPotions.Distinct().Count());
        int id=r.ShopRelic,price=GambitEquipment.RelicPrice(r,id);Assert.True(GambitEquipment.Eligible(r,id));
        var offered=Act(p,"buyRelic",id);Assert.Equal(r.Gold,R(offered).Gold);Assert.Equal(id,R(offered).PendingRelic);
        var declined=Act(offered,"relicChoice",-1);Assert.Equal(id,R(declined).ShopRelic);Assert.Equal(r.Gold,R(declined).Gold);
        var accepted=Act(Restore(offered),"relicChoice",8);Assert.Contains(id,R(accepted).Relics);Assert.Equal(r.Gold-price,R(accepted).Gold);Assert.Equal(-1,R(accepted).ShopRelic);
        Assert.Throws<ArgumentException>(()=>Act(accepted,"buyRelic",id));
    }
    [Fact] public void FullPotionBeltExchangeChargesOnlyOnce()
    {
        var p=At("shop");var r=R(p);r.Potions=[0,1,2];int id=r.ShopPotions[0],price=GambitEquipment.PotionPrice(r,id);
        var offered=Act(p,"buyPotion",id);Assert.Equal(id,R(offered).PendingPotion);Assert.Equal(r.Gold,R(offered).Gold);
        Assert.Throws<ArgumentException>(()=>Act(offered,"leave"));
        var result=Act(Restore(offered),"potionChoice",1);Assert.Equal(id,R(result).Potions[1]);Assert.Equal(3,R(result).Potions.Count);
        Assert.Equal(r.Gold-price,R(result).Gold);Assert.DoesNotContain(id,R(result).ShopPotions);
        Assert.Throws<ArgumentException>(()=>Act(result,"potionChoice",1));
        var declined=Act(offered,"potionChoice",-1);Assert.Equal(r.Gold,R(declined).Gold);Assert.Contains(id,R(declined).ShopPotions);
    }
    [Theory]
    [InlineData(0)][InlineData(1)][InlineData(2)][InlineData(3)][InlineData(4)][InlineData(5)][InlineData(6)][InlineData(7)]
    public void EveryPotionConsumesExactlyOneSlotAndAppliesItsNativeEffect(int id)
    {
        var p=Battle();var r=R(p);r.Potions=[id];r.Health=40;r.PlayerPoison=5;r.Weak=2;r.Frost=1;r.Foes[1].Block=3;GambitCombat.Sync(r);
        if(id is 3 or 4)Assert.Throws<ArgumentException>(()=>Act(p,"potion",0,99));
        var after=Act(p,"potion",0,1);var n=R(after);Assert.Empty(n.Potions);Assert.Equal(r.Played,n.Played);
        switch(id)
        {
            case 0:Assert.Equal(54,n.Health);break;
            case 1:Assert.Equal(12,n.Block);break;
            case 2:Assert.Equal(5,n.Energy);break;
            case 3:Assert.Equal(8,n.Foes[1].Poison);Assert.Equal(0,n.Foes[0].Poison);break;
            case 4:Assert.Equal(89,n.Foes[1].Health);Assert.Equal(0,n.Foes[1].Block);break;
            case 5:Assert.Equal(0,n.PlayerPoison);Assert.Equal(0,n.Weak);Assert.Equal(0,n.Frost);break;
            case 6:Assert.Equal(3,n.Hand.Count);break;
            case 7:Assert.Equal(1,n.Evasion);break;
        }
        Assert.Equal(JsonSerializer.Serialize(after),JsonSerializer.Serialize(Act(Restore(p),"potion",0,1)));
        Assert.Throws<ArgumentException>(()=>Act(after,"potion",0,1));
    }
    [Fact] public void BombVictoryUsesOrdinaryRewardTransition()
    {
        var p=Battle();var r=R(p);r.Foes[0].Health=0;r.Foes[1].Health=1;r.Potions=[4];GambitCombat.Sync(r);
        var result=Act(p,"potion",0,1);Assert.Equal("reward",R(result).Phase);Assert.Equal(1,result.Battles);Assert.Single(R(result).CombatEvents,e=>e.Kind=="potion"&&e.Amount==4);Assert.True(R(result).Potions.Count<=1);
    }
    [Fact] public void CursedRelicsHaveRealCostsAndForecastsIncludeThem()
    {
        var r=Gambit.Start(0,0,0,42);r.Relics=[70,71,72];int hp=r.Health;
        var p=Act(new(){Run=r,Runs=1},"route",0);var n=R(p);
        Assert.Equal(hp-3,n.Health);Assert.Equal(2,n.Strength);Assert.Equal(4,n.Energy);Assert.Equal(2,n.PlayerPoison);
        n.Foes=[new(){Slot=0,Enemy=2,Health=100,MaxHealth=100,IntentScale=100}];GambitCombat.Sync(n);
        var predicted=Gambit.PreviewEnd(n)!;var next=R(Act(p,"end"));
        Assert.Equal(predicted.Health,next.Health);Assert.Equal(hp-6,next.Health);Assert.Equal(96,next.Foes[0].Health);Assert.Equal(4,next.Energy);Assert.Equal(3,next.PlayerPoison);
    }
    [Fact] public void ArchetypeRelicStacksWithPassiveExactlyOnceAndPreviewMatches()
    {
        var p=Battle();var r=R(p);r.Relics=[58];r.Hand=[1,1];r.Energy=3;
        var preview=Gambit.Preview(r)[0].Targets[0];var next=Act(p,"play",0);
        Assert.Equal(14,R(next).Block);Assert.Equal(14,preview.PlayerBlockDelta);
        var second=Act(next,"play",0);Assert.Equal(21,R(second).Block);
        Assert.Single(R(second).CombatEvents,e=>e.Kind=="relic"&&e.Amount==58);
    }
    [Fact] public void CursedOfferRequiresAcceptanceEvenWhenSlotsAreFree()
    {
        var r=Gambit.Start(0,0,0,42);GambitEquipment.OfferRelic(r,70);
        Assert.Empty(r.Relics);Assert.Equal(70,r.PendingRelic);
        var p=new GambitProgress{Run=r,Runs=1};Assert.True(Gambit.Valid(p));var accepted=Act(p,"relicChoice",8);
        Assert.Contains(70,R(accepted).Relics);Assert.Empty(R(Act(p,"relicChoice",-1)).Relics);
    }
}
