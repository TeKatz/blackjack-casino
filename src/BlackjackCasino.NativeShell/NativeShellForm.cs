using System.Drawing;
using System.Diagnostics;
using System.Text.Json;
using BlackjackCasino.HostShared;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Update;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace BlackjackCasino.NativeShell;

/// <summary>
/// Genuine Windows Forms shell. The local React game pages remain the only
/// gameplay UI; this host has no WPF control, XAML resource or WPF dispatcher.
/// The native player profile is stored separately from the older legacy root.
/// </summary>
internal sealed partial class NativeShellForm : Form
{
    private const string VirtualHost = "midnight-manor.local";
    private static readonly JsonSerializerOptions MessageJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    private NativeCasinoRuntime runtime;
    private readonly FullscreenKeyFilter fullscreenKeyFilter;
    private sealed class FullscreenKeyFilter : IMessageFilter
    {
        private readonly NativeShellForm host;
        internal FullscreenKeyFilter(NativeShellForm host) => this.host = host;
        public bool PreFilterMessage(ref Message message)
        {
            // WM_KEYDOWN for WebView2's child HWND is handled before native
            // accelerators consume the key. Only affect our own focused form.
            if (message.Msg != 0x0100 || !host.ContainsFocus || host.closing) return false;
            if (message.WParam == (IntPtr)(int)Keys.F8 && host.ResolutionToolsEnabled)
            {
                if ((message.LParam.ToInt64() & (1L << 30)) == 0) host.ShowResolutionMenu();
                return true;
            }
            if (message.WParam != (IntPtr)(int)Keys.F11) return false;
            host.ToggleNativeFullscreen();
            return true;
        }
    }
    private readonly bool managedRelease;
    private NativeLobbyController lobbyController;
    private readonly NativeHostAudio hostAudio = new();
    private string? recordsPage;
    private bool shopOpen, scratchcardsOpen, updatesOpen;
    private UpdateChannel NativeInstallChannel
    {
        get
        {
            string? productVersion = FileVersionInfo.GetVersionInfo(Application.ExecutablePath).ProductVersion;
            return SemanticVersion.TryParse(productVersion ?? "", out SemanticVersion parsed)
                ? NativeReleaseChannelPolicy.InstalledChannel(parsed)
                : UpdateChannel.Development;
        }
    }
    private readonly CasinoUpdateService updateService = new();
    private readonly CancellationTokenSource updateCancellation = new();
    private bool checkingUpdates, availableUpdates;
    private UpdateManifest? pendingUpdate;
    private string updateStatus = "This isolated test candidate cannot install updates. You can check the published release status.";
    private readonly Panel content = new() { Dock = DockStyle.Fill };
    private readonly NativeRouteTransitionOverlay routeTransition;
    // Prevent stale WebView2 events and double-clicks from interleaving route changes.
    private bool routeSwitchPending;
    private readonly Label status = new()
    {
        Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft,
        Padding = new Padding(14, 0, 0, 0),
        ForeColor = Color.FromArgb(225, 210, 174),
        BackColor = Color.FromArgb(14, 32, 29),
    };
    // Cold WebView2 environment/controller initialization and React document
    // readiness are distinct phases. Never charge a cold browser startup against
    // the UI's acknowledgement deadline.
    internal const int BrowserInitializationTimeoutMs = 60000;
    internal const int BrowserUiReadyTimeoutMs = 25000;
    private readonly System.Windows.Forms.Timer initializationWatchdog =
        new() { Interval = BrowserInitializationTimeoutMs };
    private readonly System.Windows.Forms.Timer watchdog =
        new() { Interval = BrowserUiReadyTimeoutMs };
    private string browserStartupPhase = "idle";
    internal string BrowserStartupDiagnostic =>
        $"phase={browserStartupPhase}; ready={ready}; listening={listening}; " +
        $"browserCore={browser?.CoreWebView2 is not null}; disabled={lobbyBrowserDisabled}; " +
        $"failed={browserFailed}; mode={activeMode ?? "lobby"}";
    private Lazy<Task<CoreWebView2Environment>> environment;
    private WebView2? browser;
    private BlackjackModernSession? blackjackEpoch;
    private ModernReelsSession? reelsEpoch;
    private ModernIndianRubySession? rubyEpoch;
    private LabSession? labEpoch;
    private ModernNeonVaultSession? neonEpoch;
    private ModernNineLivesSession? nineEpoch;
    private ModernMergeSession? mergeEpoch;
    private ModernDiceSession? diceEpoch;
    private bool diceAiScheduling;
    private Guid? reelsCompletedAudio, neonCompletedAudio, nineCompletedAudio;
    private Guid? reelsStopSpin, neonStopSpin, nineStopSpin;
    private readonly HashSet<int> reelsStoppedAudio = new();
    private readonly HashSet<int> neonStoppedAudio = new();
    private readonly HashSet<int> nineStoppedAudio = new();
    private bool manorProcessing;
    private string? activeMode;
    private bool listening, ready, browserFailed, closing;
    private bool lobbyShown, lobbyBrowserDisabled;
    // Process lifetime only: a newly-created lobby WebView must not reopen News
    // after visiting a game. Never persist this flag in the player's profile.
    private bool startupNewsAcknowledged;
    private EmpireModernSession? empireEpoch;
    private NativeLoungeCaseBoardForm? loungeBoard;
    private NativeEmpireDetachedForm? detachedEmpire;
    private readonly System.Windows.Forms.Timer loungeRefresh = new() { Interval = 1000 };
    private readonly System.Windows.Forms.Timer loungeTowerRefresh = new() { Interval = 100 };
    private readonly System.Windows.Forms.Timer empireRefresh = new() { Interval = 2000 };
    private readonly System.Windows.Forms.Timer lobbyEmpireRefresh = new() { Interval = 1000 };
    private string? lastLobbyEmpireCredits;
    private DateTimeOffset empireLastPersist = DateTimeOffset.UtcNow;
    private readonly string frontendFolder = Path.Combine(AppContext.BaseDirectory, "ModernFrontend");

    private readonly bool unattendedSmoke;
    private readonly NativeProfileManager? profileManager;
    private static Lazy<Task<CoreWebView2Environment>> BrowserEnvironment(string directory) =>
        new(() => CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(directory, "WebView2")));

    internal NativeShellForm(string? profileDirectory = null, bool migrationCandidate = false,
        bool managedRelease = false, bool unattendedSmoke = false, NativeProfileManager? profileManager = null)
    {
        this.managedRelease = managedRelease;
        this.unattendedSmoke = unattendedSmoke;
        this.profileManager = profileManager;
        fullscreenKeyFilter = new FullscreenKeyFilter(this);
        Application.AddMessageFilter(fullscreenKeyFilter);
        string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        profileDirectory ??= HostPreviewStorage.DefaultDirectory(localAppData);
        profileDirectory = HostPreviewStorage.RequireIsolatedDirectory(profileDirectory, localAppData);
        runtime = new NativeCasinoRuntime(profileDirectory, profileManager?.PendingPresentation, strictProfile: profileManager is not null,
            requireExistingProfile: profileManager?.NeedsInitialization == false);
        if (IsCooperative) LoadPartnership();
        runtime.DeveloperProfile = unattendedSmoke || profileManager?.Active.Developer == true;
        if (profileManager is not null && (profileManager.PendingPresentation is not null || profileManager.NeedsInitialization)) runtime.Persist();
        lobbyController = new NativeLobbyController(runtime);
        environment = BrowserEnvironment(profileDirectory);

        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Text = managedRelease
            ? "The Midnight Club"
            : migrationCandidate
                ? "The Midnight Club — Isolated Host Migration Candidate"
                : "The Midnight Club — Isolated NativeShell diagnostics";
        if (managedRelease)
            updateStatus = "NativeShell active. Verified updates are available through the bundled updater.";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(940, 640);
        ClientSize = new Size(1360, 860);
        if (profileManager?.PendingPresentation is { } presentation)
        {
            ClientSize = new Size((int)Math.Clamp(presentation.Width, 940, 3840), (int)Math.Clamp(presentation.Height, 640, 2160));
            if (presentation.Fullscreen) FormBorderStyle = FormBorderStyle.None;
            if (presentation.Maximized || presentation.Fullscreen) WindowState = FormWindowState.Maximized;
        }
        BackColor = Color.FromArgb(7, 23, 20);
        ForeColor = Color.WhiteSmoke;
        KeyPreview = true;

        // Both production and isolated diagnostic windows use the actual React
        // casino layout. The former navigation strip and preview footer were
        // temporary migration scaffolding and must not be reinstated.
        Controls.Add(content);
        InitializeResolutionPreview();
        CasinoWinCursor.Install(this);
        routeTransition = new NativeRouteTransitionOverlay(this, content);
        loungeRefresh.Tick += (_, _) =>
        {
            if (closing || activeMode != "chill-lounge" || !ready) return;
            GameRuntime.TickLounge();
            RefreshGameSnapshot();
        };
        loungeTowerRefresh.Tick += (_, _) =>
        {
            if (closing || activeMode != "chill-lounge" || !ready) return;
            if (GameRuntime.TickLoungeTower()) RefreshGameSnapshot();
        };
        empireRefresh.Tick += (_, _) =>
        {
            if (closing || activeMode != "casino-empire" || !ready) return;
            runtime.TickEmpire();
            RefreshGameSnapshot();
            if (DateTimeOffset.UtcNow - empireLastPersist >= TimeSpan.FromSeconds(30))
            {
                runtime.Persist();
                empireLastPersist = DateTimeOffset.UtcNow;
            }
        };
        // The lobby stays mounted while a detached Empire window is active.
        // Accrue on the authoritative runtime and send only changed display text.
        lobbyEmpireRefresh.Tick += (_, _) =>
        {
            if (closing || activeMode is not null || switchingProfile || !ready || !runtime.EmpireStarted) return;
            runtime.TickEmpire();
            if (runtime.Preferences.ShowEmpireBalance)
            {
                string credits = NativeLobbySnapshot.EmpireCreditsLabel(runtime);
                if (!string.Equals(credits, lastLobbyEmpireCredits, StringComparison.Ordinal))
                {
                    lastLobbyEmpireCredits = credits;
                    Post("lobby.empire-credits", new { Credits = credits });
                }
            }
            // Detached Empire already checkpoints the shared state.
            if (detachedEmpire is not { IsDisposed: false }
                && DateTimeOffset.UtcNow - empireLastPersist >= TimeSpan.FromSeconds(30))
            {
                runtime.Persist();
                empireLastPersist = DateTimeOffset.UtcNow;
            }
        };
        initializationWatchdog.Tick += (_, _) =>
        {
            initializationWatchdog.Stop();
            if (!ready && !closing)
                FailBrowser("WebView2 initialization exceeded its cold-start deadline.");
        };
        watchdog.Tick += (_, _) =>
        {
            watchdog.Stop();
            if (!ready && !closing)
                FailBrowser("The React page did not acknowledge UI readiness after navigation.");
        };
        KeyDown += (_, e) =>
        {
            if (e.KeyCode != Keys.F11) return;
            ToggleNativeFullscreen();
            e.Handled = e.SuppressKeyPress = true;
        };
        ShowHome();
        Shown += (_, _) =>
        {
            lobbyShown = true;
            if (activeMode is null && !lobbyBrowserDisabled)
                _ = OpenLobbyAsync();
        };
    }

    private void ToggleNativeFullscreen()
    {
        if (WindowState == FormWindowState.Maximized
            && FormBorderStyle == FormBorderStyle.None)
        {
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.Sizable;
        }
        else
        {
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Maximized;
        }
    }

    // Minimal internal acceptance interface; never used by React or game commands.
    internal bool DeveloperToolsForAcceptance => ResolutionToolsEnabled;
    internal void SetDeveloperProfileForAcceptance(bool enabled)
    {
        if (!unattendedSmoke) throw new InvalidOperationException("Acceptance-only profile flag.");
        runtime.DeveloperProfile = enabled;
        RefreshLobbySnapshot();
    }
    internal bool BrowserReady => ready && !browserFailed;
    internal bool TransitionVisible => routeTransition.Visible && routeTransition.Opacity > .1;
    internal bool TransitionOwnsPointerAt(Point screenPoint) =>
        routeTransition.OwnsPointerAt(screenPoint);
    internal string? BrowserMode => activeMode;
    internal CoreWebView2? BrowserCore => browser?.CoreWebView2;
    internal Task OpenForAcceptanceAsync(string mode) => OpenModeAsync(mode);
    // Acceptance checks require a synchronous return; normal users get a
    // composited fade before the old WebView HWND is detached.
    internal void ReturnForAcceptance() => ReturnToHomeNow();

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        Application.RemoveMessageFilter(fullscreenKeyFilter);
        base.OnFormClosed(e);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (GameRuntime.HandInProgress && e.CloseReason == CloseReason.UserClosing)
        {
            DialogResult answer = System.Windows.Forms.MessageBox.Show(
                this, "A Blackjack hand is still in progress. Exit the casino anyway?",
                "Current hand", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
            if (answer != DialogResult.Yes) { e.Cancel = true; return; }
        }
        closing = true;
        CloseValleyAssetWindow();
        DisposeResolutionPreview();
        lobbyEmpireRefresh.Stop();
        empireRefresh.Stop();
        loungeRefresh.Stop();
        loungeTowerRefresh.Stop();
        loungeBoard?.Close();
        loungeBoard = null;
        detachedEmpire?.Close();
        detachedEmpire = null;
        routeTransition.Dispose();
        DisposeBrowser();
        updateCancellation.Cancel();
        updateService.Dispose();
        updateCancellation.Dispose();
        EndFreePlay();
        runtime.Dispose();
        hostAudio.Dispose();
        CasinoAudio.Shutdown();
        empireRefresh.Dispose();
        lobbyEmpireRefresh.Dispose();
        loungeRefresh.Dispose();
        loungeTowerRefresh.Dispose();
        initializationWatchdog.Dispose();
        watchdog.Dispose();
        base.OnFormClosing(e);
    }
}
