using BlackjackCasino.Core.Sudoku;
using BlackjackCasino.Core.Memory;
using BlackjackCasino.Core.WordSearch;
using BlackjackCasino.Core.LoungePuzzles;
using BlackjackCasino.Core.TowerDefense;

namespace BlackjackCasino.Core;

/// <summary>Earned points remain permanent, independently of redemptions.
/// Counter watermarks prevent duplicate awards and survive missing source data.</summary>
public sealed class LoungeMasteryState
{
    public Dictionary<string, long> Observed { get; set; } = new(StringComparer.Ordinal);
    public Dictionary<string, long> GamePoints { get; set; } = new(StringComparer.Ordinal);
    public long Spent { get; set; }
    public decimal LifetimePayout { get; set; }
    public int BalanceVersion { get; set; } = 1;
    public long Total => GamePoints.Values.Sum();
    public long Available => Math.Max(0, Total - Spent);
    public void Normalize()
    {
        Observed ??= new(StringComparer.Ordinal);
        GamePoints ??= new(StringComparer.Ordinal);
        foreach (string key in Observed.Keys.ToArray()) Observed[key] = Math.Max(0, Observed[key]);
        foreach (string key in GamePoints.Keys.ToArray()) GamePoints[key] = Math.Max(0, GamePoints[key]);
        Spent = Math.Max(0, Spent);
        LifetimePayout = Math.Max(0, LifetimePayout);
        BalanceVersion = Math.Max(1, BalanceVersion);
    }
    public LoungeMasteryState Copy() => new()
    {
        Observed = new(Observed, StringComparer.Ordinal), GamePoints = new(GamePoints, StringComparer.Ordinal),
        Spent = Spent, LifetimePayout = LifetimePayout, BalanceVersion = BalanceVersion
    };
}

public sealed record MasteryObservation(string Key, long Count, long PointsPerUnit);
public sealed record MasterySources(PlayerProfileState Profile, IReadOnlyList<MemoryCompletionRecord> Memory,
    IReadOnlyList<WordSearchCompletionRecord> Words, PuzzleStudioProgress Studio);
public sealed record MasteryProvider(string Id, string English, string German,
    Func<MasterySources, IEnumerable<MasteryObservation>> Observe);
public sealed record MasteryGameSnapshot(string Id, string English, string German, long Points,
    int Level, long LevelStart, long NextLevel);
public sealed record LoungeMasterySnapshot(long Total, long Available, long Spent, decimal LifetimePayout,
    int ExchangeRate, int BalanceVersion, IReadOnlyList<MasteryGameSnapshot> Games);

public static class LoungeMastery
{
    public const int ExchangeRate = 5;
    public const int BalanceVersion = 1;
    private static MasteryObservation M(string key, long count, long points) => new(key, count, points);
    public static long SudokuPoints(SudokuDifficulty difficulty) => difficulty switch
    {
        SudokuDifficulty.Relaxed => 20, SudokuDifficulty.Easy => 40, SudokuDifficulty.Medium => 80,
        SudokuDifficulty.Hard => 140, SudokuDifficulty.Expert => 220, SudokuDifficulty.Master => 350, _ => 0
    };
    public static long JigsawPoints(int count) => count switch
    {
        24 => 30, 48 => 65, 96 => 140, 150 => 240, 300 => 550,
        500 => 1000, 750 => 1650, 1000 => 2400, _ => 0
    };
    public static long MemoryPoints(MemoryDifficulty difficulty) => difficulty switch
    {
        MemoryDifficulty.Easy => 15, MemoryDifficulty.Normal => 35, MemoryDifficulty.Hard => 65,
        MemoryDifficulty.Expert => 110, MemoryDifficulty.Master => 165, _ => 0
    };
    public static long WordPoints(WordSearchDifficulty difficulty) => difficulty switch
    {
        WordSearchDifficulty.Relaxed => 15, WordSearchDifficulty.Easy => 25, WordSearchDifficulty.Medium => 40,
        WordSearchDifficulty.Hard => 60, WordSearchDifficulty.Expert => 85, WordSearchDifficulty.Master => 120, _ => 0
    };

    // Adding a game requires its own provider and authoritative facts, not an engine or Exchange change.
    public static IReadOnlyList<MasteryProvider> Providers { get; } = Array.AsReadOnly(new MasteryProvider[]
    {
        new("sudoku", GameIdentityCatalog.Name("sudoku"), GameIdentityCatalog.Name("sudoku", true), Sudoku),
        new("solitaire", GameIdentityCatalog.Name("solitaire"), GameIdentityCatalog.Name("solitaire", true), Solitaire),
        new("word-search", GameIdentityCatalog.Name("word-search"), GameIdentityCatalog.Name("word-search", true), Words),
        new("memory", GameIdentityCatalog.Name("memory"), GameIdentityCatalog.Name("memory", true), Memory),
        new("jigsaw", GameIdentityCatalog.Name("jigsaw"), GameIdentityCatalog.Name("jigsaw", true), Jigsaw),
        new("tales-backroom", GameIdentityCatalog.Name("tales-backroom"), GameIdentityCatalog.Name("tales-backroom", true), Adventure),
        new("tower-defense", GameIdentityCatalog.Name("tower-defense"), GameIdentityCatalog.Name("tower-defense", true), Bastion),
        new("minesweeper", GameIdentityCatalog.Name("minesweeper"), GameIdentityCatalog.Name("minesweeper", true), Sweep),
        new("nonograms", GameIdentityCatalog.Name("nonograms"), GameIdentityCatalog.Name("nonograms", true), s => Studio(s, "nonograms")),
        new("mahjong", GameIdentityCatalog.Name("mahjong"), GameIdentityCatalog.Name("mahjong", true), s => Studio(s, "mahjong")),
        new("chess", GameIdentityCatalog.Name("chess"), GameIdentityCatalog.Name("chess", true), s =>
            [M("easy",s.Profile.Chess.EasyWins,40),M("normal",s.Profile.Chess.NormalWins,90),
             M("hard",s.Profile.Chess.HardWins,180),M("expert",s.Profile.Chess.ExpertWins,320)]),
        // Finite campaign: only new permanent stars grant MP, never repeated clears or Cozy wins.
        new("jewels", GameIdentityCatalog.Name("jewels"), GameIdentityCatalog.Name("jewels", true), s =>
            [M("campaign-stars", Jewels.JewelProgress.Stars(s.Profile.Jewels), 30)]),
    });

    private static IEnumerable<MasteryObservation> Sudoku(MasterySources s)
    {
        var a = s.Profile.Sudoku;
        yield return M("relaxed", a.RelaxedCompleted, SudokuPoints(SudokuDifficulty.Relaxed));
        yield return M("easy", a.EasyCompleted, SudokuPoints(SudokuDifficulty.Easy));
        yield return M("medium", a.MediumCompleted, SudokuPoints(SudokuDifficulty.Medium));
        yield return M("hard", a.HardCompleted, SudokuPoints(SudokuDifficulty.Hard));
        yield return M("expert", a.ExpertCompleted, SudokuPoints(SudokuDifficulty.Expert));
        yield return M("master", a.MasterCompleted, SudokuPoints(SudokuDifficulty.Master));
        yield return M("daily", a.DailyCompleted, 15);
        yield return M("no-hint", a.NoHintCompletions, 10);
        yield return M("master-no-hint-extra", a.MasterNoHintCompletions, 78);
        var v = s.Profile.SudokuVariants;
        foreach (var pair in v.PerDifficulty)
        {
            if (!SudokuVariantLibrary.TryParseKey(pair.Key, out string mode, out SudokuDifficulty difficulty, out int size)) continue;
            long points = SudokuPoints(difficulty);
            points = mode switch { "samurai" => points * 3, "killer" => points * 3 / 2,
                "mini" => Math.Max(5, points / (size == 4 ? 4 : 2)), _ => points * 5 / 4 };
            yield return M("variant:" + pair.Key, pair.Value, points);
        }
        yield return M("variant-no-hint", v.NoHintCompletions, 10);
    }

    private static IEnumerable<MasteryObservation> Solitaire(MasterySources s)
    {
        var a = s.Profile.Solitaire;
        return [M("klondike",a.KlondikeWins,100),M("freecell",a.FreeCellWins,100),
            M("spider1",a.SpiderOneSuitWins,120),M("spider2",a.SpiderTwoSuitWins,220),
            M("spider4",a.SpiderFourSuitWins,400),M("pyramid",a.PyramidWins,75),
            M("golf",a.GolfWins,60),M("tripeaks",a.TriPeaksWins,70)];
    }

    private static IEnumerable<MasteryObservation> Memory(MasterySources s)
    {
        // Only native receipts also present in the profile's deduplication ledger qualify.
        var records = s.Memory.Where(x => s.Profile.Memory.RecordedGameIds.Contains(x.GameId))
            .DistinctBy(x => x.GameId).ToArray();
        foreach (MemoryDifficulty d in Enum.GetValues<MemoryDifficulty>())
        {
            var group = records.Where(x => x.Difficulty == d).ToArray();
            long points = MemoryPoints(d);
            yield return M(d.ToString(), group.LongLength, points);
            yield return M(d + ":perfect", group.LongCount(x => x.Perfect), Math.Max(1,points / 4));
        }
    }

    private static IEnumerable<MasteryObservation> Words(MasterySources s)
    {
        var records = s.Words.Where(x => s.Profile.WordSearch.RecordedPuzzleIds.Contains(x.PuzzleId))
            .DistinctBy(x => x.PuzzleId).ToArray();
        foreach (WordSearchDifficulty d in Enum.GetValues<WordSearchDifficulty>())
        {
            var group = records.Where(x => x.Difficulty == d).ToArray();
            long points = WordPoints(d);
            yield return M(d.ToString(), group.LongLength, points);
            yield return M(d + ":no-hint", group.LongCount(x => x.HintsUsed == 0), Math.Max(1,points / 4));
        }
    }

    private static IEnumerable<MasteryObservation> Jigsaw(MasterySources s) =>
        s.Profile.Jigsaw.CompletedBySize.Where(x => JigsawPoints(x.Key) > 0)
            .Select(x => M(x.Key.ToString(System.Globalization.CultureInfo.InvariantCulture), x.Value, JigsawPoints(x.Key)));

    private static IEnumerable<MasteryObservation> Sweep(MasterySources s)
    {
        var a = s.Profile.Minesweeper;
        return [M("easy",a.EasyWins,35),M("standard",a.StandardWins,95),M("expert",a.ExpertWins,200),
            M("no-scan",a.NoScanWins,12),M("fast-expert",a.FastExpertWins,20)];
    }

    private static IEnumerable<MasteryObservation> Bastion(MasterySources s)
    {
        var a = s.Profile.TowerDefense;
        yield return M("waves", a.WavesCleared, 8);
        yield return M("victories", a.Victories, 65);
        yield return M("perfect", a.PerfectVictories, 50);
        yield return M("minimal", a.MinimalVictories, 25);
        foreach (string stage in TowerDefenseGame.Stages)
        {
            int extra = stage switch { "frost" => 3, "ruins" => 6, "citadel" => 10, _ => 0 };
            yield return M("stage-waves:" + stage, a.MasteryWavesByStage?.GetValueOrDefault(stage) ?? 0, extra);
            yield return M("best:" + stage, a.BestWaves.GetValueOrDefault(stage), 5 + extra);
            yield return M("clear:" + stage, a.CompletedStages.Contains(stage) ? 1 : 0, TdMastery.StageWaves(stage) * 8);
        }
    }

    private static IEnumerable<MasteryObservation> Adventure(MasterySources s)
    {
        var a = s.Profile.Adventure;
        yield return M("runs", a.RunsCompleted, 200);
        foreach (var pair in a.MasteryRunsByAdventure)
            yield return M("campaign:" + pair.Key, pair.Value, pair.Key switch
            { "dead-mans-hand" => 400, "black-stag" => 300, "drowned-bell" => 200, _ => 100 });
        foreach (string key in a.EndingKeys)
            yield return M("ending:" + key, 1, 150);
    }

    private static IEnumerable<MasteryObservation> Studio(MasterySources s, string mode)
    {
        bool nonogram = mode == "nonograms";
        int hintless = nonogram ? s.Studio.NonogramHintlessMask : s.Studio.MahjongHintlessMask;
        int clean = nonogram ? s.Studio.NonogramCleanMask : s.Studio.MahjongFlawlessMask;
        for (int i = 0; i < PuzzleStudio.Count(mode); i++)
        {
            if (!s.Studio.Completed.Contains(PuzzleStudio.Key(mode, i))) continue;
            int cells = PuzzleStudio.CellCount(mode, i);
            long points = nonogram ? cells switch { 25 => 20, 100 => 65, 225 => 135, 400 => 240, _ => 350 }
                : 15 + cells + (i / 5) * 8;
            yield return M("clear:" + i, 1, points);
            yield return M("hintless:" + i, (hintless & (1 << i)) != 0 ? 1 : 0, points / 5);
            yield return M("clean:" + i, (clean & (1 << i)) != 0 ? 1 : 0, points / 10);
        }
    }

    /// <summary>New balance versions apply only to new counter deltas. A missing or
    /// decreased counter cannot reduce or duplicate earned points.</summary>
    public static LoungeMasteryState Reconcile(LoungeMasteryState current, MasterySources sources,
        IEnumerable<MasteryProvider>? providers = null)
    {
        LoungeMasteryState? next = null;
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var provider in providers ?? Providers)
        foreach (var observation in provider.Observe(sources))
        {
            string key = provider.Id + "/" + observation.Key;
            if (!seen.Add(key) || observation.Count < 0 || observation.PointsPerUnit < 0) continue;
            long previous = current.Observed.GetValueOrDefault(key);
            if (observation.Count <= previous) continue;
            next ??= current.Copy();
            next.Observed[key] = observation.Count;
            next.GamePoints[provider.Id] = checked(next.GamePoints.GetValueOrDefault(provider.Id)
                + checked((observation.Count - previous) * observation.PointsPerUnit));
        }
        if (next is not null) next.BalanceVersion = BalanceVersion;
        return next ?? current;
    }

    public static bool TryExchange(LoungeMasteryState current, long expectedSpent, long points,
        out LoungeMasteryState next, out decimal payout)
    {
        next = current;
        payout = 0;
        if (expectedSpent != current.Spent || points <= 0 || points > current.Available) return false;
        next = current.Copy();
        next.Spent = checked(current.Spent + points);
        payout = points * (decimal)ExchangeRate;
        next.LifetimePayout = checked(current.LifetimePayout + payout);
        return true;
    }

    // Frontend-only physics reports profile-bound cumulative progress. Native cumulative
    // watermarks keep replays, reopens and old browser saves from paying twice.
    public const long BilliardsTrickMask = (1L << 50) - 1;
    public static long BilliardsFact(LoungeMasteryState state, string fact) =>
        state.Observed.GetValueOrDefault("billiards/" + fact);
    public static long BilliardsTricks(LoungeMasteryState state) =>
        System.Numerics.BitOperations.PopCount((ulong)(BilliardsFact(state, "trick-mask") & BilliardsTrickMask));
    public static LoungeMasteryState ObserveBilliards(LoungeMasteryState state, IReadOnlyDictionary<string,long> facts)
    {
        if (facts.Count > 16 || facts.Any(p => p.Value < 0 || p.Value > ((p.Key == "trick-mask" || p.Key == "trick-v2-mask") ? BilliardsTrickMask : 10_000_000L)))
            return state;
        var rates = new Dictionary<string, long>(StringComparer.Ordinal)
        {
            ["matches"] = 20, ["casual-wins"] = 35, ["club-wins"] = 75, ["expert-wins"] = 140,
            ["eight-wins"] = 0, ["nine-wins"] = 0, ["pots"] = 0, ["shots"] = 0,
            ["scoring-shots"] = 0, ["fouls"] = 0, ["best-run"] = 0, ["local-matches"] = 0
        };
        if (facts.Keys.Any(key => key != "trick-mask" && key != "trick-v2-mask" && !rates.ContainsKey(key))) return state;
        LoungeMasteryState next = state.Copy();
        long points = 0;
        foreach (var pair in rates)
        {
            long previous = BilliardsFact(state, pair.Key);
            long count = Math.Max(previous, facts.GetValueOrDefault(pair.Key));
            if (count > previous) { next.Observed["billiards/" + pair.Key] = count; points += (count - previous) * pair.Value; }
        }
        long priorMask = BilliardsFact(state, "trick-mask") & BilliardsTrickMask;
        long priorPrestige = BilliardsFact(state, "trick-v2-mask") & BilliardsTrickMask;
        long prestige = priorPrestige | facts.GetValueOrDefault("trick-v2-mask");
        if (prestige != priorPrestige) next.Observed["billiards/trick-v2-mask"] = prestige;
        long mask = priorMask | facts.GetValueOrDefault("trick-mask") | prestige;
        if (mask != priorMask)
        {
            next.Observed["billiards/trick-mask"] = mask;
            for (int i = 0; i < 50; i++)
                if (((mask ^ priorMask) & (1L << i)) != 0) points += 30 + 15 * (i / 10);
        }
        if (next.Observed.Count == state.Observed.Count && next.Observed.All(p => state.Observed.GetValueOrDefault(p.Key) == p.Value))
            return state;
        if (points > 0) next.GamePoints["billiards"] = checked(next.GamePoints.GetValueOrDefault("billiards") + points);
        return next;
    }

    // Browser-local Pinball uses the same durable cumulative watermark model as
    // Billiards. No award for merely launching or losing a ball.
    public static readonly string[] PinballTables = ["foundry", "overdrive", "orrery"];
    private static readonly HashSet<string> PinballFields = PinballTables
        .SelectMany(id => new[] { id + "-balls", id + "-score", id + "-best-ball" })
        .Concat(new[] { "hits", "bumpers", "targets", "boosts", "portals", "novas", "best-chain" })
        .ToHashSet(StringComparer.Ordinal);
    public static long PinballFact(LoungeMasteryState state, string fact) => fact switch
    {
        "balls" => PinballTables.Sum(id => PinballFact(state, id + "-balls")),
        "score" => PinballTables.Sum(id => PinballFact(state, id + "-score")),
        "best-ball" => PinballTables.Max(id => PinballFact(state, id + "-best-ball")),
        _ => state.Observed.GetValueOrDefault("pinball/" + fact)
    };
    public static bool ValidPinballFacts(IReadOnlyDictionary<string,long> facts) =>
        facts.Count <= PinballFields.Count && facts.All(p => PinballFields.Contains(p.Key) && p.Value >= 0 && p.Value <= 1_000_000_000_000L);
    public static LoungeMasteryState ObservePinball(LoungeMasteryState state, IReadOnlyDictionary<string,long> facts)
    {
        if (!ValidPinballFacts(facts)) return state;
        var next = state.Copy();
        bool changed = false;
        foreach (var pair in facts)
        {
            long previous = PinballFact(state, pair.Key);
            if (pair.Value <= previous) continue;
            next.Observed["pinball/" + pair.Key] = pair.Value;
            changed = true;
        }
        if (!changed) return state;
        // Score thresholds are cumulative and aggregate across all tables.
        // Each 1,000 score yields 10 MP; a nova grants 5 additional MP.
        long points = checked((PinballFact(next, "score") / 1000 - PinballFact(state, "score") / 1000) * 10
            + (PinballFact(next, "novas") - PinballFact(state, "novas")) * 5);
        if (points > 0) next.GamePoints["pinball"] = checked(next.GamePoints.GetValueOrDefault("pinball") + points);
        return next;
    }

    private static readonly string[] BounceWins = Enumerable.Range(1, 10).Select(n => $"win{n}").ToArray();
    private static readonly HashSet<string> BounceFields = new(
        BounceWins.Concat(new[] { "shots", "gold", "caught", "score", "best", "chain" }), StringComparer.Ordinal);

    public static long BounceFact(LoungeMasteryState state, string fact) => fact switch
    {
        "wins" => BounceWins.Sum(key => BounceFact(state, key)),
        "levels" => BounceWins.Count(key => BounceFact(state, key) > 0),
        _ => state.Observed.GetValueOrDefault("bounce/" + fact)
    };

    public static bool ValidBounceFacts(IReadOnlyDictionary<string,long> facts) =>
        facts.Count == BounceFields.Count && facts.All(p => BounceFields.Contains(p.Key) && p.Value is >= 0 and <= 1_000_000_000_000L)
        && facts["shots"] <= 100_000_000 && facts["caught"] <= facts["shots"]
        && facts["gold"] <= 21 * facts["shots"] && facts["chain"] <= 136
        && facts["best"] <= facts["score"] && facts["score"] <= 680_000 * facts["shots"]
        && BounceWins.Sum(key => facts[key]) * 13 <= facts["gold"];

    public static LoungeMasteryState ObserveBounce(LoungeMasteryState state, IReadOnlyDictionary<string,long> facts)
    {
        if (!ValidBounceFacts(facts) || facts.All(p => p.Value <= BounceFact(state, p.Key))) return state;
        var next = state.Copy();
        foreach (var pair in facts)
            if (pair.Value > BounceFact(state, pair.Key)) next.Observed["bounce/" + pair.Key] = pair.Value;
        static long Earned(LoungeMasteryState s) => BounceFact(s, "gold") * 2 + BounceFact(s, "caught") * 3
            + BounceFact(s, "wins") * 25 + BounceFact(s, "levels") * 50;
        long points = Earned(next) - Earned(state);
        if (points > 0) next.GamePoints["bounce"] = checked(next.GamePoints.GetValueOrDefault("bounce") + points);
        return next;
    }

    public static long LevelStart(int level) => (long)(level - 1) * level * 125;
    public static int Level(long points)
    {
        int level = (int)Math.Min(1_000_000, Math.Max(1, Math.Floor((1 + Math.Sqrt(1 + 4 * (double)Math.Max(0, points) / 125)) / 2)));
        while (level > 1 && LevelStart(level) > points) level--;
        while (level < 1_000_000 && LevelStart(level + 1) <= points) level++;
        return level;
    }
    public static LoungeMasterySnapshot Snapshot(LoungeMasteryState state, bool includeBilliards = true)
    {
        var names = Providers.ToDictionary(x => x.Id, StringComparer.Ordinal);
        var rows = Providers.Select(x => x.Id).Concat(includeBilliards ? new[] { "billiards", "pinball", "bounce" } : Array.Empty<string>()).Concat(state.GamePoints.Keys).Distinct(StringComparer.Ordinal)
            .Select(id =>
            {
                long points = state.GamePoints.GetValueOrDefault(id);
                int level = Level(points);
                string fallback = GameIdentityCatalog.Name(id);
                return new MasteryGameSnapshot(id, names.GetValueOrDefault(id)?.English ?? fallback,
                    names.GetValueOrDefault(id)?.German ?? fallback, points, level, LevelStart(level), LevelStart(level + 1));
            }).ToArray();
        return new(state.Total, state.Available, state.Spent, state.LifetimePayout, ExchangeRate, state.BalanceVersion, rows);
    }
}
