using System.Text.Json;
using BlackjackCasino.Core;

namespace BlackjackCasino.Tests;

public sealed class AdaptiveNeonVaultTests
{
    private static readonly AdaptiveSlotBalanceState Eligible = new() { UnrecoveredLoss = 800, NonProfitSpins = 16 };

    [Fact]
    public void OrdinaryLossRecoversViaNativeWaysWithoutChangingSpecialCells()
    {
        int[] grid = NoMatchGrid();
        grid[19] = 99;
        grid[14] = 96;
        var draws = grid.Concat([5000]).ToArray();
        var original = Machine(200, draws).Spin(100);
        var assisted = Machine(200, draws).Spin(100, Eligible);
        Assert.Equal(0m, original.Payout);
        Assert.True(assisted.Assisted);
        Assert.Equal(0m, assisted.NaturalPayout!.Value);
        Assert.True(assisted.Payout > 100m);
        Assert.True(assisted.Payout <= 300m);
        Assert.Equal(NeonVaultSymbol.VaultKey, assisted.BaseGrid[19]);
        Assert.Equal(NeonVaultSymbol.Scatter, assisted.BaseGrid[14]);
        Assert.Equal(original.BaseGrid.Count(x => x == NeonVaultSymbol.VaultKey), assisted.BaseGrid.Count(x => x == NeonVaultSymbol.VaultKey));
        Assert.Equal(original.BaseGrid.Count(x => x == NeonVaultSymbol.Scatter), assisted.BaseGrid.Count(x => x == NeonVaultSymbol.Scatter));
        Assert.DoesNotContain(NeonVaultSymbol.Wild, assisted.BaseGrid);
        Assert.Equal(assisted.BaseGrid.ToArray(), assisted.FinalGrid.ToArray());
        var (multiplier, ways) = EvaluatePublishedWays(assisted.FinalGrid);
        Assert.Equal(multiplier * 100m, assisted.Payout);
        Assert.Equal(ways, assisted.WaysWon);
        Assert.Equal(200m - 100m + assisted.Payout, assisted.BankrollAfter);
        Assert.Equal(0, assisted.FreeSpinsAwarded);
        Assert.Equal(NeonVaultJackpot.None, assisted.Jackpot);
        Assert.Equal(NeonVaultBlackout.None, assisted.Blackout);
        Assert.Equal(0, assisted.VaultEnergyAfter);
    }

    [Fact]
    public void NaturalWinAndFeatureEventsAreNeverReplaced()
    {
        int[] allPulse = Enumerable.Repeat(0, 20).ToArray();
        var win = Machine(200, allPulse.Concat([5000])).Spin(100, Eligible);
        Assert.False(win.Assisted);
        Assert.Equal(win.Payout, win.NaturalPayout!.Value);

        int[] jackpot = NoMatchGrid();
        for (int i = 0; i < 5; i++) jackpot[i] = 99;
        int[] scatter = NoMatchGrid();
        scatter[0] = scatter[1] = scatter[2] = 96;
        int[] nearMiss = NoMatchGrid();
        nearMiss[0] = nearMiss[1] = 96;
        foreach (int[] draws in new[] {
            jackpot.Concat([5000]).ToArray(),
            scatter.Concat([5000]).ToArray(),
            nearMiss.Concat([5000]).ToArray(),
            // Blackout selects cells 0, 1, 2; middle reels 1 and 2 each need an expansion roll.
            NoMatchGrid().Concat([100,0,0,0,0,99]).ToArray(),
            NoMatchGrid().Concat([600]).ToArray() })
        {
            var a = Machine(200, draws).Spin(100);
            var b = Machine(200, draws).Spin(100, Eligible);
            AssertSameOutcome(a, b);
            Assert.False(b.Assisted);
        }
    }

    [Fact]
    public void FreeSpinsKeepStakeEnergyOverrideAndRetriggersNaturalAndUpdateLedger()
    {
        int[] trigger = NoMatchGrid();
        trigger[0] = trigger[1] = trigger[2] = 96;
        int[] wild = NoMatchGrid();
        wild[1] = wild[2] = wild[3] = 92;
        int[] retrigger = NoMatchGrid();
        retrigger[0] = retrigger[1] = retrigger[2] = 96;
        var draws = trigger.Concat([5000]).Concat(wild).Concat([5000])
            .Concat(retrigger).Concat([5000, 4]).ToArray();
        var baseline = Machine(200, draws);
        var adaptive = Machine(200, draws);
        var profile = new PlayerProfileState { SlotTrackingVersion = 1 };
        profile.NeonVault.AdaptiveBalance = Eligible;
        var progression = new SlotProgression(new ProgressionService(profile));
        var paid = adaptive.Spin(100, Eligible);
        AssertSameOutcome(baseline.Spin(100), paid);
        progression.Process(paid);
        var prior = profile.NeonVault.AdaptiveBalance!;
        var free = adaptive.Spin(1, prior);
        AssertSameOutcome(baseline.Spin(1), free);
        Assert.Equal(100m, free.Bet);
        Assert.Equal(0m, free.Stake);
        Assert.Equal(7, free.FreeSpinsRemaining);
        progression.Process(free);
        var afterFree = profile.NeonVault.AdaptiveBalance!;
        Assert.Equal(prior.PaidSpins, afterFree.PaidSpins);
        Assert.Equal(prior.TotalWagered, afterFree.TotalWagered);
        Assert.Equal(prior.NaturalReturned + free.Payout, afterFree.NaturalReturned);
        Assert.Equal(prior.EffectiveReturned + free.Payout, afterFree.EffectiveReturned);
        Assert.Equal(Math.Max(0m, prior.UnrecoveredLoss - free.Payout), afterFree.UnrecoveredLoss);
        Assert.Equal(ProgressionAward.None, progression.Process(free));
        var next = adaptive.Spin(1, afterFree);
        AssertSameOutcome(baseline.Spin(1), next);
        Assert.Equal(8, next.FreeSpinsAwarded);
        Assert.Equal(14, next.FreeSpinsRemaining);
        Assert.Equal(4, next.SecurityOverrideReel);
        progression.Process(next);
        var restored = JsonSerializer.Deserialize<PlayerProfileState>(JsonSerializer.Serialize(profile))!;
        Assert.Equal(profile.NeonVault.AdaptiveBalance, restored.NeonVault.AdaptiveBalance);
        Assert.Null(restored.Slots.AdaptiveBalance);
    }

    [Fact]
    public void AssistedSettlementRecordsActualAndNaturalOnce()
    {
        var profile = new PlayerProfileState { SlotTrackingVersion = 1 };
        profile.NeonVault.AdaptiveBalance = Eligible;
        var progression = new SlotProgression(new ProgressionService(profile));
        var spin = Machine(200, NoMatchGrid().Concat([5000])).Spin(100, Eligible);
        Assert.True(spin.Assisted);
        progression.Process(spin);
        Assert.Equal(ProgressionAward.None, progression.Process(spin));
        var state = profile.NeonVault.AdaptiveBalance!;
        Assert.Equal(1L, state.PaidSpins);
        Assert.Equal(1L, state.AssistedSpins);
        Assert.Equal(100m, state.TotalWagered);
        Assert.Equal(0m, state.NaturalReturned);
        Assert.Equal(spin.Payout, state.EffectiveReturned);
        Assert.Equal(800m + 100m - spin.Payout, state.UnrecoveredLoss);
        Assert.Equal(1L, profile.NeonVault.Spins);
        Assert.Equal(spin.Payout, profile.NeonVault.TotalReturned);
    }

    [Fact]
    public void FailedFreeSpinDrawDoesNotConsumeBonusState()
    {
        int[] trigger = NoMatchGrid();
        trigger[0] = trigger[1] = trigger[2] = 96;
        var machine = Machine(200, trigger.Concat([5000]));
        var spin = machine.Spin(100, Eligible);
        Assert.Throws<InvalidOperationException>(() => machine.Spin(100, Eligible));
        Assert.Equal(spin.BankrollAfter, machine.Bankroll);
        Assert.Equal(8, machine.FreeSpinsRemaining);
        Assert.Equal(spin.VaultEnergyAfter, machine.VaultEnergy);
    }

    [Fact]
    public void InsufficientDeficitAndBaselineCallsRemainUnassisted()
    {
        var draws = NoMatchGrid().Concat([5000]);
        Assert.Null(Machine(200, draws).Spin(100).NaturalPayout);
        var spin = Machine(200, draws).Spin(100, new AdaptiveSlotBalanceState { UnrecoveredLoss = 199 });
        Assert.False(spin.Assisted);
        Assert.Equal(0m, spin.Payout);
    }

    [Fact]
    public void PartialNetLossIsEligibleEarlierButRefundsAndProfitsAreNot()
    {
        int[] grid = NoMatchGrid();
        // One Pulse on the second and third reels, no Pulse on fourth: four ways at 0.15 * 0.019.
        grid[1] = grid[2] = 0;
        var draws = grid.Concat([5000]).ToArray();
        var original = Machine(500, draws).Spin(100);
        Assert.True(original.Payout > 0m && original.Payout < 100m);
        var history = new AdaptiveSlotBalanceState { UnrecoveredLoss = 200 };
        var assisted = Machine(500, draws).Spin(100, history);
        Assert.True(assisted.Assisted);
        Assert.Equal(original.Payout, assisted.NaturalPayout!.Value);
        Assert.True(assisted.Payout > 100m && assisted.Payout <= 300m);
        Assert.Equal(500m - 100m + assisted.Payout, assisted.BankrollAfter);
        Assert.False(Machine(501, draws).Spin(100, history).Assisted);
        Assert.False(Machine(500, draws).Spin(100, history with { UnrecoveredLoss = 199 }).Assisted);
        var dry = new AdaptiveSlotBalanceState { UnrecoveredLoss = 300, NonProfitSpins = 6 };
        Assert.True(Machine(2000, draws).Spin(100, dry).Assisted);
        Assert.False(Machine(2000, draws).Spin(100, dry with { NonProfitSpins = 5 }).Assisted);
        var profit = Machine(500, Enumerable.Repeat(0,20).Concat([5000])).Spin(100, history);
        Assert.False(profit.Assisted);
    }

    private static void AssertSameOutcome(NeonVaultSpinResult a, NeonVaultSpinResult b)
    {
        Assert.Equal(a.BaseGrid.ToArray(), b.BaseGrid.ToArray());
        Assert.Equal(a.FinalGrid.ToArray(), b.FinalGrid.ToArray());
        Assert.Equal(a.Payout, b.Payout);
        Assert.Equal(a.Payout, b.NaturalPayout!.Value);
        Assert.Equal(a.BankrollAfter, b.BankrollAfter);
        Assert.Equal(a.Blackout, b.Blackout);
        Assert.Equal(a.Jackpot, b.Jackpot);
        Assert.Equal(a.NearMiss, b.NearMiss);
        Assert.Equal(a.ExpandedReels.ToArray(), b.ExpandedReels.ToArray());
        Assert.Equal(a.BlackoutWildCells.ToArray(), b.BlackoutWildCells.ToArray());
        Assert.Equal(a.SecurityOverrideReel, b.SecurityOverrideReel);
        Assert.Equal(a.FreeSpinsAwarded, b.FreeSpinsAwarded);
        Assert.Equal(a.FreeSpinsRemaining, b.FreeSpinsRemaining);
        Assert.Equal(a.VaultEnergyAfter, b.VaultEnergyAfter);
        Assert.Equal(a.WaysWon, b.WaysWon);
    }

    // Independent check using the public paytable and the published ways normalization.
    private static (decimal Multiplier, int Ways) EvaluatePublishedWays(IReadOnlyList<NeonVaultSymbol> grid)
    {
        decimal multiplier = 0;
        int ways = 0;
        foreach (var symbol in NeonVaultRules.Symbols.Where(x => x.ThreeReels > 0))
        {
            var matches = Enumerable.Range(0, NeonVaultRules.Reels)
                .Select(reel => Enumerable.Range(0, NeonVaultRules.Rows).Count(row =>
                    grid[NeonVaultRules.Index(row, reel)] == symbol.Symbol ||
                    grid[NeonVaultRules.Index(row, reel)] == NeonVaultSymbol.Wild))
                .TakeWhile(count => count > 0).ToArray();
            if (matches.Length < 3) continue;
            int combinations = matches.Aggregate(1, (a, b) => a * b);
            decimal rate = matches.Length == 3 ? symbol.ThreeReels :
                matches.Length == 4 ? symbol.FourReels : symbol.FiveReels;
            multiplier += combinations * rate * 0.019m;
            ways += combinations;
        }
        return (multiplier, ways);
    }

    private static int[] NoMatchGrid() =>
    [
        0,28,50,68,82,
        0,28,50,68,82,
        0,28,50,68,82,
        0,28,50,68,82,
    ];

    private static NeonVaultSession Machine(decimal bankroll, IEnumerable<int> values)
    {
        var queue = new Queue<int>(values);
        return new NeonVaultSession(bankroll, _ => queue.Dequeue());
    }
}
