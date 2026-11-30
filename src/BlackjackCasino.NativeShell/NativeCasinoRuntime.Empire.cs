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
    internal void OpenEmpire()
    {
        if (disposed || HandInProgress || ManorRequiresRestart || rouletteRequiresRestart)
            throw new InvalidOperationException("Finish the active game before opening Empire.");
        empire.Start(DateTimeOffset.UtcNow);
        empire.Accrue(DateTimeOffset.UtcNow);
        Persist();
        status = "Casino Empire clicker ready.";
    }

    internal void CloseEmpire()
    {
        if (disposed || !empire.Started) return;
        empire.Accrue(DateTimeOffset.UtcNow);
        Persist();
    }

    internal object EmpireSnapshot(bool detached = false) => new
    {
        Language = Preferences.Language == UiLanguagePreference.German ? "de" : "en",
        AnimationsEnabled = Preferences.Presentation("casino-empire").AnimationsEnabled,
        SoundEnabled = Preferences.Presentation("casino-empire").SoundEnabled,
        Detached = detached,
        Economy = EmpireModernSnapshot.Create(empire),
    };

    internal EmpireActionResult CommitEmpire(EmpireModernCommand command)
    {
        if (disposed || ManorRequiresRestart || rouletteRequiresRestart || HandInProgress)
            return new(false, "Finish the active game or recover the save before playing Empire.");
        try
        {
            EmpireActionResult result = empire.Transact(
                candidate => EmpireModernProtocol.Apply(candidate, command, DateTimeOffset.UtcNow),
                newState =>
                {
                    var preferences = Preferences with { Empire = newState, Bankroll = Bankroll };
                    PlayerStateStore.SaveOrThrow(preferences, directory);
                    Preferences = preferences;
                });
            SyncEmpireChallenges();
            status = result.Message;
            return result;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or OverflowException or InvalidOperationException)
        {
            status = "Empire action was not saved. Refresh the game.";
            return new(false, status + " " + ex.Message);
        }
    }

    internal void TickEmpire()
    {
        if (disposed || !empire.Started || ManorRequiresRestart || rouletteRequiresRestart)
            return;
        empire.Accrue(DateTimeOffset.UtcNow);
    }

}
