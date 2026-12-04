using BlackjackCasino.Core.Valley;
using System.Text.Json;

namespace BlackjackCasino.Tests;

public sealed class ValleyFarmTests
{
    private static ValleyResult Act(ValleyState s, string action, string item = "", int x = 6, int z = 9, int count = 1)
        => ValleyFarm.Apply(s,new ValleyIntent(action,x,z,item,count,s.X,s.Z,s.Direction));
    private static ValleyState At(ValleyState s, double x, double z) => s with {X=x,Z=z};
    [Fact]
    public void NewFarmHasTwelveSlotsAndRoundTrips()
    {
        var s=ValleyFarm.New();
        Assert.True(ValleyFarm.Valid(s));Assert.Equal(12,s.Capacity);Assert.Equal(100,s.Energy);
        Assert.Equal(5,s.Plots.Count);Assert.All(s.Plots,p=>Assert.Null(p.Kind));
        var json=JsonSerializer.Serialize(s);
        var restored=JsonSerializer.Deserialize<ValleyState>(json)!;
        Assert.True(ValleyFarm.Valid(restored));Assert.Equal(json,JsonSerializer.Serialize(restored));
    }
    [Fact]
    public void MidnightNeverForcesSleepOrRestoresEnergy()
    {
        var s=ValleyFarm.New() with {Minute=1430,Energy=0};
        var r=Act(s,"tick");Assert.True(r.Success);Assert.Equal(2,r.State.Day);Assert.Equal(0,r.State.Minute);
        Assert.Equal(0,r.State.Energy);Assert.Equal(s.X,r.State.X);Assert.Equal(s.Inventory,r.State.Inventory);
        Assert.Equal(1,s.Day);Assert.Equal(1430,s.Minute);
    }
    [Fact]
    public void FreeTillingPlantingWateringAndGrowthUseNativeInventory()
    {
        var s=ValleyFarm.New();
        var till=Act(s,"use","hoe",6,9);Assert.True(till.Success);Assert.Equal(98,till.State.Energy);
        var seed=Act(till.State,"use","seed-carrot",6,9);Assert.True(seed.Success);
        Assert.Equal(11,seed.State.Inventory.Single(i=>i.Id=="seed-carrot").Count);
        var growing=seed.State;
        for(int i=0;i<4;i++)
        {
            var watered=Act(growing,"use","water",6,9);Assert.True(watered.Success);
            var night=watered.State with {Minute=1430};
            growing=Act(night,"tick").State;
        }
        Assert.Equal(4,growing.Plots.Single(p=>p.X==6&&p.Z==9).Stage);
        var harvest=Act(growing,"use","hand",6,9);Assert.True(harvest.Success);
        Assert.Contains(harvest.State.Inventory,i=>i.Id=="carrot"&&i.Count==1);
        Assert.Equal(12,harvest.State.Inventory.Single(i=>i.Id=="seed-carrot").Count);
        Assert.Equal(1,harvest.State.Harvest);Assert.True(ValleyFarm.Valid(harvest.State));
    }
    [Fact]
    public void EnergyFailureAndFullInventoryAreAtomic()
    {
        var s=ValleyFarm.New() with {Energy=0};
        var failure=Act(s,"use","hoe",6,9);Assert.False(failure.Success);Assert.Same(s,failure.State);
        var rest=Act(s,"rest");Assert.Equal(25,rest.State.Energy);Assert.Equal(510,rest.State.Minute);
        var full=At(ValleyFarm.New(),2.5,8.5);
        full.Inventory.AddRange([new("carrot",1),new("cabbage",1),new("sunflower",1)]);
        full.Objects[full.Objects.FindIndex(o=>o.Area=="farm"&&o.X==2&&o.Z==8)]=new(2,8,"rock",1);
        var r=Act(full,"use","pick",2,8);
        Assert.False(r.Success);Assert.Equal("full",r.Code);Assert.Same(full,r.State);
        Assert.Equal(100,full.Energy);Assert.Equal(1,full.Objects.Single(o=>o.Area=="farm"&&o.X==2&&o.Z==8).Health);
    }
    [Fact]
    public void ChestTransferAndExpansionKeepItemsAndTools()
    {
        var s=ValleyFarm.New();
        var placed=Act(s,"use","chest",6,9);Assert.True(placed.Success);
        var stored=Act(placed.State,"deposit","apple",6,9,3);Assert.True(stored.Success);
        Assert.DoesNotContain(stored.State.Inventory,i=>i.Id=="apple");
        Assert.Equal(3,Assert.Single(Assert.Single(stored.State.Chests).Items).Count);
        var blocked=Act(stored.State,"pack-chest","",6,9);Assert.False(blocked.Success);
        var taken=Act(stored.State,"withdraw","apple",6,9,3);Assert.True(taken.Success);
        var packed=Act(taken.State,"pack-chest","",6,9);Assert.True(packed.Success);Assert.Empty(packed.State.Chests);
        packed.State.Inventory.AddRange([new("wood",12),new("stone",6)]);
        var upgraded=Act(packed.State,"upgrade");Assert.True(upgraded.Success);Assert.Equal(24,upgraded.State.Capacity);
        Assert.DoesNotContain(upgraded.State.Inventory,i=>i.Id is "wood" or "stone");
        Assert.True(ValleyFarm.Valid(upgraded.State));
    }
    [Fact]
    public void OptionalSleepAndFoodAreNotRequiredForNight()
    {
        var s=At(ValleyFarm.New() with {Minute=1380,Energy=0},6.5,7.5);
        var eat=Act(s,"eat","apple");Assert.Equal(15,eat.State.Energy);Assert.Equal(2,eat.State.Inventory.Single(i=>i.Id=="apple").Count);
        var sleep=Act(eat.State,"sleep");Assert.True(sleep.Success);Assert.Equal(2,sleep.State.Day);Assert.Equal(480,sleep.State.Minute);Assert.Equal(100,sleep.State.Energy);
        Assert.False(Act(At(s,12.5,15.5),"sleep").Success);
    }
    [Fact]
    public void InvalidCommandsAndSaveGeometryAreRejected()
    {
        var s=ValleyFarm.New();Assert.False(Act(s,"use","axe",17,17).Success);
        Assert.False(Act(s,"craft","unsupported").Success);
        Assert.False(ValleyFarm.Apply(s,new ValleyIntent("rest",PlayerX:double.NaN)).Success);
        s.Plots.Add(new(15,3,null,0,false));Assert.False(ValleyFarm.Valid(s));
    }
    [Fact]
    public void LegacySaveUpgradePreservesFarmAndAddsResourcesExactlyOnce()
    {
        var old=ValleyFarm.New() with {WorldVersion=0,Day=9,Energy=47,Minute=1300};
        old.Objects.RemoveAll(o=>o.Area!="farm");
        old.Plots[0]=old.Plots[0] with {Kind="carrot",Growth=2,Stage=2,Wet=true};
        old.Chests.Add(new(6,9,[new("wood",13)]));
        var json=JsonSerializer.SerializeToNode(old)!.AsObject();
        json.Remove("WorldVersion");json.Remove("Area");
        foreach(var o in json["Objects"]!.AsArray())o!.AsObject().Remove("Area");
        var restored=JsonSerializer.Deserialize<ValleyState>(json.ToJsonString())!;
        Assert.True(ValleyFarm.Valid(restored));
        var upgraded=ValleyFarm.UpgradeWorld(restored);
        Assert.True(ValleyFarm.Valid(upgraded));Assert.Equal(1,upgraded.WorldVersion);
        Assert.Equal(old.Day,upgraded.Day);Assert.Equal(old.Minute,upgraded.Minute);Assert.Equal(old.Energy,upgraded.Energy);
        Assert.Equal(old.Plots,upgraded.Plots);Assert.Equal(old.Inventory,upgraded.Inventory);
        Assert.Equal(13,Assert.Single(Assert.Single(upgraded.Chests).Items).Count);
        Assert.Equal(old.Objects,upgraded.Objects.Where(o=>o.Area=="farm"));
        Assert.Same(upgraded,ValleyFarm.UpgradeWorld(upgraded));
    }
    [Fact]
    public void EveryPortalLinksToValidMapAndInBoundsArrival()
    {
        foreach(var map in ValleyMaps.All)
        {
            Assert.Equal(map.Height,map.Tiles.Length);
            Assert.All(map.Tiles,t=>Assert.Equal(map.Width,t.Length));
            Assert.Equal(map.Portals.Length,map.Portals.Select(p=>p.Id).Distinct().Count());
            foreach(var p in map.Portals)
            {
                Assert.True(map.Contains(p.X,p.Z));
                var target=ValleyMaps.Find(p.To)!;
                Assert.True(target.Contains((int)p.ArrivalX,(int)p.ArrivalZ));
                Assert.DoesNotContain(target.Tile((int)p.ArrivalX,(int)p.ArrivalZ),new[]{'w','s','b'});
                Assert.Contains(target.Portals,q=>q.To==map.Id);
            }
        }
    }
    [Fact]
    public void TravelRequiresNearbyKnownPortalAndDoesNotAdvanceTimeOrResetFarm()
    {
        var s=ValleyFarm.New();
        Assert.False(Act(s,"travel","farm-village",17,7).Success);
        var near=At(s,16.5,7.5);
        Assert.False(Act(near,"travel","village-farm",17,7).Success);
        var go=Act(near,"travel","farm-village",17,7);
        Assert.True(go.Success);Assert.Equal("village",go.State.Area);Assert.Equal(1.5,go.State.X);
        Assert.Equal(s.Minute,go.State.Minute);Assert.Equal(s.Energy,go.State.Energy);
        Assert.Equal(s.Inventory,go.State.Inventory);Assert.Equal(s.Plots,go.State.Plots);
        Assert.True(ValleyFarm.Valid(go.State));
        var back=Act(go.State,"travel","village-farm",0,12);
        Assert.True(back.Success);Assert.Equal("farm",back.State.Area);Assert.Equal(16.5,back.State.X);
    }
    [Fact]
    public void ShopClosesAtNightButExitAndOutdoorTravelRemainAvailable()
    {
        var s=At(ValleyFarm.New() with {Area="village",Minute=1080,Energy=0},10.5,9.5);
        Assert.Equal("closed",Act(s,"travel","village-shop",10,8).Code);
        var open=Act(s with {Minute=480},"travel","village-shop",10,8);
        Assert.True(open.Success);Assert.Equal("shop",open.State.Area);
        var leave=Act(open.State with {Minute=1300},"travel","shop-village",6,11);
        Assert.True(leave.Success);Assert.Equal("village",leave.State.Area);
        Assert.True(Act(At(leave.State,16.5,22.5),"travel","village-woods",16,23).Success);
        Assert.False(Act(leave.State,"use","hoe",10,9).Success);
    }
    [Fact]
    public void ResourceChangesAndFarmGrowthPersistAcrossAreas()
    {
        var s=ValleyFarm.New() with {Area="woods",Minute=1430};
        var tree=s.Objects.First(o=>o.Area=="woods"&&o.Kind=="tree");
        s=At(s,tree.X+.5,tree.Z+.5);
        s.Plots[0]=s.Plots[0] with {Kind="carrot",Wet=true};
        var hit=Act(s,"use","axe",tree.X,tree.Z);
        Assert.True(hit.Success);
        Assert.Equal(2,hit.State.Objects.Single(o=>o.Area=="woods"&&o.X==tree.X&&o.Z==tree.Z).Health);
        Assert.Equal(s.Objects.Where(o=>o.Area=="farm"),hit.State.Objects.Where(o=>o.Area=="farm"));
        var next=Act(hit.State,"tick").State;
        Assert.Equal(2,next.Day);Assert.Equal(1,next.Plots[0].Growth);
        var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(next))!;
        Assert.True(ValleyFarm.Valid(loaded));Assert.Equal("woods",loaded.Area);
    }
}
