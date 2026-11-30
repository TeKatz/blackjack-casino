using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Empire;
using BlackjackCasino.Core.Scratchcards;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    // Receipts are already journaled and recovered by the existing wallet
    // transaction. Rebuild, do not increment a second independent counter.
    private void SyncRouletteChallenges() =>
        Profile.ExpandedChallenges = NativeChallengeFacts.Roulette(Profile.ExpandedChallenges, rouletteJournal.Receipts);
    private void SyncScratchcardChallenges() =>
        Profile.ExpandedChallenges = NativeChallengeFacts.Scratchcards(Profile.ExpandedChallenges, scratchcardJournal.Tickets);
    internal void SyncEmpireChallenges() =>
        Profile.ExpandedChallenges = NativeChallengeFacts.Empire(Profile.ExpandedChallenges, empire.Snapshot);

    internal void SyncInstalledDescentChallenges()
    {
        // Godot already owns a separate machine-local save. Only the production
        // host imports its bounded read-only summary, never test/candidate saves.
        string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Godot", "app_userdata", "Midnight Descent", "descent_challenges.json");
        try
        {
            if (!File.Exists(path) || new FileInfo(path).Length > 4096) return;
            Profile.ExpandedChallenges = NativeChallengeFacts.Descent(Profile.ExpandedChallenges, File.ReadAllText(path));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            // A missing/unreadable optional export must not block casino startup.
        }
    }
}

internal static class NativeChallengeFacts
{
    internal static ExpandedChallengeProgress Roulette(ExpandedChallengeProgress facts,
        IEnumerable<NativeRouletteReceipt> receipts)
    {
        long rounds = 0, wins = 0, streak = 0, best = 0, zero = 0, straight = 0;
        var kinds = new HashSet<string>(StringComparer.Ordinal);
        string[] known = ["color", "parity", "half", "dozen", "column", "straight", "inside"];
        foreach (NativeRouletteReceipt row in receipts)
        {
            rounds++;
            if (row.Net > 0) { wins++; best = Math.Max(best, ++streak); }
            else streak = 0;
            if (row.WinningFamilies is not { } families || row.Return <= 0) continue;
            foreach (string family in families)
                if (known.Contains(family, StringComparer.Ordinal)) kinds.Add(family);
            if (families.Contains("straight", StringComparer.Ordinal))
            {
                straight++;
                if (row.Number == 0) zero++;
            }
        }
        return facts with { RouletteRounds = rounds, RouletteWins = wins, RouletteBestStreak = best,
            RouletteZeroWins = zero, RouletteStraightWins = straight, RouletteWinningKinds = kinds.Count };
    }

    internal static ExpandedChallengeProgress Scratchcards(ExpandedChallengeProgress facts,
        IEnumerable<ScratchcardTicket> tickets)
    {
        long completed = 0, profits = 0, gold = 0, jackpots = 0;
        bool diamond = false;
        var editions = new HashSet<string>(StringComparer.Ordinal);
        var winningEditions = new HashSet<string>(StringComparer.Ordinal);
        foreach (ScratchcardTicket ticket in tickets)
        {
            if (!ticket.Collected || ScratchcardRules.FindGame(ticket.GameId) is not { } game) continue;
            completed++; editions.Add(game.Id);
            if (ticket.Prize > game.Price)
            {
                profits++; winningEditions.Add(game.Id);
                if (game.Id == ScratchcardRules.GoldRushId) gold++;
            }
            if (ticket.Prize == ScratchcardRules.PrizeForRoll(999, game.Id))
            {
                jackpots++;
                if (game.Id == ScratchcardRules.DiamondRoyaleId) diamond = true;
            }
        }
        return facts with { ScratchCompleted = completed, ScratchProfitTickets = profits,
            ScratchEditions = editions.Count, ScratchWinningEditions = winningEditions.Count,
            ScratchGoldWins = gold, ScratchJackpots = jackpots, ScratchDiamondJackpot = diamond };
    }

    internal static ExpandedChallengeProgress Empire(ExpandedChallengeProgress facts, EmpireState state)
    {
        int CountPath(string path) => EmpireLegacyCatalog.Upgrades.Count(u => u.Path == path
            && state.PermanentUpgrades.Contains(u.Id, StringComparer.Ordinal));
        return facts with { EmpireClicks = state.Clicks, EmpireLifetimeCredits = state.LifetimeCredits,
            EmpirePeakLevels = Math.Max(state.PeakBuildingLevels, state.Buildings.Values.Sum()),
            EmpirePrestige = state.Prestige, EmpireLegacyUpgrades = state.PermanentUpgrades.Count,
            EmpireCompletePaths = new[] { "active", "passive", "hybrid" }.Count(path => CountPath(path) == 5),
            EmpireHybridUpgrades = CountPath("hybrid") };
    }

    internal static ExpandedChallengeProgress Descent(ExpandedChallengeProgress facts, string json)
    {
        if (json.Length > 4096) return facts;
        try
        {
            using JsonDocument document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 4 });
            JsonElement root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return facts;
            int Read(string name, int maximum)
            {
                if (!root.TryGetProperty(name, out JsonElement value) || value.ValueKind != JsonValueKind.Number
                    || !value.TryGetInt32(out int number) || number < 0 || number > maximum)
                    throw new JsonException("Invalid Descent progression field.");
                return number;
            }
            if (Read("schemaVersion", 1) != 1) return facts;
            int attempts = Read("attempts", 100_000_000);
            int wins = Read("wins", attempts);
            int kills = Read("kills", int.MaxValue);
            int elites = Read("elites", kills);
            return facts with { DescentAttempts = Math.Max(facts.DescentAttempts, attempts),
                DescentWins = Math.Max(facts.DescentWins, wins),
                DescentKills = Math.Max(facts.DescentKills, kills),
                DescentElites = Math.Max(facts.DescentElites, elites),
                DescentDeepestBoss = Math.Max(facts.DescentDeepestBoss, Read("deepestBoss", 3)),
                DescentWinningClasses = Math.Max(facts.DescentWinningClasses, Read("winningClasses", Math.Min(4, wins))),
                DescentDiscoveredRelics = Math.Max(facts.DescentDiscoveredRelics, Read("discoveredRelics", 512)),
                DescentMaxedTracks = Math.Max(facts.DescentMaxedTracks, Read("maxedTracks", 8)) };
        }
        catch (JsonException) { return facts; }
    }
}
