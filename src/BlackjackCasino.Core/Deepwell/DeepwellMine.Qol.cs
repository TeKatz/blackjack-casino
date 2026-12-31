namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellQol(bool FurnaceUpgrade = false, bool FastMode = false, int SolarUpgrades = 0,
    bool Scanner = false, bool ShaftGuide = true)
{
    public Dictionary<string,int> FurnaceInput { get; init; } = [];

    public bool IsValid(DeepwellSave save) => SolarUpgrades is >= 0 and <= 7
        && Enumerable.Range(0, DeepwellMap.PanelSlots).All(slot => !Improved(slot) || save.Solar[slot].HasValue)
        && (!FurnaceUpgrade || save.Furnace && save.Progress?.Produced == true)
        && FurnaceInput is not null && FurnaceInput.All(part => (part.Key is "copper" or "iron") && part.Value is > 0 and <= DeepwellIndustrial.InputLimit)
        && FurnaceInput.Values.Sum() <= DeepwellIndustrial.InputLimit
        && (FurnaceInput.Count == 0 || save.Furnace && save.Industry?.Has("industrialFurnace") != true)
        && (!FastMode || FurnaceUpgrade) && (!Scanner || save.Expedition?.HasRestored(1) == true);

    public bool Improved(int slot) => (SolarUpgrades & (1 << slot)) != 0;
}

public sealed record DeepwellAim(int X, int Y, string? Error);
public sealed record DeepwellRelicHint(string Id, int X, int Y, double Strength);

public sealed partial class DeepwellMine
{
    public const int FurnaceUpgradePrice = 70;
    public const int SolarUpgradePrice = 45;
    public const int ScannerPrice = 95;
    public DeepwellQol Qol => State.Qol ?? new();
    public DeepwellAim? ToolAim { get; private set; }
    public bool CanBuyFurnaceUpgrade => State.Furnace && State.Progress?.Produced == true && !Qol.FurnaceUpgrade;
    public int PanelPower(int slot) => Qol.Improved(slot) ? 5 : 3;
    public DeepwellRelicHint[] RelicHints => new[] {
        RelicHint("lanternHeartBlock",16,52,State.Discovery),
        RelicHint("surveyRelicBlock",DeepwellMap.RelicX,DeepwellMap.RelicY,Expedition.Relic)
    }.OfType<DeepwellRelicHint>().ToArray();

    private DeepwellRelicHint? RelicHint(string id,int x,int y,bool found)
    {
        int dx = x - State.X, dy = y - State.Y;
        int square = dx*dx + dy*dy;
        return found || square >= 64 ? null : new(id,x,y,1 - Math.Sqrt(square)/8);
    }

    internal static DeepwellRecipe ConfigureRecipe(DeepwellRecipe recipe, bool fast) =>
        fast && recipe.Id is "copper" or "iron"
            ? recipe with { Ticks = recipe.Ticks / 2, Power = recipe.Power + 6 }
            : recipe;

    private string? ToolError(int x,int y)
    {
        if (y >= DeepwellMap.PreviousHeight && !Expedition.Calibrated) return "beacon-locked";
        if (y >= DeepwellMap.IndustrialHeight && !Depths.Focus) return "focus-required";
        if (y >= DeepwellFinale.ThermalStart && !LabRestored) return "lab-required";
        char tile = Tile(x,y);
        if (tile is '#' or '.') return "no-target";
        if (!CanTarget(x,y,Expedition.Equipped ? Expedition.Reach : 1)) return "out-of-reach";
        if (DeepwellMap.IsProtected(x,y)) return "surface-rock";
        if (DeepwellMap.RequiresFocus(tile) && (!Expedition.Equipped || !Depths.Focus)) return "focus-required";
        if (!Expedition.Equipped && DeepwellMap.IsHard(tile)) return "hard-rock";
        if (Expedition.Equipped && Expedition.Energy < Expedition.Drain) return "empty-drill";
        if (DeepwellMap.Material(tile) is not null && PackCount >= DeepwellMap.Capacity(State.PackLevel)) return "pack-full";
        return null;
    }

    private bool HandleQol(string action, string? item, int slot, int amount)
    {
        switch (action)
        {
            case "shaft-guide":
                State.Qol = Qol with { ShaftGuide = !Qol.ShaftGuide };
                Commit("setting");
                return true;
            case "furnace-load" or "furnace-unload":
                if (NearFurnace && !Industry.Has("industrialFurnace") && Recipe(item) is { } recipe
                    && (recipe.Id is "copper" or "iron"))
                {
                    bool loading = action == "furnace-load";
                    var from = loading ? State.Pack : Qol.FurnaceInput;
                    var to = loading ? Qol.FurnaceInput : State.Pack;
                    int space = loading ? DeepwellIndustrial.InputLimit-Qol.FurnaceInput.Values.Sum() : DeepwellMap.Capacity(State.PackLevel)-PackCount;
                    int transfer = Math.Min(Math.Max(0,amount),Math.Min(from.GetValueOrDefault(recipe.Input),space));
                    if (transfer == 0) Report("input-unavailable");
                    else
                    {
                        Add(from,recipe.Input,-transfer);
                        Add(to,recipe.Input,transfer);
                        Commit(loading ? "plant-loaded" : "withdrawn",recipe.Input,transfer);
                    }
                }
                return true;
            case "furnace-mode":
                if (NearFurnace && Qol.FurnaceUpgrade)
                {
                    State.Qol = Qol with { FastMode = !Qol.FastMode };
                    Commit("setting");
                }
                return true;
            case "buy" when item is "furnaceSpeed" or "solarUpgrade" or "geoScanner":
                int price = item switch
                {
                    "furnaceSpeed" when (NearFurnace || NearShop) && CanBuyFurnaceUpgrade => FurnaceUpgradePrice,
                    "solarUpgrade" when (NearShop || NearbySolar == slot) && slot >= 0 && slot < DeepwellMap.PanelSlots
                        && State.Solar[slot].HasValue && !Qol.Improved(slot) => SolarUpgradePrice,
                    "geoScanner" when (NearShop || HasDepotService) && Expedition.HasRestored(1) && !Qol.Scanner => ScannerPrice,
                    _ => 0
                };
                if (price == 0) Report("unavailable");
                else if (State.Credits < price) Report("short-funds",item,price-State.Credits);
                else
                {
                    State.Credits -= price;
                    State.Qol = item switch
                    {
                        "furnaceSpeed" => Qol with { FurnaceUpgrade = true },
                        "solarUpgrade" => Qol with { SolarUpgrades = Qol.SolarUpgrades | (1 << slot) },
                        _ => Qol with { Scanner = true }
                    };
                    Commit("bought",item,price);
                }
                return true;
            default: return false;
        }
    }
}
