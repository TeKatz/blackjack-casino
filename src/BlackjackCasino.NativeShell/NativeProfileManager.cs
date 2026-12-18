using BlackjackCasino.Core.Coop;
using System.Text.Json.Serialization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using BlackjackCasino.HostShared;
using BlackjackCasino.Update;

namespace BlackjackCasino.NativeShell;

// An offline development feature flag, not a security or authentication boundary.
internal static class DeveloperProfileAccess
{
    private static readonly byte[] Expected = Convert.FromHexString("bede649d3b3ecaf50354dd47c77f3bb67d706dc13a14ae97ce5e33d05858458e");
    internal static bool Verify(string? input)
    {
        if (input is not { Length: 4 } || !input.All(char.IsAsciiDigit)) return false;
        return CryptographicOperations.FixedTimeEquals(Expected, SHA256.HashData(Encoding.UTF8.GetBytes(input)));
    }
}

internal sealed record CasinoProfileEntry(Guid Id, string Name, bool Developer, bool Initialized = false,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool Cooperative = false,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool SecondActive = false,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool SecondInitialized = false);
internal sealed record ProfilePresentation(
    UiLanguagePreference Language, bool Sound, bool Animations, bool Music, double Volume,
    bool ShowEmpire, UpdateChannel? Channel, Dictionary<string, AreaPresentationSettings> Areas,
    double Width, double Height, bool Maximized, bool Fullscreen)
{
    internal static ProfilePresentation Capture(AppPreferences p, double width, double height, bool maximized, bool fullscreen) =>
        new(p.Language, p.SoundEnabled, p.AnimationsEnabled, p.MusicEnabled, p.MusicVolume, p.ShowEmpireBalance,
            p.UpdateChannel, new(p.AreaPresentation, StringComparer.Ordinal), width, height, maximized, fullscreen);
    internal AppPreferences Apply(AppPreferences p) => p with
    {
        Language = Language, SoundEnabled = Sound, AnimationsEnabled = Animations, MusicEnabled = Music,
        MusicVolume = Volume, ShowEmpireBalance = ShowEmpire, UpdateChannel = Channel,
        AreaPresentation = new(Areas, StringComparer.Ordinal), WindowWidth = Width, WindowHeight = Height, WindowMaximized = Maximized
    };
}
internal sealed record CasinoProfileRegistry(int Version, Guid Active, string MainDirectory,
    CasinoProfileEntry[] Profiles, ProfilePresentation? PendingPresentation = null, Guid? Previous = null, bool? PreviousDeveloper = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? PreviousSeat = null);
internal sealed record CasinoProfileSwitch(Guid Id, ProfilePresentation Presentation, bool? Developer = null, bool? Second = null);

/// <summary>One registry writer per managed casino process. The original save stays at
/// its existing path; new IDs are independent directories, never copied from the original.
/// No deletion or import/reset operations are exposed.</summary>
internal sealed class NativeProfileManager : IDisposable
{
    internal static readonly Guid MainId = Guid.Empty;
    private readonly string root, registryPath;
    private readonly FileStream lease;
    private CasinoProfileRegistry state;
    internal IReadOnlyList<CasinoProfileEntry> Profiles => state.Profiles;
    internal CasinoProfileEntry Active => state.Profiles.Single(p => p.Id == state.Active);
    internal ProfilePresentation? PendingPresentation => state.PendingPresentation;
    internal string TeamDirectory => DirectoryFor(Active.Id);
    internal string ActiveDirectory => CareerDirectory(Active, Active.SecondActive);
    internal bool NeedsInitialization => !(Active.SecondActive ? Active.SecondInitialized : Active.Initialized);

    // Seat one keeps the original 0.2 runtime and browser storage. The team
    // file always stays at the root, regardless of which seat is playing.
    private string CareerDirectory(CasinoProfileEntry entry, bool second)
    {
        string directory = DirectoryFor(entry.Id);
        if (!second) return directory;
        if (!entry.Cooperative) throw new InvalidOperationException("No second player.");
        string path = Path.Combine(directory, "player-two");
        RejectLink(path);
        if (entry.SecondInitialized && !Directory.Exists(path))
            throw new DirectoryNotFoundException("Missing second player's career.");
        return path;
    }

    internal NativeProfileManager(string root, string mainDirectory)
    {
        this.root = Path.GetFullPath(root);
        mainDirectory = Path.GetFullPath(mainDirectory);
        RejectLink(this.root);
        Directory.CreateDirectory(this.root);
        registryPath = Path.Combine(this.root, "profiles.json");
        RejectLink(registryPath);
        string lockPath = Path.Combine(this.root, ".registry.lock");
        RejectLink(lockPath);
        lease = new FileStream(lockPath, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
        try
        {
            if (File.Exists(registryPath))
            {
                state = JsonSerializer.Deserialize<CasinoProfileRegistry>(File.ReadAllText(registryPath))
                    ?? throw new InvalidDataException("Profile registry is empty.");
                Validate(state, mainDirectory);
            }
            else
            {
                bool initialized = File.Exists(Path.Combine(mainDirectory, "player-state.json")) && File.Exists(Path.Combine(mainDirectory, "profile.json"));
                state = new(1, MainId, mainDirectory, [new(MainId, "Main Profile", false, initialized)]);
                Write(state);
            }
        }
        catch { lease.Dispose(); throw; }
    }

    private static void RejectLink(string path)
    {
        if ((File.Exists(path) || Directory.Exists(path)) &&
            (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
            throw new InvalidDataException("Profile storage cannot be a symbolic link.");
    }
    private static void Validate(CasinoProfileRegistry s, string mainDirectory)
    {
        if (s.Version != 1 || !string.Equals(Path.GetFullPath(s.MainDirectory), mainDirectory, StringComparison.OrdinalIgnoreCase)
            || s.Profiles is not { Length: >= 1 and <= 100 } || s.Profiles.Any(p => p is null || !ValidName(p.Name)
                || !p.Cooperative && (p.SecondActive || p.SecondInitialized)
                || p.Cooperative && (p.Id == MainId || p.Developer))
            || s.Profiles.Select(p => p.Id).Distinct().Count() != s.Profiles.Length
            || s.Profiles.Count(p => p.Id == MainId) != 1 || !s.Profiles.Any(p => p.Id == s.Active)
            || (s.Previous is Guid previous && !s.Profiles.Any(p => p.Id == previous))
            || (s.PendingPresentation is { } prefs && (prefs.Areas is null || !double.IsFinite(prefs.Volume)
                || !double.IsFinite(prefs.Width) || !double.IsFinite(prefs.Height))))
            throw new InvalidDataException("Profile registry is invalid; existing saves were not changed.");
    }
    private static bool ValidName(string? name) => name is { Length: >= 1 and <= 48 } && !name.Any(char.IsControl);
    internal NativeProfileOverview? ReadOverview(CasinoProfileEntry entry)
    {
        try { return NativeProfileOverview.ReadSaved(DirectoryFor(entry.Id), entry.Initialized); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException or InvalidOperationException or ArgumentException)
        { return null; }
    }

    private string DirectoryFor(Guid id)
    {
        if (!state.Profiles.Any(p => p.Id == id)) throw new InvalidOperationException("Unknown profile.");
        string path = id == MainId ? state.MainDirectory : Path.Combine(root, "saves", id.ToString("N"));
        RejectLink(Path.GetDirectoryName(path)!);
        RejectLink(path);
        if (id != MainId && !Directory.Exists(path))
            throw new DirectoryNotFoundException("Registered profile folder is missing; refusing to recreate it.");
        // Let the runtime recover its own journals before checking the two
        // required save mirrors. Directory names are never supplied by the UI.
        return path;
    }
    private void Write(CasinoProfileRegistry candidate)
    {
        Validate(candidate, state.MainDirectory);
        string temp = registryPath + ".tmp";
        RejectLink(temp);
        using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, candidate, new JsonSerializerOptions { WriteIndented = true });
            stream.Flush(flushToDisk: true);
        }
        File.Move(temp, registryPath, overwrite: true);
        state = candidate;
    }
    internal Partnership? ReadPartnership(CasinoProfileEntry entry, NativeCasinoRuntime? live = null)
    {
        if (!entry.Cooperative) return null;
        try
        {
            var team = PartnershipStore.Read(DirectoryFor(entry.Id), entry.Id);
            Partner Project(Partner seat, bool second)
            {
                var info = live is not null && entry.Id == Active.Id && entry.SecondActive == second
                    ? NativeProfileOverview.FromLive(live)
                    : NativeProfileOverview.ReadSaved(CareerDirectory(entry, second),
                        second ? entry.SecondInitialized : entry.Initialized, includeCosmetics: true);
                if (info is null) throw new InvalidDataException("Player overview unavailable.");
                return seat with { Bankroll = info.Bankroll, Level = info.Level, Prestige = info.Prestige,
                    Coins = info.Coins, Experience = info.Experience, LifetimeXp = info.LifetimeXp, Mastery = info.Mastery,
                    Owned = PartnershipStore.Collection(seat.Owned, info.CosmeticIds ?? []) };
            }
            return PartnershipStore.Progress(team with { First = Project(team.First, false), Second = Project(team.Second, true) });
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException
            or ArgumentException or JsonException or InvalidOperationException) { return null; }
    }

    internal CasinoProfileEntry Create(string name, bool cooperative = false)
    {
        if (cooperative && !Active.Developer) throw new InvalidOperationException("Developer profile required.");
        name = name.Trim();
        if (!ValidName(name) || state.Profiles.Length >= 100) throw new ArgumentException("Invalid profile name or profile limit reached.");
        var entry = new CasinoProfileEntry(Guid.NewGuid(), name, false, Cooperative: cooperative);
        string parent = Path.Combine(root, "saves");
        RejectLink(parent);
        Directory.CreateDirectory(parent);
        string directory = Path.Combine(parent, entry.Id.ToString("N"));
        if (Directory.Exists(directory) || File.Exists(directory)) throw new IOException("Profile path already exists.");
        Directory.CreateDirectory(directory);
        if (cooperative) PartnershipStore.Create(directory, entry.Id);
        // Keep even an unregistered directory on a failure; never delete player data.
        Write(state with { Profiles = [.. state.Profiles, entry] });
        return entry;
    }
    internal void Rename(Guid id, string name)
    {
        name = name.Trim();
        if (!ValidName(name)) throw new ArgumentException("Invalid profile name.");
        _ = DirectoryFor(id);
        Write(state with { Profiles = state.Profiles.Select(p => p.Id == id ? p with { Name = name } : p).ToArray() });
    }
    internal string TargetDirectory(CasinoProfileSwitch change)
    {
        var entry = state.Profiles.Single(p => p.Id == change.Id);
        if (change.Second is not null && (entry.Id != state.Active || !entry.Cooperative))
            throw new InvalidOperationException("Invalid seat change.");
        return CareerDirectory(entry, change.Second ?? entry.SecondActive);
    }

    // The old writer stays alive until the target has recovered its own journals,
    // passed strict loading and completed its first checkpoint.
    internal NativeCasinoRuntime SwitchCareer(NativeCasinoRuntime current, CasinoProfileSwitch change, out Partnership? team)
    {
        team = null;
        if (!current.CanSwitchProfile || current.ProfileDirectory != ActiveDirectory)
            throw new InvalidOperationException("Cannot switch this career.");
        current.Persist();
        Select(change);
        NativeCasinoRuntime? next = null;
        try
        {
            if (change.Developer is bool enabled)
            {
                ConfirmLoaded();
                current.DeveloperProfile = enabled;
                return current;
            }
            if (Active.Cooperative)
                _ = PartnershipStore.Read(TeamDirectory, Active.Id);
            next = new NativeCasinoRuntime(ActiveDirectory, PendingPresentation, strictProfile: true,
                requireExistingProfile: !NeedsInitialization) { DeveloperProfile = Active.Developer };
            if (Active.Cooperative)
            {
                team = ReadPartnership(Active, next) ?? throw new InvalidDataException("Team data unavailable.");
                if (team.Configured)
                    next.Profile.DisplayName = (Active.SecondActive ? team.Second : team.First).Look.Name;
            }
            next.Persist();
            ConfirmLoaded();
            return next;
        }
        catch
        {
            try { next?.Dispose(); }
            finally { RevertSelection(); }
            throw;
        }
    }

    internal void Select(CasinoProfileSwitch change)
    {
        _ = TargetDirectory(change);
        if (change.Developer is not null && (change.Id != state.Active || Active.Cooperative))
            throw new InvalidOperationException("Only the active profile may change development mode.");
        if (change.Second.HasValue && ReadPartnership(Active) is not { Configured: true })
            throw new InvalidOperationException("Cannot switch player.");
        Write(state with
        {
            PreviousSeat = change.Second.HasValue ? Active.SecondActive : null,
            Active = change.Id, Previous = state.Active, PreviousDeveloper = Active.Developer, PendingPresentation = change.Presentation,
            Profiles = state.Profiles.Select(p => p.Id == change.Id && change.Developer is bool enabled
                ? p with { Developer = enabled }
                : p.Id == change.Id && change.Second is bool seat ? p with { SecondActive = seat } : p).ToArray()
        });
    }
    internal void ConfirmLoaded()
    {
        if (state.PendingPresentation is not null || state.Previous is not null || NeedsInitialization)
            Write(state with
            {
                PendingPresentation = null, Previous = null, PreviousDeveloper = null, PreviousSeat = null,
                Profiles = state.Profiles.Select(p => p.Id != state.Active ? p
                    : p.SecondActive ? p with { SecondInitialized = true } : p with { Initialized = true }).ToArray()
            });
    }
    internal void RevertSelection()
    {
        if (state.Previous is Guid previous)
            Write(state with
            {
                Active = previous, Previous = null, PendingPresentation = null, PreviousDeveloper = null, PreviousSeat = null,
                Profiles = state.Profiles.Select(p => p.Id == previous && state.PreviousDeveloper is bool enabled
                    ? p with { Developer = enabled, SecondActive = state.PreviousSeat ?? p.SecondActive } : p).ToArray()
            });
    }
    public void Dispose() => lease.Dispose();
}
