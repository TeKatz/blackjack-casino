namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellProgress(bool SoldRaw = false, bool Produced = false, bool SoldIngot = false)
{
    internal static DeepwellProgress FromLegacy(DeepwellSave save)
    {
        int spent = DeepwellMap.PickPrices.Take(save.Pick).Sum() + DeepwellMap.PackPrices.Take(save.PackLevel).Sum()
            + DeepwellMap.RopePrices.Take(save.Winch).Sum()
            + save.Solar.Count(panel => panel.HasValue) * DeepwellMap.SolarPrice
            + (save.Furnace ? DeepwellMap.FurnacePrice : 0);
        int earnings = save.Credits + spent;
        int remainingRaw = DeepwellMap.Materials.Where(material => material.Hardness > 0)
            .Sum(material => Stock(save, material.Id) * material.Price);
        int reservedRaw = 0;
        bool hasIngot = false;
        foreach (var recipe in DeepwellMap.Recipes)
        {
            int ingots = Stock(save, recipe.Output);
            hasIngot |= ingots > 0;
            int batches = ingots + (save.Job?.Recipe == recipe.Id ? 1 : 0);
            reservedRaw += batches * recipe.Quantity * DeepwellMap.Materials.Single(m => m.Id == recipe.Input).Price;
        }

        // The v1 economy has no grants or refunds. Balance plus installation and gear
        // costs preserves receipts in aggregate. An ingot sale adds 11 or 15 dw
        // to the raw equivalent of the excavated stock consumed by sales.
        int excavatedValue = save.Removed.Sum(cell =>
        {
            var (x, y) = DeepwellMap.Position(cell);
            return DeepwellMap.Material(DeepwellMap.LegacyTile(x, y))?.Price ?? 0;
        });
        int rawEquivalent = excavatedValue - remainingRaw - reservedRaw;
        int premium = earnings - rawEquivalent;
        bool soldIngot = save.Furnace && rawEquivalent > 0 && premium >= 11 &&
            Enumerable.Range(0, premium / 15 + 1).Any(iron => (premium - iron * 15) % 11 == 0);
        return new(earnings > 0, hasIngot || soldIngot, soldIngot);
    }

    internal static int Stock(DeepwellSave save, string id) =>
        save.Pack.GetValueOrDefault(id) + save.Warehouse.GetValueOrDefault(id);

    internal static char ReadCell(int cell)
    {
        var (x, y) = DeepwellMap.Position(cell);
        return DeepwellMap.Tile(x, y);
    }
}
