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
        var s=At(ValleyFarm.New() with {Area="home",Minute=1380,Energy=0,Hp=45},3.5,4.5);
        var eat=Act(s,"eat","apple");Assert.Equal(15,eat.State.Energy);Assert.Equal(2,eat.State.Inventory.Single(i=>i.Id=="apple").Count);
        var sleep=Act(eat.State,"sleep");Assert.True(sleep.Success);Assert.Equal(2,sleep.State.Day);Assert.Equal(480,sleep.State.Minute);Assert.Equal(100,sleep.State.Energy);Assert.Equal(100,sleep.State.Hp);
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
        Assert.False(Act(s,"travel","farm-village",31,7).Success);
        var near=At(s,30.5,7.5);
        Assert.False(Act(near,"travel","village-farm",31,7).Success);
        var go=Act(near,"travel","farm-village",31,7);
        Assert.True(go.Success);Assert.Equal("village",go.State.Area);Assert.Equal(1.5,go.State.X);
        Assert.Equal(s.Minute,go.State.Minute);Assert.Equal(s.Energy,go.State.Energy);
        Assert.Equal(s.Inventory,go.State.Inventory);Assert.Equal(s.Plots,go.State.Plots);
        Assert.True(ValleyFarm.Valid(go.State));
        var back=Act(go.State,"travel","village-farm",0,12);
        Assert.True(back.Success);Assert.Equal("farm",back.State.Area);Assert.Equal(30.5,back.State.X);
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
        Assert.True(Act(At(leave.State,16.5,34.5),"travel","village-woods",16,35).Success);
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
    [Fact]
    public void EconomyMigrationPreservesWorldAndOnlyGrantsStartingMoneyOnce()
    {
        var old=ValleyFarm.New() with {EconomyVersion=0,Area="woods",X=30.5,Z=22.5,Day=12,Energy=33};
        var json=JsonSerializer.SerializeToNode(old)!.AsObject();
        foreach(var key in new[]{"EconomyVersion","Coins","LifetimeSales","LastShipment","LastShipmentDay","Shipping","PendingShipment"})json.Remove(key);
        var restored=JsonSerializer.Deserialize<ValleyState>(json.ToJsonString())!;
        Assert.True(ValleyFarm.Valid(restored));
        var s=ValleyFarm.UpgradeEconomy(restored);
        Assert.Equal(1,s.EconomyVersion);Assert.Equal(250L,s.Coins);
        Assert.Equal(old.Inventory,s.Inventory);Assert.Equal(old.Objects,s.Objects);Assert.Equal(old.Plots,s.Plots);
        Assert.Equal("woods",s.Area);Assert.Equal(old.Energy,s.Energy);Assert.Equal(old.Day,s.Day);
        s.Coins=13;Assert.Same(s,ValleyFarm.UpgradeEconomy(s));Assert.Equal(13L,s.Coins);
    }
    [Fact]
    public void StoreUsesNativePricesAndChecksReachHoursAndInventory()
    {
        var s=ValleyFarm.New() with {Area="shop",X=6.5,Z=5.5};
        var bought=Act(s,"buy","seed-pumpkin",count:2);
        Assert.True(bought.Success);Assert.Equal(170L,bought.State.Coins);
        Assert.Equal(2,bought.State.Inventory.Single(i=>i.Id=="seed-pumpkin").Count);
        var sold=Act(bought.State,"sell","apple",count:2);
        Assert.True(sold.Success);Assert.Equal(186L,sold.State.Coins);Assert.Equal(16L,sold.State.LifetimeSales);
        Assert.False(Act(s with {Minute=1080},"buy","seed-carrot").Success);
        Assert.False(Act(s with {Area="farm"},"sell","apple").Success);
        Assert.False(Act(s with {X=12.5,Z=10.5},"buy","seed-carrot").Success);
        Assert.False(Act(s,"sell","hoe").Success);
        Assert.False(Act(s,"sell","seed-carrot").Success);
        Assert.Same(s,Act(s,"buy","seed-pumpkin",count:999).State);
        var full=s.Copy();full.Inventory.AddRange([new("carrot",1),new("cabbage",1),new("stone",1)]);
        Assert.Equal("full",Act(full,"buy","seed-pumpkin").Code);
        Assert.Equal(250L,full.Coins);
        Assert.Equal(3,s.Inventory.Single(i=>i.Id=="apple").Count);
    }
    [Fact]
    public void ShippingCanBeReversedAndPaysOnceAtMidnightInAnotherArea()
    {
        var s=ValleyFarm.New() with {X=5.5,Z=9.5,Minute=1430,Energy=0};
        var queued=Act(s,"ship","apple",count:3);
        Assert.True(queued.Success);Assert.Equal(250L,queued.State.Coins);Assert.Equal(24L,queued.State.PendingShipment);
        var undo=Act(queued.State,"unship","apple",count:1);
        Assert.True(undo.Success);Assert.Equal(16L,undo.State.PendingShipment);
        Assert.Equal(1,undo.State.Inventory.Single(i=>i.Id=="apple").Count);
        var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(undo.State))!;
        Assert.True(ValleyFarm.Valid(loaded));
        var night=Act(loaded with {Area="woods",X=15.5,Z=14.5},"tick");
        Assert.True(night.Success);Assert.Equal(266L,night.State.Coins);Assert.Equal(16L,night.State.LifetimeSales);
        Assert.Equal(16L,night.State.LastShipment);Assert.Equal(2,night.State.LastShipmentDay);
        Assert.Empty(night.State.Shipping);Assert.Equal(0,night.State.Energy);
        Assert.Equal(266L,Act(night.State,"tick").State.Coins);
        Assert.Equal(250L,s.Coins);Assert.Equal(3,s.Inventory.Single(i=>i.Id=="apple").Count);
    }
    [Fact]
    public void StoreBackpackUpgradeAndWalletLimitAreAtomic()
    {
        var s=ValleyFarm.New() with {Area="shop",X=6.5,Z=5.5,Coins=300};
        var next=Act(s,"buy-upgrade");
        Assert.True(next.Success);Assert.Equal(24,next.State.Capacity);Assert.Equal(0L,next.State.Coins);
        Assert.Same(next.State,Act(next.State,"buy-upgrade").State);
        var full=ValleyFarm.New() with {X=5.5,Z=9.5,Coins=ValleyFarm.MaxCoins-7};
        Assert.Equal("wallet-full",Act(full,"ship","apple").Code);Assert.Empty(full.Shipping);
        Assert.Equal(3,full.Inventory.Single(i=>i.Id=="apple").Count);
    }
    [Fact]
    public void InventorySlotsPersistAndEmptySlotsDoNotShiftTools()
    {
        var s=ValleyFarm.New();
        var moved=Act(s,"move-slot","hoe",1,11);
        Assert.True(moved.Success);
        Assert.Equal(11,moved.State.Inventory.Single(i=>i.Id=="hoe").Slot);
        Assert.Equal(2,moved.State.Inventory.Single(i=>i.Id=="water").Slot);
        var eaten=Act(Act(Act(moved.State,"eat","apple").State,"eat","apple").State,"eat","apple");
        Assert.True(eaten.Success);Assert.DoesNotContain(eaten.State.Inventory,i=>i.Id=="apple");
        Assert.Equal(8,eaten.State.Inventory.Single(i=>i.Id=="chest").Slot);
        var swapped=Act(eaten.State,"move-slot","hoe",11,2);
        Assert.True(swapped.Success);Assert.Equal(2,swapped.State.Inventory.Single(i=>i.Id=="hoe").Slot);
        Assert.Equal(11,swapped.State.Inventory.Single(i=>i.Id=="water").Slot);
        Assert.Same(swapped.State,Act(swapped.State,"move-slot","axe",2,3).State);
        var roundtrip=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(swapped.State))!;
        Assert.True(ValleyFarm.Valid(roundtrip));Assert.Equal(swapped.State.Inventory,roundtrip.Inventory);
    }
    [Fact]
    public void LegacySlotsMigrateAndStackMergeIsAtomic()
    {
        var legacy=ValleyFarm.New();legacy.Inventory=legacy.Inventory.Select(i=>i with {Slot=-1}).ToList();
        var s=ValleyFarm.UpgradeInventorySlots(legacy);
        Assert.True(ValleyFarm.Valid(s));Assert.Equal(Enumerable.Range(0,s.Inventory.Count),s.Inventory.Select(i=>i.Slot));
        Assert.Same(s,ValleyFarm.UpgradeInventorySlots(s));
        s.Inventory.Add(new("wood",700){Slot=9});s.Inventory.Add(new("wood",400){Slot=10});
        var r=Act(s,"move-slot","wood",9,10);
        Assert.True(r.Success);Assert.Equal(101,r.State.Inventory.Single(i=>i.Slot==9).Count);
        Assert.Equal(999,r.State.Inventory.Single(i=>i.Slot==10).Count);
        Assert.Equal(1100,r.State.Inventory.Where(i=>i.Id=="wood").Sum(i=>i.Count));
        Assert.True(ValleyFarm.Valid(r.State));
    }
    [Fact]
    public void UsingSelectedStackConsumesOnlyThatSlot()
    {
        var s=ValleyFarm.New();s.Inventory.Add(new("apple",2){Slot=11});
        var r=ValleyFarm.Apply(s,new ValleyIntent("eat",Item:"apple",PlayerX:s.X,PlayerZ:s.Z,SourceSlot:11));
        Assert.True(r.Success);Assert.Equal(3,r.State.Inventory.Single(i=>i.Slot==7).Count);
        Assert.Equal(1,r.State.Inventory.Single(i=>i.Slot==11).Count);
        Assert.False(ValleyFarm.Apply(r.State,new ValleyIntent("eat",Item:"apple",PlayerX:s.X,PlayerZ:s.Z,SourceSlot:1)).Success);
    }
    [Fact]
    public void DuplicateOrOutOfRangeSlotsAreInvalid()
    {
        var s=ValleyFarm.New();s.Inventory[1]=s.Inventory[1] with {Slot=0};Assert.False(ValleyFarm.Valid(s));
        s.Inventory[1]=s.Inventory[1] with {Slot=12};Assert.False(ValleyFarm.Valid(s));
    }
    [Fact]
    public void TownRiverHasTwoIndependentTraversableCrossingsAndConnectedExits()
    {
        var map=ValleyMaps.Find("village")!;
        Assert.Equal(52,map.Width);Assert.Equal(36,map.Height);
        Assert.Equal(11,map.Scenery.Count(s=>s.Slot.StartsWith("prop-building-",StringComparison.Ordinal)));
        Assert.Equal(11,map.Scenery.Where(s=>s.Slot.StartsWith("prop-building-",StringComparison.Ordinal)).Select(s=>s.Slot).Distinct().Count());
        Assert.Equal(8,map.Tiles.Sum(row=>row.Count(c=>c=='h')));
        Assert.Equal(8,map.Tiles.Sum(row=>row.Count(c=>c=='k')));
        for(int z=0;z<map.Height;z++)Assert.Equal(4,map.Tiles[z].Count(c=>c is 'w' or 'h' or 'k'));
        HashSet<(int X,int Z)> Reach(bool wood,bool stone)
        {
            var visited=new HashSet<(int,int)>{(1,12)};
            var queue=new Queue<(int X,int Z)>();queue.Enqueue((1,12));
            while(queue.TryDequeue(out var p))
            foreach(var (dx,dz) in new (int,int)[]{(1,0),(-1,0),(0,1),(0,-1)})
            {
                var next=(X:p.X+dx,Z:p.Z+dz);
                var tile=map.Tile(next.X,next.Z);
                if(tile is 'w' or 'b' or 's'||(!wood&&tile=='h')||(!stone&&tile=='k')||!visited.Add(next))continue;
                queue.Enqueue(next);
            }
            return visited;
        }
        foreach(var (wood,stone) in new[]{(true,false),(false,true)})
        {
            var reached=Reach(wood,stone);
            Assert.Contains((46,12),reached);
            Assert.Contains((16,35),reached);
            Assert.Contains((10,8),reached);
        }
        Assert.DoesNotContain((46,12),Reach(false,false));
        foreach(var resource in ValleyMaps.ExpansionResources().Where(o=>o.Area=="village"))
            Assert.Contains(map.Tile(resource.X,resource.Z),new[]{'g','p'});
    }
    [Fact]
    public void ExpandedTownPreservesOldCoordinatesAndExistingState()
    {
        var saved=ValleyFarm.New() with {Area="village",X=29.5,Z=21.5,Day=12,Coins=456};
        Assert.True(ValleyFarm.Valid(saved));
        var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(saved))!;
        Assert.True(ValleyFarm.Valid(loaded));
        Assert.Same(loaded,ValleyFarm.UpgradeWorld(loaded));
        Assert.Equal(saved.Objects,loaded.Objects);Assert.Equal(saved.Inventory,loaded.Inventory);Assert.Equal(456L,loaded.Coins);
        var returned=Act(At(loaded with {Area="woods"},31.5,1.5),"travel","woods-village",31,0);
        Assert.True(returned.Success);Assert.Equal("village",returned.State.Area);Assert.Equal(34.5,returned.State.Z);
    }
    [Fact]
    public void SleepRequiresBedAndLegacySavesDefaultToFullHealth()
    {
        var s=ValleyFarm.New();
        Assert.False(Act(At(s,5.5,7.5),"sleep").Success);
        Assert.False(Act(At(s with {Area="home"},10.5,10.5),"sleep").Success);
        var legacy=JsonSerializer.SerializeToNode(s)!.AsObject();legacy.Remove("Hp");
        var restored=JsonSerializer.Deserialize<ValleyState>(legacy.ToJsonString())!;
        Assert.Equal(100,restored.Hp);Assert.True(ValleyFarm.Valid(restored));
        Assert.False(ValleyFarm.Valid(restored with {Hp=101}));
        Assert.False(ValleyFarm.Valid(restored with {Hp=-1}));
    }
    [Fact]
    public void FiveProfilesHaveDistinctPathsAndReadOnlySummaries()
    {
        string directory=Path.Combine(Path.GetTempPath(),"valley-profiles-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(directory);
        try
        {
            var paths=Enumerable.Range(1,ValleyProfiles.Count).Select(i=>ValleyProfiles.PathFor(directory,i)).ToArray();
            Assert.Equal(5,paths.Distinct().Count());
            Assert.Equal(Path.Combine(directory,"midnight-valley.json"),paths[0]);
            var options=new JsonSerializerOptions();
            Assert.Equal("empty",ValleyProfiles.Describe(paths[0],1,options).Status);
            var first=ValleyFarm.New() with {Day=6,Coins=282,Hp=67};
            File.WriteAllText(paths[0],JsonSerializer.Serialize(first,options));
            File.WriteAllText(paths[1],JsonSerializer.Serialize(ValleyFarm.New(),options));
            File.WriteAllText(paths[2],"invalid");
            Assert.Equal(282L,ValleyProfiles.Describe(paths[0],1,options).Coins);
            Assert.Equal(67,ValleyProfiles.Describe(paths[0],1,options).Hp);
            Assert.Equal(1,ValleyProfiles.Describe(paths[1],2,options).Day);
            Assert.Equal("unreadable",ValleyProfiles.Describe(paths[2],3,options).Status);
            Assert.Equal("empty",ValleyProfiles.Describe(paths[3],4,options).Status);
            Assert.Equal("empty",ValleyProfiles.Describe(paths[4],5,options).Status);
            Assert.Equal("invalid",File.ReadAllText(paths[2]));
            Assert.Throws<ArgumentOutOfRangeException>(()=>ValleyProfiles.PathFor(directory,0));
            Assert.Throws<ArgumentOutOfRangeException>(()=>ValleyProfiles.PathFor(directory,6));
        }
        finally {Directory.Delete(directory,true);}
    }
    [Fact]
    public void WorldbuildingZonesAreConnectedAndAllLandmarksHaveValidCoordinates()
    {
        Assert.Equal(10,ValleyMaps.All.Count);
        Assert.Equal(10,ValleyMaps.All.Select(m=>m.Id).Distinct().Count());
        var visited=new HashSet<string>{"farm"};
        var queue=new Queue<string>();queue.Enqueue("farm");
        while(queue.TryDequeue(out var id))
            foreach(var portal in ValleyMaps.Find(id)!.Portals)
                if(visited.Add(portal.To))queue.Enqueue(portal.To);
        Assert.Equal(ValleyMaps.All.Count,visited.Count);
        foreach(var map in ValleyMaps.All)
        {
            Assert.Equal(map.Landmarks.Length,map.Landmarks.Select(l=>l.Id).Distinct().Count());
            Assert.All(map.Landmarks,l=>Assert.True(map.Contains(l.X,l.Z)));
            Assert.InRange(map.Scenery.Length,1,200);
        }
        Assert.Equal(25,ValleyMaps.All.Sum(m=>m.Landmarks.Length));
        var lake=ValleyMaps.Find("lakeside")!;
        Assert.All(Enumerable.Range(14,4),x=>Assert.Equal('h',lake.Tile(x,13)));
        Assert.Equal('w',lake.Tile(18,13));
        Assert.True(ValleyMaps.Find("inn")!.Indoor);
        Assert.True(ValleyMaps.Find("workshop")!.Indoor);
    }
    [Fact]
    public void NewZonesTravelRoundTripRetainsInventoryTimeAndSavedState()
    {
        var original=ValleyFarm.New() with {Area="village",Day=6,Minute=690,Coins=282,Energy=86,Hp=73};
        var s=original;
        string[] itinerary=["village-lake","lake-highlands","highlands-woods","woods-village","village-orchard","orchard-village","village-inn","inn-village","village-workshop","workshop-village"];
        foreach(string id in itinerary)
        {
            var portal=ValleyMaps.Find(s.Area)!.Portals.Single(p=>p.Id==id);
            // Core proximity is checked against the exact portal; world-renderer tests cover collision.
            var result=Act(At(s,portal.X+.5,portal.Z+.5),"travel",id,portal.X,portal.Z);
            Assert.True(result.Success,result.Code);
            s=result.State;
            Assert.Equal(portal.To,s.Area);
            Assert.True(ValleyFarm.Valid(s));
            var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(s))!;
            Assert.True(ValleyFarm.Valid(loaded));
            Assert.Equal(s.Area,loaded.Area);
            Assert.Equal(s.X,loaded.X);Assert.Equal(s.Z,loaded.Z);
        }
        Assert.Equal("village",s.Area);Assert.Equal(original.Coins,s.Coins);
        Assert.Equal(original.Minute,s.Minute);Assert.Equal(original.Day,s.Day);
        Assert.Equal(original.Energy,s.Energy);Assert.Equal(original.Hp,s.Hp);
        Assert.Equal(original.Inventory,s.Inventory);Assert.Equal(original.Objects,s.Objects);Assert.Equal(original.Plots,s.Plots);
    }
    [Fact]
    public void FarmExpansionPreservesEveryLegacyTileAndAddsUsableFields()
    {
        var map=ValleyMaps.Find("farm")!;
        Assert.Equal(32,map.Width);Assert.Equal(30,map.Height);
        Assert.Equal(4,map.Landmarks.Length);
        string Legacy(int x,int z)
        {
            if(x>=13&&x<=16&&z>=2&&z<=5)return "water";
            if((x==5&&z>=6&&z<=12)||(z==7&&x>=5&&x<=13)||(x==13&&z>=6&&z<=9))return "path";
            if(x>=3&&x<=6&&z>=2&&z<=6)return "house";
            if(x>=8&&x<13&&z==8)return "fence";
            return "grass";
        }
        for(int z=0;z<18;z++)for(int x=0;x<18;x++)Assert.Equal(Legacy(x,z),ValleyFarm.Terrain(x,z));
        Assert.Equal('w',map.Tile(25,18));
        Assert.Equal('c',map.Tile(24,4));
        Assert.Equal('p',map.Tile(31,7));
        Assert.Equal('p',map.Tile(8,29));
        Assert.All(ValleyFarmLandscape.Decorations.Where(d=>d.Solid),d=>Assert.Equal("decoration",ValleyFarm.Terrain(d.X,d.Z)));
        var s=At(ValleyFarm.New(),24.5,10.5);
        Assert.Equal("grass",ValleyFarm.Terrain(24,10));
        var till=Act(s,"use","hoe",24,10);
        Assert.True(till.Success,till.Code);
        var seed=Act(till.State,"use","seed-carrot",24,10);
        Assert.True(seed.Success,seed.Code);
        var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(seed.State))!;
        Assert.True(ValleyFarm.Valid(loaded));
        Assert.Contains(loaded.Plots,p=>p.X==24&&p.Z==10&&p.Kind=="carrot");
        var yard=At(s,19.5,4.5);
        Assert.False(Act(yard,"use","hoe",19,4).Success);
        Assert.False(Act(s with {X=32.5},"tick").Success);
    }
    [Fact]
    public void FarmForestPortalMovesToNewEdgeAndReturnsToNewApproach()
    {
        var s=At(ValleyFarm.New(),8.5,28.5);
        var enter=Act(s,"travel","farm-woods",8,29);
        Assert.True(enter.Success,enter.Code);
        var exit=Act(At(enter.State,3.5,1.5),"travel","woods-farm",3,0);
        Assert.True(exit.Success,exit.Code);
        Assert.Equal("farm",exit.State.Area);Assert.Equal(28.5,exit.State.Z);
    }
}
