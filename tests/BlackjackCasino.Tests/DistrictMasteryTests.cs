using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class DistrictMasteryTests
{
    [Fact]
    public void SharedCareerLedgerPreservesMilestonesWatermarksAndAtomicClaimPreconditions()
    {
        var profile = new PlayerProfileState();
        using var controller = new PlayerProgressionController(profile);
        string owner = DistrictMastery.Owner(profile);
        DistrictObservation first = new(owner,"legacy-100-180-0","career",3600,0,0,
            new() { ["phase"]=11, ["population"]=1000000, ["landmarks"]=9, ["metros"]=6 });
        var initial = DistrictMastery.Observe(profile.DistrictMastery,first);
        Assert.True(initial.Xp > 0);
        Assert.Equal(0m,initial.Available);
        Assert.Equal(0L,initial.ProductiveSeconds);
        var observedProfile = ManorPersistence.Clone(profile);
        observedProfile.DistrictMastery = initial;
        controller.AdoptManorProfile(observedProfile);
        Assert.Same(initial, controller.Profile.DistrictMastery);
        Assert.True(ChallengeRegistry.Complete(controller.Profile, ChallengeRegistry.TryGet("district-population-1000000")!));
        Assert.Same(initial,DistrictMastery.Observe(initial,first));
        Assert.Same(initial,DistrictMastery.Observe(initial,first with { Mode="sandbox", Seconds=4000, ProductiveSeconds=400, Units=1000 }));
        var earned = DistrictMastery.Observe(initial,first with { Seconds=3660, ProductiveSeconds=60, Units=120 });
        Assert.True(earned.Available > 0);
        Assert.Equal(60L,earned.ProductiveSeconds);
        Assert.Same(earned,DistrictMastery.Observe(earned,first));
        var other = DistrictMastery.Observe(earned,first with { CityId="legacy-200-180-0", Seconds=60, ProductiveSeconds=60, Units=120 });
        Assert.Equal(2,other.Cities.Count);
        Assert.Equal(120L,other.ProductiveSeconds);
        Assert.Equal(earned.Earned.Count,other.Earned.Count);
        var claim = new DistrictClaim(owner,Guid.NewGuid().ToString(),other.Revision);
        Assert.True(DistrictMastery.TryClaim(other,claim,out var paid,out decimal amount));
        Assert.Equal(other.Available,amount);
        Assert.Equal(other.Xp,paid.Xp);
        Assert.Equal(0m,paid.Available);
        Assert.Equal(amount,paid.Paid);
        Assert.True(DistrictMastery.TryClaim(paid,claim,out var repeated,out decimal retry));
        Assert.Same(paid,repeated);Assert.Equal(amount,retry);
        Assert.False(DistrictMastery.TryClaim(paid,claim with { RequestId=Guid.NewGuid().ToString() },out _,out _));
        var paidProfile = ManorPersistence.Clone(profile);
        paidProfile.DistrictMastery = paid;
        controller.AdoptManorProfile(paidProfile);
        Assert.Same(paid, controller.Profile.DistrictMastery);
        Assert.Equal(0m, controller.Profile.DistrictMastery.Available);
        var definition=ChallengeRegistry.TryGet("district-population-1000000")!;
        Assert.True(ChallengeRegistry.Complete(profile,definition));
        var progression=new ProgressionService(profile);
        Assert.True(progression.ClaimChallenge(definition.Id).Success);
        Assert.Contains("title-district-million",profile.OwnedCosmeticIds);
        Assert.False(progression.ClaimChallenge(definition.Id).Success);
        var clone=ManorPersistence.Clone(profile);
        Assert.Equal(paid.Paid,clone.DistrictMastery.Paid);
        Assert.Equal(paid.Cities.Count,clone.DistrictMastery.Cities.Count);
        Assert.Same(clone.DistrictMastery,DistrictMastery.Observe(clone.DistrictMastery,first));
    }
}
