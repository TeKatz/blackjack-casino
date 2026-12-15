using BlackjackCasino.Core;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    internal object DistrictSnapshot() => DistrictMastery.Snapshot(Profile,!DeveloperProfile);
    internal void ObserveDistrict(DistrictObservation observation)
    {
        if (DeveloperProfile || disposed || ManorRequiresRestart || RouletteRequiresRestart || LoungeRequiresRestart || ScratchcardRequiresRestart || HandInProgress ||
            observation.Owner != DistrictMastery.Owner(Profile)) return;
        var next = DistrictMastery.Observe(Profile.DistrictMastery,observation);
        if (ReferenceEquals(next,Profile.DistrictMastery)) return;
        var candidate = ManorPersistence.Clone(Profile); candidate.DistrictMastery = next;
        CommitLobbyAggregate(Preferences with { Bankroll = Bankroll }, candidate);
    }
    internal bool ClaimDistrict(DistrictClaim claim, out decimal amount)
    {
        amount = 0;
        if (DeveloperProfile || disposed || ManorRequiresRestart || RouletteRequiresRestart || LoungeRequiresRestart || ScratchcardRequiresRestart || HandInProgress ||
            claim.Owner != DistrictMastery.Owner(Profile)) return false;
        if (!DistrictMastery.TryClaim(Profile.DistrictMastery,claim,out var next,out amount)) return false;
        if (ReferenceEquals(next,Profile.DistrictMastery)) return true;
        var candidate = ManorPersistence.Clone(Profile); candidate.DistrictMastery = next;
        CommitLobbyAggregate(Preferences with { Bankroll = checked(Bankroll+amount) },candidate);
        return true;
    }
}
