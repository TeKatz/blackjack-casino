using BlackjackCasino.Core;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class PlayerProfileTransactionSnapshotTests
{
    [Fact]
    public void SolitaireSnapshotIsolatesMutableProgressionStateButSharesUntouchedStatistics()
    {
        var source = new PlayerProfileState();
        _ = new ProgressionService(source);
        SeasonProgressState sourceSeason = source.Seasons[source.ActiveSeasonId];
        sourceSeason.Experience = 123;

        PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(
            source,
            RoutineProfileTransactionArea.Solitaire);

        Assert.NotSame(source.Solitaire, candidate.Solitaire);
        Assert.Same(source.Sudoku, candidate.Sudoku);
        Assert.Same(source.DistrictMastery, candidate.DistrictMastery);
        Assert.NotSame(source.Collection, candidate.Collection);
        Assert.NotSame(source.Seasons, candidate.Seasons);
        Assert.NotSame(source.OwnedCosmeticIds, candidate.OwnedCosmeticIds);
        Assert.NotSame(source.ClaimedChallengeIds, candidate.ClaimedChallengeIds);

        candidate.Seasons[source.ActiveSeasonId].Experience += 50;
        candidate.OwnedCosmeticIds.Add("transaction-only-marker");

        Assert.Equal(123, source.Seasons[source.ActiveSeasonId].Experience);
        Assert.DoesNotContain("transaction-only-marker", source.OwnedCosmeticIds);
    }

    [Fact]
    public void KniffelSnapshotAlsoIsolatesVaultBecauseSyncMutatesIt()
    {
        var source = new PlayerProfileState();
        _ = new ProgressionService(source);

        PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(
            source,
            RoutineProfileTransactionArea.Kniffel);

        Assert.NotSame(source.Kniffel, candidate.Kniffel);
        Assert.NotSame(source.Vault, candidate.Vault);
        Assert.Same(source.Memory, candidate.Memory);
    }

    [Fact]
    public void ManorSnapshotIsolatesFinancialProgressionAndVaultState()
    {
        var source = new PlayerProfileState();
        _ = new ProgressionService(source);
        source.Manor.PaidSpins = 7;
        source.Vault.CurrentAmount = 50;

        PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(
            source,
            RoutineProfileTransactionArea.Manor);

        Assert.NotSame(source.Manor, candidate.Manor);
        Assert.NotSame(source.Vault, candidate.Vault);
        Assert.NotSame(source.Collection, candidate.Collection);
        Assert.NotSame(source.Seasons, candidate.Seasons);
        Assert.Same(source.Solitaire, candidate.Solitaire);

        candidate.Manor.PaidSpins++;
        candidate.Vault.CurrentAmount += 25;
        candidate.Seasons[source.ActiveSeasonId].Experience += 15;

        Assert.Equal(7, source.Manor.PaidSpins);
        Assert.Equal(50, source.Vault.CurrentAmount);
        Assert.Equal(0, source.Seasons[source.ActiveSeasonId].Experience);
    }

    [Fact]
    public void EveryRoutineGameTransactionPreservesGambitCareerAndGambitCanReplaceItAtomically()
    {
        var source = new PlayerProfileState();
        _ = new ProgressionService(source);
        source.GambitRecords = source.GambitRecords with { Wins = 4, Runs = 6, Battles = 100 };
        foreach (var area in Enum.GetValues<RoutineProfileTransactionArea>())
        {
            var candidate = PlayerProfileTransactionSnapshot.Create(source, area);
            Assert.Same(source.GambitRecords, candidate.GambitRecords);
            candidate.GambitRecords = candidate.GambitRecords with { Wins = 5 };
            Assert.Equal(4, source.GambitRecords.Wins);
        }
    }

    [Fact]
    public void NormalizedSnapshotServiceDoesNotRunDefaultNormalizationAgain()
    {
        var snapshot = new PlayerProfileState
        {
            OwnedCosmeticIds = [],
            ClaimedChallengeIds = [],
        };

        ProgressionService service = ProgressionService.ForNormalizedSnapshot(snapshot);

        Assert.Same(snapshot, service.State);
        Assert.Empty(snapshot.OwnedCosmeticIds);
    }
}
