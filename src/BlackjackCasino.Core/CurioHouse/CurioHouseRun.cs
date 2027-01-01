namespace BlackjackCasino.Core.CurioHouse;

public sealed record CurioPiece(int Id, int Kind, int Cost, int Condition, bool Genuine, bool Examined)
{
    public int? Soil { get; init; }
    public int Wear => Soil ?? Math.Clamp(104 - Condition, 0, 65);
    public int RestorationCost { get; init; }
    public bool CostHistoryKnown { get; init; } = true;
    public int? BenchU { get; init; }
    public int? BenchV { get; init; }
}
public sealed record CurioTreatment(string Action, int Cost, int Minutes, int Condition, int Wear, int Value, string? Block);
public sealed record CurioPlacement(int U, int V);
public sealed record CurioBid(int Item, int? Partner, int Amount, int Counter, bool Interested, int CostBasis, bool CostHistoryKnown);
public sealed record CurioBuyer(int Kind, int Budget, CurioBid[] Bids);

public sealed record CurioHouseRun(
    int Version, int Seed, int Day, int Money, int Steps, int Lesson, int Phase, int Visits,
    bool Negotiated, string Story, string Specialty, CurioPiece[] Market, CurioPiece[] Stock)
{
    public const int Capacity = 6;
    private const int LegacyDailySteps = 3;
    public const int DailyMinutes = 360;
    public const int BrushMinutes = 15;
    public int RepairMinutes => Specialty == "scholar" ? 20 : 30;
    public int Minutes { get; init; } = DailyMinutes;
    public Dictionary<string, CurioPlacement> Tools { get; init; } = [];
    private static readonly int[] Values = [34, 41, 54, 60, 39, 49];

    public int? HaggleItem { get; init; }
    public int? HagglePartner { get; init; }

    public int Week => (Day - 1) / 7 + 1;
    public int Rent => 75 + (Week - 1) * 22 - (Story == "kept" && Week > 1 ? 8 : 0);
    public int BrushCost => Specialty == "restorer" ? 1 : 3;
    public int ClothCost => Specialty == "restorer" ? 2 : 5;

    public static CurioHouseRun Start(int seed) =>
        new(3, seed, 1, 60, 0, 0, 0, 0, false, "unknown", "", [new(10, 0, 16, 43, true, false)], []);

    private int Draw(int index, int range)
    {
        // Indexed draws make every day's stock reproducible across saves and resumes.
        uint value = unchecked((uint)Seed + (uint)Day * 0x9E3779B9u + (uint)index * 0x85EBCA6Bu);
        value = (value ^ (value >> 16)) * 0x7FEB352Du;
        value = (value ^ (value >> 15)) * 0x846CA68Bu;
        return (int)((value ^ (value >> 16)) % (uint)range);
    }

    private CurioPiece[] Offers() => Enumerable.Range(0, 6)
        .OrderBy(kind => Draw(kind + 10, 100000)).Take(4).Select((kind, index) =>
        {
            int condition = 36 + Draw(kind + 20, 52);
            bool genuine = Draw(kind + 30, 7) != 0;
            int noisyEstimate = Values[kind] * (45 + condition / 2) / 100 + Draw(kind + 40, 11) - 5;
            if (!genuine) noisyEstimate /= 2;
            return new CurioPiece(Day * 10 + index, kind,
                Math.Max(7, noisyEstimate * 2 / 3 - (Specialty == "dealer" ? 4 : 0)), condition, genuine, false);
        }).ToArray();

    public static int Value(CurioPiece item) =>
        Values[item.Kind] * (42 + item.Condition * 58 / 100) / 100 * (item.Genuine ? 100 : 43) / 100;

    public CurioBuyer Buyer()
    {
        int kind = Lesson < 7 ? 2 : (Day + Visits) % 3;
        int budget = Lesson < 7 ? 45 : (kind == 2 ? 40 : 72) + Draw(55 + Visits, 29) + Week * 6 + (Story == "sold" && kind == 2 ? 10 : 0);
        List<CurioBid> bids = [];
        foreach (var item in Stock)
        {
            int price = Math.Max(1, Value(item) * (Interested(kind, item.Kind) ? 106 : 76) / 100);
            if (!item.Examined) price = price * 85 / 100;
            bids.Add(Offer(item, null, price));
            foreach (var partner in Stock.Where(other => other.Id > item.Id && Interested(kind, item.Kind)
                && IsSet(item.Kind, other.Kind)))
            {
                if (item.Examined && partner.Examined && item.Genuine && partner.Genuine)
                    bids.Add(Offer(item, partner, price + Value(partner) + 15));
            }
        }
        return new(kind, budget, [.. bids]);

        CurioBid Offer(CurioPiece item, CurioPiece? partner, int price)
        {
            int initial = Math.Min(budget, Math.Max(1, price));
            int counter = Draw(70 + Visits, 5) == 0 ? initial : Math.Min(budget, initial + Math.Max(2, initial / 9));
            return new(item.Id, partner?.Id, initial,
                !Negotiated || (HaggleItem == item.Id && HagglePartner == partner?.Id) ? counter : initial,
                Interested(kind, item.Kind), item.Cost + item.RestorationCost + (partner?.Cost ?? 0) + (partner?.RestorationCost ?? 0),
                item.CostHistoryKnown && (partner?.CostHistoryKnown ?? true));
        }
    }

    private static bool Interested(int buyer, int item) => buyer switch
    {
        0 => item is 2 or 4,
        1 => item is 1 or 3,
        _ => item is 0 or 5
    };

    private static bool IsSet(int a, int b) => (Math.Min(a, b), Math.Max(a, b)) is (2, 4) or (1, 3);

    public CurioHouseRun Apply(string action, int item, int? partner, string? choice, int? u = null, int? v = null)
    {
        var owned = Stock.FirstOrDefault(piece => piece.Id == item);
        return action switch
        {
            "intro" when Lesson == 0 => this with { Lesson = 1 },
            "buy" when Phase == 0 && Lesson >= 1 && Stock.Length < Capacity => Buy(item),
            "decline" when Phase == 0 && Lesson >= 1 && Market.Any(offer => offer.Id == item)
                => this with { Market = Market.Where(offer => offer.Id != item).ToArray() },
            "place" when Phase < 3 && owned is not null && u is >= 0 and <= 1000 && v is >= 0 and <= 1000
                && (u != owned.BenchU || v != owned.BenchV)
                => Update(owned with { BenchU = u, BenchV = v }),
            "place-tool" when Phase < 3 && choice is "inspect" or "brush" or "cloth"
                && u is >= 0 and <= 1000 && v is >= 0 and <= 1000 =>
                this with { Tools = new(Tools) { [choice] = new(u.Value, v.Value) } },
            "inspect" when Phase < 3 && owned is { Examined: false } && Lesson >= 2
                => Update(owned with { Examined = true }) with { Lesson = Math.Max(3, Lesson) },
            "brush" or "cloth" when owned is not null
                && Treatment(action, owned) is { Block: null } treatment
                => Work(owned with { Condition = treatment.Condition, Soil = treatment.Wear,
                    RestorationCost = owned.RestorationCost + treatment.Cost }, treatment.Cost, treatment.Minutes),
            "stamp" when Lesson >= 3 && Story == "unknown" && owned is { Kind: 0, Examined: true }
                => this with { Lesson = Lesson < 7 ? 5 : Lesson, Story = "marked" },
            "read" when Lesson == 5 => this with { Lesson = 6 },
            "buyers" when Phase == 0 && Lesson >= 2 && Stock.Length > 0 => this with { Phase = 1, Lesson = Lesson == 5 ? 6 : Lesson },
            "haggle" when Phase == 1 && !Negotiated && Buyer().Bids.Any(bid => bid.Item == item && bid.Partner == partner)
                => this with { Negotiated = true, HaggleItem = item, HagglePartner = partner },
            "sell" when Phase == 1 => Sell(item, partner),
            "keep" when Phase == 1 && Story == "marked" && owned is { Kind: 0 } => this with
                { Lesson = 7, Story = "kept", Stock = Stock.Where(piece => piece.Id != item).ToArray(), Phase = 2, Negotiated = false, HaggleItem = null, HagglePartner = null },
            "pass" when Phase == 1 && Lesson >= 2 => NextBuyer(),
            "night" when Lesson >= 1 && Phase < 3 => EndDay(),
            "specialize" when Phase == 3 && choice is "restorer" or "dealer" or "scholar"
                => (this with { Specialty = choice }).NextDay(),
            _ => this
        };
    }

    private CurioHouseRun Buy(int item)
    {
        var offer = Market.FirstOrDefault(piece => piece.Id == item);
        if (offer is null || offer.Cost > Money) return this;
        return this with { Money = Money - offer.Cost, Market = Market.Where(piece => piece.Id != item).ToArray(),
            Stock = [.. Stock, offer], Lesson = Lesson == 1 ? 2 : Lesson };
    }

    private CurioHouseRun Update(CurioPiece item) =>
        this with { Stock = Stock.Select(piece => piece.Id == item.Id ? item : piece).ToArray() };

    public CurioTreatment Treatment(string action, CurioPiece item)
    {
        bool clean = action == "brush";
        int cost = clean ? BrushCost : ClothCost;
        int minutes = clean ? BrushMinutes : RepairMinutes;
        string? block = Phase >= 3 ? "closed"
            : !item.Examined ? "unexamined"
            : clean && item.Wear == 0 || !clean && item.Condition == 100 ? "finished"
            : !clean && item.Wear > 0 ? "dirty"
            : Money < cost && Minutes < minutes ? "resources"
            : Money < cost ? "money"
            : Minutes < minutes ? "time" : null;
        var result = item with { Condition = Math.Min(100, item.Condition + (clean ? 18 : 30)), Soil = clean ? 0 : item.Wear };
        return new(action, cost, minutes, result.Condition, result.Wear, Value(result), block);
    }

    private CurioHouseRun Work(CurioPiece item, int cost, int minutes) =>
        Update(item) with { Money = Money - cost, Minutes = Minutes - minutes };

    internal CurioHouseRun Upgrade() => Version switch
    {
        1 => this with { Version = 3, Minutes = DailyMinutes - (LegacyDailySteps - Steps) * 30, Steps = 0,
            Stock = Stock.Select(piece => piece with { CostHistoryKnown = !piece.Examined }).ToArray() },
        2 => this with { Version = 3,
            Stock = Stock.Select(piece => piece with { CostHistoryKnown = piece.Soil != 0 }).ToArray() },
        _ => this
    };

    private CurioHouseRun Sell(int item, int? partner)
    {
        var bid = Buyer().Bids.FirstOrDefault(offer => offer.Item == item && offer.Partner == partner);
        if (bid is null) return this;
        return NextBuyer() with
        {
            Stock = Stock.Where(piece => piece.Id != item && piece.Id != partner).ToArray(),
            Money = Money + (Negotiated ? bid.Counter : bid.Amount),
            Story = Story == "marked" && Stock.Any(piece => piece.Kind == 0 && (piece.Id == item || piece.Id == partner)) ? "sold" : Story,
            Lesson = Math.Max(7, Lesson)
        };
    }

    private CurioHouseRun NextBuyer() => this with
    {
        Visits = Visits + 1, Negotiated = false, HaggleItem = null, HagglePartner = null, Phase = Lesson < 7 || Visits == 1 ? 2 : 1
    };

    private CurioHouseRun EndDay()
    {
        if (Day >= 700) return this with { Phase = 5 };
        if (Day % 7 != 0) return NextDay();
        return Money < Rent ? this with { Phase = 4 } : this with { Money = Money - Rent, Phase = 3 };
    }

    private CurioHouseRun NextDay()
    {
        var morning = this with { Day = Day + 1, Minutes = DailyMinutes, Phase = 0, Visits = 0, Negotiated = false, HaggleItem = null, HagglePartner = null };
        return morning with { Market = morning.Offers() };
    }

    internal bool IsValid() =>
        (Version == 1 && Steps is >= 0 and <= LegacyDailySteps || Version is 2 or 3 && Minutes is >= 0 and <= DailyMinutes) && Day is >= 1 and <= 700 && Money is >= 0 and <= 1_000_000 &&
        Lesson is >= 0 and <= 7 && Phase is >= 0 and <= 5 && Visits is >= 0 and <= 2 &&
        Story is "unknown" or "marked" or "kept" or "sold" && Specialty is "" or "restorer" or "dealer" or "scholar" &&
        Tools is { Count: <= 3 } && Tools.All(entry => entry.Key is "inspect" or "brush" or "cloth"
            && entry.Value is { U: >= 0 and <= 1000, V: >= 0 and <= 1000 }) &&
        Market is { Length: <= 4 } && Stock is { Length: <= Capacity } &&
        Market.Concat(Stock).All(piece => piece is { Id: > 0 and <= 7003, Kind: >= 0 and < 6, Cost: > 0 and <= 100, RestorationCost: >= 0 and <= 1000, Condition: >= 0 and <= 100, Soil: null or (>= 0 and <= 65), BenchU: null or (>= 0 and <= 1000), BenchV: null or (>= 0 and <= 1000) }
            && piece.BenchU.HasValue == piece.BenchV.HasValue) &&
        Market.Concat(Stock).Select(piece => piece.Id).Distinct().Count() == Market.Length + Stock.Length;
}
