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

    // Individual recovery tuning for the two higher-volatility video slots.
    // Other engines continue using ShouldAssist and its original zero-return thresholds.
    internal static bool ShouldAssistNetLoss(AdaptiveSlotBalanceState state, decimal bankroll,
        decimal bet, decimal naturalPayout, int walletStakes, int drySpins, int dryDeficitStakes)
    {
        ArgumentNullException.ThrowIfNull(state);
        if (bet <= 0m || bankroll < bet || naturalPayout < 0m || naturalPayout >= bet)
            return false;

        // A smaller absolute deficit is sufficient for earlier recovery; the existing
        // candidate cap of deficit + stake prevents converting it into a new net gain.
        return (bankroll <= bet * walletStakes && state.UnrecoveredLoss >= bet * 2m)
            || (state.NonProfitSpins >= drySpins && state.UnrecoveredLoss >= bet * dryDeficitStakes);
    }

    /// <summary>Find a real ordinary-line outcome, with no added or removed feature symbols.
    /// Candidates are evaluated without mutating game state or consuming additional RNG.
    /// The caller commits only the chosen grid. No candidate can return more than 5x.</summary>
    internal static T[]? FindRecoveryGrid<T>(T[] original, decimal bet, AdaptiveSlotBalanceState state,
        IEnumerable<IReadOnlyList<int>> lines, IEnumerable<T> ordinarySymbols, Func<T, bool> isProtected,
        Func<T[], decimal> payout, int minMatch) where T : struct, Enum
    {
        decimal cap = Math.Min(5m * bet, state.UnrecoveredLoss + bet);
        T[]? best = null;
        decimal bestPayout = bet;
        int bestChanges = int.MaxValue;
        foreach (var line in lines)
        {
            for (int length = minMatch; length <= line.Count; length++)
            foreach (T symbol in ordinarySymbols)
            {
                var candidate = (T[])original.Clone();
                int changes = 0;
                for (int i = 0; i < length; i++)
                {
                    int cell = line[i];
                    if (isProtected(candidate[cell]) || EqualityComparer<T>.Default.Equals(candidate[cell], symbol))
                        continue;
                    candidate[cell] = symbol;
                    changes++;
                }
                if (changes == 0) continue;
                decimal amount = payout(candidate);
                if (amount <= bet || amount > cap || amount < bestPayout ||
                    (amount == bestPayout && changes >= bestChanges)) continue;
                best = candidate;
                bestPayout = amount;
                bestChanges = changes;
            }
        }
        return best;
    }

    /// <summary>Unmodified free spins contribute their actual return to the same RTP
    /// and deficit ledger, without adding paid spins, wager or dry-spin count.</summary>
    internal static AdaptiveSlotBalanceState RecordFreeReturn(AdaptiveSlotBalanceState state, decimal payout)
    {
        if (payout < 0m) throw new ArgumentOutOfRangeException(nameof(payout));
        return state with
        {
            NaturalReturned = state.NaturalReturned + payout,
            EffectiveReturned = state.EffectiveReturned + payout,
            UnrecoveredLoss = Math.Max(0m, state.UnrecoveredLoss - payout),
            NonProfitSpins = payout > 0m ? 0 : state.NonProfitSpins,
        };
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
