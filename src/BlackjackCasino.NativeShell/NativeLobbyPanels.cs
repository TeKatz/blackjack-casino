using System.Globalization;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Collections;
using BlackjackCasino.Core.Jigsaw;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Core.Manor;
using BlackjackCasino.Core.Sudoku;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

/// <summary>
/// Unmodified authoritative Core statistics and inventories projected into the
/// original React lobby records protocol. This adapter only reads the current native player profile.
/// </summary>
internal sealed class NativeLobbyPanels(NativeCasinoRuntime runtime)
{
    private PlayerProgressionController progressionController => runtime.Progression;

    internal object Snapshot(string page) => page switch
    {
        "challenges" => GetModernChallengesSnapshot(),
        "statistics" => GetModernStatisticsSnapshot(),
        "profile" => GetModernAccountSnapshot(),
        "history" => GetModernHistorySnapshot(),
        "season" => GetModernSeasonsSnapshot(),
        "vault" => GetModernVaultSnapshot(),
        "album" => GetModernAlbumSnapshot(),
        _ => throw new ArgumentOutOfRangeException(nameof(page)),
    };

    internal object Shop() => GetModernShopSnapshot();
    internal object? AlbumPending() => GetModernAlbumPendingSnapshot();

    private static string RecordNumber(decimal value) => value.ToString("N0", CultureInfo.InvariantCulture);
    private static string RecordMoney(decimal value) => "$" + value.ToString("N2", CultureInfo.InvariantCulture);
    private static string RecordNet(decimal value) => value < 0
        ? "-$" + Math.Abs(value).ToString("N2", CultureInfo.InvariantCulture)
        : value > 0 ? "+$" + value.ToString("N2", CultureInfo.InvariantCulture) : "$0.00";
    private static string RecordPercent(decimal numerator, decimal denominator) =>
        denominator == 0 ? "—" : (numerator / denominator).ToString("P1", CultureInfo.InvariantCulture);
    private static string RecordDuration(TimeSpan value) => value.TotalHours >= 1
        ? $"{(int)value.TotalHours}h {value.Minutes}m" : $"{Math.Max(0, value.Minutes)}m";
    private static object RecordMetric(string label, string value) => new { Label = label, Value = value };

    private static string RecordCategory(ChallengeCategory category) => category switch
    {
        ChallengeCategory.MidnightDice => GameIdentityCatalog.Name("kniffel"),
        ChallengeCategory.MidnightReels => GameIdentityCatalog.Name("midnight-reels"),
        ChallengeCategory.MidnightManor => GameIdentityCatalog.Name("midnight-manor"),
        ChallengeCategory.NeonVault => GameIdentityCatalog.Name("neon-vault"),
        ChallengeCategory.NineLives => GameIdentityCatalog.Name("nine-lives"),
        ChallengeCategory.MidnightMerge => GameIdentityCatalog.Name("midnight-merge"),
        ChallengeCategory.WordSearch => GameIdentityCatalog.Name("word-search"),
        ChallengeCategory.Solitaire => "Solitaire",
        ChallengeCategory.TowerDefense => GameIdentityCatalog.Name("tower-defense"),
        ChallengeCategory.Minesweeper => GameIdentityCatalog.Name("minesweeper"),
        ChallengeCategory.Chess => GameIdentityCatalog.Name("chess"),
        ChallengeCategory.Jewels => GameIdentityCatalog.Name("jewels"),
        ChallengeCategory.MidnightDistrict => GameIdentityCatalog.Name("midnight-district"),
        ChallengeCategory.Billiards => GameIdentityCatalog.Name("billiards"),
        ChallengeCategory.Bounce => GameIdentityCatalog.Name("bounce"),
        ChallengeCategory.Pinball => GameIdentityCatalog.Name("pinball"),
        ChallengeCategory.Mahjong => GameIdentityCatalog.Name("mahjong"),
        ChallengeCategory.Nonograms => GameIdentityCatalog.Name("nonograms"),
        ChallengeCategory.Poker => GameIdentityCatalog.Name("texas-holdem"),
        ChallengeCategory.Arcade => "Arcade Games",
        ChallengeCategory.Frankenstein => GameIdentityCatalog.Name("frankenstein"),
        ChallengeCategory.SunsetRuby => GameIdentityCatalog.Name("indian-ruby"),
        ChallengeCategory.CasinoEmpire => GameIdentityCatalog.Name("casino-empire"),
        ChallengeCategory.MidnightDescent => "Legacy achievements",
        ChallengeCategory.MidnightGambit => GameIdentityCatalog.Name("midnight-gambit"),
        ChallengeCategory.Collection => "Collection Album",
        ChallengeCategory.Scratchcards => GameIdentityCatalog.Name("scratchcards"),
        _ => category.ToString(),
    };

    private static string RecordChallengeValue(ChallengeDefinition challenge, decimal value)
    {
        string metric = challenge.Metric.ToString();
        if (challenge.Metric == ChallengeMetric.LifetimePlaytimeSeconds)
            return (value / 3600m).ToString("N1", CultureInfo.InvariantCulture) + " h";
        if (metric.EndsWith("Wagered", StringComparison.Ordinal)
            || metric.EndsWith("Returned", StringComparison.Ordinal)
            || metric.EndsWith("NetProfit", StringComparison.Ordinal)
            || metric.EndsWith("BiggestWin", StringComparison.Ordinal)
            || metric.EndsWith("BiggestPayout", StringComparison.Ordinal)
            || metric.EndsWith("HighestBankroll", StringComparison.Ordinal))
            return "$" + RecordNumber(value);
        return RecordNumber(value) + (metric.EndsWith("Multiplier", StringComparison.Ordinal) || challenge.Id.StartsWith("ruby-multiplier-", StringComparison.Ordinal) ? "×" : "");
    }

    private object GetModernChallengesSnapshot()
    {
        runtime.SyncEmpireChallenges();
        runtime.SyncMahjongChallenges();
        runtime.SyncGambitChallenges();
        PlayerProfileState profile = progressionController!.Profile;
        bool german = runtime.Preferences.Language == UiLanguagePreference.German;
        var entries = ChallengeRegistry.Visible(profile).Select(challenge =>
        {
            decimal progress = ChallengeRegistry.Progress(profile, challenge);
            bool complete = progress >= challenge.Goal;
            bool claimed = ChallengeRegistry.IsClaimed(profile, challenge);
            var localized = ExpandedChallengeCatalog.Localize(challenge, german);
            return new
            {
                challenge.Id,
                Name = localized.Name,
                Description = localized.Description,
                Category = AdventureChallengeCatalog.IsAdventure(challenge) ? "Adventure" : RecordCategory(challenge.Category),
                IsAdventure = AdventureChallengeCatalog.IsAdventure(challenge),
                challenge.IsEndgame,
                Progress = (double)Math.Max(0m, progress),
                Goal = (double)challenge.Goal,
                ProgressLabel = RecordChallengeValue(challenge, Math.Min(progress, challenge.Goal)),
                GoalLabel = RecordChallengeValue(challenge, challenge.Goal),
                Fraction = (double)Math.Clamp(challenge.Goal == 0 ? 1m : progress / challenge.Goal, 0m, 1m),
                Complete = complete,
                Claimed = claimed,
                CanClaim = complete && !claimed && challenge.Category != ChallengeCategory.Jigsaw,
                AutomaticallyAwarded = challenge.Category == ChallengeCategory.Jigsaw,
                challenge.CoinReward,
                CosmeticReward = challenge.CosmeticRewardId is string cosmeticId
                    ? CosmeticCatalog.DisplayName(cosmeticId, german) : null,
                CosmeticRewardVariant = challenge.CosmeticRewardId is string variantId
                    ? CosmeticCatalog.Get(variantId).VisualVariant : null,
                CosmeticRewardKind = challenge.CosmeticRewardId is string kindId
                    ? CosmeticCatalog.Get(kindId).Kind.ToString() : null,
                Pack = challenge.Category == ChallengeCategory.Jigsaw ? null
                    : ProgressionService.ChallengePack(challenge)?.ToString(),
            };
        }).ToArray();
        var ready = entries.Where(x => x.CanClaim).ToArray();
        return new
        {
            Total = entries.Length,
            Complete = entries.Count(x => x.Complete),
            Claimed = entries.Count(x => x.Claimed),
            Ready = ready.Length,
            ReadyCoins = ready.Sum(x => x.CoinReward),
            Categories = entries.Select(x => x.Category).Distinct().OrderBy(x => x).ToArray(),
            Entries = entries,
        };
    }

    private object GetModernStatisticsSnapshot()
    {
        PlayerProgressionController controller = progressionController!;
        PlayerProfileState profile = controller.Profile;
        StatisticsSnapshot blackjack = profile.LifetimeStatistics;
        SlotStatistics reels = profile.Slots;
        LabStatistics lab = profile.Frankenstein;
        SlotStatistics legacy = profile.LegacyPooledSlots;
        NeonVaultStatistics vault = profile.NeonVault;
        NineLivesStatistics nine = profile.NineLives;
        ManorStatistics manor = profile.Manor;
        var dice = profile.Kniffel;
        SudokuStatistics sudoku = profile.Sudoku;
        SudokuVariantStatistics variants = profile.SudokuVariants;
        var solitaire = profile.Solitaire;
        var wordSearch = profile.WordSearch;
        var memory = profile.Memory;
        var jigsaw = profile.Jigsaw;
        var merge = profile.MidnightMerge;
        var adventure = profile.Adventure;
        var bastion = profile.TowerDefense;
        var sweep = profile.Minesweeper;
        var chess = profile.Chess;
        long loungeCompletions = sudoku.CompletedPuzzles + variants.CompletedPuzzles + solitaire.Wins
            + wordSearch.CompletedPuzzles + memory.CompletedGames + jigsaw.CompletedGames + bastion.Victories
            + sweep.Wins + sweep.Losses + chess.Games + runtime.Preferences.LoungePuzzles.Completed.Count;
        decimal wagered = blackjack.TotalWagered + reels.TotalWagered + lab.TotalWagered + legacy.TotalWagered
            + vault.TotalWagered + nine.TotalWagered + manor.TotalWagered + dice.TotalWagered;
        decimal net = blackjack.NetProfit + reels.NetProfit + lab.NetProfit + legacy.NetProfit
            + vault.NetProfit + nine.NetProfit + manor.NetProfit + dice.NetProfit;
        long spins = reels.Spins + lab.Spins + legacy.Spins + vault.Spins + nine.Spins + manor.PaidSpins + manor.FreeSpins;
        object Slot(string id, string title, SlotStatistics item) => new
        {
            Id = id, Title = title, Category = "slots",
            Net = RecordNet(item.NetProfit), Positive = item.NetProfit >= 0,
            Metrics = new[]
            {
                RecordMetric("Spins", RecordNumber(item.Spins)),
                RecordMetric("Winning spins", RecordNumber(item.Wins)),
                RecordMetric("Spin win rate", RecordPercent(item.Wins, item.Spins)),
                RecordMetric("Total wagered", RecordMoney(item.TotalWagered)),
                RecordMetric("Total returned", RecordMoney(item.TotalReturned)),
                RecordMetric("Biggest payout", RecordMoney(item.BiggestPayout)),
                RecordMetric("Pushes", RecordNumber(item.Pushes)),
                RecordMetric("Losing spins", RecordNumber(Math.Max(0, item.Spins - item.Wins - item.Pushes))),
                RecordMetric("Return / wagered", RecordPercent(item.TotalReturned, item.TotalWagered)),
            },
        };
        object Game(string id, string title, string category, decimal gameNet, params object[] metrics) => new
        {
            Id = id, Title = GameIdentityCatalog.Name(id, fallback: title), Category = category,
            Net = RecordNet(gameNet), Positive = gameNet >= 0, Metrics = metrics,
        };
        object Activity(string id, string title, params object[] metrics) => new
        {
            Id = id, Title = GameIdentityCatalog.Name(id, fallback: title), Category = "relaxed", Net = (string?)null,
            Positive = true, Metrics = metrics,
        };

        var games = new List<object>
        {
            Game("blackjack", "Blackjack", "tables", blackjack.NetProfit,
                RecordMetric("Rounds", RecordNumber(blackjack.RoundsPlayed)),
                RecordMetric("Hands", RecordNumber(blackjack.HandsPlayed)),
                RecordMetric("Hand win rate", RecordPercent(blackjack.HandsWon, blackjack.HandsPlayed)),
                RecordMetric("Won / lost / push", $"{blackjack.HandsWon:N0} / {blackjack.HandsLost:N0} / {blackjack.Pushes:N0}"),
                RecordMetric("Total wagered", RecordMoney(blackjack.TotalWagered)),
                RecordMetric("Biggest round win", RecordMoney(blackjack.BiggestWin)),
                RecordMetric("Blackjacks", RecordNumber(blackjack.Blackjacks)),
                RecordMetric("Doubles / splits", $"{blackjack.Doubles:N0} / {blackjack.Splits:N0}"),
                RecordMetric("Best win streak", RecordNumber(blackjack.BestWinStreak)),
                RecordMetric("Surrenders / insurance", $"{blackjack.Surrenders:N0} / {blackjack.InsuranceTaken:N0}"),
                RecordMetric("Double wins", RecordNumber(blackjack.DoubleWins))),
            Game("midnight-dice", "Fivefold Dice", "tables", dice.NetProfit,
                RecordMetric("Completed games", RecordNumber(dice.CompletedGames)),
                RecordMetric("Casual / casino", $"{Math.Max(0, dice.CompletedGames - dice.CasinoGamesCompleted):N0} / {dice.CasinoGamesCompleted:N0}"),
                RecordMetric("Best / average score", dice.CompletedGames == 0 ? "—" : $"{dice.BestScore:N0} / {(double)dice.TotalScore / dice.CompletedGames:0.0}"),
                RecordMetric("Casino wins / top two", $"{dice.CasinoWins:N0} / {dice.PodiumFinishes:N0}"),
                RecordMetric("Casino win rate", RecordPercent(dice.CasinoWins, dice.CasinoGamesCompleted)),
                RecordMetric("Entries / forfeits", $"{dice.CasinoGamesStarted:N0} / {dice.Forfeits:N0}"),
                RecordMetric("Total entry fees", RecordMoney(dice.TotalWagered)),
                RecordMetric("Total returned", RecordMoney(dice.TotalReturned)),
                RecordMetric("Biggest payout", RecordMoney(dice.BiggestPayout)),
                RecordMetric("Upper bonuses", RecordNumber(dice.UpperBonuses)),
                RecordMetric("Five of a kind", RecordNumber(dice.FiveOfAKinds)),
                RecordMetric("Full house / large straight", $"{dice.FullHouses:N0} / {dice.LargeStraights:N0}")),
            Activity("sudoku", "Sudoku",
                RecordMetric("Completed puzzles", RecordNumber(sudoku.CompletedPuzzles)),
                RecordMetric("Free Play / Daily", $"{sudoku.FreePlayCompleted:N0} / {sudoku.DailyCompleted:N0}"),
                RecordMetric("No-hint solves", RecordNumber(sudoku.NoHintCompletions)),
                RecordMetric("Hints used", RecordNumber(sudoku.HintsUsed)),
                RecordMetric("Total solve time", RecordDuration(TimeSpan.FromSeconds(sudoku.TotalSolveSeconds))),
                RecordMetric("Average solve", sudoku.CompletedPuzzles == 0 ? "—" : RecordDuration(TimeSpan.FromSeconds((double)sudoku.TotalSolveSeconds / sudoku.CompletedPuzzles))),
                RecordMetric("Fastest solve", sudoku.FastestSolveSeconds <= 0 ? "—" : RecordDuration(TimeSpan.FromSeconds(sudoku.FastestSolveSeconds))),
                RecordMetric("Fastest clean solve", sudoku.FastestNoHintSeconds <= 0 ? "—" : RecordDuration(TimeSpan.FromSeconds(sudoku.FastestNoHintSeconds))),
                RecordMetric("Relaxed / Easy / Medium", $"{sudoku.RelaxedCompleted:N0} / {sudoku.EasyCompleted:N0} / {sudoku.MediumCompleted:N0}"),
                RecordMetric("Hard / Expert / Master", $"{sudoku.HardCompleted:N0} / {sudoku.ExpertCompleted:N0} / {sudoku.MasterCompleted:N0}"),
                RecordMetric("Sudoku career level", profile.SudokuCareer.Level.ToString("N0")),
                RecordMetric("Sudoku career lifetime XP", RecordNumber(profile.SudokuCareer.LifetimeExperience)),
                RecordMetric("Cosmetic points earned", RecordNumber(profile.SudokuCareer.CosmeticPointsEarned))),
            Activity("sudoku-x", "Sudoku X",
                RecordMetric("Completed puzzles", RecordNumber(variants.XCompleted)),
                RecordMetric("Career level", RecordNumber(profile.SudokuCareer.Level)),
                RecordMetric("Variant no-hint solves", RecordNumber(variants.NoHintCompletions))),
            Activity("sudoku-killer", "Killer Sudoku",
                RecordMetric("Completed puzzles", RecordNumber(variants.KillerCompleted)),
                RecordMetric("Variant hints used", RecordNumber(variants.HintsUsed))),
            Activity("sudoku-jigsaw", "Jigsaw Sudoku",
                RecordMetric("Completed puzzles", RecordNumber(variants.JigsawCompleted)),
                RecordMetric("Total variant time", RecordDuration(TimeSpan.FromSeconds(variants.TotalSolveSeconds)))),
            Activity("sudoku-samurai", "Samurai Sudoku",
                RecordMetric("Completed puzzles", RecordNumber(variants.SamuraiCompleted)),
                RecordMetric("Fastest variant", variants.FastestSolveSeconds <= 0 ? "—" :
                    RecordDuration(TimeSpan.FromSeconds(variants.FastestSolveSeconds)))),
            Activity("sudoku-mini", "Mini Sudoku",
                RecordMetric("Completed puzzles", RecordNumber(variants.MiniCompleted)),
                RecordMetric("4×4 / 6×6 solved", $"{variants.Mini4Completed:N0} / {variants.Mini6Completed:N0}"),
                RecordMetric("Variant completed total", RecordNumber(variants.CompletedPuzzles))),
            Activity("solitaire", "Solitaire Collection",
                RecordMetric("Games started", RecordNumber(solitaire.GamesStarted)),
                RecordMetric("Games won", RecordNumber(solitaire.Wins)),
                RecordMetric("Win rate", RecordPercent(solitaire.Wins, solitaire.GamesStarted)),
                RecordMetric("Abandoned games", RecordNumber(solitaire.GamesAbandoned)),
                RecordMetric("Best win streak", RecordNumber(solitaire.BestWinStreak)),
                RecordMetric("Current win streak", RecordNumber(solitaire.CurrentWinStreak)),
                RecordMetric("Klondike / FreeCell wins", $"{solitaire.KlondikeWins:N0} / {solitaire.FreeCellWins:N0}"),
                RecordMetric("Spider wins (1 / 2 / 4 suits)", $"{solitaire.SpiderOneSuitWins:N0} / {solitaire.SpiderTwoSuitWins:N0} / {solitaire.SpiderFourSuitWins:N0}"),
                RecordMetric("Pyramid / Golf / TriPeaks", $"{solitaire.PyramidWins:N0} / {solitaire.GolfWins:N0} / {solitaire.TriPeaksWins:N0}"),
                RecordMetric("Best completion time", solitaire.FastestWinSeconds == 0 ? "—" : RecordDuration(TimeSpan.FromSeconds(solitaire.FastestWinSeconds))),
                RecordMetric("Fewest moves in a win", solitaire.FewestMoves == 0 ? "—" : RecordNumber(solitaire.FewestMoves)),
                RecordMetric("Total time in winning games", RecordDuration(TimeSpan.FromSeconds(solitaire.TotalWinSeconds)))),
            Activity("word-search", "Word Search",
                RecordMetric("Completed puzzles", RecordNumber(wordSearch.CompletedPuzzles)),
                RecordMetric("Words found", RecordNumber(wordSearch.WordsFound)),
                RecordMetric("Completions without hints", RecordNumber(wordSearch.NoHintCompletions)),
                RecordMetric("Expert / Master", $"{wordSearch.ExpertCompleted:N0} / {wordSearch.MasterCompleted:N0}"),
                RecordMetric("Best solve time", wordSearch.BestSolveSeconds == 0 ? "—" : RecordDuration(TimeSpan.FromSeconds(wordSearch.BestSolveSeconds))),
                RecordMetric("Total solve time", RecordDuration(TimeSpan.FromSeconds(wordSearch.TotalSolveSeconds)))),
            Activity("memory", "Memory",
                RecordMetric("Completed tables", RecordNumber(memory.CompletedGames)),
                RecordMetric("Pairs found", RecordNumber(memory.PairsFound)),
                RecordMetric("Perfect tables", RecordNumber(memory.PerfectGames)),
                RecordMetric("Cards flipped", RecordNumber(memory.CardsFlipped)),
                RecordMetric("Wrong matches", RecordNumber(memory.WrongMatches)),
                RecordMetric("Best match streak", RecordNumber(memory.BestStreak)),
                RecordMetric("Best accuracy", RecordPercent(memory.BestAccuracy, 1)),
                RecordMetric("Expert / Master", $"{memory.ExpertCompleted:N0} / {memory.MasterCompleted:N0}")),
            Activity("jigsaw", "Jigsaw Puzzle",
                RecordMetric("Completed puzzles", RecordNumber(jigsaw.CompletedGames)),
                RecordMetric("Pieces placed", RecordNumber(jigsaw.PiecesCompleted)),
                RecordMetric("Largest puzzle", jigsaw.LargestPuzzle == 0 ? "—" : RecordNumber(jigsaw.LargestPuzzle) + " pieces"),
                RecordMetric("Different motifs", RecordNumber(jigsaw.CompletedByMotif.Count(x => x.Value > 0))),
                RecordMetric("Puzzle achievements", $"{jigsaw.UnlockedAchievementIds.Count:N0} / {JigsawAchievements.All.Count:N0}"),
                RecordMetric("1,000-piece puzzles", RecordNumber(jigsaw.CompletedBySize.GetValueOrDefault(1000)))),
            Activity("midnight-merge", "Midnight Merge",
                RecordMetric("Completed orders", RecordNumber(merge.OrdersCompleted)),
                RecordMetric("Total merges", RecordNumber(merge.Merges)),
                RecordMetric("Renovation points", RecordNumber(merge.RenovationPointsEarned)),
                RecordMetric("Areas restored", RecordNumber(merge.AreasCompleted)),
                RecordMetric("Milestones reached", RecordNumber(merge.MilestonesReached)),
                RecordMetric("Highest item tier", RecordNumber(merge.HighestTierCreated)),
                RecordMetric("Items spawned", RecordNumber(merge.ItemsSpawned))),
            Activity("chess", "Chess",
                RecordMetric("Completed matches", RecordNumber(chess.Games)),
                RecordMetric("Games won", RecordNumber(chess.Wins)),
                RecordMetric("Games lost", RecordNumber(chess.Losses)),
                RecordMetric("Draws", RecordNumber(chess.Draws)),
                RecordMetric("Win rate", RecordPercent(chess.Wins, chess.Games)),
                RecordMetric("Easy / Normal / Hard / Expert wins", $"{chess.EasyWins:N0} / {chess.NormalWins:N0} / {chess.HardWins:N0} / {chess.ExpertWins:N0}"),
                RecordMetric("Best win streak", RecordNumber(chess.BestStreak)),
                RecordMetric("Checks delivered", RecordNumber(chess.Checks)),
                RecordMetric("Pieces captured", RecordNumber(chess.Captures)),
                RecordMetric("Castling moves", RecordNumber(chess.Castles)),
                RecordMetric("Pawn promotions", RecordNumber(chess.Promotions))),
            Activity("minesweeper", "Minefield",
                RecordMetric("Games won", RecordNumber(sweep.Wins)),
                RecordMetric("Games lost", RecordNumber(sweep.Losses)),
                RecordMetric("Win rate", RecordPercent(sweep.Wins, sweep.Wins + sweep.Losses)),
                RecordMetric("Easy / Standard / Expert wins", $"{sweep.EasyWins:N0} / {sweep.StandardWins:N0} / {sweep.ExpertWins:N0}"),
                RecordMetric("Wins without Echo Scan", RecordNumber(sweep.NoScanWins)),
                RecordMetric("Best win streak", RecordNumber(sweep.BestWinStreak)),
                RecordMetric("Safe tiles revealed", RecordNumber(sweep.SafeCellsRevealed)),
                RecordMetric("Echo scans used", RecordNumber(sweep.ScansUsed)),
                RecordMetric("Fastest clear", sweep.BestWinSeconds <= 0 ? "—" :
                    RecordDuration(TimeSpan.FromSeconds(sweep.BestWinSeconds)))),
            Activity("tower-defense", "Iron Bastion",
                RecordMetric("Mastery level", RecordNumber(bastion.Level)),
                RecordMetric("Maps completed", RecordNumber(bastion.CompletedStages.Count)),
                RecordMetric("Victories / defeats", $"{bastion.Victories:N0} / {bastion.Defeats:N0}"),
                RecordMetric("Waves cleared", RecordNumber(bastion.WavesCleared)),
                RecordMetric("Enemies defeated", RecordNumber(bastion.EnemiesDefeated)),
                RecordMetric("Enemies escaped", RecordNumber(bastion.EnemiesEscaped)),
                RecordMetric("Best endless wave", RecordNumber(bastion.BestWaves.Values.DefaultIfEmpty(0).Max()))),
            Activity("tales-backroom", "Tales from the Backroom",
                RecordMetric("Completed adventures", RecordNumber(adventure.RunsCompleted)),
                RecordMetric("Different endings", RecordNumber(adventure.EndingKeys.Count)),
                RecordMetric("Classes completed", RecordNumber(adventure.CompletedClassIds.Count)),
                RecordMetric("Successful / failed checks", $"{adventure.ChecksSucceeded:N0} / {adventure.ChecksFailed:N0}"),
                RecordMetric("Natural 20s / 1s", $"{adventure.NaturalTwenties:N0} / {adventure.NaturalOnes:N0}"),
                RecordMetric("Items found", RecordNumber(adventure.ItemsFound)),
                RecordMetric("Encounters won / lost", $"{adventure.EncountersWon:N0} / {adventure.EncountersLost:N0}"),
                RecordMetric("Blackjack / five-of-a-kind victories", $"{adventure.BlackjackWins:N0} / {adventure.FiveOfAKindWins:N0}")),
            Slot("midnight-reels", "Midnight Reels", reels),
            Game("frankenstein", "Frankenstein", "slots", lab.NetProfit,
                RecordMetric("Spins", RecordNumber(lab.Spins)),
                RecordMetric("Winning spins", RecordNumber(lab.Wins)),
                RecordMetric("Biggest payout", RecordMoney(lab.BiggestPayout)),
                RecordMetric("Lab coin balance", RecordNumber(lab.Coins)),
                RecordMetric("Reel awakenings", RecordNumber(lab.Triggers)),
                RecordMetric("Purchased awakenings", RecordNumber(lab.Purchases)),
                RecordMetric("Spin win rate", RecordPercent(lab.Wins, lab.Spins)),
                RecordMetric("Pushes", RecordNumber(lab.Pushes)),
                RecordMetric("Losing spins", RecordNumber(Math.Max(0, lab.Spins - lab.Wins - lab.Pushes))),
                RecordMetric("Total wagered", RecordMoney(lab.TotalWagered)),
                RecordMetric("Total returned", RecordMoney(lab.TotalReturned)),
                RecordMetric("Return / wagered", RecordPercent(lab.TotalReturned, lab.TotalWagered)),
                RecordMetric("Lab coins collected", RecordNumber(lab.EarnedCoins)),
                RecordMetric("Lab coins spent", RecordNumber(lab.SpentCoins)),
                RecordMetric("Most coins per spin", RecordNumber(lab.MostCoins)),
                RecordMetric("Shop bonus stake", RecordMoney(lab.AverageBet)),
                RecordMetric("Purchased bonus payouts", RecordMoney(lab.PurchasedReturns)),
                RecordMetric("Best awakening", RecordMoney(lab.BestBonus)),
                RecordMetric("Charged cells", RecordNumber(lab.ChargedCells)),
                RecordMetric("Best charge", $"{lab.BestBoard}/15"),
                RecordMetric("Full boards", RecordNumber(lab.FullBoards))),
            Game("midnight-manor", "The Hollow Manor", "slots", manor.NetProfit,
                RecordMetric("Paid spins", RecordNumber(manor.PaidSpins)),
                RecordMetric("Free spins", RecordNumber(manor.FreeSpins)),
                RecordMetric("Big wins", RecordNumber(manor.BigWins)),
                RecordMetric("Total wagered", RecordMoney(manor.TotalWagered)),
                RecordMetric("Total returned", RecordMoney(manor.TotalReturned)),
                RecordMetric("Biggest win", RecordMoney(manor.BiggestWin)),
                RecordMetric("Free spin triggers", RecordNumber(manor.FreeSpinsTriggered)),
                RecordMetric("Manor bonuses", RecordNumber(manor.ManorBonuses)),
                RecordMetric("Best run", $"{manor.BestManorMultiplier:N0}×"),
                RecordMetric("Escapes / max exits", $"{manor.Exits:N0} / {manor.MaximumExits:N0}"),
                RecordMetric("Caught / cash out", $"{manor.Catches:N0} / {manor.CashOuts:N0}"),
                RecordMetric("Interactive / auto", $"{manor.InteractiveRuns:N0} / {manor.AutomaticRuns:N0}")),
            Slot("neon-vault", "Neon Vault", vault),
            Slot("nine-lives", "Nine Lives", nine),
        };
        long Bounce(string fact) => LoungeMastery.BounceFact(profile.LoungeMastery, fact);
        bool bounceDe = runtime.Preferences.Language == UiLanguagePreference.German;
        games.Add(Activity("bounce", "Bounce",
            RecordMetric(bounceDe ? "Schüsse" : "Shots taken", RecordNumber(Bounce("shots"))),
            RecordMetric(bounceDe ? "Siege" : "Victories", RecordNumber(Bounce("wins"))),
            RecordMetric(bounceDe ? "Geschaffte Level" : "Levels cleared", $"{Bounce("levels")} / 10"),
            RecordMetric(bounceDe ? "Goldtreffer" : "Gold targets hit", RecordNumber(Bounce("gold"))),
            RecordMetric(bounceDe ? "Gefangene Kugeln" : "Balls caught", RecordNumber(Bounce("caught"))),
            RecordMetric("Best chain", RecordNumber(Bounce("chain"))),
            RecordMetric("Total score", RecordNumber(Bounce("score"))),
            RecordMetric("Personal best", RecordNumber(Bounce("best"))),
            RecordMetric(bounceDe ? "Siege je Level (1–10)" : "Wins by level (1–10)",
                string.Join(" / ", Enumerable.Range(1, 10).Select(i => RecordNumber(Bounce($"win{i}"))))),
            RecordMetric("Lounge Mastery", RecordNumber(profile.LoungeMastery.GamePoints.GetValueOrDefault("bounce")))));
        long Pinball(string fact) => LoungeMastery.PinballFact(profile.LoungeMastery, fact);
        string PinballTable(string id) => $"{Pinball(id + "-score"):N0} / {Pinball(id + "-balls"):N0} / {Pinball(id + "-best-ball"):N0}";
        games.Add(Activity("pinball", "Pinball Works",
            RecordMetric("Balls drained", RecordNumber(Pinball("balls"))),
            RecordMetric("Total score", RecordNumber(Pinball("score"))),
            RecordMetric("Best single ball", RecordNumber(Pinball("best-ball"))),
            RecordMetric("Scoring hits", RecordNumber(Pinball("hits"))),
            RecordMetric("Bumper hits", RecordNumber(Pinball("bumpers"))),
            RecordMetric("Target hits", RecordNumber(Pinball("targets"))),
            RecordMetric("Side boosts", RecordNumber(Pinball("boosts"))),
            RecordMetric("Portal transits", RecordNumber(Pinball("portals"))),
            RecordMetric("Stellar novas", RecordNumber(Pinball("novas"))),
            RecordMetric("Best chain", RecordNumber(Pinball("best-chain"))),
            RecordMetric("Foundry · score / balls / best ball", PinballTable("foundry")),
            RecordMetric("Overdrive · score / balls / best ball", PinballTable("overdrive")),
            RecordMetric("Orrery · score / balls / best ball", PinballTable("orrery")),
            RecordMetric("Lounge Mastery points", RecordNumber(profile.LoungeMastery.GamePoints.GetValueOrDefault("pinball")))));
        // Preserve all special-mode statistics from the WPF Overview; never
        // reclassify old pooled slot data into any modern machine.
        games.Add(Game("neon-features", "Neon Vault · Features", "slots", vault.NetProfit,
            RecordMetric("Paid / free spins", $"{vault.PaidSpins:N0} / {vault.FreeSpins:N0}"),
            RecordMetric("Free spin sessions", RecordNumber(vault.FreeSpinSessions)),
            RecordMetric("Spins awarded", RecordNumber(vault.FreeSpinsAwarded)),
            RecordMetric("Jackpots / grand", $"{vault.Jackpots:N0} / {vault.GrandJackpots:N0}"),
            RecordMetric("Blackouts / total", $"{vault.Blackouts:N0} / {vault.TotalBlackouts:N0}"),
            RecordMetric("Security overrides", RecordNumber(vault.SecurityOverrides)),
            RecordMetric("Best payout multiplier", $"{vault.BestPayoutMultiplier:N0}×")));
        games.Add(Game("nine-features", "Nine Lives · Features", "slots", nine.NetProfit,
            RecordMetric("Paid / bonus spins", $"{nine.PaidSpins:N0} / {nine.BonusSpins:N0}"),
            RecordMetric("Bonus sessions", RecordNumber(nine.BonusSessions)),
            RecordMetric("Spins awarded", RecordNumber(nine.BonusSpinsAwarded)),
            RecordMetric("Pounce Wilds", RecordNumber(nine.PounceWilds)),
            RecordMetric("Full Grid Frenzies", RecordNumber(nine.FullGridFrenzies)),
            RecordMetric("Best payout multiplier", $"{nine.BestPayoutMultiplier:N0.##}×")));
        var poker = runtime.Preferences.Poker;
        if (BlackjackCasino.Core.Poker.Holdem.Valid(poker))
        {
            games.Add(new
            {
                Id = "texas-holdem", Title = "Texas Hold'em Poker", Category = "tables",
                Net = (string?)null, Positive = true,
                Metrics = new[] {
                    RecordMetric("Hands", RecordNumber(poker.Hands)),
                    RecordMetric("Hands won", RecordNumber(poker.Wins)),
                    RecordMetric("Tournaments completed", RecordNumber(poker.Tournaments)),
                    RecordMetric("Tournament wins", RecordNumber(poker.TournamentWins)),
                    RecordMetric("Largest pot share", RecordNumber(poker.BestPot)),
                    RecordMetric("Net wallet transfers", RecordNet(poker.Net)),
                    RecordMetric("Chips at current table", RecordNumber(poker.Table?.Seats[0].Stack ?? 0)),
                }
            });
        }
        foreach (var (id, name, total) in new[] {
            ("nonograms", "Nonograms", BlackjackCasino.Core.LoungePuzzles.PuzzleStudio.NonogramCount),
            ("mahjong", "Mahjong Garden", BlackjackCasino.Core.LoungePuzzles.PuzzleStudio.MahjongCount) })
        {
            var progress = runtime.Preferences.LoungePuzzles;
            var runs = progress.Runs.Where(x => x.Key.StartsWith(id + ":", StringComparison.Ordinal)).ToArray();
            games.Add(Activity(id, name,
                RecordMetric("Completed puzzles", RecordNumber(progress.Completed.Count(x => x.StartsWith(id + ":", StringComparison.Ordinal)))),
                RecordMetric("Puzzle library size", RecordNumber(total)),
                RecordMetric("Saved puzzles", RecordNumber(runs.Length)),
                RecordMetric("Moves in saved puzzles", RecordNumber(runs.Sum(x => (long)x.Value.Moves))),
                RecordMetric("Hints in saved puzzles", RecordNumber(runs.Sum(x => (long)x.Value.Hints)))));
        }
        if (BlackjackCasino.Core.Gambit.GambitStory.Valid(runtime.Preferences.GambitStory))
        {
            var story = runtime.Preferences.GambitStory.Career;
            bool de = runtime.Preferences.Language == UiLanguagePreference.German;
            games.Add(Activity("midnight-gambit-story", de ? "Midnight Gambit · Geschichte" : "Midnight Gambit · Story",
                RecordMetric(de ? "Begonnene Geschichten" : "Stories started", RecordNumber(story.Starts)),
                RecordMetric(de ? "Abschlüsse" : "Completions", RecordNumber(story.Opened + story.Recorded)),
                RecordMetric(de ? "Buch geöffnet" : "Ledger opened", RecordNumber(story.Opened)),
                RecordMetric(de ? "Namen ausgetragen" : "Names released on record", RecordNumber(story.Recorded)),
                RecordMetric(de ? "Kampf-Wiederholungen" : "Battle retries", RecordNumber(story.Retries)),
                RecordMetric(de ? "Aktive Kampfzeit (Minuten)" : "Active battle time (minutes)", RecordNumber(story.ActiveSeconds / 60)),
                RecordMetric(de ? "Meiste Siege · Wächter" : "Most victories · Warden", RecordNumber(story.BestVictories[0])),
                RecordMetric(de ? "Meiste Siege · Schurke" : "Most victories · Rogue", RecordNumber(story.BestVictories[1])),
                RecordMetric(de ? "Meiste Siege · Arkanist" : "Most victories · Arcanist", RecordNumber(story.BestVictories[2])),
                RecordMetric(de ? "Meiste Siege · Alchemist" : "Most victories · Alchemist", RecordNumber(story.BestVictories[3]))));
        }
        var gambit = runtime.Preferences.Gambit;
        if (BlackjackCasino.Core.Gambit.Gambit.Valid(gambit))
        {
            var g=BlackjackCasino.Core.Gambit.GambitLegacy.Snapshot(gambit);
            games.Add(Activity("midnight-gambit", "Midnight Gambit",
                RecordMetric("Campaigns started", RecordNumber(g.Runs)),
                RecordMetric("Finished runs", RecordNumber(g.Finished)),
                RecordMetric("Wins", RecordNumber(g.Wins)),
                RecordMetric("Defeats", RecordNumber(g.Defeats)),
                RecordMetric("Abandoned games", RecordNumber(g.Abandoned)),
                RecordMetric("Battles won", RecordNumber(g.Battles)),
                RecordMetric("Elite encounters won", RecordNumber(g.Elites)),
                RecordMetric("Guardians defeated", RecordNumber(g.Guardians)),
                RecordMetric("Flawless guardians", RecordNumber(g.FlawlessGuardians)),
                RecordMetric("Acts completed", RecordNumber(g.Acts)),
                RecordMetric("Cards played", RecordNumber(g.Cards)),
                RecordMetric("Cards upgraded", RecordNumber(g.Upgrades)),
                RecordMetric("Potions used", RecordNumber(g.Potions)),
                RecordMetric("Gold spent", RecordNumber(g.GoldSpent)),
                RecordMetric("Peak gold", RecordNumber(g.PeakGold)),
                RecordMetric("Discovered relics", RecordNumber(g.SeenRelics.Length)),
                RecordMetric("Winning archetypes", RecordNumber(g.WinningArchetypes)),
                RecordMetric("Challenges won", RecordNumber(g.ChallengeWins)),
                RecordMetric("Mastery XP", RecordNumber(g.TotalXp)),
                RecordMetric("Active playtime (minutes)", RecordNumber(g.ActiveSeconds/60)),
                RecordMetric("Best difficulty", g.BestDifficulty < 0 ? "—" : RecordNumber(g.BestDifficulty+1)),
                RecordMetric("Gauntlets entered", RecordNumber(g.Gauntlets)),
                RecordMetric("Gauntlet victories", RecordNumber(g.GauntletWins)),
                RecordMetric("Gauntlet battles won", RecordNumber(g.GauntletBattles)),
                RecordMetric("Best gauntlet stage", RecordNumber(g.BestGauntlet)),
                RecordMetric("Best Ascension", g.BestAscension < 0 ? "—" : RecordNumber(g.BestAscension+1)),
                RecordMetric("Warden wins / runs", $"{g.Mastery.Take(3).Sum(m=>m.Wins)} / {g.Mastery.Take(3).Sum(m=>m.Runs)}"),
                RecordMetric("Rogue wins / runs", $"{g.Mastery.Skip(3).Take(3).Sum(m=>m.Wins)} / {g.Mastery.Skip(3).Take(3).Sum(m=>m.Runs)}"),
                RecordMetric("Arcanist wins / runs", $"{g.Mastery.Skip(6).Take(3).Sum(m=>m.Wins)} / {g.Mastery.Skip(6).Take(3).Sum(m=>m.Runs)}"),
                RecordMetric("Alchemist wins / runs", $"{g.Mastery.Skip(9).Take(3).Sum(m=>m.Wins)} / {g.Mastery.Skip(9).Take(3).Sum(m=>m.Runs)}")));
        }
        foreach (var definition in ArcadeChallengeCatalog.All.Where(x => x.Id.EndsWith("-first", StringComparison.Ordinal)))
        {
            string id = definition.Id["arcade-".Length..^"-first".Length];
            var stats = profile.Arcade.Games.GetValueOrDefault(id) ?? new ArcadeGameStatistics();
            games.Add(new
            {
                Id = id, Title = definition.Name.Split(':')[0], Category = "arcade",
                Net = (string?)null, Positive = true,
                Metrics = new[] {
                    RecordMetric("Finished runs", RecordNumber(stats.Runs)),
                    RecordMetric("Personal best", RecordNumber(stats.BestScore)),
                    RecordMetric("Total score", RecordNumber(stats.TotalScore)),
                    RecordMetric("Longest run (seconds)", RecordNumber(stats.LongestSeconds)),
                }
            });
        }
        if (legacy.Spins != 0 || legacy.Wins != 0 || legacy.Pushes != 0
            || legacy.TotalWagered != 0 || legacy.TotalReturned != 0 || legacy.BiggestPayout != 0)
            games.Add(Slot("legacy-slots", "Earlier slot history · game split unavailable", legacy));

        StatisticsSnapshot current = controller.Service.SessionStatistics;
        return new
        {
            Overview = new
            {
                Net = RecordNet(net), NetPositive = net >= 0,
                Wagered = RecordMoney(wagered),
                SlotSpins = RecordNumber(spins),
                Playtime = RecordDuration(controller.TotalPlaytime),
                Rounds = RecordNumber(blackjack.RoundsPlayed),
                GamesTracked = games.Count,
                LoungeCompletions = RecordNumber(loungeCompletions),
            },
            Games = games,
            Session = new
            {
                Rounds = RecordNumber(current.RoundsPlayed),
                Hands = RecordNumber(current.HandsPlayed),
                Playtime = RecordDuration(controller.SessionElapsed),
                Won = RecordNumber(current.HandsWon),
                Lost = RecordNumber(current.HandsLost),
                Pushes = RecordNumber(current.Pushes),
                Wagered = RecordMoney(current.TotalWagered),
                Net = RecordNet(current.NetProfit),
                Blackjacks = RecordNumber(current.Blackjacks),
                BestStreak = RecordNumber(current.BestWinStreak),
            },
            Tables = profile.TableStatistics
                .OrderByDescending(t => t.Value.RoundsPlayed)
                .Select(t => new
                {
                    Name = t.Key,
                    Hands = RecordNumber(t.Value.HandsPlayed),
                    Net = RecordNet(t.Value.NetProfit),
                    Positive = t.Value.NetProfit >= 0,
                    Rounds = RecordNumber(t.Value.RoundsPlayed),
                    WinRate = RecordPercent(t.Value.HandsWon, t.Value.HandsPlayed),
                }).ToArray(),
        };
    }


    private object GetModernAccountSnapshot()
    {
        PlayerProfileState profile = progressionController!.Profile;
        return new
        {
            profile.DisplayName,
            profile.Level,
            profile.Prestige,
            Coins = RecordNumber(profile.Coins),
            Title = CosmeticCatalog.DisplayName(profile.EquippedTitleId, runtime.Preferences.Language == UiLanguagePreference.German),
            TitleVariant = CosmeticCatalog.Get(profile.EquippedTitleId).VisualVariant ?? "title-default",
            PortraitVariant = CosmeticCatalog.Get(profile.EquippedPortraitId).VisualVariant ?? "portrait-house-guest",
            FrameVariant = CosmeticCatalog.Get(profile.EquippedFrameId).VisualVariant ?? "classic",
            BannerVariant = profile.EquippedProfileBannerId,
            MemberCardVariant = profile.EquippedMemberCardId,
            PortraitId = profile.EquippedPortraitId,
            EquippedTitleId = profile.EquippedTitleId,
            EquippedPortraitId = profile.EquippedPortraitId,
            Portraits = CosmeticCatalog.All.Where(item => item.Kind == CosmeticKind.Portrait
                && profile.OwnedCosmeticIds.Contains(item.Id, StringComparer.Ordinal))
                .Select(item => new { item.Id, item.Name, item.Description, VisualVariant = item.VisualVariant ?? "" }).ToArray(),
            Titles = CosmeticCatalog.All.Where(item => item.Kind == CosmeticKind.Title
                && profile.OwnedCosmeticIds.Contains(item.Id, StringComparer.Ordinal))
                .Select(item => new { item.Id, Name = CosmeticCatalog.DisplayName(item.Id, runtime.Preferences.Language == UiLanguagePreference.German),
                    Description = item.Id == "title-gambit-last-hand" && runtime.Preferences.Language == UiLanguagePreference.German ? "Schließe Das Buch der letzten Hand ab." : item.Description, VisualVariant = item.VisualVariant ?? "" }).ToArray(),
            ProfileExperience = RecordNumber(profile.LifetimeExperience),
            Playtime = RecordDuration(progressionController.TotalPlaytime),
            OwnedCosmetics = profile.OwnedCosmeticIds.Count,
            OwnedCards = profile.Collection.OwnedCardIds.Count,
            TotalCards = CollectionCatalog.Cards.Count,
            Season = SeasonCatalog.Get(profile.ActiveSeasonId).Name,
            Created = profile.CreatedAt.ToLocalTime().ToString("d", CultureInfo.CurrentCulture),
        };
    }


    private static string VaultMoney(decimal amount) =>
        "$" + amount.ToString("N2", CultureInfo.InvariantCulture);

    private object GetModernVaultSnapshot()
    {
        CasinoVaultSnapshot vault = CasinoVaultService.Snapshot(progressionController!.Profile);
        return new
        {
            Tier = vault.Tier.Name,
            TierId = vault.Tier.Id,
            Accent = vault.Tier.Accent,
            Current = VaultMoney(vault.CurrentAmount),
            Capacity = VaultMoney(vault.Tier.Capacity),
            Progress = (double)Math.Clamp(vault.Progress, 0m, 1m),
            ContributionRate = (double)vault.ContributionRate,
            BonusRate = (double)vault.Tier.FullBonusRate,
            vault.IsFull,
            vault.PayoutPending,
            UnlockedTier = vault.UnlockedTier.Name,
            NextTier = vault.NextTier?.Name,
            NextTierWager = vault.NextTier is null ? null : VaultMoney(vault.NextTier.RequiredLifetimeWager),
            LifetimeContributions = VaultMoney(vault.LifetimeContributions),
            LifetimePayouts = VaultMoney(vault.LifetimePayouts),
            LifetimeBonuses = VaultMoney(vault.LifetimeBonuses),
            vault.VaultsOpened,
            BiggestPayout = VaultMoney(vault.BiggestPayout),
            LifetimeEligibleWager = VaultMoney(vault.LifetimeEligibleWager),
        };
    }

    private object GetModernHistorySnapshot()
    {
        PlayerProgressionController controller = progressionController!;
        RoundHistoryEntry[] history = controller.History.OrderByDescending(h => h.CompletedAt).Take(250).ToArray();
        return new
        {
            Total = controller.History.Count,
            Entries = history.Select(round => new
            {
                Id = round.RoundId.ToString("N"),
                Completed = round.CompletedAt.ToLocalTime().ToString("g", CultureInfo.CurrentCulture),
                Net = RecordNet(round.TotalNet),
                Positive = round.TotalNet >= 0m,
                Bet = RecordMoney(round.InitialBet),
                Insurance = RecordMoney(round.InsuranceBet),
                Dealer = string.Join(" · ", round.DealerCards.Select(card => card.ToString())),
                Hands = round.PlayerHands.Select((hand, index) => new
                {
                    Name = "Hand " + (index + 1),
                    Cards = string.Join(" · ", hand.Cards.Select(card => card.ToString())),
                    Outcome = hand.Outcome.ToString(),
                    Net = RecordNet(hand.Net),
                    Doubled = hand.IsDoubled,
                    Split = hand.IsSplitHand,
                    Surrendered = hand.IsSurrendered,
                }).ToArray(),
            }).ToArray(),
        };
    }

    private object GetModernSeasonsSnapshot()
    {
        PlayerProfileState profile = progressionController!.Profile;
        return new
        {
            profile.ActiveSeasonId,
            Seasons = SeasonCatalog.All.Select(season =>
            {
                profile.Seasons.TryGetValue(season.Id, out SeasonProgressState? progress);
                long xp = Math.Max(0, progress?.Experience ?? 0);
                return new
                {
                    season.Id,
                    Name = season.Name,
                    Description = season.Description,
                    season.Archived,
                    season.RewardsEnabled,
                    Tier = Math.Max(0, progress?.Tier ?? 0),
                    Experience = xp,
                    TotalTiers = season.Tiers.Count,
                    MaxExperience = season.Tiers[^1].RequiredExperience,
                    Tiers = season.Tiers.Select(tier => new
                    {
                        tier.Tier,
                        tier.RequiredExperience,
                        tier.Coins,
                        tier.CosmeticId,
                        tier.BankrollReward,
                    }).ToArray(),
                };
            }).ToArray(),
        };
    }

    private object GetModernAlbumSnapshot()
    {
        PlayerProfileState profile = progressionController!.Profile;
        CollectionState collection = profile.Collection;
        return new
        {
            TotalCards = CollectionCatalog.Cards.Count,
            OwnedCards = collection.OwnedCardIds.Count,
            CompletedThemes = CollectionCatalog.Themes.Count(theme =>
                theme.Cards.All(card => collection.OwnedCardIds.Contains(card.Id))),
            collection.PacksOpened,
            collection.DuplicatePoints,
            DuplicatePackCost = CollectionCatalog.DuplicatePackCost,
            Coins = profile.Coins.ToString("N0", CultureInfo.InvariantCulture),
            Packs = CollectionCatalog.Packs.Select(pack => new
            {
                Rarity = pack.Rarity.ToString(),
                pack.Price,
                Owned = collection.Packs.GetValueOrDefault(pack.Rarity),
                Guaranteed = pack.GuaranteedRarity.ToString(),
                pack.UltraRareChance,
            }).ToArray(),
            Themes = CollectionCatalog.Themes.Select(theme =>
            {
                int owned = theme.Cards.Count(card => collection.OwnedCardIds.Contains(card.Id));
                CollectionThemeCompletionReward reward = CollectionService.ThemeCompletionReward(theme);
                return new
                {
                    theme.Id,
                    theme.Name,
                    theme.Symbol,
                    theme.Accent,
                    theme.UltraRare,
                    Owned = owned,
                    Total = theme.Cards.Count,
                    RewardReady = owned == theme.Cards.Count &&
                        !collection.ClaimedThemeRewardIds.Contains(theme.Id),
                    RewardClaimed = collection.ClaimedThemeRewardIds.Contains(theme.Id),
                    RewardCoins = reward.Coins,
                    RewardBankroll = RecordMoney(reward.Bankroll),
                    RewardPack = reward.PackRarity.ToString(),
                    Cards = theme.Cards.Select(card => new
                    {
                        card.Id,
                        card.Name,
                        card.Number,
                        Rarity = card.Rarity.ToString(),
                        Owned = collection.OwnedCardIds.Contains(card.Id),
                        Lore = collection.OwnedCardIds.Contains(card.Id) ? CollectionLore.BodyFor(card, runtime.Preferences.Language, NativeLoreLocalization.Translate) : "",
                    }).ToArray(),
                };
            }).ToArray(),
            Pending = GetModernAlbumPendingSnapshot(),
        };
    }

    // The durable five-card receipt can be returned with the command reply.
    // It must not depend on validating the entire 136-card Album snapshot.
    private object? GetModernAlbumPendingSnapshot()
    {
        CollectionOpening? opening = progressionController?.Profile.Collection.PendingOpening;
        if (opening is null) return null;
        return new
            {
                Id = opening.Id.ToString("N"),
                Rarity = opening.PackRarity.ToString(),
                opening.PointsEarned,
                opening.PacksEarned,
                NewCards = opening.Cards.Count(draw => draw.IsNew),
                Cards = opening.Cards.Select(draw =>
                {
                    CollectionCard card = CollectionCatalog.Find(draw.CardId)!;
                    CollectionTheme theme = CollectionCatalog.Theme(card);
                    return new
                    {
                        card.Id,
                        card.Name,
                        card.Number,
                        Rarity = card.Rarity.ToString(),
                        ThemeId = theme.Id,
                        Theme = theme.Name,
                        theme.Accent,
                        theme.UltraRare,
                        draw.IsNew,
                        draw.DuplicatePoints,
                    };
                }).ToArray(),
            };
    }

    private object GetModernShopSnapshot()
    {
        PlayerProfileState profile = progressionController!.Profile;
        return new
        {
            Coins = profile.Coins.ToString("N0", CultureInfo.InvariantCulture),
            profile.Prestige,
            Total = CosmeticCatalog.All.Count,
            Owned = CosmeticCatalog.All.Count(c => profile.OwnedCosmeticIds.Contains(c.Id)),
            Items = CosmeticCatalog.All.Select(c => new
            {
                c.Id,
                c.Name,
                Description = CosmeticCatalog.Description(c.Id, runtime.Preferences.Language == UiLanguagePreference.German),
                Kind = c.Kind.ToString(),
                VisualVariant = c.VisualVariant ?? "classic",
                c.Price,
                c.ShopAvailable,
                c.RequiredPrestige,
                c.RequiredSudokuLevel,
                Owned = profile.OwnedCosmeticIds.Contains(c.Id),
                Equipped = c.Id == (c.Kind switch
                {
                    CosmeticKind.Title => profile.EquippedTitleId,
                    CosmeticKind.Frame => profile.EquippedFrameId,
                    CosmeticKind.Portrait => profile.EquippedPortraitId,
                    CosmeticKind.CardSet => profile.EquippedCardSetId,
                    CosmeticKind.DiceSet => profile.EquippedDiceSetId,
                    CosmeticKind.ProfileBanner => profile.EquippedProfileBannerId,
                    CosmeticKind.ChessPieceSet => profile.EquippedChessPieceSetId,
                    CosmeticKind.ChessBoard => profile.EquippedChessBoardId,
                    CosmeticKind.MemberCard => profile.EquippedMemberCardId,
                    _ => string.Empty,
                }),
                CanBuy = c.ShopAvailable && profile.Prestige >= c.RequiredPrestige && profile.Coins >= c.Price,
            }).ToArray(),
            Packs = CollectionCatalog.Packs.Select(pack => new
            {
                Rarity = pack.Rarity.ToString(),
                pack.Price,
                Owned = profile.Collection.Packs.GetValueOrDefault(pack.Rarity),
                CanBuy = profile.Coins >= pack.Price,
                Guaranteed = pack.GuaranteedRarity.ToString(),
                pack.UltraRareChance,
            }).ToArray(),
        };
    }


}
