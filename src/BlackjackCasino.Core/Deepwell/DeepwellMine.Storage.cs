namespace BlackjackCasino.Core.Deepwell;

public sealed partial class DeepwellMine
{
    public int StorageUsed => State.Warehouse.Where(pair => DeepwellMap.IsProcessed(pair.Key)).Sum(pair => pair.Value);
    public int StorageCapacity => DeepwellMap.StorageCapacity(State.StorageLevel);
    public bool SmelterStorageBlocked => State.Job?.Remaining == 1 && StorageUsed >= StorageCapacity;

    private void Transfer(string? item, int quantity, bool store)
    {
        if (!NearShop && !HasDepotService) { Report("near-shop"); return; }
        if (item is null || !DeepwellMap.Materials.Any(material => material.Id == item)) return;
        if (store && !DeepwellMap.IsProcessed(item)) { Report("processed-only", item); return; }
        var from = store ? State.Pack : State.Warehouse;
        var to = store ? State.Warehouse : State.Pack;
        int room = store ? StorageCapacity - StorageUsed : DeepwellMap.Capacity(State.PackLevel) - PackCount;
        int count = Math.Min(Math.Min(quantity, from.GetValueOrDefault(item)), room);
        if (count <= 0)
        {
            Report(room <= 0 ? store ? "storage-full" : "pack-full" : "nothing-to-transfer", item);
            return;
        }
        Add(from, item, -count);
        Add(to, item, count);
        Commit(store ? "stored" : "withdrawn", item, count);
    }

    // Workshop ingredients are taken from storage first. Check the net slot
    // change before consuming a single part, including old over-capacity stock.
    private bool CanFabricateIntoStorage(DeepwellWorkshopOrder order)
    {
        if (order.Id is not ("wire" or "cell")) return true;
        int released = order.Cost.Where(part => DeepwellMap.IsProcessed(part.Item))
            .Sum(part => Math.Min(part.Count, State.Warehouse.GetValueOrDefault(part.Item)));
        if (released >= 1 || StorageUsed < StorageCapacity) return true;
        Report("storage-full", order.Id);
        return false;
    }
}
