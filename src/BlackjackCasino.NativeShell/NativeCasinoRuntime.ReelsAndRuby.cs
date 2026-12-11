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
    internal void OpenReels()
    {
        if (disposed || HandInProgress)
            throw new InvalidOperationException("Finish the Blackjack hand before visiting Reels.");
        AccountCompletedRound();
        // Recreating the WebView2 page after a browser fault must not reset
        // a completed native spin, its award or the authoritative balance.
        if (reelsMachine is null)
        {
            reelsMachine = new SlotMachineSession(Bankroll);
            reelsBet = Math.Clamp(Preferences.SlotBet,
                SlotMachineRules.MinimumBet, SlotMachineRules.MaximumBet);
            if (reelsMachine.Bankroll >= SlotMachineRules.MinimumBet)
                reelsBet = Math.Min(reelsBet, decimal.Floor(reelsMachine.Bankroll * 100) / 100);
            reelsLastSpin = null;
            reelsAward = null;
        }
        status = "Midnight Reels ready.";
    }

    internal object ReelsSnapshot()
    {
        if (reelsMachine is null) throw new InvalidOperationException("Reels are not active.");
        AreaPresentationSettings presentation = Preferences.Presentation("midnight-reels");
        return ModernReelsSnapshot.Create(reelsMachine, reelsBet, reelsLastSpin,
            reelsAward, Profile, presentation.SoundEnabled, presentation.AnimationsEnabled,
            Preferences.Language == UiLanguagePreference.German ? "de" : "en");
    }

    internal (bool Success, string Message) ApplyReels(ModernReelsCommand command)
    {
        if (disposed || reelsMachine is null)
            return (false, "Reels are not active.");
        try
        {
            switch (command.Action)
            {
                case "bet.set":
                {
                    decimal value = decimal.Parse(command.Value!, CultureInfo.InvariantCulture);
                    if (value > reelsMachine.Bankroll) return (false, "Insufficient balance.");
                    reelsBet = value;
                    Preferences = Preferences with { SlotBet = value };
                    status = "Wager updated.";
                    break;
                }
                case "sound.set":
                case "animations.set":
                {
                    AreaPresentationSettings settings = Preferences.Presentation("midnight-reels");
                    bool enabled = command.Value == "true";
                    settings = command.Action == "sound.set"
                        ? settings with { SoundEnabled = enabled }
                        : settings with { AnimationsEnabled = enabled };
                    Preferences = Preferences.WithPresentation("midnight-reels", settings);
                    status = "Presentation updated.";
                    break;
                }
                case "spin":
                {
                    if (reelsBet < SlotMachineRules.MinimumBet ||
                        reelsBet > SlotMachineRules.MaximumBet || reelsBet > reelsMachine.Bankroll)
                        return (false, "Select an affordable wager.");
                    // Pass the current profile snapshot on each paid spin; reopening the page
                    // or replacing a profile transaction must not reset its balance history.
                    SlotSpinResult spin = reelsMachine.Spin(reelsBet, Profile.Slots.AdaptiveBalance ?? new AdaptiveSlotBalanceState());
                    table.Session.ResetBankroll(spin.BankrollAfter);
                    reelsAward = new SlotProgression(progression.Service).Process(spin);
                    reelsLastSpin = spin;
                    status = "Spin settled.";
                    break;
                }
                default:
                    return (false, "Unsupported Reels command.");
            }

            Persist();
            return (true, status);
        }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException
            or FormatException or OverflowException)
        {
            return (false, ex.Message);
        }
    }

    internal void CloseReels()
    {
        if (reelsMachine is null) return;
        Preferences = Preferences with { SlotBet = reelsBet };
        reelsMachine = null;
        reelsLastSpin = null;
        reelsAward = null;
        Persist();
    }


    internal void OpenIndianRuby()
    {
        if (disposed || HandInProgress)
            throw new InvalidOperationException("Finish the active Blackjack hand first.");
        AccountCompletedRound();
        if (rubyMachine is null)
        {
            rubyMachine = new IndianRubySession(Bankroll);
            rubyBet = IndianRubyRules.Bets.Where(b => b <= Bankroll).DefaultIfEmpty(1m)
                .OrderBy(b => Math.Abs(b - 25m)).First();
            rubyLastSpin = null;
            rubyAward = null;
        }
        else rubyMachine.SynchronizeBankroll(Bankroll);
        status = "Sunset Ruby ready.";
    }

    internal object IndianRubySnapshot()
    {
        if (rubyMachine is null) throw new InvalidOperationException("Sunset Ruby is not active.");
        AreaPresentationSettings settings = Preferences.Presentation("indian-ruby");
        return ModernIndianRubySnapshot.Create(rubyMachine, rubyBet, rubyLastSpin, rubyAward,
            Profile, settings.SoundEnabled, settings.AnimationsEnabled,
            Preferences.Language == UiLanguagePreference.German ? "de" : "en");
    }

    internal (bool Success, string Message) ApplyIndianRuby(ModernIndianRubyCommand command)
    {
        if (disposed || rubyMachine is null) return (false, "Sunset Ruby is not active.");
        try
        {
            switch (command.Action)
            {
                case "bet.set":
                    decimal bet = decimal.Parse(command.Value!, CultureInfo.InvariantCulture);
                    if (!IndianRubyRules.Bets.Contains(bet) || bet > rubyMachine.Bankroll)
                        return (false, "Select an affordable wager.");
                    rubyBet = bet;
                    status = "Sunset Ruby bet selected.";
                    break;
                case "sound.set":
                case "animations.set":
                    AreaPresentationSettings settings = Preferences.Presentation("indian-ruby");
                    settings = command.Action == "sound.set"
                        ? settings with { SoundEnabled = command.Value == "true" }
                        : settings with { AnimationsEnabled = command.Value == "true" };
                    Preferences = Preferences.WithPresentation("indian-ruby", settings);
                    status = "Sunset Ruby presentation updated.";
                    break;
                case "spin":
                    if (rubyBet > rubyMachine.Bankroll)
                        return (false, "Insufficient play money.");
                    IndianRubySpinResult result = rubyMachine.Spin(rubyBet, Profile.IndianRuby.AdaptiveBalance ?? new AdaptiveSlotBalanceState());
                    table.Session.ResetBankroll(result.BankrollAfter);
                    rubyAward = new SlotProgression(progression.Service).Process(result);
                    CasinoVaultService.SyncFromStatistics(Profile);
                    rubyLastSpin = result;
                    status = "Sunset Ruby spin settled.";
                    break;
                default:
                    return (false, "Unsupported Sunset Ruby action.");
            }
            Persist();
            return (true, status);
        }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException
            or OverflowException or FormatException)
        {
            return (false, ex.Message);
        }
    }

    internal void CloseIndianRuby(bool interrupted = false)
    {
        if (rubyMachine is null) return;
        if (!interrupted)
        {
            rubyMachine = null;
            rubyLastSpin = null;
            rubyAward = null;
        }
        Persist();
    }

}
