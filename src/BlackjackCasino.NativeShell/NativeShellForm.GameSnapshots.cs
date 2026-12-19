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
    private static bool SuccessfulLoungeAction(object receipt) => receipt switch
    {
        ModernSudokuReply r => r.Success,
        ModernSolitaireReply r => r.Success,
        ModernWordSearchReply r => r.Success,
        ModernMemoryReply r => r.Success,
        ModernJigsawReply r => r.Success,
        ModernAdventureReply r => r.Success,
        ModernTowerDefenseReply r => r.Success,
        ModernMinesweeperReply r => r.Success,
        NativeChessSession.ChessReply r => r.Success,
        NativeJewelSession.JewelReply r => r.Success,
        _ => false,
    };

    private static bool LoungeMessageVersion(JsonElement message) =>
        message.TryGetProperty("version", out JsonElement version)
        && version.ValueKind == JsonValueKind.Number
        && version.TryGetInt32(out int number) && number == 1;

    private void OpenCaseBoardWindow()
    {
        if (closing || activeMode != "chill-lounge" || !runtime.LoungeCanOpenCaseBoard)
            return;
        if (loungeBoard is { IsDisposed: false })
        {
            loungeBoard.Activate();
            return;
        }
        var window = new NativeLoungeCaseBoardForm(
            runtime, environment.Value, frontendFolder, RefreshGameSnapshot)
        {
            Owner = this,
        };
        loungeBoard = window;
        runtime.SetLoungeBoardWindow(true);
        window.FormClosed += (_, _) =>
        {
            if (ReferenceEquals(loungeBoard, window)) loungeBoard = null;
            runtime.SetLoungeBoardWindow(false);
            RefreshGameSnapshot();
        };
        window.Show(this);
    }

    private void RefreshGameSnapshot()
    {
        if (closing || browserFailed || browser?.CoreWebView2 is null || !listening)
            return;
        if (activeMode == "blackjack" && blackjackEpoch is not null)
            Post("blackjack.snapshot", new
            {
                Version = BlackjackModernProtocol.Version,
                Session = blackjackEpoch.Id,
                blackjackEpoch.Revision,
                State = GameRuntime.BlackjackSnapshot(),
            });
        else if (activeMode == "reels" && reelsEpoch is not null)
            Post("reels.snapshot", new
            {
                Version = ModernReelsProtocol.Version,
                Session = reelsEpoch.Id,
                reelsEpoch.Revision,
                State = runtime.ReelsSnapshot(),
            });
        else if (activeMode == "indian-ruby" && rubyEpoch is not null)
            Post("indian-ruby.snapshot", new
            {
                Version = ModernIndianRubyProtocol.Version,
                Session = rubyEpoch.Id,
                rubyEpoch.Revision,
                State = runtime.IndianRubySnapshot(),
            });
        else if (activeMode == "frankenstein" && labEpoch is not null)
            Post("frankenstein.snapshot", new
            {
                Version = LabProtocol.Version,
                Session = labEpoch.Id,
                labEpoch.Revision,
                State = runtime.LabSnapshot(),
            });
        else if (activeMode == "neon-vault" && neonEpoch is not null)
            Post("neon-vault.snapshot", new
            {
                Version = ModernNeonVaultProtocol.Version,
                Session = neonEpoch.Id,
                neonEpoch.Revision,
                State = runtime.NeonVaultSnapshot(),
            });
        else if (activeMode == "nine-lives" && nineEpoch is not null)
            Post("nine-lives.snapshot", new
            {
                Version = ModernNineLivesProtocol.Version,
                Session = nineEpoch.Id,
                nineEpoch.Revision,
                State = runtime.NineLivesSnapshot(),
            });
        else if (activeMode == "midnight-merge" && mergeEpoch is not null)
            Post("midnight-merge.snapshot", new
            {
                Version = ModernMergeProtocol.Version,
                Session = mergeEpoch.Id,
                Revision = runtime.MergeRevision,
                State = runtime.MergeSnapshot(),
            });
        else if (activeMode == "chill-lounge")
            Post("lounge.snapshot", GameRuntime.LoungeSnapshot());
        else if (activeMode == "casino-empire" && empireEpoch is not null)
            Post("empire.snapshot", new
            {
                Version = EmpireModernProtocol.Version,
                Session = empireEpoch.Id,
                empireEpoch.Revision,
                VisitId = 1,
                Notice = (string?)null,
                Offline = (object?)null,
                LastReply = (EmpireModernReply?)null,
                State = runtime.EmpireSnapshot(),
            });
        else if (activeMode == "midnight-dice" && diceEpoch is not null)
            Post("midnight-dice.snapshot", new
            {
                Version = ModernDiceProtocol.Version,
                Session = diceEpoch.Id,
                diceEpoch.Revision,
                State = GameRuntime.DiceSnapshot(),
            });
    }

    private void HandleManorMessage(CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (manorProcessing || browser?.CoreWebView2 is not { } core
            || !ManorPreviewProtocol.TryParseCommand(args.Source,
                args.WebMessageAsJson, out ManorPreviewProtocol.Command? command)
            || command is null) return;

        if (command.Type == "ui.ready")
        {
            listening = ready = true;
            watchdog.Stop();
            status.Text = runtime.Status;
            RevealRouteWhenReady();
            return;
        }
        if (command.Type == "ui.close")
        {
            BeginInvoke(new Action(ReturnToHome));
            return;
        }
        if (command.Type is "client.ready" or "snapshot.request")
        {
            listening = true;
            core.PostWebMessageAsJson(
                ManorPreviewProtocol.SerializeSnapshot(runtime.ManorSnapshot(), command.RequestId));
            return;
        }

        manorProcessing = true;
        try
        {
            ManorPreviewProtocol.Snapshot snapshot = runtime.ApplyManor(command);
            core.PostWebMessageAsJson(
                ManorPreviewProtocol.SerializeSnapshot(snapshot, command.RequestId));
            status.Text = runtime.Status;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or JsonException or InvalidDataException or InvalidOperationException
            or ArgumentException or OverflowException)
        {
            core.PostWebMessageAsJson(ManorPreviewProtocol.SerializeError(
                command.RequestId, ex.Message, runtime.ManorSnapshot(),
                runtime.ManorRequiresRestart));
            if (runtime.ManorRequiresRestart)
                status.Text = "Manor journal recovery required. Restart the casino.";
        }
        finally
        {
            manorProcessing = false;
        }
    }

    private async Task AdvanceDiceAiIfNeededAsync()
    {
        if (closing || diceAiScheduling || activeMode != "midnight-dice"
            || !GameRuntime.DiceWaiting) return;
        diceAiScheduling = true;
        try
        {
            bool changed = await GameRuntime.AdvanceDiceOpponentsAsync();
            if (activeMode == "midnight-dice" && !closing)
            {
                if (changed) diceEpoch?.Bump();
                RefreshGameSnapshot();
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidOperationException or OverflowException)
        {
            if (!closing) status.Text = "AI opponent recovery: " + ex.Message;
        }
        finally
        {
            diceAiScheduling = false;
        }
    }

    private void Post(string type, object? data)
    {
        if (!closing && !browserFailed && browser?.CoreWebView2 is { } core)
            core.PostWebMessageAsJson(practice?.Pair is { } pair
                ? JsonSerializer.Serialize(new { type, data, pair = pair.Snapshot(GameRuntime.Preferences.Language == UiLanguagePreference.German) }, MessageJson)
                : JsonSerializer.Serialize(new { type, data }, MessageJson));
    }

}
