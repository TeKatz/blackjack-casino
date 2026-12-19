using BlackjackCasino.Core.Chess;
using BlackjackCasino.Core.Kniffel;
using BlackjackCasino.Core.Memory;

namespace BlackjackCasino.Core.Coop;

// Session-only play. Commands must match the current seat, table and revision.
// No profile writer, career RNG, rewards or real wallet is attached.
public abstract class LocalTable
{
    public Guid Id { get; } = Guid.NewGuid();
    public int Revision { get; private set; }
    public int Turn { get; protected set; }
    public string Result { get; protected set; } = "";
    public static LocalTable? Create(string mode) => mode switch
    {
        "blackjack" or "blackjack-team" => new PairBlackjack(mode == "blackjack-team"),
        "roulette" or "roulette-vs" => new PairRoulette(mode == "roulette"),
        "texas-holdem" => new TagPoker(),
        "sudoku" => new PairSudoku(),
        "minesweeper" => new PairSweep(),
        "words" or "words-de" => new PairWords(false, mode == "words-de"),
        "words-vs" or "words-vs-de" => new PairWords(true, mode == "words-vs-de"),
        "memory" or "memory-vs" => new PairMemory(mode == "memory"),
        "chess" or "chess-vs" => new PairChess(mode == "chess"),
        "dice" or "dice-vs" or "dice-team" => new PairDice(mode),
        _ => null
    };
    public bool Play(int revision, int seat, int choice)
    {
        if (revision != Revision || seat != Turn || Result.Length > 0 || !Apply(choice)) return false;
        Revision++;
        return true;
    }
    protected abstract bool Apply(int choice);
    protected abstract object View();
    public object Snapshot() => new { Id, Revision, Turn, Result, Board = View() };
    protected static string Winner(int first, int second) => first == second ? "draw" : first > second ? "first" : "second";
}

internal sealed class PairMemory(bool shared) : LocalTable
{
    private readonly MemoryGameState game = MemoryGame.Start(MemoryDifficulty.Easy, "fruits");
    private readonly int[] scores = [0, 0];
    protected override bool Apply(int choice)
    {
        if (choice == -1) return MemoryGame.ResolveMismatch(game);
        if (choice < 0 || choice >= game.Cards.Count) return false;
        var flip = MemoryGame.Flip(game, choice);
        if (!flip.Success) return false;
        bool match = flip.Outcome is MemoryFlipOutcome.Match or MemoryFlipOutcome.Completed;
        if (match) scores[Turn]++;
        if (game.Completed) Result = shared ? "won" : Winner(scores[0], scores[1]);
        else if (shared || flip.Outcome == MemoryFlipOutcome.Mismatch) Turn = 1 - Turn;
        return true;
    }
    protected override object View() => new
    {
        Scores = scores, game.Moves, game.PairsFound, Waiting = game.FaceUpIndices.Count == 2,
        Cards = game.Cards.Select((id,i) => new
        {
            Matched = game.MatchedIndices.Contains(i),
            Face = game.FaceUpIndices.Contains(i) || game.MatchedIndices.Contains(i)
                ? MemoryCatalog.Symbol(game.DeckId, id).Glyph : ""
        }).ToArray()
    };
}

internal sealed class PairDice(string mode) : LocalTable
{
    private readonly KniffelGame[] games = [new(), new(), new(), new()];
    private KniffelGame Current => games[mode == "dice" ? 0 : Turn];
    protected override bool Apply(int choice)
    {
        var sheet = Current;
        if (choice == 0 && sheet.CanRoll) { sheet.Roll(); return true; }
        if (choice is >= 1 and <= 5 && sheet.CanScore && sheet.RollsUsed < 3)
        {
            sheet.ToggleHold(choice - 1);
            return true;
        }
        if (choice is < 6 or > 18 || !sheet.CanScore) return false;
        var category = KniffelScoring.Categories[choice - 6];
        if (sheet.ScoreFor(category) != null) return false;
        sheet.Commit(category);
        if (mode == "dice-team" && Turn == 1)
        {
            KniffelAi.PlayTurn(games[2], KniffelAiStyle.Balanced);
            KniffelAi.PlayTurn(games[3], KniffelAiStyle.Collector);
        }
        Turn = 1 - Turn;
        if (mode == "dice" && sheet.IsComplete) Result = "complete";
        else if (games[1].IsComplete)
        {
            if (mode == "dice-vs") Result = Winner(games[0].Total, games[1].Total);
            else Result = Winner(games[0].Total + games[1].Total, games[2].Total + games[3].Total)
                switch { "first" => "won", "second" => "lost", _ => "draw" };
        }
        return true;
    }
    protected override object View() => new
    {
        Current.Dice, Current.Held, Current.RollsUsed, Current.CanRoll,
        Scores = games.Take(mode == "dice" ? 1 : mode == "dice-vs" ? 2 : 4).Select(x => x.Total).ToArray(),
        Boxes = KniffelScoring.Categories.Select(c => new
        {
            First = games[0].ScoreFor(c), Second = games[1].ScoreFor(c),
            Preview = Current.CanScore && Current.ScoreFor(c) == null ? (int?)Current.Preview(c) : null
        }).ToArray()
    };
}

internal sealed class PairChess : LocalTable
{
    private readonly bool shared;
    private ChessPosition position = ChessRules.Initial();
    private readonly List<string> history = [];
    private readonly List<string> moves = [];
    private List<ChessMove> legal;
    internal PairChess(bool team)
    {
        shared = team;
        history.Add(ChessRules.Key(position));
        legal = ChessRules.Legal(position);
    }
    private void Move(ChessMove move)
    {
        moves.Add(ChessRules.Describe(position, move).San);
        position = ChessRules.Apply(position, move);
        history.Add(ChessRules.Key(position));
        var status = ChessRules.Status(position, history);
        if (status.Finished) Result = status.Kind switch
        {
            "win" => shared ? "won" : "first", "loss" => shared ? "lost" : "second", _ => "draw"
        };
    }
    protected override bool Apply(int choice)
    {
        if (choice == -1 && ChessRules.Claim(position, history).Length > 0) { Result = "draw"; return true; }
        if (choice < 0 || choice >= legal.Count) return false;
        Move(legal[choice]);
        if (shared && Result == "" && ChessAi.Choose(position, "normal", moves.Count) is { } reply) Move(reply);
        Turn = 1 - Turn;
        legal = ChessRules.Legal(position);
        return true;
    }
    protected override object View() => new
    {
        Squares = string.Concat(Enumerable.Range(0,8).Select(i => position.Board.Substring(i*16,8))),
        Legal = legal.Select(m => m.Uci).ToArray(), Last = moves.TakeLast(6).ToArray(),
        Check = ChessRules.InCheck(position), Claim = ChessRules.Claim(position,history).Length > 0
    };
}

internal sealed class PairBlackjack(bool shared) : LocalTable
{
    private static readonly decimal[] Stakes = [10, 25, 50, 100, 250, 500];
    private readonly decimal[] chips = shared ? [2000] : [1000, 1000], bets = [0, 0];
    private int opener;
    private BlackjackRound? round;
    private int Owner(int index) => shared || index < round!.SecondSeatStart ? 0 : 1;
    private PlayerAction[] Actions()
    {
        if (round?.ActiveHand is not { } hand) return [];
        int wallet = shared ? 0 : Turn;
        decimal available = chips[wallet] - round.PlayerHands.Where((_,i) => Owner(i) == wallet).Sum(h => h.Bet);
        return round.GetAvailableActions().Where(a => a is not (PlayerAction.Split or PlayerAction.DoubleDown)
            || available >= hand.Bet).OrderBy(a => a).ToArray();
    }
    protected override bool Apply(int choice)
    {
        if (round is null)
        {
            if (choice < 0 || choice >= Stakes.Length || Stakes[choice] > chips[shared ? 0 : Turn]) return false;
            if (shared)
            {
                bets[0] = Stakes[choice];
                var rules = new GameRules { AllowInsurance = false };
                round = new BlackjackRound(rules, new Shoe(rules), bets[0]);
                round.Start();
            }
            else
            {
                bets[Turn] = Stakes[choice];
                if (Turn == 0) { Turn = 1; return true; }
                round = BlackjackRound.Pair(new Shoe(new GameRules()), bets[0], bets[1]);
            }
        }
        else if (round.Result != null)
        {
            if (choice != -1) return false;
            round = null;
            Array.Clear(bets);
            Turn = opener;
            return true;
        }
        else
        {
            var actions = Actions();
            if (choice < 0 || choice >= actions.Length) return false;
            round.Act(actions[choice]);
        }
        if (round.Result is { } outcome)
        {
            foreach (var hand in outcome.Hands) chips[Owner(hand.HandIndex)] += hand.Net;
            if (shared) opener = 1 - opener;
            Turn = opener;
            if (chips.Min() < Stakes[0]) Result = "complete";
        }
        else Turn = shared ? 1 - Turn : Owner(round.ActiveHandIndex);
        return true;
    }
    private static string Face(Card card) =>
        (card.Rank == Rank.Ten ? "10" : "-A23456789TJQK"[(int)card.Rank].ToString()) + "♣♦♥♠"[(int)card.Suit];
    protected override object View()
    {
        var table = round;
        return new
        {
            Chips = chips, Bets = bets, Stakes, Actions = Actions().Select(a => a.ToString()).ToArray(),
            Dealer = table?.DealerHand.Cards.Take(table.Result == null ? 1 : int.MaxValue).Select(Face).ToArray(),
            Settled = table?.Result != null,
            Hands = table?.PlayerHands.Select((h,i) => new
            {
                Seat = Owner(i), Cards = h.Cards.Select(Face).ToArray(), h.Bet, h.Value.Total,
                Active = table.ActiveHandIndex == i && table.Result == null, Net = table.Result?.Hands[i].Net
            }).ToArray()
        };
    }
}
