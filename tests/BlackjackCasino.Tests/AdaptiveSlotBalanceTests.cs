using System.Text.Json;
using BlackjackCasino.Core;

namespace BlackjackCasino.Tests;

public sealed class AdaptiveSlotBalanceTests
{
    [Fact]
    public void CriticalWalletImprovesOnlyLossToValidCherryTriple()
    {
        var state = new AdaptiveSlotBalanceState { UnrecoveredLoss = 400 };
        var machine = Machine(200, SlotSymbol.Bar, SlotSymbol.Seven, SlotSymbol.Lemon);
        SlotSpinResult spin = machine.Spin(100, state);
        Assert.True(spin.Assisted);
        Assert.Equal(0m, spin.NaturalPayout!.Value);
        Assert.Equal(5, spin.Multiplier);
        Assert.All(spin.Symbols, symbol => Assert.Equal(SlotSymbol.Cherry, symbol));
        Assert.Equal(spin.Symbols.ToArray(), spin.Stops.Select(SlotMachineRules.SymbolAt).ToArray());
        Assert.Equal(500m, spin.Payout);
        Assert.Equal(600m, machine.Bankroll);
        Assert.Equal(400m, state.UnrecoveredLoss); // Evaluation is not a profile mutation.
    }

    [Theory]
    [InlineData(SlotSymbol.Cherry, SlotSymbol.Cherry, SlotSymbol.Lemon, 1)]
    [InlineData(SlotSymbol.Cherry, SlotSymbol.Cherry, SlotSymbol.Cherry, 5)]
    [InlineData(SlotSymbol.Seven, SlotSymbol.Seven, SlotSymbol.Seven, 100)]
    public void NeverChangesNaturalRefundOrWin(SlotSymbol a, SlotSymbol b, SlotSymbol c, int multiplier)
    {
        var state = new AdaptiveSlotBalanceState { UnrecoveredLoss = 900, NonProfitSpins = 16 };
        var machine = Machine(100, a, b, c);
        SlotSpinResult spin = machine.Spin(100, state);
        Assert.False(spin.Assisted);
        Assert.Equal(multiplier, spin.Multiplier);
        Assert.Equal(spin.Payout, spin.NaturalPayout!.Value);
        Assert.Equal(new[] { a, b, c }, spin.Symbols.ToArray());
    }

    [Fact]
    public void DryRunRequiresRealDeficitAndCannotBeMultipliedByRaisingStake()
    {
        var state = new AdaptiveSlotBalanceState { UnrecoveredLoss = 800, NonProfitSpins = 16 };
        Assert.True(AdaptiveSlotBalanceService.ShouldAssist(state, 3000, 100, 0));
        Assert.False(AdaptiveSlotBalanceService.ShouldAssist(state, 3000, 200, 0));
        Assert.False(AdaptiveSlotBalanceService.ShouldAssist(state with { NonProfitSpins = 15 }, 3000, 100, 0));
        Assert.False(AdaptiveSlotBalanceService.ShouldAssist(state with { UnrecoveredLoss = 399 }, 200, 100, 0));
        Assert.False(AdaptiveSlotBalanceService.ShouldAssist(state, 50, 100, 0));
    }

    [Fact]
    public void SettledHistoryPersistsAndProgressionDoesNotCountDiscardedOrRepeatedSpin()
    {
        var profile = new PlayerProfileState { SlotTrackingVersion = 1 };
        var service = new ProgressionService(profile);
        var progression = new SlotProgression(service);
        var machine = Machine(600, SlotSymbol.Bar, SlotSymbol.Seven, SlotSymbol.Lemon);
        for (int i = 0; i < 4; i++)
        {
            SlotSpinResult loss = machine.Spin(100, profile.Slots.AdaptiveBalance ?? new());
            Assert.False(loss.Assisted);
            progression.Process(loss);
        }
        Assert.Equal(200m, machine.Bankroll);
        Assert.Equal(400m, profile.Slots.AdaptiveBalance!.UnrecoveredLoss);
        var restored = JsonSerializer.Deserialize<PlayerProfileState>(JsonSerializer.Serialize(profile))!;
        var resumed = Machine(machine.Bankroll, SlotSymbol.Bar, SlotSymbol.Seven, SlotSymbol.Lemon);
        var restoredProgression = new SlotProgression(new ProgressionService(restored));
        SlotSpinResult assisted = resumed.Spin(100, restored.Slots.AdaptiveBalance);
        Assert.True(assisted.Assisted);
        restoredProgression.Process(assisted);
        Assert.Equal(ProgressionAward.None, restoredProgression.Process(assisted));
        var state = restored.Slots.AdaptiveBalance!;
        Assert.Equal(5L, state.PaidSpins);
        Assert.Equal(1L, state.AssistedSpins);
        Assert.Equal(500m, state.TotalWagered);
        Assert.Equal(0m, state.NaturalReturned);
        Assert.Equal(500m, state.EffectiveReturned);
        Assert.Equal(0m, state.UnrecoveredLoss);
        Assert.Equal(0, state.NonProfitSpins);
        Assert.Equal(5L, restored.Slots.Spins);
        Assert.Equal(500m, restored.Slots.TotalReturned);
        Assert.Null(restored.IndianRuby.AdaptiveBalance);
        Assert.Null(restored.NeonVault.AdaptiveBalance);
        Assert.Null(restored.NineLives.AdaptiveBalance);
    }

    [Fact]
    public void BaselineAndInvalidSpinRemainUnchanged()
    {
        var baseline = Machine(100, SlotSymbol.Bar, SlotSymbol.Seven, SlotSymbol.Lemon);
        Assert.Null(baseline.Spin(100).NaturalPayout);
        Assert.Equal(0m, baseline.Bankroll);
        var state = new AdaptiveSlotBalanceState { UnrecoveredLoss = 800 };
        var invalid = new SlotMachineSession(50, _ => throw new Exception("Must not draw"));
        Assert.Throws<InvalidOperationException>(() => invalid.Spin(100, state));
        Assert.Equal(50m, invalid.Bankroll);
        Assert.Equal(800m, state.UnrecoveredLoss);
    }

    private static SlotMachineSession Machine(decimal bankroll, params SlotSymbol[] symbols)
    {
        int index = 0;
        return new SlotMachineSession(bankroll, _ =>
        {
            SlotSymbol symbol = symbols[index++ % symbols.Length];
            return Enumerable.Range(0, SlotMachineRules.ReelStops).First(stop => SlotMachineRules.SymbolAt(stop) == symbol);
        });
    }
}
