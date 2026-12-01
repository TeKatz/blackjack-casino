using System.Text.Json;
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
    internal void SyncEmpireChallenges() =>
        Profile.ExpandedChallenges = NativeChallengeFacts.Empire(Profile.ExpandedChallenges, empire.Snapshot);

    internal void SyncInstalledDescentChallenges()
    {
        // Godot already owns a separate machine-local save. Only the production
        // host imports its bounded read-only summary, never test/candidate saves.
        string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Godot", "app_userdata", "Midnight Descent", "descent_challenges.json");
        try
        {
            if (!File.Exists(path) || new FileInfo(path).Length > 4096) return;
            Profile.ExpandedChallenges = NativeChallengeFacts.Descent(Profile.ExpandedChallenges, File.ReadAllText(path));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            // A missing/unreadable optional export must not block casino startup.
        }
    }
}

