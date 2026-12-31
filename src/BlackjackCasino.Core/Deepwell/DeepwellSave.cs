using System.Text.Json;

namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellJob(string Recipe, int Remaining, bool Fast = false);
public sealed record DeepwellSave
{
    public required int Version { get; init; }
    public required string Map { get; init; }
    public required int X { get; set; }
    public required int Y { get; set; }
    public required int MaxDepth { get; set; }
    public required int Credits { get; set; }
    public required int Pick { get; set; }
    public required int PackLevel { get; set; }
    public required int Winch { get; set; }
    public int StorageLevel { get; set; }
    public int TerrainVersion { get; set; }
    public required HashSet<int> Removed { get; init; }
    public required HashSet<int> Ropes { get; init; }
    public required Dictionary<string, int> Pack { get; init; }
    public required Dictionary<string, int> Warehouse { get; init; }
    public required bool?[] Solar { get; init; }
    public required bool Furnace { get; set; }
    public required DeepwellJob? Job { get; set; }
    public required bool Discovery { get; set; }
    public required bool AutoRope { get; set; }
    public required bool Muted { get; set; }
    public DeepwellProgress? Progress { get; set; }
    public DeepwellExpedition? Expedition { get; set; }
    public DeepwellIndustry? Industry { get; set; }
    public DeepwellDepths? Depths { get; set; }
    public DeepwellSurvey? Survey { get; set; }
    public DeepwellQol? Qol { get; set; }

    public static DeepwellSave New() => new()
    {
        Version = 8, Map = DeepwellMap.Id, X = DeepwellMap.SpawnX, Y = DeepwellMap.StartY,
        MaxDepth = 0, Credits = 0, Pick = 0, PackLevel = 0, Winch = 0,
        Removed = [], Ropes = [DeepwellMap.Cell(DeepwellMap.SpawnX, -1), DeepwellMap.Cell(DeepwellMap.SpawnX, 0),
            DeepwellMap.Cell(DeepwellMap.SpawnX, 1), DeepwellMap.Cell(DeepwellMap.SpawnX, 2)],
        Pack = [], Warehouse = [], Solar = new bool?[DeepwellMap.PanelSlots], Furnace = false,
        Job = null, Discovery = false, AutoRope = false, Muted = false, Progress = new(), Expedition = new(), Industry = new(), Depths = new(), Qol = new(), Survey = new()
    };

    internal DeepwellSave Copy() => this with
    {
        Removed = [.. Removed], Ropes = [.. Ropes], Pack = new(Pack),
        Warehouse = new(Warehouse), Solar = (bool?[])Solar.Clone(), Industry = Industry?.Copy(), Survey = Survey?.Copy(),
        Qol = Qol is null ? null : Qol with { FurnaceInput = new(Qol.FurnaceInput) }
    };

    public bool IsValid()
    {
        int height = Version < 3 ? DeepwellMap.OriginalHeight : Version < 5 ? DeepwellMap.PreviousHeight : Version == 5 ? DeepwellMap.IndustrialHeight : DeepwellMap.Height;
        if (Version is not (1 or 2 or 3 or 4 or 5 or 6 or 7 or 8) || Version >= 5 && Industry is null || Version >= 6 && Depths is null || Version >= 2 && Progress is null || Version >= 3 && Expedition is null || Map != DeepwellMap.Id || X is < 0 or >= DeepwellMap.Width
            || Y < DeepwellMap.Surface || Y >= height || MaxDepth < Math.Max(0, Y + 1)
            || MaxDepth > height || Credits is < 0 or > 100_000
            || Pick < 0 || Pick > DeepwellMap.PickPrices.Count || PackLevel < 0 || PackLevel > DeepwellMap.PackPrices.Count
            || Winch < 0 || Winch > DeepwellMap.RopePrices.Count || Removed is null || Ropes is null
            || Pack is null || Warehouse is null || Solar?.Length != DeepwellMap.PanelSlots
            || Version >= 7 && (Qol is null || !Qol.IsValid(this))
            || Version >= 8 && (Survey is null || !Survey.IsValid(this))
            || TerrainVersion < 0
            || StorageLevel < 0 || StorageLevel > DeepwellMap.StoragePrices.Count
            || !ValidStock(Pack, rawOnly: Version < 4) || !ValidStock(Warehouse, rawOnly: false)
            || Version < 5 && (PackLevel > 3 || StorageLevel > 3)
            || Version >= 5 && (PackLevel > 3 || StorageLevel > 3) && !Industry!.Has("works")
            || (PackLevel > 5 || StorageLevel > 5) && (Version < 6 || Expedition?.HasRestored(3) != true)
            || Pack.Values.Sum() > DeepwellMap.Capacity(PackLevel) || Ropes.Count > DeepwellMap.RopeCapacity(Winch) + (Version >= 3 ? Expedition!.RopeBonus : 0) + (Version >= 5 && Industry!.Has("works") ? 48 : 0) + (Version >= 6 && Depths!.Focus ? 48 : 0))
            return false;

        if (Removed.Any(cell => !Inside(cell, 0, height) || Read(cell) == '.'
            || Version >= 3 && DeepwellMap.Position(cell) is var position && DeepwellMap.IsProtected(position.X, position.Y)) ||
            Ropes.Any(cell => !Inside(cell, DeepwellMap.StartY, height) || !Air(cell)) ||
            !Ropes.Contains(DeepwellMap.Cell(DeepwellMap.SpawnX, DeepwellMap.StartY)) ||
            Y >= 0 && !Air(DeepwellMap.Cell(X, Y)) ||
            Discovery != Removed.Contains(DeepwellMap.Cell(16, 52)) || Version >= 3 && !Expedition!.IsValid(this)
            || Version >= 5 && (!Industry!.IsValid(this)
                || Expedition?.Calibrated != true && (MaxDepth > DeepwellMap.PreviousHeight
                    || Ropes.Any(cell => cell >= DeepwellMap.Cell(0,DeepwellMap.PreviousHeight))
                    || Removed.Any(cell => cell >= DeepwellMap.Cell(0,DeepwellMap.PreviousHeight))))
            || Version >= 6 && (!Depths!.IsValid(this) || !Depths.Focus && !Before(DeepwellMap.IndustrialHeight)
                || Expedition?.HasRestored(3) != true && !Before(DeepwellFinale.ThermalStart)))
            return false;

        if (Job is null) return true;
        var recipe = DeepwellMap.Recipes.FirstOrDefault(r => r.Id == Job.Recipe && r.Id is "copper" or "iron");
        return Furnace && recipe is not null && Job.Remaining > 0 && (!Job.Fast || Version >= 7 && Qol!.FurnaceUpgrade)
            && Job.Remaining <= DeepwellMine.ConfigureRecipe(recipe,Job.Fast).Ticks;

        bool Before(int boundary) => MaxDepth <= boundary
            && !Removed.Any(cell => cell >= DeepwellMap.Cell(0,boundary))
            && !Ropes.Any(cell => cell >= DeepwellMap.Cell(0,boundary));

        char Read(int cell)
        {
            var (x, y) = DeepwellMap.Position(cell);
            return Version < 4 ? DeepwellMap.LegacyTile(x, y) : DeepwellMap.Tile(x, y);
        }
        bool Air(int cell) => Removed.Contains(cell) || Read(cell) == '.'
            || Version >= 7 && Industry?.Has("works") == true && cell == DeepwellMap.Cell(DeepwellIndustrial.ShaftX,0);
    }

    private static bool Inside(int cell, int minimumY, int height) =>
        cell >= DeepwellMap.Cell(0, minimumY) && cell < DeepwellMap.Cell(0, height);

    private static bool ValidStock(Dictionary<string, int> stock, bool rawOnly) =>
        stock.Count <= DeepwellMap.Materials.Count && stock.All(item =>
            item.Value is > 0 and <= DeepwellMap.Width * DeepwellMap.Height &&
            DeepwellMap.Materials.Any(material => material.Id == item.Key && (!rawOnly || material.Hardness > 0)));
}

public enum DeepwellLoadStatus { Empty, Valid, Invalid, Unavailable }

public sealed partial class DeepwellStore(string directory)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    // 9,248 cells per grid or lift path. Even three full four-digit lists
    // plus bounded stock and queues fit in 192 KiB.
    private const int MaxBytes = 196_608;
    private readonly string profilePath = directory;
    private readonly string path = Path.Combine(directory, "deepwell.json");

    public (DeepwellLoadStatus Status, DeepwellSave? Save) Load()
    {
        try
        {
            using var stream = File.OpenRead(path);
            if (stream.Length is 0 or > MaxBytes) return (DeepwellLoadStatus.Invalid, null);
            var save = JsonSerializer.Deserialize<DeepwellSave>(stream, Json);
            if (save?.IsValid() != true) return (DeepwellLoadStatus.Invalid, null);
            return (DeepwellLoadStatus.Valid, Upgrade(save));
        }
        catch (FileNotFoundException) { return (DeepwellLoadStatus.Empty, null); }
        catch (DirectoryNotFoundException) { return (DeepwellLoadStatus.Empty, null); }
        catch (JsonException) { return (DeepwellLoadStatus.Invalid, null); }
        catch (IOException) { return (DeepwellLoadStatus.Unavailable, null); }
        catch (UnauthorizedAccessException) { return (DeepwellLoadStatus.Unavailable, null); }
    }

    internal static DeepwellSave Upgrade(DeepwellSave save)
    {
        if (save.Version < 7) save = Migrate(save);
        if (save.Version >= 8) return save;
        var upgraded = save with { Version = 8, Survey = new() { PartialProduction = true } };
        new DeepwellMine(upgraded).RecoverSurvey();
        return upgraded;
    }

    private static DeepwellSave Migrate(DeepwellSave save)
    {
        if (save.Version == 6)
            return save with { Version = 7, Qol = new(), Industry = save.Industry! with { Ride = null } };

        var progress = save.Version == 1 ? DeepwellProgress.FromLegacy(save) : save.Progress!;
        bool established = save.MaxDepth > 0 || progress.SoldRaw || save.Pick + save.PackLevel + save.Winch > 0;
        var expedition = save.Version >= 3 ? save.Expedition! : new DeepwellExpedition
        {
            Walked = established || save.X != DeepwellMap.SpawnX,
            UsedWinch = established,
            Powered = save.Solar.Count(panel => panel == true) >= 2 || save.Job is not null || progress.Produced
        };
        // Read the original economy before replacing rock cells. Stored rewards never disappear.
        var industry = save.Version == 5 ? save.Industry! : new DeepwellIndustry
        {
            LegacyOre = progress.SoldIngot || save.Removed.Any(cell => DeepwellProgress.ReadCell(cell) is 'u' or 'i')
                || DeepwellProgress.Stock(save,"copper") > 0 || DeepwellProgress.Stock(save,"iron") > 0
        };
        var migrated = save with { Version = 7, Progress = progress, Expedition = expedition, Industry = industry with { Ride = null }, Qol = new(),
            Depths = new() { Migrated = true } };
        bool IsSurfaceScar(int cell)
        {
            var (x, y) = DeepwellMap.Position(cell);
            return DeepwellMap.IsProtected(x, y);
        }
        migrated.Removed.RemoveWhere(cell =>
        {
            var (x, y) = DeepwellMap.Position(cell);
            return IsSurfaceScar(cell) || DeepwellMap.Tile(x, y) == '.';
        });
        migrated.Ropes.RemoveWhere(IsSurfaceScar);
        if (DeepwellMap.IsProtected(migrated.X, migrated.Y)) migrated.Y = DeepwellMap.StartY;
        int mask = new DeepwellMine(migrated).LegacyUnlockMask();
        migrated.Depths = migrated.Depths with { AnnouncedUnlocks = mask, SeenUnlocks = mask };
        return migrated;
    }

    internal Dictionary<string, string> ReadControls()
    {
        try
        {
            var file = Path.Combine(profilePath, "deepwell-controls.json");
            using var stream = File.OpenRead(file);
            if (stream.Length is > 0 and <= 2048)
            {
                var candidate = JsonSerializer.Deserialize<Dictionary<string, string>>(stream, Json);
                if (DeepwellControls.Normalize(candidate) is { } normalized) return normalized;
            }
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        catch (JsonException) { }
        return DeepwellControls.Defaults();
    }

    internal void WriteControls(Dictionary<string, string> controls) =>
        WriteFile(Path.Combine(profilePath, "deepwell-controls.json"), controls);

    public void Write(DeepwellSave save) => WriteFile(path, save);

    private void WriteFile<T>(string destination, T value, bool overwrite = true)
    {
        Directory.CreateDirectory(profilePath);
        string temporary = destination + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(stream, value, Json);
                stream.Flush(flushToDisk: true);
            }
            File.Move(temporary, destination, overwrite);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}
