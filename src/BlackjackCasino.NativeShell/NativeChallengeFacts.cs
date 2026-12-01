using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Empire;
using BlackjackCasino.Core.Scratchcards;

namespace BlackjackCasino.HostShared;

internal static class NativeChallengeFacts
{
    internal static ExpandedChallengeProgress Roulette(ExpandedChallengeProgress facts,
        IEnumerable<NativeRouletteReceipt> receipts)
    {
        long rounds = 0, wins = 0, streak = 0, best = 0, zero = 0, straight = 0;
        decimal totalWagered = 0m;
        var kinds = new HashSet<string>(StringComparer.Ordinal);
        string[] known = ["color", "parity", "half", "dozen", "column", "straight", "inside"];
        foreach (NativeRouletteReceipt row in receipts)
        {
            rounds++;
            decimal stake = Math.Max(0m, row.Stake);
            totalWagered = decimal.MaxValue - totalWagered < stake ? decimal.MaxValue : totalWagered + stake;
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
        return facts with { RouletteTotalWagered = totalWagered, RouletteRounds = rounds, RouletteWins = wins, RouletteBestStreak = best,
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
                    || !value.TryGetDecimal(out decimal number) || decimal.Truncate(number) != number || number < 0 || number > maximum)
                    throw new JsonException("Invalid Descent progression field.");
                return (int)number;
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
