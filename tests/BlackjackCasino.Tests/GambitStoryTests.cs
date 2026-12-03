using System.Text.Json;
using BlackjackCasino.Core.Gambit;
using Engine = BlackjackCasino.Core.Gambit.Gambit;

namespace BlackjackCasino.Tests;

public sealed class GambitStoryTests
{
    private static GambitStorySave Act(GambitStorySave s, string action, int value = -1, int target = -1) =>
        GambitStory.Apply(s, action, value, 0, 0, target, 42, 2);

    private static GambitStorySave Restore(GambitStorySave s) =>
        JsonSerializer.Deserialize<GambitStorySave>(JsonSerializer.Serialize(s))!;

    private static GambitStorySave Fight(GambitStorySave s)
    {
        var r = s.Run!;
        if (r.PendingKind != "") return Act(s, "choice", r.PendingKind == "discover" ? 0 : -1);
        var foes = GambitCombat.View(r).Where(f => f.Health > 0).ToArray();
        int threat = foes.Where(f => GambitEnemyBrain.IsAttack(f.Intent)).Sum(f => f.IntentAmount * f.IntentHits);
        if (r.MaxHealth-r.Health >= 14 && r.Potions.IndexOf(0) is int heal && heal >= 0) return Act(s, "potion", heal);
        var best = Engine.Preview(r).Where(c => c.Playable && c.Cost <= r.Energy)
            .SelectMany(c => c.Targets.Select(hit =>
            {
                var card = GambitEndgame.Card(r, r.Hand[c.HandIndex]);
                var foe = foes.First(f => f.Slot == hit.Slot);
                double score = hit.HealthLoss + (hit.HealthLoss == foe.Health ? 18 : 0) +
                    Math.Min(card.Block, Math.Max(0, threat-r.Block))*1.3 + card.Heal*1.5 +
                    card.Energy*6 + card.Strength*5 + card.Draw*4 + card.Poison*2 + card.Weak*2 + card.Vulnerable*2;
                return (Index:c.HandIndex, Target:hit.Slot, Score:score/(1+c.Cost));
            })).OrderByDescending(p => p.Score).FirstOrDefault();
        return best.Score > 0 && r.CardsThisTurn < 35 ? Act(s,"play",best.Index,best.Target) : Act(s,"end");
    }

    private static GambitStorySave Advance(GambitStorySave s, int branch)
    {
        if (LedgerDialogue.Pages.TryGetValue(s.Page, out var page))
            return Act(s, "line", page.Options.Length > 1 ? branch : 0);
        var r = s.Run!;
        if (r.PendingRelic >= 0) return Act(s, "relicChoice", -1);
        if (r.PendingPotion >= 0) return Act(s, "potionChoice", -1);
        return r.Phase switch
        {
            "battle" => Fight(s),
            "reward" => Act(s, "reward", r.Offers.Count == 0 ? -1 : 0),
            "rest" => Act(s,"heal"),
            "shop" or "event" => Act(s, "leave"),
            _ => throw new InvalidOperationException($"Unexpected {r.Phase} at {r.Act}/{r.Room}: {s.Page}")
        };
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    public void OpeningRoutesReachDealerAndReceipt(int branch)
    {
        var s = Act(new(), "start");
        if (branch == 1) s = Act(s, "skip");
        bool metDealer = false;
        for (int command = 0; command < 400 && s.Page != "S03.receipt"; command++)
        {
            if (s.Run!.FormationId == 31) metDealer = true;
            s = Advance(s, branch);
        }
        Assert.True(metDealer);
        Assert.Equal("S03.receipt", s.Page);
        Assert.Equal(branch, s.Opening);
        Assert.Equal(branch, s.Dealer);
        Assert.Equal(branch == 0 ? "shop" : "shrine", s.Run!.Path[1]);
        Assert.Equal(3, s.Run.Victories);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(0, 1)]
    [InlineData(1, 0)]
    [InlineData(1, 1)]
    [InlineData(2, 0)]
    [InlineData(2, 1)]
    [InlineData(3, 0)]
    [InlineData(3, 1)]
    public void AllClassesCanReachBothEndings(int hero, int ending)
    {
        var s = GambitStory.Apply(new(), "start", -1, hero, 0, -1, 42, 0);
        var pages = new HashSet<string>();
        for (int i = 0; i < 1200 && s.Page != "complete"; i++)
        {
            if (s.Page != "") pages.Add(s.Page);
            if (s.Page is "S07.open" or "S07.record")
            {
                var reconsidered = Act(Restore(s), "line", 1);
                Assert.Equal("S07.choice", reconsidered.Page);
                Assert.Equal(-1, reconsidered.Ending);
                s = Act(s, "line", 0);
            }
            else s = Advance(s, ending);
        }
        Assert.Equal("complete", s.Page);
        Assert.Equal(ending, s.Witness);
        Assert.Equal(ending, s.Ending);
        Assert.Contains("S04.class" + hero, pages);
        Assert.Contains(ending == 0 ? "S08.read" : "S08.door", pages);
        Assert.Contains(ending == 0 ? "S08.nils" : "S08.together", pages);
        Assert.Equal(new[]{24,26,28}, s.Run!.GuardiansWon);
        Assert.Equal(1, Restore(s).Career.Opened + Restore(s).Career.Recorded);
        Assert.Throws<ArgumentException>(() => Act(s, "line", 0));
        Assert.Equal(2, Act(s, "start").Career.Starts);
    }

    [Fact]
    public void BothEndingsUnlockOnlyTheirGlobalAchievementsAndTitleOnce()
    {
        var profile = new BlackjackCasino.Core.PlayerProfileState();
        var service = new BlackjackCasino.Core.ProgressionService(profile);
        profile.GambitStoryRecords = new() { Starts = 1, Opened = 1 };
        Assert.True(service.ClaimChallenge("gambit-story-after-hours").Success);
        Assert.Contains("title-gambit-last-hand", profile.OwnedCosmeticIds);
        Assert.True(service.ClaimChallenge("gambit-story-all-names").Success);
        Assert.False(service.ClaimChallenge("gambit-story-open-books").Success);
        profile.GambitStoryRecords = profile.GambitStoryRecords with { Starts = 2, Recorded = 1 };
        service = new(JsonSerializer.Deserialize<BlackjackCasino.Core.PlayerProfileState>(JsonSerializer.Serialize(profile))!);
        Assert.True(service.ClaimChallenge("gambit-story-open-books").Success);
        Assert.False(service.ClaimChallenge("gambit-story-after-hours").Success);
        Assert.False(service.ClaimChallenge("gambit-story-all-names").Success);
        Assert.False(service.ClaimChallenge("gambit-wins-1").Success);
    }

    [Fact]
    public void ReloadAndRetryRestoreExactOpeningAndPreserveRegularCampaign()
    {
        var regular = Engine.Apply(new(), "start", -1, 1, 0, 0, 72, legacy:true);
        var preferences = new BlackjackCasino.HostShared.AppPreferences { Gambit = regular };
        var before = JsonSerializer.Serialize(regular);
        var s = Act(new(), "start");
        while (s.Page != "") s = Advance(s,1);
        string snapshot = JsonSerializer.Serialize(s.Run);
        while (s.Run!.Phase == "battle") s = Act(s,"end");
        Assert.Equal(0, s.Career.Retries);
        s = Act(Restore(s),"retry");
        Assert.Equal(snapshot, JsonSerializer.Serialize(s.Run));
        Assert.Equal(1, s.Career.Retries);
        var restored = JsonSerializer.Deserialize<BlackjackCasino.HostShared.AppPreferences>(
            JsonSerializer.Serialize(preferences with { GambitStory = s }))!;
        Assert.Equal(before, JsonSerializer.Serialize(restored.Gambit));
        Assert.Equal(snapshot, JsonSerializer.Serialize(restored.GambitStory.Run));
        Assert.Equal("battle", Engine.Apply(restored.Gambit,"route",0,0,0,0,0).Run!.Phase);
        Assert.True(GambitStory.Valid(JsonSerializer.Deserialize<BlackjackCasino.HostShared.AppPreferences>("{}")!.GambitStory));
    }
}
