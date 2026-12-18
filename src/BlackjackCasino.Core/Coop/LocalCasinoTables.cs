using BlackjackCasino.Core.Poker;

namespace BlackjackCasino.Core.Coop;

internal sealed class PairRoulette(bool shared) : LocalTable
{
    private static readonly string[] Fields = [
        "red", "black", "even", "odd", "low", "high", "d1", "d2", "d3", "c1", "c2", "c3",
        .. Enumerable.Range(0, 37).Select(n => $"n{n}")];
    private readonly decimal[] chips = [1000, 1000];
    private readonly List<RouletteBet>[] slips = [new(), new()];
    private readonly List<int> history = [];
    private RouletteResult[]? results;
    private decimal Available(int seat) => Math.Min(chips[seat], Roulette.Maximum) - slips[seat].Sum(b => b.Amount);
    protected override bool Apply(int choice)
    {
        if (results != null)
        {
            if (choice != -1) return false;
            results = null;
            foreach (var slip in slips) slip.Clear();
            return true;
        }

        var bets = slips[Turn];
        if (choice >= 0 && choice < Fields.Length)
        {
            if (Available(Turn) < Roulette.Minimum) return false;
            string key = Fields[choice];
            int i = bets.FindIndex(b => b.Key == key);
            if (i < 0) bets.Add(new(key, Roulette.Minimum));
            else bets[i] = new(key, bets[i].Amount + Roulette.Minimum);
            return true;
        }
        if (bets.Count == 0) return false;
        if (choice == -2) { bets.Clear(); return true; }
        if (choice != -1) return false;
        Turn = 1 - Turn;
        if (Turn != history.Count % 2) return true;

        int number = Roulette.Draw();
        history.Add(number);
        results = [Roulette.Settle(slips[0], chips[0], number), Roulette.Settle(slips[1], chips[1], number)];
        for (int i = 0; i < 2; i++) chips[i] = results[i].Bankroll;
        Turn = history.Count % 2;
        if (shared && chips.Sum() >= 3000) Result = "won";
        else if (history.Count >= 10 || chips.Min() < Roulette.Minimum)
            Result = shared ? "lost" : chips[0] == chips[1] ? "draw" : chips[0] > chips[1] ? "first" : "second";
        return true;
    }

    protected override object View() => new
    {
        Chips = chips, Roulette.Minimum, Roulette.Maximum, Fields, History = history.ToArray(), Settled = results != null,
        Red = Roulette.Wheel.Where(Roulette.IsRed).ToArray(),
        Stakes = slips.Select(bets => bets.Sum(b => b.Amount)).ToArray(),
        Slips = slips.Select(bets => bets.ToDictionary(b => b.Key, b => b.Amount)).ToArray(),
        Net = results?.Select(r => r.Net).ToArray()
    };
}

internal sealed class TagPoker : LocalTable
{
    private readonly Random random = new();
    private PokerTable table;
    internal TagPoker() => table = Holdem.Start("sitgo", 6, 1000, 1, random);

    private int[] Raises()
    {
        if (table.Complete || !Holdem.CanRaise(table, 0)) return [];
        int max = table.Seats[0].Stack + table.Seats[0].StreetBet;
        int min = Holdem.MinimumRaiseTo(table);
        return new[] { min, min * 2, max }.Where(v => v <= max).Distinct().ToArray();
    }
    protected override bool Apply(int choice)
    {
        if (table.Complete)
        {
            if (choice != -1 || table.Placement != 0) return false;
            table = Holdem.Next(table, random);
        }
        else
        {
            int[] amounts = Raises();
            if (choice < 0 || choice >= 2 + amounts.Length) return false;
            table = Holdem.Act(table, choice switch { 0 => "call", 1 => "fold", _ => "raise" },
                choice < 2 ? 0 : amounts[choice - 2], random);
            Turn = 1 - Turn;
        }
        if (table.Placement > 0) Result = table.Placement == 1 ? "won" : "lost";
        return true;
    }
    private static string Face(int card) =>
        (card % 13 == 8 ? "10" : "23456789TJQKA"[card % 13].ToString()) + "♣♦♥♠"[card / 13];
    protected override object View() => new
    {
        table.Hand, table.BigBlind, table.Placement, DealerSeat = table.Dealer, Settled = table.Complete,
        Pot = table.Complete ? table.Pot : table.Seats.Sum(s => s.Contribution),
        Call = table.Complete ? 0 : Holdem.ToCall(table, 0), Raises = Raises(),
        Community = table.Board.Select(Face).ToArray(),
        Seats = table.Seats.Select((s,i) => new
        {
            s.Stack, s.StreetBet, s.Folded, s.Award, s.Action,
            Cards = i == 0 || (table.Showdown && !s.Folded) ? s.Cards.Select(Face).ToArray() : Array.Empty<string>()
        }).ToArray()
    };
}
