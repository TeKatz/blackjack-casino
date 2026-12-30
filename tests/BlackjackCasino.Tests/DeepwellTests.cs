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
            Assert.Equal(50, new DeepwellStore(first).Load().Save?.Credits);
            Assert.NotNull(Send(2, "continue"));
            Assert.NotNull(Send(3, "mute"));
            Assert.NotNull(Send(3, "mute"));
            Assert.True(new DeepwellStore(first).Load().Save?.Muted);
            Assert.NotNull(Send(4, "menu"));
            Assert.NotNull(Send(5, "new", true));
            Assert.Equal(0, new DeepwellStore(first).Load().Save?.Credits);
            Assert.False(File.Exists(Path.Combine(second, "deepwell.json")));

            File.WriteAllText(Path.Combine(first, "deepwell.json"), "{\"version\":2}");
            Assert.Equal(DeepwellLoadStatus.Invalid, new DeepwellStore(first).Load().Status);
            Assert.Equal("invalid", Open(new DeepwellSession(first)).GetProperty("status").GetString());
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
            Assert.Equal(4, save.Version);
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
            Assert.Equal(4, save.Version);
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
