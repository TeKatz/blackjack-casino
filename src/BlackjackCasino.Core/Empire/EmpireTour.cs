namespace BlackjackCasino.Core.Empire;

public sealed record EmpireVenue(string Name, string Anchor, int AnchorLevel, string Partner,
    int PartnerLevel, int Levels, int Prestige, decimal Budget);

public sealed record EmpireProject(EmpireVenue Venue, int Index, int Phase, int Circuit,
    int AnchorLevel, int PartnerLevel, int Levels, int Taps, decimal Passive, decimal Price,
    int Reward, bool Ready, string Guest, int RequiredLinks, bool ExtraStar);

public static class EmpireTour
{
    // One opening, residency and gala per destination. Order is saved progress.
    public static IReadOnlyList<EmpireVenue> Venues { get; } = Array.AsReadOnly<EmpireVenue>(
    [
        new("Neon Pier", "cashier", 1, "slots", 1, 2, 0, 60m),
        new("Velvet Arcade", "slots", 3, "tables", 2, 7, 0, 750m),
        new("Blue Note", "bar", 2, "tables", 3, 12, 0, 4_000m),
        new("Riviera Palace", "roulette", 3, "slots", 4, 18, 0, 30_000m),
        new("Kingsbridge", "poker", 3, "tables", 5, 23, 1, 120_000m),
        new("Aurora Theatre", "stage", 4, "bar", 5, 30, 2, 850_000m),
        new("Jade Gardens", "vip", 4, "poker", 5, 38, 3, 4_000_000m),
        new("Onyx Exchange", "high-limit", 4, "roulette", 6, 45, 4, 18_000_000m),
        new("Mirage Resort", "hotel", 5, "stage", 6, 54, 6, 95_000_000m),
        new("Fortuna Reserve", "vault", 5, "high-limit", 6, 64, 8, 460_000_000m),
        new("Cloud Nine", "penthouse", 5, "vip", 7, 75, 10, 2_500_000_000m),
        new("Crown Summit", "penthouse", 6, "hotel", 7, 88, 12, 15_000_000_000m),
    ]);

    public static IReadOnlyList<string> Departments { get; } = Array.AsReadOnly<string>(
        ["dealers", "operations", "architects", "promoters", "concierge", "finance"]);
    public const int MaxRank = 5;
    public const int MaxSteps = 1_000_000;
    public const int MaxCharge = 150;
    public const int ActionCost = 50;
    public static bool IsPower(string? id) => id is "rush" or "permit" or "settlement" or "refill";
    public static bool IsDepartment(string? id) => id != null && Departments.Contains(id);

    public static Dictionary<string, int> NormalizeRanks(Dictionary<string, int>? ranks) =>
        Departments.ToDictionary(id => id, id => Math.Clamp(ranks?.GetValueOrDefault(id) ?? 0, 0, MaxRank));
}

public sealed partial class EmpireService
{
    public int TourStep => state.TourStep;
    public int Stars => state.Stars;
    public int Charge => state.Charge;
    public int Rush => state.Rush;
    public int Permits => state.Permits;
    public int TourTaps => state.TourTaps;
    public decimal TourIncome => state.TourIncome;
    public int Rank(string id) => state.Departments.GetValueOrDefault(id);
    // A residency equips one venue's signature rule. The second partner
    // venue strengthens it without opening another slot.
    public string Residency => state.Residency;
    public int Signature(string id) => Residency != id ? 0 : TourStep >=
        (EmpireTour.Departments.TakeWhile(x => x != id).Count() + 7) * 3 ? 2 : 1;

    public EmpireActionResult Book(string? id, DateTimeOffset now)
    {
        if (!Started || id is null || id == Residency || !EmpireTour.Departments.Take(TourStep / 3).Contains(id))
            return new(false, "Residency unavailable.");
        Accrue(now);
        state = state with { Residency = id };
        return new(true, "Residency booked.");
    }

    public int RushLength => 25 + 5 * Rank("promoters");
    public int SettlementSeconds => 45 + 15 * Rank("finance") + 30 * Signature("finance");
    public int PermitCount => 3 + Rank("concierge");
    public int TourBonus => Math.Min(100, TourStep / 3 * 2);

    public EmpireProject Project
    {
        get
        {
            int count = EmpireTour.Venues.Count;
            int circuit = TourStep / (3 * count);
            int index = circuit == 0 ? TourStep / 3 : (TourStep / 3 + circuit * 5) % count;
            int phase = TourStep % 3;
            var venue = EmpireTour.Venues[index];
            int anchor = circuit == 0 ? venue.AnchorLevel + phase : 8;
            int partner = circuit == 0 ? venue.PartnerLevel + (phase == 2 ? 1 : 0) : 8;
            int levels = circuit == 0 ? venue.Levels + 2 * phase : Math.Min(96, 88 + phase * 3 + circuit);
            decimal budget = circuit == 0 ? venue.Budget : 20_000_000_000m * Math.Min(100, circuit);
            decimal price = budget * (phase == 0 ? 1 : phase == 1 ? 2 : 4);
            int taps = (20 + 10 * index + phase * 20) * (1 + Math.Min(6, circuit));
            decimal passive = price * 2;
            bool ready = Started && TourStep < EmpireTour.MaxSteps && Prestige >= venue.Prestige
                && Level(venue.Anchor) >= anchor && Level(venue.Partner) >= partner
                && TotalLevels >= levels && Credits >= price && (TourTaps >= taps || TourIncome >= passive);
            // Rotate the guest room as the tour advances, even on repeat visits.
            int available = circuit > 0 ? count : Math.Min(count, index + 2);
            string guest = EmpireCatalog.Buildings.Take(available)
                .Where(b => b.Id != venue.Anchor).ElementAt((phase + circuit + index) % (available - 1)).Id;
            int requiredLinks = circuit > 0 ? 8 + phase : Math.Min(8, index + 1);
            bool extra = Level(guest) > 0 && Level(venue.Anchor) > 0
                && Adjacent(venue.Anchor, guest) && Links >= requiredLinks;
            return new(venue, index, phase, circuit, anchor, partner, levels, taps, passive,
                price, phase + 1 + (extra ? 1 : 0), ready, guest, requiredLinks, extra);
        }
    }

    public EmpireActionResult Invest(DateTimeOffset now)
    {
        Accrue(now);
        var project = Project;
        if (!project.Ready) return new(false, "Tour goals incomplete.");
        state = state with
        {
            Credits = Credits - project.Price, TourStep = TourStep + 1,
            Stars = Stars + project.Reward, TourTaps = 0, TourIncome = 0m,
        };
        return new(true, "Tour investment complete.");
    }

    public EmpireActionResult Train(string? id, DateTimeOffset now)
    {
        if (!Started || id is null || !EmpireTour.IsDepartment(id) || Rank(id) >= EmpireTour.MaxRank
            || Stars < Rank(id) + 1) return new(false, "Department unavailable.");
        Accrue(now);
        int next = Rank(id) + 1;
        state = state with
        {
            Stars = Stars - next,
            Departments = new Dictionary<string, int>(state.Departments) { [id] = next },
        };
        return new(true, "Department improved.");
    }

    public bool CanActivate(string? id) => Started && (id == "refill"
        ? Stars >= 2 && TourStep >= 36 && Charge == 0
        : Charge >= EmpireTour.ActionCost && (id switch
    {
        "rush" => Rush == 0,
        "permit" => Permits == 0 && TotalLevels >= 7 && TotalLevels < 96,
        "settlement" => TotalLevels >= 12 && CreditsPerSecond > 0m && Credits < EmpireCatalog.MaximumCredits,
        _ => false,
    }));

    public EmpireActionResult Activate(string? id, DateTimeOffset now)
    {
        Accrue(now);
        if (!CanActivate(id)) return new(false, "Action unavailable.");
        decimal income = id == "settlement" ? CreditsPerSecond * SettlementSeconds : 0m;
        state = state with
        {
            Charge = id == "refill" ? EmpireTour.MaxCharge : Charge - EmpireTour.ActionCost,
            Stars = id == "refill" ? Stars - 2 : Stars,
            Rush = id == "rush" ? RushLength : Rush,
            Permits = id == "permit" ? PermitCount : Permits,
            Credits = Add(Credits, income), LifetimeCredits = Add(LifetimeCredits, income),
            RunCredits = Add(RunCredits, income),
        };
        ReconcileProgression();
        return new(true, "Action activated.");
    }
}
