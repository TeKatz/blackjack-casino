namespace BlackjackCasino.Core.Deepwell;

public sealed partial class DeepwellMine
{
    public DeepwellExpedition Expedition => State.Expedition ?? new();
    public int RopeCapacity => DeepwellMap.RopeCapacity(State.Winch) + Expedition.RopeBonus;
    public int NearbyDepot => Enumerable.Range(0, DeepwellMap.Depots.Count)
        .FirstOrDefault(slot => Distance(DeepwellMap.Depots[slot]) <= 2, -1);
    private bool HasDepotService => NearbyDepot is int slot && slot >= 0 && Expedition.HasRestored(slot);
    public bool WorkshopUnlocked => State.Progress?.SoldIngot == true || Expedition.Drill;
    public bool NearWorkshop => WorkshopUnlocked && (Near(DeepwellMap.WorkshopX, 1) || HasDepotService);
    public bool CanCharge => (Near(DeepwellMap.SpawnX, 4) && Power - PowerDraw >= DeepwellMap.PanelPower)
        || Enumerable.Range(0, DeepwellMap.Depots.Count).Any(slot =>
            Expedition.HasRestored(slot) && Distance(DeepwellMap.Depots[slot]) <= 7);
    private int PowerDraw => ActiveRecipe is { } recipe && Power >= recipe.Power ? recipe.Power : 0;
    public bool Drilling { get; private set; }
    public bool Charging { get; private set; }
    public int? BeamX { get; private set; }
    public int? BeamY { get; private set; }
    public int RescueDepot => Enumerable.Range(0, DeepwellMap.Depots.Count).Reverse()
        .FirstOrDefault(slot => Expedition.HasRestored(slot) && State.Y >= DeepwellMap.Depots[slot].Y - 1, -1);

    private int Distance(DeepwellDepot depot) => Math.Abs(State.X - depot.X) + Math.Abs(State.Y - depot.Y);

    private void UpdateExpedition()
    {
        if (!Expedition.Powered && Power >= 6)
        {
            State.Expedition = Expedition with { Powered = true };
            Changed = true;
        }
        if (NearbyDepot is int slot && slot >= 0 && !Expedition.HasVisited(slot))
        {
            State.Expedition = Expedition with { Visited = Expedition.Visited | (1 << slot) };
            Commit("depot-found", amount: slot);
        }
        Charging = Expedition.Drill && !Drilling && Expedition.Energy < Expedition.Capacity && CanCharge;
        if (!Charging) return;
        State.Expedition = Expedition with { Energy = Math.Min(Expedition.Capacity, Expedition.Energy + 6) };
        Changed = true;
    }

    private bool CanTarget(int x, int y, int reach)
    {
        if (x < 0 || y < 0 || x >= DeepwellMap.Width || y >= DeepwellMap.Height) return false;
        int dx = x - State.X, dy = y - State.Y;
        int distance = Math.Abs(dx) + Math.Abs(dy);
        if (distance < 1 || distance > reach || dx != 0 && dy != 0) return false;
        for (int offset = 1; offset < distance; offset++)
            if (Tile(State.X + Math.Sign(dx) * offset, State.Y + Math.Sign(dy) * offset) != '.') return false;
        return true;
    }

    private bool HandleExpedition(string action, string? item, int slot)
    {
        switch (action)
        {
            case "tool":
                if (Expedition.Drill)
                {
                    State.Expedition = Expedition with { Equipped = !Expedition.Equipped };
                    ClearDig();
                    Commit(Expedition.Equipped ? "drill-on" : "pick-on");
                }
                return true;
            case "repair":
                if (slot < 0 || slot != NearbyDepot || slot >= DeepwellMap.Depots.Count)
                    Report("near-depot");
                else if (!Expedition.HasRestored(slot) && TrySpend(DeepwellMap.Depots[slot].Repair))
                {
                    State.Expedition = Expedition with { Restored = Expedition.Restored | (1 << slot), Visited = Expedition.Visited | (1 << slot) };
                    Commit("repaired", amount: slot);
                }
                return true;
            case "workshop":
                if (NearWorkshop) Fabricate(item);
                else Report("near-workshop");
                return true;
            case "supply":
                if (NearShop || HasDepotService) PurchaseOre(item);
                else Report("near-shop");
                return true;
            default:
                return false;
        }
    }

    private void PurchaseOre(string? item)
    {
        if (!WorkshopUnlocked || item is not ("copper" or "iron")) { Report("locked"); return; }
        int price = item == "copper" ? 13 : 20;
        if (State.Credits < price) { Report("short-funds", item, price - State.Credits); return; }
        if (State.Warehouse.GetValueOrDefault(item) >= DeepwellMap.Width * DeepwellMap.Height)
        { Report("stock-full", item); return; }
        State.Credits -= price;
        Add(State.Warehouse, item, 1);
        Commit("bought", item, price);
    }

    private void Fabricate(string? item)
    {
        var order = DeepwellMap.Orders.FirstOrDefault(order => order.Id == item);
        if (order is null) return;
        bool available = order.Id switch
        {
            "drill" => !Expedition.Drill,
            "heart" => Expedition.Drill && State.Discovery && !Expedition.HeartBound,
            "survey" => Expedition.Relic && Expedition.HasRestored(1) && !Expedition.Calibrated,
            "wire" or "cell" => State.Warehouse.GetValueOrDefault(order.Id) < DeepwellMap.Width * DeepwellMap.Height,
            _ => Expedition.Drill && Expedition.Level(order.Id) < order.Levels
        };
        if (!available) { Report("locked", item); return; }
        if (!TrySpend(order.Cost)) return;

        var expedition = Expedition;
        State.Expedition = order.Id switch
        {
            "wire" => expedition with { WoundWire = true },
            "cell" => expedition with { BuiltCell = true },
            "drill" => expedition with { Drill = true, Equipped = true },
            "heart" => expedition with { HeartBound = true },
            "survey" => expedition with { Calibrated = true },
            "range" => expedition with { Range = expedition.Range + 1 },
            "battery" => expedition with { Battery = expedition.Battery + 1 },
            "efficiency" => expedition with { Efficiency = expedition.Efficiency + 1 },
            "speed" => expedition with { Speed = expedition.Speed + 1 },
            _ => expedition
        };
        if (order.Id is "wire" or "cell") Add(State.Warehouse, order.Id, 1);
        Commit("fabricated", order.Id);
    }

    private bool TrySpend(IReadOnlyList<DeepwellCost> cost)
    {
        foreach (var part in cost)
        {
            int missing = part.Count - DeepwellProgress.Stock(State, part.Item);
            if (missing > 0) { Report("missing-parts", part.Item, missing); return false; }
        }
        foreach (var part in cost)
        {
            int fromStore = Math.Min(part.Count, State.Warehouse.GetValueOrDefault(part.Item));
            Add(State.Warehouse, part.Item, -fromStore);
            Add(State.Pack, part.Item, fromStore - part.Count);
        }
        return true;
    }
}
