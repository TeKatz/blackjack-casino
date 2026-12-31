namespace BlackjackCasino.Core.Deepwell;

public readonly record struct DeepwellInput(int Horizontal, int Vertical, bool Jump, bool Dig, int? TargetX = null, int? TargetY = null, bool AimOnly = false);
public sealed record DeepwellNotice(int Revision, string Code, string? Item, int Amount);

public sealed partial class DeepwellMine(DeepwellSave save)
{
    private int horizontalDelay;
    private int verticalDelay;
    private int jumpSteps;
    private bool jumpHeld;
    private int digCell = -1;
    private int work;
    private int hardness;

    public DeepwellSave State { get; private set; } = save;
    public DeepwellNotice Notice { get; private set; } = new(0, "", null, 0);
    public int TerrainRevision { get; private set; } = save.TerrainVersion;
    public int Facing { get; private set; } = 1;
    public int? DigX => work > 0 ? DeepwellMap.Position(digCell).X : null;
    public int? DigY => work > 0 ? DeepwellMap.Position(digCell).Y : null;
    public double DigProgress => work > 0 ? (double)work / hardness : 0;
    public int PackCount => State.Pack.Values.Sum();
    public int Power => Enumerable.Range(0, State.Solar.Length).Sum(slot => State.Solar[slot] == true ? PanelPower(slot) : 0);
    public DeepwellRecipe? ActiveRecipe => State.Job is { } job && Recipe(job.Recipe) is { } recipe ? ConfigureRecipe(recipe,job.Fast) : null;
    public bool AtStation => State.Y == -1;
    public bool OnRope => HasRope(State.X, State.Y);
    public bool Grounded => HasGround(State.X, State.Y);
    private bool HasGround(int x, int y) => Tile(x, y + 1) != '.' || DeepwellMap.HasDepotPlatform(x, y)
        || x == DeepwellIndustrial.ShaftX && UnlockedLiftStops.Any(stop => stop.Y == y);
    public bool NearShop => Near(DeepwellMap.ShopX, DeepwellMap.ShopRange);
    public bool NearFurnace => State.Furnace && Near(DeepwellMap.FurnaceX, DeepwellMap.MachineRange);
    public int NearbySolar => Enumerable.Range(0, State.Solar.Length)
        .FirstOrDefault(slot => State.Solar[slot].HasValue && Near(DeepwellMap.SolarX[slot], DeepwellMap.MachineRange), -1);
    public bool HasGear => State.Pick + State.PackLevel + State.Winch + State.StorageLevel > 0;
    public bool HasOre => State.Furnace || State.Solar.Any(panel => panel.HasValue) || Industry.LegacyOre
        || DeepwellProgress.Stock(State, "copper") > 0 || State.Removed.Any(cell => DeepwellProgress.ReadCell(cell) == 'u');
    public bool SolarUnlocked => State.Solar.Any(panel => panel.HasValue) || State.Furnace ||
        State.Progress?.SoldRaw == true && HasGear && HasOre;
    public bool FurnaceUnlocked => State.Furnace || State.Solar.Any(panel => panel.HasValue);
    public const int LowerCavernDepth = 34;

    // A stage asks only for evidence that survives saving and earlier visits.
    private static readonly (string Id, Func<DeepwellMine, bool> Done)[] Journal =
    [
        ("walk", mine => mine.Expedition.Walked),
        ("dig", mine => mine.State.Removed.Count > 0 || mine.PackCount > 0 || mine.State.Progress?.SoldRaw == true),
        ("rope", mine => mine.Expedition.UsedWinch),
        ("trade", mine => mine.State.Progress?.SoldRaw == true),
        ("gear", mine => mine.HasGear || mine.SolarUnlocked),
        ("ore", mine => mine.HasOre),
        ("solar", mine => mine.State.Solar.Any(panel => panel.HasValue)),
        ("furnace", mine => mine.State.Furnace),
        ("power", mine => mine.Expedition.Powered || mine.Power >= 6 || mine.State.Job is not null || mine.State.Progress?.Produced == true),
        ("load", mine => mine.State.Job is not null || mine.State.Progress?.Produced == true),
        ("smelt", mine => mine.State.Progress?.Produced == true),
        ("ingot", mine => mine.State.Progress?.SoldIngot == true),
        ("depth", mine => mine.State.MaxDepth >= LowerCavernDepth),
        ("heart", mine => mine.State.Discovery),
        ("find-depot", mine => mine.Expedition.HasVisited(0)),
        ("restore-depot", mine => mine.Expedition.HasRestored(0)),
        ("wire", mine => mine.Expedition.WoundWire || mine.Expedition.BuiltCell || mine.Expedition.Drill),
        ("cell", mine => mine.Expedition.BuiltCell || mine.Expedition.Drill),
        ("drill", mine => mine.Expedition.Drill),
        ("bind", mine => mine.Expedition.HeartBound),
        ("lower-depot", mine => mine.Expedition.HasRestored(1)),
        ("relic", mine => mine.Expedition.Relic),
        ("survey", mine => mine.Expedition.Calibrated),
        ("find-works", mine => mine.Industry.FoundWorks),
        ("find-quartz", mine => mine.Industry.FoundQuartz),
        ("find-nickel", mine => mine.Industry.FoundNickel),
        ("build-separator", mine => mine.Industry.Has("separator")),
        ("build-furnace", mine => mine.Industry.Has("industrialFurnace")),
        ("make-alloy", mine => mine.Industry.WorkedAlloy),
        ("make-cable", mine => mine.Industry.WorkedCable),
        ("repair-works", mine => mine.Industry.Has("works")),
        ("repair-oil-depot", mine => mine.Expedition.HasRestored(2)),
        ("find-oil", mine => mine.Industry.FoundOil),
        ("refine-fuel", mine => mine.Industry.Refined),
        ("run-generator", mine => mine.Industry.Generated),
        ("ride-lift", mine => mine.Industry.Rode),
        ("focus-ii", mine => mine.Depths.Focus),
        ("deep-crystal", mine => mine.Depths.FoundCrystal),
        ("refine-crystal", mine => mine.Depths.CrystalBatches >= 2),
        ("repair-lab", mine => mine.LabRestored),
        ("thermal-ore", mine => mine.Depths.FoundThermal),
        ("thermal-lens", mine => mine.Depths.Lens),
        ("core-distributor", mine => (mine.Depths.Modules & 1) != 0),
        ("core-resonance", mine => (mine.Depths.Modules & 2) != 0),
        ("core-cooling", mine => (mine.Depths.Modules & 4) != 0),
        ("core-start", mine => mine.Depths.Activated)
    ];

    public string Goal => Journal.FirstOrDefault(stage => !stage.Done(this) && !(FocusAvailable
        && stage.Id is "find-oil" or "refine-fuel" or "run-generator" or "ride-lift")).Id ?? "complete";
    public string[] Milestones => Journal.Where(stage => stage.Done(this)).Select(stage => stage.Id).ToArray();
    public IReadOnlyList<DeepwellCost> GoalNeeds => Goal switch
    {
        "power" or "load" or "smelt" when State.Job is null && !Industry.Has("industrialFurnace") => [new("copper",2)],
        "restore-depot" => DeepwellMap.Depots[0].Repair,
        "lower-depot" => DeepwellMap.Depots[1].Repair,
        "repair-works" => DeepwellIndustrial.Plant("works")!.Cost,
        "repair-oil-depot" => DeepwellMap.Depots[2].Repair,
        "refine-fuel" when !Industry.Refined && Industry.Machines.GetValueOrDefault("refinery")?.Job is null => [new("crudeOil",2)],
        "build-separator" => DeepwellIndustrial.Plant("separator")!.Cost,
        "build-furnace" => DeepwellIndustrial.Plant("industrialFurnace")!.Cost,
        "make-alloy" => DeepwellProgress.Stock(State,"nickelBar") == 0
            ? [new("nickelOre",2)] : [new("nickelBar",1),new("ironBar",1)],
        "make-cable" => DeepwellProgress.Stock(State,"insulator") == 0
            ? [new("quartz",2)] : [new("wire",1),new("insulator",1)],
        "run-generator" => [new("fuelCanister",1)],
        "focus-ii" when FocusAvailable => DeepwellFinale.FocusCost,
        "refine-crystal" => CrystalNeeds(),
        "repair-lab" => DeepwellMap.Depots[3].Repair,
        "core-distributor" => DeepwellFinale.Modules[0].Cost,
        "core-resonance" => DeepwellFinale.Modules[1].Cost,
        "core-cooling" => DeepwellFinale.Modules[2].Cost,
        _ => []
    };

    private bool Near(int x, int range) => AtStation && Math.Abs(State.X - x) <= range;
    public bool Changed { get; private set; }
    public bool Checkpoint { get; private set; }

    public void MarkSaved() => Changed = Checkpoint = false;

    public void Report(string code, string? item = null, int amount = 0)
    {
        if (code is "pack-full" or "no-target" or "rope-empty" or "hard-rock" or "surface-rock" or "empty-drill" or "out-of-reach" or "beacon-locked" or "focus-required" or "lab-required"
            && Notice.Code == code && Notice.Item == item) return;
        Notice = new(Notice.Revision + 1, code, item, amount);
    }

    public char Tile(int x, int y)
    {
        if (x < 0 || x >= DeepwellMap.Width || y < DeepwellMap.Surface || y >= DeepwellMap.Height
            || y >= DeepwellMap.PreviousHeight && !Expedition.Calibrated
            || y >= DeepwellMap.IndustrialHeight && !Depths.Focus
            || y >= DeepwellFinale.ThermalStart && !LabRestored) return '#';
        if (x == DeepwellIndustrial.ShaftX && y == 0 && Industry.Has("works")) return '.';
        return !DeepwellMap.IsProtected(x, y) && State.Removed.Contains(DeepwellMap.Cell(x, y)) ? '.' : DeepwellMap.Tile(x, y);
    }

    public void Tick(DeepwellInput input, bool stationOpen = false, bool blockMiner = false)
    {
        Drilling = false;
        BeamX = BeamY = null;
        if (Depths.ActiveTicks < long.MaxValue)
        {
            State.Depths = Depths with { ActiveTicks = Depths.ActiveTicks + 1 };
            Changed = true;
        }
        State.Survey?.Recent.RemoveAll(entry=>entry.Tick <= Depths.ActiveTicks-DeepwellSurvey.Window);
        StartPowerTick();
        if (Industry.Ride is not null || blockMiner || stationOpen && (AtStation || NearbyDepot >= 0 || NearbyPlant is not null || NearbyLift is not null || NearCore))
        {
            ClearDig();
            jumpHeld = false;
        }
        else if (RopeMode) UpdatePlayer(input with { Dig = false });
        else UpdatePlayer(input.AimOnly ? input with { TargetX = null, TargetY = null } : input);
        AimRope(input.TargetX,input.TargetY);
        ToolAim = !RopeMode && input.TargetX is int tx && input.TargetY is int ty ? new(tx,ty,ToolError(tx,ty)) : null;
        UpdateExpedition();

        if (Industry.Ride is { } ride) TravelLift(ride);
        if (State.Job is { } job && ActiveRecipe is { } recipe && !SmelterStorageBlocked && SupplyPower(recipe.Power,"furnace"))
        {
            if (job.Remaining == 1)
            {
                State.Job = null;
                Produce(recipe);
            }
            else State.Job = job with { Remaining = job.Remaining - 1 };
            Changed = true;
        }
        RunIndustry();
        ObservePosition();
        if (!Industry.FoundWorks && Expedition.Calibrated
            && State.Y >= 125 && PlantDistance(DeepwellIndustrial.Plant("works")!) <= 12)
        {
            State.Industry = Industry with { FoundWorks = true };
            Commit("works-found");
        }
    }

    private void UpdatePlayer(DeepwellInput input)
    {
        bool jumping = input.Jump && !jumpHeld;
        jumpHeld = input.Jump;
        if (input.Horizontal != 0) Facing = Math.Sign(input.Horizontal);
        if (input.Dig)
        {
            Dig(input);
        }
        else ClearDig();
        if (!RopeMode && State.AutoRope && HasRope(State.X, State.Y))
        {
            int feed = input.Dig && input.TargetX == State.X && input.TargetY is int target && Math.Abs(target - State.Y) == 1
                ? Math.Sign(target - State.Y) : Math.Sign(input.Vertical);
            if (feed != 0) LayRope(State.X, State.Y + feed);
        }

        Move(input, jumping);
        if (work > 0)
        {
            var (x, y) = DeepwellMap.Position(digCell);
            if (!CanTarget(x, y, Expedition.Equipped ? Expedition.Reach : 1))
            {
                ClearDig();
                Drilling = false;
                BeamX = BeamY = null;
            }
        }
    }

    private void Dig(DeepwellInput input)
    {
        int x = State.X + (input.Vertical == 0 ? Facing : 0);
        int y = State.Y + Math.Sign(input.Vertical);
        if (input.TargetX is int tx && input.TargetY is int ty)
        {
            x = tx;
            y = ty;
        }

        if (ToolError(x,y) is { } error)
        { ClearDig(); Report(error); return; }
        char tile = Tile(x,y);
        bool usingDrill = Expedition.Equipped;
        if (input.Horizontal == 0 && x != State.X) Facing = Math.Sign(x - State.X);
        var material = DeepwellMap.Material(tile);

        int cell = DeepwellMap.Cell(x, y);
        if (cell != digCell)
        {
            digCell = cell;
            work = 0;
            hardness = (material?.Hardness ?? 26) * 4;
        }
        if (usingDrill)
        {
            State.Expedition = Expedition with { Energy = Expedition.Energy - Expedition.Drain };
            Drilling = Changed = true;
            BeamX = x;
            BeamY = y;
        }
        work += usingDrill ? Expedition.Work + (DeepwellMap.RequiresFocus(tile) ? 9 : 0) : DeepwellMap.PickStrength(State.Pick);
        if (work < hardness) return;

        State.Removed.Add(cell);
        ChangeTerrain();
        Changed = true;
        if (material is not null)
        {
            Add(State.Pack, material.Id, 1);
            State.Industry = material.Id switch
            {
                "quartz" when !Industry.FoundQuartz => Industry with { FoundQuartz = true },
                "nickelOre" when !Industry.FoundNickel => Industry with { FoundNickel = true },
                "crudeOil" when !Industry.FoundOil => Industry with { FoundOil = true },
                _ => Industry
            };
            if (material.Id == "deepCrystal" && !Depths.FoundCrystal) State.Depths = Depths with { FoundCrystal = true };
            if (material.Id == "thermalOre" && !Depths.FoundThermal) State.Depths = Depths with { FoundThermal = true };
            Report("mined", material.Id, 1);
        }
        else if (tile == '*')
        {
            State.Discovery = true;
            Commit("discovered");
        }
        else if (tile == 'L')
        {
            State.Depths = Depths with { Lens = true };
            Commit("lens-found");
        }
        else
        {
            State.Expedition = Expedition with { Relic = true };
            Commit("relic-found");
        }
        ClearDig();
    }

    private void ChangeTerrain()
    {
        TerrainRevision = TerrainRevision == int.MaxValue ? 0 : TerrainRevision+1;
        State.TerrainVersion = TerrainRevision;
    }

    private void ClearDig() { digCell = -1; work = 0; }

    private bool HasRope(int x, int y) => y >= DeepwellMap.StartY && State.Ropes.Contains(DeepwellMap.Cell(x, y));

    private void Move(DeepwellInput input, bool jumping)
    {
        int x = State.X, y = State.Y;
        bool climbing = HasRope(x, y);
        if (jumping && (climbing || HasGround(x, y)))
        {
            jumpSteps = 2;
            verticalDelay = 0;
        }

        if (--horizontalDelay <= 0 && input.Horizontal != 0)
        {
            horizontalDelay = 4;
            int destination = x + Math.Sign(input.Horizontal);
            if (Tile(destination, y) == '.') x = destination;
        }

        if (--verticalDelay <= 0)
        {
            verticalDelay = 3;
            climbing = HasRope(x, y);
            if (jumpSteps > 0)
            {
                if (Tile(x, y - 1) == '.') y--;
                jumpSteps--;
            }
            else if (climbing && input.Vertical != 0 && (!input.Dig || input.TargetX.HasValue || State.AutoRope)
                && Tile(x, y + Math.Sign(input.Vertical)) == '.')
            {
                int next = y + Math.Sign(input.Vertical);
                if (next >= DeepwellMap.StartY && (input.Vertical > 0 || HasRope(x, next))) y = next;
            }
            else if (!climbing && !HasGround(x, y)) y++;
        }

        if (x != State.X || y != State.Y)
        {
            Changed = true;
            if (x != State.X && !Expedition.Walked) State.Expedition = Expedition with { Walked = true };
            State.X = x;
            State.Y = y;
            State.MaxDepth = Math.Max(State.MaxDepth, y + 1);
        }
    }

    public void Apply(string action, string? item = null, int slot = -1, int amount = 1, string? part = null, int? targetX = null, int? targetY = null)
    {
        if (action is "rescue" or "rescue-surface")
        {
            int depot = action == "rescue" ? RescueDepot : -1;
            if (Industry.Ride is not null) State.Industry = Industry with { Ride = null };
            State.X = depot >= 0 ? DeepwellMap.Depots[depot].X : DeepwellMap.SpawnX;
            State.Y = depot >= 0 ? DeepwellMap.Depots[depot].Y : DeepwellMap.StartY;
            jumpSteps = 0;
            RopeMode = false;
            RopeAim = null;
            ClearDig();
            Changed = Checkpoint = true;
            Report(depot >= 0 ? "rescued-depot" : "rescued");
            return;
        }
        if (action == "rope")
        {
            if (RopeMode) { Report("rope-feed-paused"); return; }
            State.AutoRope = !State.AutoRope;
            State.Expedition = Expedition with { UsedWinch = true };
            if (State.AutoRope)
            {
                LayRope(State.X, State.Y);
                LayRope(State.X, State.Y + 1);
            }
            Changed = Checkpoint = true;
            Report(State.AutoRope ? "rope-on" : "rope-off");
            return;
        }
        if (action == "mute")
        {
            State.Muted = !State.Muted;
            Changed = Checkpoint = true;
            Report("setting");
            return;
        }
        if (action is "store" or "withdraw")
        {
            if (amount > 0) Transfer(item, amount, store: action == "store");
            return;
        }
        if (HandleSurvey(action,part,targetX,targetY)) return;
        if (action == "shaft-guide") { HandleQol(action,item,slot,amount); return; }
        if (Industry.Ride is not null) { Report("lift-moving"); return; }
        if (HandleQol(action,item,slot,amount) || HandleRope(action,targetX,targetY) || HandleDepths(action,item) || HandleIndustry(action,item,slot,amount,part) || HandleExpedition(action, item, slot)) return;
        bool inReach = action switch
        {
            "smelt" => NearFurnace,
            "solar" => slot >= 0 && slot < State.Solar.Length && NearbySolar == slot,
            "buy" when item is "solar" or "furnace" => NearShop,
            _ => NearShop || HasDepotService,
        };
        if (!inReach)
        {
            Report(action switch { "smelt" => "near-furnace", "solar" => "near-solar", _ => "near-shop" });
            return;
        }
        switch (action)
        {
            case "sell":
            case "sell-stock":
            case "sell-all":
                Sell(action == "sell-all" ? null : item ?? "", action == "sell-stock" ? State.Warehouse : State.Pack,
                    action == "sell-all" ? int.MaxValue : amount);
                break;
            case "buy":
                Buy(item, slot);
                break;
            case "solar":
                if (slot < 0 || slot >= State.Solar.Length || State.Solar[slot] is not bool enabled)
                {
                    Report("invalid-slot");
                    break;
                }
                State.Solar[slot] = !enabled;
                Commit(enabled ? "solar-off" : "solar-on");
                break;
            case "smelt":
                StartJob(item);
                break;
        }
    }

    public void Restore(DeepwellSave prior, int terrainRevision, bool changed, bool checkpoint)
    {
        State = prior;
        TerrainRevision = terrainRevision;
        surveyedPosition = surveyedTerrain = surveyedRestored = -1;
        RopeEffect = null;
        RopeAim = null;
        Changed = changed;
        Checkpoint = checkpoint;
        ClearDig();
    }

    private void Sell(string? item, Dictionary<string, int> stock, int amount)
    {
        int total = 0;
        var reserved = item is null ? GoalNeeds.ToDictionary(part => part.Item,part => part.Count) : null;
        var progress = State.Progress ?? new();
        foreach (var material in DeepwellMap.Materials)
        {
            if (item is not null && item != material.Id) continue;
            int available = stock.GetValueOrDefault(material.Id);
            if (material.Hardness > 0 && reserved?.GetValueOrDefault(material.Id) is > 0 and var need)
                available -= Math.Max(0,need - State.Warehouse.GetValueOrDefault(material.Id));
            int quantity = Math.Min(Math.Max(0,available), Math.Max(0, amount));
            if (quantity == 0) continue;
            total += quantity * material.Price;
            if (material.Hardness > 0) progress = progress with { SoldRaw = true };
            if (material.Id is "copperBar" or "ironBar") progress = progress with { SoldIngot = true, Produced = true };
            Add(stock, material.Id, -quantity);
        }
        if (total == 0)
        {
            Report("nothing-to-sell");
            return;
        }
        State.Credits += total;
        State.Progress = progress;
        Commit("sold", item, total);
    }

    private void Buy(string? item, int slot)
    {
        if (item is "solar" && !SolarUnlocked || item is "furnace" && !FurnaceUnlocked)
        {
            Report("locked", item);
            return;
        }
        int price = item switch
        {
            "pick" when State.Pick < DeepwellMap.PickPrices.Count => DeepwellMap.PickPrices[State.Pick],
            "pack" when State.PackLevel < (LabRestored ? DeepwellMap.PackPrices.Count : Industry.Has("works") ? 5 : 3) => DeepwellMap.PackPrices[State.PackLevel],
            "winch" when State.Winch < DeepwellMap.RopePrices.Count => DeepwellMap.RopePrices[State.Winch],
            "storage" when State.StorageLevel < (LabRestored ? DeepwellMap.StoragePrices.Count : Industry.Has("works") ? 5 : 3) => DeepwellMap.StoragePrices[State.StorageLevel],
            "solar" when slot >= 0 && slot < State.Solar.Length && State.Solar[slot] is null => DeepwellMap.SolarPrice,
            "furnace" when !State.Furnace => DeepwellMap.FurnacePrice,
            _ => 0
        };
        if (price == 0) { Report("unavailable"); return; }
        if (State.Credits < price) { Report("short-funds", item, price - State.Credits); return; }

        State.Credits -= price;
        switch (item)
        {
            case "pick": State.Pick++; break;
            case "pack": State.PackLevel++; break;
            case "winch": State.Winch++; break;
            case "storage": State.StorageLevel++; break;
            case "solar": State.Solar[slot] = true; break;
            case "furnace": State.Furnace = true; break;
        }
        Commit("bought", item, price);
    }

    private void StartJob(string? item)
    {
        if (!State.Furnace) { Report("no-furnace"); return; }
        if (Industry.Has("industrialFurnace") || item is not ("copper" or "iron")) { Report("no-recipe"); return; }
        if (State.Job is not null) { Report("busy"); return; }
        var recipe = Recipe(item);
        if (recipe is null) { Report("no-recipe"); return; }
        int stored = State.Warehouse.GetValueOrDefault(recipe.Input);
        int carried = State.Pack.GetValueOrDefault(recipe.Input);
        int buffered = Qol.FurnaceInput.GetValueOrDefault(recipe.Input);
        if (buffered + stored + carried < recipe.Quantity) { Report("short-ore", recipe.Input, recipe.Quantity); return; }

        int fromBuffer = Math.Min(buffered,recipe.Quantity);
        int fromStorage = Math.Min(stored,recipe.Quantity - fromBuffer);
        if (fromBuffer > 0) Add(Qol.FurnaceInput,recipe.Input,-fromBuffer);
        Add(State.Warehouse, recipe.Input, -fromStorage);
        Add(State.Pack, recipe.Input, fromBuffer + fromStorage - recipe.Quantity);
        bool fast = Qol.FastMode;
        State.Job = new(recipe.Id, ConfigureRecipe(recipe,fast).Ticks,fast);
        Commit("started", recipe.Input, recipe.Quantity);
    }

    private void Commit(string code, string? item = null, int amount = 0)
    {
        Checkpoint = Changed = true;
        Report(code, item, amount);
    }

    private static DeepwellRecipe? Recipe(string? id) => DeepwellMap.Recipes.FirstOrDefault(recipe => recipe.Id == id);
    private static void Add(Dictionary<string, int> stock, string id, int quantity)
    {
        int total = stock.GetValueOrDefault(id) + quantity;
        if (total == 0) stock.Remove(id);
        else stock[id] = total;
    }
}
