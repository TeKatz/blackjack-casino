using System.Text.Json;
using BlackjackCasino.Core.Deepwell;
using Xunit;

namespace BlackjackCasino.Tests;

public sealed class DeepwellTests
{
    [Fact]
    public void StarterShaftAllowsMiningClimbingAndBuyingWithRawOre()
    {
        var mine = new DeepwellMine(DeepwellSave.New());
        int shaft = mine.State.X;
        Assert.Equal("walk", mine.Goal);
        Walk(mine, shaft + 1);
        Walk(mine, shaft);
        Assert.Equal("dig", mine.Goal);
        Repeat(mine, new(0, 1, false, false), 12);
        Assert.Equal(2, mine.State.Y);
        mine.Apply("rope");
        Repeat(mine, new(0, 1, false, true), 170);
        Assert.Equal(12, mine.State.Y);
        Assert.Equal(10, mine.PackCount);
        Assert.Contains("copper", mine.State.Pack.Keys);
        int next = mine.State.Y + 1;
        Repeat(mine, new(0, 1, false, true), 30);
        Assert.Equal("pack-full", mine.Notice.Code);
        Assert.NotEqual('.', mine.Tile(shaft, next));

        int cargoValue = DeepwellMap.Materials.Sum(item => item.Price * mine.State.Pack.GetValueOrDefault(item.Id));
        Repeat(mine, new(0, -1, false, false), 65);
        Assert.True(mine.AtStation);
        Assert.Equal("trade", mine.Goal);
        mine.Apply("sell-all");
        Assert.Equal("near-shop", mine.Notice.Code);
        Walk(mine, DeepwellMap.ShopX);
        mine.Apply("sell-all");
        Assert.Equal("gear", mine.Goal);
        Assert.Equal(cargoValue, mine.State.Credits);
        mine.Apply("buy", "pick");
        Assert.Equal(1, mine.State.Pick);
        Assert.Equal("solar", mine.Goal);
        Assert.Equal(cargoValue - DeepwellMap.PickPrices[0], mine.State.Credits);
        Assert.Empty(mine.State.Pack);
        Assert.True(mine.State.IsValid());
    }

    [Theory]
    [InlineData("copper", "copperBar", 27)]
    [InlineData("iron", "ironBar", 39)]
    public void SmeltingReservesInputsAndPausesAcrossSaveWithoutDoubleCredit(string ore, string ingot, int price)
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var store = new DeepwellStore(directory);
            var save = DeepwellSave.New();
            save.Credits = 200;
            save.Pick = 1;
            save.Progress = new(SoldRaw: true);
            save.Expedition = new() { Walked = true, UsedWinch = true };
            save.X = DeepwellMap.ShopX;
            save.Pack[ore] = 3;
            if (ore == "iron") save.Pack["copper"] = 1;
            var mine = new DeepwellMine(save);
            mine.Apply("buy", "solar", 0);
            mine.Apply("buy", "furnace");
            mine.Apply("smelt", ore);
            Assert.Equal("near-furnace", mine.Notice.Code);
            Assert.Null(save.Job);
            Walk(mine, DeepwellMap.FurnaceX);
            mine.Apply("smelt", ore);
            Assert.Equal(1, save.Pack[ore]);
            var recipe = DeepwellMap.Recipes.Single(recipe => recipe.Input == ore);
            Repeat(mine, default, recipe.Ticks * 2);
            Assert.Equal(recipe.Ticks, save.Job?.Remaining);
            Walk(mine, DeepwellMap.ShopX);
            mine.Apply("buy", "solar", 1);
            Walk(mine, DeepwellMap.SolarX[1]);
            Assert.True(save.Job?.Remaining < recipe.Ticks);
            mine.Apply("solar", slot: 1);
            int remaining = save.Job!.Remaining;
            store.Write(save);
            var loaded = Assert.IsType<DeepwellSave>(store.Load().Save);
            var resumed = new DeepwellMine(loaded);
            Repeat(resumed, default, recipe.Ticks * 2);
            Assert.Equal(remaining, loaded.Job?.Remaining);
            resumed.Apply("solar", slot: 1);
            Repeat(resumed, default, recipe.Ticks * 2);
            Assert.Null(loaded.Job);
            Assert.Equal(1, loaded.Warehouse[ingot]);
            Walk(resumed, DeepwellMap.ShopX);
            resumed.Apply("sell-stock", ingot);
            Assert.Equal("depth", resumed.Goal);
            int credits = 200 - DeepwellMap.SolarPrice * 2 - DeepwellMap.FurnacePrice + price;
            Assert.Equal(credits, loaded.Credits);
            resumed.Apply("sell-stock", ingot);
            Assert.Equal(credits, loaded.Credits);
            Assert.Equal(1, loaded.Pack[ore]);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void FixedMapClosesBoundariesAndEmergencyReturnsWithCargo()
    {
        var save = DeepwellSave.New();
        var mine = new DeepwellMine(save);
        Repeat(mine, new(-1, 0, false, false), 130);
        Assert.Equal(0, save.X);
        Repeat(mine, new(1, 0, false, false), 160);
        Assert.Equal(DeepwellMap.Width - 1, save.X);
        Assert.Equal('#', mine.Tile(-1, 0));
        Assert.Equal('#', mine.Tile(0, DeepwellMap.Height));
        Assert.Equal('h', mine.Tile(0, 53));
        Assert.Equal('*', mine.Tile(16, 52));
        Assert.All(DeepwellMap.Rows, row => Assert.Equal(DeepwellMap.Width, row.Length));

        save.Removed.Add(DeepwellMap.Cell(0, 53));
        save.X = 0;
        save.Y = 53;
        save.MaxDepth = 54;
        save.Pack["slate"] = 1;
        int oldArrival = DeepwellMap.SpawnX - 2;
        for (int y = 1; y < 3; y++) save.Removed.Add(DeepwellMap.Cell(oldArrival, y));
        mine.Apply("rescue");
        Repeat(mine, default, 30);
        Assert.True(mine.AtStation);
        Assert.Equal(DeepwellMap.SpawnX, save.X);
        Assert.Equal(54, save.MaxDepth);
        Assert.Equal(1, save.Pack["slate"]);
        Assert.True(DeepwellSave.New().IsValid());
        Assert.True(save.IsValid());
    }

    [Fact]
    public void OpenStationKeepsMinerOnSurfaceAndProcessesOre()
    {
        var save = DeepwellSave.New();
        save.X = DeepwellMap.SpawnX;
        save.Solar[0] = save.Solar[1] = true;
        save.Furnace = true;
        save.Job = new DeepwellJob("iron", 1);
        var mine = new DeepwellMine(save);

        mine.Tick(new(1, 1, true, true), stationOpen: true);
        Assert.True(mine.AtStation);
        Assert.Equal(DeepwellMap.SpawnX, save.X);
        Assert.Equal(1, save.Warehouse["ironBar"]);
        Repeat(mine, new(0, 1, false, false), 4);
        Assert.False(mine.AtStation);
    }

    [Fact]
    public void StarterPickClearsSlateAndDiscoversTheLanternHeartWithAFullPack()
    {
        var save = DeepwellSave.New();
        save.X = 16;
        save.Y = 51;
        save.MaxDepth = 52;
        save.Pack["stone"] = 9;
        var mine = new DeepwellMine(save);

        // These are reachable cavern stations next to natural air.
        Assert.Equal('h', mine.Tile(16, 49));
        save.Y = 50;
        save.Ropes.Add(DeepwellMap.Cell(16, 50));
        Repeat(mine, new(0, -1, false, true, 16, 49), 23);
        Assert.Equal(1, mine.State.Pack["slate"]);
        Assert.Equal(10, mine.PackCount);

        save.Y = 51;
        Repeat(mine, new(0, 1, false, true, 16, 52), 30);
        Assert.True(save.Discovery);
        Assert.Equal(10, mine.PackCount);
        Assert.Contains(DeepwellMap.Cell(16, 52), save.Removed);
        Assert.True(save.IsValid());
    }

    [Fact]
    public void SessionsRejectReplayWrongTokenAndUnconfirmedReplacement()
    {
        string root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        string first = Path.Combine(root, "first");
        string second = Path.Combine(root, "second");
        try
        {
            var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            var session = new DeepwellSession(first);
            JsonElement Open(DeepwellSession active) => JsonSerializer.SerializeToElement(active.Handle(
                JsonSerializer.SerializeToElement(new { version = 1, command = "open" })), options);
            var menu = Open(session);
            string id = menu.GetProperty("session").GetString()!;
            object? Send(int sequence, string command, bool confirmed = false, string? token = null) =>
                session.Handle(JsonSerializer.SerializeToElement(new { version = 1, session = token ?? id, sequence, command, confirmed }));
            var state = DeepwellSave.New();
            state.Credits = 50;
            new DeepwellStore(first).Write(state);
            Assert.Equal("empty", Open(new DeepwellSession(second)).GetProperty("status").GetString());
            id = Open(session).GetProperty("session").GetString()!;
            Assert.Null(Send(1, "new", true, "wrong"));
            Assert.NotNull(Send(1, "new"));
            Assert.Equal(50, new DeepwellStore(first).ReadSlot(1).File?.Save?.Credits);
            Assert.NotNull(Send(2, "continue"));
            Assert.NotNull(Send(3, "mute"));
            Assert.NotNull(Send(3, "mute"));
            Assert.True(new DeepwellStore(first).ReadSlot(1).File?.Save?.Muted);
            Assert.NotNull(Send(4, "menu"));
            Assert.NotNull(Send(5, "new", true));
            Assert.Equal(0, new DeepwellStore(first).ReadSlot(1).File?.Save?.Credits);
            Assert.False(File.Exists(Path.Combine(second, "deepwell.json")));

            Directory.CreateDirectory(second);
            File.WriteAllText(Path.Combine(second, "deepwell.json"), "{\"version\":2}");
            Assert.Equal(DeepwellLoadStatus.Invalid, new DeepwellStore(second).Load().Status);
            Assert.Equal("invalid", Open(new DeepwellSession(second)).GetProperty("status").GetString());
        }
        finally { if (Directory.Exists(root)) Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public void HeldPointerAllowsWalkingJumpingAndRetargetingWithoutRemoteOre()
    {
        var save = DeepwellSave.New();
        save.X = 5;
        var mine = new DeepwellMine(save);
        mine.Tick(new(1, 0, false, true, 5, 0));
        Assert.Equal(6, save.X);
        Assert.Equal(0, mine.DigProgress);
        Repeat(mine, new(0, 0, false, true, 5, 0), 30);
        Assert.Equal(0, mine.PackCount);
        mine.Tick(new(1, 0, true, true, 6, 0));
        Assert.Equal(7, save.X);
        Assert.True(save.Y < -1);
        Repeat(mine, default, 20);
        Assert.Equal(-1, save.Y);
        Repeat(mine, new(0, 0, false, true, 7, 0), 7);
        Assert.Equal("surface-rock", mine.Notice.Code);
        Assert.Equal(0, mine.PackCount);
        save.Y = 1;
        save.Removed.Add(DeepwellMap.Cell(7, 1));
        Repeat(mine, new(0, 0, false, true, 8, 1), 7);
        Assert.Equal(1, mine.PackCount);
        Assert.Contains(DeepwellMap.Cell(8, 1), save.Removed);
        Assert.DoesNotContain(DeepwellMap.Cell(5, 0), save.Removed);
    }

    [Fact]
    public void V1MigrationRecognizesSoldIngotAndKeepsInstalledEquipment()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var old = DeepwellSave.New() with { Version = 1, Progress = null };
            old.X = DeepwellMap.FurnaceX;
            old.Pick = 1;
            old.Solar[0] = old.Solar[1] = true;
            old.Furnace = true;
            for (int x = 0; x < DeepwellMap.Width; x++)
                for (int y = 0; y < 6; y++)
                    if (DeepwellMap.Tile(x, y) == 'd') old.Removed.Add(DeepwellMap.Cell(x, y));
            old.Removed.Add(DeepwellMap.Cell(15, 4));
            old.Removed.Add(DeepwellMap.Cell(15, 5));
            old.Credits = old.Removed.Count * 2 - 4 + 27 - 24 - 60 - 54;
            var store = new DeepwellStore(directory);
            store.Write(old);
            var save = Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(8, save.Version);
            Assert.Equal(old.Credits, save.Credits);
            Assert.Equal(old.Removed.Count(cell => DeepwellMap.Position(cell).Y > 0), save.Removed.Count);
            Assert.True(save.Furnace);
            Assert.Equal(old.Solar, save.Solar);
            Assert.Equal(new DeepwellProgress(true, true, true), save.Progress);
            Assert.Equal("depth", new DeepwellMine(save).Goal);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void OldSurfaceScarIsRestoredWithoutLosingAnInFlightBatchOrTheHeart()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var old = DeepwellSave.New() with { Version = 2, Expedition = null };
            old.X = 6;
            old.Y = 0;
            old.MaxDepth = 54;
            old.Credits = 82;
            old.Furnace = true;
            old.Solar[0] = true;
            old.Job = new("iron", 73);
            old.Discovery = true;
            old.Progress = new(true, true, true);
            old.Warehouse["ironBar"] = 2;
            int scar = DeepwellMap.Cell(6, 0);
            int tunnel = DeepwellMap.Cell(6, 1);
            old.Removed.UnionWith([scar, tunnel, DeepwellMap.Cell(16, 52)]);
            old.Ropes.UnionWith([scar, tunnel]);
            var store = new DeepwellStore(directory);
            store.Write(old);
            var save = Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(8, save.Version);
            Assert.Equal(-1, save.Y);
            Assert.DoesNotContain(scar, save.Removed);
            Assert.DoesNotContain(scar, save.Ropes);
            Assert.Contains(tunnel, save.Removed);
            Assert.Contains(tunnel, save.Ropes);
            Assert.Equal(old.Job, save.Job);
            Assert.Equal(old.Progress, save.Progress);
            Assert.Equal(82, save.Credits);
            Assert.Equal(2, save.Warehouse["ironBar"]);
            Assert.True(save.Discovery);
            Assert.False(save.Expedition!.HeartBound);
            Assert.True(save.IsValid());
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void DeepFaultConnectsRestoredDepotsAndAnExpeditionCanFundAndFinishTheBeacon()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var save = DeepwellSave.New();
            save.X = DeepwellMap.Depots[0].X;
            save.Y = DeepwellMap.Depots[0].Y;
            save.MaxDepth = 54;
            save.Discovery = true;
            save.Removed.UnionWith([DeepwellMap.Cell(16, 52), DeepwellMap.Cell(16, 55)]);
            save.PackLevel = 2;
            save.Winch = 3;
            save.Progress = new(true, true, true);
            save.Warehouse["stone"] = 8;
            save.Warehouse["copperBar"] = 7;
            save.Warehouse["ironBar"] = 6;
            var mine = new DeepwellMine(save);
            mine.Apply("repair", slot: 1);
            Assert.Equal("near-depot", mine.Notice.Code);
            mine.Apply("repair", slot: 0);
            Assert.True(mine.Expedition.HasRestored(0));
            Assert.DoesNotContain("stone", save.Warehouse);
            Assert.Equal(106, mine.RopeCapacity);
            foreach (var order in new[] { "wire", "cell", "wire", "drill", "heart", "wire", "range", "wire", "wire" })
                mine.Apply("workshop", order);
            Assert.True(mine.Expedition.Drill);
            Assert.True(mine.Expedition.HeartBound);
            Assert.Equal(3, mine.Expedition.Reach);
            mine.Apply("workshop", "heart");
            Assert.Equal("locked", mine.Notice.Code);
            Assert.Contains("cell", mine.Milestones);
            Repeat(mine, default, 80);
            Assert.Equal(340, mine.Expedition.Energy);

            Walk(mine, 16);
            Repeat(mine, default, 12);
            Assert.Equal(55, save.Y);
            mine.Apply("tool");
            Repeat(mine, new(0, 1, false, true, 16, 56), 80);
            Assert.Equal("hard-rock", mine.Notice.Code);
            Assert.Equal('b', mine.Tile(16, 56));
            mine.Apply("tool");
            int full = mine.Expedition.Energy;
            Repeat(mine, new(0, 1, false, true, 16, 65), 4);
            Assert.Equal(full, mine.Expedition.Energy);
            var firstFault = new DeepwellInput(0, 1, false, true, 16, 56);
            mine.Tick(firstFault);
            Assert.Equal(full - mine.Expedition.Drain, mine.Expedition.Energy);
            Assert.True(mine.Drilling);
            Repeat(mine, firstFault, 15);
            Assert.Equal(1, save.Pack["basalt"]);
            for (int tick = 0; save.Y < 83 && tick < 300; tick++)
                mine.Tick(new(0, 1, false, true));
            Assert.Equal(83, save.Y);

            // Two basalt baffles lie on the route. Mine one side block for the final repair part.
            Repeat(mine, new(0, 0, false, true, 15, 79), 1);
            Assert.Equal("out-of-reach", mine.Notice.Code);
            Assert.Equal(2, save.Pack["basalt"]);
            mine.Apply("rescue");
            Assert.Equal(53, save.Y);
            Assert.Equal(2, save.Pack["basalt"]);
            Repeat(mine, default, 80);
            Walk(mine, 16);
            for (int tick = 0; save.Y < 64 && tick < 100; tick++) mine.Tick(default);
            Assert.Equal(64, save.Y);
            mine.Apply("rope");
            char side = mine.Tile(17, 64);
            Assert.Equal('b', side);
            Repeat(mine, new(0, 0, false, true, 17, 64), 16);
            Assert.Equal(3, save.Pack["basalt"]);
            for (int tick = 0; save.Y < 83 && tick < 100; tick++) mine.Tick(new(0, 1, false, false));
            Walk(mine, DeepwellMap.Depots[1].X);
            mine.Apply("repair", slot: 1);
            Assert.True(mine.Expedition.HasRestored(1));
            Assert.DoesNotContain("basalt", save.Pack);
            Repeat(mine, default, 80);
            Assert.Equal(mine.Expedition.Capacity, mine.Expedition.Energy);
            Walk(mine, 20);
            for (int tick = 0; save.Y < 111 && tick < 300; tick++)
                mine.Tick(new(0, 1, false, true));
            Assert.Equal(111, save.Y);
            Repeat(mine, new(0, 0, false, true, 21, 111), 16);
            Assert.True(mine.Expedition.Relic);
            Repeat(mine, new(0, 0, false, true, 22, 111), 24);
            Assert.Equal(1, save.Pack["violet"]);
            Walk(mine, 21);
            Repeat(mine, new(0, 0, false, true, 23, 111), 24);
            Assert.Equal(2, save.Pack["violet"]);
            mine.Apply("rescue");
            Assert.Equal(83, save.Y);
            mine.Apply("workshop", "survey");
            Assert.True(mine.Expedition.Calibrated);
            Assert.DoesNotContain("violet", save.Pack);
            var store = new DeepwellStore(directory);
            store.Write(save);
            var restored = Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(save.Expedition, restored.Expedition);
            Assert.Equal(save.Removed, restored.Removed);
            Assert.Equal("fabricated", mine.Notice.Code);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void DrillUsesChargeOnlyOnLegalWorkAndResumesOnceCharged()
    {
        var save = DeepwellSave.New();
        save.X = 16;
        save.Y = 55;
        save.MaxDepth = 56;
        save.Removed.Add(DeepwellMap.Cell(16, 55));
        save.Expedition = new() { Drill = true, Equipped = true, Energy = 4 };
        var mine = new DeepwellMine(save);
        var target = new DeepwellInput(0, 0, false, true, 16, 56);
        mine.Tick(target);
        Assert.True(mine.Drilling);
        Assert.Equal(0, mine.Expedition.Energy);
        mine.Tick(target);
        Assert.False(mine.Drilling);
        Assert.Equal("empty-drill", mine.Notice.Code);
        Assert.Equal('b', mine.Tile(16, 56));
        mine.Apply("rescue-surface");
        Repeat(mine, default, 20);
        Assert.Equal(0, mine.Expedition.Energy);
        save.Solar[0] = true;
        mine.Tick(default);
        Assert.True(mine.Charging);
        Assert.Equal(6, mine.Expedition.Energy);
        save.Solar[0] = false;
        Repeat(mine, default, 20);
        Assert.False(mine.Charging);
        Assert.Equal(6, mine.Expedition.Energy);
    }

    [Fact]
    public void CraftingStoragePreservesRecipesAndCountsBackpackAndWarehouseExactlyOnce()
    {
        var save = DeepwellSave.New();
        save.X = DeepwellMap.ShopX;
        save.Pack["stone"] = 1;
        save.Pack["ironBar"] = 2;
        save.Warehouse["copperBar"] = 12;
        save.Credits = 45;
        save.Furnace = true;
        save.Solar[0] = save.Solar[1] = true;
        save.Job = new("iron", 1);
        save.Progress = new(true, true, true);
        var mine = new DeepwellMine(save);
        mine.Apply("store", "stone");
        Assert.Equal("processed-only", mine.Notice.Code);
        mine.Apply("store", "ironBar", amount: 2);
        Assert.Equal("storage-full", mine.Notice.Code);
        Assert.Equal(2, save.Pack["ironBar"]);
        mine.Tick(default);
        Assert.True(mine.SmelterStorageBlocked);
        Assert.Equal(1, save.Job?.Remaining);

        Walk(mine, DeepwellMap.WorkshopX);
        mine.Apply("workshop", "wire");
        Assert.Equal(12, mine.StorageUsed);
        mine.Apply("workshop", "cell");
        Assert.Equal(1, save.Pack["ironBar"]);
        Assert.Equal(1, save.Warehouse["cell"]);
        Assert.DoesNotContain("wire", save.Warehouse);
        Assert.Equal(12, mine.StorageUsed);
        Walk(mine, DeepwellMap.ShopX);
        mine.Apply("buy", "storage");
        Assert.Equal(24, mine.StorageCapacity);
        mine.Tick(default);
        Assert.Null(save.Job);
        Assert.Equal(1, save.Warehouse["ironBar"]);
        mine.Apply("store", "ironBar", amount: 10);
        Assert.DoesNotContain("ironBar", save.Pack);
        mine.Apply("withdraw", "ironBar", amount: 2);
        Assert.Equal(2, save.Pack["ironBar"]);
        Assert.DoesNotContain("ironBar", save.Warehouse);
        mine.Apply("sell-all");
        Assert.Empty(save.Pack);
        Assert.Equal(11, save.Warehouse["copperBar"]);
        mine.Apply("sell-stock", "copperBar");
        Assert.Equal(10, save.Warehouse["copperBar"]);
        Assert.Equal(108, save.Credits);
        Assert.True(save.IsValid());
    }

    [Fact]
    public void V3SideRoomMigrationRetainsRepairsTunnelsAndOverCapacityStock()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var old = DeepwellSave.New() with {Version = 3};
            old.X = 14;
            old.Y = 53;
            old.MaxDepth = 85;
            old.Warehouse["stone"] = 9;
            old.Warehouse["wire"] = 15;
            old.Pack["copper"] = 2;
            old.Expedition = new() {Visited = 3, Restored = 3, Walked = true, UsedWinch = true};
            int alcove = DeepwellMap.Cell(8,53);
            int shaft = DeepwellMap.Cell(16,55);
            old.Removed.UnionWith([alcove,shaft]);
            old.Ropes.UnionWith([alcove,shaft]);
            var store = new DeepwellStore(directory);
            store.Write(old);
            var save = Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(old.Expedition, save.Expedition);
            Assert.Equal((14,53), (save.X,save.Y));
            Assert.Equal(9, save.Warehouse["stone"]);
            Assert.Equal(15, save.Warehouse["wire"]);
            Assert.Equal(2, save.Pack["copper"]);
            Assert.Equal(15, new DeepwellMine(save).StorageUsed);
            Assert.DoesNotContain(alcove, save.Removed);
            Assert.Contains(shaft, save.Removed);
            Assert.Contains(alcove, save.Ropes);
            Assert.Contains(shaft, save.Ropes);
            Assert.True(save.IsValid());
            var mine = new DeepwellMine(save);
            Walk(mine, DeepwellMap.Depots[0].X);
            int platform = mine.State.Y;
            int beneath = DeepwellMap.Cell(mine.State.X, platform + 1);
            mine.State.Removed.Add(beneath);
            Repeat(mine, default, 10);
            Assert.Equal(platform, mine.State.Y);
            Assert.True(mine.Grounded);
            Walk(mine, 16);
            Assert.False(DeepwellMap.HasDepotPlatform(16, 53));
            Assert.False(DeepwellMap.HasDepotPlatform(20, 83));
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void KeyBindingsRejectConflictsSurviveNewGameAndStayProfileLocal()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            var session = new DeepwellSession(Path.Combine(directory,"first"));
            var opened = Reply(session,new {version = 1, command = "open"});
            var token = opened.GetProperty("session").GetString();
            JsonElement Bind(int sequence,string key) =>
                Reply(session,new {version = 1, session = token, sequence, command = "bind", item = "winch", key});
            Assert.Equal("key-conflict", Bind(1,"a").GetProperty("controlsNotice").GetString());
            Assert.Equal("invalid-key", Bind(2,"tab").GetProperty("controlsNotice").GetString());
            Assert.Equal("v", Bind(3,"v").GetProperty("controls").GetProperty("winch").GetString());
            var fresh = Reply(session,new {version = 1, session = token, sequence = 4, command = "new"});
            Assert.Equal("v", fresh.GetProperty("controls").GetProperty("winch").GetString());
            var reopened = Reply(new DeepwellSession(Path.Combine(directory,"first")),new {version = 1,command = "open"});
            Assert.Equal("v", reopened.GetProperty("controls").GetProperty("winch").GetString());
            var other = Reply(new DeepwellSession(Path.Combine(directory,"second")),new {version = 1,command = "open"});
            Assert.Equal("r", other.GetProperty("controls").GetProperty("winch").GetString());
            var reset = Reply(session,new {version = 1, session = token, sequence = 5, command = "reset-controls"});
            Assert.Equal("r", reset.GetProperty("controls").GetProperty("winch").GetString());

            string oldDirectory = Path.Combine(directory,"old-controls");
            Directory.CreateDirectory(oldDirectory);
            var oldKeys = reset.GetProperty("controls").Deserialize<Dictionary<string,string>>()!;
            oldKeys.Remove("map");
            oldKeys["winch"] = "m";
            File.WriteAllText(Path.Combine(oldDirectory,"deepwell-controls.json"),JsonSerializer.Serialize(oldKeys));
            var oldSession = new DeepwellSession(oldDirectory);
            var migrated = Reply(oldSession,new { version=2,command="open" });
            Assert.Equal("m",migrated.GetProperty("controls").GetProperty("winch").GetString());
            Assert.NotEqual("m",migrated.GetProperty("controls").GetProperty("map").GetString());
            var conflict = Reply(oldSession,new { version=2, command="bind", item="map", key="m", sequence=1,
                session=migrated.GetProperty("session").GetString() });
            Assert.Equal("key-conflict",conflict.GetProperty("controlsNotice").GetString());


            JsonElement Reply(DeepwellSession target, object request) =>
                JsonSerializer.SerializeToElement(target.Handle(JsonSerializer.SerializeToElement(request)),options);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void AJumpTapThatArrivesBetweenTicksSurvivesRelease()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var clock = new ManualClock();
            var session = new DeepwellSession(directory, clock);
            var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            var menu = Reply(new { version = 1, command = "open" });
            string token = menu.GetProperty("session").GetString()!;
            var start = Reply(new { version = 1, session = token, sequence = 1, command = "new" });
            Assert.Equal(-1, start.GetProperty("run").GetProperty("y").GetInt32());
            clock.Now += TimeSpan.FromMilliseconds(25).Ticks;
            var tapped = Reply(new { version = 1, session = token, sequence = 2, command = "tick", jump = true });
            Assert.Equal(-1, tapped.GetProperty("run").GetProperty("y").GetInt32());
            clock.Now += TimeSpan.FromMilliseconds(25).Ticks;
            var released = Reply(new { version = 1, session = token, sequence = 3, command = "tick", jump = false });
            Assert.Equal(-2, released.GetProperty("run").GetProperty("y").GetInt32());

            JsonElement Reply(object request) => JsonSerializer.SerializeToElement(session.Handle(
                JsonSerializer.SerializeToElement(request)), json);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true); }
    }

[Fact]
    public void ReplacementOreCannotBeSoldAtAProfitThroughAnyIndustrialRecipe()
    {
        var replacement = new Dictionary<string,int>(DeepwellIndustrial.Insurance);
        foreach (var recipe in DeepwellMap.Recipes)
            replacement[recipe.Output] = replacement[recipe.Input] * recipe.Quantity;
        foreach (var recipe in DeepwellMap.Orders.Where(order => DeepwellMap.IsProcessed(order.Id)))
            replacement[recipe.Id] = recipe.Cost.Sum(part => replacement[part.Item] * part.Count);
        foreach (var item in replacement)
            Assert.True(DeepwellMap.Materials.Single(material => material.Id == item.Key).Price <= item.Value,
                $"{item.Key} can be financed solely by purchased raw stock and sold for a profit.");
    }

    [Fact]
    public void IndustrialExpeditionConnectsTheWorksAndOilDepotWithFiniteFuelAndAResumableLift()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var save = DeepwellSave.New();
            save.X = 20; save.Y = 110; save.MaxDepth = 112;
            save.Credits = 350; save.Pick = 2; save.PackLevel = 3; save.Winch = 3; save.StorageLevel = 3;
            save.Discovery = true; save.Furnace = true;
            save.Solar[0] = save.Solar[1] = save.Solar[2] = true;
            save.Progress = new(true,true,true);
            save.Expedition = new() { Walked = true, UsedWinch = true, Powered = true, WoundWire = true, BuiltCell = true,
                Drill = true, Equipped = true, Energy = 520, Battery = 2, HeartBound = true, Efficiency = 2,
                Speed = 2, Range = 2, Relic = true, Calibrated = true, Visited = 3, Restored = 3 };
            save.Warehouse["copperBar"] = 12; save.Warehouse["ironBar"] = 12;
            save.Warehouse["wire"] = 8; save.Warehouse["cell"] = 2;
            save.Pack["basalt"] = 6;
            save.Removed.UnionWith([DeepwellMap.Cell(16,52),DeepwellMap.Cell(21,111)]);
            ClearOldRoute(15,3,52);
            ClearOldRoute(16,52,83);
            ClearOldRoute(20,83,110);
            save.AutoRope = true;
            var mine = new DeepwellMine(save);
            var oldStore = new DeepwellStore(directory);
            oldStore.Write(save with {Version = 4,Industry = null});
            save = Assert.IsType<DeepwellSave>(oldStore.Load().Save);
            mine = new DeepwellMine(save);
            Assert.True(save.IsValid());
            Assert.False(mine.IndustryRevealed("separator"));
            Assert.False(mine.IndustryRevealed("generator"));
            Assert.Equal("find-works",mine.Goal);

            DownTo(121);
            for (int x = 19; x >= 17; x--) MineCell(x,121);
            Climb(122);
            for (int x = 19; x >= 17; x--) MineCell(x,122);
            Climb(123);
            for (int x = 19; x >= 18; x--) MineCell(x,123);
            Assert.True(mine.Industry.FoundQuartz);
            Assert.Equal(8,save.Pack["quartz"]);
            Climb(124);
            for (int x = 21; x <= 24; x++) MineCell(x,124);
            Climb(125);
            for (int x = 21; x <= 22; x++) MineCell(x,125);
            Assert.Equal(6,save.Pack["nickelOre"]);
            Climb(130);
            Assert.True(mine.Industry.FoundWorks);
            Walk(mine,23);
            mine.Apply("plant-build","separator");
            Assert.True(mine.Industry.Has("separator"));
            mine.Apply("plant-load","separator",amount:8,part:"quartz");
            for (int i=0;i<3;i++) mine.Apply("plant-queue","separator",part:"quartz");
            mine.Apply("plant-queue","separator",part:"quartz");
            Assert.Equal("queue-full",mine.Notice.Code);
            mine.Apply("plant-cancel","separator",slot:2,part:"quartz");
            Assert.Equal(8,mine.Industry.Machines["separator"].Input["quartz"]);
            mine.Apply("plant-queue","separator",part:"quartz");
            Repeat(mine,default,603);
            Assert.Equal(3,save.Warehouse["insulator"]);
            mine.Apply("plant-queue","separator",part:"quartz");
            Repeat(mine,default,203);
            Assert.Equal(4,save.Warehouse["insulator"]);
            Assert.DoesNotContain("quartz",mine.Industry.Machines["separator"].Input);
            mine.Apply("rescue-surface");
            Walk(mine,DeepwellMap.FurnaceX);
            mine.Apply("plant-build","industrialFurnace");
            mine.Apply("plant-load","industrialFurnace",amount:6,part:"nickel");
            for (int i=0;i<3;i++) mine.Apply("plant-queue","industrialFurnace",part:"nickel");
            Repeat(mine,default,843);
            Assert.Equal(3,save.Warehouse["nickelBar"]);

            Walk(mine,DeepwellMap.WorkshopX);
            for (int i=0;i<3;i++) mine.Apply("workshop","alloyPlate");
            for (int i=0;i<4;i++) mine.Apply("workshop","insulatedCable");
            Assert.Equal(3,save.Warehouse["alloyPlate"]);
            Assert.Equal(4,save.Warehouse["insulatedCable"]);
            Walk(mine,DeepwellMap.SolarX[2]);
            mine.Apply("solar",slot:2);
            Assert.Equal(6,mine.Power);
            Walk(mine,15); Climb(52); Walk(mine,16); Climb(83); Walk(mine,20); Climb(130); Walk(mine,28);
            int rope = mine.RopeCapacity;
            mine.Apply("plant-build","works");
            Assert.True(mine.Industry.Has("works"));
            Assert.Equal(rope+48,mine.RopeCapacity);
            Assert.False(mine.IndustryRevealed("refinery"));
            Walk(mine,20);
            Climb(175);
            Walk(mine,9);
            mine.Apply("repair",slot:2);
            Assert.True(mine.Expedition.HasRestored(2));
            Assert.Equal(rope+80,mine.RopeCapacity);
            MineCell(9,176); MineCell(9,177);
            Walk(mine,10);
            MineCell(10,176); MineCell(10,177);
            Assert.Equal(4,save.Pack["crudeOil"]);

            Walk(mine,12);
            mine.Apply("plant-build","refinery");
            mine.Apply("plant-load","refinery",amount:4,part:"fuel");
            mine.Apply("plant-queue","refinery",part:"fuel");
            Repeat(mine,default,280);
            Assert.True(mine.Industry.Refined);
            Assert.Equal(1,save.Warehouse["fuelCanister"]);
            Assert.Equal(0,mine.GeneratedPower);
            Walk(mine,16);
            mine.Apply("plant-build","generator");
            mine.Apply("fuel-load","generator",amount:6);
            Assert.Equal(1,mine.Industry.Fuel);
            Walk(mine,5);
            mine.Apply("plant-build","pump");
            mine.Apply("plant-toggle","pump");
            Walk(mine,12);
            mine.Apply("plant-queue","refinery",part:"fuel");
            Repeat(mine,default,182);
            Assert.True(mine.Industry.Generated);
            Assert.True(mine.Industry.FuelTicks < DeepwellIndustrial.FuelDuration);
            Assert.True(mine.Industry.PumpReserve < DeepwellIndustrial.PumpReserve);
            Assert.True(mine.Industry.PumpOutput > 0);
            Assert.True(save.IsValid());

            ClearFixedShaft(save,0,175);
            save.X = DeepwellIndustrial.ShaftX;
            Assert.Contains("surface",mine.ReachableLiftStops);
            mine.Apply("ride","surface");
            Assert.NotNull(mine.Industry.Ride);
            Repeat(mine,default,4);
            var mid = (save.X,save.Y);
            var store = new DeepwellStore(directory);
            store.Write(save);
            var continued = Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(mid,(continued.X,continued.Y));
            var resumed = new DeepwellMine(continued);
            Repeat(resumed,default,180);
            Assert.Null(resumed.Industry.Ride);
            Assert.Equal((DeepwellIndustrial.ShaftX,-1),(continued.X,continued.Y));
            Assert.True(resumed.Industry.Rode);
            Assert.True(continued.IsValid());

            void ClearOldRoute(int x,int first,int last)
            {
                for (int y=first;y<=last;y++)
                {
                    int cell = DeepwellMap.Cell(x,y);
                    if (DeepwellMap.Tile(x,y) != '.') save.Removed.Add(cell);
                    save.Ropes.Add(cell);
                }
            }
            void Climb(int y)
            {
                for(int i=0;i<600 && save.Y!=y;i++)
                    mine.Tick(new(0,Math.Sign(y-save.Y),false,false));
                Assert.Equal(y,save.Y);
            }
            void DownTo(int y)
            {
                for(int i=0;i<600 && save.Y<y;i++) mine.Tick(new(0,1,false,true));
                Assert.Equal(y,save.Y);
            }
            void MineCell(int x,int y)
            {
                for (int i=0;i<120 && mine.Tile(x,y) != '.';i++)
                    mine.Tick(new(0,0,false,true,x,y));
                Assert.Equal('.',mine.Tile(x,y));
            }
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory,recursive:true); }
    }

    [Fact]
    public void IndustrialUpgradeRetainsTheAlreadyReservedLegacyBatchAndNeverSkipsLiftsAcrossRock()
    {
        var save = DeepwellSave.New();
        save.X = DeepwellMap.FurnaceX;
        save.Furnace = true; save.Credits = 100;
        save.Expedition = new() { Calibrated = true, Drill = true, Relic = true, Energy = 240, Visited = 3, Restored = 3 };
        save.Removed.Add(DeepwellMap.Cell(21,111));
        save.Industry = new() { FoundNickel = true };
        save.Warehouse["ironBar"] = 2; save.Warehouse["copperBar"] = 1;
        save.Job = new("copper",18);
        var mine = new DeepwellMine(save);
        mine.Apply("plant-build","industrialFurnace");
        Assert.Null(save.Job);
        Assert.Equal(18,mine.Industry.Machines["industrialFurnace"].Job?.Remaining);
        Assert.Empty(mine.Industry.Machines["industrialFurnace"].Input);
        Repeat(mine,default,30);
        Assert.Equal(18,mine.Industry.Machines["industrialFurnace"].Job?.Remaining);
        save.Solar[0] = save.Solar[1] = true;
        Repeat(mine,default,30);
        Assert.Equal(1,save.Warehouse["copperBar"]);
        Assert.Null(mine.Industry.Machines["industrialFurnace"].Job);
        mine.Industry.Installed.Add("works");
        Walk(mine,13);
        mine.Apply("ride","works");
        Assert.Equal("lift-unlinked",mine.Notice.Code);
        Assert.Null(mine.Industry.Ride);
    }

[Fact]
    public void IndustrialOutputWaitsAtCapacityThroughPauseAndContinue()
    {
        string directory = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var seed = DeepwellSave.New();
            seed.X = 9; seed.Y = 175; seed.MaxDepth = 176;
            seed.Expedition = new() { Drill = true, Energy = 240, Relic = true, Calibrated = true, Visited = 7, Restored = 7 };
            seed.Removed.Add(DeepwellMap.Cell(21,111));
            seed.Progress = new(true,true,true);
            seed.Solar[0] = seed.Solar[1] = true;
            seed.Warehouse["copperBar"] = 12;
            seed.Industry = new()
            {
                FoundOil = true, Installed = ["works","refinery"],
                Machines = new() { ["refinery"] = new(true,new() { ["crudeOil"] = 2 },["fuel"],new("fuel",1)) }
            };
            var store = new DeepwellStore(directory);
            store.Write(seed);
            Assert.True(seed.IsValid());
            var clock = new ManualClock();
            var session = new DeepwellSession(directory,clock);
            var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            var token = Reply(new {version=1,command="open"}).GetProperty("session").GetString();
            Reply(new {version=1,session=token,sequence=1,command="continue"});
            clock.Now += TimeSpan.FromMilliseconds(200).Ticks;
            var blocked = Reply(new {version=1,session=token,sequence=2,command="tick"});
            Assert.Equal("output-full",blocked.GetProperty("run").GetProperty("industry").GetProperty("plantStatus").GetProperty("refinery").GetString());
            Reply(new {version=1,session=token,sequence=3,command="tick",paused=true});
            var held = Assert.IsType<DeepwellSave>(store.ReadSlot(1).File!.Save);
            Assert.Equal(1,held.Industry!.Machines["refinery"].Job?.Remaining);
            Assert.Equal(2,held.Industry.Machines["refinery"].Input["crudeOil"]);
            Reply(new {version=1,session=token,sequence=4,command="withdraw",item="copperBar"});
            clock.Now += TimeSpan.FromMinutes(15).Ticks;
            Reply(new {version=1,session=token,sequence=5,command="tick",paused=true});
            Assert.DoesNotContain("fuelCanister",store.ReadSlot(1).File!.Save!.Warehouse);
            clock.Now += TimeSpan.FromMilliseconds(50).Ticks;
            Reply(new {version=1,session=token,sequence=6,command="tick"});
            Reply(new {version=1,session=token,sequence=7,command="save"});
            var after = Assert.IsType<DeepwellSave>(store.ReadSlot(1).File!.Save);
            Assert.Equal(1,after.Warehouse["fuelCanister"]);
            Assert.Equal(11,after.Warehouse["copperBar"]);
            Assert.Null(after.Industry!.Machines["refinery"].Job);
            Assert.Single(after.Industry.Machines["refinery"].Queue);
            Assert.Equal(2,after.Industry.Machines["refinery"].Input["crudeOil"]);

            JsonElement Reply(object request) => JsonSerializer.SerializeToElement(session.Handle(
                JsonSerializer.SerializeToElement(request)),json);
        }
        finally { if (Directory.Exists(directory)) Directory.Delete(directory,recursive:true); }
    }

[Fact]
    public void FreshProfileFundsItsFirstWorkshopFromExcavationWithoutSellingPinnedCopper()
    {
        var save = DeepwellSave.New();
        var mine = new DeepwellMine(save);
        Assert.False(mine.WorkshopUnlocked);
        Assert.False(mine.SolarUnlocked);
        Walk(mine,16);
        Walk(mine,15);
        Climb(2);
        mine.Apply("rope");
        DigDownTo(12);
        Assert.Equal(10,mine.PackCount);
        Climb(-1);
        Walk(mine,DeepwellMap.ShopX);
        mine.Apply("sell-all");
        mine.Apply("buy","pick");
        Assert.Equal(20,save.Credits);
        Assert.True(mine.SolarUnlocked);
        Walk(mine,15);
        Climb(12);
        DigDownTo(15);
        Climb(-1);
        Walk(mine,DeepwellMap.ShopX);
        mine.Apply("sell-all");

        var oreFaces = Enumerable.Range(2,14).SelectMany(y=>new[]{(X:14,Y:y),(X:16,Y:y)})
            .Where(cell=>cell.Y != 5 && mine.Tile(cell.X,cell.Y) != '.')
            .OrderByDescending(cell=>DeepwellMap.Material(mine.Tile(cell.X,cell.Y))?.Price)
            .ToArray();
        for (int trip=0;save.Credits<114 && trip<4;trip++)
        {
            Walk(mine,15);
            foreach (var face in oreFaces.Where(cell=>mine.Tile(cell.X,cell.Y) != '.').Take(10).ToArray())
            {
                Climb(face.Y);
                MineFace(face.X,face.Y);
            }
            Climb(-1);
            Walk(mine,DeepwellMap.ShopX);
            mine.Apply("sell-all");
        }
        Assert.True(save.Credits>=114);
        mine.Apply("buy","solar",0);
        mine.Apply("buy","furnace");
        mine.Apply("buy","solar",1);
        Assert.Equal(6,mine.Power);
        Walk(mine,15);
        Climb(5);
        MineFace(14,5);
        MineFace(16,5);
        Climb(-1);
        Walk(mine,DeepwellMap.ShopX);
        Assert.Equal("load",mine.Goal);
        mine.Apply("sell-all");
        Assert.Equal(2,save.Pack["copper"]);
        Walk(mine,DeepwellMap.FurnaceX);
        mine.Apply("smelt","copper");
        Repeat(mine,default,110);
        Assert.Equal(1,save.Warehouse["copperBar"]);
        Assert.False(mine.WorkshopUnlocked);
        Walk(mine,DeepwellMap.ShopX);
        mine.Apply("sell-stock","copperBar");
        Assert.True(mine.WorkshopUnlocked);
        Assert.True(save.IsValid());

        void Climb(int y)
        {
            for (int step=0;step<95 && save.Y!=y;step++) mine.Tick(new(0,Math.Sign(y-save.Y),false,false));
            Assert.Equal(y,save.Y);
        }
        void DigDownTo(int y)
        {
            for (int step=0;step<310 && save.Y!=y;step++) mine.Tick(new(0,1,false,true));
            Assert.Equal(y,save.Y);
        }
        void MineFace(int x,int y)
        {
            for (int step=0;step<55 && mine.Tile(x,y)!='.';step++) mine.Tick(new(0,0,false,true,x,y));
            Assert.Equal('.',mine.Tile(x,y));
        }
    }

[Fact]
    public void ConnectedRefineryFeedBurnsOnlyOneCanisterAndOnlyWhileUnderLoad()
    {
        var save = DeepwellSave.New();
        save.X = 16; save.Y = 175; save.MaxDepth = 176;
        save.Expedition = new() { Drill = true, Energy = 240, Relic = true, Calibrated = true, Visited = 7, Restored = 7 };
        save.Removed.Add(DeepwellMap.Cell(21,111));
        save.Warehouse["fuelCanister"] = 2;
        save.Industry = new()
        {
            Installed = ["works","refinery","generator","pump"],
            Machines = new() {["refinery"] = DeepwellMachine.New()}
        };
        var mine = new DeepwellMine(save);
        mine.Apply("fuel-feed","generator");
        Repeat(mine,default,10);
        Assert.Equal(2,save.Warehouse["fuelCanister"]);
        Assert.Equal(0,mine.GeneratedPower);
        Walk(mine,5);
        mine.Apply("plant-toggle","pump");
        mine.Tick(default);
        Assert.Equal(18,mine.GeneratedPower);
        Assert.Equal(1,save.Warehouse["fuelCanister"]);
        Assert.Equal(DeepwellIndustrial.FuelDuration-1,mine.Industry.FuelTicks);
        Repeat(mine,default,10);
        Assert.Equal(1,save.Warehouse["fuelCanister"]);
        mine.Apply("plant-toggle","pump");
        int remaining = mine.Industry.FuelTicks;
        Repeat(mine,default,10);
        Assert.Equal(remaining,mine.Industry.FuelTicks);
        Assert.True(save.IsValid());
    }

[Fact]
    public void V5EmptyTankCanReachFocusLabSolarFinaleAndPostgame()
    {
        string directory = Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            var store = new DeepwellStore(directory);
            var save = DeepwellSave.New() with { Version = 5, Depths = null };
            save.X = 9; save.Y = 175; save.MaxDepth = 195;
            save.Furnace = true; save.Discovery = true; save.Winch = 3; save.PackLevel = 5; save.StorageLevel = 5;
            save.AutoRope = true; save.Solar[0] = save.Solar[1] = true;
            save.Progress = new(true,true,true);
            save.Expedition = new() { Walked=true, UsedWinch=true, Powered=true,WoundWire=true,BuiltCell=true,
                Drill=true,Equipped=true,HeartBound=true,Energy=520,Battery=2,Efficiency=2,Speed=2,Range=2,
                Relic=true,Calibrated=true,Visited=7,Restored=7 };
            save.Industry = new() { FoundWorks=true,FoundQuartz=true,FoundNickel=true,WorkedAlloy=true,WorkedCable=true,
                Installed=["works","generator","separator","industrialFurnace"],
                Machines=new() { ["separator"]=DeepwellMachine.New(),["industrialFurnace"]=DeepwellMachine.New() }};
            save.Warehouse["alloyPlate"] = 6; save.Warehouse["insulatedCable"] = 4;
            save.Warehouse["insulator"] = 5; save.Warehouse["cell"] = 3;
            save.Removed.UnionWith([DeepwellMap.Cell(16,52),DeepwellMap.Cell(21,111)]);
            OldRoute(15,3,52); OldRoute(16,52,83); OldRoute(20,83,194);
            Assert.True(save.IsValid());
            store.Write(save);
            save = Assert.IsType<DeepwellSave>(store.Load().Save);
            var mine = new DeepwellMine(save);
            Assert.True(mine.Depths.Migrated);
            Assert.Equal("focus",mine.PendingUnlock);
            Assert.DoesNotContain("furnace",mine.UnseenUnlocks);
            Assert.Empty(save.Pack);
            Assert.DoesNotContain("violet",save.Warehouse);
            Assert.False(mine.Industry.Generated);
            Assert.Equal(0,mine.Industry.Fuel);
            Assert.Equal("focus-ii",mine.Goal);

            Walk(mine,20); Climb(194);
            Assert.Equal('#',mine.Tile(20,195));
            mine.Tick(new(0,1,false,true,20,195));
            Assert.Equal("focus-required",mine.Notice.Code);
            Climb(175); Walk(mine,9);
            var stats = (mine.Expedition.Reach,mine.Expedition.Capacity,mine.Expedition.Drain,mine.Expedition.Work);
            int rope = mine.RopeCapacity;
            mine.Apply("workshop","focusII");
            Assert.True(mine.Depths.Focus);
            Assert.Equal(rope+48,mine.RopeCapacity);
            Assert.Equal(stats,(mine.Expedition.Reach,mine.Expedition.Capacity,mine.Expedition.Drain,mine.Expedition.Work));
            Assert.Equal(4,save.Warehouse["alloyPlate"]);
            mine.Apply("workshop","focusII");
            Assert.Equal(4,save.Warehouse["alloyPlate"]);
            store.Write(save);
            save = Assert.IsType<DeepwellSave>(store.Load().Save);
            mine = new DeepwellMine(save);
            Assert.True(mine.Depths.Focus);

            Walk(mine,20); Down(201);
            foreach (int y in new[]{201,202})
            {
                Climb(y);
                foreach (int x in new[]{19,18,21,22}) Dig(x,y);
            }
            Assert.Equal(8,save.Pack["deepCrystal"]);
            Assert.True(mine.KnowsRecipe("crystal"));
            Climb(130); Walk(mine,23);
            mine.Apply("plant-load","separator",amount:8,part:"crystal");
            for(int i=0;i<3;i++) mine.Apply("plant-queue","separator",part:"crystal");
            Repeat(mine,default,820);
            mine.Apply("plant-queue","separator",part:"crystal");
            Repeat(mine,default,250);
            Assert.Equal(4,save.Warehouse["refinedCrystal"]);
            Assert.Equal(4,mine.Depths.CrystalBatches);

            Walk(mine,20); Climb(231); Walk(mine,10);
            Assert.Equal('#',mine.Tile(20,240));
            mine.Apply("repair",slot:3);
            Assert.True(mine.LabRestored);
            Assert.Equal(rope+88,mine.RopeCapacity);
            Assert.Equal(2,save.Warehouse["refinedCrystal"]);
            Assert.Contains(mine.UnlockedLiftStops,stop=>stop.Id == "lab");
            Walk(mine,20);
            Down(252);
            foreach (int x in new[]{19,18,21,22}) Dig(x,252);
            Assert.True(mine.Depths.FoundThermal);
            Assert.Equal(4,save.Pack["thermalOre"]);
            Climb(267); Walk(mine,17);
            save.Pack["stone"] = DeepwellMap.Capacity(save.PackLevel)-mine.PackCount;
            Dig(16,267);
            Assert.True(mine.Depths.Lens);
            Assert.Equal(DeepwellMap.Capacity(save.PackLevel),mine.PackCount);
            Assert.DoesNotContain("thermalLens",save.Pack);
            Walk(mine,20); Climb(231); Walk(mine,10);
            for(int i=0;i<2;i++) mine.Apply("workshop","thermalCeramic");
            Assert.Equal(2,save.Warehouse["thermalCeramic"]);

            Walk(mine,20); Climb(284); Walk(mine,27);
            mine.Apply("core-start");
            Assert.Equal("need-modules",mine.Notice.Code);
            foreach(var module in DeepwellFinale.Modules) mine.Apply("core-module",module.Id);
            Assert.Equal(7,mine.Depths.Modules);
            Assert.True(mine.Depths.Lens);
            Assert.DoesNotContain("refinedCrystal",save.Warehouse);
            mine.Apply("core-start");
            Repeat(mine,default,20);
            Assert.Equal(20,mine.Depths.ActivationTicks);
            save.Solar[1] = false;
            Repeat(mine,default,40);
            Assert.Equal(20,mine.Depths.ActivationTicks);
            Assert.False(mine.Depths.Activated);
            store.Write(save);
            save = Assert.IsType<DeepwellSave>(store.Load().Save);
            mine = new DeepwellMine(save);
            Assert.Equal(20,mine.Depths.ActivationTicks);
            save.Solar[1] = true;
            Repeat(mine,default,40);
            Assert.True(mine.Depths.Activated);
            Assert.Equal(24,mine.GeothermalPower);
            Assert.Equal("complete",mine.Goal);
            mine.Apply("finale-seen");
            mine.Apply("core-start");
            Assert.True(mine.Depths.FinaleSeen);
            Assert.Equal(DeepwellFinale.Duration,mine.Depths.ActivationTicks);
            Assert.Equal(0,mine.Industry.FuelTicks);
            save.Pack.Remove("stone");
            Dig(27,285);
            Assert.True(mine.Depths.Activated);
            mine.Apply("rescue");
            Assert.Equal(231,save.Y);
            Assert.True(mine.Depths.Lens);
            Assert.True(save.IsValid());

            void OldRoute(int x,int first,int last)
            {
                for(int y=first;y<=last;y++)
                {
                    int cell = DeepwellMap.Cell(x,y);
                    if (DeepwellMap.Tile(x,y)!='.') save.Removed.Add(cell);
                    save.Ropes.Add(cell);
                }
            }
            void Climb(int y)
            {
                for(int tick=0;tick<1200 && save.Y!=y;tick++) mine.Tick(new(0,Math.Sign(y-save.Y),false,false));
                Assert.Equal(y,save.Y);
            }
            void Down(int y)
            {
                for(int tick=0;tick<600 && save.Y<y;tick++) mine.Tick(new(0,1,false,true));
                Assert.Equal(y,save.Y);
            }
            void Dig(int x,int y)
            {
                for(int tick=0;tick<160 && mine.Tile(x,y)!='.';tick++) mine.Tick(new(0,0,false,true,x,y));
                Assert.Equal('.',mine.Tile(x,y));
            }
        }
        finally { if(Directory.Exists(directory)) Directory.Delete(directory,recursive:true); }
    }

    [Fact]
    public void RopeModeUsesAuthoritativeAimAndPreservesAutoFeedAndOldKeyBindings()
    {
        string directory = Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            Directory.CreateDirectory(directory);
            var old = new Dictionary<string,string> {["left"]="a",["right"]="d",["up"]="w",["down"]="s",["jump"]="space",
                ["dig"]="e",["winch"]="t",["interact"]="f",["tool"]="l",["journal"]="j",["pause"]="escape"};
            File.WriteAllText(Path.Combine(directory,"deepwell-controls.json"),JsonSerializer.Serialize(old));
            var menu = JsonSerializer.SerializeToElement(new DeepwellSession(directory).Handle(
                JsonSerializer.SerializeToElement(new {version=1,command="open"})),new JsonSerializerOptions(JsonSerializerDefaults.Web));
            var bindings = menu.GetProperty("controls");
            Assert.Equal("t",bindings.GetProperty("winch").GetString());
            Assert.NotEqual("t",bindings.GetProperty("ropeMode").GetString());
            Assert.Equal("a",bindings.GetProperty("left").GetString());

            var save = DeepwellSave.New();
            save.X = 15; save.Y = 2; save.MaxDepth = 3; save.AutoRope = true;
            save.Removed.Add(DeepwellMap.Cell(15,3));
            var mine = new DeepwellMine(save);
            int rope = save.Ropes.Count;
            mine.Apply("rope-mode");
            Assert.True(mine.RopeMode);
            mine.Tick(new(0,0,false,true,15,3));
            Assert.Equal(rope,save.Ropes.Count);
            Assert.Null(mine.RopeAim!.PlaceError);
            mine.Apply("rope-place",targetX:15,targetY:3);
            Assert.Equal(rope+1,save.Ropes.Count);
            mine.Apply("rope-place",targetX:15,targetY:3);
            Assert.Equal("rope-present",mine.Notice.Code);
            Assert.Equal(rope+1,save.Ropes.Count);
            mine.Apply("rope-remove",targetX:15,targetY:1);
            Assert.Equal("rope-anchor",mine.Notice.Code);
            mine.Apply("rope-remove",targetX:15,targetY:6);
            Assert.Equal("rope-reach",mine.Notice.Code);
            mine.Apply("rope-place",targetX:16,targetY:2);
            Assert.Equal("rope-field",mine.Notice.Code);
            mine.Tick(new(0,1,false,false));
            for(int tick=0;tick<8 && save.Y!=3;tick++) mine.Tick(new(0,1,false,false));
            Assert.Equal(3,save.Y);
            mine.Apply("rope-remove",targetX:15,targetY:3);
            Assert.Equal("rope-in-use",mine.Notice.Code);
            for(int tick=0;tick<8 && save.Y!=2;tick++) mine.Tick(new(0,-1,false,false));
            mine.Apply("rope-remove",targetX:15,targetY:3);
            Assert.Equal(rope,save.Ropes.Count);
            Assert.True(mine.RopeEffect!.Removed);
            mine.Apply("rope-mode");
            Assert.False(mine.RopeMode);
            Assert.True(save.AutoRope);
            var store = new DeepwellStore(directory);
            store.Write(save);
            Assert.Equal(rope,store.Load().Save!.Ropes.Count);
            Assert.Equal(mine.TerrainRevision,store.Load().Save!.TerrainVersion);
            for(int x=0;save.Ropes.Count<mine.RopeCapacity;x++) save.Ropes.Add(DeepwellMap.Cell(x,-1));
            mine.Apply("rope-mode");
            mine.Apply("rope-place",targetX:15,targetY:3);
            Assert.Equal("rope-empty",mine.Notice.Code);
            Assert.Equal(mine.RopeCapacity,save.Ropes.Count);
        }
        finally { if(Directory.Exists(directory)) Directory.Delete(directory,recursive:true); }
    }

    [Fact]
    public void LargestLegacyExcavationFitsAndResumesSafelyAfterShaftMigration()
    {
        string directory = Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            var save = DeepwellSave.New() with { Version = 6, Qol = null };
            save.X = 0; save.Y = 1; save.MaxDepth = 288; save.Winch = 3;
            save.Furnace = true; save.Discovery = true;
            save.Expedition = new() { Drill=true,Relic=true,Calibrated=true,Visited=15,Restored=15 };
            save.Depths = new() { Focus=true,FoundCrystal=true,FoundThermal=true,Lens=true };
            save.Industry = new() { Installed=["works","generator","separator"],Machines=new(){["separator"]=DeepwellMachine.New()} };
            for(int y=1;y<DeepwellMap.Height;y++)
                for(int x=0;x<DeepwellMap.Width;x++)
                    if(DeepwellMap.Tile(x,y)!='.') save.Removed.Add(DeepwellMap.Cell(x,y));
            var path = new List<int>();
            for(int y=1;y<=285;y++)
                for(int step=0;step<32;step++) path.Add(DeepwellMap.Cell(y%2 == 1 ? step : 31-step,y));
            for(int y=284;y>=231;y--) path.Add(DeepwellMap.Cell(31,y));
            for(int x=30;x>=7;x--) path.Add(DeepwellMap.Cell(x,231));
            save.Industry = save.Industry with { Ride = new([..path],0) };
            int ropes = new DeepwellMine(save).RopeCapacity;
            save.Ropes.UnionWith(path.Where(cell=>!save.Ropes.Contains(cell)).Take(ropes-save.Ropes.Count).ToArray());
            Assert.True(save.IsValid());
            var store = new DeepwellStore(directory);
            store.Write(save);
            Assert.True(new FileInfo(Path.Combine(directory,"deepwell.json")).Length > 65536);
            var continued = Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(8,continued.Version);
            Assert.Null(continued.Industry!.Ride);
            Assert.Equal((save.X,save.Y),(continued.X,continued.Y));
            Assert.True(continued.IsValid());
            Assert.Equal(ropes,continued.Ropes.Count);
            Assert.Equal(save.Removed,continued.Removed);
        }
        finally { if(Directory.Exists(directory)) Directory.Delete(directory,recursive:true); }
    }

    [Fact]
    public void LaserPreviewAndMiningUseCircularReachAndRejectBlockedCorners()
    {
        var save = DeepwellSave.New();
        save.X = 15; save.Y = 3; save.MaxDepth = 4;
        save.Expedition = new() { Drill = true, Equipped = true, Energy = 240 };
        Open(15,3); Open(16,3); Open(15,4);
        save.Ropes.Add(DeepwellMap.Cell(15,3));
        var mine = new DeepwellMine(save);
        mine.Tick(new(0,0,false,false,16,4,true));
        Assert.Null(mine.ToolAim!.Error);
        save.Removed.Remove(DeepwellMap.Cell(16,3));
        mine.Tick(new(0,0,false,true,16,4));
        Assert.Null(mine.ToolAim!.Error);
        Assert.True(mine.Drilling);
        save.Removed.Remove(DeepwellMap.Cell(15,4));
        mine.Tick(new(0,0,false,true,16,4));
        Assert.Equal("out-of-reach",mine.ToolAim!.Error);
        Assert.False(mine.Drilling);
        Open(16,3);
        mine.Tick(new(0,0,false,true,16,4));
        Assert.True(mine.Drilling);
        Assert.Equal(16,mine.BeamX);
        Assert.Equal(4,mine.BeamY);
        mine.Tick(new(0,0,false,false,17,4,true));
        Assert.Equal("out-of-reach",mine.ToolAim!.Error);
        Open(16,4); Open(17,3);
        save.Expedition = save.Expedition with { Range = 1 };
        mine.Tick(new(0,0,false,false,17,4,true));
        Assert.Null(mine.ToolAim!.Error);
        save.Removed.Remove(DeepwellMap.Cell(16,4));
        mine.Tick(new(0,0,false,true,17,4));
        Assert.Equal("out-of-reach",mine.ToolAim!.Error);
        Open(16,4);
        mine.Apply("tool");
        mine.Tick(new(0,0,false,false,17,4,true));
        Assert.Equal("out-of-reach",mine.ToolAim!.Error);

        void Open(int x,int y)
        {
            if (DeepwellMap.Tile(x,y) != '.') save.Removed.Add(DeepwellMap.Cell(x,y));
        }
    }

    [Fact]
    public void FurnaceAndSolarUpgradesPreserveFastBatchesAndAtomicQueuedInputs()
    {
        var save = DeepwellSave.New();
        save.X = DeepwellMap.FurnaceX;
        save.Furnace = true;
        save.Credits = 300;
        save.Expedition = new() { Calibrated=true,Relic=true,Drill=true,Visited=2,Restored=2 };
        save.MaxDepth = 112;
        save.Removed.Add(DeepwellMap.Cell(DeepwellMap.RelicX,DeepwellMap.RelicY));
        save.Industry = new() { FoundNickel=true };
        save.Solar[0] = save.Solar[1] = save.Solar[2] = true;
        save.Pack["copper"] = 2;
        var mine = new DeepwellMine(save);
        mine.Apply("buy","furnaceSpeed");
        Assert.False(mine.Qol.FurnaceUpgrade);
        mine.Apply("furnace-load","copper",amount:1);
        Assert.Equal(1,mine.Qol.FurnaceInput["copper"]);
        mine.Apply("smelt","copper");
        Repeat(mine,default,110);
        Assert.Equal(1,save.Warehouse["copperBar"]);
        mine.Apply("buy","furnaceSpeed");
        mine.Apply("furnace-mode");
        save.Pack["iron"] = 2;
        mine.Apply("smelt","iron");
        Assert.Equal(80,save.Job!.Remaining);
        Repeat(mine,default,6);
        Assert.Equal(80,save.Job!.Remaining);
        Assert.Equal(2,mine.MissingPower["furnace"]);

        save.X = DeepwellMap.ShopX;
        mine.Apply("buy","solarUpgrade",slot:1);
        Assert.Equal(11,mine.Power);
        Assert.Equal(5,mine.PanelPower(1));
        save.X = DeepwellMap.FurnaceX;
        save.Warehouse["ironBar"] = 2;
        save.Pack["copper"] = 5;
        mine.Apply("furnace-load","copper",amount:1);
        mine.Apply("plant-build","industrialFurnace");
        var upgraded = mine.Industry.Machines["industrialFurnace"];
        Assert.True(upgraded.Job!.Fast);
        Assert.Equal(80,upgraded.Job.Remaining);
        Assert.Equal(1,upgraded.Input["copper"]);
        mine.Apply("plant-start","industrialFurnace",amount:3,part:"copper");
        Assert.Empty(upgraded.Queue);
        Assert.Equal(4,save.Pack["copper"]);
        mine.Apply("plant-start","industrialFurnace",amount:2,part:"copper");
        Assert.Equal(2,upgraded.Queue.Count);
        Assert.Equal(4,upgraded.Input["copper"]);
        Assert.Equal(1,save.Pack["copper"]);
        mine.Apply("plant-cancel","industrialFurnace",slot:1,part:"copper");
        mine.Apply("plant-unload","industrialFurnace",amount:12,part:"copper");
        Assert.Equal(2,upgraded.Input["copper"]);
        Assert.Equal(3,save.Pack["copper"]);
        Repeat(mine,default,135);
        Assert.Null(mine.Industry.Machines["industrialFurnace"].Job);
        Assert.Equal(1,save.Warehouse["copperBar"]);
        Assert.Equal(1,save.Warehouse["ironBar"]);
        Assert.Equal(123,save.Credits);
    }

    [Fact]
    public void DisconnectedDeepLandingsCanOperateLocallyAndResumeWithPower()
    {
        var save = DeepwellSave.New();
        save.X = DeepwellIndustrial.ShaftX; save.Y = 83; save.MaxDepth = 131;
        save.Expedition = new() { Calibrated=true, Relic=true, Drill=true, Visited=3, Restored=3 };
        save.Removed.Add(DeepwellMap.Cell(DeepwellMap.RelicX,DeepwellMap.RelicY));
        save.Industry = new() { Installed=["works"] };
        ClearFixedShaft(save,53,83);
        var mine = new DeepwellMine(save);
        Assert.Equal("lower",mine.NearbyLift);
        Assert.Equal(0,mine.LiftBlocks["upper"]);
        Assert.True(mine.LiftBlocks["surface"]>0);
        mine.Apply("ride","surface");
        Assert.Null(mine.Industry.Ride);
        mine.Apply("ride","upper");
        Assert.NotNull(mine.Industry.Ride);
        Repeat(mine,default,3);
        Assert.Equal(83,save.Y);
        Assert.Equal("power",mine.PlantStatus["lift"]);
        save.Solar[0] = true;
        Repeat(mine,default,3);
        Assert.Equal((2,74),(save.X,save.Y));
        Assert.True(save.IsValid());
        var resumed = new DeepwellMine(save);
        Repeat(resumed,default,8);
        Assert.Equal((2,53),(save.X,save.Y));
        Assert.True(resumed.Industry.Rode);
        Assert.Null(resumed.Industry.Ride);
        save.X = DeepwellMap.ShopX; save.Y = -1; save.Credits = 100;
        mine = new DeepwellMine(save);
        mine.Apply("buy","geoScanner");
        mine.Apply("shaft-guide");
        Assert.True(mine.Qol.Scanner);
        Assert.False(mine.Qol.ShaftGuide);
        Assert.Equal(5,save.Credits);
        Assert.True(save.IsValid());
    }

    [Fact]
    public void RelicHintsAreLocalAndBothDisappearAfterExtraction()
    {
        var save = DeepwellSave.New();
        var mine = new DeepwellMine(save);
        Assert.Empty(mine.RelicHints);
        save.X = 16; save.Y = 51; save.MaxDepth = 52;
        save.Pick = 2;
        save.Removed.Add(DeepwellMap.Cell(16,51));
        save.Ropes.Add(DeepwellMap.Cell(16,51));
        Assert.Equal("lanternHeartBlock",Assert.Single(mine.RelicHints).Id);
        Repeat(mine,new(0,0,false,true,16,52),35);
        Assert.True(save.Discovery);
        Assert.Empty(mine.RelicHints);
        save.X = 21; save.Y = 110; save.MaxDepth = 111;
        save.Expedition = new() { Drill=true,Equipped=true,Energy=240 };
        if (DeepwellMap.Tile(21,110) != '.') save.Removed.Add(DeepwellMap.Cell(21,110));
        save.Ropes.Add(DeepwellMap.Cell(21,110));
        Assert.Equal("surveyRelicBlock",Assert.Single(mine.RelicHints).Id);
        Repeat(mine,new(0,0,false,true,21,111),35);
        Assert.True(mine.Expedition.Relic);
        Assert.Empty(mine.RelicHints);
        Assert.DoesNotContain("survey",save.Pack);
    }

    [Fact]
    public void SlotAdoptionRetriesAnInterruptedWriteAndNeverResurrectsDeletedLegacy()
    {
        string root = Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            var store = new DeepwellStore(root);
            var old = DeepwellSave.New() with { Version = 7, Survey = null };
            old.Credits = 96; old.Furnace = true;
            old.Progress = new(true,true,true);
            old.Qol = old.Qol! with { FurnaceUpgrade = true, FastMode = true, SolarUpgrades = 1 };
            old.Solar[0] = true;
            old.Job = new("copper",30,true);
            old.Depths = old.Depths! with { ActiveTicks = 72400 };
            old.Pack["iron"] = 4; old.Removed.Add(DeepwellMap.Cell(18,4));
            Assert.True(old.IsValid());
            store.Write(old);
            string legacy = Path.Combine(root,"deepwell.json");
            byte[] original = File.ReadAllBytes(legacy);
            string slot = Path.Combine(root,"deepwell-slot-1.json");
            Directory.CreateDirectory(slot);
            store.AdoptLegacy();
            Directory.Delete(slot);
            Assert.Equal(original,File.ReadAllBytes(legacy));

            store.AdoptLegacy();
            var adopted = store.ReadSlot(1).File!;
            Assert.Equal(8,adopted.Save!.Version);
            Assert.Equal(96,adopted.Save.Credits);
            Assert.Equal(old.Job,adopted.Save.Job);
            Assert.Equal(old.Removed,adopted.Save.Removed);
            Assert.Equal(old.Pack,adopted.Save.Pack);
            Assert.Equal(72400,adopted.Save.Depths!.ActiveTicks);
            Assert.True(adopted.Save.Survey!.PartialProduction);
            store.WriteSlot(1,adopted with { Name = "Lantern run" });
            store.AdoptLegacy();
            Assert.Equal("Lantern run",store.ReadSlot(1).File!.Name);
            store.DeleteSlot(1,adopted,DateTimeOffset.UtcNow);
            store.AdoptLegacy();
            Assert.Equal(DeepwellLoadStatus.Empty,store.ReadSlot(1).Status);
            Assert.Equal(original,File.ReadAllBytes(legacy));
        }
        finally { if(Directory.Exists(root)) Directory.Delete(root,true); }
    }

    [Fact]
    public void VersionTwoCommandsKeepFiveSlotsIndependentAndIntroDoesNotAdvanceTime()
    {
        string root=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            var clock=new ManualClock();
            var active=new DeepwellSession(root,clock);
            var web=new JsonSerializerOptions(JsonSerializerDefaults.Web);
            string token=Reply(new{version=2,command="open"}).GetProperty("session").GetString()!;
            int sequence=0;
            var store=new DeepwellStore(root);
            for(int slot=1;slot<=5;slot++)
            {
                var started=Send("new",slot,$"Crew {slot}");
                Assert.Equal(slot,started.GetProperty("activeSlot").GetInt32());
                Assert.True(started.GetProperty("intro").GetBoolean());
                clock.Now+=TimeSpan.FromSeconds(2).Ticks;
                Send("tick");
                Assert.Equal(0,store.ReadSlot(slot).File!.Save!.Depths!.ActiveTicks);
                Send("intro-end");
                Send("slot-delete",slot,confirmed:true,expected:$"Crew {slot}");
                Assert.Equal(DeepwellLoadStatus.Valid,store.ReadSlot(slot).Status);
                if(slot==2) Send("mute");
                Send("menu");
            }
            Assert.Equal(5,store.SlotCards().Count(card=>card.Status=="valid"));
            Send("new",3,"Accidental replacement");
            Assert.Equal("Crew 3",store.ReadSlot(3).File!.Name);
            Send("slot-rename",1,"The Ridge");
            Assert.Equal("The Ridge",store.ReadSlot(1).File!.Name);
            var resumed=Send("continue",2);
            Assert.False(resumed.GetProperty("intro").GetBoolean());
            Assert.True(resumed.GetProperty("muted").GetBoolean());
            Assert.False(store.ReadSlot(1).File!.Save!.Muted);
            Send("menu");
            Send("slot-delete",3,confirmed:true,expected:"Crew 2");
            Assert.Equal(DeepwellLoadStatus.Valid,store.ReadSlot(3).Status);
            Send("slot-delete",3,confirmed:true,expected:"Crew 3");
            Assert.Equal(DeepwellLoadStatus.Empty,store.ReadSlot(3).Status);
            Assert.Equal("Crew 2",store.ReadSlot(2).File!.Name);
            Assert.All(new DeepwellStore(Path.Combine(root,"second")).SlotCards(),card=>Assert.Equal("empty",card.Status));
            JsonElement Send(string command,int? slot=null,string? name=null,bool confirmed=false,string? expected=null) =>
                Reply(new{version=2,session=token,sequence=++sequence,command,slot,name,confirmed,expected});
            JsonElement Reply(object message)=>JsonSerializer.SerializeToElement(active.Handle(JsonSerializer.SerializeToElement(message)),web);
        }
        finally { if(Directory.Exists(root)) Directory.Delete(root,true); }
    }

    [Fact]
    public void AtlasAndActiveProductionRoundTripWithoutSpoilersOrDuplicateOutputs()
    {
        string root=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            var save=DeepwellSave.New();
            save.X=DeepwellMap.FurnaceX;
            save.Furnace=true;save.Solar[0]=save.Solar[1]=true;
            save.Expedition = new(){Drill=true,Relic=true,Visited=3,Restored=3,Calibrated=true,Energy=240};
            save.MaxDepth=112;save.Removed.Add(DeepwellMap.Cell(DeepwellMap.RelicX,DeepwellMap.RelicY));
            var mine=new DeepwellMine(save);
            mine.Tick(default);
            mine.Apply("map-pin",part:"Surface shop",targetX:save.X,targetY:-1);
            Assert.Equal("Surface shop",mine.Pin!.Name);
            mine.Apply("map-pin",part:"Undiscovered",targetX:10,targetY:111);
            Assert.Equal("Surface shop",mine.Pin!.Name);
            Assert.False(save.Survey!.Contains(DeepwellMap.Cell(10,111)));
            save.Pack["copper"]=4;
            for(int i=0;i<2;i++){mine.Apply("smelt","copper");Repeat(mine,default,110);}
            Assert.Equal(2,save.Survey!.Totals["copperBar"]);
            save.Job=new("iron",1);save.Solar[0]=save.Solar[1]=false;
            Repeat(mine,default,4);
            Assert.Equal(5,mine.MissingPower["furnace"]);
            Assert.Equal(5,mine.GridDemand);
            Assert.False(save.Survey.Totals.ContainsKey("ironBar"));
            save.Warehouse["copperBar"]=12;
            save.Solar[0]=save.Solar[1]=true;
            mine.Tick(default);
            Assert.False(save.Survey.Totals.ContainsKey("ironBar"));
            save.Warehouse["copperBar"]=2;
            mine.Tick(default);
            Assert.Equal(1,save.Survey.Totals["ironBar"]);
            var store=new DeepwellStore(root);
            store.Write(save);
            var restored=Assert.IsType<DeepwellSave>(store.Load().Save);
            Assert.Equal(mine.Pin,restored.Survey!.Pin);
            Assert.Equal(3,restored.Survey.Recent.Count);
            Repeat(new DeepwellMine(restored),default,6001);
            Assert.Empty(restored.Survey.Recent);
            Assert.Equal(1,restored.Survey.Totals["ironBar"]);
        }
        finally { if(Directory.Exists(root)) Directory.Delete(root,true); }
    }

    private static void ClearFixedShaft(DeepwellSave save,int first,int last)
    {
        for (int y = Math.Max(1,first); y <= last; y++)
            if (DeepwellMap.Tile(DeepwellIndustrial.ShaftX,y) != '.')
                save.Removed.Add(DeepwellMap.Cell(DeepwellIndustrial.ShaftX,y));
    }

    private sealed class ManualClock : TimeProvider
    {
        public long Now { get; set; }
        public override long TimestampFrequency => TimeSpan.TicksPerSecond;
        public override long GetTimestamp() => Now;
    }

    private static void Walk(DeepwellMine mine, int x)
    {
        for (int tick = 0; mine.State.X != x && tick < 140; tick++)
            mine.Tick(new(Math.Sign(x - mine.State.X), 0, false, false));
        Assert.Equal(x, mine.State.X);
    }

    private static void Repeat(DeepwellMine mine, DeepwellInput input, int ticks)
    {
        for (int i = 0; i < ticks; i++) mine.Tick(input);
    }
}
