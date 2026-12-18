using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Coop;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private LocalTable? localTable;
    private Guid tableRequest;

    private void HandleTable(JsonElement root)
    {
        static int Number(JsonElement json, string key) =>
            json.TryGetProperty(key, out var item) && item.ValueKind == JsonValueKind.Number &&
            item.TryGetInt32(out int value) ? value : int.MinValue;
        if (AwaitingTeam || !ready || !listening || Number(root, "version") != 1
            || !root.TryGetProperty("request", out var key) || key.ValueKind != JsonValueKind.String
            || !key.TryGetGuid(out var request) || request == Guid.Empty
            || !root.TryGetProperty("action", out var op) || op.ValueKind != JsonValueKind.String) return;
        switch (op.GetString())
        {
            case "start":
                if (tableRequest != request)
                {
                    if (!root.TryGetProperty("mode", out var mode) || mode.ValueKind != JsonValueKind.String
                        || LocalTable.Create(mode.GetString() ?? "") is not { } game) return;
                    localTable = game;
                    tableRequest = request;
                }
                break;
            case "play" when request == tableRequest && localTable is { } table:
                if (!root.TryGetProperty("id", out var id) || id.ValueKind != JsonValueKind.String
                    || !id.TryGetGuid(out var target) || target != table.Id) return;
                table.Play(Number(root, "revision"), Number(root, "seat"), Number(root, "choice"));
                break;
            case "leave" when request == tableRequest:
                localTable = null;
                return;
            default: return;
        }
        if (localTable is not null)
            Post("coop.table.state", new { Version = 1, Request = request, State = localTable.Snapshot() });
    }

    private string? seatDestination;

    private void RestoreSeatPage()
    {
        string? page = seatDestination;
        seatDestination = null;
        if (!IsCooperative || AwaitingTeam || page is null) return;
        if (page == "shop")
        {
            shopOpen = true;
            Post("lobby.shop.show", null);
            RefreshLobbyShop();
        }
        else
        {
            recordsPage = page;
            Post("lobby.records.show", new { Page = page });
            RefreshLobbyRecords();
        }
    }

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

    private Partnership? CurrentTeam(NativeProfileManager manager)
    {
        var team = partnership;
        if (team is not null)
        {
            var active = manager.Active.SecondActive ? team.Second : team.First;
            active = active with { Bankroll = runtime.Bankroll, Level = runtime.Profile.Level,
                Prestige = runtime.Profile.Prestige, Experience = runtime.Profile.LevelExperience, Coins = runtime.Profile.Coins,
                LifetimeXp = runtime.Profile.LifetimeExperience, Mastery = runtime.Profile.LoungeMastery.Total,
                Owned = PartnershipStore.Collection(active.Owned, runtime.Profile.OwnedCosmeticIds) };
            team = manager.Active.SecondActive ? team with { Second = active } : team with { First = active };
        }
        return team is null ? null : PartnershipStore.Progress(team);
    }

    private void PostPartnership(string? request = null, bool saved = false)
    {
        if (profileManager is not { Active.Cooperative: true } manager) return;
        var prefs = runtime.Preferences;
        var team = CurrentTeam(manager);
        var titles = team is null ? Array.Empty<string>() : team.First.Owned.Titles.Union(team.Second.Owned.Titles).ToArray();
        static long Goal(int level) => level >= ProgressionCurve.MaximumLevel ? 0 : ProgressionCurve.ExperienceForNextLevel(level);
        Post("coop.snapshot", new
        {
            manager.Active.Name, manager.Active.SecondActive, Team = team,
            FirstGoal = Goal(team?.First.Level ?? 1), SecondGoal = Goal(team?.Second.Level ?? 1),
            Language = prefs.Language == UiLanguagePreference.German ? "de" : "en",
            prefs.MusicEnabled, prefs.SoundEnabled, prefs.AnimationsEnabled,
            TitleNames = titles.Where(id => CosmeticCatalog.TryGet(id) is not null)
                .ToDictionary(id => id, id => CosmeticCatalog.DisplayName(id, prefs.Language == UiLanguagePreference.German)),
            PartnershipStore.Rewards, PartnershipStore.Emblems, PartnershipStore.Colors, PartnershipStore.Inputs,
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
            PartnershipStore.Save(manager.TeamDirectory, manager.Active.Id, edit, CurrentTeam(manager) ?? throw new InvalidDataException());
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
