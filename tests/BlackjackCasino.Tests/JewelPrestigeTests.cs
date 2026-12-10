using BlackjackCasino.Core.Jewels;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class JewelPrestigeTests
{
    [Fact]
    public void CozyHasUnlimitedAcceptedMovesAndPersistsAcrossReload(){
        var run=JewelRun.Start(1,cozy:true);
        Assert.True(run.Cozy);Assert.False(run.HarmonyEnabled);Assert.True(run.Valid());
        // Execute legal moves until a real win; no move-budget decrement is possible.
        int used=0;
        while(run.Result=="playing"&&used<200){
            var move=run.AvailableMove()!;
            Assert.True(run.Swap(move[0],move[1]).Accepted);used++;
            Assert.Equal(run.Spec.Moves,run.Moves);Assert.Equal(used,run.MovesUsed);
            Assert.Equal(0,run.EarnedStars);Assert.True(run.Valid());
            run=JsonSerializer.Deserialize<JewelRun>(JsonSerializer.Serialize(run))!;
            Assert.True(run.Cozy);Assert.True(run.Valid());
        }
        Assert.Equal("win",run.Result);
        var career=new JewelCareer{Active=run};
        career.Record();career.Record();
        Assert.True(career.CozyCompleted[0]);Assert.Equal(2,career.Unlocked);
        Assert.Equal(0,career.Stars.Sum());Assert.Equal(0,career.BestScores[0]);
    }
    [Fact]
    public void CozyDoesNotOverwriteEarnedStarsRecordsOrFailureHistory(){
        var career=new JewelCareer();
        career.Stars[0]=2;career.BestScores[0]=3000;career.FailedAttempts[0]=4;
        career.StartAttempt(1,true);
        var run=career.Active!;run.Result="win";run.Score=100000;
        career.Record();
        Assert.Equal(2,career.Stars[0]);Assert.Equal(3000,career.BestScores[0]);Assert.Equal(4,career.FailedAttempts[0]);
        Assert.True(career.CozyCompleted[0]);Assert.Equal(2,career.Unlocked);
        career.StartAttempt(1,false);
        Assert.False(career.Active!.Cozy);Assert.True(career.Active.HarmonyEnabled);
        career.Active.Result="win";career.Active.Score=5000;career.Record();career.Record();
        Assert.Equal(3,career.Stars[0]);Assert.Equal(5000,career.BestScores[0]);Assert.Equal(0,career.FailedAttempts[0]);
    }
    [Fact]
    public void MigrationPreservesExistingCampaignAndCozyOnlyCompletion(){
        var old=new JewelCareer{Stars=[3,2,1],BestScores=[1900,2100,3900],CozyCompleted=[false,false,false,true]};
        old.Normalize();Assert.Equal(JewelCampaign.Count,old.CozyCompleted.Length);
        Assert.Equal(6,old.Stars.Sum());Assert.Equal(5,old.Unlocked);Assert.True(old.CozyCompleted[3]);
        Assert.All(old.Cosmetics.Gems,s=>Assert.Equal("classic",s));
        var restored=JsonSerializer.Deserialize<JewelCareer>(JsonSerializer.Serialize(old))!;
        restored.Normalize();Assert.True(restored.CozyCompleted[3]);Assert.Equal(5,restored.Unlocked);
    }
    [Fact]
    public void ShopRejectsLockedOrUnknownIdsAndKeepsLifetimeStars(){
        var career=new JewelCareer();
        Assert.Equal(36,JewelPrestige.Items.Length);
        Assert.Equal(36,JewelPrestige.Items.Select(i=>i.Id).Distinct().Count());
        Assert.Equal(24,JewelPrestige.Items.Count(i=>i.Kind=="gem"));
        Assert.False(career.Cosmetics.Equip("gem-0-silver",0));
        Assert.False(career.Cosmetics.Equip("fake",300));
        Assert.True(career.Cosmetics.Equip("gem-0-silver",10));
        Assert.Equal("silver",career.Cosmetics.Gems[0]);Assert.Equal("classic",career.Cosmetics.Gems[1]);
        Assert.False(career.Cosmetics.Equip("gem-0-obsidian",49));
        Assert.Equal("silver",career.Cosmetics.Gems[0]);
        career.Stars=Enumerable.Repeat(3,JewelCampaign.Count).ToArray();
        int stars=career.Stars.Sum();
        Assert.True(career.Cosmetics.Equip("gem-1-celestial",stars));
        Assert.True(career.Cosmetics.Equip("frame-silver",stars));
        Assert.True(career.Cosmetics.Equip("effect-prism",stars));
        Assert.True(career.Cosmetics.Equip("sound-crystal",stars));
        Assert.Equal(stars,career.Stars.Sum());
        var saved=JsonSerializer.Deserialize<JewelCareer>(JsonSerializer.Serialize(career))!;
        saved.Normalize();Assert.Equal("silver",saved.Cosmetics.Gems[0]);Assert.Equal("celestial",saved.Cosmetics.Gems[1]);
        Assert.Equal("silver",saved.Cosmetics.Frame);Assert.Equal("prism",saved.Cosmetics.Effect);Assert.Equal("crystal",saved.Cosmetics.Sound);
        Assert.Equal("Midnight Legend",JewelPrestige.Rank(stars).Name);
        saved.Cosmetics.Normalize(0);Assert.Equal("classic",saved.Cosmetics.Gems[1]);Assert.Equal("classic",saved.Cosmetics.Frame);
    }
    [Fact]
    public void CozyCanPlayBeyondTheOrdinaryMoveBudgetWithoutChangingGoals(){
        var run=JewelRun.Start(100,cozy:true);
        run.MovesUsed=run.Spec.Moves+20;
        var move=run.AvailableMove()!;
        Assert.True(run.Swap(move[0],move[1]).Accepted);
        Assert.Equal(run.Spec.Moves+21,run.MovesUsed);Assert.Equal(run.Spec.Moves,run.Moves);
        Assert.Equal(0,run.EarnedStars);Assert.True(run.Valid());
    }
}
