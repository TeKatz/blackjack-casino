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
    internal bool ManorRequiresRestart => manorGame?.RequiresRestart == true;

    internal void OpenManor()
    {
        if (disposed || HandInProgress)
            throw new InvalidOperationException("Finish the Blackjack hand before Midnight Manor.");
        AccountCompletedRound();
        if (manorGame?.RequiresRestart == true)
            throw new InvalidOperationException(
                "Manor journal recovery requires restarting the native shell.");
        if (manorController is null)
        {
            manorController = new ManorController(Preferences, Bankroll, progression, committed =>
            {
                // The Manor journal holds the wallet and profile together before
                // either native mirror or visible bankroll can be replaced.
                table.Session.ResetBankroll(committed.Bankroll);
                Preferences = committed;
            }, new ManorPersistence(directory));
            manorGame = new ManorModernGameService(manorController);
        }
        status = "Midnight Manor ready.";
    }

    internal ManorPreviewProtocol.Snapshot ManorSnapshot()
        => manorGame?.Snapshot()
            ?? throw new InvalidOperationException("Midnight Manor is not active.");

    internal ManorPreviewProtocol.Snapshot ApplyManor(ManorPreviewProtocol.Command command)
    {
        if (disposed || manorGame is null)
            throw new InvalidOperationException("Midnight Manor is not active.");
        ManorPreviewProtocol.Snapshot reply = manorGame.Execute(command);
        status = "Midnight Manor checkpoint committed.";
        return reply;
    }

    internal void CloseManor(bool interrupted = false)
    {
        if (manorController is null) return;
        // Do not override a potentially newer committed Manor journal with
        // a stale ordinary player-state checkpoint when saving was uncertain.
        if (manorGame?.RequiresRestart == true) return;
        Preferences = manorController.Preferences;
        if (!interrupted)
        {
            manorController = null;
            manorGame = null;
        }
        Persist();
    }

}
