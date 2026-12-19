using System.Drawing;
using System.Diagnostics;
using System.Text.Json;
using BlackjackCasino.HostShared;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Update;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private static Button MakeButton(string label, Action click)
    {
        var button = new Button
        {
            Text = label, AutoSize = true, MinimumSize = new Size(128, 35),
            BackColor = Color.FromArgb(25, 61, 51),
            ForeColor = Color.WhiteSmoke,
            FlatStyle = FlatStyle.Flat,
            Margin = new Padding(3, 0, 8, 0),
            TabStop = true,
        };
        button.FlatAppearance.BorderColor = Color.FromArgb(113, 143, 116);
        button.Click += (_, _) => click();
        return button;
    }

    private void ShowHome()
    {
        EndFreePlay();
        activeMode = null;
        DisposeBrowser();
        content.Controls.Clear();
        var page = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            BackColor = Color.FromArgb(7, 23, 20),
            Padding = new Padding(35),
            RowCount = 4, ColumnCount = 1,
        };
        page.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        page.RowStyles.Add(new RowStyle(SizeType.Absolute, 100));
        page.RowStyles.Add(new RowStyle(SizeType.Absolute, 110));
        page.RowStyles.Add(new RowStyle(SizeType.Absolute, 65));
        page.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        page.Controls.Add(new Label
        {
            Dock = DockStyle.Fill, Text = "THE MIDNIGHT CLUB",
            Font = new Font("Georgia", 34, FontStyle.Bold),
            ForeColor = Color.FromArgb(235, 204, 151),
            TextAlign = ContentAlignment.MiddleCenter,
        }, 0, 0);
        page.Controls.Add(new Label
        {
            Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
            ForeColor = Color.FromArgb(190, 218, 201),
            Font = new Font("Segoe UI", 13),
            Text = IsCooperative ? "Local Co-op · Spielerprofile / Player profiles" : managedRelease
                ? "Die Casino-Lobby konnte nicht geladen werden.\n"
                    + "Du kannst die Spiele über diese Notfallnavigation öffnen.\n"
                    + "Dein NativeShell-Spielstand bleibt erhalten."
                : "WPF-freier Windows-Host mit echten React-Oberflächen und C#-Spielregeln.\n"
                    + "Die reguläre React-Lobby ist vorübergehend nicht verfügbar.",
        }, 0, 1);
        var actions = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.LeftToRight,
            WrapContents = false, AutoSize = false,
        };
        if (IsCooperative)
            actions.Controls.Add(MakeButton("PLAYER PROFILES", OpenPlayerProfiles));
        else
        {
            actions.Controls.Add(MakeButton("BLACKJACK SPIELEN", () => _ = OpenModeAsync("blackjack")));
            actions.Controls.Add(MakeButton("ROULETTE", () => _ = OpenModeAsync("roulette")));
            actions.Controls.Add(MakeButton("TEXAS HOLD'EM", () => _ = OpenModeAsync("texas-holdem")));
            actions.Controls.Add(MakeButton("MIDNIGHT REELS", () => _ = OpenModeAsync("reels")));
            actions.Controls.Add(MakeButton("NEON VAULT", () => _ = OpenModeAsync("neon-vault")));
            actions.Controls.Add(MakeButton("NINE LIVES", () => _ = OpenModeAsync("nine-lives")));
            actions.Controls.Add(MakeButton("MIDNIGHT MERGE", () => _ = OpenModeAsync("midnight-merge")));
            actions.Controls.Add(MakeButton("FIVEFOLD DICE", () => _ = OpenModeAsync("midnight-dice")));
            actions.Controls.Add(MakeButton("THE HOLLOW MANOR", () => _ = OpenModeAsync("midnight-manor")));
            actions.Controls.Add(MakeButton("CASINO EMPIRE", () => _ = OpenModeAsync("casino-empire")));
            actions.Controls.Add(MakeButton("EMPIRE · SEPARATES FENSTER", OpenDetachedEmpire));
            actions.Controls.Add(MakeButton("CHILL LOUNGE", () => _ = OpenModeAsync("chill-lounge")));
        }

        page.Controls.Add(actions, 0, 2);
        page.Controls.Add(new Label
        {
            Dock = DockStyle.Fill, ForeColor = Color.FromArgb(150, 172, 166),
            Text = IsCooperative ? "" : managedRelease
                ? "Notfallansicht: Spiele und Guthaben werden weiterhin im "
                    + "NativeShell-Profil gespeichert. Du kannst das Fenster schließen "
                    + "und über den normalen Programmstart neu öffnen."
                : "Sicherer Testmodus: Spielstände liegen ausschließlich im isolierten "
                    + "NativeShell-Profil; deine ursprünglichen WPF-Daten bleiben erhalten.",
            TextAlign = ContentAlignment.TopCenter,
            Font = new Font("Segoe UI", 10),
        }, 0, 3);
        content.Controls.Add(page);
        status.Text = IsCooperative ? "Local Co-op" : "Lobby · Spielgeld: " + runtime.Bankroll.ToString("N2");
        StartLobby();
    }

    private void StartLobby()
    {
        hostAudio.Update(null, runtime.Preferences);
        recordsPage = null;
        shopOpen = false;
        scratchcardsOpen = false;
        updatesOpen = false;
        if (lobbyShown && !lobbyBrowserDisabled) _ = OpenLobbyAsync();
    }

    private void ReturnToHome()
    {
        if (closing || routeSwitchPending) return;
        if (activeMode == "blackjack" && GameRuntime.HandInProgress)
        {
            status.Text = "Finish the Blackjack hand before returning to the lobby.";
            return;
        }
        _ = ReturnToHomeWithTransitionAsync();
    }

    private async Task ReturnToHomeWithTransitionAsync()
    {
        routeSwitchPending = true;
        await routeTransition.CoverAsync(null, !runtime.Preferences.AnimationsEnabled);
        if (!closing) ReturnToHomeNow();
    }

    private void ReturnToHomeNow()
    {
        if (activeMode == "blackjack" && GameRuntime.HandInProgress)
        {
            status.Text = "Finish the Blackjack hand before returning to the lobby.";
            return;
        }
        if (activeMode == "reels") runtime.CloseReels();
        if (activeMode == "indian-ruby") runtime.CloseIndianRuby();
        if (activeMode == "neon-vault") runtime.CloseNeonVault();
        if (activeMode == "nine-lives") runtime.CloseNineLives();
        if (activeMode == "midnight-merge")
        {
            runtime.CloseMerge();
            mergeEpoch = null;
        }
        if (activeMode == "midnight-dice")
        {
            GameRuntime.CloseDice();
            diceEpoch = null;
        }
        if (activeMode == "midnight-manor")
            runtime.CloseManor();
        if (activeMode == "chill-lounge")
        {
            loungeRefresh.Stop();
            loungeTowerRefresh.Stop();
            loungeBoard?.Close();
            loungeBoard = null;
            GameRuntime.CloseLounge();
        }
        if (activeMode == "casino-empire")
        {
            empireRefresh.Stop();
            runtime.CloseEmpire();
            empireEpoch = null;
        }
        ShowHome();
    }

    private void OpenDetachedEmpire()
    {
        if (switchingProfile || AwaitingTeam) return;
        if (closing || runtime.ManorRequiresRestart || runtime.RouletteRequiresRestart
            || runtime.LoungeRequiresRestart) return;
        if (detachedEmpire is { IsDisposed: false })
        {
            detachedEmpire.Activate();
            return;
        }
        if (GameRuntime.HandInProgress)
        {
            status.Text = "Finish the current Blackjack hand first.";
            return;
        }
        try
        {
            runtime.OpenEmpire();
            var window = new NativeEmpireDetachedForm(
                runtime, environment.Value, frontendFolder, RefreshLobbySnapshot)
            {
                Owner = this,
            };
            detachedEmpire = window;
            window.FormClosed += (_, _) =>
            {
                if (ReferenceEquals(detachedEmpire, window)) detachedEmpire = null;
                RefreshLobbySnapshot();
            };
            window.Show(this);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidDataException or InvalidOperationException)
        {
            status.Text = "Casino Empire could not open: " + ex.Message;
        }
    }

    private Task ConfigureWebViewAsync(CoreWebView2 core)
    {
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.IsWebMessageEnabled = true;
        // WebView2 owns keyboard focus, so normal WinForms KeyDown does
        // not see F11. Forward the shortcut from each bundled React page.
        return core.AddScriptToExecuteOnDocumentCreatedAsync(
            "window.addEventListener('keydown',function(e){"
            + "if(e.key==='F11'&&!e.repeat){e.preventDefault();"
            + "e.stopImmediatePropagation();"
            + "window.chrome.webview.postMessage({type:'host.fullscreen.toggle'});"
            + "}"
            + (ResolutionToolsEnabled ? "else if(e.key==='F8'&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();window.chrome.webview.postMessage({type:'host.resolution.menu'});}" : "")
            + "},true);");
    }

    private async Task OpenLobbyAsync()
    {
        if (closing || lobbyBrowserDisabled || activeMode is not null
            || !File.Exists(Path.Combine(frontendFolder, "lobby.html"))) return;

        // Cover before destroying the old child HWND. A persistent owned
        // native window bridges both WebView2 generations without dark frames.
        if (!routeSwitchPending)
        {
            routeSwitchPending = true;
            await routeTransition.CoverAsync(null, !runtime.Preferences.AnimationsEnabled,
                instant: browser is null);
            if (closing || activeMode is not null) return;
        }
        DisposeBrowser();
        var web = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(7, 27, 24),
        };
        browser = web;
        content.Controls.Clear();
        content.Controls.Add(web);
        listening = ready = browserFailed = false;
        browserStartupPhase = "initializing lobby WebView2";
        status.Text = "Loading native React casino lobby…";
        initializationWatchdog.Start();
        try
        {
            CoreWebView2Environment env = await environment.Value;
            if (closing || browser != web || activeMode is not null) return;
            await web.EnsureCoreWebView2Async(env);
            if (closing || browser != web || activeMode is not null) return;
            browserStartupPhase = "configuring lobby WebView2";
            CoreWebView2 core = web.CoreWebView2
                ?? throw new InvalidOperationException("Lobby WebView2 initialization failed.");
            if (IsCooperative)
                await core.AddScriptToExecuteOnDocumentCreatedAsync("window.__midnightCoop = true;");
            await ConfigureWebViewAsync(core);
            if (closing || browser != web || activeMode is not null) return;
            core.SetVirtualHostNameToFolderMapping(
                VirtualHost, frontendFolder, CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (_, args) =>
            {
                if (!IsTrusted(null, args.Uri)) args.Cancel = true;
            };
            core.NewWindowRequested += OpenValleyAssetWindow;
            core.PermissionRequested += (_, args) => args.State = CoreWebView2PermissionState.Deny;
            core.NavigationCompleted += (_, args) =>
            {
                if (browser == web && !args.IsSuccess) ScheduleFailure("React lobby navigation failed.");
            };
            core.ProcessFailed += (_, _) => { if (browser == web) ScheduleFailure("React lobby browser failed."); };
            core.WebMessageReceived += (sender, args) => { if (browser == web) OnMessage(sender, args); };
            initializationWatchdog.Stop();
            browserStartupPhase = "awaiting lobby React UI-ready";
            watchdog.Start();
            await ApplyResolutionPreviewAsync(web);
            if (closing || browser != web) return;
            web.Source = new Uri("https://" + VirtualHost + "/lobby.html");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidOperationException or System.Runtime.InteropServices.COMException)
        {
            if (!closing && browser == web)
                FailBrowser("React lobby initialization failed: " + ex.Message);
        }
    }

    private void RefreshLobbySnapshot()
    {
        if (IsCooperative)
        {
            if (listening && activeMode is null && !closing && !browserFailed) PostPartnership();
            if (AwaitingTeam) return;
        }
        if (!closing && !browserFailed && activeMode is null
            && listening && browser?.CoreWebView2 is not null)
            Post("lobby.snapshot", runtime.LobbySnapshot(
                showStartupNews: !startupNewsAcknowledged));
    }

    private async Task OpenModeAsync(string mode)
    {
        if (closing || switchingProfile || AwaitingTeam || !NativeRouteCatalog.IsWebRoute(mode)) return;
        if (mode == "casino-empire" && detachedEmpire is { IsDisposed: false })
        {
            detachedEmpire.Activate();
            return;
        }
        if (runtime.ManorRequiresRestart || runtime.LoungeRequiresRestart || runtime.RouletteRequiresRestart)
        {
            status.Text = "Manor journal recovery requires an application restart.";
            return;
        }
        if (mode != "blackjack" && GameRuntime.HandInProgress)
        {
            status.Text = "Finish the Blackjack hand first.";
            return;
        }
        if (routeSwitchPending) return;
        routeSwitchPending = true;
        await routeTransition.CoverAsync(mode, !runtime.Preferences.AnimationsEnabled);
        if (closing) return;
        if (activeMode == "reels" && mode != "reels") runtime.CloseReels();
        if (activeMode == "indian-ruby" && mode != "indian-ruby") runtime.CloseIndianRuby();
        if (activeMode == "neon-vault" && mode != "neon-vault") runtime.CloseNeonVault();
        if (activeMode == "nine-lives" && mode != "nine-lives") runtime.CloseNineLives();
        if (activeMode == "midnight-merge" && mode != "midnight-merge")
        {
            runtime.CloseMerge();
            mergeEpoch = null;
        }
        if (activeMode == "midnight-dice" && mode != "midnight-dice")
        {
            GameRuntime.CloseDice();
            diceEpoch = null;
        }
        if (activeMode == "midnight-manor" && mode != "midnight-manor")
            runtime.CloseManor();
        if (activeMode == "chill-lounge" && mode != "chill-lounge")
        {
            loungeRefresh.Stop();
            loungeTowerRefresh.Stop();
            loungeBoard?.Close();
            loungeBoard = null;
            GameRuntime.CloseLounge();
        }
        if (activeMode == "casino-empire" && mode != "casino-empire")
        {
            empireRefresh.Stop();
            runtime.CloseEmpire();
            empireEpoch = null;
        }
        if (mode == "reels") runtime.OpenReels();
        if (mode == "indian-ruby") runtime.OpenIndianRuby();
        if (mode == "frankenstein") runtime.OpenLab();
        if (mode == "neon-vault") runtime.OpenNeonVault();
        if (mode == "nine-lives") runtime.OpenNineLives();
        if (mode == "midnight-merge") runtime.OpenMerge();
        if (mode == "midnight-dice")
        {
            NativeHostAudio.PrewarmDiceCues();
            GameRuntime.OpenDice();
        }
        if (mode == "casino-empire") runtime.OpenEmpire();
        if (mode == "chill-lounge")
        {
            GameRuntime.OpenLounge();
            if (practice?.Pair?.LoungeGame is { } gameId) GameRuntime.OpenLoungeGame(gameId);
        }
        if (mode == "midnight-manor")
        {
            try
            {
                runtime.OpenManor();
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
                or InvalidDataException or JsonException or InvalidOperationException)
            {
                ShowRecovery(mode, "Manor checkpoint unavailable: " + ex.Message,
                    assetsAvailable: false);
                return;
            }
        }
        DisposeBrowser();
        activeMode = mode;
        hostAudio.Update(activeMode, GameRuntime.Preferences);
        listening = ready = browserFailed = false;
        browserStartupPhase = "initializing " + mode + " WebView2";
        blackjackEpoch = mode == "blackjack" ? new BlackjackModernSession() : null;
        reelsEpoch = mode == "reels" ? new ModernReelsSession() : null;
        rubyEpoch = mode == "indian-ruby" ? new ModernIndianRubySession() : null;
        labEpoch = mode == "frankenstein" ? new LabSession() : null;
        neonEpoch = mode == "neon-vault" ? new ModernNeonVaultSession() : null;
        nineEpoch = mode == "nine-lives" ? new ModernNineLivesSession() : null;
        // Keep Merge's request receipts when only the WebView process restarts.
        mergeEpoch = mode == "midnight-merge" ? mergeEpoch ?? new ModernMergeSession() : null;
        diceEpoch = mode == "midnight-dice" ? diceEpoch ?? new ModernDiceSession() : null;
        empireEpoch = mode == "casino-empire" ? empireEpoch ?? new EmpireModernSession() : null;

        content.Controls.Clear();
        string document = PageFor(mode);
        if (!File.Exists(Path.Combine(frontendFolder, document)))
        {
            ShowRecovery(mode, "The packaged React game files are missing.", assetsAvailable: false);
            return;
        }

        var web = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(7, 27, 24),
        };
        browser = web;
        content.Controls.Add(web);
        status.Text = "Loading " + mode + "…";
        initializationWatchdog.Start();
        try
        {
            CoreWebView2Environment env = await environment.Value;
            if (closing || browser != web) return;
            await web.EnsureCoreWebView2Async(env);
            if (closing || browser != web) return;
            browserStartupPhase = "configuring " + mode + " WebView2";
            CoreWebView2 core = web.CoreWebView2
                ?? throw new InvalidOperationException("WebView2 core was not initialized.");
            await ConfigureWebViewAsync(core);
            if (closing || browser != web) return;
            core.SetVirtualHostNameToFolderMapping(
                VirtualHost, frontendFolder, CoreWebView2HostResourceAccessKind.DenyCors);

            core.NavigationStarting += (_, args) =>
            {
                if (!IsTrusted(activeMode, args.Uri)) args.Cancel = true;
            };
            core.NewWindowRequested += (_, args) => args.Handled = true;
            core.PermissionRequested += (_, args) => args.State = CoreWebView2PermissionState.Deny;
            core.NavigationCompleted += (_, args) =>
            {
                if (browser == web && !args.IsSuccess) ScheduleFailure("Browser navigation failed.");
            };
            core.ProcessFailed += (_, _) => { if (browser == web) ScheduleFailure("WebView2 process exited unexpectedly."); };
            core.WebMessageReceived += (sender, args) => { if (browser == web) OnMessage(sender, args); };
            initializationWatchdog.Stop();
            browserStartupPhase = "awaiting " + mode + " React UI-ready";
            watchdog.Start();
            await ApplyResolutionPreviewAsync(web);
            if (closing || browser != web) return;
            web.Source = new Uri("https://" + VirtualHost + "/" + document);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidOperationException or System.Runtime.InteropServices.COMException)
        {
            if (!closing) FailBrowser("WebView2 initialization failed: " + ex.Message);
        }
    }

    private void RevealRouteWhenReady()
    {
        if (!routeSwitchPending) return;
        routeSwitchPending = false;
        routeTransition.RevealAfterReady();
    }

    private static string PageFor(string mode) => NativeRouteCatalog.WebPageFor(mode);

    private static bool IsTrusted(string? mode, string? source) => mode switch
    {
        null => string.Equals(source, "https://" + VirtualHost + "/lobby.html", StringComparison.Ordinal),
        "blackjack" => BlackjackModernProtocol.Trusted(source),
        "roulette" => string.Equals(source, "https://" + VirtualHost + "/roulette.html", StringComparison.Ordinal),
        "texas-holdem" => string.Equals(source, "https://" + VirtualHost + "/poker.html", StringComparison.Ordinal),
        "casino-empire" => EmpireModernProtocol.Trusted(source),
        "chill-lounge" => string.Equals(source, "https://" + VirtualHost + "/lounge.html", StringComparison.Ordinal),
        "reels" => ModernReelsProtocol.Trusted(source),
        "indian-ruby" => ModernIndianRubyProtocol.Trusted(source),
        "frankenstein" => LabProtocol.Trusted(source),
        "neon-vault" => ModernNeonVaultProtocol.Trusted(source),
        "nine-lives" => ModernNineLivesProtocol.Trusted(source),
        "midnight-merge" => ModernMergeProtocol.Trusted(source),
        "midnight-dice" => ModernDiceProtocol.Trusted(source),
        "midnight-manor" => ManorPreviewProtocol.IsTrustedSource(source),
        _ => false,
    };

}
