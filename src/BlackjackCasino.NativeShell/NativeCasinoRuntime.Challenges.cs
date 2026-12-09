using BlackjackCasino.Core;
using BlackjackCasino.Core.Empire;
using BlackjackCasino.Core.Scratchcards;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    // Receipts are already journaled and recovered by the existing wallet
    // transaction. Rebuild, do not increment a second independent counter.
    private void SyncRouletteChallenges()
    {
        Profile.ExpandedChallenges = NativeChallengeFacts.Roulette(Profile.ExpandedChallenges, rouletteJournal.Receipts);
        // Startup observes the recovered journal before accepting a new round;
        // subsequent settlements consume only the new receipt-derived delta.
        CasinoVaultService.SyncFromStatistics(Profile);
    }
    private void SyncScratchcardChallenges() =>
        Profile.ExpandedChallenges = NativeChallengeFacts.Scratchcards(Profile.ExpandedChallenges, scratchcardJournal.Tickets);
    internal void SyncMahjongChallenges()
    {
        Profile.ExpandedChallenges = BlackjackCasino.Core.LoungePuzzles.PuzzleStudio.MahjongFacts(Profile.ExpandedChallenges, Preferences.LoungePuzzles);
        Profile.ExpandedChallenges = BlackjackCasino.Core.LoungePuzzles.PuzzleStudio.NonogramFacts(Profile.ExpandedChallenges, Preferences.LoungePuzzles);
        Profile.ExpandedChallenges = BlackjackCasino.Core.Poker.Holdem.ChallengeFacts(Profile.ExpandedChallenges, Preferences.Poker);
    }
    internal void SyncEmpireChallenges() =>
        Profile.ExpandedChallenges = NativeChallengeFacts.Empire(Profile.ExpandedChallenges, empire.Snapshot);

}

