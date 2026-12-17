using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Sudoku;
using BlackjackCasino.Core.Memory;
using BlackjackCasino.Core.WordSearch;
using BlackjackCasino.Core.LoungePuzzles;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class LoungeMasteryTests
{
    private static MasterySources Sources(PlayerProfileState p, PuzzleStudioProgress? studio = null) =>
        new(p, [], [], studio ?? new());
    [Fact]
    public void RegistryAndBrowserPhysicsHaveUniqueCareersAndAnEmptyProfileIsFree()
    {
        Assert.Equal(LoungeMastery.Providers.Count, LoungeMastery.Providers.Select(p => p.Id).Distinct().Count());
        var profile = new PlayerProfileState();
        var state = LoungeMastery.Reconcile(profile.LoungeMastery, Sources(profile));
        Assert.Equal(0L, state.Total);
        var games = LoungeMastery.Snapshot(state).Games;
        Assert.Equal(LoungeMastery.Providers.Count + 3, games.Count);
        Assert.Contains(games, game => game.Id == "pinball" && game.Points == 0);
        Assert.Equal(25, ChallengeRegistry.All.Count(c => c.Category == ChallengeCategory.Pinball));
        Assert.Contains(games, game => game.Id == "billiards" && game.Points == 0);
        Assert.Contains(ChallengeRegistry.Visible(profile), challenge => challenge.Category == ChallengeCategory.Billiards);
        Assert.Contains(ChallengeRegistry.Visible(profile), challenge => challenge.Category == ChallengeCategory.Pinball);
        Assert.Contains(games, game => game.Id == "bounce" && game.Points == 0);
        Assert.Equal(20, ChallengeRegistry.Visible(profile).Count(c => c.Category == ChallengeCategory.Bounce));
        var facts = Enumerable.Range(1, 10).ToDictionary(n => $"win{n}", _ => 0L);
        facts["shots"] = 6; facts["gold"] = 13; facts["caught"] = 1;
        facts["best"] = facts["score"] = 20000; facts["chain"] = 7; facts["win1"] = 1;
        var bounce = LoungeMastery.ObserveBounce(state, facts);
        Assert.Equal(104L, bounce.GamePoints["bounce"]);
        Assert.Same(bounce, LoungeMastery.ObserveBounce(bounce, facts));
        facts["caught"] = 7;
        Assert.False(LoungeMastery.ValidBounceFacts(facts));
        var pinball = LoungeMastery.ObservePinball(state, new Dictionary<string,long> { ["foundry-score"] = 1500, ["orrery-score"] = 500, ["novas"] = 1 });
        Assert.Equal(25L, pinball.GamePoints["pinball"]);
        Assert.Same(pinball, LoungeMastery.ObservePinball(pinball, new Dictionary<string,long> { ["foundry-score"] = 1500, ["orrery-score"] = 500, ["novas"] = 1 }));
    }
    [Fact]
    public void HistoricalFactsAreImportedOnceAndNeverRevalued()
    {
        var p = new PlayerProfileState();
        p.Sudoku.MasterCompleted = 1;
        p.Sudoku.MasterNoHintCompletions = 1;
        p.Sudoku.NoHintCompletions = 1;
        p.Jigsaw.CompletedBySize[1000] = 1;
        var state = LoungeMastery.Reconcile(p.LoungeMastery, Sources(p));
        Assert.Equal(2838L, state.Total);
        Assert.Same(state, LoungeMastery.Reconcile(state, Sources(p)));
        p.Sudoku.MasterCompleted = 0;
        Assert.Same(state, LoungeMastery.Reconcile(state, Sources(p)));
        p.Sudoku.MasterCompleted = 2;
        Assert.Equal(3188L, LoungeMastery.Reconcile(state, Sources(p)).Total);
    }
    [Fact]
    public void ExchangeRejectsStaleReplayAndKeepsLifetimeCareer()
    {
        var p = new PlayerProfileState();
        p.Sudoku.MasterCompleted = 3;
        var state = LoungeMastery.Reconcile(p.LoungeMastery, Sources(p));
        Assert.True(LoungeMastery.TryExchange(state, 0, 500, out var next, out decimal payout));
        Assert.Equal(2500m, payout);
        Assert.Equal(1050L, next.Total);
        Assert.Equal(550L, next.Available);
        Assert.False(LoungeMastery.TryExchange(next, 0, 500, out _, out _));
        Assert.False(LoungeMastery.TryExchange(next, 500, 551, out _, out _));
        Assert.False(LoungeMastery.TryExchange(next, 500, -1, out _, out _));
        Assert.Equal(0L, state.Spent);
    }
    [Fact]
    public void ContentAndQualityAreAwardedOnlyOnce()
    {
        var p = new PlayerProfileState();
        var studio = new PuzzleStudioProgress { Completed = ["nonograms:0"], NonogramHintlessMask = 1 };
        var first = LoungeMastery.Reconcile(p.LoungeMastery, Sources(p, studio));
        Assert.Equal(24L, first.Total);
        Assert.Same(first, LoungeMastery.Reconcile(first, Sources(p, studio)));
        var clean = studio with { NonogramCleanMask = 1 };
        Assert.Equal(26L, LoungeMastery.Reconcile(first, Sources(p, clean)).Total);
    }
    [Fact]
    public void NewProviderAndNewRateDoNotRequireAnEngineChange()
    {
        var p = new PlayerProfileState();
        long count = 2, rate = 10;
        MasteryProvider provider = new("future-mode", "Future", "Zukunft", _ => [new("wins", count, rate)]);
        var first = LoungeMastery.Reconcile(p.LoungeMastery, Sources(p), [provider]);
        Assert.Equal(20L, first.Total);
        rate = 25; count++;
        var next = LoungeMastery.Reconcile(first, Sources(p), [provider]);
        Assert.Equal(45L, next.Total);
        Assert.Contains(LoungeMastery.Snapshot(next).Games, g => g.Id == "future-mode");
        Assert.Same(next, LoungeMastery.Reconcile(next, Sources(p), []));
    }
    [Fact]
    public void DifficultyCurvesIncreaseAndLevelsHaveStableBoundaries()
    {
        Assert.True(LoungeMastery.SudokuPoints(SudokuDifficulty.Master)>LoungeMastery.SudokuPoints(SudokuDifficulty.Easy));
        Assert.True(LoungeMastery.MemoryPoints(MemoryDifficulty.Master)>LoungeMastery.MemoryPoints(MemoryDifficulty.Hard));
        Assert.True(LoungeMastery.WordPoints(WordSearchDifficulty.Expert)>LoungeMastery.WordPoints(WordSearchDifficulty.Medium));
        int[] sizes = [24,48,96,150,300,500,750,1000];
        Assert.Equal(sizes.Select(LoungeMastery.JigsawPoints).Order(), sizes.Select(LoungeMastery.JigsawPoints));
        Assert.Equal(1,LoungeMastery.Level(249));
        Assert.Equal(2,LoungeMastery.Level(250));
        Assert.Equal(3,LoungeMastery.Level(750));
    }
    [Fact]
    public void RoutineSnapshotsAndJsonPreserveEarnedAndSpentPoints()
    {
        var profile = new PlayerProfileState();
        profile.LoungeMastery.GamePoints["sudoku"] = 400;
        profile.LoungeMastery.Spent = 100;
        var clone = PlayerProfileTransactionSnapshot.Create(profile, RoutineProfileTransactionArea.Sudoku);
        Assert.Equal(300L,clone.LoungeMastery.Available);
        var persisted = ManorPersistence.Clone(clone);
        Assert.Equal(400L,persisted.LoungeMastery.Total);
        Assert.Equal(100L,persisted.LoungeMastery.Spent);
    }

    [Fact]
    public void BilliardsWatermarksAwardOnlyNewMatchesAndDistinctTricks()
    {
        var state = new LoungeMasteryState();
        var facts = new Dictionary<string, long> { ["matches"] = 1, ["club-wins"] = 1, ["trick-mask"] = 1 };
        var first = LoungeMastery.ObserveBilliards(state, facts);
        Assert.Equal(125L, first.GamePoints["billiards"]);
        Assert.Same(first, LoungeMastery.ObserveBilliards(first, facts));
        var second = LoungeMastery.ObserveBilliards(first, new Dictionary<string, long> { ["trick-mask"] = 1L << 49 });
        Assert.Equal(215L, second.GamePoints["billiards"]);
        Assert.Equal(2L, LoungeMastery.BilliardsTricks(second));
        Assert.Same(second, LoungeMastery.ObserveBilliards(second, facts));
        Assert.Equal("Velvet Billiards", LoungeMastery.Snapshot(second).Games.Single(g => g.Id == "billiards").English);
        Assert.Equal("Fivefold Dice", GameIdentityCatalog.Name("midnight-dice"));
        Assert.Equal("Civic Horizon", GameIdentityCatalog.Name("midnight-district"));
        Assert.Equal("Royal Jewels", GameIdentityCatalog.Name("jewels", true));
        var prestige = LoungeMastery.ObserveBilliards(second, new Dictionary<string, long> { ["trick-v2-mask"] = 1L << 49 });
        Assert.Equal(215L, prestige.GamePoints["billiards"]);
        Assert.Equal(1L << 49, LoungeMastery.BilliardsFact(prestige, "trick-v2-mask"));
        Assert.Same(prestige, LoungeMastery.ObserveBilliards(prestige, new Dictionary<string, long> { ["trick-v2-mask"] = 1L << 49 }));
        var newClear = LoungeMastery.ObserveBilliards(prestige, new Dictionary<string, long> { ["trick-v2-mask"] = 1L << 1 });
        Assert.Equal(245L, newClear.GamePoints["billiards"]);
        Assert.Equal((1L << 49) | (1L << 1), LoungeMastery.BilliardsFact(newClear, "trick-v2-mask"));
    }
}
