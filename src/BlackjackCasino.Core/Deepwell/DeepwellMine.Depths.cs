namespace BlackjackCasino.Core.Deepwell;

public sealed partial class DeepwellMine
{
    public DeepwellDepths Depths => State.Depths ?? new();
    public bool FocusAvailable => DeepwellFinale.FocusAvailable(State);
    public bool LabRestored => Expedition.HasRestored(3);
    public int GeothermalPower => Depths.Activated ? DeepwellFinale.Geothermal : 0;
    public bool NearCore => LabRestored && Math.Abs(State.X-DeepwellFinale.CoreX)+Math.Abs(State.Y-DeepwellFinale.CoreY) <= 1;
    public bool CorePowered { get; private set; }
    public int EstimatedSurplus => Math.Max(0, Power + GeothermalPower
        + (Industry.Has("generator") && Industry.GeneratorOn && FuelAvailable ? DeepwellIndustrial.GeneratorPower : 0)
        + Math.Min(Industry.Buffer,DeepwellIndustrial.BufferPower) - Load);

    private bool HandleDepths(string action, string? item)
    {
        if (action == "finale-seen")
        {
            if (Depths.Activated && !Depths.FinaleSeen)
            {
                State.Depths = Depths with { FinaleSeen = true };
                Commit("finale-seen");
            }
            return true;
        }
        if (action is "unlock-open" or "unlock-notified")
        {
            int index = Array.FindIndex(Unlocks,unlock => unlock.Id == item);
            if (index < 0 || !Unlocks[index].Available(this)) return true;
            int bit = 1 << index;
            var state = Depths;
            var next = action == "unlock-open" ? state with { SeenUnlocks = state.SeenUnlocks | bit }
                : state with { AnnouncedUnlocks = state.AnnouncedUnlocks | bit };
            if (next != state) { State.Depths = next; Changed = Checkpoint = true; }
            return true;
        }
        if (action is not ("core-module" or "core-start")) return false;
        if (!NearCore) { Report("near-core"); return true; }

        if (action == "core-module")
        {
            var module = DeepwellFinale.Modules.FirstOrDefault(module => module.Id == item);
            if (module is null || (Depths.Modules & module.Bit) != 0) return true;
            if (module.Bit == 2 && !Depths.Lens) { Report("need-lens"); return true; }
            if (TrySpend(module.Cost))
            {
                State.Depths = Depths with { Modules = Depths.Modules | module.Bit };
                Commit("module-installed",module.Id);
            }
        }
        else if (!Depths.Activated && !Depths.Starting)
        {
            if (Depths.Modules != 7) Report("need-modules");
            else if (EstimatedSurplus < DeepwellFinale.Power) Report("core-power",amount:DeepwellFinale.Power);
            else
            {
                State.Depths = Depths with { Starting = true };
                Commit("core-started");
            }
        }
        return true;
    }

    private void RunCore()
    {
        CorePowered = Depths.Starting && SupplyPower(DeepwellFinale.Power,"core");
        if (!CorePowered) return;
        int ticks = Depths.ActivationTicks + 1;
        bool complete = ticks == DeepwellFinale.Duration;
        State.Depths = Depths with { ActivationTicks = ticks, Starting = !complete, Activated = complete };
        Changed = true;
        if (complete) Commit("core-online");
    }

    private static readonly (string Id, Func<DeepwellMine,bool> Available)[] Unlocks =
    [
        ("gear",mine => mine.State.Progress?.SoldRaw == true),
        ("infrastructure",mine => mine.SolarUnlocked),
        ("furnace",mine => mine.State.Furnace),
        ("workshop",mine => mine.WorkshopUnlocked),
        ("industry",mine => mine.Expedition.Calibrated),
        ("works",mine => mine.Industry.Has("works")),
        ("oil",mine => mine.Expedition.HasRestored(2)),
        ("focus",mine => mine.FocusAvailable),
        ("depths",mine => mine.Depths.Focus),
        ("lab",mine => mine.LabRestored)
    ];

    internal int LegacyUnlockMask() => Enumerable.Range(0,7).Where(index=>Unlocks[index].Available(this))
        .Aggregate(0,(mask,index)=>mask | (1 << index));
    public string? PendingUnlock => Enumerable.Range(0,Unlocks.Length)
        .Where(index => (Depths.AnnouncedUnlocks & (1 << index)) == 0 && Unlocks[index].Available(this))
        .Select(index => Unlocks[index].Id).FirstOrDefault();
    public string[] UnseenUnlocks => Enumerable.Range(0,Unlocks.Length)
        .Where(index => (Depths.SeenUnlocks & (1 << index)) == 0 && Unlocks[index].Available(this))
        .Select(index => Unlocks[index].Id).ToArray();

    public DeepwellGoalMaterial[] GoalMaterials => GoalNeeds.Select(part =>
        new DeepwellGoalMaterial(part.Item,part.Count,DeepwellProgress.Stock(State,part.Item)
            + StagedGoalInput(part.Item))).ToArray();

    private int StagedGoalInput(string item)
    {
        var step = Goal;
        if (step is "power" or "load" or "smelt" && !Industry.Has("industrialFurnace"))
            return Qol.FurnaceInput.GetValueOrDefault(item);
        var recipe = step switch
        {
            "make-alloy" when item == "nickelOre" => "nickel",
            "make-cable" when item == "quartz" => "quartz",
            "refine-fuel" when item == "crudeOil" => "fuel",
            "refine-crystal" when item == "deepCrystal" => "crystal",
            _ => null
        };
        if (recipe is null) return 0;
        var definition = DeepwellMap.Recipes.Single(candidate => candidate.Id == recipe);
        var machine = Industry.Machines.GetValueOrDefault(definition.Device);
        return (machine?.Input.GetValueOrDefault(item) ?? 0)
            + (machine?.Job?.Recipe == recipe ? definition.Quantity : 0);
    }

    private IReadOnlyList<DeepwellCost> CrystalNeeds()
    {
        int ready = DeepwellProgress.Stock(State,"refinedCrystal");
        return ready >= 2 ? [] : [new("deepCrystal",(2-ready)*2)];
    }

    public DeepwellGoalLocation? GoalLocation => Goal switch
    {
        "trade" or "gear" or "solar" or "furnace" or "ingot" => new(DeepwellMap.ShopX,-1),
        "load" or "smelt" or "build-furnace" => new(DeepwellMap.FurnaceX,-1),
        "find-works" or "repair-works" => new(28,130),
        "restore-depot" => new(DeepwellMap.Depots[0].X,DeepwellMap.Depots[0].Y),
        "lower-depot" => new(DeepwellMap.Depots[1].X,DeepwellMap.Depots[1].Y),
        "repair-oil-depot" => new(DeepwellMap.Depots[2].X,DeepwellMap.Depots[2].Y),
        "repair-lab" => new(DeepwellMap.Depots[3].X,DeepwellMap.Depots[3].Y),
        "refine-crystal" or "build-separator" => new(23,130),
        "thermal-lens" => new(DeepwellFinale.LensX,DeepwellFinale.LensY),
        "core-distributor" or "core-resonance" or "core-cooling" or "core-start" =>
            new(DeepwellFinale.CoreX,DeepwellFinale.CoreY),
        _ => null
    };
}
