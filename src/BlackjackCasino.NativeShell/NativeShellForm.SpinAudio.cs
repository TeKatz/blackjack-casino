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
    private static bool MatchesSpinMessage(JsonElement root, Guid expected, out int reel)
    {
        reel = -1;
        if (!root.TryGetProperty("spinId", out JsonElement raw)
            || raw.ValueKind != JsonValueKind.String
            || !Guid.TryParse(raw.GetString(), out Guid actual)
            || actual != expected) return false;
        if (root.TryGetProperty("reel", out JsonElement index))
        {
            if (index.ValueKind != JsonValueKind.Number
                || !index.TryGetInt32(out reel)) return false;
        }
        return true;
    }

    private void PlayStopOnce(string? mode, JsonElement root)
    {
        Guid? active = mode switch
        {
            "reels" => runtime.ReelsAudioResult?.SpinId,
            "neon-vault" => runtime.NeonAudioResult?.SpinId,
            "nine-lives" => runtime.NineAudioResult?.SpinId,
            _ => null,
        };
        if (active is not Guid id || !MatchesSpinMessage(root, id, out int index))
            return;
        int reelCount = mode == "neon-vault" ? 5 : 3;
        if (index < 0 || index >= reelCount) return;
        HashSet<int> stopped = mode switch
        {
            "reels" => reelsStoppedAudio,
            "neon-vault" => neonStoppedAudio,
            _ => nineStoppedAudio,
        };
        Guid? last = mode switch
        {
            "reels" => reelsStopSpin,
            "neon-vault" => neonStopSpin,
            _ => nineStopSpin,
        };
        if (last != id)
        {
            stopped.Clear();
            if (mode == "reels") reelsStopSpin = id;
            else if (mode == "neon-vault") neonStopSpin = id;
            else nineStopSpin = id;
        }
        if (stopped.Add(index))
            hostAudio.PlayGameCue(mode, "reel-stop", SoundEnabledForCurrentMode());
    }

    private void PlayResultOnce(string? mode, JsonElement root)
    {
        bool enabled = SoundEnabledForCurrentMode();
        switch (mode)
        {
            case "reels" when runtime.ReelsAudioResult is { } reels
                && MatchesSpinMessage(root, reels.SpinId, out _)
                && reelsCompletedAudio != reels.SpinId:
                reelsCompletedAudio = reels.SpinId;
                hostAudio.PlayReelsOutcome(reels, enabled);
                break;
            case "neon-vault" when runtime.NeonAudioResult is { } neon
                && MatchesSpinMessage(root, neon.SpinId, out _)
                && neonCompletedAudio != neon.SpinId:
                neonCompletedAudio = neon.SpinId;
                hostAudio.PlayNeonOutcome(neon, enabled);
                break;
            case "nine-lives" when runtime.NineAudioResult is { } nine
                && MatchesSpinMessage(root, nine.SpinId, out _)
                && nineCompletedAudio != nine.SpinId:
                nineCompletedAudio = nine.SpinId;
                hostAudio.PlayNineOutcome(nine, enabled);
                break;
        }
    }

    private bool SoundEnabledForCurrentMode()
    {
        string area = activeMode switch
        {
            null => "lobby",
            "reels" => "midnight-reels",
            "midnight-dice" => "kniffel",
            _ => activeMode,
        };
        return runtime.Preferences.SoundEnabled
            && runtime.Preferences.Presentation(area).SoundEnabled;
    }

}
