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

internal sealed partial class NativeCasinoRuntime
{
    internal void Persist()
    {
        // A possibly committed Manor aggregate journal is authoritative. Do
        // not overwrite either mirror with stale in-memory state before restart.
        if (disposed || ManorRequiresRestart || rouletteRequiresRestart || loungeRequiresRestart || scratchcardRequiresRestart) return;
        table.NormalizeBet();
        Preferences = Preferences with
        {
            Bankroll = Bankroll,
            SelectedBet = table.SelectedBet,
            PlayMode = table.PlayMode,
            AiSeatCount = table.AiSeatCount,
            TablePreset = table.CurrentPreset,
            CustomRules = table.CustomRules with { },
            Theme = table.Theme,
            SoundEnabled = table.SoundEnabled,
            AnimationsEnabled = table.AnimationsEnabled,
            SlotBet = reelsBet,
            NeonVaultBet = neonBet,
            NineLivesBet = nineBet,
            MidnightMerge = mergeBoard?.Snapshot ?? Preferences.MidnightMerge,
            Empire = empire.Snapshot,
        };
        SyncEmpireChallenges();
        SyncMahjongChallenges();
        CasinoVaultService.SyncFromStatistics(Profile);
        // This native profile directory is intentionally separate from the legacy root.
        PlayerStateStore.SaveOrThrow(Preferences, directory);
        SaveProfileToDisk(directory, Profile);
    }

    private static readonly JsonSerializerOptions ProfileJson = CreateProfileJson();

    private static JsonSerializerOptions CreateProfileJson()
    {
        var options = new JsonSerializerOptions { WriteIndented = true };
        options.Converters.Add(new JsonStringEnumConverter());
        return options;
    }

    private static PlayerProfileState LoadProfileFromDisk(string directory, bool strict = false)
    {
        string path = Path.Combine(directory, "profile.json");
        try
        {
            if (File.Exists(path))
            {
                var loaded = JsonSerializer.Deserialize<PlayerProfileState>(
                    File.ReadAllText(path), ProfileJson);
                if (strict && loaded is null) throw new InvalidDataException("Player profile is empty.");
                return PlayerProfileStore.SanitizeProfile(loaded ?? new PlayerProfileState());
            }
        }
        catch (Exception ex) when (!strict && ex is (IOException or UnauthorizedAccessException or JsonException))
        {
            // Do not mutate the legacy profile when native profile loading fails.
        }
        return PlayerProfileStore.SanitizeProfile(new PlayerProfileState());
    }

    private static void SaveHistoryToDisk(string directory, IReadOnlyList<RoundHistoryEntry> history)
    {
        Directory.CreateDirectory(directory);
        string path = Path.Combine(directory, "hand-history.json");
        string temp = path + ".native.tmp";
        RoundHistoryEntry[] snapshot = PlayerProfileStore.CreateHistorySnapshot(history);
        using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, snapshot, ProfileJson);
            stream.Flush(flushToDisk: true);
        }
        File.Move(temp, path, overwrite: true);
    }

    private static void SaveProfileToDisk(string directory, PlayerProfileState profile)
    {
        Directory.CreateDirectory(directory);
        string path = Path.Combine(directory, "profile.json");
        string temp = path + ".tmp";
        using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, profile, ProfileJson);
            stream.Flush(flushToDisk: true);
        }
        File.Move(temp, path, overwrite: true);
    }

}
