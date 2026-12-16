using System.Security.Cryptography;

namespace BlackjackCasino.Core;

public enum LabSymbol { Ace, King, Queen, Jack, Serum, Skull, Creature, Heart, Coil }
public sealed record LabWin(int Line, LabSymbol Symbol, int Count, decimal Amount);
public sealed record LabPulse(decimal[] Cells, int Remaining);
public sealed record LabSpin(Guid Id, decimal Bet, LabSymbol[] Grid, LabWin[] Wins,
    LabPulse[] Pulses, decimal Bonus, decimal Payout, decimal Natural, DateTimeOffset CompletedAt);

/// <summary>All pulses are resolved with the paid spin. Revealing them is presentation only.</summary>
public static class Frankenstein
{
    public static IReadOnlyList<decimal> Bets { get; } = Array.AsReadOnly<decimal>(
        [1, 5, 10, 25, 50, 100, 250, 500, 1000]);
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

    public static LabSpin Spin(decimal bankroll, decimal bet, AdaptiveSlotBalanceState history,
        Func<int,int>? random = null)
    {
        if (!Bets.Contains(bet) || bet > bankroll) throw new ArgumentOutOfRangeException(nameof(bet));
        Func<int,int> next = random ?? RandomNumberGenerator.GetInt32;
        var grid = Enumerable.Range(0, 15).Select(_ => Draw(next(1000))).ToArray();
        var pulses = Awaken(grid, next);
        decimal bonus = 0;
        if (pulses.Length > 0)
        {
            var final = pulses[^1].Cells;
            bonus = bet * (final.Sum() + (final.Contains(0m) ? 0 : 25));
        }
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
            natural, DateTimeOffset.UtcNow);
    }
}
