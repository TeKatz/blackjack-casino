using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Core.MidnightMerge;
using BlackjackCasino.Core.Kniffel;
using BlackjackCasino.Core.Empire;
using BlackjackCasino.Core.Scratchcards;
using BlackjackCasino.NativeShell;

namespace BlackjackCasino.HostShared;

/// <summary>
/// Production C# game runtime, with exclusive profile writer lock and durable
/// receipts. The existing NativeShell profile folder remains separate from the
/// older legacy save root to protect users upgrading from WPF.
/// </summary>
internal sealed partial class NativeCasinoRuntime : IDisposable
{
    private readonly string directory;
    // Prevent two native processes from modifying the same candidate journal,
    // profile or browser database concurrently. The OS releases this handle
    // after a crash; the file itself may safely persist across sessions.
    private readonly FileStream writerLease;
    private readonly PlayerProgressionController progression;
    private readonly NativeRouletteJournal rouletteJournal;
    private readonly NativeScratchcardJournal scratchcardJournal;
    private bool scratchcardRequiresRestart;
    private readonly EmpireService empire;
    private readonly NativePlayerAggregateJournal loungeJournal;
    private NativeLoungeRuntime? lounge;
    private bool loungeRequiresRestart;
    private bool rouletteRequiresRestart;
    private readonly BlackjackTableController table;
    private SlotMachineSession? reelsMachine;
    private SlotSpinResult? reelsLastSpin;
    private ProgressionAward? reelsAward;
    private decimal reelsBet;
    private NeonVaultSession? neonMachine;
    private NeonVaultSpinResult? neonLastSpin;
    private ProgressionAward? neonAward;
    private decimal neonBet;
    private IndianRubySession? rubyMachine;
    private IndianRubySpinResult? rubyLastSpin;
    private ProgressionAward? rubyAward;
    private decimal rubyBet = 25m;
    private NineLivesSession? nineMachine;
    private NineLivesSpinResult? nineLastSpin;
    // Read-only, authoritative results for presentation-only audio. Never
    // settle a second spin from a WebView2 animation callback.
    internal SlotSpinResult? ReelsAudioResult => reelsLastSpin;
    internal NeonVaultSpinResult? NeonAudioResult => neonLastSpin;
    internal NineLivesSpinResult? NineAudioResult => nineLastSpin;
    private ProgressionAward? nineAward;
    private decimal nineBet;
    private MergeBoard? mergeBoard;
    private MergeActionResult? mergeLastAction;
    private string mergeFeedback = "Select a producer and restore the Midnight Club.";
    private long mergePlayerXp, mergeSeasonXp;
    private bool mergeProgressionSaveFailed;
    private KniffelGame? diceGame;
    private string diceNotice = "";
    private string diceReward = "";
    private readonly List<ModernDiceCelebration> diceCelebrations = [];
    private long diceEventCounter, diceRollToken;
    private int[] diceRollingIndices = [];
    private bool diceAdvancing;
    private ManorController? manorController;
    private ManorModernGameService? manorGame;
    private bool disposed;
    private string status = "Choose a game from the native shell.";

    internal AppPreferences Preferences { get; private set; }
    internal decimal Bankroll => table.Session.Bankroll;
    internal bool HandInProgress => table.Session.RoundInProgress;
    internal PlayerProfileState Profile => progression.Profile;
    internal string ProfileDirectory => directory;
    internal bool DeveloperProfile { get; set; }
    internal bool CanSwitchProfile => !disposed && !HandInProgress && !ManorRequiresRestart && !rouletteRequiresRestart && !loungeRequiresRestart && !scratchcardRequiresRestart;
    // Uses the same enum and property serialization as the native persisted profile.
    // This is a user-requested, read-only export, not a backup import or save mutation.
    internal string CreateProfileExport() => JsonSerializer.Serialize(Profile, ProfileJson);
    internal PlayerProgressionController Progression => progression;
    internal bool LoungeRequiresRestart => loungeRequiresRestart;
    internal void MarkLoungeRecoveryRequired() => loungeRequiresRestart = true;
    internal decimal EmpireCredits => empire.Started ? empire.Credits : 0m;
    internal bool EmpireStarted => empire.Started;
    internal string Status => status;

    internal NativeCasinoRuntime(string profileDirectory, ProfilePresentation? presentation = null, bool strictProfile = false, bool requireExistingProfile = false)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(profileDirectory);
        directory = HostPreviewStorage.RequireIsolatedDirectory(profileDirectory,
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));
        Directory.CreateDirectory(directory);
        try
        {
            writerLease = new FileStream(Path.Combine(directory, ".native-host-writer.lock"),
                FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
        }
        catch (IOException error)
        {
            throw new InvalidOperationException(
                "This NativeShell player profile is already in use. Close the other casino window first.",
                error);
        }
        try
        {
        // Recover any interrupted aggregate Manor journal BEFORE loading either
        // player preference or profile mirrors, exactly as the regular app does.
        new ManorPersistence(directory).Recover();
        loungeJournal = new NativePlayerAggregateJournal(directory);
        loungeJournal.Recover();
        rouletteJournal = new NativeRouletteJournal(directory);
        rouletteJournal.Recover();
        scratchcardJournal = new NativeScratchcardJournal(directory);
        scratchcardJournal.Recover();
        if (requireExistingProfile && (!File.Exists(Path.Combine(directory, "player-state.json"))
            || !File.Exists(Path.Combine(directory, "profile.json"))))
            throw new InvalidDataException("A previously initialized profile is missing required save files.");
        Preferences = PlayerStateStore.Load(directory, strict: strictProfile);
        if (presentation is not null) Preferences = presentation.Apply(Preferences);
        progression = new PlayerProgressionController(LoadProfileFromDisk(directory, strictProfile),
            initialHistory: PlayerProfileStore.LoadHistory(directory, strictProfile),
            historySaver: entries => SaveHistoryToDisk(directory, entries));
        empire = new EmpireService(Preferences.Empire);
        SyncRouletteChallenges();
        SyncScratchcardChallenges();
        SyncEmpireChallenges();
        SyncMahjongChallenges();
        table = new BlackjackTableController(Preferences);
        reelsBet = Math.Clamp(Preferences.SlotBet, SlotMachineRules.MinimumBet, SlotMachineRules.MaximumBet);
        neonBet = NeonVaultRules.Bets.OrderBy(bet => Math.Abs(bet - Preferences.NeonVaultBet)).First();
        nineBet = NineLivesRules.Bets.OrderBy(bet => Math.Abs(bet - Preferences.NineLivesBet)).First();
        }
        catch
        {
            writerLease.Dispose();
            throw;
        }
    }

    internal object LobbySnapshot(bool showStartupNews = false)
    {
        SyncEmpireChallenges();
        SyncMahjongChallenges();
        return NativeLobbySnapshot.Create(this, showStartupNews);
    }

    internal void SetLobbyLanguage(UiLanguagePreference language)
    {
        if (disposed || rouletteRequiresRestart || ManorRequiresRestart) return;
        Preferences = Preferences with { Language = language };
        Persist();
    }

    public void Dispose()
    {
        if (disposed) return;
        try
        {
            deepwell?.Flush();
            if (reelsMachine is not null) CloseReels();
            if (neonMachine is not null) CloseNeonVault();
            if (rubyMachine is not null) CloseIndianRuby();
            if (nineMachine is not null) CloseNineLives();
            if (mergeBoard is not null) CloseMerge();
            if (diceGame is not null) CloseDice();
            if (manorController is not null) CloseManor();
            if (lounge is not null) CloseLounge();
            if (empire.Started && !ManorRequiresRestart && !rouletteRequiresRestart)
                empire.Accrue(DateTimeOffset.UtcNow);
            if (!ManorRequiresRestart && !rouletteRequiresRestart && !loungeRequiresRestart && !scratchcardRequiresRestart)
            {
                AccountCompletedRound();
                Persist();
            }
        }
        finally
        {
            disposed = true;
            try { progression.Dispose(); }
            finally { writerLease.Dispose(); }
        }
    }
}
