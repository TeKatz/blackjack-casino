using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Collections;
using BlackjackCasino.Core.Empire;
using BlackjackCasino.Core.Memory;
using BlackjackCasino.Core.Minesweeper;
using BlackjackCasino.Core.Scratchcards;
using BlackjackCasino.Core.Sudoku;
using BlackjackCasino.Core.TowerDefense;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class ChallengeExpansionTests
{
    private static ChallengeDefinition Get(string id) => ChallengeRegistry.TryGet(id)!;
    private static decimal Value(PlayerProfileState profile, string id) => ChallengeRegistry.Progress(profile, Get(id));

    [Fact]
    public void ExpandedCatalogIsUniqueLocalizedAndRewardIdsAreValid()
    {
        Assert.NotEmpty(ExpandedChallengeCatalog.All);
        Assert.Equal(25, ExpandedChallengeCatalog.All.Count(c => c.Category == ChallengeCategory.Chess));
        Assert.Equal(25, ChallengeRegistry.All.Count(c => c.Category == ChallengeCategory.Chess));
        Assert.Equal(25, ChallengeRegistry.All.Count(c => c.Category == ChallengeCategory.Jewels));
        Assert.Equal(DistrictMastery.Achievements.Select(a => a.Id).OrderBy(id => id, StringComparer.Ordinal).ToArray(),
            ChallengeRegistry.All.Where(c => c.Category == ChallengeCategory.MidnightDistrict)
                .Select(c => c.Id).OrderBy(id => id, StringComparer.Ordinal).ToArray());
        Assert.Equal(ChallengeRegistry.All.Count, ChallengeRegistry.All.Select(c => c.Id).Distinct().Count());
        var profile = new PlayerProfileState();
        _ = new ProgressionService(profile);
        foreach (ChallengeDefinition c in ExpandedChallengeCatalog.All)
        {
            Assert.Equal(c, ChallengeRegistry.TryGet(c.Id));
            Assert.True(c.Goal > 0 && c.CoinReward > 0);
            Assert.Equal(0m, ChallengeRegistry.Progress(profile, c));
            var german = ExpandedChallengeCatalog.Localize(c, true);
            Assert.False(string.IsNullOrWhiteSpace(german.Name));
            Assert.False(string.IsNullOrWhiteSpace(german.Description));
            if (c.CosmeticRewardId is string id)
            {
                CosmeticDefinition cosmetic = CosmeticCatalog.Get(id);
                Assert.False(cosmetic.ShopAvailable);
                Assert.Equal(CosmeticKind.Title, cosmetic.Kind);
            }
        }
        Assert.Equal(DistrictMastery.Achievements.Where(a => a.Reward != null).Select(a => a.Reward).OrderBy(id => id, StringComparer.Ordinal).ToArray(),
            ExpandedChallengeCatalog.All.Where(c => c.Category == ChallengeCategory.MidnightDistrict && c.CosmeticRewardId != null)
                .Select(c => c.CosmeticRewardId).OrderBy(id => id, StringComparer.Ordinal).ToArray());
    }

    [Fact]
    public void RetiredDescentGoalsPreserveEarnedClaimsButNeverBlockActiveMastery()
    {
        var profile = new PlayerProfileState();
        _ = new ProgressionService(profile);
        Assert.DoesNotContain(ChallengeRegistry.Visible(profile), c => c.Category == ChallengeCategory.MidnightDescent);
        profile.ExpandedChallenges = profile.ExpandedChallenges with { DescentAttempts = 1 };
        Assert.Contains(ChallengeRegistry.Visible(profile), c => c.Id == "descent-attempts-1");
        Assert.True(new ProgressionService(profile).ClaimChallenge("descent-attempts-1").Success);
        Assert.Contains("descent-attempts-1", profile.ClaimedChallengeIds);
        Assert.Equal(11m, ChallengeRegistry.TryGet("mastery-main-modes-12")!.Goal);
    }

    [Fact]
    public void DirectEndgameGoalsCheckExactBoundariesAndClaimsAreIdempotent()
    {
        string[] ids = ["roulette-rounds-500", "roulette-rounds-2500", "roulette-streak-7", "roulette-kinds-6", "ruby-spins-2500", "ruby-spins-10000", "ruby-wins-1000", "ruby-bonuses-50", "ruby-bonuses-250", "ruby-multiplier-250", "empire-levels-96", "empire-clicks-20000", "empire-credits-2000000000", "empire-prestige-5", "empire-prestige-10", "empire-hybrid-5", "empire-paths-3", "scratch-tickets-500", "scratch-winning-editions-4", "scratch-diamond-1", "descent-attempts-250", "descent-kills-10000", "descent-elites-100", "descent-boss-3", "descent-wins-10", "descent-wins-50", "descent-classes-4", "descent-tracks-1", "descent-tracks-8", "dice-precision-score-350", "dice-multi-kniffel-10", "dice-no-scratch-1", "memory-perfect-master-1", "memory-perfect-master-10", "sudoku-master-no-hint-10", "sweep-expert-speed-1", "sweep-expert-speed-10", "bastion-perfect-1", "bastion-minimal-1"];
        foreach (string id in ids)
        {
            ChallengeDefinition challenge = Get(id);
            var p = new PlayerProfileState();
            var service = new ProgressionService(p);
            SetDirect(p, id, challenge.Goal - 1);
            Assert.Equal(challenge.Goal - 1, Value(p, id));
            Assert.False(service.ClaimChallenge(id).Success);
            SetDirect(p, id, challenge.Goal);
            Assert.Equal(challenge.Goal, Value(p, id));
            Assert.True(service.ClaimChallenge(id).Success);
            Assert.False(service.ClaimChallenge(id).Success);
            Assert.Equal(challenge.CoinReward, p.Coins);
        }
    }

    private static void SetDirect(PlayerProfileState p, string id, decimal value)
    {
        switch (id)
        {
            case "roulette-rounds-500" :
            case "roulette-rounds-2500":
                p.ExpandedChallenges = p.ExpandedChallenges with { RouletteRounds = (long)value };
                break;
            case "roulette-streak-7":
                p.ExpandedChallenges = p.ExpandedChallenges with { RouletteBestStreak = (long)value };
                break;
            case "roulette-kinds-6":
                p.ExpandedChallenges = p.ExpandedChallenges with { RouletteWinningKinds = (int)value };
                break;
            case "ruby-spins-2500" :
            case "ruby-spins-10000":
                p.IndianRuby.Spins = (long)value;
                break;
            case "ruby-wins-1000":
                p.IndianRuby.Wins = (long)value;
                break;
            case "ruby-bonuses-50" :
            case "ruby-bonuses-250":
                p.ExpandedChallenges = p.ExpandedChallenges with { RubyBonuses = (long)value };
                break;
            case "ruby-multiplier-250":
                p.ExpandedChallenges = p.ExpandedChallenges with { RubyBestMultiplier = (decimal)value };
                break;
            case "empire-levels-96":
                p.ExpandedChallenges = p.ExpandedChallenges with { EmpirePeakLevels = (int)value };
                break;
            case "empire-clicks-20000":
                p.ExpandedChallenges = p.ExpandedChallenges with { EmpireClicks = (long)value };
                break;
            case "empire-credits-2000000000":
                p.ExpandedChallenges = p.ExpandedChallenges with { EmpireLifetimeCredits = (decimal)value };
                break;
            case "empire-prestige-5" :
            case "empire-prestige-10":
                p.ExpandedChallenges = p.ExpandedChallenges with { EmpirePrestige = (int)value };
                break;
            case "empire-hybrid-5":
                p.ExpandedChallenges = p.ExpandedChallenges with { EmpireHybridUpgrades = (int)value };
                break;
            case "empire-paths-3":
                p.ExpandedChallenges = p.ExpandedChallenges with { EmpireCompletePaths = (int)value };
                break;
            case "scratch-tickets-500":
                p.ExpandedChallenges = p.ExpandedChallenges with { ScratchCompleted = (long)value };
                break;
            case "scratch-winning-editions-4":
                p.ExpandedChallenges = p.ExpandedChallenges with { ScratchWinningEditions = (int)value };
                break;
            case "scratch-diamond-1":
                p.ExpandedChallenges = p.ExpandedChallenges with { ScratchDiamondJackpot = value > 0 };
                break;
            case "descent-attempts-250":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentAttempts = (int)value };
                break;
            case "descent-kills-10000":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentKills = (int)value };
                break;
            case "descent-elites-100":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentElites = (int)value };
                break;
            case "descent-boss-3":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentDeepestBoss = (int)value };
                break;
            case "descent-wins-10" :
            case "descent-wins-50":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentWins = (int)value };
                break;
            case "descent-classes-4":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentWinningClasses = (int)value };
                break;
            case "descent-tracks-1" :
            case "descent-tracks-8":
                p.ExpandedChallenges = p.ExpandedChallenges with { DescentMaxedTracks = (int)value };
                break;
            case "dice-precision-score-350":
                p.Kniffel.BestScore = (int)value;
                break;
            case "dice-multi-kniffel-10":
                p.Kniffel.MultipleKniffelGames = (long)value;
                break;
            case "dice-no-scratch-1":
                p.Kniffel.NoScratchGames = (long)value;
                break;
            case "memory-perfect-master-1" :
            case "memory-perfect-master-10":
                p.Memory.PerfectMasterGames = (long)value;
                break;
            case "sudoku-master-no-hint-10":
                p.Sudoku.MasterNoHintCompletions = (long)value;
                break;
            case "sweep-expert-speed-1" :
            case "sweep-expert-speed-10":
                p.Minesweeper.FastExpertWins = (int)value;
                break;
            case "bastion-perfect-1":
                p.TowerDefense.PerfectVictories = (long)value;
                break;
            case "bastion-minimal-1":
                p.TowerDefense.MinimalVictories = (long)value;
                break;
            default: throw new ArgumentOutOfRangeException(nameof(id), id, null);
        }
    }

    [Fact]
    public void RouletteAndScratchcardSummariesUseSettledReceiptsAndNeverGuessOldBets()
    {
        var old = new NativeRouletteReceipt(Guid.NewGuid(), true, 0, 100, 3600, 3500, 4000);
        var detailed = new NativeRouletteReceipt(Guid.NewGuid(), true, 0, 100, 3600, 3500, 7500)
        { WinningFamilies = ["straight"] };
        var losing = new NativeRouletteReceipt(Guid.NewGuid(), true, 1, 100, 0, -100, 7400);
        var facts = NativeChallengeFacts.Roulette(new(), [old, detailed, losing]);
        Assert.Equal(3, facts.RouletteRounds);
        Assert.Equal(2, facts.RouletteWins);
        Assert.Equal(2, facts.RouletteBestStreak);
        Assert.Equal(1, facts.RouletteZeroWins);
        Assert.Equal(1, facts.RouletteStraightWins);
        Assert.Equal(1, facts.RouletteWinningKinds);
        Assert.Equal(facts, NativeChallengeFacts.Roulette(facts, [old, detailed, losing]));
        Assert.Equal(new[] { "color", "straight" }, Roulette.WinningFamilies([new("red",100), new("n1",100), new("black",100)], 1));

        ScratchcardTicket[] tickets = ScratchcardRules.Games.Select(game =>
            new ScratchcardTicket(Guid.NewGuid(), [], ScratchcardRules.PrizeForRoll(999, game.Id), true, 1000)
            { GameId = game.Id }).ToArray();
        var pending = tickets[0] with { TicketId = Guid.NewGuid(), Collected = false };
        facts = NativeChallengeFacts.Scratchcards(facts, tickets.Append(pending));
        Assert.Equal(4, facts.ScratchCompleted);
        Assert.Equal(4, facts.ScratchWinningEditions);
        Assert.True(facts.ScratchDiamondJackpot);
        Assert.Equal(facts, NativeChallengeFacts.Scratchcards(facts, tickets.Append(pending)));
    }

    [Fact]
    public void EmpireAndDescentSummariesPreserveOtherFactsAndRejectMalformedExports()
    {
        var empire = new EmpireState
        {
            Prestige = 5, Clicks = 100, PeakBuildingLevels = 96,
            PermanentUpgrades = EmpireLegacyCatalog.Upgrades.Select(u => u.Id).ToList(),
        };
        var facts = NativeChallengeFacts.Empire(new() { RubyBonuses = 3 }, empire);
        Assert.Equal(96, facts.EmpirePeakLevels);
        Assert.Equal(3, facts.EmpireCompletePaths);
        Assert.Equal(5, facts.EmpireHybridUpgrades);
        string json = """{"schemaVersion":1,"attempts":10,"wins":4,"kills":500,"elites":20,"deepestBoss":3,"winningClasses":4,"discoveredRelics":20,"maxedTracks":2}""";
        var descent = NativeChallengeFacts.Descent(facts, json);
        Assert.Equal(4, descent.DescentWinningClasses);
        Assert.Equal(20, descent.DescentDiscoveredRelics);
        Assert.Equal(3, descent.RubyBonuses);
        Assert.Equal(descent, NativeChallengeFacts.Descent(descent, json));
        Assert.Equal(descent, NativeChallengeFacts.Descent(descent, json.Replace("\"wins\":4", "\"wins\":11")));
        Assert.Equal(descent, NativeChallengeFacts.Descent(descent, "{}"));
        Assert.Equal(descent, NativeChallengeFacts.Descent(descent, json.Replace("\"schemaVersion\":1", "\"schemaVersion\":2")));
    }

    [Fact]
    public void NewSkillCountersRequireTheSameCompletedRunAndNeverReplay()
    {
        var p = new PlayerProfileState();
        var service = new ProgressionService(p);
        var memory = new MemoryCompletionRecord(Guid.NewGuid(), MemoryDifficulty.Master, "deck", 20, 20, 40, 0, 20, 100, DateTimeOffset.UtcNow);
        Assert.True(p.Memory.Record(memory));
        Assert.False(p.Memory.Record(memory));
        Assert.True(p.Memory.Record(memory with { GameId = Guid.NewGuid(), WrongMatches = 1 }));
        Assert.Equal(1m, Value(p,"memory-perfect-master-1"));
        Assert.True(p.Sudoku.Record(new("master-one", SudokuDifficulty.Master, SudokuPuzzlePool.Daily, 100, 0)));
        Assert.False(p.Sudoku.Record(new("master-one", SudokuDifficulty.Master, SudokuPuzzlePool.Daily, 100, 0)));
        Assert.True(p.Sudoku.Record(new("master-two", SudokuDifficulty.Master, SudokuPuzzlePool.Daily, 100, 1)));
        Assert.Equal(1m, Value(p,"sudoku-master-no-hint-1"));
        var mine = SweepRun.New("expert");
        mine.Phase = "won"; mine.Seconds = 179;
        Assert.True(p.Minesweeper.Record(mine));
        Assert.False(p.Minesweeper.Record(mine));
        var slow = SweepRun.New("expert");
        slow.Phase = "won"; slow.Seconds = 180;
        Assert.True(p.Minesweeper.Record(slow));
        Assert.Equal(1m, Value(p,"sweep-expert-speed-1"));
        p.TowerDefense.PerfectVictories = 1;
        p.TowerDefense.MinimalVictories = 1;
        TdProgress copied = p.TowerDefense.Copy();
        Assert.Equal(1, copied.PerfectVictories);
        Assert.Equal(1, copied.MinimalVictories);
        var candidate = PlayerProfileTransactionSnapshot.Create(p, RoutineProfileTransactionArea.Kniffel);
        Assert.Same(p.ExpandedChallenges, candidate.ExpandedChallenges);
        Assert.Same(p.IndianRuby, candidate.IndianRuby);
        Assert.Equal(1m, Value(candidate,"sweep-expert-speed-1"));
        _ = service;
    }

    [Fact]
    public void AlbumAndMasteryGoalsUseDistinctSourcesAndPersistExclusiveTitles()
    {
        var p = new PlayerProfileState();
        var service = new ProgressionService(p);
        var first = CollectionCatalog.Themes.First(t => t.UltraRare);
        foreach (var card in first.Cards.SkipLast(1)) p.Collection.OwnedCardIds.Add(card.Id);
        Assert.False(service.ClaimChallenge("album-ultra-1").Success);
        p.Collection.OwnedCardIds.Add(first.Cards[^1].Id);
        Assert.True(service.ClaimChallenge("album-ultra-1").Success);
        p.Collection.OwnedCardIds = CollectionCatalog.Cards.Select(c => c.Id).ToHashSet(StringComparer.Ordinal);
        Assert.Equal(16m, Value(p, "album-themes-16"));
        Assert.True(service.ClaimChallenge("album-themes-16").Success);
        Assert.Contains("title-mastery-album", p.OwnedCosmeticIds);
        Assert.False(service.PurchaseCosmetic("title-mastery-album").Success);

        var all = ChallengeRegistry.All.Where(c => c.Category != ChallengeCategory.Mastery).Take(500).Select(c=>c.Id).ToArray();
        p.ClaimedChallengeIds = all.Take(499).ToList();
        p.ClaimedChallengeIds.Add("mastery-claimed-100");
        Assert.Equal(499m, Value(p,"mastery-claimed-500"));
        p.ClaimedChallengeIds.Add(all[499]);
        Assert.True(service.ClaimChallenge("mastery-claimed-500").Success);
        Assert.Contains("title-mastery-club", p.OwnedCosmeticIds);
        var restored = JsonSerializer.Deserialize<PlayerProfileState>(JsonSerializer.Serialize(p))!;
        var reloaded = new ProgressionService(restored);
        Assert.False(reloaded.ClaimChallenge("mastery-claimed-500").Success);
        Assert.True(reloaded.EquipCosmetic("title-mastery-club"));
    }

    [Fact]
    public void ArcadeMasteryCountsDifferentGamesAndNeverItself()
    {
        var p = new PlayerProfileState();
        var service = new ProgressionService(p);
        var experts = ArcadeChallengeCatalog.All.Where(c=>c.Id.EndsWith("-score-3", StringComparison.Ordinal)).ToArray();
        Assert.Equal(21, experts.Length);
        foreach (ChallengeDefinition c in experts.Take(19))
            p.Arcade.Games[c.Id["arcade-".Length..^"-score-3".Length]] = new() { BestScore = (long)c.Goal };
        Assert.Equal(19m, Value(p,"mastery-arcade-expert-20"));
        Assert.False(service.ClaimChallenge("mastery-arcade-expert-20").Success);
        var last = experts[^1];
        p.Arcade.Games[last.Id["arcade-".Length..^"-score-3".Length]] = new() { BestScore = (long)last.Goal };
        Assert.True(service.ClaimChallenge("mastery-arcade-expert-20").Success);
        Assert.Contains("title-mastery-arcade", p.OwnedCosmeticIds);
        Assert.Equal(0m, Value(p,"mastery-endgame-50")); // expert goals are not endgame
    }
}
