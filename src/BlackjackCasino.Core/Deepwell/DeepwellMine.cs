namespace BlackjackCasino.Core.Deepwell;

public readonly record struct DeepwellInput(int Horizontal, int Vertical, bool Jump, bool Dig, int? TargetX = null, int? TargetY = null);
public sealed record DeepwellNotice(int Revision, string Code, string? Item, int Amount);

public sealed class DeepwellMine(DeepwellSave save)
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
    public int TerrainRevision { get; private set; }
    public int Facing { get; private set; } = 1;
    public int? DigX => work > 0 ? DeepwellMap.Position(digCell).X : null;
    public int? DigY => work > 0 ? DeepwellMap.Position(digCell).Y : null;
    public double DigProgress => work > 0 ? (double)work / hardness : 0;
    public int PackCount => State.Pack.Values.Sum();
    public int Power => State.Solar.Count(panel => panel == true) * DeepwellMap.PanelPower;
    public DeepwellRecipe? ActiveRecipe => State.Job is { } job ? Recipe(job.Recipe) : null;
    public bool AtStation => State.Y == -1;
    public bool OnRope => HasRope(State.X, State.Y);
    public bool Grounded => Tile(State.X, State.Y + 1) != '.';
    public bool NearShop => Near(DeepwellMap.ShopX, DeepwellMap.ShopRange);
    public bool NearFurnace => State.Furnace && Near(DeepwellMap.FurnaceX, DeepwellMap.MachineRange);
    public int NearbySolar => Enumerable.Range(0, State.Solar.Length)
        .FirstOrDefault(slot => State.Solar[slot].HasValue && Near(DeepwellMap.SolarX[slot], DeepwellMap.MachineRange), -1);
    public bool HasGear => State.Pick + State.PackLevel + State.Winch > 0;
    public bool HasOre => State.Furnace || State.Solar.Any(panel => panel.HasValue) || State.Removed.Any(cell => DeepwellProgress.ReadCell(cell) is 'u' or 'i')
        || DeepwellProgress.Stock(State, "copper") > 0 || DeepwellProgress.Stock(State, "iron") > 0;
    public bool SolarUnlocked => State.Solar.Any(panel => panel.HasValue) || State.Furnace ||
        State.Progress?.SoldRaw == true && HasGear && HasOre;
    public bool FurnaceUnlocked => State.Furnace || State.Solar.Any(panel => panel.HasValue);
    public const int LowerCavernDepth = 34;

    // A stage asks only for evidence that survives saving and earlier visits.
    private static readonly (string Id, Func<DeepwellMine, bool> Done)[] Journal =
    [
        ("dig", mine => mine.State.Removed.Count > 0 || mine.PackCount > 0 || mine.State.Progress?.SoldRaw == true),
        ("trade", mine => mine.State.Progress?.SoldRaw == true),
        ("gear", mine => mine.HasGear || mine.SolarUnlocked),
        ("ore", mine => mine.HasOre),
        ("solar", mine => mine.State.Solar.Any(panel => panel.HasValue)),
        ("furnace", mine => mine.State.Furnace),
        ("power", mine => mine.Power >= 6 || mine.State.Job is not null || mine.State.Progress?.Produced == true),
        ("load", mine => mine.State.Job is not null || mine.State.Progress?.Produced == true),
        ("smelt", mine => mine.State.Progress?.Produced == true),
        ("ingot", mine => mine.State.Progress?.SoldIngot == true),
        ("depth", mine => mine.State.MaxDepth >= LowerCavernDepth),
        ("heart", mine => mine.State.Discovery)
    ];

    public string Goal => Journal.FirstOrDefault(stage => !stage.Done(this)).Id ?? "complete";

    private bool Near(int x, int range) => AtStation && Math.Abs(State.X - x) <= range;
    public bool Changed { get; private set; }
    public bool Checkpoint { get; private set; }

    public void MarkSaved() => Changed = Checkpoint = false;

    public void Report(string code, string? item = null, int amount = 0)
    {
        if (code is "pack-full" or "no-target" or "rope-empty"
            && Notice.Code == code && Notice.Item == item) return;
        Notice = new(Notice.Revision + 1, code, item, amount);
    }

    public char Tile(int x, int y)
    {
        if (x < 0 || x >= DeepwellMap.Width || y < DeepwellMap.Surface || y >= DeepwellMap.Height) return '#';
        return State.Removed.Contains(DeepwellMap.Cell(x, y)) ? '.' : DeepwellMap.Tile(x, y);
    }

    public void Tick(DeepwellInput input, bool stationOpen = false)
    {
        if (stationOpen && AtStation)
        {
            ClearDig();
            jumpHeld = false;
        }
        else UpdatePlayer(input);

        if (State.Job is { } job && ActiveRecipe is { } recipe && Power >= recipe.Power)
        {
            if (job.Remaining == 1)
            {
                Add(State.Warehouse, recipe.Output, 1);
                State.Job = null;
                State.Progress = (State.Progress ?? new()) with { Produced = true };
                Checkpoint = true;
                Report("produced", recipe.Output, 1);
            }
            else State.Job = job with { Remaining = job.Remaining - 1 };
            Changed = true;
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
        if (State.AutoRope && HasRope(State.X, State.Y))
        {
            int feed = input.Dig && input.TargetX == State.X && input.TargetY is int target && Math.Abs(target - State.Y) == 1
                ? Math.Sign(target - State.Y) : Math.Sign(input.Vertical);
            if (feed != 0) LayRope(State.X, State.Y + feed);
        }

        Move(input, jumping);
        if (work > 0)
        {
            var (x, y) = DeepwellMap.Position(digCell);
            if (Math.Abs(State.X - x) + Math.Abs(State.Y - y) != 1) ClearDig();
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

        char tile = Tile(x, y);
        if (tile is '#' or '.' || Math.Abs(x - State.X) + Math.Abs(y - State.Y) != 1)
        {
            ClearDig();
            Report("no-target");
            return;
        }

        if (input.Horizontal == 0 && x != State.X) Facing = Math.Sign(x - State.X);
        var material = DeepwellMap.Material(tile);
        if (material is not null && PackCount >= DeepwellMap.Capacity(State.PackLevel))
        {
            ClearDig();
            Report("pack-full");
            return;
        }

        int cell = DeepwellMap.Cell(x, y);
        if (cell != digCell)
        {
            digCell = cell;
            work = 0;
            hardness = (material?.Hardness ?? 26) * 4;
        }
        work += 4 + State.Pick * 2;
        if (work < hardness) return;

        State.Removed.Add(cell);
        TerrainRevision++;
        Changed = true;
        if (material is not null)
        {
            Add(State.Pack, material.Id, 1);
            Report("mined", material.Id, 1);
        }
        else
        {
            State.Discovery = true;
            Checkpoint = true;
            Report("discovered");
        }
        ClearDig();
    }

    private void ClearDig() { digCell = -1; work = 0; }

    private bool HasRope(int x, int y) => y >= -1 && State.Ropes.Contains(DeepwellMap.Cell(x, y));

    private void Move(DeepwellInput input, bool jumping)
    {
        int x = State.X, y = State.Y;
        bool climbing = HasRope(x, y);
        if (jumping && (climbing || Tile(x, y + 1) != '.'))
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
            else if ((!input.Dig || input.TargetX.HasValue) && climbing && input.Vertical != 0 && Tile(x, y + Math.Sign(input.Vertical)) == '.')
            {
                int next = y + Math.Sign(input.Vertical);
                if (input.Vertical > 0 || HasRope(x, next) || next < 0) y = next;
            }
            else if (!climbing && Tile(x, y + 1) == '.') y++;
        }

        if (x != State.X || y != State.Y)
        {
            Changed = true;
            State.X = x;
            State.Y = y;
            State.MaxDepth = Math.Max(State.MaxDepth, y + 1);
        }
    }

    private bool LayRope(int x, int y)
    {
        if (y < -1 || Tile(x, y) != '.' || HasRope(x, y)) return false;
        if (State.Ropes.Count >= DeepwellMap.RopeCapacity(State.Winch))
        {
            Report("rope-empty");
            return false;
        }
        State.Ropes.Add(DeepwellMap.Cell(x, y));
        TerrainRevision++;
        Changed = true;
        return true;
    }

    public void Apply(string action, string? item = null, int slot = -1)
    {
        if (action == "rescue")
        {
            State.X = DeepwellMap.SpawnX;
            State.Y = DeepwellMap.StartY;
            jumpSteps = 0;
            ClearDig();
            Changed = Checkpoint = true;
            Report("rescued");
            return;
        }
        if (action == "rope")
        {
            State.AutoRope = !State.AutoRope;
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
        bool inReach = action switch
        {
            "smelt" => NearFurnace,
            "solar" => slot >= 0 && slot < State.Solar.Length && NearbySolar == slot,
            _ => NearShop,
        };
        if (!inReach)
        {
            Report(action switch { "smelt" => "near-furnace", "solar" => "near-solar", _ => "near-shop" });
            return;
        }
        switch (action)
        {
            case "sell":
            case "sell-all":
                Sell(action == "sell-all" ? null : item ?? "");
                break;
            case "unload":
                if (PackCount == 0) { Report("nothing-to-unload"); break; }
                foreach (var (id, count) in State.Pack) Add(State.Warehouse, id, count);
                State.Pack.Clear();
                Commit("unloaded");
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
        Changed = changed;
        Checkpoint = checkpoint;
        ClearDig();
    }

    private void Sell(string? item)
    {
        int total = 0;
        var progress = State.Progress ?? new();
        foreach (var material in DeepwellMap.Materials)
        {
            if (item is not null && item != material.Id) continue;
            int quantity = DeepwellProgress.Stock(State, material.Id);
            if (quantity == 0) continue;
            total += quantity * material.Price;
            progress = material.Hardness > 0 ? progress with { SoldRaw = true } : progress with { SoldIngot = true, Produced = true };
            State.Pack.Remove(material.Id);
            State.Warehouse.Remove(material.Id);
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
            "pack" when State.PackLevel < DeepwellMap.PackPrices.Count => DeepwellMap.PackPrices[State.PackLevel],
            "winch" when State.Winch < DeepwellMap.RopePrices.Count => DeepwellMap.RopePrices[State.Winch],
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
            case "solar": State.Solar[slot] = true; break;
            case "furnace": State.Furnace = true; break;
        }
        Commit("bought", item, price);
    }

    private void StartJob(string? item)
    {
        if (!State.Furnace) { Report("no-furnace"); return; }
        if (State.Job is not null) { Report("busy"); return; }
        var recipe = Recipe(item);
        if (recipe is null) { Report("no-recipe"); return; }
        int stored = State.Warehouse.GetValueOrDefault(recipe.Input);
        int carried = State.Pack.GetValueOrDefault(recipe.Input);
        if (stored + carried < recipe.Quantity) { Report("short-ore", recipe.Input, recipe.Quantity); return; }

        int fromStorage = Math.Min(stored, recipe.Quantity);
        Add(State.Warehouse, recipe.Input, -fromStorage);
        Add(State.Pack, recipe.Input, fromStorage - recipe.Quantity);
        State.Job = new(recipe.Id, recipe.Ticks);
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
