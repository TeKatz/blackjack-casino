using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

/// <summary>A display-only summary. Inactive saves are never opened as a runtime,
/// normalized, journal-recovered or written by the profile picker.</summary>
internal sealed record NativeProfileOverview(int Level, int Prestige, decimal Bankroll, long Coins,
    long Mastery, long PlaytimeSeconds, DateTimeOffset? LastPlayed, long Experience = 0, long LifetimeXp = 0, string[]? CosmeticIds = null)
{
    internal static NativeProfileOverview FromLive(NativeCasinoRuntime runtime) =>
        FromProfile(runtime.Profile, runtime.Bankroll) with
        { PlaytimeSeconds = (long)runtime.Progression.TotalPlaytime.TotalSeconds };

    private static NativeProfileOverview FromProfile(PlayerProfileState profile, decimal bankroll) =>
        new(profile.Level, profile.Prestige, bankroll, profile.Coins, profile.LoungeMastery.Total,
            profile.TotalPlaytimeSeconds, profile.TotalPlaytimeSeconds > 0 ? profile.LastPlayedAt : null, profile.LevelExperience,
            profile.LifetimeExperience, profile.OwnedCosmeticIds.ToArray());

    internal static NativeProfileOverview? ReadSaved(string directory, bool initialized, bool includeCosmetics = false)
    {
        try
        {
            string profilePath = Path.Combine(directory, "profile.json");
            string statePath = Path.Combine(directory, "player-state.json");
            bool hasProfile = File.Exists(profilePath), hasState = File.Exists(statePath);
            if (!hasProfile && !hasState && !initialized)
                return FromProfile(new PlayerProfileState(), new AppPreferences().Bankroll);
            if (!hasProfile || !hasState) return null;
            if ((File.GetAttributes(profilePath) & FileAttributes.ReparsePoint) != 0 ||
                (File.GetAttributes(statePath) & FileAttributes.ReparsePoint) != 0) return null;
            using var profileStream = File.OpenRead(profilePath);
            using var stateStream = File.OpenRead(statePath);
            using var profile = JsonDocument.Parse(profileStream);
            using var state = JsonDocument.Parse(stateStream);
            var p = profile.RootElement;
            var s = state.RootElement;
            if (p.ValueKind != JsonValueKind.Object || s.ValueKind != JsonValueKind.Object ||
                !p.TryGetProperty("Level", out var level) || !level.TryGetInt32(out int lv) ||
                !s.TryGetProperty("Bankroll", out var balance) || !balance.TryGetDecimal(out decimal bankroll)) return null;
            long coins = Counter(p, "Coins"), time = Counter(p, "TotalPlaytimeSeconds");
            long prestige = Counter(p, "Prestige"), mastery = 0;
            if (p.TryGetProperty("LoungeMastery", out var m))
            {
                if (m.ValueKind != JsonValueKind.Object) return null;
                if (m.TryGetProperty("GamePoints", out var points))
                {
                    if (points.ValueKind != JsonValueKind.Object) return null;
                    foreach (var item in points.EnumerateObject())
                    {
                        if (!item.Value.TryGetInt64(out long value) || value < 0) return null;
                        mastery = checked(mastery + value);
                    }
                }
            }
            DateTimeOffset? last = time > 0 && p.TryGetProperty("LastPlayedAt", out var date)
                && date.ValueKind == JsonValueKind.String && date.TryGetDateTimeOffset(out var stamp) ? stamp : null;
            if (lv < 0 || prestige > int.MaxValue || bankroll < 0) return null;
            return new(lv, (int)prestige, bankroll, coins, mastery, time, last, Counter(p, "LevelExperience"),
                Counter(p, "LifetimeExperience"), includeCosmetics && p.TryGetProperty("OwnedCosmeticIds", out var ids)
                    && ids.ValueKind == JsonValueKind.Array ? ids.Deserialize<string[]>() : null);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException
            or InvalidDataException or InvalidOperationException or OverflowException or ArgumentException)
        { return null; }
    }

    private static long Counter(JsonElement parent, string name)
    {
        if (!parent.TryGetProperty(name, out var field)) return 0; // Older save schema.
        if (!field.TryGetInt64(out long value) || value < 0) throw new InvalidDataException("Invalid profile statistic.");
        return value;
    }
}
