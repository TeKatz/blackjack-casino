namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellCoreModule(string Id, int Bit, IReadOnlyList<DeepwellCost> Cost);
public sealed record DeepwellDepths
{
    public bool Focus { get; init; }
    public bool FoundCrystal { get; init; }
    public bool FoundThermal { get; init; }
    public bool Lens { get; init; }
    public int CrystalBatches { get; init; }
    public int Modules { get; init; }
    public bool Starting { get; init; }
    public int ActivationTicks { get; init; }
    public bool Activated { get; init; }
    public bool FinaleSeen { get; init; }
    public int AnnouncedUnlocks { get; init; }
    public int SeenUnlocks { get; init; }
    public bool Migrated { get; init; }
    public long ActiveTicks { get; init; }
    public long Production { get; init; }

    internal bool IsValid(DeepwellSave save)
    {
        bool lab = save.Expedition!.HasRestored(3);
        return (!Focus || DeepwellFinale.FocusAvailable(save))
            && (!lab || Focus && save.Industry!.Has("separator"))
            && Lens == save.Removed.Contains(DeepwellMap.Cell(DeepwellFinale.LensX,DeepwellFinale.LensY))
            && (!FoundCrystal || Focus) && (!(FoundThermal || Lens) || lab)
            && CrystalBatches >= 0 && (CrystalBatches == 0 || FoundCrystal)
            && Modules is >= 0 and <= 7 && (Modules == 0 || lab) && ((Modules & 2) == 0 || Lens)
            && ActivationTicks is >= 0 and <= DeepwellFinale.Duration && (!Starting || Modules == 7 && !Activated)
            && (ActivationTicks == 0 || Starting || Activated)
            && Activated == (ActivationTicks == DeepwellFinale.Duration) && (!Activated || Modules == 7)
            && (!FinaleSeen || Activated) && AnnouncedUnlocks is >= 0 and < 1024 && SeenUnlocks is >= 0 and < 1024
            && ActiveTicks >= 0 && Production >= 0;
    }
}

public static class DeepwellFinale
{
    public const int CrystalStart = 195;
    public const int ThermalStart = 240;
    public const int LensX = 16;
    public const int LensY = 267;
    public const int CoreX = 27;
    public const int CoreY = 284;
    public const int Power = 6;
    public const int Geothermal = 24;
    public const int Duration = 3 * DeepwellMap.TicksPerSecond;
    public static readonly IReadOnlyList<DeepwellCost> FocusCost =
        [new("alloyPlate",2),new("insulatedCable",2),new("cell",1)];
    public static readonly IReadOnlyList<DeepwellCoreModule> Modules =
    [
        new("energyDistributor",1,[new("insulatedCable",2),new("cell",1),new("alloyPlate",1)]),
        new("resonanceFocus",2,[new("refinedCrystal",2)]),
        new("coolingModule",4,[new("thermalCeramic",2),new("alloyPlate",1)])
    ];

    internal static bool FocusAvailable(DeepwellSave save) =>
        save.Expedition is { Drill:true,Calibrated:true } expedition && expedition.HasRestored(2)
        && save.Industry is { } industry && industry.Has("works") && industry.Has("generator");
}

public sealed record DeepwellGoalMaterial(string Item, int Count, int Have);
public sealed record DeepwellGoalLocation(int X, int Y);
