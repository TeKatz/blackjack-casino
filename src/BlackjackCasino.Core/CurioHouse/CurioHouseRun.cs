namespace BlackjackCasino.Core.CurioHouse;

public sealed record CurioPiece(int Id, int Kind, int Cost, int Condition, bool Genuine, bool Examined);
public sealed record CurioBid(int Item, int? Partner, int Amount, int Counter);
public sealed record CurioBuyer(int Kind, int Budget, CurioBid[] Bids);

public sealed record CurioHouseRun(
    int Version, int Seed, int Day, int Money, int Steps, int Lesson, int Phase, int Visits,
    bool Negotiated, string Story, string Specialty, CurioPiece[] Market, CurioPiece[] Stock)
{
    public const int Capacity = 6;
    public const int DailySteps = 3;
    private static readonly int[] Values = [34, 41, 54, 60, 39, 49];

    public int? HaggleItem { get; init; }
    public int? HagglePartner { get; init; }

    public int Week => (Day - 1) / 7 + 1;
    public int Rent => 75 + (Week - 1) * 22 - (Story == "kept" && Week > 1 ? 8 : 0);
    public int CheckCost => Specialty == "scholar" ? 0 : 2;
    public int BrushCost => Specialty == "restorer" ? 1 : 3;
    public int ClothCost => Specialty == "restorer" ? 2 : 5;

    public static CurioHouseRun Start(int seed) =>
        new(1, seed, 1, 60, DailySteps, 0, 0, 0, false, "unknown", "", [new(10, 0, 16, 43, true, false)], []);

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
            bids.Add(Offer(item.Id, null, price));
            foreach (var partner in Stock.Where(other => other.Id > item.Id && Interested(kind, item.Kind)
                && IsSet(item.Kind, other.Kind)))
            {
                if (item.Examined && partner.Examined && item.Genuine && partner.Genuine)
                    bids.Add(Offer(item.Id, partner.Id, price + Value(partner) + 15));
            }
        }
        return new(kind, budget, [.. bids]);

        CurioBid Offer(int id, int? partner, int price)
        {
            int initial = Math.Min(budget, Math.Max(1, price));
            int counter = Draw(70 + Visits, 5) == 0 ? initial : Math.Min(budget, initial + Math.Max(2, initial / 9));
            return new(id, partner, initial, !Negotiated || (HaggleItem == id && HagglePartner == partner) ? counter : initial);
        }
    }

    private static bool Interested(int buyer, int item) => buyer switch
    {
        0 => item is 2 or 4,
        1 => item is 1 or 3,
        _ => item is 0 or 5
    };

    private static bool IsSet(int a, int b) => (Math.Min(a, b), Math.Max(a, b)) is (2, 4) or (1, 3);

    public CurioHouseRun Apply(string action, int item, int? partner, string? choice)
    {
        var owned = Stock.FirstOrDefault(piece => piece.Id == item);
        return action switch
        {
            "intro" when Lesson == 0 => this with { Lesson = 1 },
            "buy" when Phase == 0 && Lesson >= 1 && (Lesson == 1 || Lesson >= 7) && Stock.Length < Capacity
                => Buy(item),
            "inspect" when Phase < 2 && owned is { Examined: false } && Lesson >= 2 && Steps > 0 && Money >= CheckCost
                => Work(owned with { Examined = true }, CheckCost, 2),
            "brush" when Phase < 2 && owned is { Examined: true, Condition: < 100 } && Lesson >= 3 && Steps > 0 && Money >= BrushCost
                => Work(owned with { Condition = Math.Min(100, owned.Condition + 18) }, BrushCost, 3),
            "cloth" when Phase < 2 && owned is { Examined: true, Condition: < 100 } && Lesson >= 7 && Steps > 0 && Money >= ClothCost
                => Work(owned with { Condition = Math.Min(100, owned.Condition + 30) }, ClothCost, 0),
            "stamp" when Lesson == 4 && owned is { Kind: 0 } => this with { Lesson = 5, Story = "marked" },
            "read" when Lesson == 5 => this with { Lesson = 6 },
            "buyers" when Phase == 0 && Lesson >= 6 => this with { Phase = 1 },
            "haggle" when Phase == 1 && !Negotiated && Buyer().Bids.Any(bid => bid.Item == item && bid.Partner == partner)
                => this with { Negotiated = true, HaggleItem = item, HagglePartner = partner },
            "sell" when Phase == 1 => Sell(item, partner),
            "keep" when Phase == 1 && Lesson == 6 && owned is { Kind: 0 } => this with
                { Lesson = 7, Story = "kept", Stock = Stock.Where(piece => piece.Id != item).ToArray(), Phase = 2 },
            "pass" when Phase == 1 && Lesson >= 7 => NextBuyer(),
            "night" when Lesson >= 7 && Phase < 3 => EndDay(),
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

    private CurioHouseRun Work(CurioPiece item, int cost, int lesson) => this with
    {
        Money = Money - cost, Steps = Steps - 1, Lesson = Lesson == lesson ? Lesson + 1 : Lesson,
        Stock = Stock.Select(piece => piece.Id == item.Id ? item : piece).ToArray()
    };

    private CurioHouseRun Sell(int item, int? partner)
    {
        var bid = Buyer().Bids.FirstOrDefault(offer => offer.Item == item && offer.Partner == partner);
        if (bid is null) return this;
        return NextBuyer() with
        {
            Stock = Stock.Where(piece => piece.Id != item && piece.Id != partner).ToArray(),
            Money = Money + (Negotiated ? bid.Counter : bid.Amount),
            Story = Lesson == 6 ? "sold" : Story,
            Lesson = Math.Max(7, Lesson)
        };
    }

    private CurioHouseRun NextBuyer() => this with
    {
        Visits = Visits + 1, Negotiated = false, HaggleItem = null, HagglePartner = null, Phase = Lesson == 6 || Visits == 1 ? 2 : 1
    };

    private CurioHouseRun EndDay()
    {
        if (Day >= 700) return this with { Phase = 5 };
        if (Day % 7 != 0) return NextDay();
        return Money < Rent ? this with { Phase = 4 } : this with { Money = Money - Rent, Phase = 3 };
    }

    private CurioHouseRun NextDay()
    {
        var morning = this with { Day = Day + 1, Steps = DailySteps, Phase = 0, Visits = 0, Negotiated = false, HaggleItem = null, HagglePartner = null };
        return morning with { Market = morning.Offers() };
    }

    internal bool IsValid() =>
        Version == 1 && Day is >= 1 and <= 700 && Money is >= 0 and <= 1_000_000 &&
        Lesson is >= 0 and <= 7 && Steps is >= 0 and <= DailySteps && Phase is >= 0 and <= 5 && Visits is >= 0 and <= 2 &&
        Story is "unknown" or "marked" or "kept" or "sold" && Specialty is "" or "restorer" or "dealer" or "scholar" &&
        Market is { Length: <= 4 } && Stock is { Length: <= Capacity } &&
        Market.Concat(Stock).All(piece => piece is { Id: > 0 and <= 7003, Kind: >= 0 and < 6, Cost: > 0 and <= 100, Condition: >= 0 and <= 100 }) &&
        Market.Concat(Stock).Select(piece => piece.Id).Distinct().Count() == Market.Length + Stock.Length;
}
