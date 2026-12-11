namespace BlackjackCasino.Core;

/// <summary>Persisted, per-slot virtual-play-money assistance history. All money is absolute,
/// never a count of stakes that could be converted at a later, higher wager.</summary>
public sealed record AdaptiveSlotBalanceState
{
    public long PaidSpins { get; init; }
    public long AssistedSpins { get; init; }
    public decimal TotalWagered { get; init; }
    public decimal NaturalReturned { get; init; }
    public decimal EffectiveReturned { get; init; }
    public decimal UnrecoveredLoss { get; init; }
    public int NonProfitSpins { get; init; }
}

/// <summary>Version 1: bounded recovery of prior virtual losses, only when a base
/// outcome would pay nothing. The engine is responsible for a valid result.</summary>
public static class AdaptiveSlotBalanceService
{
    public const int CriticalWalletStakes = 2;
    public const int CriticalDeficitStakes = 4;
    public const int DrySpinThreshold = 16;
    public const int DryDeficitStakes = 8;

    public static bool ShouldAssist(AdaptiveSlotBalanceState state, decimal bankroll, decimal bet, decimal naturalPayout)
    {
        ArgumentNullException.ThrowIfNull(state);
        if (bet <= 0 || bankroll < bet || naturalPayout != 0m)
            return false;

        // A 5x return has a 4x net profit. Require at least that much prior
        // actual loss so assistance alone cannot create a new net profit.
        return (bankroll <= bet * CriticalWalletStakes && state.UnrecoveredLoss >= bet * CriticalDeficitStakes)
            || (state.NonProfitSpins >= DrySpinThreshold && state.UnrecoveredLoss >= bet * DryDeficitStakes);
    }

    internal static AdaptiveSlotBalanceState Record(AdaptiveSlotBalanceState state, decimal bet,
        decimal naturalPayout, decimal effectivePayout)
    {
        if (bet <= 0 || naturalPayout < 0 || effectivePayout < naturalPayout)
            throw new ArgumentOutOfRangeException(nameof(effectivePayout), "Invalid adaptive settlement.");

        return state with
        {
            PaidSpins = state.PaidSpins + 1,
            AssistedSpins = state.AssistedSpins + (effectivePayout > naturalPayout ? 1 : 0),
            TotalWagered = state.TotalWagered + bet,
            NaturalReturned = state.NaturalReturned + naturalPayout,
            EffectiveReturned = state.EffectiveReturned + effectivePayout,
            UnrecoveredLoss = Math.Max(0m, Math.Max(0m, state.UnrecoveredLoss) + bet - effectivePayout),
            NonProfitSpins = effectivePayout > bet ? 0
                : Math.Clamp(state.NonProfitSpins, 0, DrySpinThreshold - 1) + 1,
        };
    }
}
