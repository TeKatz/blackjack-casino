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
    internal object RouletteSnapshot()
    {
        AreaPresentationSettings area = Preferences.Presentation("roulette");
        return new
        {
            Bankroll = Bankroll.ToString("C2", CultureInfo.GetCultureInfo("en-US")),
            BankrollValue = Bankroll,
            Language = Preferences.Language == UiLanguagePreference.German ? "de" : "en",
            Motion = area.AnimationsEnabled,
            Sound = area.SoundEnabled,
        };
    }

    internal object ApplyRoulette(Guid roundId, JsonElement rawBets)
    {
        object Reject(string message) => new { RoundId = roundId, Success = false, Message = message };
        if (disposed || rouletteRequiresRestart || ManorRequiresRestart)
            return Reject("Casino save recovery requires restart.");
        if (roundId == Guid.Empty) return Reject("Invalid round ID.");
        if (rouletteJournal.TryReceipt(roundId, out NativeRouletteReceipt? replay))
            return replay!;
        if (HandInProgress || rawBets.ValueKind != JsonValueKind.Array
            || rawBets.GetArrayLength() is < 1 or > 100)
            return Reject("Finish the current game or use valid roulette bets.");

        var bets = new List<RouletteBet>();
        foreach (JsonElement bet in rawBets.EnumerateArray())
        {
            if (bet.ValueKind != JsonValueKind.Object
                || !bet.TryGetProperty("key", out JsonElement key)
                || key.ValueKind != JsonValueKind.String
                || !bet.TryGetProperty("amount", out JsonElement amount)
                || amount.ValueKind != JsonValueKind.Number
                || !amount.TryGetDecimal(out decimal stake))
                return Reject("Invalid roulette bet.");
            bets.Add(new RouletteBet(key.GetString()!, stake));
        }

        RouletteResult result;
        try { result = Roulette.Settle(bets, Bankroll, Roulette.Draw()); }
        catch (Exception ex) when (ex is ArgumentException or OverflowException)
        { return Reject(ex.Message); }

        AppPreferences candidate = Preferences with { Bankroll = result.Bankroll };
        try
        {
            // Persist the pre-settlement Vault watermark before the first receipt
            // of a newly supported source. Recovery can then credit its delta.
            if (Profile.Vault.ObservedRouletteWager is not null)
                SaveProfileToDisk(directory, Profile);
            NativeRouletteReceipt receipt = rouletteJournal.Commit(roundId, result, candidate, bets: bets);
            SyncRouletteChallenges();
            table.Session.ResetBankroll(result.Bankroll);
            table.NormalizeBet();
            Preferences = candidate;
            status = "Roulette settlement committed.";
            Persist();
            return receipt;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or JsonException or InvalidDataException or InvalidOperationException)
        {
            rouletteRequiresRestart = true;
            status = "Roulette checkpoint uncertain. Restart the casino before another wager.";
            return Reject(status + " " + ex.Message);
        }
    }

    internal object BlackjackSnapshot() => BlackjackModernSnapshot.Create(
        table.Session, table.SelectedBet, table.PlayMode == PlayModePreference.FullTable,
        table.AiSeatCount, table.CurrentPreset.ToString(), table.Theme.ToString(),
        Profile.EquippedCardSetId, table.SoundEnabled, table.AnimationsEnabled,
        status, Preferences.Language == UiLanguagePreference.German ? "de" : "en");

    internal (bool Success, string Message) ApplyBlackjack(BlackjackModernCommand command)
    {
        if (disposed) return (false, "Casino session is closed.");
        if (command.Action is "mode.set" or "seats.set" or "preset.set" or "rules.custom.set")
            AccountCompletedRound();

        BlackjackTableActionResult result = table.Apply(command);
        if (!result.Success) return (false, result.Message);
        status = result.Message;
        if (result.RoundChanged && table.Session.CurrentRound is { } round)
        {
            status = round.Phase switch
            {
                RoundPhase.InsuranceDecision => "Insurance decision required.",
                RoundPhase.PlayerTurn => result.Message,
                RoundPhase.Settled => $"Round settled: {round.Result!.TotalNet.ToString(CultureInfo.InvariantCulture)}.",
                _ => result.Message,
            };
        }
        AccountCompletedRound();
        Persist();
        return (true, status);
    }

    private void AccountCompletedRound()
    {
        if (table.Session.History.Count == 0) return;
        ProgressionAward award = progression.ProcessRound(table.Session.History[^1]);
        if (award.BankrollEarned > 0m)
            table.Session.CreditBankroll(award.BankrollEarned);
    }

}
