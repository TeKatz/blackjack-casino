namespace BlackjackCasino.Core;

/// <summary>Persistent per-game arcade statistics used by account-wide challenges.</summary>
public sealed class ArcadeGameStatistics
{
    public long Runs { get; set; }
    public long BestScore { get; set; }
    public long TotalScore { get; set; }
    public long LongestSeconds { get; set; }
}

public sealed class ArcadeStatistics
{
    public Dictionary<string, ArcadeGameStatistics> Games { get; set; } = new(StringComparer.Ordinal);
    public List<Guid> RecordedRuns { get; set; } = [];

    public void Normalize()
    {
        Games ??= new(StringComparer.Ordinal);
        RecordedRuns ??= [];
        foreach (string key in Games.Keys.ToArray())
            if (!ArcadeChallengeCatalog.IsGame(key) && !ArcadeChallengeCatalog.IsArchivedGame(key))
                Games.Remove(key);
            else
            {
                Games[key] ??= new();
                ArcadeGameStatistics row = Games[key];
                row.Runs = Math.Max(0, row.Runs);
                row.BestScore = Math.Max(0, row.BestScore);
                row.TotalScore = Math.Max(0, row.TotalScore);
                row.LongestSeconds = Math.Max(0, row.LongestSeconds);
            }
        RecordedRuns.RemoveAll(id => id == Guid.Empty);
        if (RecordedRuns.Count > 2048)
            RecordedRuns.RemoveRange(0, RecordedRuns.Count - 2048);
    }
}

public sealed record ArcadeRunReceipt(Guid RunId, string GameId, int Score, int Seconds);

/// <summary>Only terminal game receipts count: no per-frame messages or partial scores.</summary>
public static class ArcadeProgression
{
    public static bool Process(ArcadeStatistics state, ArcadeRunReceipt receipt)
    {
        ArgumentNullException.ThrowIfNull(state);
        ArgumentNullException.ThrowIfNull(receipt);
        if (receipt.RunId == Guid.Empty || !ArcadeChallengeCatalog.IsGame(receipt.GameId)
            || receipt.Score is < 0 or > 100_000_000
            || receipt.Seconds is < 0 or > 21_600
            || state.RecordedRuns.Contains(receipt.RunId)) return false;

        ArcadeGameStatistics stats = state.Games.TryGetValue(receipt.GameId, out ArcadeGameStatistics? existing)
            ? existing : new ArcadeGameStatistics();
        stats.Runs = Math.Min(10_000_000, stats.Runs + 1);
        stats.BestScore = Math.Max(stats.BestScore, receipt.Score);
        stats.TotalScore = Math.Min(1_000_000_000_000L, stats.TotalScore + receipt.Score);
        stats.LongestSeconds = Math.Max(stats.LongestSeconds, receipt.Seconds);
        state.Games[receipt.GameId] = stats;
        state.RecordedRuns.Add(receipt.RunId);
        if (state.RecordedRuns.Count > 2048) state.RecordedRuns.RemoveAt(0);
        return true;
    }
}

/// <summary>Ten independent global milestones per playable Arcade game.</summary>
public static class ArcadeChallengeCatalog
{
    private sealed record Game(string Id, string Name, int[] Scores, int[] Runs,
        int[] Totals, int Survival);
    private static readonly Game[] Games =
    [
        new("midnight-wings", GameIdentityCatalog.Name("midnight-wings"), [5, 15, 40, 100], [1, 10, 75], [100, 1000], 60),
        new("cave-escape", GameIdentityCatalog.Name("cave-escape"), [100, 300, 700, 1500], [1, 10, 75], [1000, 10000], 90),
        new("hexagon-hell", GameIdentityCatalog.Name("hexagon-hell"), [3, 10, 25, 60], [1, 10, 75], [60, 400], 45),
        new("perfect-stack", GameIdentityCatalog.Name("perfect-stack"), [5, 10, 20, 40], [1, 10, 75], [50, 400], 60),
        new("spike-rush", GameIdentityCatalog.Name("spike-rush"), [5, 15, 35, 75], [1, 10, 75], [100, 850], 60),
        new("blade-timing", GameIdentityCatalog.Name("blade-timing"), [5, 12, 25, 50], [1, 10, 75], [60, 500], 45),
        new("bullet-storm", GameIdentityCatalog.Name("bullet-storm"), [100, 300, 600, 1000], [1, 10, 75], [1000, 9500], 90),
        new("neon-breaker", GameIdentityCatalog.Name("neon-breaker"), [100, 350, 800, 1800], [1, 10, 75], [1000, 10000], 120),
        new("death-snake", GameIdentityCatalog.Name("death-snake"), [5, 12, 25, 50], [1, 10, 75], [50, 400], 90),
        new("endless-ascent", GameIdentityCatalog.Name("endless-ascent"), [50, 150, 400, 1000], [1, 10, 75], [700, 6500], 90),
        new("midnight-beats", GameIdentityCatalog.Name("midnight-beats"), [600, 1800, 5000, 15000], [1, 10, 75], [10000, 75000], 80),
        new("phantom-hook", GameIdentityCatalog.Name("phantom-hook"), [5, 15, 40, 100], [1, 10, 75], [100, 900], 60),
        new("neon-drift", GameIdentityCatalog.Name("neon-drift"), [200, 700, 1800, 4000], [1, 10, 75], [2500, 20000], 90),
        new("gravity-chamber", GameIdentityCatalog.Name("gravity-chamber"), [175, 400, 900, 1900], [1, 10, 75], [1800, 13000], 90),
        new("echo-sequence", GameIdentityCatalog.Name("echo-sequence"), [100, 300, 1000, 2800], [1, 10, 75], [1600, 10000], 70),
        new("prism-lock", GameIdentityCatalog.Name("prism-lock"), [250, 800, 1800, 4300], [1, 10, 75], [2500, 14000], 90),
        new("meteor-miner", GameIdentityCatalog.Name("meteor-miner"), [250, 900, 2200, 5000], [1, 10, 75], [2500, 17000], 100),
        new("circuit-rush", GameIdentityCatalog.Name("circuit-rush"), [300, 900, 2100, 4400], [1, 10, 75], [3000, 15000], 90),
        new("shadow-heist", GameIdentityCatalog.Name("shadow-heist"), [200, 800, 1700, 3800], [1, 10, 75], [2500, 13000], 100),
        new("neon-blocks", GameIdentityCatalog.Name("neon-blocks"), [500, 2000, 6000, 18000], [1, 10, 75], [5000, 60000], 120),
        new("pulse-perfect", GameIdentityCatalog.Name("pulse-perfect"), [100, 450, 1400, 3600], [1, 10, 75], [1800, 12000], 75),
    ];
    private static readonly HashSet<string> GameIds = Games.Select(x => x.Id).ToHashSet(StringComparer.Ordinal);
    public static bool IsGame(string? id) => id is not null && GameIds.Contains(id);
    // Keep legacy Pinball statistics when loading old save files, but never
    // accept new Pinball receipts or advertise its retired challenges.
    public static bool IsArchivedGame(string? id) =>
        string.Equals(id, "midnight-pinball", StringComparison.Ordinal);
    private static readonly (string Suffix, ChallengeMetric Metric, int Tier, int Coins)[] Milestones =
    [
        ("first", ChallengeMetric.ArcadeRuns, 0, 75),
        ("runs-10", ChallengeMetric.ArcadeRuns, 1, 200),
        ("runs-75", ChallengeMetric.ArcadeRuns, 2, 800),
        ("score-1", ChallengeMetric.ArcadeBestScore, 0, 100),
        ("score-2", ChallengeMetric.ArcadeBestScore, 1, 225),
        ("score-3", ChallengeMetric.ArcadeBestScore, 2, 550),
        ("score-master", ChallengeMetric.ArcadeBestScore, 3, 2000),
        ("total-1", ChallengeMetric.ArcadeTotalScore, 0, 250),
        ("total-2", ChallengeMetric.ArcadeTotalScore, 1, 1150),
        ("survivor", ChallengeMetric.ArcadeLongestSeconds, 0, 750),
    ];
    private static ChallengeDefinition Make(Game game, (string Suffix, ChallengeMetric Metric, int Tier, int Coins) m)
    {
        int goal = m.Metric switch
        {
            ChallengeMetric.ArcadeRuns => game.Runs[m.Tier],
            ChallengeMetric.ArcadeBestScore => game.Scores[m.Tier],
            ChallengeMetric.ArcadeTotalScore => game.Totals[m.Tier],
            ChallengeMetric.ArcadeLongestSeconds => game.Survival,
            _ => throw new InvalidOperationException("Unknown Arcade challenge metric.")
        };
        string name = m.Suffix switch
        {
            "first" => $"{game.Name}: First Attempt",
            "runs-10" => $"{game.Name}: Regular",
            "runs-75" => $"{game.Name}: Veteran",
            "score-1" => $"{game.Name}: Spark",
            "score-2" => $"{game.Name}: Momentum",
            "score-3" => $"{game.Name}: Expert",
            "score-master" => $"{game.Name}: Master",
            "total-1" => $"{game.Name}: Dedicated",
            "total-2" => $"{game.Name}: Unstoppable",
            _ => $"{game.Name}: Survivor",
        };
        string description = m.Metric switch
        {
            ChallengeMetric.ArcadeRuns => $"Complete {goal:N0} {game.Name} runs.",
            ChallengeMetric.ArcadeBestScore => $"Reach a personal run score of {goal:N0} in {game.Name}.",
            ChallengeMetric.ArcadeTotalScore => $"Earn {goal:N0} total points across finished {game.Name} runs.",
            ChallengeMetric.ArcadeLongestSeconds => $"Survive at least {goal:N0} seconds in one {game.Name} run.",
            _ => ""
        };
        return new ChallengeDefinition($"arcade-{game.Id}-{m.Suffix}", ChallengeCategory.Arcade,
            name, description, m.Metric, goal, m.Coins, m.Suffix == "score-master");
    }
    public static IReadOnlyList<ChallengeDefinition> All { get; } =
        Games.SelectMany(g => Milestones.Select(m => Make(g, m))).ToArray();
    public static decimal Progress(ArcadeStatistics stats, ChallengeDefinition challenge)
    {
        if (!challenge.Id.StartsWith("arcade-", StringComparison.Ordinal)) return 0;
        Game? game = Games.FirstOrDefault(g =>
            challenge.Id.StartsWith("arcade-" + g.Id + "-", StringComparison.Ordinal));
        if (game is null || !stats.Games.TryGetValue(game.Id, out ArcadeGameStatistics? row) || row is null)
            return 0;
        return challenge.Metric switch
        {
            ChallengeMetric.ArcadeRuns => row.Runs,
            ChallengeMetric.ArcadeBestScore => row.BestScore,
            ChallengeMetric.ArcadeTotalScore => row.TotalScore,
            ChallengeMetric.ArcadeLongestSeconds => row.LongestSeconds,
            _ => 0,
        };
    }
}
