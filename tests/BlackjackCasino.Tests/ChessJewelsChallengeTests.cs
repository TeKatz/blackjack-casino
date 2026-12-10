using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Jewels;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class ChessJewelsChallengeTests
{
    private static decimal Value(PlayerProfileState p, string id) =>
        ChallengeRegistry.Progress(p, ChallengeRegistry.TryGet(id)!);

    [Fact]
    public void BothGamesHaveTwentyFiveUniqueBilingualChallenges()
    {
        foreach (var category in new[] { ChallengeCategory.Chess, ChallengeCategory.Jewels })
        {
            var entries = ChallengeRegistry.Visible(new PlayerProfileState()).Where(c => c.Category == category).ToArray();
            Assert.Equal(25, entries.Length);
            Assert.Equal(25, entries.Select(c => c.Id).Distinct().Count());
            Assert.All(entries, c =>
            {
                var de = ExpandedChallengeCatalog.Localize(c, true);
                Assert.False(string.IsNullOrWhiteSpace(de.Name));
                Assert.False(string.IsNullOrWhiteSpace(de.Description));
                Assert.Equal(0m, Value(new(), c.Id));
            });
        }
    }

    [Fact]
    public void ChessNewGoalsUseDistinctDurableStatisticsAndClaimsCannotRepeat()
    {
        var p = new PlayerProfileState();
        p.Chess.EasyWins = 5; p.Chess.Captures = 100; p.Chess.MateWins = 10;
        p.Chess.Moves = 1000; p.Chess.Draws = 5;
        var service = new ProgressionService(p);
        foreach (string id in new[] { "chess-easy-5", "chess-captures-100", "chess-mate-10", "chess-moves-1000", "chess-draws-5" })
        {
            Assert.True(service.ClaimChallenge(id).Success);
            Assert.False(service.ClaimChallenge(id).Success);
        }
        var restored = ManorPersistence.Clone(p);
        Assert.False(new ProgressionService(restored).ClaimChallenge("chess-easy-5").Success);
    }

    [Fact]
    public void JewelsCozyAndUnlockedLevelsAreNotStarredResults()
    {
        var p = new PlayerProfileState();
        p.Jewels.Unlocked = JewelCampaign.Count;
        p.Jewels.CozyCompleted[0] = true;
        p.Jewels.BestScores[0] = 99999;
        Assert.Equal(0m, Value(p, "jewels-clear-1"));
        Assert.Equal(0m, Value(p, "jewels-score-5000"));
        Assert.Equal(0L, LoungeMastery.Reconcile(p.LoungeMastery, new(p, [], [], new())).Total);
        p.Jewels.Stars[1] = 2; p.Jewels.BestScores[1] = 5000;
        Assert.Equal(1m, Value(p, "jewels-clear-1"));
        Assert.Equal(2m, Value(p, "jewels-stars-10"));
        Assert.Equal(5000m, Value(p, "jewels-score-5000"));
        Assert.True(new ProgressionService(p).ClaimChallenge("jewels-clear-1").Success);
        Assert.False(new ProgressionService(ManorPersistence.Clone(p)).ClaimChallenge("jewels-clear-1").Success);
    }

    [Fact]
    public void AllCampaignGoalsAreReachableAndRoomsRequireEveryLevel()
    {
        var p = new PlayerProfileState();
        Assert.Equal(100, JewelCampaign.Count);
        for (int i = 0; i < 9; i++) p.Jewels.Stars[i] = 3;
        Assert.Equal(0m, Value(p, "jewels-rooms-1"));
        p.Jewels.Stars[9] = 1;
        Assert.Equal(1m, Value(p, "jewels-rooms-1"));
        Assert.Equal(9m, Value(p, "jewels-perfect-10"));
        for (int i = 0; i < JewelCampaign.Count; i++)
        {
            p.Jewels.Stars[i] = 3;
            p.Jewels.BestScores[i] = 5000;
        }
        Assert.All(ExpandedChallengeCatalog.All.Where(c => c.Category == ChallengeCategory.Jewels),
            c => Assert.True(ChallengeRegistry.Complete(p, c), c.Id));
    }

    [Fact]
    public void MasteryCreditsHistoricalStarsOnceAndOnlyNewStarDeltasAfterReload()
    {
        var p = new PlayerProfileState();
        p.Jewels.Stars[0] = 1; p.Jewels.Stars[1] = 3;
        p.LoungeMastery = LoungeMastery.Reconcile(p.LoungeMastery, new(p, [], [], new()));
        Assert.Equal(120L, p.LoungeMastery.GamePoints["jewels"]);
        p = ManorPersistence.Clone(p);
        Assert.Same(p.LoungeMastery, LoungeMastery.Reconcile(p.LoungeMastery, new(p, [], [], new())));
        p.Jewels.Stars[0] = 3;
        p.LoungeMastery = LoungeMastery.Reconcile(p.LoungeMastery, new(p, [], [], new()));
        Assert.Equal(180L, p.LoungeMastery.GamePoints["jewels"]);
        p.Jewels.Stars[0] = 1;
        Assert.Same(p.LoungeMastery, LoungeMastery.Reconcile(p.LoungeMastery, new(p, [], [], new())));
    }
}
