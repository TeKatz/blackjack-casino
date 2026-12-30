using System.Text.Json;

namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellJob(string Recipe, int Remaining);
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

    public static DeepwellSave New() => new()
    {
        Version = 2, Map = DeepwellMap.Id, X = DeepwellMap.SpawnX, Y = DeepwellMap.StartY,
        MaxDepth = 0, Credits = 0, Pick = 0, PackLevel = 0, Winch = 0,
        Removed = [], Ropes = [DeepwellMap.Cell(DeepwellMap.SpawnX, -1), DeepwellMap.Cell(DeepwellMap.SpawnX, 0),
            DeepwellMap.Cell(DeepwellMap.SpawnX, 1), DeepwellMap.Cell(DeepwellMap.SpawnX, 2)],
        Pack = [], Warehouse = [], Solar = new bool?[DeepwellMap.PanelSlots], Furnace = false,
        Job = null, Discovery = false, AutoRope = false, Muted = false, Progress = new()
    };

    internal DeepwellSave Copy() => this with
    {
        Removed = [.. Removed], Ropes = [.. Ropes], Pack = new(Pack),
        Warehouse = new(Warehouse), Solar = (bool?[])Solar.Clone()
    };

    public bool IsValid()
    {
        if (Version is not (1 or 2) || Version == 2 && Progress is null || Map != DeepwellMap.Id || X is < 0 or >= DeepwellMap.Width
            || Y is < DeepwellMap.Surface or >= DeepwellMap.Height || MaxDepth < Math.Max(0, Y + 1)
            || MaxDepth > DeepwellMap.Height || Credits is < 0 or > 100_000
            || Pick < 0 || Pick > DeepwellMap.PickPrices.Count || PackLevel < 0 || PackLevel > DeepwellMap.PackPrices.Count
            || Winch < 0 || Winch > DeepwellMap.RopePrices.Count || Removed is null || Ropes is null
            || Pack is null || Warehouse is null || Solar?.Length != DeepwellMap.PanelSlots
            || !ValidStock(Pack, rawOnly: true) || !ValidStock(Warehouse, rawOnly: false)
            || Pack.Values.Sum() > DeepwellMap.Capacity(PackLevel) || Ropes.Count > DeepwellMap.RopeCapacity(Winch))
            return false;

        if (Removed.Any(cell => !Inside(cell, 0) || Read(cell) == '.') ||
            Ropes.Any(cell => !Inside(cell, DeepwellMap.StartY) || !Air(cell)) ||
            !Ropes.Contains(DeepwellMap.Cell(DeepwellMap.SpawnX, DeepwellMap.StartY)) ||
            Y >= 0 && !Air(DeepwellMap.Cell(X, Y)) ||
            Discovery != Removed.Contains(DeepwellMap.Cell(16, 52)))
            return false;

        if (Job is null) return true;
        var recipe = DeepwellMap.Recipes.FirstOrDefault(r => r.Id == Job.Recipe);
        return Furnace && recipe is not null && Job.Remaining > 0 && Job.Remaining <= recipe.Ticks;

        char Read(int cell)
        {
            var (x, y) = DeepwellMap.Position(cell);
            return DeepwellMap.Tile(x, y);
        }
        bool Air(int cell) => Removed.Contains(cell) || Read(cell) == '.';
    }

    private static bool Inside(int cell, int minimumY) =>
        cell >= DeepwellMap.Cell(0, minimumY) && cell < DeepwellMap.Cell(0, DeepwellMap.Height);

    private static bool ValidStock(Dictionary<string, int> stock, bool rawOnly) =>
        stock.Count <= DeepwellMap.Materials.Count && stock.All(item =>
            item.Value is > 0 and <= DeepwellMap.Width * DeepwellMap.Height &&
            DeepwellMap.Materials.Any(material => material.Id == item.Key && (!rawOnly || material.Hardness > 0)));
}

public enum DeepwellLoadStatus { Empty, Valid, Invalid, Unavailable }

public sealed class DeepwellStore(string directory)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private const int MaxBytes = 65_536;
    private readonly string path = Path.Combine(directory, "deepwell.json");

    public (DeepwellLoadStatus Status, DeepwellSave? Save) Load()
    {
        try
        {
            using var stream = File.OpenRead(path);
            if (stream.Length is 0 or > MaxBytes) return (DeepwellLoadStatus.Invalid, null);
            var save = JsonSerializer.Deserialize<DeepwellSave>(stream, Json);
            if (save?.IsValid() != true) return (DeepwellLoadStatus.Invalid, null);
            if (save.Version == 1) save = save with { Version = 2, Progress = DeepwellProgress.FromLegacy(save) };
            return (DeepwellLoadStatus.Valid, save);
        }
        catch (FileNotFoundException) { return (DeepwellLoadStatus.Empty, null); }
        catch (DirectoryNotFoundException) { return (DeepwellLoadStatus.Empty, null); }
        catch (JsonException) { return (DeepwellLoadStatus.Invalid, null); }
        catch (IOException) { return (DeepwellLoadStatus.Unavailable, null); }
        catch (UnauthorizedAccessException) { return (DeepwellLoadStatus.Unavailable, null); }
    }

    public void Write(DeepwellSave save)
    {
        Directory.CreateDirectory(directory);
        string temporary = path + ".tmp";
        using (var stream = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, save, Json);
            stream.Flush(flushToDisk: true);
        }
        File.Move(temporary, path, overwrite: true);
    }
}
