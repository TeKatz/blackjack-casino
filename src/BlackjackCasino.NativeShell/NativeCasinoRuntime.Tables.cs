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
        decimal cash = Pair is { } pair ? pair.Chips[pair.Turn] : Bankroll;
        return new
        {
            Bankroll = cash.ToString("C2", CultureInfo.GetCultureInfo("en-US")),
            BankrollValue = cash,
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

        if (Pair != null) return SpinTogether(Pair, roundId, bets);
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

    private static object SpinTogether(LocalPlay pair, Guid id, List<RouletteBet> bets)
    {
        if (pair.SpinsById.TryGetValue(id, out var saved)) return saved;
        object Remember(object reply) => pair.SpinsById[id] = reply;
        try
        {
            if (pair.Result != "") return new { RoundId = id, Success = false, Message = "Match complete." };
            if (pair.Locked == null)
            {
                // Validate with the normal rules before handing the table over. No draw yet.
                Roulette.Settle(bets, pair.Chips[pair.Turn], 0);
                pair.Locked = bets;
                pair.Pass();
                return Remember(new { RoundId = id, Locked = true });
            }
            int seat = pair.Turn, other = 1 - seat;
            int number = Roulette.Draw();
            var a = Roulette.Settle(pair.Locked, pair.Chips[other], number);
            var b = Roulette.Settle(bets, pair.Chips[seat], number);
            pair.Chips[other] = a.Bankroll;
            pair.Chips[seat] = b.Bankroll;
            pair.Locked = null;
            pair.Spins++;
            bool team = pair.Mode == "roulette";
            if (team && pair.Chips.Sum() >= 3000) pair.Result = "won";
            else if (pair.Spins >= 10 || pair.Chips.Min() < Roulette.Minimum)
                pair.Result = team ? "lost" : pair.Chips[0] == pair.Chips[1] ? "draw" :
                    pair.Chips[0] > pair.Chips[1] ? "first" : "second";
            return Remember(new { RoundId = id, Success = true, Number = number,
                Stake = a.Stake + b.Stake, Return = a.Return + b.Return, Net = a.Net + b.Net,
                Bankroll = b.Bankroll });
        }
        catch (Exception ex) when (ex is ArgumentException or OverflowException)
        { return new { RoundId = id, Success = false, Message = ex.Message }; }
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

        if (Pair is { Mode: "blackjack" } seats)
        {
            if (command.Action == "bankroll.reset" && !HandInProgress)
            {
                seats.Chips[0] = seats.Chips[1] = 1000m;
                seats.FirstBet = null;
                seats.Reset();
                table.Session.ResetBankroll(2000m);
                table.NormalizeBet();
                return (true, "Table reset.");
            }
            if (command.Action == "deal" && !HandInProgress)
            {
                decimal bet = table.SelectedBet;
                if (bet < table.CurrentRules.MinimumBet || bet > Math.Min(seats.Chips[seats.Turn], table.CurrentRules.MaximumBet))
                    return (false, "Choose an affordable wager.");
                if (seats.FirstBet is not decimal first)
                {
                    seats.FirstBet = bet;
                    seats.Pass();
                    return (true, "Second seat to bet.");
                }
                table.Session.StartRound(first, bet);
                seats.FirstBet = null;
                UpdateSeats(seats, table.Session.CurrentRound!);
                return (true, "Cards dealt.");
            }
            if (seats.FirstBet != null && command.Action is "preset.set" or "rules.custom.set" or "mode.set" or "seats.set")
                return (false, "Finish both bets first.");
            if (command.Action is "double" or "split" && table.Session.CurrentRound is { ActiveHand: { } active } turn)
            {
                decimal committed = turn.PlayerHands.Where((_, i) => (i < turn.SecondSeatStart ? 0 : 1) == seats.Turn).Sum(h => h.Bet);
                if (committed + active.Bet > seats.Chips[seats.Turn]) return (false, "Insufficient seat balance.");
            }
        }
        BlackjackTableActionResult result = table.Apply(command);
        if (!result.Success) return (false, result.Message);
        status = result.Message;
        if (result.RoundChanged && table.Session.CurrentRound is { } round)
        {
            if (Pair is { Mode: "blackjack" } local) UpdateSeats(local, round);
            else if (Pair != null && command.Action is "deal" or "hit" or "stand" or "double" or "split" or "surrender" or "insurance.take" or "insurance.decline")
                Pair.Pass();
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

    private static void UpdateSeats(LocalPlay pair, BlackjackRound round)
    {
        pair.Boundary = round.SecondSeatStart;
        pair.Turn = round.ActiveHandIndex < pair.Boundary ? 0 : 1;
        if (round.Result == null) return;
        foreach (var hand in round.Result.Hands)
            pair.Chips[hand.HandIndex < pair.Boundary ? 0 : 1] += hand.Net;
        pair.Turn = 0;
    }

    private void AccountCompletedRound()
    {
        if (Pair != null || table.Session.History.Count == 0) return;
        ProgressionAward award = progression.ProcessRound(table.Session.History[^1]);
        if (award.BankrollEarned > 0m)
            table.Session.CreditBankroll(award.BankrollEarned);
    }

}
