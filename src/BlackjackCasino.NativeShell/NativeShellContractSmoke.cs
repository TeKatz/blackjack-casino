using BlackjackCasino.Core.Coop;
using BlackjackCasino.HostShared;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Hosting;
using System.Security.Cryptography;
using System.Text.Json;

namespace BlackjackCasino.NativeShell;

/// <summary>
/// Can run on a Windows CI runner without opening a GUI or creating browser
/// processes. Proves the new executable has no reference to PresentationFramework
/// and can use the exact current domain/protocol/persistence contracts.
/// </summary>
internal static class NativeShellContractSmoke
{
    private static void CheckLocalTables()
    {
        static JsonElement Board(LocalTable game) =>
            JsonSerializer.SerializeToElement(game.Snapshot()).GetProperty("Board");
        static void Play(LocalTable game, int choice)
        {
            if (!game.Play(game.Revision, game.Turn, choice))
                throw new InvalidOperationException("Legal table action rejected.");
        }

        var sudoku = LocalTable.Create("sudoku")!;
        string grid = Board(sudoku).GetProperty("Grid").GetString()!;
        int empty = grid.IndexOf('0');
        if (!BlackjackCasino.Core.Sudoku.SudokuSolver.TrySolve(grid, out string solution))
            throw new InvalidOperationException("Unsolvable shared board.");
        int answer = solution[empty] - '1';
        Play(sudoku, empty * 9 + (answer + 1) % 9);
        if (sudoku.Turn != 1 || Board(sudoku).GetProperty("Lives").GetInt32() != 2
            || Board(sudoku).GetProperty("Grid").GetString() != grid)
            throw new InvalidOperationException("Partner cannot retry the missed square.");
        Play(sudoku, empty * 9 + answer);
        if (Board(sudoku).GetProperty("Owners")[empty].GetInt32() != 2
            || sudoku.Play(sudoku.Revision, sudoku.Turn, empty * 9 + answer))
            throw new InvalidOperationException("Incorrect shared square ownership.");

        var sweep = LocalTable.Create("minesweeper")!;
        Play(sweep, 0);
        var field = Board(sweep).GetProperty("Cells");
        if (!field[0].GetProperty("Revealed").GetBoolean() ||
            (sweep.Result == "" && field.EnumerateArray().Any(c => c.GetProperty("Mine").GetBoolean())))
            throw new InvalidOperationException("Invalid first reveal or leaked mine.");

        var words = LocalTable.Create("words-vs-de")!;
        if (Board(words).GetProperty("Words").EnumerateArray().Any(w => w.GetProperty("Cells").GetArrayLength() > 0))
            throw new InvalidOperationException("Unsolved word locations leaked.");
        Play(words, 1);
        if (words.Turn != 1 || !Board(words).GetProperty("Missed").GetBoolean())
            throw new InvalidOperationException("Miss did not pass the word search turn.");

        var team = LocalTable.Create("blackjack-team")!;
        Play(team, 0);
        if (team.Turn != 1 || Board(team).GetProperty("Hands").GetArrayLength() != 1
            || Board(team).GetProperty("Chips").GetArrayLength() != 1)
            throw new InvalidOperationException("Shared hand failed to pass to the partner.");

        foreach (string mode in new[] { "roulette", "roulette-vs" })
        {
            var wheel = LocalTable.Create(mode)!;
            if (wheel.Play(0, 0, -1)) throw new InvalidOperationException("Empty bet accepted.");
            Play(wheel, 0);
            Play(wheel, -1);
            Play(wheel, 1);
            Play(wheel, -1);
            var spin = Board(wheel);
            int number = spin.GetProperty("History")[0].GetInt32();
            var chips = spin.GetProperty("Chips");
            if (chips[0].GetDecimal() != (Roulette.IsRed(number) ? 1100 : 900)
                || chips[1].GetDecimal() != (number != 0 && !Roulette.IsRed(number) ? 1100 : 900))
                throw new InvalidOperationException("Roulette seats did not share one spin.");
            Play(wheel, -1);
            if (wheel.Turn != 1 || Board(wheel).GetProperty("Stakes").EnumerateArray().Any(v => v.GetDecimal() != 0))
                throw new InvalidOperationException("Roulette failed to reset for the next opener.");
        }

        var poker = LocalTable.Create("texas-holdem")!;
        for (int i = 0; i < 100 && !Board(poker).GetProperty("Settled").GetBoolean(); i++)
        {
            if (poker.Turn != i % 2 || Board(poker).GetProperty("Seats").EnumerateArray().Skip(1)
                .Any(s => s.GetProperty("Cards").GetArrayLength() != 0))
                throw new InvalidOperationException("Poker exposed private cards or skipped a partner.");
            Play(poker, 0);
        }
        var finish = Board(poker);
        if (!finish.GetProperty("Settled").GetBoolean()
            || finish.GetProperty("Seats").EnumerateArray().Sum(s => s.GetProperty("Stack").GetInt32()) != 6000)
            throw new InvalidOperationException("Poker hand failed to settle all chips.");

        var memory = LocalTable.Create("memory")!;
        if (Board(memory).GetProperty("Cards").EnumerateArray().Any(card => card.GetProperty("Face").GetString() != "")
            || memory.Play(0, 1, 0) || !memory.Play(0, 0, 0) || memory.Play(0, 1, 1) || memory.Turn != 1)
            throw new InvalidOperationException("Memory revealed a card or accepted a stale or wrong-seat command.");

        var dice = LocalTable.Create("dice-vs")!;
        for (int turn = 0; turn < 26; turn++)
        {
            if (dice.Turn != turn % 2) throw new InvalidOperationException("Incorrect dice seat.");
            Play(dice, 0);
            Play(dice, 6 + turn / 2);
        }
        if (dice.Result.Length == 0 || dice.Play(dice.Revision, 0, 0))
            throw new InvalidOperationException("Dice scoring did not terminate.");

        var chess = LocalTable.Create("chess-vs")!;
        foreach (var uci in new[] { "f2f3", "e7e5", "g2g4", "d8h4" })
        {
            int move = Board(chess).GetProperty("Legal").EnumerateArray().Select(x => x.GetString()).ToList().IndexOf(uci);
            Play(chess, move);
        }
        if (chess.Result != "second") throw new InvalidOperationException("Mate did not award black.");

        var cards = LocalTable.Create("blackjack")!;
        Play(cards, 0);
        Play(cards, 1);
        for (int i = 0; i < 2 && !Board(cards).GetProperty("Settled").GetBoolean(); i++)
        {
            var view = Board(cards);
            if (view.GetProperty("Dealer").GetArrayLength() != 1)
                throw new InvalidOperationException("Dealer hole card exposed.");
            Play(cards, view.GetProperty("Actions").EnumerateArray().Select(x => x.GetString()).ToList().IndexOf("Stand"));
        }
        var end = Board(cards);
        if (!end.GetProperty("Settled").GetBoolean() || end.GetProperty("Hands").GetArrayLength() != 2)
            throw new InvalidOperationException("The shared dealer failed to settle both seats.");
        foreach (var hand in end.GetProperty("Hands").EnumerateArray())
            if (end.GetProperty("Chips")[hand.GetProperty("Seat").GetInt32()].GetDecimal() != 1000m + hand.GetProperty("Net").GetDecimal())
                throw new InvalidOperationException("Seat payout mismatch.");
    }

    internal static int Run()
    {
        string directory = Path.Combine(Path.GetTempPath(),
            "blackjack-native-shell-smoke-" + Guid.NewGuid().ToString("N"));
        try
        {
            CheckLocalTables();
            var assembly = typeof(NativeShellForm).Assembly;
            if (assembly.GetReferencedAssemblies().Any(name =>
                    name.Name is "PresentationFramework" or "PresentationCore" or "WindowsBase"))
                throw new InvalidOperationException("Native shell still references WPF assemblies.");

            if (!CasinoWinCursor.HasNativeArtwork)
                throw new InvalidOperationException(
                    "Native casino pointer fell back to a Windows system cursor.");
            // Real GDI reproduction of both hardware cursor shapes. The old
            // separately authored native DIB sometimes appeared completely
            // black even though the React vector looked gold.
            foreach (bool pressed in new[] { false, true })
            {
                using var rendered = new System.Drawing.Bitmap(32, 32);
                using (System.Drawing.Graphics canvas =
                    System.Drawing.Graphics.FromImage(rendered))
                {
                    canvas.Clear(System.Drawing.Color.FromArgb(18, 30, 26));
                    CasinoWinCursor.ForState(pressed).Draw(canvas,
                        new System.Drawing.Rectangle(0, 0, 32, 32));
                }
                System.Drawing.Color gold = rendered.GetPixel(4, 10);
                if (gold.R < 140 || gold.G < 90 || gold.B < 30 ||
                    gold.R <= gold.G || gold.G <= gold.B)
                    throw new InvalidOperationException(
                        "Native casino cursor is missing its gold/emerald color at "
                        + (pressed ? "pressed" : "normal") + " state.");
            }
            if (NativeRouteTransitionOverlay.VisibleOpacity(0) <= 0
                || NativeRouteTransitionOverlay.VisibleOpacity(-5) <= 0
                || NativeRouteTransitionOverlay.VisibleOpacity(.5) != .5
                || NativeRouteTransitionOverlay.VisibleOpacity(1.8) != 1)
                throw new InvalidOperationException(
                    "Native route fades can become transparent to pointer hit-testing.");

            if (NativeHostAudio.TrackFor(null) != Soundtrack.Lobby
                || NativeHostAudio.TrackFor("midnight-dice") != Soundtrack.DiceLounge
                || NativeHostAudio.TrackFor("chill-lounge") != Soundtrack.ChillLounge
                || NativeHostAudio.TrackFor("midnight-merge") != Soundtrack.ChillLoungeActivity
                || NativeHostAudio.TrackFor("midnight-manor") != Soundtrack.Manor)
                throw new InvalidOperationException("WPF-free native music routes are incomplete.");

            if (NativeRouteCatalog.WebRoutes.Count == 0
                || NativeRouteCatalog.WebRoutes.Select(route => route.WebModeId).Distinct(StringComparer.Ordinal).Count() != NativeRouteCatalog.WebRoutes.Count
                || !NativeRouteCatalog.IsWebRoute("midnight-manor")
                || !NativeRouteCatalog.IsWebRoute("roulette")
                || !NativeRouteCatalog.IsWebRoute("casino-empire")
                || !NativeRouteCatalog.IsWebRoute("chill-lounge")
                || !NativeRouteCatalog.IsWebRoute("indian-ruby")

                || NativeRouteCatalog.WebPageFor("reels") != "reels.html"
                || NativeRouteCatalog.WebPageFor("indian-ruby") != "indian-ruby.html")
                throw new InvalidOperationException("Host parity manifest is inconsistent.");
            if (NativeRouteCatalog.CasinoRoutes.Any(route => route.DesktopModeId == "midnight-descent" || route.HasNativeProcess))
                throw new InvalidOperationException("Retired standalone game is still routed.");

            // Rehearse an actual existing wallet/profile import without touching
            // user AppData. Exercise atomic staging, hash integrity, isolation,
            // replay protection, corruption rejection and the native runtime.
            // Full historical cutover/rollback safety rehearsal now runs from
            // tools/NativeMigrationDiagnostics --rehearsal-smoke in CI.

            string live = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "BlackjackCasino");
            try
            {
                HostPreviewStorage.RequireIsolatedDirectory(live,
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));
                throw new InvalidOperationException("Native preview accepted live player data.");
            }
            catch (InvalidOperationException ex) when (
                ex.Message == "NativeShell profile must stay separate from legacy player storage.")
            {
                // Correct: production state must remain untouched.
            }

            if (!BlackjackModernProtocol.Trusted("https://midnight-manor.local/blackjack.html")
                || BlackjackModernProtocol.Trusted("https://midnight-manor.local/reels.html")
                || !ModernReelsProtocol.Trusted("https://midnight-manor.local/reels.html")
                || ModernReelsProtocol.Trusted("https://example.com/reels.html")
                || !ModernIndianRubyProtocol.Trusted("https://midnight-manor.local/indian-ruby.html")
                || ModernIndianRubyProtocol.Trusted("https://example.com/indian-ruby.html")
                || !ModernNeonVaultProtocol.Trusted("https://midnight-manor.local/neon-vault.html")
                || ModernNeonVaultProtocol.Trusted("https://midnight-manor.local/nine-lives.html")
                || !ModernNineLivesProtocol.Trusted("https://midnight-manor.local/nine-lives.html")
                || ModernNineLivesProtocol.Trusted("https://example.com/nine-lives.html")
                || !ModernMergeProtocol.Trusted("https://midnight-manor.local/midnight-merge.html")
                || ModernMergeProtocol.Trusted("https://example.com/midnight-merge.html")
                || !ModernDiceProtocol.Trusted("https://midnight-manor.local/midnight-dice.html")
                || ModernDiceProtocol.Trusted("https://example.com/midnight-dice.html")
                || !ManorPreviewProtocol.IsTrustedSource("https://midnight-manor.local/index.html")
                || ManorPreviewProtocol.IsTrustedSource("https://example.com/index.html"))
                throw new InvalidOperationException("Browser page trust is not isolated.");

            using (var session = new NativeCasinoRuntime(directory))
            {
                using (var lobby = System.Text.Json.JsonDocument.Parse(
                    System.Text.Json.JsonSerializer.Serialize(session.LobbySnapshot(),
                        new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))))
                {
                    var root = lobby.RootElement;
                    if (!root.GetProperty("nativePreview").GetBoolean()
                        || root.GetProperty("modes").GetArrayLength() != NativeRouteCatalog.CasinoRoutes.Count + 1
                        || root.GetProperty("bankrollValue").GetDecimal() != session.Bankroll
                        || !root.GetProperty("dailyLogin").GetProperty("canClaim").GetBoolean()
                        || root.GetProperty("showStartupNews").GetBoolean()
                        || root.GetProperty("news").GetArrayLength() == 0
                        || string.IsNullOrWhiteSpace(root.GetProperty("news")[0].GetProperty("titleDe").GetString())
                        || string.IsNullOrWhiteSpace(root.GetProperty("installedVersion").GetString()))
                        throw new InvalidOperationException("Native lobby emitted demo or invalid state.");
                }

                var nativeLobby = new NativeLobbyController(session);
                var jsonOpts = new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web);
                foreach (string page in new[] { "challenges", "statistics", "profile",
                    "history", "season", "vault", "album" })
                {
                    using var document = System.Text.Json.JsonDocument.Parse(
                        System.Text.Json.JsonSerializer.Serialize(nativeLobby.Snapshot(page), jsonOpts));
                    if (document.RootElement.ValueKind != System.Text.Json.JsonValueKind.Object)
                        throw new InvalidOperationException("Missing native React record: " + page);
                }
                using (var nativeShop = System.Text.Json.JsonDocument.Parse(
                    System.Text.Json.JsonSerializer.Serialize(nativeLobby.ShopSnapshot(), jsonOpts)))
                {
                    if (nativeShop.RootElement.GetProperty("items").GetArrayLength() == 0
                        || nativeShop.RootElement.GetProperty("packs").GetArrayLength() != 5)
                        throw new InvalidOperationException("Native cosmetic shop is using demo inventory.");
                }
                decimal beforeDaily = session.Bankroll;
                NativeLobbyOutcome dailyPaid = nativeLobby.ClaimDaily();
                if (!dailyPaid.Success
                    || session.Bankroll <= beforeDaily
                    || session.Preferences.DailyLoginClaims != 1
                    || nativeLobby.ClaimDaily().Success)
                    throw new InvalidOperationException("Daily reward was missing or paid twice.");
                if (!nativeLobby.ActivateSeason(SeasonCatalog.Current.Id).Success)
                    throw new InvalidOperationException("Core Season Pass activation failed.");
                NativeLobbyOutcome secondDaily = nativeLobby.ClaimDaily();
                if (secondDaily.Success)
                    throw new InvalidOperationException("Duplicate daily receipt accepted.");
                using (var postDaily = System.Text.Json.JsonDocument.Parse(
                    System.Text.Json.JsonSerializer.Serialize(session.LobbySnapshot(), jsonOpts)))
                {
                    if (postDaily.RootElement.GetProperty("dailyLogin")
                        .GetProperty("canClaim").GetBoolean())
                        throw new InvalidOperationException("Daily claim remained available after a commit.");
                }

                decimal initial = session.Bankroll;
                string id = Guid.NewGuid().ToString("D");
                var epoch = new BlackjackModernSession();
                var command = new BlackjackModernCommand(id, epoch.Id, 0, "bet.set", "25");
                BlackjackModernReply result = epoch.Execute(command, session.ApplyBlackjack);
                if (!result.Success || result.Revision != 1 || session.Bankroll != initial)
                    throw new InvalidOperationException("Blackjack native command failed.");
                if (epoch.Execute(command, _ => throw new Exception("Replayed command!")) != result)
                    throw new InvalidOperationException("Blackjack receipt was replayed.");

                // Preview roulette runs through the existing Core settlement rules
                // and persists one authoritative result before responding.
                using (var rouletteBets = System.Text.Json.JsonDocument.Parse(
                    "[{\"key\":\"red\",\"amount\":100}]"))
                {
                    var roundId = Guid.NewGuid();
                    var rouletteReceipt = session.ApplyRoulette(roundId, rouletteBets.RootElement);
                    if (rouletteReceipt is not NativeRouletteReceipt paid
                        || paid.RoundId != roundId || !paid.Success
                        || session.Bankroll != paid.Bankroll)
                        throw new InvalidOperationException("Native roulette did not settle.");
                    if (!Equals(session.ApplyRoulette(roundId, rouletteBets.RootElement), paid)
                        || session.Bankroll != paid.Bankroll)
                        throw new InvalidOperationException("Native roulette double-charged a replay.");
                }

                session.OpenLounge();
                // Every Lounge subgame must return to the shared selection
                // screen after an acknowledged exit, not remain in the
                // NativeShell snapshot and softlock subsequent navigation.
                foreach (var game in new[]
                {
                    (Id: "sudoku", Type: "lounge.sudoku.command", Prefix: "sudoku",
                        Session: "session", Revision: "revision", Action: "sudoku.exit"),
                    (Id: "solitaire", Type: "lounge.solitaire.command", Prefix: "solitaire",
                        Session: "solitaireSession", Revision: "solitaireRevision", Action: "solitaire.exit"),
                    (Id: "word-search", Type: "lounge.word-search.command", Prefix: "wordSearch",
                        Session: "wordSearchSession", Revision: "wordSearchRevision", Action: "word-search.exit"),
                    (Id: "memory", Type: "lounge.memory.command", Prefix: "memory",
                        Session: "memorySession", Revision: "memoryRevision", Action: "memory.exit"),
                    (Id: "jigsaw", Type: "lounge.jigsaw.command", Prefix: "jigsaw",
                        Session: "jigsawSession", Revision: "jigsawRevision", Action: "jigsaw.exit"),
                    (Id: "tales-backroom", Type: "lounge.adventure.command", Prefix: "adventure",
                        Session: "adventureSession", Revision: "adventureRevision", Action: "adventure.exit"),
                    (Id: "tower-defense", Type: "lounge.tower-defense.command", Prefix: "towerDefense",
                        Session: "towerDefenseSession", Revision: "towerDefenseRevision", Action: "tower.exit"),
                    (Id: "minesweeper", Type: "lounge.minesweeper.command", Prefix: "minesweeper",
                        Session: "minesweeperSession", Revision: "minesweeperRevision", Action: "mine.exit"),
                    (Id: "nonograms", Type: "lounge.puzzle-studio.command", Prefix: "studio",
                        Session: "studioSession", Revision: "studioRevision", Action: "studio.exit"),
                    (Id: "mahjong", Type: "lounge.puzzle-studio.command", Prefix: "studio",
                        Session: "studioSession", Revision: "studioRevision", Action: "studio.exit"),
                    (Id: "chess", Type: "lounge.chess.command", Prefix: "chess", Session: "session", Revision: "revision", Action: "chess.exit"),
                    (Id: "jewels", Type: "lounge.jewels.command", Prefix: "jewels", Session: "session", Revision: "revision", Action: "jewels.exit"),
                })
                {
                    session.OpenLoungeGame(game.Id);
                    using var snapshot = System.Text.Json.JsonDocument.Parse(
                        System.Text.Json.JsonSerializer.Serialize(session.LoungeSnapshot(), jsonOpts));
                    var current = snapshot.RootElement;
                    if (current.GetProperty(game.Prefix).ValueKind != System.Text.Json.JsonValueKind.Object)
                        throw new InvalidOperationException("Native Lounge missing active game: " + game.Id);
                    var envelope = game.Id is "chess" or "jewels" ? current.GetProperty(game.Prefix) : current;
                    string commandJson = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        type = game.Type,
                        version = 1,
                        requestId = Guid.NewGuid().ToString("D"),
                        session = envelope.GetProperty(game.Session).GetString(),
                        expectedRevision = envelope.GetProperty(game.Revision).GetInt64(),
                        action = game.Action,
                    });
                    NativeLoungeReply? reply = session.ApplyLounge(game.Type, commandJson);
                    if (reply is null)
                        throw new InvalidOperationException("Native Lounge exit was not handled: " + game.Id);
                    using var acknowledged = System.Text.Json.JsonDocument.Parse(
                        System.Text.Json.JsonSerializer.Serialize(reply.Data, jsonOpts));
                    if (!acknowledged.RootElement.GetProperty("success").GetBoolean())
                        throw new InvalidOperationException("Native Lounge exit failed: " + game.Id);
                    using var restored = System.Text.Json.JsonDocument.Parse(
                        System.Text.Json.JsonSerializer.Serialize(session.LoungeSnapshot(), jsonOpts));
                    if (restored.RootElement.GetProperty(game.Prefix).ValueKind
                        != System.Text.Json.JsonValueKind.Null)
                        throw new InvalidOperationException("Native Lounge never returned to menu: " + game.Id);
                }
                session.CloseLounge();
                session.OpenEmpire();
                var empireSnapshot = System.Text.Json.JsonSerializer.Serialize(session.EmpireSnapshot(),
                    new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web));
                if (!empireSnapshot.Contains("\"economy\"", StringComparison.Ordinal)
                    || !session.EmpireStarted)
                    throw new InvalidOperationException("Native Empire is not authoritative.");
                var empireEpoch = new EmpireModernSession();
                var empireId = Guid.NewGuid().ToString("D");
                string empireCommandJson = System.Text.Json.JsonSerializer.Serialize(new
                {
                    version = EmpireModernProtocol.Version,
                    requestId = empireId,
                    session = empireEpoch.Id,
                    expectedRevision = 0,
                    action = "tap",
                    count = 2,
                });
                EmpireModernCommand? empireCommand = EmpireModernProtocol.Parse(empireCommandJson);
                if (empireCommand is null)
                    throw new InvalidOperationException("Native Empire command parsing failed.");
                EmpireModernReply empireReceipt = empireEpoch.Execute(empireCommand,
                    session.CommitEmpire);
                if (!empireReceipt.Success || empireReceipt.Revision != 1
                    || empireEpoch.Execute(empireCommand,
                        _ => throw new Exception("Empire action replayed.")) != empireReceipt)
                    throw new InvalidOperationException("Native Empire duplicate purchase or missing checkpoint.");
                session.CloseEmpire();

                session.OpenReels();
                var spinEpoch = new ModernReelsSession();
                var bet = new ModernReelsCommand(Guid.NewGuid().ToString("D"),
                    spinEpoch.Id, 0, "bet.set", "25");
                ModernReelsReply betReply = spinEpoch.Execute(bet, session.ApplyReels);
                if (!betReply.Success || betReply.Revision != 1)
                    throw new InvalidOperationException("Reels bet protocol failed.");
                var spin = new ModernReelsCommand(Guid.NewGuid().ToString("D"),
                    spinEpoch.Id, 1, "spin", null);
                ModernReelsReply receipt = spinEpoch.Execute(spin, session.ApplyReels);
                if (!receipt.Success || receipt.Revision != 2)
                    throw new InvalidOperationException("Authoritative Reels spin failed.");
                if (spinEpoch.Execute(spin, _ => throw new Exception("Replayed spin!")) != receipt)
                    throw new InvalidOperationException("Reels spin executed twice.");
                session.CloseReels();
                session.OpenIndianRuby();
                var rubyEpoch = new ModernIndianRubySession();
                var rubyCommand = new ModernIndianRubyCommand(Guid.NewGuid().ToString("D"),
                    rubyEpoch.Id, 0, "spin", null);
                ModernIndianRubyReply rubyReceipt = rubyEpoch.Execute(rubyCommand, session.ApplyIndianRuby);
                if (!rubyReceipt.Success || rubyEpoch.Execute(rubyCommand,
                    _ => throw new Exception("Duplicate Indian Ruby spin!")) != rubyReceipt)
                    throw new InvalidOperationException("Indian Ruby receipt was not idempotent.");
                session.CloseIndianRuby();
                session.OpenNeonVault();
                var neonEpoch = new ModernNeonVaultSession();
                var neonCommand = new ModernNeonVaultCommand(Guid.NewGuid().ToString("D"),
                    neonEpoch.Id, 0, "spin", null);
                ModernNeonVaultReply neonReceipt = neonEpoch.Execute(neonCommand, session.ApplyNeonVault);
                if (!neonReceipt.Success || neonEpoch.Execute(neonCommand,
                        _ => throw new Exception("Duplicate Neon Vault spin!")) != neonReceipt)
                    throw new InvalidOperationException("Neon Vault receipt was not idempotent.");
                session.CloseNeonVault();

                session.OpenNineLives();
                var nineEpoch = new ModernNineLivesSession();
                var nineCommand = new ModernNineLivesCommand(Guid.NewGuid().ToString("D"),
                    nineEpoch.Id, 0, "spin", null);
                ModernNineLivesReply nineReceipt = nineEpoch.Execute(nineCommand, session.ApplyNineLives);
                if (!nineReceipt.Success || nineEpoch.Execute(nineCommand,
                        _ => throw new Exception("Duplicate Nine Lives spin!")) != nineReceipt)
                    throw new InvalidOperationException("Nine Lives receipt was not idempotent.");
                session.CloseNineLives();

                session.OpenMerge();
                var mergeEpoch = new ModernMergeSession();
                var spawn = new ModernMergeCommand(Guid.NewGuid().ToString("D"),
                    mergeEpoch.Id, session.MergeRevision, "spawn", "chip-case",
                    null, null, null, null);
                ModernMergeReply mergeReceipt = mergeEpoch.Execute(spawn,
                    session.MergeRevision, session.ApplyMerge);
                if (!mergeReceipt.Success || mergeReceipt.Revision != session.MergeRevision ||
                    mergeEpoch.Execute(spawn, session.MergeRevision,
                        _ => throw new Exception("Duplicate Merge spawn!")) != mergeReceipt)
                    throw new InvalidOperationException("Merge receipt was not idempotent.");
                session.CloseMerge();

                session.OpenDice();
                var diceEpoch = new ModernDiceSession();
                var casual = new ModernDiceCommand(Guid.NewGuid().ToString("D"),
                    diceEpoch.Id, 0, "casual.start", null, null, null);
                ModernDiceReply casualReceipt = diceEpoch.Execute(casual, session.ApplyDice);
                if (!casualReceipt.Success || casualReceipt.Revision != 1)
                    throw new InvalidOperationException("Casual Fivefold Dice start failed.");
                var roll = new ModernDiceCommand(Guid.NewGuid().ToString("D"),
                    diceEpoch.Id, 1, "roll", null, null, null);
                ModernDiceReply rollReceipt = diceEpoch.Execute(roll, session.ApplyDice);
                if (!rollReceipt.Success || rollReceipt.Revision != 2 ||
                    diceEpoch.Execute(roll, _ => throw new Exception("Replayed Dice roll!")) != rollReceipt)
                    throw new InvalidOperationException("Dice roll was not a single authoritative C# command.");
                session.CloseDice();

                session.OpenManor();
                string manorId = Guid.NewGuid().ToString("D");
                var manorSpin = new ManorPreviewProtocol.Command("spin.paid", manorId,
                    long.Parse(session.ManorSnapshot().Revision, System.Globalization.CultureInfo.InvariantCulture),
                    Bet: session.Preferences.ManorBet);
                var manorBefore = session.ManorSnapshot();
                ManorPreviewProtocol.Snapshot manorAfter = session.ApplyManor(manorSpin);
                if (long.Parse(manorAfter.Revision, System.Globalization.CultureInfo.InvariantCulture)
                    != long.Parse(manorBefore.Revision, System.Globalization.CultureInfo.InvariantCulture) + 1)
                    throw new InvalidOperationException("Manor journal did not advance.");
                if (session.ApplyManor(manorSpin).Revision != manorAfter.Revision)
                    throw new InvalidOperationException("Manor replay was not idempotent.");
                session.CloseManor();
                session.Persist();
            }
            // Receipt IDs persist across runtime lifetimes and browser restarts.
            using (var resumed = new NativeCasinoRuntime(directory))
            {
                if (resumed.Preferences.DailyLoginClaims != 1
                    || new NativeLobbyController(resumed).ClaimDaily().Success)
                    throw new InvalidOperationException("Daily login receipt replayed after restart.");
                using var repeatBets = System.Text.Json.JsonDocument.Parse(
                    "[{\"key\":\"red\",\"amount\":100}]");
                var receiptJournal = new NativeRouletteJournal(directory);
                if (receiptJournal is null)
                    throw new InvalidOperationException("Roulette journal missing.");
                // A pending mirror failure must recover from the same journal.
                string faultDirectory = Path.Combine(directory, "roulette-fault");
                var faultJournal = new NativeRouletteJournal(faultDirectory);
                var result = Roulette.Settle([new RouletteBet("red", 100m)], 1000m, 1);
                var candidate = new AppPreferences { Bankroll = result.Bankroll };
                try
                {
                    faultJournal.Commit(Guid.NewGuid(), result, candidate,
                        _ => throw new IOException("Simulated interrupted roulette mirror."));
                    throw new InvalidOperationException("Roulette fault injection was not reached.");
                }
                catch (IOException ex) when (ex.Message.Contains("Simulated interrupted"))
                { }
                new NativeRouletteJournal(faultDirectory).Recover();
                if (PlayerStateStore.Load(faultDirectory).Bankroll != result.Bankroll)
                    throw new InvalidOperationException("Roulette recovery lost the paid settlement.");
            }
            // The player-facing prestige button must commit once and survive restart.
            // Tests use an isolated temporary native profile, never real player data.
            string prestigeDirectory = Path.Combine(directory, "prestige-test");
            using (var prestigeSession = new NativeCasinoRuntime(prestigeDirectory))
            {
                prestigeSession.Profile.Level = ProgressionCurve.MaximumLevel;
                prestigeSession.Profile.Prestige = 3;
                prestigeSession.Profile.Coins = 100;
                var prestigeLobby = new NativeLobbyController(prestigeSession);
                NativeLobbyOutcome ascended = prestigeLobby.AscendPrestige();
                if (!ascended.Success || prestigeSession.Profile.Prestige != 4
                    || prestigeSession.Profile.Level != 0 || prestigeSession.Profile.Coins != 600
                    || !prestigeSession.Profile.Collection.Packs.Any(p => p.Value > 0)
                    || prestigeLobby.AscendPrestige().Success)
                    throw new InvalidOperationException("Native Prestige IV was missing or paid twice.");
                using var exported = JsonDocument.Parse(prestigeSession.CreateProfileExport());
                if (exported.RootElement.GetProperty("Prestige").GetInt32() != 4)
                    throw new InvalidOperationException("Native profile export did not contain the earned prestige.");
            }
            using (var resumedPrestige = new NativeCasinoRuntime(prestigeDirectory))
            {
                if (resumedPrestige.Profile.Prestige != 4 || resumedPrestige.Profile.Level != 0
                    || new NativeLobbyController(resumedPrestige).AscendPrestige().Success)
                    throw new InvalidOperationException("Prestige IV transaction was not durable.");
            }

            // The profile registry and all new careers live under a disposable
            // synthetic directory; never use the player's production registry.
            string profileRoot = Path.Combine(directory, "profile-manager-test");
            string original = Path.Combine(profileRoot, "original");
            string registry = Path.Combine(profileRoot, "registry");
            using (var originalRuntime = new NativeCasinoRuntime(original))
            {
                originalRuntime.Profile.Level = 55;
                originalRuntime.Profile.Prestige = 2;
                originalRuntime.Profile.TotalPlaytimeSeconds = 720000;
                originalRuntime.Profile.Coins = 1234;
                originalRuntime.Profile.LoungeMastery.GamePoints["sudoku"] = 9334;
                originalRuntime.SetLobbyLanguage(UiLanguagePreference.German);
                originalRuntime.Persist();
            }
            byte[] originalProfile = File.ReadAllBytes(Path.Combine(original, "profile.json"));
            byte[] originalPreferences = File.ReadAllBytes(Path.Combine(original, "player-state.json"));
            Guid freshId;
            using (var manager = new NativeProfileManager(registry, original))
            {
                if (manager.Active.Id != NativeProfileManager.MainId || manager.Active.Developer
                    || !manager.Active.Initialized || manager.ActiveDirectory != original)
                    throw new InvalidOperationException("Original profile registration changed the existing save.");
                var savedOverview = manager.ReadOverview(manager.Active);
                if (savedOverview is not { Level: 55, Prestige: 2, Coins: 1234, Mastery: 9334, PlaytimeSeconds: >= 720000 }
                    || savedOverview.Bankroll != PlayerStateStore.Load(original).Bankroll)
                    throw new InvalidOperationException("Profile overview did not read the actual saved career.");
                bool rejectedTeam = false;
                try { manager.Create("Not enabled", cooperative: true); }
                catch (InvalidOperationException) { rejectedTeam = true; }
                if (!rejectedTeam) throw new InvalidOperationException("Solo profile created a development partnership.");
                var fresh = manager.Create("Fresh career");
                freshId = fresh.Id;
                var freshOverview = manager.ReadOverview(fresh);
                if (freshOverview is not { Bankroll: 1000m, Coins: 0, Mastery: 0, PlaytimeSeconds: 0 }
                    || freshOverview.Level != new PlayerProfileState().Level)
                    throw new InvalidOperationException("Profile overview did not show fresh defaults.");
                if (Directory.EnumerateFiles(Path.Combine(registry, "saves", fresh.Id.ToString("N"))).Any())
                    throw new InvalidOperationException("Reading fresh overview wrote a save.");
                var presentation = ProfilePresentation.Capture(PlayerStateStore.Load(original), 1360, 860, false, false);
                manager.Select(new(fresh.Id, presentation));
                using (var freshRuntime = new NativeCasinoRuntime(manager.ActiveDirectory, manager.PendingPresentation, strictProfile: true))
                {
                    if (freshRuntime.Bankroll != 1000m || freshRuntime.Profile.Coins != 0
                        || freshRuntime.Profile.LoungeMastery.Total != 0 || freshRuntime.Preferences.Language != UiLanguagePreference.German
                        || freshRuntime.Preferences.MidnightMerge.RenovationPoints != 0)
                        throw new InvalidOperationException("Fresh profile inherited another career or lost global presentation settings.");
                    var liveOverview = NativeProfileOverview.FromLive(freshRuntime);
                    if (liveOverview.Bankroll != freshRuntime.Bankroll || liveOverview.Level != freshRuntime.Profile.Level
                        || liveOverview.Mastery != 0)
                        throw new InvalidOperationException("Live profile overview used the wrong career.");
                    freshRuntime.Persist();
                }
                manager.ConfirmLoaded();
                if (manager.ReadOverview(manager.Active) is not { Bankroll: 1000m, Mastery: 0 })
                    throw new InvalidOperationException("Saved fresh overview did not match the live career.");
                manager.Rename(fresh.Id, "Sandbox");
                manager.Select(new(fresh.Id, presentation, true));
                manager.ConfirmLoaded();
                if (!manager.Active.Developer || manager.Profiles.Single(p => p.Id == NativeProfileManager.MainId).Developer)
                    throw new InvalidOperationException("Developer state leaked between profiles.");
                var duo = manager.Create("Night Owls", cooperative: true);
                manager.Select(new(duo.Id, presentation));
                var team = manager.ReadPartnership(duo) ?? throw new InvalidOperationException("Missing partnership.");
                if (team.Configured || team.First.Id == team.Second.Id || team.First.Bankroll != 1000m
                    || team.Second.Bankroll != 1000m || manager.Active.Developer || !manager.Active.Cooperative)
                    throw new InvalidOperationException("Invalid partnership defaults.");
                var edit = new PartnershipEdit(team.Revision, team.Emblem, team.Accent,
                    team.First.Look with { Name = "Alex", Banner = "walnut" }, team.Second.Look with { Name = "Sam" });
                var savedTeam = PartnershipStore.Save(manager.ActiveDirectory, duo.Id, edit);
                bool staleRejected = false;
                try { PartnershipStore.Save(manager.ActiveDirectory, duo.Id, edit); }
                catch (InvalidOperationException) { staleRejected = true; }
                bool lockedRejected = false;
                try
                {
                    PartnershipStore.Save(manager.ActiveDirectory, duo.Id, edit with
                    {
                        Revision = savedTeam.Revision, Second = edit.Second with { Card = "not-owned" }
                    });
                }
                catch (InvalidDataException) { lockedRejected = true; }
                var loadedTeam = manager.ReadPartnership(duo);
                if (!staleRejected || !lockedRejected || loadedTeam is not { Configured: true }
                    || loadedTeam.First.Look != edit.First || loadedTeam.Second.Look != edit.Second
                    || loadedTeam.First.Id != team.First.Id || loadedTeam.Second.Id != team.Second.Id
                    || loadedTeam.Revision != team.Revision + 1)
                    throw new InvalidOperationException("Partnership changes were not isolated.");
                var earned = PartnershipStore.Progress(loadedTeam with
                {
                    First = loadedTeam.First with { LifetimeXp = 500,
                        Owned = PartnershipStore.Collection(loadedTeam.First.Owned, ["banner-obsidian"]) },
                    Second = loadedTeam.Second with { LifetimeXp = 100 }
                });
                if (earned.Level != 2 || earned.Experience != 100 || PartnershipStore.Progress(earned) != earned
                    || !earned.First.Owned.Banners.Contains("obsidian") || earned.Second.Owned.Banners.Contains("obsidian"))
                    throw new InvalidOperationException("Shared XP or career ownership was mixed.");
                var rewardEdit = edit with { Revision = earned.Revision, Emblem = "✧",
                    First = edit.First with { Banner = "obsidian" } };
                try
                {
                    PartnershipStore.Save(manager.TeamDirectory, duo.Id, rewardEdit with { Emblem = "♚" }, earned);
                    throw new InvalidOperationException("Locked team emblem accepted.");
                }
                catch (InvalidDataException) { }
                try
                {
                    PartnershipStore.Save(manager.TeamDirectory, duo.Id, rewardEdit with
                        { Second = edit.Second with { Banner = "obsidian" } }, earned);
                    throw new InvalidOperationException("Borrowed another career's cosmetic.");
                }
                catch (InvalidDataException) { }
                PartnershipStore.Save(manager.TeamDirectory, duo.Id, rewardEdit, earned);
                if (PartnershipStore.Read(manager.TeamDirectory, duo.Id) is not { Emblem: "✧", First.Look.Banner: "obsidian" })
                    throw new InvalidOperationException("Career cosmetic or emblem failed to persist.");
                using (var teamRuntime = new NativeCasinoRuntime(manager.ActiveDirectory, manager.PendingPresentation, strictProfile: true))
                {
                    teamRuntime.Profile.Coins = 317;
                    teamRuntime.Persist();
                }
                manager.ConfirmLoaded();
                string firstCareer = manager.ActiveDirectory;
                manager.Select(new(duo.Id, presentation, Second: true));
                if (!manager.NeedsInitialization || manager.TeamDirectory != firstCareer || manager.ActiveDirectory == firstCareer)
                    throw new InvalidOperationException("Seat two reused the first career.");
                manager.RevertSelection();
                if (manager.ActiveDirectory != firstCareer || manager.NeedsInitialization)
                    throw new InvalidOperationException("Failed seat change did not restore the initialized career.");
                using (var firstRuntime = new NativeCasinoRuntime(firstCareer, strictProfile: true, requireExistingProfile: true))
                using (var secondRuntime = manager.SwitchCareer(firstRuntime, new(duo.Id, presentation, Second: true), out var secondTeam))
                {
                    if (secondRuntime.Profile.Coins != 0 || secondRuntime.Bankroll != 1000m
                        || secondRuntime.Profile.DisplayName != "Sam" || secondTeam?.First.Coins != 317)
                        throw new InvalidOperationException("Second career inherited the first player's balance.");
                    firstRuntime.Dispose(); // The shell releases the old writer after committing the change.
                    secondRuntime.Profile.Coins = 88;
                    using var resumedFirst = manager.SwitchCareer(secondRuntime, new(duo.Id, presentation, Second: false), out var projected);
                    if (manager.NeedsInitialization || projected is not
                        { First.Coins: 317, Second.Coins: 88, Second.Look.Name: "Sam" }
                        || resumedFirst.Profile.Coins != 317 || manager.ActiveDirectory != firstCareer)
                        throw new InvalidOperationException("Switching careers mixed player data.");
                    using var solo = manager.SwitchCareer(resumedFirst, new(fresh.Id, presentation), out var soloTeam);
                    if (soloTeam is not null || !solo.DeveloperProfile || solo.Profile.Coins != 0)
                        throw new InvalidOperationException("Team state leaked into the solo career.");
                    var invalid = manager.Create("Unavailable");
                    string badPath = Path.Combine(manager.TargetDirectory(new(invalid.Id, presentation)), "profile.json");
                    File.WriteAllText(badPath, "{invalid");
                    if (manager.ReadOverview(invalid) is not null || File.ReadAllText(badPath) != "{invalid")
                        throw new InvalidOperationException("Invalid overview fabricated stats or changed a damaged save.");
                    try
                    {
                        using var unexpected = manager.SwitchCareer(solo, new(invalid.Id, presentation), out _);
                        throw new InvalidOperationException("Damaged target was accepted.");
                    }
                    catch (JsonException) { }
                    if (manager.Active.Id != fresh.Id || !solo.CanSwitchProfile || File.ReadAllText(badPath) != "{invalid")
                        throw new InvalidOperationException("Failed switch did not preserve the active career.");
                    solo.Persist();
                }
                if (manager.ReadPartnership(duo)?.Second.Look.Name != "Sam" || !manager.Active.Developer)
                    throw new InvalidOperationException("Partnership was lost across profile switching.");
                manager.Select(new(fresh.Id, presentation, false));
                manager.RevertSelection();
                if (!manager.Active.Developer) throw new InvalidOperationException("Failed switch did not restore developer state.");
                manager.Select(new(NativeProfileManager.MainId, presentation));
                manager.ConfirmLoaded();
                if (manager.Active.Developer || manager.ActiveDirectory != original
                    || !File.ReadAllBytes(Path.Combine(original, "profile.json")).SequenceEqual(originalProfile)
                    || !File.ReadAllBytes(Path.Combine(original, "player-state.json")).SequenceEqual(originalPreferences))
                    throw new InvalidOperationException("Profile switching changed the original files.");
                // Both initialized files must exist; missing mirrors are not fresh defaults.
                var missing = manager.Create("Missing save");
                manager.Select(new(missing.Id, presentation));
                manager.ConfirmLoaded();
                if (manager.ReadOverview(manager.Active) is not null)
                    throw new InvalidOperationException("Missing initialized save was shown as a fresh career.");
                manager.Select(new(NativeProfileManager.MainId, presentation));
                manager.ConfirmLoaded();
                if (!File.ReadAllBytes(Path.Combine(original, "profile.json")).SequenceEqual(originalProfile)
                    || !File.ReadAllBytes(Path.Combine(original, "player-state.json")).SequenceEqual(originalPreferences))
                    throw new InvalidOperationException("Reading profile overviews changed original saves.");
            }
            using (var reopened = new NativeProfileManager(registry, original))
            {
                if (reopened.Active.Id != NativeProfileManager.MainId
                    || !reopened.Profiles.Single(p => p.Id == freshId).Developer
                    || reopened.Profiles.Single(p => p.Id == freshId).Name != "Sandbox")
                    throw new InvalidOperationException("Profile registry was not durable.");
            }
            if (DeveloperProfileAccess.Verify(null) || DeveloperProfileAccess.Verify("invalid"))
                throw new InvalidOperationException("Developer gate accepted malformed input.");
            Console.WriteLine("PASS: profile isolation, fresh defaults, durable developer flag, and failed-load protection.");

            AppPreferences saved = PlayerStateStore.Load(directory);
            if (saved.Bankroll < 0 || !File.Exists(Path.Combine(directory, "profile.json")))
                throw new InvalidOperationException("Isolated native-shell checkpoint was not stored.");
            string english = NativeMergeText.Translate("Merge.Title", UiLanguagePreference.English);
            string german = NativeMergeText.Translate("Merge.Eyebrow", UiLanguagePreference.German);
            if (english != "Midnight Merge" || !german.Contains("RESTAURIERUNG", StringComparison.Ordinal))
                throw new InvalidOperationException("Original English/German Merge resources were not loaded.");

            Console.WriteLine("PASS: WPF-free WinForms host; Blackjack, Reels, Indian Ruby, Neon Vault, "
                + "Nine Lives, Merge and Dice; original C# commands, replay protection and isolated saves.");
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("FAIL native shell smoke: " + ex);
            return 1;
        }
        finally
        {
            try { Directory.Delete(directory, recursive: true); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }
}
