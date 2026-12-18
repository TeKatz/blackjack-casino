using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Coop;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private bool IsCooperative => profileManager?.Active.Cooperative == true;

    private void PostPartnership(string? request = null, bool saved = false)
    {
        if (profileManager is not { Active.Cooperative: true } manager) return;
        var prefs = runtime.Preferences;
        var team = manager.ReadPartnership(manager.Active);
        static long Goal(int level) => level >= ProgressionCurve.MaximumLevel ? 0 : ProgressionCurve.ExperienceForNextLevel(level);
        Post("coop.snapshot", new
        {
            manager.Active.Name, Team = team,
            FirstGoal = Goal(team?.First.Level ?? 1), SecondGoal = Goal(team?.Second.Level ?? 1),
            Language = prefs.Language == UiLanguagePreference.German ? "de" : "en",
            prefs.MusicEnabled, prefs.AnimationsEnabled,
            PartnershipStore.Emblems, PartnershipStore.Colors, PartnershipStore.Inputs,
            Request = request, Saved = saved
        });
    }

    private void SavePartnership(JsonElement root)
    {
        if (profileManager is not { Active.Cooperative: true } manager ||
            !root.TryGetProperty("request", out var key) || key.ValueKind != JsonValueKind.String ||
            !Guid.TryParseExact(key.GetString(), "D", out _) ||
            !root.TryGetProperty("edit", out var body)) return;
        try
        {
            var edit = body.Deserialize<PartnershipEdit>(MessageJson) ?? throw new JsonException();
            PartnershipStore.Save(manager.ActiveDirectory, manager.Active.Id, edit);
        }
        catch (Exception ex) when (ex is JsonException or InvalidDataException or IOException
            or UnauthorizedAccessException or InvalidOperationException or ArgumentException or OverflowException)
        {
            PostPartnership(key.GetString());
            return;
        }
        PostPartnership(key.GetString(), saved: true);
    }
}
