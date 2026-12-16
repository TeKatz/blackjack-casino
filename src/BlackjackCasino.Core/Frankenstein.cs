using System.Security.Cryptography;

namespace BlackjackCasino.Core;

public enum LabSymbol { Ace, King, Queen, Jack, Serum, Skull, Creature, Heart, Coil }
public sealed record LabWin(int Line, LabSymbol Symbol, int Count, decimal Amount);
public sealed record LabPulse(decimal[] Cells, int Remaining);
public sealed record LabSpin(Guid Id, decimal Bet, LabSymbol[] Grid, LabWin[] Wins,
    LabPulse[] Pulses, decimal Bonus, decimal Payout, decimal Natural, DateTimeOffset CompletedAt)
{
    public int[] CoinCells { get; init; } = [];
    public bool Purchased { get; init; }
}

public sealed class LabStatistics : SlotStatistics
{
    public long Coins { get; set; }
    public long EarnedCoins { get; set; }
    public long SpentCoins { get; set; }
    public long Purchases { get; set; }
    public long Triggers { get; set; }
    public long FullBoards { get; set; }
    public long ChargedCells { get; set; }
    public int MostCoins { get; set; }
    public int BestBoard { get; set; }
    public decimal BestBonus { get; set; }
    public decimal PurchasedReturns { get; set; }
    public List<decimal> RecentBets { get; set; } = [];

    [System.Text.Json.Serialization.JsonIgnore]
    public decimal AverageBet => RecentBets.Count == 0 ? 0m :
        decimal.Round(RecentBets.Average(), 2, MidpointRounding.AwayFromZero);

    public void Normalize()
    {
        RecentBets = (RecentBets ?? []).Where(bet => Frankenstein.Bets.Contains(bet)).TakeLast(100).ToList();
        Coins = Math.Max(0, Coins);
    }

    internal void RecordBoard(LabSpin spin)
    {
        if (spin.Pulses.Length == 0) return;
        int count = spin.Pulses[^1].Cells.Count(v => v > 0);
        if (!spin.Purchased) Triggers++;
        if (count == 15) FullBoards++;
        ChargedCells += count;
        BestBoard = Math.Max(BestBoard, count);
        BestBonus = Math.Max(BestBonus, spin.Bonus);
    }
}

/// <summary>All pulses are resolved with the paid spin or coin purchase. Revealing them is presentation only.</summary>
public static class Frankenstein
{
    public const int Price = 120;
    public const int CoinPercent = 4;
    public static IReadOnlyList<decimal> Bets { get; } = Array.AsReadOnly<decimal>(
        [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 7500, 10000]);
    public static IReadOnlyList<IReadOnlyList<int>> Lines { get; } =
    [
        [0,1,2,3,4], [5,6,7,8,9], [10,11,12,13,14], [0,6,12,8,4], [10,6,2,8,14],
        [0,1,7,3,4], [10,11,7,13,14], [5,1,2,3,9], [5,11,12,13,9], [5,1,7,13,9],
    ];
    public static IReadOnlyList<IReadOnlyList<decimal>> Paytable { get; } =
    [
        [.8m,2,8], [.8m,2,8], [1,3,10], [1.2m,4,14], [2,6,20], [3,10,40], [6,24,100],
    ];
    private static readonly LabSymbol[] Ordinary = Enum.GetValues<LabSymbol>().Take(7).ToArray();

    private static LabSymbol Draw(int roll) => roll switch
    {
        < 180 => LabSymbol.Ace, < 350 => LabSymbol.King, < 510 => LabSymbol.Queen,
        < 660 => LabSymbol.Jack, < 790 => LabSymbol.Serum, < 875 => LabSymbol.Skull,
        < 920 => LabSymbol.Creature, < 955 => LabSymbol.Heart, _ => LabSymbol.Coil,
    };

    public static LabWin[] Evaluate(LabSymbol[] grid, decimal bet)
    {
        if (grid.Length != 15 || !Bets.Contains(bet)) throw new ArgumentException("Invalid lab spin.");
        var wins = new List<LabWin>();
        for (int i = 0; i < Lines.Count; i++)
        {
            LabWin? best = null;
            foreach (var symbol in Ordinary)
            {
                int count = 0;
                foreach (int cell in Lines[i])
                {
                    if (grid[cell] != symbol && grid[cell] != LabSymbol.Heart) break;
                    count++;
                }
                if (count < 3) continue;
                decimal amount = bet * Paytable[(int)symbol][count - 3];
                if (best is null || amount > best.Amount) best = new(i, symbol, count, amount);
            }
            if (best != null) wins.Add(best);
        }
        return wins.ToArray();
    }

    private static LabPulse[] Awaken(LabSymbol[] grid, Func<int,int> next)
    {
        if (grid.Count(s => s == LabSymbol.Coil) < 3) return [];
        decimal Charge() => next(100) switch
        {
            < 40 => .5m, < 80 => 1m, < 95 => 2m, < 99 => 5m, _ => 10m,
        };
        var cells = grid.Select(s => s == LabSymbol.Coil ? Charge() : 0m).ToArray();
        int remaining = cells.Contains(0m) ? 3 : 0;
        var pulses = new List<LabPulse> { new(cells.ToArray(), remaining) };
        while (remaining > 0)
        {
            remaining--;
            for (int i = 0; i < cells.Length; i++)
            {
                if (cells[i] != 0m || next(1000) >= 55) continue;
                cells[i] = Charge();
                remaining = 3;
            }
            if (!cells.Contains(0m)) remaining = 0;
            pulses.Add(new(cells.ToArray(), remaining));
        }
        return pulses.ToArray();
    }

    private static decimal BonusValue(LabPulse[] pulses, decimal bet)
    {
        if (pulses.Length == 0) return 0m;
        var final = pulses[^1].Cells;
        return decimal.Round(bet * (final.Sum() + (final.Contains(0m) ? 0 : 25)), 2,
            MidpointRounding.AwayFromZero);
    }

    // Only call on the isolated profile candidate that will be journalled with the wallet.
    public static LabSpin Purchase(LabStatistics stats, Func<int,int>? random = null)
    {
        decimal bet = stats.AverageBet;
        if (stats.Coins < Price || bet < Bets[0] || bet > Bets[^1])
            throw new InvalidOperationException("Laboratory bonus unavailable.");
        Func<int,int> next = random ?? RandomNumberGenerator.GetInt32;
        var positions = Enumerable.Range(0, 15).ToArray();
        var grid = Enumerable.Range(0, 15).Select(_ => Ordinary[next(Ordinary.Length)]).ToArray();
        for (int i = 0; i < 3; i++)
        {
            int pick = i + next(15 - i);
            (positions[i], positions[pick]) = (positions[pick], positions[i]);
            grid[positions[i]] = LabSymbol.Coil;
        }
        var pulses = Awaken(grid, next);
        decimal payout = BonusValue(pulses, bet);
        var spin = new LabSpin(Guid.NewGuid(), bet, grid, [], pulses, payout, payout, payout,
            DateTimeOffset.UtcNow) { Purchased = true };
        stats.Coins -= Price;
        stats.SpentCoins += Price;
        stats.Purchases++;
        stats.PurchasedReturns += payout;
        stats.TotalReturned += payout;
        stats.BiggestPayout = Math.Max(stats.BiggestPayout, payout);
        stats.RecordBoard(spin);
        stats.AdaptiveBalance = AdaptiveSlotBalanceService.RecordFreeReturn(stats.AdaptiveBalance ?? new(), payout);
        return spin;
    }

    public static LabSpin Spin(decimal bankroll, decimal bet, AdaptiveSlotBalanceState history,
        Func<int,int>? random = null)
    {
        if (!Bets.Contains(bet) || bet > bankroll) throw new ArgumentOutOfRangeException(nameof(bet));
        Func<int,int> next = random ?? RandomNumberGenerator.GetInt32;
        var grid = Enumerable.Range(0, 15).Select(_ => Draw(next(1000))).ToArray();
        var pulses = Awaken(grid, next);
        decimal bonus = BonusValue(pulses, bet);
        var wins = Evaluate(grid, bet);
        decimal natural = wins.Sum(w => w.Amount) + bonus;
        if (AdaptiveSlotBalanceService.ShouldAssist(history, bankroll, bet, natural))
        {
            grid = AdaptiveSlotBalanceService.FindRecoveryGrid(grid, bet, history, Lines, Ordinary,
                symbol => symbol is LabSymbol.Heart or LabSymbol.Coil,
                candidate => Evaluate(candidate, bet).Sum(w => w.Amount), 3) ?? grid;
            wins = Evaluate(grid, bet);
        }
        return new(Guid.NewGuid(), bet, grid, wins, pulses, bonus, wins.Sum(w => w.Amount) + bonus,
            natural, DateTimeOffset.UtcNow)
        {
            CoinCells = Enumerable.Range(0, grid.Length).Where(_ => next(100) < CoinPercent).ToArray(),
        };
    }
}
