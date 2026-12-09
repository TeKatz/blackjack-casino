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
    internal void OpenLounge()
    {
        if (disposed || HandInProgress || ManorRequiresRestart
            || rouletteRequiresRestart || loungeRequiresRestart)
            throw new InvalidOperationException("Finish the active game or recover the save first.");
        lounge ??= new NativeLoungeRuntime(this);
    }

    internal void CloseLounge()
    {
        if (lounge is null) return;
        try { lounge.Close(); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidDataException)
        {
            loungeRequiresRestart = true;
            status = "Lounge save interrupted: " + ex.Message;
        }
        finally { lounge = null; }
    }

    internal void OpenLoungeGame(string gameId) =>
        (lounge ?? throw new InvalidOperationException("Lounge not started.")).Open(gameId);

    internal object LoungeSnapshot(bool boardOnly = false) =>
        (lounge ?? throw new InvalidOperationException("Lounge not started.")).Snapshot(boardOnly);

    internal NativeLoungeReply? ApplyLounge(string type, string json, bool boardOnly = false) =>
        lounge?.Execute(type, json, boardOnly);

    internal bool LoungeCanOpenCaseBoard => lounge?.CanOpenBoard ?? false;
    internal void SetLoungeBoardWindow(bool open) => lounge?.SetBoardWindow(open);

    internal bool TickLounge() => lounge?.Tick() ?? false;
    internal bool TickLoungeTower() => lounge?.TickTower() ?? false;

    internal void UpdateLoungePreferences(Func<AppPreferences, AppPreferences> change)
    {
        if (disposed || loungeRequiresRestart) throw new InvalidOperationException("Lounge recovery required.");
        AppPreferences previous = Preferences;
        try
        {
            Preferences = change(Preferences);
            Persist();
        }
        catch
        {
            Preferences = previous;
            loungeRequiresRestart = true;
            throw;
        }
    }

    // In-progress Nonogram marks change only preferences, never profile facts,
    // currency or statistics. Keep the durable atomic preferences write, but
    // avoid serializing/flushing the unrelated full profile for every batch.
    internal void SaveNonogramPaint(BlackjackCasino.Core.LoungePuzzles.PuzzleStudioProgress progress)
    {
        if(disposed||ManorRequiresRestart||rouletteRequiresRestart||loungeRequiresRestart||scratchcardRequiresRestart)
            throw new InvalidOperationException("Lounge recovery required.");
        AppPreferences candidate=Preferences with {LoungePuzzles=progress,Bankroll=Bankroll};
        try
        {
            PlayerStateStore.SaveOrThrow(candidate,directory);
            Preferences=candidate;
        }
        catch
        {
            loungeRequiresRestart=true;
            throw;
        }
    }

    internal void SaveLoungeProfile()
    {
        if (disposed || loungeRequiresRestart) throw new InvalidOperationException("Lounge recovery required.");
        try
        {
            loungeJournal.Commit(Preferences with { Bankroll = Bankroll }, Profile);
        }
        catch
        {
            loungeRequiresRestart = true;
            throw;
        }
    }

    internal void CommitLobbyAggregate(AppPreferences preferences, PlayerProfileState profile)
    {
        if (disposed || ManorRequiresRestart || rouletteRequiresRestart || loungeRequiresRestart)
            throw new InvalidOperationException("Player transaction recovery requires restart.");
        if (preferences.Bankroll < 0m)
            throw new ArgumentOutOfRangeException(nameof(preferences));
        try
        {
            loungeJournal.Commit(preferences, profile);
            progression.AdoptManorProfile(profile);
            table.Session.ResetBankroll(preferences.Bankroll);
            Preferences = preferences;
        }
        catch
        {
            loungeRequiresRestart = true;
            throw;
        }
    }

    internal void CreditLoungeWallet(decimal amount)
    {
        if (amount < 0m) throw new ArgumentOutOfRangeException(nameof(amount));
        AppPreferences candidate = Preferences with { Bankroll = checked(Bankroll + amount) };
        CommitLobbyAggregate(candidate, Profile);
    }

    internal void SaveLoungeAward(ProgressionAward award)
    {
        if (award == ProgressionAward.None) return;
        if (disposed || loungeRequiresRestart) throw new InvalidOperationException("Lounge recovery required.");
        try
        {
            decimal newBankroll = checked(Bankroll + award.BankrollEarned);
            AppPreferences candidate = Preferences with { Bankroll = newBankroll };
            // Wallet and all reward receipt IDs live in the SAME durable aggregate.
            loungeJournal.Commit(candidate, Profile);
            table.Session.ResetBankroll(newBankroll);
            Preferences = candidate;
        }
        catch
        {
            loungeRequiresRestart = true;
            throw;
        }
    }

}
