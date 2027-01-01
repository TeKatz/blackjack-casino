using System.Drawing;
using System.Diagnostics;
using System.Text.Json;
using BlackjackCasino.HostShared;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Core;
using BlackjackCasino.Update;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (closing || switchingProfile || browserFailed || browser is null
            || !IsTrusted(activeMode, args.Source)
            || args.WebMessageAsJson.Length > (activeMode is "roulette" or "casino-empire" ? 8192 :
                activeMode == "chill-lounge" ? 2048 : 4096)) return;
        try
        {
            // Fixed native action only; the web page cannot choose arbitrary CDP commands.
            if (ResolutionToolsEnabled && args.WebMessageAsJson.Length <= 128)
            {
                using JsonDocument shortcut = JsonDocument.Parse(args.WebMessageAsJson);
                if (shortcut.RootElement.ValueKind == JsonValueKind.Object
                    && shortcut.RootElement.TryGetProperty("type", out JsonElement shortcutType)
                    && shortcutType.ValueKind == JsonValueKind.String
                    && shortcutType.GetString() == "host.resolution.menu")
                {
                    ShowResolutionMenu();
                    return;
                }
            }
            if (activeMode == "midnight-manor")
            {
                HandleManorMessage(args);
                return;
            }
            using JsonDocument json = JsonDocument.Parse(args.WebMessageAsJson);
            JsonElement root = json.RootElement;
            if (root.ValueKind != JsonValueKind.Object
                || !root.TryGetProperty("type", out JsonElement type)
                || type.ValueKind != JsonValueKind.String) return;
            string? message = type.GetString();
            if (IsCooperative && activeMode is null)
            {
                if (message == "coop.open") { _ = OpenPairGameAsync(root); return; }
                if (practice != null) return;
                if (message == "coop.ready")
                {
                    listening = true;
                    PostPartnership();
                    return;
                }
                if (message == "lobby.refresh") LoadPartnership();
                if (message == "coop.switch" && listening && ready) { SwitchSeat(root); return; }
                if (message == "lobby.profile.rename") return;
                if (message == "coop.save" && listening && ready) { SavePartnership(root); return; }
                if (AwaitingTeam && message is not ("lobby.ready" or "lobby.ui-ready" or "lobby.refresh" or "lobby.profiles.manage"
                    or "lobby.exit" or "lobby.exit.cancel" or "host.fullscreen.toggle" or "lobby.settings.fullscreen"
                    or "lobby.settings.music" or "lobby.settings.volume" or "lobby.language.set")) return;
            }
            switch (message)
            {
                case "lobby.ready" when activeMode is null:
                    hostAudio.EndGambit(runtime.Preferences);runtime.ResetGambitClock();
                    listening = true;
                    RefreshLobbySnapshot();
                    break;
                case "lobby.ui-ready" when activeMode is null && listening:
                    ready = true;
                    // The first successful React mount has consumed the initial
                    // snapshot. Later lobby visits stay silent until News is clicked.
                    startupNewsAcknowledged = true;
                    lastLobbyEmpireCredits = null;
                    if (!AwaitingTeam) lobbyEmpireRefresh.Start();
                    browserStartupPhase = "ready: lobby";
                    initializationWatchdog.Stop();
                    watchdog.Stop();
                    status.Text = IsCooperative ? "Local Co-op" : "Native React lobby · native profile · $" + runtime.Bankroll.ToString("N2");
                    RestoreSeatPage();
                    RevealRouteWhenReady();
                    break;
                case "lobby.refresh" when activeMode is null && listening:
                    RefreshLobbySnapshot();
                    RefreshLobbyRecords();
                    RefreshLobbyShop();
                    RefreshLobbyScratchcards();
                    break;
                case "lobby.profiles.manage" when activeMode is null && listening && ready:
                    BeginInvoke(new Action(OpenPlayerProfiles));
                    break;
                case "lobby.curio-house" when activeMode is null && listening && ready && !IsCooperative:
                    if (runtime.ApplyCurioHouse(root) is { } curioSnapshot)
                        Post("lobby.curio-house.snapshot", curioSnapshot);
                    break;
                case "lobby.deepwell" when activeMode is null && listening && ready:
                    if (runtime.ApplyDeepwell(root) is { } deepwellSnapshot)
                        Post("lobby.deepwell.snapshot", deepwellSnapshot);
                    break;
                case "lobby.district.ready" when activeMode is null && listening && ready:
                    Post("lobby.district.snapshot",runtime.DistrictSnapshot());
                    break;
                case "lobby.district.observe" when activeMode is null && listening && ready && !runtime.ScratchcardRequiresRestart:
                    if (root.TryGetProperty("observation",out var districtObservation) &&
                        districtObservation.Deserialize<DistrictObservation>(new JsonSerializerOptions(JsonSerializerDefaults.Web)) is { } observation)
                    {
                        runtime.ObserveDistrict(observation);
                        Post("lobby.district.snapshot",runtime.DistrictSnapshot());
                    }
                    break;
                case "lobby.district.achievement" when activeMode is null && listening && ready && !runtime.ScratchcardRequiresRestart:
                    if (root.TryGetProperty("claim",out var award) && award.ValueKind == JsonValueKind.Object &&
                        award.TryGetProperty("owner",out var awardOwner) && awardOwner.ValueKind == JsonValueKind.String &&
                        awardOwner.GetString() == DistrictMastery.Owner(runtime.Profile) &&
                        award.TryGetProperty("requestId",out var awardRequest) && awardRequest.ValueKind == JsonValueKind.String &&
                        Guid.TryParse(awardRequest.GetString(),out _) &&
                        award.TryGetProperty("id",out var awardId) && awardId.ValueKind == JsonValueKind.String &&
                        DistrictMastery.Achievements.Any(a => a.Id == awardId.GetString()))
                    {
                        var awardResult = lobbyController.ClaimChallenge(awardId.GetString()!);
                        Post("lobby.district.result",new { RequestId = awardRequest.GetString(), awardResult.Success, Amount = 0m });
                        Post("lobby.district.snapshot",runtime.DistrictSnapshot());
                        RefreshLobbySnapshot();
                    }
                    break;
                case "lobby.district.claim" when activeMode is null && listening && ready && !runtime.ScratchcardRequiresRestart:
                    if (root.TryGetProperty("claim",out var districtClaim) &&
                        districtClaim.Deserialize<DistrictClaim>(new JsonSerializerOptions(JsonSerializerDefaults.Web)) is { } claim)
                    {
                        bool success = runtime.ClaimDistrict(claim,out decimal amount);
                        Post("lobby.district.result",new { claim.RequestId, Success = success, Amount = amount });
                        Post("lobby.district.snapshot",runtime.DistrictSnapshot());
                        RefreshLobbySnapshot();
                    }
                    break;
                case "lobby.valley.ready" when activeMode is null && listening && ready && runtime.DeveloperProfile && !runtime.ScratchcardRequiresRestart:
                    OpenValleyFarm(root);
                    break;
                case "lobby.valley.command" when activeMode is null && listening && ready && runtime.DeveloperProfile && !runtime.ScratchcardRequiresRestart:
                    ApplyValleyCommand(root);
                    break;
                case "lobby.valley.close" when activeMode is null:
                    valleySession = null;
                    break;
                case "lobby.gambit.story.clock" when activeMode is null && listening && ready:
                    runtime.StartStoryClock();
                    break;
                case "lobby.gambit.story.ready" when activeMode is null && listening && ready:
                    hostAudio.BeginGambit();runtime.ResetGambitClock();
                    Post("lobby.gambit.story.snapshot",runtime.GambitSnapshot(story: true));
                    break;
                case "lobby.gambit.story.command" when activeMode is null && listening && ready:
                    Post("lobby.gambit.story.snapshot",runtime.ApplyGambit(root, story: true));
                    break;
                case "lobby.gambit.ready" when activeMode is null && listening && ready:
                    hostAudio.BeginGambit();runtime.ResetGambitClock();
                    Post("lobby.gambit.snapshot",runtime.GambitSnapshot());
                    break;
                case "lobby.gambit.close" when activeMode is null && listening && ready:
                    hostAudio.EndGambit(runtime.Preferences);runtime.ResetGambitClock();
                    break;
                case "lobby.gambit.command" when activeMode is null && listening && ready:
                    Post("lobby.gambit.snapshot",runtime.ApplyGambit(root));
                    break;
                case "poker.ready" when activeMode == "texas-holdem":
                    listening = true;
                    Post("poker.snapshot",GameRuntime.PokerSnapshot());
                    break;
                case "poker.ui-ready" when activeMode == "texas-holdem" && listening:
                    ready = true;
                    watchdog.Stop();
                    status.Text = runtime.Status;
                    RevealRouteWhenReady();
                    break;
                case "poker.command" when activeMode == "texas-holdem" && listening && ready:
                {
                    var before = GameRuntime.Preferences.Poker;
                    Post("poker.snapshot",GameRuntime.ApplyPoker(root));
                    var after = GameRuntime.Preferences.Poker;
                    if(after.Revision > before.Revision)
                        hostAudio.PlayPokerFeedback(before,after,SoundEnabledForCurrentMode());
                    break;
                }
                case "poker.close" when activeMode == "texas-holdem" && ready:
                    BeginInvoke(new Action(ReturnToHome));
                    break;
                case "lobby.open" when activeMode is null && listening && ready && !runtime.ScratchcardRequiresRestart:
                {
                    if (!root.TryGetProperty("id", out JsonElement rawMode)
                        || rawMode.ValueKind != JsonValueKind.String) break;
                    string? id = rawMode.GetString();
                    // External Godot modes have no local React game document, so they
                    // must be resolved against the full canonical route catalog.
                    HostCasinoRoute? mode = NativeRouteCatalog.CasinoRoutes.FirstOrDefault(
                        route => string.Equals(route.DesktopModeId, id, StringComparison.Ordinal));
                    if (mode?.WebModeId is { } alias)
                        BeginInvoke(new Action(() => { _ = OpenModeAsync(alias); }));

                    break;
                }
                case "lobby.open-secondary" when activeMode is null && listening && ready:
                    if (root.TryGetProperty("id", out JsonElement secondaryId)
                        && secondaryId.ValueKind == JsonValueKind.String
                        && secondaryId.GetString() == "casino-empire")
                        BeginInvoke(new Action(OpenDetachedEmpire));
                    break;
                case "lobby.language.set" when activeMode is null && listening && ready:
                {
                    if (!root.TryGetProperty("id", out JsonElement languageId)
                        || languageId.ValueKind != JsonValueKind.String) break;
                    string? choice = languageId.GetString();
                    if (choice is "de" or "en")
                    {
                        runtime.SetLobbyLanguage(choice == "de"
                            ? UiLanguagePreference.German : UiLanguagePreference.English);
                        RefreshLobbySnapshot();
                    }
                    break;
                }
                case "lobby.settings.fullscreen" when activeMode is null && ready:
                case "host.fullscreen.toggle" when ready:
                    ToggleNativeFullscreen();
                    break;
                case "lobby.exit" when activeMode is null && ready:
                    BeginInvoke(new Action(Close));
                    break;
                case "lounge.ready" when activeMode == "chill-lounge":
                    if (!LoungeMessageVersion(root)) break;
                    listening = true;
                    RefreshGameSnapshot();
                    break;
                case "lounge.ui-ready" when activeMode == "chill-lounge" && listening:
                    if (!LoungeMessageVersion(root)) break;
                    ready = true;
                    watchdog.Stop();
                    loungeRefresh.Start();
                    loungeTowerRefresh.Start();
                    status.Text = "Chill Lounge ready: ten native games.";
                    RevealRouteWhenReady();
                    break;
                case "lounge.close" when activeMode == "chill-lounge" && ready:
                    if (LoungeMessageVersion(root))
                        BeginInvoke(new Action(ReturnToHome));
                    break;
                case "lounge.open" when activeMode == "chill-lounge" && listening && ready:
                    if (!LoungeMessageVersion(root)
                        || !root.TryGetProperty("id", out JsonElement loungeId)
                        || loungeId.ValueKind != JsonValueKind.String) break;
                    string? gameId = loungeId.GetString();
                    if (!ModernLoungeCatalog.Contains(gameId)) break;
                    if (practice != null) break;
                    runtime.OpenLoungeGame(gameId!);
                    RefreshGameSnapshot();
                    break;
                case "lounge.adventure.board-window" when activeMode == "chill-lounge"
                    && listening && ready:
                    if (LoungeMessageVersion(root))
                        BeginInvoke(new Action(OpenCaseBoardWindow));
                    break;
                case "lounge.bounce.observe" or "lounge.pinball.observe" or "lounge.billiards.observe" when activeMode == "chill-lounge" && listening && ready:
                {
                    NativeLoungeReply? billiardsReply = GameRuntime.ApplyLounge(message!, args.WebMessageAsJson);
                    if (billiardsReply is not null) { Post(billiardsReply.Type, billiardsReply.Data); RefreshGameSnapshot(); }
                    break;
                }
                case "lounge.mastery.exchange" when activeMode == "chill-lounge" && listening && ready:
                {
                    NativeLoungeReply? masteryReply = GameRuntime.ApplyLounge(message!, args.WebMessageAsJson);
                    if (masteryReply is not null) Post(masteryReply.Type, masteryReply.Data);
                    RefreshGameSnapshot();
                    break;
                }
                case "lounge.sudoku.command" or "lounge.solitaire.command" or
                    "lounge.word-search.command" or "lounge.memory.command" or
                    "lounge.jigsaw.command" or "lounge.adventure.command" or
                    "lounge.tower-defense.command" or "lounge.minesweeper.command" or "lounge.puzzle-studio.command" or "lounge.chess.command" or "lounge.jewels.command"
                    when activeMode == "chill-lounge" && listening && ready:
                {
                    NativeLoungeReply? reply = GameRuntime.ApplyLounge(
                        message!, args.WebMessageAsJson);
                    // Studio input stays locked until the authoritative board
                    // arrives; send it before acknowledging the command.
                    bool studioAction = message is "lounge.puzzle-studio.command" or "lounge.chess.command" or "lounge.jewels.command";
                    if (practice != null && reply != null && SuccessfulLoungeAction(reply.Data)
                        && root.TryGetProperty("action", out var exitAction) && exitAction.ValueKind == JsonValueKind.String
                        && exitAction.GetString()?.EndsWith(".exit", StringComparison.Ordinal) == true)
                    {
                        Post(reply.Type, reply.Data);
                        BeginInvoke(new Action(ReturnToHome));
                        break;
                    }
                    if (studioAction) RefreshGameSnapshot();
                    if (reply is not null)
                    {
                        Post(reply.Type, reply.Data);
                        if (SuccessfulLoungeAction(reply.Data)
                            && root.TryGetProperty("action", out JsonElement loungeAction)
                            && loungeAction.ValueKind == JsonValueKind.String)
                            hostAudio.PlayGameCue(activeMode,
                                loungeAction.GetString() == "studio.paint" ? "studio.mark" : loungeAction.GetString() ?? "", SoundEnabledForCurrentMode());
                    }
                    if (!studioAction) RefreshGameSnapshot();
                    loungeBoard?.RefreshBoard();
                    break;
                }
                case "empire.ready" when activeMode == "casino-empire":
                    listening = true;
                    RefreshGameSnapshot();
                    break;
                case "empire.ui-ready" when activeMode == "casino-empire" && listening:
                    if (!root.TryGetProperty("visitId", out JsonElement visit)
                        || visit.ValueKind != JsonValueKind.Number
                        || !visit.TryGetInt32(out int visitId) || visitId != 1) break;
                    ready = true;
                    watchdog.Stop();
                    empireRefresh.Start();
                    Post("empire.activated", new { VisitId = 1 });
                    Post("empire.visibility", new { Visible = true });
                    status.Text = "Casino Empire ready.";
                    RevealRouteWhenReady();
                    break;
                case "empire.refresh" when activeMode == "casino-empire" && listening:
                    RefreshGameSnapshot();
                    break;
                case "empire.close" when activeMode == "casino-empire":
                    BeginInvoke(new Action(ReturnToHome));
                    break;
                case "empire.dismiss-offline" when activeMode == "casino-empire":
                    RefreshGameSnapshot();
                    break;
                case "empire.command" when activeMode == "casino-empire" && listening && ready:
                {
                    EmpireModernCommand? command = EmpireModernProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || empireEpoch is null) break;
                    EmpireModernReply reply = empireEpoch.Execute(command, runtime.CommitEmpire);
                    Post("empire.result", reply);
                    status.Text = reply.Message;
                    if (reply.Success && command.Action == "building.upgrade")
                        hostAudio.PlayGameCue(activeMode, command.Action,
                            SoundEnabledForCurrentMode());
                    RefreshGameSnapshot();
                    break;
                }
                case "roulette.ready" when activeMode == "roulette":
                    listening = true;
                    Post("roulette.snapshot", GameRuntime.RouletteSnapshot());
                    break;
                case "roulette.ui-ready" when activeMode == "roulette" && listening:
                    ready = true;
                    watchdog.Stop();
                    status.Text = runtime.Status;
                    RevealRouteWhenReady();
                    break;
                case "roulette.close" when activeMode == "roulette" && ready:
                    BeginInvoke(new Action(ReturnToHome));
                    break;
                case "roulette.restart" when activeMode == "roulette" && listening && ready
                    && practice?.Pair is { Result.Length: > 0 } wheel && LoungeMessageVersion(root):
                    wheel.Reset();
                    wheel.Chips[0] = wheel.Chips[1] = 1000m;
                    wheel.Spins = 0;
                    Post("roulette.snapshot", GameRuntime.RouletteSnapshot());
                    break;
                case "roulette.spin" when activeMode == "roulette" && listening && ready:
                {
                    if (!root.TryGetProperty("roundId", out JsonElement rouletteId)
                        || rouletteId.ValueKind != JsonValueKind.String
                        || !Guid.TryParse(rouletteId.GetString(), out Guid roundId)
                        || roundId == Guid.Empty
                        || !root.TryGetProperty("bets", out JsonElement bets)) break;
                    Post("roulette.result", GameRuntime.ApplyRoulette(roundId, bets));
                    Post("roulette.snapshot", GameRuntime.RouletteSnapshot());
                    status.Text = runtime.Status;
                    break;
                }
                case "blackjack.ready" when activeMode == "blackjack":
                case "reels.ready" when activeMode == "reels":
                case "indian-ruby.ready" when activeMode == "indian-ruby":
                case "frankenstein.ready" when activeMode == "frankenstein":
                case "neon-vault.ready" when activeMode == "neon-vault":
                case "nine-lives.ready" when activeMode == "nine-lives":
                case "midnight-merge.ready" when activeMode == "midnight-merge":
                case "midnight-dice.ready" when activeMode == "midnight-dice":
                    listening = true;
                    RefreshGameSnapshot();
                    BeginInvoke(new Action(RefreshGameSnapshot));
                    break;
                case "blackjack.ui-ready" when activeMode == "blackjack":
                case "reels.ui-ready" when activeMode == "reels":
                case "indian-ruby.ui-ready" when activeMode == "indian-ruby":
                case "frankenstein.ui-ready" when activeMode == "frankenstein":
                case "neon-vault.ui-ready" when activeMode == "neon-vault":
                case "nine-lives.ui-ready" when activeMode == "nine-lives":
                case "midnight-merge.ui-ready" when activeMode == "midnight-merge":
                case "midnight-dice.ui-ready" when activeMode == "midnight-dice":
                    if (!listening) break;
                    ready = true;
                    watchdog.Stop();
                    status.Text = runtime.Status;
                    RevealRouteWhenReady();
                    if (activeMode == "midnight-dice") _ = AdvanceDiceAiIfNeededAsync();
                    break;
                case "blackjack.refresh" when activeMode == "blackjack":
                case "reels.refresh" when activeMode == "reels":
                case "indian-ruby.refresh" when activeMode == "indian-ruby":
                case "frankenstein.refresh" when activeMode == "frankenstein":
                case "neon-vault.refresh" when activeMode == "neon-vault":
                case "nine-lives.refresh" when activeMode == "nine-lives":
                case "midnight-merge.refresh" when activeMode == "midnight-merge":
                case "midnight-dice.refresh" when activeMode == "midnight-dice":
                    RefreshGameSnapshot();
                    break;
                case "blackjack.close" when activeMode == "blackjack":
                case "reels.close" when activeMode == "reels":
                case "indian-ruby.close" when activeMode == "indian-ruby":
                case "frankenstein.close" when activeMode == "frankenstein":
                case "neon-vault.close" when activeMode == "neon-vault":
                case "nine-lives.close" when activeMode == "nine-lives":
                case "midnight-merge.close" when activeMode == "midnight-merge":
                case "midnight-dice.close" when activeMode == "midnight-dice":
                    BeginInvoke(new Action(ReturnToHome));
                    break;
                case "blackjack.command" when activeMode == "blackjack" && listening && ready:
                {
                    BlackjackModernCommand? command = BlackjackModernProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || blackjackEpoch is null) break;
                    BlackjackModernReply reply = blackjackEpoch.Execute(command, GameRuntime.ApplyBlackjack);
                    Post("blackjack.result", reply);
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "reels.command" when activeMode == "reels" && listening && ready:
                {
                    ModernReelsCommand? command = ModernReelsProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || reelsEpoch is null) break;
                    ModernReelsReply reply = reelsEpoch.Execute(command, runtime.ApplyReels);
                    Post("reels.result", reply);
                    if (reply.Success && command.Action is not ("sound.set" or "animations.set"))
                        hostAudio.PlayGameCue(activeMode, command.Action, SoundEnabledForCurrentMode());
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "indian-ruby.command" when activeMode == "indian-ruby" && listening && ready:
                {
                    ModernIndianRubyCommand? command = ModernIndianRubyProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || rubyEpoch is null) break;
                    ModernIndianRubyReply reply = rubyEpoch.Execute(command, runtime.ApplyIndianRuby);
                    Post("indian-ruby.result", reply);
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "frankenstein.command" when activeMode == "frankenstein" && listening && ready:
                {
                    LabCommand? command = LabProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || labEpoch is null) break;
                    LabReply reply = labEpoch.Execute(command, runtime.ApplyLab);
                    Post("frankenstein.result", reply);
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "neon-vault.command" when activeMode == "neon-vault" && listening && ready:
                {
                    ModernNeonVaultCommand? command = ModernNeonVaultProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || neonEpoch is null) break;
                    ModernNeonVaultReply reply = neonEpoch.Execute(command, runtime.ApplyNeonVault);
                    Post("neon-vault.result", reply);
                    if (reply.Success && command.Action is not ("sound.set" or "animations.set"))
                        hostAudio.PlayGameCue(activeMode, command.Action, SoundEnabledForCurrentMode());
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "nine-lives.command" when activeMode == "nine-lives" && listening && ready:
                {
                    ModernNineLivesCommand? command = ModernNineLivesProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || nineEpoch is null) break;
                    ModernNineLivesReply reply = nineEpoch.Execute(command, runtime.ApplyNineLives);
                    Post("nine-lives.result", reply);
                    if (reply.Success && command.Action is not ("sound.set" or "animations.set"))
                        hostAudio.PlayGameCue(activeMode, command.Action, SoundEnabledForCurrentMode());
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "midnight-merge.command" when activeMode == "midnight-merge" && listening && ready:
                {
                    ModernMergeCommand? command = ModernMergeProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || mergeEpoch is null) break;
                    ModernMergeReply reply = mergeEpoch.Execute(command,
                        runtime.MergeRevision, runtime.ApplyMerge);
                    Post("midnight-merge.result", reply);
                    if (reply.Success && command.Action is not ("sound.set" or "animations.set"))
                        hostAudio.PlayGameCue(activeMode, command.Action, SoundEnabledForCurrentMode());
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    break;
                }
                case "midnight-dice.command" when activeMode == "midnight-dice" && listening && ready:
                {
                    ModernDiceCommand? command = ModernDiceProtocol.Parse(args.WebMessageAsJson);
                    if (command is null || diceEpoch is null) break;
                    long previousRevision = diceEpoch.Revision;
                    ModernDiceReply reply = diceEpoch.Execute(command, GameRuntime.ApplyDice);
                    // Queue the original PCM cue immediately before posting the
                    // committed snapshot. The buffered device and WebView start
                    // from the same commit; replayed receipts must stay silent.
                    if (reply.Success && diceEpoch.Revision > previousRevision
                        && command.Action is not ("sound.set" or "animations.set" or "music.set"))
                        hostAudio.PlayGameCue(activeMode, command.Action, SoundEnabledForCurrentMode());
                    Post("midnight-dice.result", reply);
                    status.Text = reply.Message;
                    RefreshGameSnapshot();
                    if (GameRuntime.DiceWaiting) _ = AdvanceDiceAiIfNeededAsync();
                    break;
                }
                case "neon-vault.recover" when activeMode == "neon-vault" && listening && ready:
                case "nine-lives.recover" when activeMode == "nine-lives" && listening && ready:
                case "midnight-merge.recover" when activeMode == "midnight-merge" && listening && ready:
                case "midnight-dice.recover" when activeMode == "midnight-dice" && listening && ready:
                    ScheduleFailure("The game requested WebView2 recovery.");
                    break;
                // Browser presentation cues cannot settle a second spin.
                case "reels.reel-stop" when activeMode == "reels" && ready:
                case "neon-vault.reel-stop" when activeMode == "neon-vault" && ready:
                case "nine-lives.reel-stop" when activeMode == "nine-lives" && ready:
                    PlayStopOnce(activeMode, root);
                    break;
                case "reels.animation-complete" when activeMode == "reels" && ready:
                case "neon-vault.animation-complete" when activeMode == "neon-vault" && ready:
                case "nine-lives.animation-complete" when activeMode == "nine-lives" && ready:
                    PlayResultOnce(activeMode, root);
                    break;
                case "neon-vault.feature-impact" when activeMode == "neon-vault" && ready:
                    if (runtime.NeonAudioResult is { } impact
                        && MatchesSpinMessage(root, impact.SpinId, out _))
                        hostAudio.PlayNeonFeature(impact, SoundEnabledForCurrentMode());
                    break;
                case "nine-lives.feature-impact" when activeMode == "nine-lives" && ready:
                    if (runtime.NineAudioResult is { } feature
                        && MatchesSpinMessage(root, feature.SpinId, out _))
                        hostAudio.PlayGameCue(activeMode, "feature-impact", SoundEnabledForCurrentMode());
                    break;
            }
            if (activeMode is null && listening && ready)
                HandleLobbyAction(message ?? string.Empty, root);
            else if (ready && message is "reels.command" or "indian-ruby.command" or "frankenstein.command" or "neon-vault.command"
                or "nine-lives.command" or "midnight-merge.command"
                or "lounge.sudoku.command" or "lounge.solitaire.command"
                or "lounge.word-search.command" or "lounge.memory.command"
                or "lounge.jigsaw.command" or "lounge.adventure.command"
                or "lounge.tower-defense.command" or "lounge.minesweeper.command" or "lounge.puzzle-studio.command" or "lounge.chess.command" or "lounge.jewels.command")
                hostAudio.Update(activeMode, GameRuntime.Preferences);
            else if (ready && activeMode == "midnight-dice" && message == "midnight-dice.command"
                && root.TryGetProperty("action", out JsonElement diceAction)
                && diceAction.ValueKind == JsonValueKind.String
                && diceAction.GetString() is "music.set" or "sound.set" or "animations.set")
                hostAudio.Update(activeMode, GameRuntime.Preferences);
        }
        catch (JsonException) { }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidDataException or InvalidOperationException or OverflowException)
        {
            if (activeMode == "chill-lounge")
                FailBrowser("Native Lounge save or gameplay error: " + ex.Message);
        }
    }

}
