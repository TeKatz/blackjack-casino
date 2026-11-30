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
    private static string? ValidLobbyId(JsonElement root)
    {
        if (!root.TryGetProperty("id", out JsonElement value)) return null;
        if (value.ValueKind != JsonValueKind.String) return null;
        string? id = value.GetString();
        return id is { Length: >= 1 and <= 80 }
            && id.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_' or ' ' or '\'')
            ? id : null;
    }

    private void RefreshLobbyRecords()
    {
        if (recordsPage is { } page && activeMode is null && listening)
            Post("lobby.records.snapshot", new { Page = page, Snapshot = lobbyController.Snapshot(page) });
    }

    private void RefreshLobbyScratchcards()
    {
        if (scratchcardsOpen && activeMode is null && listening)
            Post("lobby.scratchcards.snapshot", runtime.ScratchcardSnapshot());
    }

    private void RefreshLobbyShop()
    {
        if (shopOpen && activeMode is null && listening)
            Post("lobby.shop.snapshot", lobbyController.ShopSnapshot());
    }

    private void SendLobbyResult(string id, NativeLobbyOutcome result) =>
        Post("lobby.records.result", new { Id = id, result.Success, result.Message });

    private NativeLobbyOutcome ExportCurrentProfile()
    {
        try
        {
            using var dialog = new SaveFileDialog
            {
                Title = "Export Midnight Club player profile",
                Filter = "JSON profile (*.json)|*.json",
                FileName = "midnight-club-profile-" + DateTime.Now.ToString("yyyy-MM-dd") + ".json",
                DefaultExt = "json",
                AddExtension = true,
                OverwritePrompt = true,
                RestoreDirectory = true,
            };
            if (dialog.ShowDialog(this) != DialogResult.OK)
                return new(false, "Export cancelled. No file was changed.");
            File.WriteAllText(dialog.FileName, runtime.CreateProfileExport(), System.Text.Encoding.UTF8);
            return new(true, "Player profile exported successfully.");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or ArgumentException or InvalidOperationException)
        {
            return new(false, "Profile export failed: " + ex.Message);
        }
    }

    private NativeLobbyOutcome OpenProfileFolder()
    {
        try
        {
            var start = new ProcessStartInfo("explorer.exe") { UseShellExecute = false };
            start.ArgumentList.Add(runtime.ProfileDirectory);
            _ = Process.Start(start) ?? throw new InvalidOperationException("File Explorer could not start.");
            return new(true, "Opened the local player-data folder.");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            return new(false, "Could not open the profile folder: " + ex.Message);
        }
    }

    private void HandleLobbyAction(string action, JsonElement root)
    {
        string? id = ValidLobbyId(root);
        if (runtime.ScratchcardRequiresRestart && action is not
            ("lobby.scratchcards.open" or "lobby.scratchcards.close")) return;
        switch (action)
        {
            case "lobby.records.open"
                when id is "challenges" or "statistics" or "profile" or
                    "history" or "season" or "vault" or "album":
                shopOpen = false;
                recordsPage = id;
                RefreshLobbyRecords();
                break;
            case "lobby.records.close":
                recordsPage = null;
                break;
            case "lobby.progression"
                when id is "Season Pass" or "Cosmetic Shop" or "Collector's Album"
                    or "Challenges" or "Statistics":
            {
                if (id == "Cosmetic Shop")
                {
                    recordsPage = null;
                    shopOpen = true;
                    Post("lobby.shop.show", (object?)null);
                    RefreshLobbyShop();
                }
                else
                {
                    recordsPage = id switch
                    {
                        "Season Pass" => "season",
                        "Collector's Album" => "album",
                        "Challenges" => "challenges",
                        _ => "statistics",
                    };
                    shopOpen = false;
                    Post("lobby.records.show", new { Page = recordsPage });
                    RefreshLobbyRecords();
                }
                break;
            }
            case "lobby.profile" or "lobby.profile.native":
                shopOpen = false;
                recordsPage = "profile";
                Post("lobby.records.show", new { Page = recordsPage });
                RefreshLobbyRecords();
                break;
            case "lobby.vault":
                shopOpen = false;
                recordsPage = "vault";
                Post("lobby.records.show", new { Page = recordsPage });
                RefreshLobbyRecords();
                break;
            case "lobby.scratchcards.open":
                recordsPage = null;
                shopOpen = false;
                scratchcardsOpen = true;
                RefreshLobbyScratchcards();
                break;
            case "lobby.scratchcards.close":
                scratchcardsOpen = false;
                break;
            case "lobby.scratchcards.buy" when scratchcardsOpen &&
                Guid.TryParse(id, out Guid purchaseId):
            {
                string gameId = root.TryGetProperty("gameId", out JsonElement requestedGame)
                    ? requestedGame.ValueKind == JsonValueKind.String
                        ? requestedGame.GetString() ?? string.Empty : string.Empty
                    : "lucky-sevens"; // Legacy clients still buy the original ticket.
                var result = runtime.BuyScratchcard(purchaseId, gameId);
                Post("lobby.scratchcards.result", new { Action = "buy", result.Success, result.Message });
                RefreshLobbyScratchcards();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.scratchcards.collect" when scratchcardsOpen &&
                Guid.TryParse(id, out Guid collectId):
            {
                var result = runtime.CollectScratchcard(collectId);
                Post("lobby.scratchcards.result", new { Action = "collect", result.Success, result.Message });
                RefreshLobbyScratchcards();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.shop.open":
                recordsPage = null;
                shopOpen = true;
                RefreshLobbyShop();
                break;
            case "lobby.shop.close":
                shopOpen = false;
                break;
            case "lobby.shop.action" when shopOpen && id is not null:
            {
                NativeLobbyOutcome result = lobbyController.PurchaseOrEquip(id);
                Post("lobby.shop.result", new { Id = id, result.Success, result.Message });
                RefreshLobbyShop();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.shop.pack" when shopOpen && id is not null:
            {
                NativeLobbyOutcome result = lobbyController.PurchasePack(id);
                Post("lobby.shop.result", new { Id = id, result.Success, result.Message });
                RefreshLobbyShop();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.album.open" when recordsPage == "album" && id is not null:
            case "lobby.album.complete" when recordsPage == "album" && id is not null:
            case "lobby.album.claim" when recordsPage == "album" && id is not null:
            {
                string operation = action["lobby.album.".Length..];
                NativeLobbyOutcome result = operation switch
                {
                    "open" => lobbyController.OpenAlbumPack(id),
                    "complete" => lobbyController.CompleteAlbumOpening(id),
                    _ => lobbyController.ClaimAlbumTheme(id),
                };
                Post("lobby.album.result", new
                {
                    Operation = operation,
                    Id = id,
                    result.Success,
                    result.Message,
                    Pending = lobbyController.AlbumPending(),
                });
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.records.claim" when recordsPage == "challenges" && id is not null:
            {
                SendLobbyResult(id, lobbyController.ClaimChallenge(id));
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.records.claim-all" when recordsPage == "challenges":
                SendLobbyResult("all", lobbyController.ClaimAllChallenges());
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            case "lobby.profile.rename" when recordsPage == "profile":
            {
                if (!root.TryGetProperty("value", out JsonElement value)
                    || value.ValueKind != JsonValueKind.String
                    || value.GetString() is not { Length: <= 256 } playerName) break;
                SendLobbyResult("rename", lobbyController.Rename(playerName));
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.profile.prestige" when recordsPage == "profile":
            {
                NativeLobbyOutcome outcome = lobbyController.AscendPrestige();
                Post("lobby.profile.prestige.result", new
                {
                    outcome.Success, outcome.Message,
                    Prestige = runtime.Profile.Prestige,
                    Level = runtime.Profile.Level,
                    outcome.Reward,
                });
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.profile.export" when recordsPage == "profile":
                SendLobbyResult("export", ExportCurrentProfile());
                break;
            case "lobby.profile.folder" when recordsPage == "profile":
                SendLobbyResult("folder", OpenProfileFolder());
                break;
            case "lobby.profile.equip" when recordsPage == "profile" && id is not null:
                SendLobbyResult(id, lobbyController.EquipProfile(id));
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            case "lobby.records.season.activate" when recordsPage == "season" && id is not null:
                SendLobbyResult(id, lobbyController.ActivateSeason(id));
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            case "lobby.records.vault.open" when recordsPage == "vault":
            {
                NativeLobbyOutcome outcome = lobbyController.OpenVault();
                Post("lobby.records.vault.result", new
                {
                    outcome.Success, outcome.Message, outcome.Reward,
                });
                RefreshLobbyRecords();
                RefreshLobbySnapshot();
                break;
            }
            case "lobby.daily.claim":
                _ = lobbyController.ClaimDaily();
                RefreshLobbySnapshot();
                break;
            case "lobby.arcade.run" when id is not null:
            {
                if (!root.TryGetProperty("score", out JsonElement scoreValue)
                    || !scoreValue.TryGetInt32(out int score)
                    || !root.TryGetProperty("seconds", out JsonElement secondsValue)
                    || !secondsValue.TryGetInt32(out int seconds)
                    || !root.TryGetProperty("runId", out JsonElement runValue)
                    || runValue.ValueKind != JsonValueKind.String
                    || !Guid.TryParse(runValue.GetString(), out Guid runId)) break;
                NativeLobbyOutcome result = lobbyController.RecordArcade(id, score, seconds, runId);
                if (result.Success)
                {
                    RefreshLobbySnapshot();
                    RefreshLobbyRecords();
                }
                break;
            }
            case "lobby.settings.music" when id is "true" or "false":
                runtime.UpdateLoungePreferences(p => p with { MusicEnabled = id == "true" });
                hostAudio.Update(activeMode, runtime.Preferences);
                RefreshLobbySnapshot();
                break;
            case "lobby.settings.empire" when id is "true" or "false":
                runtime.UpdateLoungePreferences(p => p with { ShowEmpireBalance = id == "true" });
                RefreshLobbySnapshot();
                break;
            case "lobby.settings.volume"
                when int.TryParse(id, out int units) && units is >= 0 and <= 32:
                runtime.UpdateLoungePreferences(p => p with { MusicVolume = units / 100d });
                hostAudio.Update(activeMode, runtime.Preferences);
                RefreshLobbySnapshot();
                break;
            case "lobby.updates.open":
                updatesOpen = true;
                RefreshNativeUpdates();
                break;
            case "lobby.updates.close":
                updatesOpen = false;
                break;
            case "lobby.updates.channel.set" when updatesOpen && !checkingUpdates
                && id is "stable" or "development":
                runtime.UpdateLoungePreferences(p => p with
                {
                    UpdateChannel = id == "stable"
                        ? UpdateChannel.Stable : UpdateChannel.Development,
                });
                availableUpdates = false;
                pendingUpdate = null;
                updateStatus = managedRelease
                    ? "NativeShell updates are supported. Select an update channel and check again."
                    : "Channel changed. You may check published updates, but installation remains disabled in this test candidate.";
                RefreshNativeUpdates();
                break;
            case "lobby.updates.check" when updatesOpen && !checkingUpdates:
                _ = CheckNativeUpdatesAsync();
                break;
            case "lobby.updates.install" when updatesOpen:
                if (managedRelease && pendingUpdate is not null
                    && activeMode is null && !checkingUpdates)
                    _ = InstallManagedReleaseUpdateAsync();
                else
                {
                    updateStatus = "Only the installed NativeShell release may install verified updates.";
                    RefreshNativeUpdates();
                }
                break;
        }
    }

}
