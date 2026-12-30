namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellCost(string Item, int Count);
public sealed record DeepwellDepot(int X, int Y, IReadOnlyList<DeepwellCost> Repair);
public sealed record DeepwellWorkshopOrder(string Id, IReadOnlyList<DeepwellCost> Cost, int Levels = 1);

public sealed record DeepwellExpedition
{
    public bool Walked { get; init; }
    public bool UsedWinch { get; init; }
    public bool Powered { get; init; }
    public bool WoundWire { get; init; }
    public bool BuiltCell { get; init; }
    public int Visited { get; init; }
    public int Restored { get; init; }
    public bool Drill { get; init; }
    public bool Equipped { get; init; }
    public int Energy { get; init; }
    public int Range { get; init; }
    public int Battery { get; init; }
    public int Efficiency { get; init; }
    public int Speed { get; init; }
    public bool HeartBound { get; init; }
    public bool Relic { get; init; }
    public bool Calibrated { get; init; }

    public int Reach => 2 + Range;
    public int Capacity => 240 + 90 * Battery + (HeartBound ? 100 : 0);
    public int Drain => 4 - Efficiency - (HeartBound ? 1 : 0);
    public int Work => 9 + Speed * 3;
    public bool HasVisited(int slot) => (Visited & (1 << slot)) != 0;
    public bool HasRestored(int slot) => (Restored & (1 << slot)) != 0;
    public int RopeBonus => Enumerable.Range(0,3).Count(HasRestored) * 32 + (HasRestored(3) ? 40 : 0);

    public int Level(string item) => item switch
    {
        "range" => Range, "battery" => Battery, "efficiency" => Efficiency, "speed" => Speed,
        _ => 0
    };

    internal DeepwellExpedition Upgrade(string order) => order switch
    {
        "heart" => this with { HeartBound = true },
        "range" => this with { Range = Range + 1 },
        "battery" => this with { Battery = Battery + 1 },
        "efficiency" => this with { Efficiency = Efficiency + 1 },
        "speed" => this with { Speed = Speed + 1 },
        _ => this
    };

    internal int Measure(string order) => order switch
    {
        "range" => Reach, "battery" => Capacity, "efficiency" => Drain, "speed" => Work,
        _ => 0
    };

    internal bool IsValid(DeepwellSave save) =>
        Visited >= 0 && Visited <= (Calibrated ? save.Version >= 6 ? 15 : save.Version == 5 ? 7 : 3 : 3)
        && Restored >= 0 && Restored <= (Calibrated ? save.Version >= 6 ? 15 : save.Version == 5 ? 7 : 3 : 3) && (Restored & Visited) == Restored
        && Range is >= 0 and <= 2 && Battery is >= 0 and <= 2 && Efficiency is >= 0 and <= 2 && Speed is >= 0 and <= 2
        && Energy >= 0 && Energy <= Capacity
        && (Drill || !Equipped && Energy == 0 && Range + Battery + Efficiency + Speed == 0 && !HeartBound)
        && (!HeartBound || save.Discovery)
        && Relic == save.Removed.Contains(DeepwellMap.Cell(DeepwellMap.RelicX, DeepwellMap.RelicY))
        && (!Calibrated || Drill && Relic && HasRestored(1));
}
