using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Coop;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private bool IsCooperative => profileManager?.Active.Cooperative == true;

    private Partnership? partnership;
    private bool AwaitingTeam => IsCooperative && partnership is not { Configured: true };

    private void LoadPartnership()
    {
        if (profileManager is not { Active.Cooperative: true } manager) return;
        partnership = manager.ReadPartnership(manager.Active, runtime);
        if (partnership is { Configured: true } team)
            runtime.Profile.DisplayName = (manager.Active.SecondActive ? team.Second : team.First).Look.Name;
    }

    private void SwitchSeat(JsonElement root)
    {
        if (profileManager is not { Active.Cooperative: true } manager || AwaitingTeam
            || closing || switchingProfile || profileManagerOpen
            || !root.TryGetProperty("second", out var target) || target.ValueKind is not (JsonValueKind.True or JsonValueKind.False)
            || target.GetBoolean() == manager.Active.SecondActive) return;
        RequestProfileSwitch(new(manager.Active.Id, CapturePresentation(), Second: target.GetBoolean()));
    }

    private void PostPartnership(string? request = null, bool saved = false)
    {
        if (profileManager is not { Active.Cooperative: true } manager) return;
        var prefs = runtime.Preferences;
        var team = partnership;
        if (team is not null)
        {
            var active = manager.Active.SecondActive ? team.Second : team.First;
            active = active with { Bankroll = runtime.Bankroll, Level = runtime.Profile.Level,
                Prestige = runtime.Profile.Prestige, Experience = runtime.Profile.LevelExperience, Coins = runtime.Profile.Coins };
            team = manager.Active.SecondActive ? team with { Second = active } : team with { First = active };
        }
        static long Goal(int level) => level >= ProgressionCurve.MaximumLevel ? 0 : ProgressionCurve.ExperienceForNextLevel(level);
        Post("coop.snapshot", new
        {
            manager.Active.Name, manager.Active.SecondActive, Team = team,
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
            PartnershipStore.Save(manager.TeamDirectory, manager.Active.Id, edit);
            LoadPartnership();
        }
        catch (Exception ex) when (ex is JsonException or InvalidDataException or IOException
            or UnauthorizedAccessException or InvalidOperationException or ArgumentException or OverflowException)
        {
            PostPartnership(key.GetString());
            return;
        }
        PostPartnership(key.GetString(), saved: true);
        RefreshLobbySnapshot();
        RefreshLobbyRecords();
    }
}
