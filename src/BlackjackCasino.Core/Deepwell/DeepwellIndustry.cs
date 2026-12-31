namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellPlant(string Id, int X, int Y, int Price, IReadOnlyList<DeepwellCost> Cost);
public sealed record DeepwellLiftStop(string Id, int X, int Y, int Depot = -1);
public sealed record DeepwellMachine(bool Running, Dictionary<string, int> Input, List<string> Queue, DeepwellJob? Job)
{
    public static DeepwellMachine New() => new(true, [], [], null);
    internal DeepwellMachine Copy() => this with { Input = new(Input), Queue = [.. Queue] };
}

public sealed record DeepwellRide(int[] Path, int Index);
public sealed record DeepwellIndustry
{
    public bool LegacyOre { get; init; }
    public bool FoundWorks { get; init; }
    public bool FoundQuartz { get; init; }
    public bool FoundNickel { get; init; }
    public bool FoundOil { get; init; }
    public bool WorkedAlloy { get; init; }
    public bool WorkedCable { get; init; }
    public bool Refined { get; init; }
    public bool Generated { get; init; }
    public bool Rode { get; init; }
    public HashSet<string> Installed { get; init; } = [];
    public Dictionary<string, DeepwellMachine> Machines { get; init; } = [];
    public bool PumpRunning { get; init; }
    public int PumpTicks { get; init; }
    public int PumpReserve { get; init; } = DeepwellIndustrial.PumpReserve;
    public int PumpOutput { get; init; }
    public bool GeneratorOn { get; init; } = true;
    public bool RefineryFeed { get; init; }
    public int Fuel { get; init; }
    public int FuelTicks { get; init; }
    public int Buffer { get; init; }
    public DeepwellRide? Ride { get; init; }

    public bool Has(string plant) => Installed?.Contains(plant) == true;
    internal DeepwellIndustry Copy() => this with
    {
        Installed = [.. Installed], Machines = Machines.ToDictionary(pair => pair.Key, pair => pair.Value.Copy())
    };

    internal bool IsValid(DeepwellSave save)
    {
        if (Installed is null || Machines is null
            || Installed.Any(id => DeepwellIndustrial.Plant(id) is null)
            || Installed.Count > 0 && save.Expedition?.Calibrated != true
            || Has("industrialFurnace") && (!save.Furnace || save.Job is not null)
            || (Has("pump") || Has("refinery") || Has("generator")) && save.Expedition?.HasRestored(2) != true
            || (PumpRunning || PumpOutput > 0 || PumpTicks != 0 || PumpReserve < DeepwellIndustrial.PumpReserve) && !Has("pump")
            || (Fuel != 0 || FuelTicks != 0 || RefineryFeed) && !Has("generator")
            || RefineryFeed && !Has("refinery")
            || Buffer != 0 && !Has("buffer")
            || PumpReserve is < 0 or > DeepwellIndustrial.PumpReserve
            || PumpTicks is < 0 or >= DeepwellIndustrial.PumpDuration
            || PumpOutput is < 0 or > DeepwellIndustrial.PumpTray
            || Fuel is < 0 or > DeepwellIndustrial.TankSize
            || FuelTicks is < 0 or > DeepwellIndustrial.FuelDuration
            || FuelTicks > 0 && Fuel >= DeepwellIndustrial.TankSize
            || Buffer is < 0 or > DeepwellIndustrial.BufferLimit) return false;

        foreach (string id in DeepwellIndustrial.ProcessorIds)
        {
            var machine = Machines.GetValueOrDefault(id);
            if (Has(id) != (machine is not null)) return false;
            if (machine is null) continue;
            if (machine.Input is null || machine.Queue is null || machine.Input.Count > DeepwellMap.Recipes.Count
                || machine.Input.Any(entry => entry.Value is < 1 or > DeepwellIndustrial.InputLimit
                    || !DeepwellMap.Recipes.Any(recipe => recipe.Input == entry.Key && recipe.Device == id))
                || machine.Input.Values.Sum() > DeepwellIndustrial.InputLimit
                || machine.Queue.Count + (machine.Job is null ? 0 : 1) > DeepwellIndustrial.QueueLimit
                || machine.Queue.Any(recipe => DeepwellIndustrial.RecipeFor(id, recipe) is null)) return false;
            if (machine.Job is { } job && (DeepwellIndustrial.RecipeFor(id, job.Recipe) is not { } recipe
                || job.Remaining < 1 || job.Fast && (id != "industrialFurnace" || save.Version < 7 || save.Qol?.FurnaceUpgrade != true || job.Recipe is not ("copper" or "iron"))
                || job.Remaining > DeepwellMine.ConfigureRecipe(recipe,job.Fast).Ticks)) return false;
        }
        if (Machines.Keys.Any(id => !DeepwellIndustrial.ProcessorIds.Contains(id))) return false;
        if (Ride is not { } ride) return true;
        if (!Has("works") || ride.Path is null || ride.Path.Length is < 2 or > DeepwellMap.Width * (DeepwellMap.Height + 1)
            || ride.Index < 0 || ride.Index >= ride.Path.Length - 1
            || ride.Path[ride.Index] != DeepwellMap.Cell(save.X, save.Y)
            || !DeepwellIndustrial.StopsFor(save.Version).Any(stop => DeepwellMap.Cell(stop.X, stop.Y) == ride.Path[^1]
                && (stop.Depot < 0 || save.Expedition!.HasRestored(stop.Depot)))) return false;
        if (save.Version >= 7 && !DeepwellIndustrial.LiftStops.Any(stop =>
            DeepwellMap.Cell(stop.X,stop.Y) == ride.Path[0] && (stop.Depot < 0 || save.Expedition!.HasRestored(stop.Depot)))) return false;
        int direction = Math.Sign(DeepwellMap.Position(ride.Path[^1]).Y - DeepwellMap.Position(ride.Path[0]).Y);
        for (int i = 0; i < ride.Path.Length; i++)
        {
            int cell = ride.Path[i];
            if (cell < 0 || cell >= DeepwellMap.Width * (DeepwellMap.Height + 1)) return false;
            var (x,y) = DeepwellMap.Position(cell);
            if (y >= DeepwellMap.Height || y >= DeepwellMap.IndustrialHeight && save.Depths?.Focus != true
                || y >= DeepwellFinale.ThermalStart && save.Expedition?.HasRestored(3) != true) return false;
            if (DeepwellMap.Tile(x,y) != '.' && !save.Removed.Contains(cell)
                && !(save.Version >= 7 && x == DeepwellIndustrial.ShaftX && y == 0)) return false;
            if (i > 0)
            {
                var (px,py) = DeepwellMap.Position(ride.Path[i-1]);
                if (Math.Abs(px-x) + Math.Abs(py-y) != 1 || save.Version >= 7 && (x != DeepwellIndustrial.ShaftX || px != x
                    || Math.Sign(y-py) != direction)) return false;
            }
        }
        return true;
    }
}

public static class DeepwellIndustrial
{
    public const int QueueLimit = 3;
    public const int InputLimit = 12;
    public const int PumpReserve = 96;
    public const int PumpTray = 6;
    public const int PumpDuration = 180;
    public const int GeneratorPower = 18;
    public const int FuelDuration = 180 * DeepwellMap.TicksPerSecond;
    public const int TankSize = 6;
    public const int BufferLimit = 120 * DeepwellMap.TicksPerSecond;
    public const int BufferPower = 3;
    public static IReadOnlyList<string> ProcessorIds { get; } = ["industrialFurnace", "separator", "refinery"];
    public static IReadOnlyDictionary<string, int> Insurance { get; } = new Dictionary<string, int>
    {
        ["copper"] = 18, ["iron"] = 24, ["quartz"] = 24, ["nickelOre"] = 30, ["crudeOil"] = 35, ["basalt"] = 10, ["deepCrystal"] = 55, ["thermalOre"] = 45
    };
    public static IReadOnlyList<DeepwellPlant> Plants { get; } =
    [
        new("works",28,130,0,[new("insulatedCable",2),new("alloyPlate",1),new("cell",1)]),
        new("industrialFurnace",DeepwellMap.FurnaceX,-1,62,[new("ironBar",2),new("copperBar",1)]),
        new("separator",23,130,44,[new("ironBar",1),new("wire",1)]),
        new("buffer",30,130,48,[new("cell",1),new("insulatedCable",1)]),
        new("pump",5,175,30,[new("copperBar",1),new("wire",1)]),
        new("refinery",12,175,35,[new("ironBar",1),new("copperBar",1)]),
        new("generator",16,175,45,[new("ironBar",1),new("wire",1)])
    ];
    public const int ShaftX = 2;
    private static IReadOnlyList<DeepwellLiftStop> LegacyLiftStops { get; } =
    [
        new("surface",13,-1),new("upper",8,53,0),new("lower",29,83,1),
        new("works",25,130),new("oil",7,175,2),new("lab",7,231,3)
    ];
    public static IReadOnlyList<DeepwellLiftStop> LiftStops { get; } =
        LegacyLiftStops.Select(stop => stop with { X = ShaftX }).ToArray();
    internal static IReadOnlyList<DeepwellLiftStop> StopsFor(int version) => version >= 7 ? LiftStops : LegacyLiftStops;

    public static DeepwellPlant? Plant(string? id) => Plants.FirstOrDefault(plant => plant.Id == id);
    public static DeepwellRecipe? RecipeFor(string device, string? id) =>
        DeepwellMap.Recipes.FirstOrDefault(recipe => recipe.Id == id && recipe.Device == device);
}
