namespace BlackjackCasino.Core;

// Native profile ledger. Never use a city treasury balance as a redeemable amount.
public sealed record DistrictCityWatermark(long Seconds, long ProductiveSeconds, long Units);
public sealed class DistrictMasteryState
{
    public Dictionary<string, DistrictCityWatermark> Cities { get; set; } = new(StringComparer.Ordinal);
    public Dictionary<string, long> Best { get; set; } = new(StringComparer.Ordinal);
    public HashSet<string> Earned { get; set; } = new(StringComparer.Ordinal);
    public long Xp { get; set; }
    public long ProductiveSeconds { get; set; }
    public decimal Available { get; set; }
    public decimal Paid { get; set; }
    public long Revision { get; set; }
    public string LastClaimId { get; set; } = "";
    public decimal LastClaimAmount { get; set; }
    public DistrictMasteryState Copy() => new()
    {
        Cities = new(Cities, StringComparer.Ordinal), Best = new(Best, StringComparer.Ordinal),
        Earned = new(Earned, StringComparer.Ordinal), Xp = Xp, ProductiveSeconds = ProductiveSeconds,
        Available = Available, Paid = Paid, Revision = Revision, LastClaimId = LastClaimId, LastClaimAmount = LastClaimAmount
    };
    public void Normalize()
    {
        Cities ??= new(StringComparer.Ordinal); Best ??= new(StringComparer.Ordinal); Earned ??= new(StringComparer.Ordinal);
        Xp = Math.Clamp(Xp, 0, 1000000000); ProductiveSeconds = Math.Max(0, ProductiveSeconds);
        Available = Math.Clamp(Available, 0m, 30000m); Paid = Math.Max(0m, Paid);
        Revision = Math.Max(0, Revision); LastClaimId ??= ""; LastClaimAmount = Math.Max(0m, LastClaimAmount);
    }
}
public sealed record DistrictAchievement(string Id, string Fact, long Goal, string Name, string GermanName,
    string Description, string GermanDescription, long Coins, long Xp, string? Reward, bool Endgame);
public sealed record DistrictObservation(string Owner, string CityId, string Mode, long Seconds,
    long ProductiveSeconds, long Units, Dictionary<string,long> Facts);
public sealed record DistrictClaim(string Owner, string RequestId, long ExpectedRevision);
public static class DistrictMastery
{
    public static IReadOnlyList<DistrictAchievement> Achievements { get; } = Array.AsReadOnly(new DistrictAchievement[]
    {
        new("district-phase-2", "phase", 2L, "City chapter 2", "Stadtkapitel 2", "Reach development phase 2 in Career.", "Erreiche Entwicklungsphase 2 in der Karriere.", 240L, 190L, null, false),
        new("district-phase-3", "phase", 3L, "City chapter 3", "Stadtkapitel 3", "Reach development phase 3 in Career.", "Erreiche Entwicklungsphase 3 in der Karriere.", 310L, 235L, null, false),
        new("district-phase-4", "phase", 4L, "City chapter 4", "Stadtkapitel 4", "Reach development phase 4 in Career.", "Erreiche Entwicklungsphase 4 in der Karriere.", 380L, 280L, null, false),
        new("district-phase-5", "phase", 5L, "City chapter 5", "Stadtkapitel 5", "Reach development phase 5 in Career.", "Erreiche Entwicklungsphase 5 in der Karriere.", 450L, 325L, null, false),
        new("district-phase-6", "phase", 6L, "City chapter 6", "Stadtkapitel 6", "Reach development phase 6 in Career.", "Erreiche Entwicklungsphase 6 in der Karriere.", 520L, 370L, null, false),
        new("district-phase-7", "phase", 7L, "City chapter 7", "Stadtkapitel 7", "Reach development phase 7 in Career.", "Erreiche Entwicklungsphase 7 in der Karriere.", 590L, 415L, null, false),
        new("district-phase-8", "phase", 8L, "City chapter 8", "Stadtkapitel 8", "Reach development phase 8 in Career.", "Erreiche Entwicklungsphase 8 in der Karriere.", 660L, 460L, null, false),
        new("district-phase-9", "phase", 9L, "City chapter 9", "Stadtkapitel 9", "Reach development phase 9 in Career.", "Erreiche Entwicklungsphase 9 in der Karriere.", 730L, 505L, null, false),
        new("district-phase-10", "phase", 10L, "City chapter 10", "Stadtkapitel 10", "Reach development phase 10 in Career.", "Erreiche Entwicklungsphase 10 in der Karriere.", 800L, 550L, null, true),
        new("district-phase-11", "phase", 11L, "City chapter 11", "Stadtkapitel 11", "Reach development phase 11 in Career.", "Erreiche Entwicklungsphase 11 in der Karriere.", 870L, 595L, "title-district-planner", true),
        new("district-population-100", "population", 100L, "A New Beginning", "Ein neuer Anfang", "Reach 100 residents in one Career city.", "Erreiche 100 Einwohner in einer Karrierestadt.", 100L, 150L, null, false),
        new("district-population-1000", "population", 1000L, "Growing Community", "Wachsende Gemeinde", "Reach 1,000 residents in one Career city.", "Erreiche 1.000 Einwohner in einer Karrierestadt.", 200L, 250L, null, false),
        new("district-population-10000", "population", 10000L, "City of Opportunity", "Stadt der Chancen", "Reach 10,000 residents in one Career city.", "Erreiche 10.000 Einwohner in einer Karrierestadt.", 400L, 500L, null, false),
        new("district-population-50000", "population", 50000L, "Urban Horizon", "Urbaner Horizont", "Reach 50,000 residents in one Career city.", "Erreiche 50.000 Einwohner in einer Karrierestadt.", 700L, 800L, null, false),
        new("district-population-100000", "population", 100000L, "Metropolitan Life", "Metropolenleben", "Reach 100,000 residents in one Career city.", "Erreiche 100.000 Einwohner in einer Karrierestadt.", 1200L, 1200L, null, false),
        new("district-population-500000", "population", 500000L, "Beyond the Skyline", "Jenseits der Skyline", "Reach 500,000 residents in one Career city.", "Erreiche 500.000 Einwohner in einer Karrierestadt.", 2200L, 2000L, null, true),
        new("district-population-1000000", "population", 1000000L, "Millionaire Metropolis", "Millionenmetropole", "Reach 1,000,000 residents in one Career city.", "Erreiche 1.000.000 Einwohner in einer Karrierestadt.", 4000L, 4000L, "title-district-million", true),
        new("district-landmark-market-square", "landmark-market-square", 1L, "Historic Market Square", "Historischer Marktplatz", "Complete Historic Market Square in Career.", "Vollende das Projekt Historischer Marktplatz in der Karriere.", 120L, 150L, null, false),
        new("district-landmark-water-tower", "landmark-water-tower", 1L, "Historic Water Tower", "Historischer Wasserturm", "Complete Historic Water Tower in Career.", "Vollende das Projekt Historischer Wasserturm in der Karriere.", 120L, 150L, null, false),
        new("district-landmark-botanical-garden", "landmark-botanical-garden", 1L, "Grand Botanical Garden", "Botanischer Garten", "Complete Grand Botanical Garden in Career.", "Vollende das Projekt Botanischer Garten in der Karriere.", 200L, 250L, null, false),
        new("district-landmark-observatory", "landmark-observatory", 1L, "Panorama Observatory", "Panorama-Aussichtsturm", "Complete Panorama Observatory in Career.", "Vollende das Projekt Panorama-Aussichtsturm in der Karriere.", 200L, 250L, null, false),
        new("district-landmark-bus-exchange", "landmark-bus-exchange", 1L, "Central Bus Exchange", "Zentraler Busbahnhof", "Complete Central Bus Exchange in Career.", "Vollende das Projekt Zentraler Busbahnhof in der Karriere.", 280L, 350L, null, false),
        new("district-landmark-quarry", "landmark-quarry", 1L, "Regional Quarry", "Regionaler Steinbruch", "Complete Regional Quarry in Career.", "Vollende das Projekt Regionaler Steinbruch in der Karriere.", 320L, 400L, null, false),
        new("district-landmark-bridge", "landmark-bridge", 1L, "Grand River Bridge", "Große Flussbrücke", "Complete Grand River Bridge in Career.", "Vollende das Projekt Große Flussbrücke in der Karriere.", 520L, 650L, null, false),
        new("district-landmark-dam", "landmark-dam", 1L, "Hydroelectric Dam", "Wasserkraftdamm", "Complete Hydroelectric Dam in Career.", "Vollende das Projekt Wasserkraftdamm in der Karriere.", 680L, 850L, null, false),
        new("district-landmark-freight-hub", "landmark-freight-hub", 1L, "Regional Freight Hub", "Regionales Frachtzentrum", "Complete Regional Freight Hub in Career.", "Vollende das Projekt Regionales Frachtzentrum in der Karriere.", 800L, 1000L, null, true),
        new("district-metro-power", "metro-power", 1L, "Metropolitan Power Complex", "Metropolkraftwerk", "Complete the Metropolitan Power Complex in Career.", "Vollende das Megaprojekt Metropolkraftwerk in der Karriere.", 1800L, 1800L, null, true),
        new("district-metro-water", "metro-water", 1L, "Metropolitan Water Complex", "Metropolwasserwerk", "Complete the Metropolitan Water Complex in Career.", "Vollende das Megaprojekt Metropolwasserwerk in der Karriere.", 1800L, 1800L, null, true),
        new("district-metro-health", "metro-health", 1L, "Metropolitan Health Complex", "Metropolgesundheitszentrum", "Complete the Metropolitan Health Complex in Career.", "Vollende das Megaprojekt Metropolgesundheitszentrum in der Karriere.", 1800L, 1800L, null, true),
        new("district-metro-police", "metro-police", 1L, "Metropolitan Police Complex", "Metropolpolizeizentrum", "Complete the Metropolitan Police Complex in Career.", "Vollende das Megaprojekt Metropolpolizeizentrum in der Karriere.", 1800L, 1800L, null, true),
        new("district-metro-fire", "metro-fire", 1L, "Metropolitan Fire Complex", "Metropolfeuerwehrzentrum", "Complete the Metropolitan Fire Complex in Career.", "Vollende das Megaprojekt Metropolfeuerwehrzentrum in der Karriere.", 1800L, 1800L, null, true),
        new("district-metro-education", "metro-education", 1L, "Metropolitan Education Complex", "Metropolbildungszentrum", "Complete the Metropolitan Education Complex in Career.", "Vollende das Megaprojekt Metropolbildungszentrum in der Karriere.", 1800L, 1800L, null, true),
        new("district-treasury-million", "treasury", 1000000L, "The First Million", "Die erste Million", "Reach $1,000,000 in city treasury in Career.", "Erreiche $1.000.000 in der Stadtkasse der Karriere.", 500L, 500L, null, false),
        new("district-all-land", "land", 25L, "A Region of Your Own", "Eine eigene Region", "Own all 25 land parcels in one Career city.", "Besitze alle 25 Parzellen in einer Karrierestadt.", 1000L, 1000L, null, true),
        new("district-all-landmarks", "landmarks", 9L, "City Architect", "Stadtarchitekt", "Complete all nine landmarks in one Career city.", "Vollende alle neun Landmarken in einer Karrierestadt.", 2000L, 2000L, "title-district-architect", true),
        new("district-all-metros", "metros", 6L, "The Final Skyline", "Die finale Skyline", "Complete all six megastructures in one Career city.", "Vollende alle sechs Megastrukturen in einer Karrierestadt.", 6000L, 6000L, "title-district-skyline", true),
        new("district-research", "research", 1L, "Innovation District", "Innovationsviertel", "Complete the research center in Career.", "Vollende das Forschungszentrum in der Karriere.", 1400L, 1400L, null, true),
        new("district-bus-network", "bus-lines", 10L, "Connected City", "Vernetzte Stadt", "Operate ten active bus lines in one Career city.", "Betreibe zehn aktive Buslinien in einer Karrierestadt.", 700L, 800L, null, false),
        new("district-flights", "flights", 100L, "City Above the Clouds", "Stadt über den Wolken", "Complete 100 recorded flights in one Career city.", "Erreiche 100 erfasste Flüge in einer Karrierestadt.", 900L, 1000L, null, false),
        new("district-operation", "productive-seconds", 3600L, "Working City", "Florierende Stadt", "Operate profitable Career cities for 60 minutes in total.", "Betreibe profitable Karrierestädte insgesamt 60 Minuten.", 800L, 1000L, null, false),
        new("district-dividend", "paid", 10000L, "District Dividend", "District-Dividende", "Transfer 10,000 virtual bankroll dollars from District.", "Übertrage 10.000 virtuelle Bankroll-Dollar aus District.", 900L, 1000L, "title-district-investor", false),
    });
    private static readonly Dictionary<string,long> Limits = Achievements
        .Where(a => a.Fact != "paid" && a.Fact != "productive-seconds").GroupBy(a => a.Fact)
        .ToDictionary(g => g.Key, g => g.Max(a => a.Goal), StringComparer.Ordinal);
    public static string Owner(PlayerProfileState profile) => profile.CreatedAt.UtcDateTime.Ticks.ToString(System.Globalization.CultureInfo.InvariantCulture);
    public static int Level(long xp) => 1 + (int)Math.Sqrt(Math.Max(0, xp) / 300d);
    public static decimal Multiplier(long xp) => Math.Min(2m, 1m + (Level(xp)-1)*.025m);
    public static decimal Capacity(long xp) => Math.Min(30000m, 2000m + Level(xp)*1000m);
    public static long Progress(DistrictMasteryState s, DistrictAchievement a) =>
        a.Fact == "paid" ? (long)Math.Min(a.Goal,s.Paid) :
        a.Fact == "productive-seconds" ? Math.Min(a.Goal,s.ProductiveSeconds) : s.Best.GetValueOrDefault(a.Fact);
    private static void Award(DistrictMasteryState s)
    {
        foreach (var a in Achievements)
            if (Progress(s,a) >= a.Goal && s.Earned.Add(a.Id))
                s.Xp = Math.Min(1000000000, s.Xp + a.Xp);
    }
    public static DistrictMasteryState Observe(DistrictMasteryState current, DistrictObservation o)
    {
        if (o.Mode != "career" || o.CityId is null || o.CityId.Length > 80 || o.CityId.Length < 4 ||
            !o.CityId.All(c => char.IsAsciiLetterOrDigit(c) || c == '-') || o.Seconds < 0 || o.Seconds > 1000000000 ||
            o.ProductiveSeconds < 0 || o.ProductiveSeconds > o.Seconds || o.Units < 0 ||
            o.Units > o.ProductiveSeconds*3 + 1 || o.Facts is null || o.Facts.Count > 64) return current;
        bool known = current.Cities.TryGetValue(o.CityId, out var previous);
        if (!known && current.Cities.Count >= 10000) return current; // Do not evict replay watermarks.
        var old = previous ?? new DistrictCityWatermark(0,0,0);
        // Ignore time rollback, but allow genuinely higher one-time facts from another branch.
        var next = current.Copy();
        bool changed = false;
        foreach (var pair in o.Facts)
        {
            if (!Limits.TryGetValue(pair.Key,out long limit) || pair.Value < 0) continue;
            long value = Math.Min(limit,pair.Value);
            if (value > next.Best.GetValueOrDefault(pair.Key)) { next.Best[pair.Key] = value; changed = true; }
        }
        if (!known || o.Seconds > old.Seconds || o.Seconds == old.Seconds && (o.ProductiveSeconds > old.ProductiveSeconds || o.Units > old.Units))
        {
            long elapsed = Math.Max(0,o.Seconds-old.Seconds);
            long productive = Math.Min(elapsed,Math.Max(0,o.ProductiveSeconds-old.ProductiveSeconds));
            long units = Math.Min(productive*3+Math.Min(1,elapsed),Math.Max(0,o.Units-old.Units));
            long oldXpTime = next.ProductiveSeconds/10;
            next.ProductiveSeconds += productive;
            next.Xp = Math.Min(1000000000,next.Xp + next.ProductiveSeconds/10-oldXpTime);
            next.Available = Math.Min(Capacity(next.Xp), next.Available + units*Multiplier(next.Xp));
            next.Cities[o.CityId] = new(Math.Max(old.Seconds,o.Seconds),Math.Max(old.ProductiveSeconds,o.ProductiveSeconds),Math.Max(old.Units,o.Units));
            changed = true;
        }
        if (!changed) return current;
        Award(next); next.Revision++;
        return next;
    }
    public static bool TryClaim(DistrictMasteryState current, DistrictClaim claim, out DistrictMasteryState next, out decimal amount)
    {
        next = current; amount = 0;
        if (!Guid.TryParse(claim.RequestId,out _)) return false;
        if (current.LastClaimId == claim.RequestId) { amount = current.LastClaimAmount; return true; }
        if (claim.ExpectedRevision != current.Revision || current.Available < 1m) return false;
        next = current.Copy(); amount = decimal.Floor(next.Available*100m)/100m;
        next.Available -= amount; next.Paid += amount; next.Revision++;
        next.LastClaimId = claim.RequestId; next.LastClaimAmount = amount; Award(next); return true;
    }
    public static object Snapshot(PlayerProfileState profile, bool eligible)
    {
        var s = profile.DistrictMastery; int level = Level(s.Xp);
        return new
        {
            Owner = Owner(profile), Eligible = eligible, s.Xp, Level = level,
            LevelStart = 300L*(level-1)*(level-1), NextLevel = 300L*level*level,
            Multiplier = Multiplier(s.Xp), Capacity = Capacity(s.Xp), s.Available, s.Paid, s.Revision,
            Cities = s.Cities.Count, s.ProductiveSeconds,
            Achievements = Achievements.Select(a => new
            {
                a.Id,a.Name,a.GermanName,a.Description,a.GermanDescription,a.Goal,a.Coins,a.Xp,
                Progress = Progress(s,a), Complete = s.Earned.Contains(a.Id),
                Claimed = profile.ClaimedChallengeIds.Contains(a.Id),
                Reward = a.Reward is null ? null : CosmeticCatalog.Get(a.Reward).Name
            }).ToArray()
        };
    }
}
