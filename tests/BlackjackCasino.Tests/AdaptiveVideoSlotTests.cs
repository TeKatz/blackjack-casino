using System.Text.Json;
using BlackjackCasino.Core;

namespace BlackjackCasino.Tests;

public sealed class AdaptiveVideoSlotTests
{
    private static readonly AdaptiveSlotBalanceState Eligible = new() { UnrecoveredLoss = 800, NonProfitSpins = 16 };

    [Fact]
    public void NineLivesImprovesZeroPayGridAndPreservesFeatureCells()
    {
        int[] rolls = [0, 280, 510, 690, 810, 890, 280, 510, 970];
        NineLivesSpinResult original = Nine(200, rolls).Spin(100);
        NineLivesSpinResult result = Nine(200, rolls).Spin(100, Eligible);
        Assert.Equal(0m, original.Payout);
        Assert.True(result.Assisted);
        Assert.Equal(0m, result.NaturalPayout!.Value);
        Assert.InRange(result.Payout, 101m, 500m);
        Assert.Equal(original.BonusCount, result.BonusCount);
        Assert.Equal(NineLivesSymbol.Bonus, result.Grid[8]);
        Assert.False(result.FullGridFrenzy);
        Assert.Null(result.PounceWildCell);
        var evaluation = NineLivesRules.Evaluate(result.Grid);
        Assert.Equal(result.Payout, evaluation.Multiplier * 100);
        Assert.Equal(evaluation.WinningLines.ToArray(), result.WinningLines.ToArray());
        Assert.True(evaluation.WinningCells.SetEquals(result.WinningCells));
        Assert.Equal(200 - 100 + result.Payout, result.BankrollAfter);
    }

    [Fact]
    public void NineLivesPartialNetLossRecoversEarlierWithoutChangingBreakEvenOrProfit()
    {
        int[] rolls = [0,0,0,690,810,890,280,510,970];
        var natural = Nine(400, rolls).Spin(100);
        Assert.Equal(75m, natural.Payout);
        var history = new AdaptiveSlotBalanceState { UnrecoveredLoss = 200 };
        var assisted = Nine(400, rolls).Spin(100, history);
        Assert.True(assisted.Assisted);
        Assert.Equal(75m, assisted.NaturalPayout!.Value);
        Assert.True(assisted.Payout > 100m && assisted.Payout <= 300m);
        Assert.Equal(400m - 100m + assisted.Payout, assisted.BankrollAfter);
        Assert.Equal(natural.Grid[8], assisted.Grid[8]);
        Assert.False(Nine(401, rolls).Spin(100, history).Assisted);
        Assert.False(Nine(400, rolls).Spin(100, history with { UnrecoveredLoss = 199 }).Assisted);
        var dry = new AdaptiveSlotBalanceState { UnrecoveredLoss = 400, NonProfitSpins = 8 };
        Assert.True(Nine(2000, rolls).Spin(100, dry).Assisted);
        Assert.False(Nine(2000, rolls).Spin(100, dry with { NonProfitSpins = 7 }).Assisted);
        int[] profitable = [280,280,280,690,810,890,280,510,970];
        var win = Nine(400, profitable).Spin(100, history);
        Assert.True(win.Payout > 100m);
        Assert.False(win.Assisted);
    }

    [Fact]
    public void NineLivesNaturalFrenzyAndBonusSpinsRemainIdentical()
    {
        int[] frenzy = Enumerable.Repeat(890, 9).ToArray();
        var jackpot = Nine(200, frenzy).Spin(100, Eligible);
        Assert.True(jackpot.FullGridFrenzy);
        Assert.False(jackpot.Assisted);
        Assert.Equal(500_000m, jackpot.Payout);

        int[] draws = [970,970,970,0,280,510,690,810,890, 0,26,48,65,77,85,25,47,64];
        var baseline = Nine(200, draws);
        var assisted = Nine(200, draws);
        var a = baseline.Spin(100);
        var b = assisted.Spin(100, Eligible);
        Assert.Equal(a.Grid.ToArray(), b.Grid.ToArray());
        Assert.Equal(a.Payout, b.Payout);
        Assert.False(b.Assisted);
        Assert.Equal(9, b.BonusSpinsAwarded);
        var free = assisted.Spin(1, Eligible);
        var naturalFree = baseline.Spin(1);
        Assert.True(free.IsBonusSpin);
        Assert.Equal(0m, free.Stake);
        Assert.Equal(naturalFree.Grid.ToArray(), free.Grid.ToArray());
        Assert.Equal(naturalFree.Payout, free.Payout);
        Assert.False(free.Assisted);
        Assert.Equal(8, free.BonusSpinsRemaining);
    }

    [Fact]
    public void RubyImprovesZeroPayGridWithoutChangingElephantsOrRubies()
    {
        var grid = new[] {
            IndianRubySymbol.Ace, IndianRubySymbol.King, IndianRubySymbol.Queen, IndianRubySymbol.Jack, IndianRubySymbol.Ten,
            IndianRubySymbol.King, IndianRubySymbol.Queen, IndianRubySymbol.Jack, IndianRubySymbol.Ten, IndianRubySymbol.Ace,
            IndianRubySymbol.Spices, IndianRubySymbol.Jack, IndianRubySymbol.Ten, IndianRubySymbol.Ace, IndianRubySymbol.Elephant };
        IndianRubySpinResult original = Ruby(200, grid).Spin(100);
        IndianRubySpinResult result = Ruby(200, grid).Spin(100, Eligible);
        Assert.Equal(0m, original.Payout);
        Assert.True(result.Assisted);
        Assert.Equal(0m, result.NaturalPayout!.Value);
        Assert.InRange(result.Payout, 101m, 500m);
        Assert.False(result.ElephantBonus);
        Assert.Equal(IndianRubySymbol.Elephant, result.BaseGrid[14]);
        Assert.DoesNotContain(IndianRubySymbol.Ruby, result.BaseGrid);
        Assert.Equal(result.BaseGrid.ToArray(), result.FinalGrid.ToArray());
        Assert.Equal(IndianRubyRules.Evaluate(result.BaseGrid).Multiplier * 10, result.Payout);
        Assert.Equal(IndianRubyRules.Evaluate(result.BaseGrid).Lines, result.WinningLines.ToArray());
        Assert.Equal(200 - 100 + result.Payout, result.BankrollAfter);
    }

    [Fact]
    public void RubyNaturalElephantBonusRemainsIdentical()
    {
        int Draw(int max) => 0;
        var natural = new IndianRubySession(200, Draw).Spin(100);
        var assisted = new IndianRubySession(200, Draw).Spin(100, Eligible);
        Assert.True(assisted.ElephantBonus);
        Assert.False(assisted.Assisted);
        Assert.Equal(natural.Payout, assisted.Payout);
        Assert.Equal(natural.BaseGrid.ToArray(), assisted.BaseGrid.ToArray());
        Assert.Equal(natural.FinalGrid.ToArray(), assisted.FinalGrid.ToArray());
        Assert.Equal(natural.HeldCells.ToArray(), assisted.HeldCells.ToArray());
    }

    [Fact]
    public void SeparateHistoriesRecordOnceAndFreeReturnsDoNotCountAsPaidSpins()
    {
        var profile = new PlayerProfileState { SlotTrackingVersion = 1 };
        profile.NineLives.AdaptiveBalance = Eligible;
        profile.IndianRuby.AdaptiveBalance = Eligible;
        var progression = new SlotProgression(new ProgressionService(profile));
        var nine = Nine(200, [0,280,510,690,810,890,280,510,970]).Spin(100, Eligible);
        progression.Process(nine);
        Assert.Equal(ProgressionAward.None, progression.Process(nine));
        Assert.Equal(1L, profile.NineLives.AdaptiveBalance!.PaidSpins);
        Assert.Equal(1L, profile.NineLives.AdaptiveBalance.AssistedSpins);
        Assert.Equal(0L, profile.IndianRuby.AdaptiveBalance!.PaidSpins);
        var bonusMachine = Nine(200, [970,970,970,0,280,510,690,810,890, 0,0,0,26,48,65,77,85,47]);
        var trigger = bonusMachine.Spin(100, Eligible);
        progression.Process(trigger);
        var prior = profile.NineLives.AdaptiveBalance!;
        var free = bonusMachine.Spin(1, Eligible);
        progression.Process(free);
        var next = profile.NineLives.AdaptiveBalance!;
        Assert.Equal(prior.PaidSpins, next.PaidSpins);
        Assert.Equal(prior.TotalWagered, next.TotalWagered);
        Assert.Equal(prior.NaturalReturned + free.Payout, next.NaturalReturned);
        Assert.Equal(prior.EffectiveReturned + free.Payout, next.EffectiveReturned);
        Assert.Equal(Math.Max(0m, prior.UnrecoveredLoss - free.Payout), next.UnrecoveredLoss);
        var restored = JsonSerializer.Deserialize<PlayerProfileState>(JsonSerializer.Serialize(profile))!;
        Assert.Equal(next, restored.NineLives.AdaptiveBalance);
        Assert.Equal(Eligible, restored.IndianRuby.AdaptiveBalance);
        Assert.Null(restored.NeonVault.AdaptiveBalance);
    }

    private static NineLivesSession Nine(decimal bankroll, IEnumerable<int> values)
    {
        var queue = new Queue<int>(values);
        return new NineLivesSession(bankroll, _ => queue.Dequeue());
    }

    private static IndianRubySession Ruby(decimal bankroll, IndianRubySymbol[] symbols)
    {
        int index = 0;
        return new IndianRubySession(bankroll, _ =>
        {
            int reel = index % IndianRubyRules.Reels;
            IndianRubySymbol symbol = symbols[index++];
            int roll = 0;
            foreach (var entry in IndianRubyRules.BaseSymbolWeights)
            {
                if (entry.Symbol == IndianRubySymbol.Ruby && reel is not (>= 1 and <= 3)) continue;
                if (entry.Symbol == symbol) return roll;
                roll += entry.Weight;
            }
            throw new InvalidOperationException("Unsupported symbol");
        });
    }
}
