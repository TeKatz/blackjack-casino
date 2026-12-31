namespace BlackjackCasino.Core.Deepwell;

public sealed partial class DeepwellMine
{
    public DeepwellExpedition Expedition => State.Expedition ?? new();
    public int RopeCapacity => DeepwellMap.RopeCapacity(State.Winch) + Expedition.RopeBonus + (Industry.Has("works") ? 48 : 0) + (Depths.Focus ? 48 : 0);
    public int NearbyDepot => Enumerable.Range(0, DeepwellMap.Depots.Count)
        .FirstOrDefault(slot => Distance(DeepwellMap.Depots[slot]) <= 2, -1);
    private bool HasDepotService => NearbyDepot is int slot && slot >= 0 && Expedition.HasRestored(slot);
    public bool WorkshopUnlocked => State.Progress?.SoldIngot == true || Expedition.Drill;
    public bool NearWorkshop => WorkshopUnlocked && (Near(DeepwellMap.WorkshopX, 1) || HasDepotService);
    private bool LocalChargeReserve => Enumerable.Range(0, DeepwellMap.Depots.Count).Any(slot =>
        Expedition.HasRestored(slot) && Distance(DeepwellMap.Depots[slot]) <= 10);
    private bool NearCharger => LocalChargeReserve || Near(DeepwellMap.SpawnX,4)
        || Expedition.Calibrated && State.Y >= 125 && PlantDistance(DeepwellIndustrial.Plant("works")!) <= 12;
    public bool CanCharge => NearCharger && (LocalChargeReserve || Power + GeothermalPower >= 3 || Industry.Buffer >= 3
        || Industry.Has("generator") && Industry.GeneratorOn && FuelAvailable);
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
        Charging = false;
        if (!Expedition.Drill || Drilling || Expedition.Energy >= Expedition.Capacity || !NearCharger) return;
        bool powered = SupplyPower(3,"charger");
        if (!powered && LocalChargeReserve) missingPower.Remove("charger");
        int charge = powered || LocalChargeReserve ? 6 : 0;
        if (charge == 0) return;
        Charging = true;
        State.Expedition = Expedition with { Energy = Math.Min(Expedition.Capacity, Expedition.Energy + charge) };
        Changed = true;
    }

    private bool CanTarget(int x, int y, int reach)
    {
        if (x < 0 || y < 0 || x >= DeepwellMap.Width || y >= DeepwellMap.Height) return false;
        int dx = x - State.X, dy = y - State.Y;
        if (!Expedition.Equipped) return Math.Abs(dx) + Math.Abs(dy) == 1;
        int square = dx*dx + dy*dy;
        if (square == 0 || square > reach*reach) return false;

        int ax = Math.Abs(dx), ay = Math.Abs(dy), sx = Math.Sign(dx), sy = Math.Sign(dy);
        int cx = State.X, cy = State.Y, ix = 0, iy = 0;
        while (ix < ax || iy < ay)
        {
            int acrossX = (2*ix+1)*ay, acrossY = (2*iy+1)*ax;
            if (acrossX == acrossY && (Tile(cx+sx,cy) != '.' && Tile(cx,cy+sy) != '.'))
                return false;
            if (acrossX <= acrossY) { cx += sx; ix++; }
            if (acrossY <= acrossX) { cy += sy; iy++; }
            if ((cx != x || cy != y) && Tile(cx,cy) != '.') return false;
        }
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
                else if (slot == 3 && (!Depths.Focus || !Industry.Has("separator"))) Report("locked");
                else if (slot == 2 && !Industry.Has("works")) Report("locked");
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

    public bool InsuranceAvailable(string item) => WorkshopUnlocked && (item switch
    {
        "basalt" => Industry.Has("works"),
        "quartz" => Industry.FoundQuartz,
        "deepCrystal" => Depths.FoundCrystal,
        "thermalOre" => Depths.FoundThermal,
        "nickelOre" => Industry.FoundNickel,
        "crudeOil" => Industry.FoundOil && Expedition.HasRestored(2),
        _ => item is "copper" or "iron"
    });

    private void PurchaseOre(string? item)
    {
        if (item is null || !InsuranceAvailable(item) || !DeepwellIndustrial.Insurance.TryGetValue(item,out int price))
        { Report("locked"); return; }
        if (State.Credits < price) { Report("short-funds", item, price - State.Credits); return; }
        if (PackCount >= DeepwellMap.Capacity(State.PackLevel)) { Report("pack-full", item); return; }
        State.Credits -= price;
        Add(State.Pack, item, 1);
        Commit("bought", item, price);
    }

    private void Fabricate(string? item)
    {
        var order = DeepwellMap.Orders.FirstOrDefault(order => order.Id == item);
        if (order is null) return;
        bool available = order.Id switch
        {
            "drill" => !Expedition.Drill && (State.Discovery || Expedition.HasVisited(0)),
            "heart" => Expedition.Drill && State.Discovery && !Expedition.HeartBound,
            "survey" => Expedition.Relic && Expedition.HasRestored(1) && !Expedition.Calibrated,
            "wire" or "cell" => true,
            "alloyPlate" => Industry.FoundNickel,
            "focusII" => FocusAvailable && !Depths.Focus,
            "thermalCeramic" => LabRestored && Depths.FoundThermal,
            "insulatedCable" => Industry.FoundQuartz,
            _ => Expedition.Drill && Expedition.Level(order.Id) < order.Levels
        };
        if (!available) { Report("locked", item); return; }
        if (!CanFabricateIntoStorage(order) || !TrySpend(order.Cost)) return;

        var expedition = Expedition;
        State.Expedition = order.Id switch
        {
            "wire" => expedition with { WoundWire = true },
            "cell" => expedition with { BuiltCell = true },
            "drill" => expedition with { Drill = true, Equipped = true },
            "survey" => expedition with { Calibrated = true },
            _ => expedition.Upgrade(order.Id)
        };
        if (DeepwellMap.IsProcessed(order.Id)) Add(State.Warehouse, order.Id, 1);
        if (order.Id == "focusII") State.Depths = Depths with { Focus = true };
        if (order.Id == "alloyPlate") State.Industry = Industry with { WorkedAlloy = true };
        if (order.Id == "insulatedCable") State.Industry = Industry with { WorkedCable = true };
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
