using BlackjackCasino.Core.Minesweeper;
using BlackjackCasino.Core.Sudoku;
using BlackjackCasino.Core.WordSearch;

namespace BlackjackCasino.Core.Coop;

internal sealed class PairSudoku : LocalTable
{
    private readonly SudokuBoard board;
    private readonly int[] owners = new int[81];
    private int lives = 3, mistake = -1;

    internal PairSudoku()
    {
        var pool = SudokuLibrary.ForDifficulty(SudokuDifficulty.Relaxed);
        board = new SudokuBoard(pool[Random.Shared.Next(pool.Count)]);
    }

    protected override bool Apply(int choice)
    {
        // Nine choices per square, in reading order.
        if (choice is < 0 or >= 729) return false;
        int cell = choice / 9;
        if (board.ValueAt(cell) != 0 || !board.SetValue(cell, choice % 9 + 1)) return false;
        mistake = -1;
        if (board.IsCorrectAt(cell))
        {
            owners[cell] = Turn + 1;
            if (board.IsComplete) Result = "won";
        }
        else
        {
            board.SetValue(cell, 0);
            mistake = cell;
            if (--lives == 0) Result = "lost";
        }
        if (Result == "") Turn = 1 - Turn;
        return true;
    }

    protected override object View() => new
    {
        Grid = board.CurrentGrid, Owners = owners.ToArray(), Lives = lives, Mistake = mistake
    };
}

internal sealed class PairSweep : LocalTable
{
    private readonly MinesweeperGame game = new();
    private static readonly string[] Tools = ["mine.reveal", "mine.flag", "mine.scan"];
    internal PairSweep() => game.Execute("mine.new", difficulty: "easy");

    protected override bool Apply(int choice)
    {
        int count = game.State.Run.Cells.Count;
        if (choice < 0 || choice >= Tools.Length * count) return false;
        if (!game.Execute(Tools[choice / count], choice % count).Success) return false;
        if (game.State.Run.Finished) Result = game.State.Run.Phase;
        else Turn = 1 - Turn;
        return true;
    }

    protected override object View() => game.Snapshot();
}

internal sealed class PairWords : LocalTable
{
    private readonly WordSearchGameState game;
    private readonly bool duel;
    private readonly int[] scores = [0, 0];
    private readonly Dictionary<string, int> foundBy = new();
    private bool missed;

    internal PairWords(bool duel, bool german)
    {
        this.duel = duel;
        var pool = WordSearchCatalog.For(WordSearchDifficulty.Relaxed);
        game = WordSearchGame.Start(pool[Random.Shared.Next(pool.Count)], language: german ? "de" : "en");
    }

    protected override bool Apply(int choice)
    {
        int size = game.Puzzle.Size, count = size * size;
        if (choice < 0 || choice >= count * count) return false;
        WordSearchCell Cell(int i) => new(i / size, i % size);
        var start = Cell(choice / count);
        var end = Cell(choice % count);
        if (start == end || (start.Row != end.Row && start.Column != end.Column)) return false;
        missed = !WordSearchGame.TryFind(game, start, end, out string? word);
        if (word != null)
        {
            foundBy[word] = Turn + 1;
            scores[Turn] += word.Length;
        }
        if (game.Completed) Result = duel ? Winner(scores[0], scores[1]) : "won";
        else Turn = 1 - Turn;
        return true;
    }

    protected override object View() => new
    {
        game.Puzzle.Size, game.Puzzle.Grid, game.Puzzle.Theme, Missed = missed,
        Scores = scores.ToArray(),
        Words = game.Puzzle.Placements.Select(p => new
        {
            p.Word, Owner = foundBy.GetValueOrDefault(p.Word),
            Cells = foundBy.ContainsKey(p.Word)
                ? p.Cells().Select(c => c.Row * game.Puzzle.Size + c.Column).ToArray()
                : Array.Empty<int>()
        }).ToArray()
    };
}
