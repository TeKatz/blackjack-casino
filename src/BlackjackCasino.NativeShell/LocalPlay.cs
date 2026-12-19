using BlackjackCasino.Core;
using BlackjackCasino.Core.Coop;
using BlackjackCasino.Core.Kniffel;
using BlackjackCasino.Core.Memory;
using BlackjackCasino.NativeShell;

namespace BlackjackCasino.HostShared;

// Only seat ownership and shared objectives live here. The regular services own
// the boards, random draws, legal moves, persistence and presentation snapshots.
internal sealed class LocalPlay(string mode, PlayerLook first, PlayerLook second)
{
    internal string Mode { get; } = mode;
    internal int Turn { get; set; }
    internal int[] Scores { get; } = [0, 0];
    internal string Result { get; set; } = "";
    internal int Spins { get; set; }
    internal decimal[] Chips { get; } = [1000m, 1000m];
    internal decimal? FirstBet { get; set; }
    internal List<RouletteBet>? Locked { get; set; }
    internal Dictionary<Guid, object> SpinsById { get; } = [];
    internal int Boundary { get; set; } = 1;
    internal KniffelGame[] Sheets { get; private set; } = [new(), new(), new(), new()];
    internal static string? Route(string id) => id switch
    {
        "blackjack" or "blackjack-team" => "blackjack",
        "roulette" or "roulette-vs" => "roulette",
        "texas-holdem" => "texas-holdem",
        "dice" or "dice-team" or "dice-vs" => "midnight-dice",
        "memory" or "memory-vs" or "chess" or "chess-vs" or "words" or "words-vs"
            or "minesweeper" or "sudoku" or "pinball" => "chill-lounge",
        _ => null
    };
    internal string? LoungeGame => Mode switch
    {
        "words" or "words-vs" => "word-search",
        "memory-vs" => "memory",
        "chess-vs" => "chess",
        "pinball" => null,
        _ => Route(Mode) == "chill-lounge" ? Mode : null
    };
    internal object Snapshot(bool de) => new
    {
        Mode, Turn, Scores, Result, Spins, Chips, FirstBet, Boundary, De = de,
        Locked = Locked != null, Ai = Sheets[2].Total + Sheets[3].Total,
        Players = new[] { first, second }.Select(p => new { p.Name, p.Input, p.Color }).ToArray()
    };
    internal void Reset()
    {
        Turn = 0;
        Array.Clear(Scores);
        Result = "";
        if (Mode.StartsWith("dice", StringComparison.Ordinal)) Sheets = [new(),new(),new(),new()];
    }
    internal void Pass() => Turn = 1 - Turn;
    internal void Finish() => Result = Scores[0] == Scores[1] ? "draw" : Scores[0] > Scores[1] ? "first" : "second";
    internal void MemoryFlip(MemoryFlipOutcome outcome, bool perfect)
    {
        if (outcome is MemoryFlipOutcome.Match or MemoryFlipOutcome.Completed) Scores[Turn]++;
        if (outcome == MemoryFlipOutcome.Completed)
        {
            if (Mode == "memory-vs") Finish();
            else Result = "won";
        }
        else if (Mode == "memory" || outcome == MemoryFlipOutcome.Mismatch) Pass();
    }
    internal void EnterScore(KniffelGame sheet)
    {
        Sheets[Turn] = sheet;
        Scores[Turn] = sheet.Total;
        if (Mode == "dice-team" && Turn == 1)
        {
            KniffelAi.PlayTurn(Sheets[2], KniffelAiStyle.Balanced);
            KniffelAi.PlayTurn(Sheets[3], KniffelAiStyle.Collector);
        }
        if (Mode == "dice" && sheet.IsComplete) Result = "won";
        else if (Mode != "dice" && Sheets[1].IsComplete)
        {
            if (Mode == "dice-vs") Finish();
            else Result = (Scores.Sum() - Sheets[2].Total - Sheets[3].Total) switch
            {
                > 0 => "won", < 0 => "lost", _ => "draw"
            };
        }
        else Pass();
    }
}

internal sealed partial class NativeCasinoRuntime
{
    internal LocalPlay? Pair { get; private set; }

    internal static NativeCasinoRuntime CreateFreePlay(string directory, NativeCasinoRuntime source, LocalPlay pair)
    {
        var p = source.Preferences;
        var settings = ProfilePresentation.Capture(p,p.WindowWidth,p.WindowHeight,p.WindowMaximized,false);
        var fresh = settings.Apply(new AppPreferences
        {
            Bankroll = pair.Mode.StartsWith("blackjack", StringComparison.Ordinal) ? 2000m : 1000m,
            Theme = p.Theme, TablePreset = p.TablePreset, CustomRules = p.CustomRules,
            SudokuShowTimer = p.SudokuShowTimer, SudokuShowGuides = p.SudokuShowGuides,
            Memory = new() { PreferredDeckId = p.Memory.PreferredDeckId }
        });
        PlayerStateStore.SaveOrThrow(fresh, directory);
        var game = new NativeCasinoRuntime(directory) { Pair = pair };
        game.Profile.OwnedCosmeticIds = [..source.Profile.OwnedCosmeticIds];
        game.Profile.EquippedCardSetId = source.Profile.EquippedCardSetId;
        game.Profile.EquippedDiceSetId = source.Profile.EquippedDiceSetId;
        game.Profile.EquippedChessPieceSetId = source.Profile.EquippedChessPieceSetId;
        game.Profile.EquippedChessBoardId = source.Profile.EquippedChessBoardId;
        return game;
    }
}
