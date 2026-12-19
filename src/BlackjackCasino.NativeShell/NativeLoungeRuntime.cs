using BlackjackCasino.Core;
using BlackjackCasino.Core.LoungePuzzles;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Jigsaw;
using BlackjackCasino.Core.Memory;
using BlackjackCasino.Core.Minesweeper;
using BlackjackCasino.Core.Solitaire;
using BlackjackCasino.Core.Sudoku;
using BlackjackCasino.Core.TowerDefense;
using BlackjackCasino.Core.WordSearch;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed record NativeLoungeReply(string Type, object Data);

/// <summary>
/// WPF-independent composition of all ten React Lounge game services.
/// Each service is the same native C# authority used by MainWindow, including
/// versioned request ID/revision receipts and original serialized board formats.
/// </summary>
internal sealed class NativeLoungeRuntime(NativeCasinoRuntime owner) : IDisposable
{
    private ModernSudokuSession sudokuSession = new();
    private ModernSolitaireSession solitaireSession = new();
    private ModernWordSearchSession wordSearchSession = new();
    private ModernMemorySession memorySession = new();
    private ModernJigsawSession jigsawSession = new();
    private ModernAdventureSession adventureSession = new();
    private ModernTowerDefenseSession towerSession = new();
    private ModernMinesweeperSession mineSession = new();

    private ModernSudokuService? sudoku;
    private ModernSolitaireService? solitaire;
    private ModernWordSearchService? wordSearch;
    private ModernMemoryService? memory;
    private ModernJigsawService? jigsaw;
    private ModernAdventureService? adventure;
    private ModernTowerDefenseService? tower;
    private ModernMinesweeperService? mine;
    private NativePuzzleStudio? studio;
    private NativeChessSession? chess;
    private NativeJewelSession? jewels;
    private bool disposed;

    private AppPreferences Prefs => owner.Preferences;
    private PlayerProfileState Profile => owner.Profile;
    private PlayerProgressionController Progress => owner.Progression;
    internal void SetBoardWindow(bool open)
    {
        if (adventure is not null) adventure.DetachedBoardOpen = open;
    }

    internal bool CanOpenBoard => adventure is { HasCaseBoard: true } &&
        adventure.Screen is "story" or "board";

    internal object Snapshot(bool boardOnly = false) => new
    {
        Version = ModernLoungeCatalog.SnapshotVersion,
        BoardOnly = boardOnly,
        SingularityProfileKey = owner.DeveloperProfile && !boardOnly
            ? Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(owner.ProfileDirectory)))
            : null,
        // Keep exactly the same owner hash used by the former DEV prototype.
        BilliardsProfileKey = !boardOnly
            ? Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(owner.ProfileDirectory)))
            : null,
        BounceProfileKey = !boardOnly ? Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(owner.ProfileDirectory))) : null,
        PinballProfileKey = !boardOnly ? Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(owner.ProfileDirectory))) : null,
        BounceFacts = !boardOnly ? Profile.LoungeMastery.Observed.Where(p => p.Key.StartsWith("bounce/", StringComparison.Ordinal)).ToDictionary(p => p.Key["bounce/".Length..], p => p.Value) : null,
        PinballFacts = !boardOnly ? Profile.LoungeMastery.Observed.Where(p => p.Key.StartsWith("pinball/", StringComparison.Ordinal)).ToDictionary(p => p.Key["pinball/".Length..], p => p.Value) : null,
        Chess = chess?.Snapshot(),
        Jewels = jewels?.Snapshot(),
        Mastery = LoungeMastery.Snapshot(Profile.LoungeMastery, !boardOnly),
        BilliardsFacts = !boardOnly ? Profile.LoungeMastery.Observed.Where(p => p.Key.StartsWith("billiards/", StringComparison.Ordinal)).ToDictionary(p => p.Key["billiards/".Length..], p => p.Value) : null,
        Session = sudokuSession.Id, Revision = sudokuSession.Revision,
        Sudoku = sudoku?.Snapshot(),
        SolitaireSession = solitaireSession.Id, SolitaireRevision = solitaireSession.Revision,
        Solitaire = solitaire?.Snapshot(),
        WordSearchSession = wordSearchSession.Id, WordSearchRevision = wordSearchSession.Revision,
        WordSearch = wordSearch?.Snapshot(),
        MemorySession = memorySession.Id, MemoryRevision = memorySession.Revision,
        Memory = memory?.Snapshot(),
        JigsawSession = jigsawSession.Id, JigsawRevision = jigsawSession.Revision,
        Jigsaw = jigsaw?.Snapshot(),
        AdventureSession = adventureSession.Id, AdventureRevision = adventureSession.Revision,
        Adventure = adventure?.Snapshot(),
        TowerDefenseSession = towerSession.Id, TowerDefenseRevision = towerSession.Revision,
        TowerDefense = tower?.Snapshot(),
        MinesweeperSession = mineSession.Id, MinesweeperRevision = mineSession.Revision,
        Minesweeper = mine?.Snapshot(),
        StudioSession = studio?.Session ?? Guid.Empty, StudioRevision = studio?.Revision ?? 0,
        Studio = studio?.Snapshot(),
        Language = Prefs.Language == UiLanguagePreference.German ? "de" : "en",
        MusicEnabled = Prefs.Presentation("chill-lounge").MusicEnabled,
        SoundEnabled = Prefs.Presentation("chill-lounge").SoundEnabled,
        AnimationsEnabled = Prefs.Presentation("chill-lounge").AnimationsEnabled,
        Games = ModernLoungeCatalog.Create(id => id switch
        {
            "chess" => $"{Profile.Chess.Wins:N0} wins",
            "jewels" => $"{Profile.Jewels.Stars.Sum():N0}/{BlackjackCasino.Core.Jewels.JewelCampaign.Count*3} ★",
            "sudoku" => $"{Prefs.Sudoku.CompletedPuzzleIds.Count:N0} puzzles complete",
            "solitaire" => $"{Profile.Solitaire.Wins:N0} wins",
            "word-search" => $"{Prefs.WordSearch.CompletedGames.Count:N0} puzzles complete",
            "memory" => $"{Prefs.Memory.CompletedGames.Count:N0} games complete",
            "jigsaw" => $"{Prefs.Jigsaw.CompletedGames.Count:N0} puzzles complete",
            "tales-backroom" => $"{Prefs.Adventure.Runs.Count:N0} adventures recorded",
            "tower-defense" => $"Lv {Prefs.TowerDefense.Progress.Level}",
            "minesweeper" => $"{Profile.Minesweeper.Wins:N0} wins",
            "nonograms" or "mahjong" => $"{Prefs.LoungePuzzles.Completed.Count(k=>k.StartsWith(id+":",StringComparison.Ordinal))}/{PuzzleStudio.Count(id)}",
            _ => null,
        }),
    };

    internal void Open(string id)
    {
        if (disposed || owner.LoungeRequiresRestart)
            throw new InvalidOperationException("Lounge checkpoint recovery requires restart.");
        if (!ModernLoungeCatalog.Contains(id))
            throw new ArgumentOutOfRangeException(nameof(id));
        switch (id)
        {
            case "jewels":
                jewels ??= new NativeJewelSession(owner);
                break;
            case "chess":
                chess ??= new NativeChessSession(owner);
                break;
            case "nonograms":
            case "mahjong":
                studio = new NativePuzzleStudio(owner,id);
                break;
            case "sudoku":
                sudoku ??= new ModernSudokuService(Prefs.Sudoku,
                    value =>
                    {
                        owner.UpdateLoungePreferences(p => p with { Sudoku = SudokuProgressState.Normalize(value) });
                        ReconcileSudoku();
                    },
                    () => Prefs.SudokuShowTimer,
                    value => owner.UpdateLoungePreferences(p => p with { SudokuShowTimer = value }),
                    () => Prefs.SudokuShowGuides,
                    value => owner.UpdateLoungePreferences(p => p with { SudokuShowGuides = value }),
                    () => string.Empty,
                    () => Profile.SudokuCareer,
                    new ModernSudokuVariants(Prefs.SudokuVariants,
                        value =>
                        {
                            owner.UpdateLoungePreferences(p => p with
                            { SudokuVariants = SudokuVariantProgressState.Normalize(value) });
                            ReconcileSudokuVariants();
                        }, () => Profile.SudokuVariants, () => string.Empty));
                break;
            case "solitaire":
                solitaire ??= new ModernSolitaireService(Prefs.Solitaire,
                    value => owner.UpdateLoungePreferences(p => p with
                    { Solitaire = SolitaireProgressState.Normalize(value) }),
                    () => Profile.Solitaire,
                    () => Profile.EquippedCardSetId,
                    record =>
                    {
                        if (Progress.ProcessSolitaireStart(record)) owner.SaveLoungeProfile();
                    },
                    record =>
                    {
                        if (Progress.ProcessSolitaireAbandon(record)) owner.SaveLoungeProfile();
                    },
                    record => RewardText(Progress.ProcessSolitaire(record), "Solitaire"));
                break;
            case "word-search":
                wordSearch ??= new ModernWordSearchService(Prefs.WordSearch,
                    value =>
                    {
                        value.Normalize();
                        owner.UpdateLoungePreferences(p => p with { WordSearch = value });
                    },
                    () => Profile.WordSearch,
                    record => Reward(Progress.ProcessWordSearch(record)),
                    () => Prefs.Language == UiLanguagePreference.German ? "de" : "en");
                break;
            case "memory":
                memory ??= new ModernMemoryService(Prefs.Memory,
                    value =>
                    {
                        value.Normalize();
                        owner.UpdateLoungePreferences(p => p with { Memory = value });
                    },
                    () => Profile.Memory,
                    record => Reward(Progress.ProcessMemory(record)),
                    owner.Pair is { } pair ? pair.MemoryFlip : null);
                break;
            case "jigsaw":
                jigsaw ??= new ModernJigsawService(Prefs.Jigsaw,
                    value =>
                    {
                        value.Normalize();
                        owner.UpdateLoungePreferences(p => p with { Jigsaw = value });
                    },
                    () => Profile.Jigsaw,
                    record => Reward(Progress.ProcessJigsaw(record)));
                break;
            case "tales-backroom":
                adventure ??= new ModernAdventureService(Prefs.Adventure,
                    value => owner.UpdateLoungePreferences(p => p with
                    { Adventure = AdventureProgressState.Normalize(value) }),
                    (definition, state) =>
                    {
                        AdventureCompletionMetaResult reward =
                            Progress.RecordAdventureCompletion(definition, state);
                        owner.SaveLoungeProfile();
                        return reward;
                    },
                    () => Profile.DisplayName,
                    musicSettings: () => (Prefs.Presentation("adventure").MusicEnabled,
                        Prefs.Presentation("adventure").MusicVolume),
                    saveMusic: (enabled, volume) =>
                    {
                        AreaPresentationSettings presentation = Prefs.Presentation("adventure") with
                        { MusicEnabled = enabled, MusicVolume = Math.Clamp(volume, 0, .32) };
                        owner.UpdateLoungePreferences(p =>
                            p.WithPresentation("adventure", presentation.Sanitize())
                                .WithPresentation("chill-lounge", presentation.Sanitize()));
                    });
                break;
            case "tower-defense":
                tower ??= new ModernTowerDefenseService(Prefs.TowerDefense, value =>
                {
                    owner.UpdateLoungePreferences(p => p with { TowerDefense = value });
                    // The retained profile statistic ledger tracks completed runs
                    // without allowing React to submit outcomes or award amounts.
                    Profile.TowerDefense = value.Progress.Copy();
                    owner.SaveLoungeProfile();
                });
                break;
            case "minesweeper":
                mine ??= new ModernMinesweeperService(Prefs.Minesweeper, value =>
                {
                    owner.UpdateLoungePreferences(p => p with { Minesweeper = value.Copy() });
                    if (!value.Run.Finished) return;
                    SweepStatistics candidate = Profile.Minesweeper.Copy();
                    if (candidate.Record(value.Run))
                    {
                        Profile.Minesweeper = candidate;
                        owner.SaveLoungeProfile();
                    }
                });
                break;
        }
    }

    private ProgressionAward Reward(ProgressionAward award)
    {
        if (award != ProgressionAward.None) owner.SaveLoungeAward(award);
        return award;
    }

    private string RewardText(ProgressionAward award, string game)
    {
        Reward(award);
        return award == ProgressionAward.None ? game + " · reward already recorded."
            : $"+{award.PlayerExperience:N0} XP · +{award.BankrollEarned:C2} bankroll";
    }

    private void ReconcileSudoku()
    {
        SudokuProgressState state = SudokuProgressState.Normalize(Prefs.Sudoku);
        foreach (string id in state.CompletedPuzzleIds)
        {
            if (Profile.Sudoku.RecordedPuzzleIds.Contains(id)
                || !SudokuLibrary.TryGet(id, out SudokuPuzzle? puzzle)
                || puzzle is null || !state.Games.TryGetValue(id, out SudokuGameState? game))
                continue;
            SudokuGameState completed = SudokuGameState.Normalize(puzzle, game);
            if (completed.Completed)
                Reward(Progress.ProcessSudoku(new SudokuCompletionRecord(
                    puzzle.Id, puzzle.Difficulty, puzzle.Pool,
                    completed.ElapsedSeconds, completed.HintsUsed)));
        }
    }

    private void ReconcileSudokuVariants()
    {
        foreach (SudokuVariantCompletion receipt in Prefs.SudokuVariants.CompletedReceipts ?? [])
            if (!Profile.SudokuVariants.RecordedPuzzleIds.Contains(receipt.PuzzleId))
                Reward(Progress.ProcessSudokuVariant(receipt));
    }

    internal NativeLoungeReply? Execute(string type, string payload, bool boardOnly = false)
    {
        if (disposed || owner.LoungeRequiresRestart) return null;
        if (boardOnly && type != "lounge.adventure.command") return null;
        try
        {
            switch (type)
            {
                case "lounge.bounce.observe" or "lounge.pinball.observe" or "lounge.billiards.observe" when sudoku is null && solitaire is null && wordSearch is null
                    && memory is null && jigsaw is null && adventure is null && tower is null && mine is null && studio is null && chess is null && jewels is null:
                    using (var doc = System.Text.Json.JsonDocument.Parse(payload))
                    {
                        var root = doc.RootElement;
                        if (!root.TryGetProperty("version", out var version) || version.ValueKind != System.Text.Json.JsonValueKind.Number || !version.TryGetInt32(out int v) || v != 1
                            || !root.TryGetProperty("owner", out var key) || key.ValueKind != System.Text.Json.JsonValueKind.String
                            || key.GetString() != Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(owner.ProfileDirectory)))
                            || !root.TryGetProperty("facts", out var facts) || facts.ValueKind != System.Text.Json.JsonValueKind.Object) return null;
                        var values = new Dictionary<string, long>(StringComparer.Ordinal);
                        foreach (var fact in facts.EnumerateObject())
                            if (values.Count >= 16 || fact.Value.ValueKind != System.Text.Json.JsonValueKind.Number
                                || !fact.Value.TryGetInt64(out long value) || !values.TryAdd(fact.Name, value)) return null;
                        if (type == "lounge.bounce.observe")
                            return new("lounge.bounce.result", new { Success = owner.ObserveBounce(values) });
                        bool pinball = type == "lounge.pinball.observe";
                        bool success = pinball ? owner.ObservePinball(values) : owner.ObserveBilliards(values);
                        return new(pinball ? "lounge.pinball.result" : "lounge.billiards.result", new { Success = success });
                    }
                case "lounge.mastery.exchange" when sudoku is null && solitaire is null && wordSearch is null
                    && memory is null && jigsaw is null && adventure is null && tower is null && mine is null && studio is null && chess is null && jewels is null:
                    using (var doc = System.Text.Json.JsonDocument.Parse(payload))
                    {
                        var root = doc.RootElement;
                        if (root.ValueKind != System.Text.Json.JsonValueKind.Object
                            || !root.TryGetProperty("version", out var ver) || ver.ValueKind != System.Text.Json.JsonValueKind.Number || !ver.TryGetInt32(out int v) || v != 1
                            || !root.TryGetProperty("session", out var sid) || sid.ValueKind != System.Text.Json.JsonValueKind.String || !string.Equals(sid.GetString(), sudokuSession.Id, StringComparison.OrdinalIgnoreCase)
                            || !root.TryGetProperty("expectedSpent", out var spent) || spent.ValueKind != System.Text.Json.JsonValueKind.Number || !spent.TryGetInt64(out long expected)
                            || !root.TryGetProperty("points", out var pts) || pts.ValueKind != System.Text.Json.JsonValueKind.Number || !pts.TryGetInt64(out long points)
                            || !root.TryGetProperty("requestId", out var rid) || rid.ValueKind != System.Text.Json.JsonValueKind.String || !Guid.TryParse(rid.GetString(), out Guid id) || id == Guid.Empty) return null;
                        bool success = owner.ExchangeLoungeMastery(expected, points, out decimal payout);
                        return new("lounge.mastery.result", new { RequestId = id, Success = success, Payout = payout });
                    }
                case "lounge.jewels.command" when jewels is not null:
                    var jewelReply = jewels.Execute(payload, out bool exitJewels);
                    if (exitJewels) jewels = null;
                    return jewelReply;
                case "lounge.chess.command" when chess is not null:
                    var chessReply = chess.Execute(payload, out bool exitChess);
                    if (exitChess) chess = null;
                    return chessReply;
                case "lounge.puzzle-studio.command" when studio is not null:
                    var result = studio.Execute(payload,out bool exitStudio);
                    if(exitStudio)studio=null;
                    return result;
                case "lounge.sudoku.command" when sudoku is not null:
                    if (ModernSudokuProtocol.Parse(payload) is { } sc)
                        {
                            ModernSudokuReply reply = sudokuSession.Execute(sc, action =>
                            {
                                var applied = sudoku.Execute(action);
                                if (applied.Item1 && owner.Pair is { } pair)
                                {
                                    if (action.Action is "sudoku.new" or "sudoku.variant.new" or "sudoku.daily") pair.Reset();
                                    else if (action.Action is "sudoku.value" or "sudoku.hint" or "sudoku.variant.value" or "sudoku.variant.hint") pair.Pass();
                                }
                                return applied;
                            });
                            if (reply.Success && sc.Action == "sudoku.exit")
                            {
                                sudoku.Stop(); sudoku = null; sudokuSession = new();
                            }
                            return new("lounge.sudoku.result", reply);
                        }
                    break;
                case "lounge.solitaire.command" when solitaire is not null:
                    if (ModernSolitaireProtocol.Parse(payload) is { } so)
                        {
                            ModernSolitaireReply reply = solitaireSession.Execute(so, solitaire.Execute);
                            if (reply.Success && so.Action == "solitaire.exit")
                            {
                                solitaire.Stop(); solitaire = null; solitaireSession = new();
                            }
                            return new("lounge.solitaire.result", reply);
                        }
                    break;
                case "lounge.word-search.command" when wordSearch is not null:
                    if (ModernWordSearchProtocol.Parse(payload) is { } ws)
                        {
                            ModernWordSearchReply reply = wordSearchSession.Execute(ws, action =>
                            {
                                var applied = wordSearch.Execute(action);
                                if (applied.Item1 && owner.Pair is { } pair)
                                {
                                    if (action.Action == "word-search.start") pair.Reset();
                                    else if (action.Action == "word-search.select" && wordSearch.CurrentGame is { } current)
                                    {
                                        pair.Scores[pair.Turn] += current.FoundWords.Sum(w => w.Length) - pair.Scores.Sum();
                                        if (!current.Completed) pair.Pass();
                                        else if (pair.Mode == "words-vs") pair.Finish();
                                        else pair.Result = "won";
                                    }
                                }
                                return applied;
                            });
                            if (reply.Success && ws.Action == "word-search.exit")
                            {
                                wordSearch.Stop(); wordSearch = null; wordSearchSession = new();
                            }
                            return new("lounge.word-search.result", reply);
                        }
                    break;
                case "lounge.memory.command" when memory is not null:
                    if (ModernMemoryProtocol.Parse(payload) is { } me)
                        {
                            ModernMemoryReply reply = memorySession.Execute(me, action =>
                            {
                                var applied = memory.Execute(action);
                                if (applied.Item1 && owner.Pair is { } pair)
                                {
                                    if (action.Action is "memory.start" or "memory.again") pair.Reset();
                                }
                                return applied;
                            });
                            if (reply.Success && me.Action == "memory.exit")
                            {
                                memory.Stop(); memory = null; memorySession = new();
                            }
                            return new("lounge.memory.result", reply);
                        }
                    break;
                case "lounge.jigsaw.command" when jigsaw is not null:
                    if (ModernJigsawProtocol.Parse(payload) is { } ji)
                        {
                            ModernJigsawReply reply = jigsawSession.Execute(ji, jigsaw.Execute);
                            if (reply.Success && ji.Action == "jigsaw.exit")
                            {
                                jigsaw.Stop(); jigsaw = null; jigsawSession = new();
                            }
                            return new("lounge.jigsaw.result", reply);
                        }
                    break;
                case "lounge.adventure.command" when adventure is not null:
                    if (ModernAdventureProtocol.Parse(payload) is { } ad)
                    {
                        if (boardOnly && ad.Action == "adventure.board.close") return null;
                        if (boardOnly && ad.Action is not ("adventure.board.move" or "adventure.board.view"))
                            return null;
                        {
                            ModernAdventureReply reply = adventureSession.Execute(ad, adventure.Execute);
                            if (reply.Success && ad.Action == "adventure.exit")
                            {
                                adventure = null; adventureSession = new();
                            }
                            return new("lounge.adventure.result", reply);
                        }
                    }
                    break;
                case "lounge.tower-defense.command" when tower is not null:
                    if (ModernTowerDefenseProtocol.Parse(payload) is { } td)
                        {
                            ModernTowerDefenseReply reply = towerSession.Execute(td, tower.Execute);
                            if (reply.Success && td.Action == "tower.exit")
                            {
                                tower.Checkpoint(); tower = null; towerSession = new();
                            }
                            return new("lounge.tower-defense.result", reply);
                        }
                    break;
                case "lounge.minesweeper.command" when mine is not null:
                    if (ModernMinesweeperProtocol.Parse(payload) is { } sw)
                        {
                            ModernMinesweeperReply reply = mineSession.Execute(sw, action =>
                            {
                                var applied = mine.Execute(action);
                                if (applied.Item1 && owner.Pair is { } pair)
                                {
                                    if (action.Action == "mine.new") pair.Reset();
                                    else if (action.Action is "mine.reveal" or "mine.flag" or "mine.chord" or "mine.scan") pair.Pass();
                                }
                                return applied;
                            });
                            if (reply.Success && sw.Action == "mine.exit")
                            {
                                mine.Checkpoint(); mine = null; mineSession = new();
                            }
                            return new("lounge.minesweeper.result", reply);
                        }
                    break;
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or
            ArgumentException or InvalidDataException or InvalidOperationException or OverflowException)
        {
            // A partially written checkpoint can already be durable. Refuse
            // new commands until its recovery has replayed at process startup.
            owner.MarkLoungeRecoveryRequired();
            throw new InvalidOperationException(
                "Lounge command interrupted during persistence. Restart before continuing.", ex);
        }
        return null;
    }

    internal bool Tick()
    {
        if (disposed || owner.LoungeRequiresRestart) return false;
        try
        {
            sudoku?.CheckpointClock();
            solitaire?.CheckpointClock();
            wordSearch?.CheckpointClock();
            memory?.CheckpointClock();
            jigsaw?.CheckpointClock();
            mine?.Tick();
            return false;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            owner.MarkLoungeRecoveryRequired();
            return false;
        }
    }

    internal bool TickTower()
    {
        if (disposed || owner.LoungeRequiresRestart) return false;
        try { return tower?.Tick() ?? false; }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            owner.MarkLoungeRecoveryRequired();
            return false;
        }
    }

    internal void Close()
    {
        if (disposed) return;
        disposed = true;
        sudoku?.Stop();
        solitaire?.Stop();
        wordSearch?.Stop();
        memory?.Stop();
        jigsaw?.Stop();
        tower?.Checkpoint();
        mine?.Checkpoint();
        owner.Persist();
    }

    public void Dispose() => Close();
}
