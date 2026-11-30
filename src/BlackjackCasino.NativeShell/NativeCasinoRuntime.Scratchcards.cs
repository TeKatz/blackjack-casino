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
    internal bool RouletteRequiresRestart => rouletteRequiresRestart;
    internal bool ScratchcardRequiresRestart => scratchcardRequiresRestart;

    internal object ScratchcardSnapshot() => new
    {
        Price = ScratchcardRules.TicketPrice,
        Games = ScratchcardRules.Games,
        Bankroll,
        Ticket = scratchcardJournal.Latest,
        RecoveryRequired = scratchcardRequiresRestart || rouletteRequiresRestart || ManorRequiresRestart,
    };

    internal (bool Success, string Message) BuyScratchcard(
        Guid id, string gameId = ScratchcardRules.LuckySevensId)
    {
        if (disposed || scratchcardRequiresRestart || rouletteRequiresRestart || ManorRequiresRestart)
            return (false, "Casino recovery is required before buying another ticket.");
        if (id == Guid.Empty) return (false, "Invalid ticket ID.");
        ScratchcardGame? game = ScratchcardRules.FindGame(gameId);
        if (game is null) return (false, "Unknown scratchcard game.");
        if (scratchcardJournal.Find(id) is { } previous)
            return previous.GameId == game.Id
                ? (true, "Existing ticket restored.")
                : (false, "Ticket ID belongs to another scratchcard game.");
        if (HandInProgress) return (false, "Finish the current Blackjack hand first.");
        if (scratchcardJournal.Latest is { Collected: false })
            return (false, "Collect your previous ticket before buying another.");
        if (Bankroll < game.Price)
            return (false, "Insufficient bankroll for this scratchcard.");
        try
        {
            ScratchcardTicket ticket = scratchcardJournal.Purchase(
                id, Preferences with { Bankroll = Bankroll }, gameId: game.Id);
            table.Session.ResetBankroll(ticket.BankrollAfter);
            table.NormalizeBet();
            Preferences = Preferences with { Bankroll = ticket.BankrollAfter };
            status = "Scratchcard purchased.";
            return (true, status);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or JsonException or InvalidDataException or InvalidOperationException or OverflowException)
        {
            scratchcardRequiresRestart = true;
            status = "Scratchcard transaction uncertain; restart the casino.";
            return (false, status + " " + ex.Message);
        }
    }

    internal (bool Success, string Message) CollectScratchcard(Guid id)
    {
        if (disposed || scratchcardRequiresRestart || rouletteRequiresRestart || ManorRequiresRestart)
            return (false, "Casino recovery is required before collecting.");
        if (id == Guid.Empty) return (false, "Invalid ticket ID.");
        ScratchcardTicket? current = scratchcardJournal.Latest;
        if (current?.TicketId != id) return (false, "Unknown or older scratchcard.");
        if (current.Collected) return (true, "Ticket already collected.");
        try
        {
            ScratchcardTicket ticket = scratchcardJournal.Collect(
                id, Preferences with { Bankroll = Bankroll });
            table.Session.ResetBankroll(ticket.BankrollAfter);
            table.NormalizeBet();
            Preferences = Preferences with { Bankroll = ticket.BankrollAfter };
            SyncScratchcardChallenges();
            status = ticket.Prize > 0m ? "Scratchcard payout collected." : "Scratchcard completed.";
            return (true, status);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or JsonException or InvalidDataException or InvalidOperationException or OverflowException)
        {
            scratchcardRequiresRestart = true;
            status = "Scratchcard payout uncertain; restart the casino.";
            return (false, status + " " + ex.Message);
        }
    }

}
