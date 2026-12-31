namespace BlackjackCasino.Core.Deepwell;

public sealed partial class DeepwellMine
{
    public DeepwellIndustry Industry => State.Industry!;
    public int Load { get; private set; }
    public int GeneratedPower { get; private set; }
    public int BufferFlow { get; private set; }
    public IReadOnlyDictionary<string, string> PlantStatus => plantStatus;
    private readonly Dictionary<string, string> plantStatus = new();
    private int unusedSolar;
    private int unusedFuelPower;
    private (int X,int Y,int Revision,int Restored) liftCacheKey = (-1,-1,-1,-1);
    private Dictionary<string,int> liftCache = [];
    public IReadOnlyDictionary<string,int> MissingPower => missingPower;
    private readonly Dictionary<string,int> missingPower = new();

    public bool IndustryRevealed(string id) => Expedition.Calibrated && (id switch
    {
        "works" => true,
        "industrialFurnace" => State.Furnace && Industry.FoundNickel,
        "separator" => Industry.FoundQuartz,
        "buffer" => Industry.Has("works"),
        "pump" or "refinery" or "generator" => Expedition.HasRestored(2),
        _ => false
    });
    public bool KnowsRecipe(string id) => id switch
    {
        "nickel" => Industry.FoundNickel,
        "quartz" => Industry.FoundQuartz,
        "crystal" => Depths.FoundCrystal,
        "fuel" => Expedition.HasRestored(2),
        _ => id is "copper" or "iron"
    };
    public string? NearbyPlant => DeepwellIndustrial.Plants.Where(plant => IndustryRevealed(plant.Id)
        && PlantDistance(plant) <= 1).MinBy(PlantDistance)?.Id;
    public string? NearbyLift => State.X == DeepwellIndustrial.ShaftX ? UnlockedLiftStops
        .FirstOrDefault(stop => stop.Y == State.Y && Tile(stop.X,stop.Y) == '.')?.Id : null;
    private int PlantDistance(DeepwellPlant plant) => Math.Abs(State.X - plant.X) + Math.Abs(State.Y - plant.Y);
    public DeepwellLiftStop[] UnlockedLiftStops => Industry.Has("works")
        ? DeepwellIndustrial.LiftStops.Where(stop => stop.Depot < 0 || Expedition.HasRestored(stop.Depot)).ToArray() : [];
    public IReadOnlyDictionary<string,int> LiftBlocks
    {
        get
        {
            if (NearbyLift is not { } nearby) return new Dictionary<string,int>();
            var key = (State.X,State.Y,TerrainRevision,Expedition.Restored);
            if (key == liftCacheKey) return liftCache;
            liftCacheKey = key;
            return liftCache = UnlockedLiftStops.Where(stop => stop.Id != nearby).ToDictionary(stop => stop.Id,
                stop => Enumerable.Range(Math.Min(State.Y,stop.Y),Math.Abs(State.Y - stop.Y) + 1)
                    .Count(y => Tile(DeepwellIndustrial.ShaftX,y) != '.'));
        }
    }
    public string[] ReachableLiftStops => LiftBlocks.Where(stop => stop.Value == 0).Select(stop => stop.Key).ToArray();

    private bool HandleIndustry(string action, string? item, int slot, int amount, string? part)
    {
        if (action == "ride")
        {
            var destination = UnlockedLiftStops.FirstOrDefault(stop => stop.Id == item);
            if (NearbyLift is null || destination is null || !LiftBlocks.TryGetValue(destination.Id,out int blocks) || blocks != 0)
                Report("lift-unlinked");
            else
            {
                int direction = Math.Sign(destination.Y - State.Y);
                int[] path = Enumerable.Range(0,Math.Abs(destination.Y - State.Y)+1)
                    .Select(step => DeepwellMap.Cell(DeepwellIndustrial.ShaftX,State.Y + step*direction)).ToArray();
                jumpSteps = 0;
                ClearDig();
                State.Industry = Industry with { Ride = new(path, 0) };
                Commit("lift-start");
            }
            return true;
        }
        if (action is not ("plant-build" or "plant-toggle" or "plant-load" or "plant-unload" or "plant-queue"
            or "plant-cancel" or "plant-start" or "pump-collect" or "fuel-load" or "fuel-feed")) return false;

        var plant = DeepwellIndustrial.Plant(item);
        if (plant is null || !IndustryRevealed(plant.Id) || PlantDistance(plant) > 1)
        { Report("near-plant"); return true; }
        if (action == "plant-build") { BuildPlant(plant); return true; }
        if (!Industry.Has(plant.Id)) { Report("locked"); return true; }

        if (plant.Id == "pump")
        {
            if (action == "plant-toggle")
            {
                State.Industry = Industry with { PumpRunning = !Industry.PumpRunning };
                Commit("plant-switched");
            }
            if (action == "pump-collect")
            {
                int quantity = Math.Min(Industry.PumpOutput, Math.Min(amount, DeepwellMap.Capacity(State.PackLevel) - PackCount));
                if (quantity <= 0) Report("nothing-to-transfer");
                else
                {
                    Add(State.Pack, "crudeOil", quantity);
                    State.Industry = Industry with { PumpOutput = Industry.PumpOutput - quantity, FoundOil = true };
                    Commit("withdrawn","crudeOil",quantity);
                }
            }
        }
        else if (plant.Id == "generator")
        {
            if (action == "plant-toggle")
            {
                State.Industry = Industry with { GeneratorOn = !Industry.GeneratorOn };
                Commit("plant-switched");
            }
            if (action == "fuel-feed" && Industry.Has("refinery"))
            {
                State.Industry = Industry with { RefineryFeed = !Industry.RefineryFeed };
                Commit("plant-switched");
            }
            if (action == "fuel-load")
            {
                int quantity = Math.Min(Math.Min(amount,DeepwellIndustrial.TankSize - Industry.Fuel - (Industry.FuelTicks > 0 ? 1 : 0)), DeepwellProgress.Stock(State,"fuelCanister"));
                if (quantity <= 0) Report("nothing-to-transfer");
                else if (TrySpend([new("fuelCanister",quantity)]))
                {
                    State.Industry = Industry with { Fuel = Industry.Fuel + quantity };
                    Commit("fuel-loaded",amount:quantity);
                }
            }
        }
        else if (Industry.Machines.TryGetValue(plant.Id, out var machine))
            OperateProcessor(action,plant.Id,machine,slot,amount,part);
        return true;
    }

    private void BuildPlant(DeepwellPlant plant)
    {
        if (Industry.Has(plant.Id)) { Report("unavailable"); return; }
        if (State.Credits < plant.Price) { Report("short-funds",plant.Id,plant.Price-State.Credits); return; }
        if (!TrySpend(plant.Cost)) return;
        State.Credits -= plant.Price;
        Industry.Installed.Add(plant.Id);
        if (DeepwellIndustrial.ProcessorIds.Contains(plant.Id))
        {
            var machine = DeepwellMachine.New();
            if (plant.Id == "industrialFurnace")
            {
                machine = machine with { Job = State.Job, Input = new(Qol.FurnaceInput) };
                State.Qol = Qol with { FurnaceInput = [] };
                State.Job = null;
            }
            Industry.Machines.Add(plant.Id,machine);
        }
        if (plant.Id == "works") ChangeTerrain();
        Commit("plant-built",plant.Id);
    }

    private void OperateProcessor(string action,string id,DeepwellMachine machine,int slot,int amount,string? part)
    {
        var recipe = DeepwellIndustrial.RecipeFor(id,part);
        switch (action)
        {
            case "plant-toggle":
                Industry.Machines[id] = machine with { Running = !machine.Running };
                Commit("plant-switched");
                break;
            case "plant-start" when recipe is not null && KnowsRecipe(recipe.Id):
                int slots = DeepwellIndustrial.QueueLimit - machine.Queue.Count - (machine.Job is null ? 0 : 1);
                int required = recipe.Quantity * amount;
                int committed = machine.Queue.Count(queued => queued == recipe.Id) * recipe.Quantity;
                int transfer = Math.Max(0,required + committed - machine.Input.GetValueOrDefault(recipe.Input));
                if (amount < 1 || amount > slots) Report("queue-full");
                else if (transfer > State.Pack.GetValueOrDefault(recipe.Input)) Report("short-ore",recipe.Input,transfer - State.Pack.GetValueOrDefault(recipe.Input));
                else if (transfer + machine.Input.Values.Sum() > DeepwellIndustrial.InputLimit) Report("input-unavailable");
                else
                {
                    if (transfer > 0)
                    {
                        Add(State.Pack,recipe.Input,-transfer);
                        Add(machine.Input,recipe.Input,transfer);
                    }
                    machine.Queue.AddRange(Enumerable.Repeat(recipe.Id,amount));
                    Commit("queued",recipe.Output,amount);
                }
                break;
            case "plant-queue" when recipe is not null && KnowsRecipe(recipe.Id):
                if (machine.Queue.Count + (machine.Job is null ? 0 : 1) >= DeepwellIndustrial.QueueLimit)
                    Report("queue-full");
                else
                {
                    machine.Queue.Add(recipe.Id);
                    Commit("queued",recipe.Output);
                }
                break;
            case "plant-cancel" when slot >= 0 && slot < machine.Queue.Count && machine.Queue[slot] == part:
                machine.Queue.RemoveAt(slot);
                Commit("queue-returned");
                break;
            case "plant-load" when recipe is not null && KnowsRecipe(recipe.Id):
                int supplied = Math.Min(Math.Min(amount,State.Pack.GetValueOrDefault(recipe.Input)),
                    DeepwellIndustrial.InputLimit - machine.Input.Values.Sum());
                if (supplied <= 0) Report("input-unavailable");
                else
                {
                    Add(State.Pack,recipe.Input,-supplied);
                    Add(machine.Input,recipe.Input,supplied);
                    Commit("plant-loaded",recipe.Input,supplied);
                }
                break;
            case "plant-unload" when recipe is not null:
                int reserved = machine.Queue.Count(order => order == recipe.Id) * recipe.Quantity;
                int returned = Math.Min(Math.Min(amount,machine.Input.GetValueOrDefault(recipe.Input) - reserved),
                    DeepwellMap.Capacity(State.PackLevel)-PackCount);
                if (returned <= 0) Report("input-unavailable");
                else
                {
                    Add(machine.Input,recipe.Input,-returned);
                    Add(State.Pack,recipe.Input,returned);
                    Commit("withdrawn",recipe.Input,returned);
                }
                break;
        }
    }

    private bool FuelAvailable => Industry.Fuel > 0 || Industry.FuelTicks > 0
        || Industry.RefineryFeed && State.Warehouse.GetValueOrDefault("fuelCanister") > 0;

    private void StartPowerTick()
    {
        Load = GeneratedPower = BufferFlow = 0;
        missingPower.Clear();
        attemptedPower.Clear();
        powerAllocated.Clear();
        unusedSolar = Power + GeothermalPower;
        unusedFuelPower = Industry.Has("generator") && Industry.GeneratorOn
            && FuelAvailable ? DeepwellIndustrial.GeneratorPower : 0;
        GridAvailable = unusedSolar + unusedFuelPower + Math.Min(DeepwellIndustrial.BufferPower,Industry.Buffer);
    }

    private bool SupplyPower(int required, string? consumer = null)
    {
        ObserveDemand(consumer,required);
        int solar = Math.Min(required,unusedSolar);
        int missing = required - solar;
        int buffered = Math.Min(missing,Math.Min(DeepwellIndustrial.BufferPower + BufferFlow,Industry.Buffer));
        int fuelPower = missing - buffered;
        if (fuelPower > unusedFuelPower)
        {
            if (consumer is not null) missingPower[consumer] = fuelPower - unusedFuelPower;
            return false;
        }
        unusedSolar -= solar;
        if (buffered > 0)
        {
            State.Industry = Industry with { Buffer = Industry.Buffer - buffered };
            BufferFlow -= buffered;
            Changed = true;
        }
        if (fuelPower > 0)
        {
            unusedFuelPower -= fuelPower;
            if (Industry.FuelTicks == 0)
            {
                int fuel = Industry.Fuel;
                if (fuel > 0) fuel--;
                else Add(State.Warehouse,"fuelCanister",-1);
                State.Industry = Industry with { Fuel = fuel, FuelTicks = DeepwellIndustrial.FuelDuration };
                Changed = true;
            }
            GeneratedPower = DeepwellIndustrial.GeneratorPower;
        }
        Load += required;
        if (consumer is not null) powerAllocated[consumer] = required;
        return true;
    }

    private void RunIndustry()
    {
        foreach (var id in DeepwellIndustrial.ProcessorIds)
            if (Industry.Machines.TryGetValue(id,out var machine)) Process(id,machine);

        if (Industry.Has("pump"))
        {
            string status = !Industry.PumpRunning ? "paused" : Industry.PumpReserve == 0 ? "exhausted"
                : Industry.PumpOutput >= DeepwellIndustrial.PumpTray ? "output-full" : SupplyPower(4,"pump") ? "running" : "power";
            plantStatus["pump"] = status;
            if (status == "running")
            {
                int ticks = Industry.PumpTicks + 1;
                if (ticks == DeepwellIndustrial.PumpDuration) RememberOutput("crudeOil");
                State.Industry = ticks == DeepwellIndustrial.PumpDuration
                    ? Industry with { PumpOutput = Industry.PumpOutput + 1, PumpReserve = Industry.PumpReserve - 1, PumpTicks = 0 }
                    : Industry with { PumpTicks = ticks };
                Changed = true;
            }
        }

        RunCore();
        if (GeneratedPower > 0)
        {
            State.Industry = Industry with { FuelTicks = Industry.FuelTicks - 1, Generated = true };
            Changed = true;
        }

        if (Industry.Has("buffer") && BufferFlow == 0)
        {
            int stored = Math.Min(Math.Min(unusedSolar,DeepwellIndustrial.BufferPower),DeepwellIndustrial.BufferLimit-Industry.Buffer);
            if (stored > 0)
            {
                State.Industry = Industry with { Buffer = Industry.Buffer + stored };
                BufferFlow = stored;
                Changed = true;
            }
        }
    }

    private void Process(string id,DeepwellMachine machine)
    {
        if (!machine.Running) { plantStatus[id] = "paused"; return; }
        if (machine.Job is null && machine.Queue.Count == 0) { plantStatus[id] = "idle"; return; }
        var recipe = DeepwellIndustrial.RecipeFor(id,machine.Job?.Recipe ?? machine.Queue[0])!;
        bool fast = machine.Job?.Fast ?? (id == "industrialFurnace" && Qol.FastMode && (recipe.Id is "copper" or "iron"));
        recipe = ConfigureRecipe(recipe,fast);
        if (machine.Job is null && machine.Input.GetValueOrDefault(recipe.Input) < recipe.Quantity)
        { plantStatus[id] = "input"; return; }
        if (machine.Job?.Remaining == 1 && StorageUsed >= StorageCapacity)
        { plantStatus[id] = "output-full"; return; }
        if (!SupplyPower(recipe.Power,id)) { plantStatus[id] = "power"; return; }
        plantStatus[id] = "running";

        if (machine.Job is null)
        {
            Add(machine.Input,recipe.Input,-recipe.Quantity);
            machine.Queue.RemoveAt(0);
            machine = machine with { Job = new(recipe.Id,recipe.Ticks,fast) };
        }
        if (machine.Job.Remaining == 1)
        {
            if (recipe.Id == "fuel") State.Industry = Industry with { Refined = true };
            Produce(recipe);
            machine = machine with { Job = null };
        }
        else machine = machine with { Job = machine.Job with { Remaining = machine.Job.Remaining - 1 } };
        Industry.Machines[id] = machine;
        Changed = true;
    }

    private void Produce(DeepwellRecipe recipe)
    {
        Add(State.Warehouse,recipe.Output,1);
        RememberOutput(recipe.Output);
        State.Depths = Depths with { Production = Depths.Production < long.MaxValue ? Depths.Production + 1 : long.MaxValue,
            CrystalBatches = recipe.Id == "crystal" && Depths.CrystalBatches < int.MaxValue ? Depths.CrystalBatches + 1 : Depths.CrystalBatches };
        State.Progress = (State.Progress ?? new()) with { Produced = true };
        Commit("produced",recipe.Output,1);
    }

    private void TravelLift(DeepwellRide ride)
    {
        if (!SupplyPower(3,"lift")) { plantStatus["lift"] = "power"; return; }
        plantStatus["lift"] = "running";
        int index = Math.Min(ride.Path.Length - 1,ride.Index + 3);
        (State.X,State.Y) = DeepwellMap.Position(ride.Path[index]);
        State.MaxDepth = Math.Max(State.MaxDepth,State.Y + 1);
        bool arrived = index == ride.Path.Length - 1;
        State.Industry = Industry with { Ride = arrived ? null : ride with { Index = index }, Rode = Industry.Rode || arrived };
        Changed = true;
        if (arrived) Commit("lift-arrived");
    }
}
