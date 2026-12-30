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
        Repeat(mine, new(0, 1, false, false), 12);
        Assert.Equal(2, mine.State.Y);
        mine.Apply("rope");
        for (int i = 0; i < 10; i++)
        {
            var target = mine.State.Y + 1;
            Repeat(mine, new(0, 1, false, true, shaft, target), 25);
            Repeat(mine, new(0, 1, false, false), 3);
            Assert.Equal(target, mine.State.Y);
        }
        Assert.Equal(10, mine.PackCount);
        Assert.Contains("copper", mine.State.Pack.Keys);
        int next = mine.State.Y + 1;
        Repeat(mine, new(0, 1, false, true), 30);
        Assert.Equal("pack-full", mine.Notice.Code);
        Assert.NotEqual('.', mine.Tile(shaft, next));

        int cargoValue = DeepwellMap.Materials.Sum(item => item.Price * mine.State.Pack.GetValueOrDefault(item.Id));
        Repeat(mine, new(0, -1, false, false), 65);
        Assert.True(mine.AtStation);
        mine.Apply("sell-all");
        Assert.Equal(cargoValue, mine.State.Credits);
        mine.Apply("buy", "pick");
        Assert.Equal(1, mine.State.Pick);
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
            save.Pack[ore] = 3;
            var mine = new DeepwellMine(save);
            mine.Apply("unload");
            mine.Apply("buy", "solar", 0);
            mine.Apply("buy", "furnace");
            mine.Apply("smelt", ore);
            Assert.Equal(1, save.Warehouse[ore]);
            var recipe = DeepwellMap.Recipes.Single(recipe => recipe.Input == ore);
            Repeat(mine, default, recipe.Ticks * 2);
            Assert.Equal(recipe.Ticks, save.Job?.Remaining);
            mine.Apply("buy", "solar", 1);
            Repeat(mine, default, 12);
            Assert.Equal(recipe.Ticks - 12, save.Job?.Remaining);
            mine.Apply("solar", slot: 1);
            store.Write(save);
            var loaded = Assert.IsType<DeepwellSave>(store.Load().Save);
            var resumed = new DeepwellMine(loaded);
            Repeat(resumed, default, recipe.Ticks * 2);
            Assert.Equal(recipe.Ticks - 12, loaded.Job?.Remaining);
            resumed.Apply("solar", slot: 1);
            Repeat(resumed, default, recipe.Ticks * 2);
            Assert.Null(loaded.Job);
            Assert.Equal(1, loaded.Warehouse[ingot]);
            resumed.Apply("sell", ingot);
            int credits = 200 - DeepwellMap.SolarPrice * 2 - DeepwellMap.FurnacePrice + price;
            Assert.Equal(credits, loaded.Credits);
            resumed.Apply("sell", ingot);
            Assert.Equal(credits, loaded.Credits);
            Assert.Equal(1, loaded.Warehouse[ore]);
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
        for (int y = 0; y < 3; y++) save.Removed.Add(DeepwellMap.Cell(oldArrival, y));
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
        save.X = 12;
        save.Removed.Add(DeepwellMap.Cell(save.X, 0));
        save.Solar[0] = save.Solar[1] = true;
        save.Furnace = true;
        save.Job = new DeepwellJob("iron", 1);
        var mine = new DeepwellMine(save);

        mine.Tick(new(1, 1, true, true), stationOpen: true);
        Assert.True(mine.AtStation);
        Assert.Equal(12, save.X);
        Assert.Equal(1, save.Warehouse["ironBar"]);
        Repeat(mine, default, 4);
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

    private static void Repeat(DeepwellMine mine, DeepwellInput input, int ticks)
    {
        for (int i = 0; i < ticks; i++) mine.Tick(input);
    }
}
