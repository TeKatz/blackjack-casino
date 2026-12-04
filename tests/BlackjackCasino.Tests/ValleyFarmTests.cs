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
        full.Objects[full.Objects.FindIndex(o=>o.X==2&&o.Z==8)]=new(2,8,"rock",1);
        var r=Act(full,"use","pick",2,8);
        Assert.False(r.Success);Assert.Equal("full",r.Code);Assert.Same(full,r.State);
        Assert.Equal(100,full.Energy);Assert.Equal(1,full.Objects.Single(o=>o.X==2&&o.Z==8).Health);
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
}
