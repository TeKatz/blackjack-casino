using BlackjackCasino.Core;
using System.Globalization;
using System.Text.Json;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    private LabSpin? labLast;
    private decimal labBet = 25m;

    internal void OpenLab()
    {
        if (disposed || HandInProgress) throw new InvalidOperationException("Finish the current hand first.");
        AccountCompletedRound();
        labBet = Frankenstein.Bets.Where(b => b <= Bankroll).DefaultIfEmpty(1m)
            .OrderBy(b => Math.Abs(b - labBet)).First();
        labLast = null;
        status = "Frankenstein";
    }

    internal object LabSnapshot()
    {
        var settings = Preferences.Presentation("frankenstein");
        var spin = labLast;
        return new
        {
            German = Preferences.Language == UiLanguagePreference.German,
            settings.SoundEnabled, settings.AnimationsEnabled,
            Bankroll = Bankroll.ToString(CultureInfo.InvariantCulture), Bet = labBet,
            Frankenstein.Bets, Frankenstein.Lines, Frankenstein.Paytable,
            Profile.Frankenstein.Coins, Profile.Frankenstein.AverageBet,
            Sample = Profile.Frankenstein.RecentBets.Count, Frankenstein.Price, Frankenstein.CoinPercent,
            Profile.Frankenstein.Spins, Profile.Frankenstein.BiggestPayout,
            Last = spin is null ? null : new
            {
                spin.Id, spin.Purchased, spin.CoinCells, spin.Bet, spin.Bonus, spin.Payout, spin.Pulses,
                Grid = spin.Grid.Select(s => (int)s).ToArray(),
                Wins = spin.Wins.Select(w => new { w.Line, w.Count, w.Amount }).ToArray(),
            },
        };
    }

    internal (bool Success, string Message) ApplyLab(LabCommand command)
    {
        if (disposed || HandInProgress || ManorRequiresRestart || rouletteRequiresRestart
            || loungeRequiresRestart || scratchcardRequiresRestart) return (false, "Restart required.");
        try
        {
            switch (command.Action)
            {
                case "bet.set":
                    if (!decimal.TryParse(command.Value, NumberStyles.None, CultureInfo.InvariantCulture,
                        out decimal bet) || !Frankenstein.Bets.Contains(bet) || bet > Bankroll)
                        return (false, "Invalid wager.");
                    labBet = bet;
                    break;
                case "sound.set":
                case "animations.set":
                    var settings = Preferences.Presentation("frankenstein");
                    settings = command.Action == "sound.set"
                        ? settings with { SoundEnabled = command.Value == "true" }
                        : settings with { AnimationsEnabled = command.Value == "true" };
                    var preferences = Preferences.WithPresentation("frankenstein", settings);
                    PlayerStateStore.SaveOrThrow(preferences with { Bankroll = Bankroll }, directory);
                    Preferences = preferences;
                    break;
                case "bonus.buy":
                    if (Profile.Frankenstein.Coins < Frankenstein.Price || Profile.Frankenstein.AverageBet <= 0m)
                        return (false, "Laboratory bonus unavailable.");
                    var purchase = ManorPersistence.Clone(Profile);
                    var feature = Frankenstein.Purchase(purchase.Frankenstein);
                    CommitLobbyAggregate(Preferences with { Bankroll = Bankroll + feature.Payout }, purchase);
                    labLast = feature;
                    break;
                case "spin":
                    if (labBet > Bankroll) return (false, "Insufficient credits.");
                    LabSpin spin = Frankenstein.Spin(Bankroll, labBet, Profile.Frankenstein.AdaptiveBalance ?? new());
                    var candidate = ManorPersistence.Clone(Profile);
                    new SlotProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Process(spin);
                    CasinoVaultService.SyncFromStatistics(candidate);
                    CommitLobbyAggregate(Preferences with { Bankroll = Bankroll - labBet + spin.Payout }, candidate);
                    labLast = spin;
                    break;
                default: return (false, "Unsupported command.");
            }
            return (true, "OK");
        }
        catch (Exception ex) when (ex is IOException or InvalidOperationException or UnauthorizedAccessException
            or JsonException or OverflowException or ArgumentException)
        {
            return (false, "Could not commit. Restart to recover.");
        }
    }
}
