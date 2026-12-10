using BlackjackCasino.Core.Jewels;
namespace BlackjackCasino.Tests;

public sealed class RoyalJewelsCampaignTests
{
    public static IEnumerable<object[]> AllLevels()=>Enumerable.Range(1,JewelCampaign.Count).Select(n=>new object[]{n});
    public static IEnumerable<object[]> OriginalLevels()=>Enumerable.Range(1,50).Select(n=>new object[]{n});
    public static IEnumerable<object[]> AdvancedLevels()=>Enumerable.Range(4,JewelCampaign.Count-3).Select(n=>new object[]{n});

    [Fact]
    public void CampaignHasTwoChaptersWithFiveTenLevelRoomsEach(){
        Assert.Equal(100,JewelCampaign.Levels.Length);
        Assert.Equal(Enumerable.Range(1,100),JewelCampaign.Levels.Select(x=>x.Number));
        Assert.Equal(10,JewelCampaign.Rooms.Length);
        Assert.Equal(new[]{"Royal Collection","The Lost Dynasty"},JewelCampaign.Chapters);
        Assert.All(JewelCampaign.Levels.GroupBy(l=>l.Chapter),g=>Assert.Equal(50,g.Count()));
        Assert.All(JewelCampaign.Levels.GroupBy(l=>l.Room),g=>Assert.Equal(10,g.Count()));
        Assert.Equal(6,JewelCampaign.Levels.Select(l=>l.Shape).Distinct().Count());
        Assert.Equal(10,JewelCampaign.Levels.Take(10).Select(l=>l.Layout).Distinct().Count());
        Assert.True(JewelCampaign.Levels.Select(l=>l.Layout).Distinct().Count()>=40);
        Assert.Contains(JewelCampaign.Levels,l=>l.Colors.Length==4);
        Assert.Contains(JewelCampaign.Levels,l=>l.Colors.Length==5);
        Assert.Contains(JewelCampaign.Levels,l=>l.Colors.Length==6);
        Assert.Equal(100,JewelCampaign.Levels.Select(l=>l.Seed).Distinct().Count());
        Assert.Equal(50,JewelCampaign.LegacyLevels.Length);
        Assert.Equal(25,JewelCampaign.Levels.Skip(50).Count(l=>l.OpeningPowers.Length>0));
    }
    [Theory]
    [MemberData(nameof(AllLevels))]
    public void EveryLevelStartsDeterministicallyAndSupportsARealTurn(int level){
        var spec=JewelCampaign.Get(level);var run=JewelRun.Start(level);var second=JewelRun.Start(level);
        Assert.True(run.Valid(),$"Initial board {level}");Assert.Equal(run.Board,second.Board);
        Assert.Equal(64,run.Board.Length);Assert.Equal(64,spec.Mask.Length);
        var move=run.AvailableMove();Assert.NotNull(move);
        var boardBefore=(Jewel?[])run.Board.Clone();var random=run.RandomState;var moves=run.Moves;
        Assert.False(run.Swap(0,63).Accepted);Assert.Equal(boardBefore,run.Board);Assert.Equal(random,run.RandomState);Assert.Equal(moves,run.Moves);
        var turn=run.Swap(move![0],move[1]);
        Assert.True(turn.Accepted);Assert.Equal(moves-1,run.Moves);Assert.True(run.Valid(),$"Settled level {level}");
        Assert.All(turn.Frames,f=>{Assert.NotNull(f.Terrain);Assert.NotNull(f.Effects);Assert.Equal(64,f.Board.Length);});
        var saved=System.Text.Json.JsonSerializer.Deserialize<JewelRun>(System.Text.Json.JsonSerializer.Serialize(run))!;
        Assert.True(saved.Valid());Assert.Equal(run.Board,saved.Board);Assert.Equal(run.RandomState,saved.RandomState);Assert.Equal(run.Delivered,saved.Delivered);
    }
    [Theory]
    [InlineData(4,19,27,"create-beam-h")]
    [InlineData(5,19,27,"create-crown")]
    [InlineData(6,35,27,"create-nova")]
    [InlineData(7,37,36,"create-seal")]
    public void AuthoredLessonsCreateTheAdvertisedPower(int level,int from,int to,string expected){
        var run=JewelRun.Start(level);
        var turn=run.Swap(from,to);
        Assert.True(turn.Accepted);
        Assert.Contains(turn.Frames.SelectMany(f=>f.Effects??[]),e=>e.Kind==expected);
        Assert.True(run.Valid());
    }
    [Theory]
    [InlineData("beam-h","beam-v","cross")]
    [InlineData("beam-h","nova","royal-cascade")]
    [InlineData("nova","nova","nova-nova")]
    [InlineData("seal","seal","seal-seal")]
    [InlineData("beam-v","seal","seal")]
    [InlineData("nova","seal","seal")]
    [InlineData("crown","crown","crown-crown")]
    [InlineData("crown","beam-h","crown")]
    [InlineData("crown","nova","crown")]
    [InlineData("crown","seal","crown")]
    [InlineData("crown",null,"crown")]
    public void PowerCombinationsActivateOnceAndSettle(string first,string? second,string effect){
        var run=JewelRun.Start(4);run.Board[27]=run.Board[27]! with {Special=first};run.Board[28]=run.Board[28]! with {Special=second};
        var turn=run.Swap(27,28);
        Assert.True(turn.Accepted);Assert.Equal(JewelCampaign.Get(4).Moves-1,run.Moves);
        Assert.Contains(turn.Frames.SelectMany(f=>f.Effects??[]),e=>e.Kind==effect);
        Assert.True(run.Valid());
    }
    [Fact]
    public void OldProgressIsExtendedWithoutLosingStarsOrAnAttempt(){
        var run=JewelRun.StartLegacy(3);var move=run.AvailableMove()!;run.Swap(move[0],move[1]);
        var old=new JewelCareer{Unlocked=3,Stars=[3,2,1],BestScores=[1900,2100,3900],Active=run};
        old.Normalize();Assert.Equal(100,old.Stars.Length);Assert.Equal(100,old.BestScores.Length);
        Assert.Equal(new[]{3,2,1},old.Stars.Take(3));Assert.Equal(new[]{1900,2100,3900},old.BestScores.Take(3));
        Assert.Equal(4,old.Unlocked);Assert.Same(run,old.Active);Assert.True(old.Active!.Valid());
    }
    [Fact]
    public void LockedMarbleHoleAndTreasureCellsCannotBeSwapped(){
        var chain=JewelRun.Start(12);Assert.True(chain.Terrain.Chains[19]>0);
        Assert.False(chain.Swap(19,20).Accepted);Assert.False(chain.Swap(0,1).Accepted);
        var marble=JewelRun.Start(31);Assert.Null(marble.Board[27]);Assert.False(marble.Swap(27,26).Accepted);
        var relic=JewelRun.Start(41);Assert.Equal("treasure",relic.Board[19]!.Special);Assert.False(relic.Swap(19,18).Accepted);
    }
    // Search only legal native swaps. Different goal weights find solutions for levels
    // where a one-step greedy policy misses a difficult obstacle or treasure path.
    private static JewelRun Copy(JewelRun r)=>new(){
        Level=r.Level,RandomState=r.RandomState,NextId=r.NextId,Board=(Jewel?[])r.Board.Clone(),
        Moves=r.Moves,Score=r.Score,Collected=(int[])r.Collected.Clone(),BestChain=r.BestChain,Result=r.Result,
        Terrain=r.Terrain.Copy(),Delivered=r.Delivered,RulesVersion=r.RulesVersion,HarmonyEnabled=r.HarmonyEnabled,PriorFailures=r.PriorFailures,HelpedRefills=r.HelpedRefills,ResultRecorded=r.ResultRecorded
    };
    private static double Utility(JewelRun r,JewelLevel s,int policy){
        int depth=r.Board.Select((g,i)=>g?.Special=="treasure"?i/8:0).Sum();
        int powers=r.Board.Count(g=>g is not null&&!string.IsNullOrEmpty(g.Special)&&g.Special!="treasure");
        int colors=Enumerable.Range(0,6).Sum(i=>Math.Min(r.Collected[i],s.ColorGoal(i)));
        return (r.Result=="win"?1e9:0)-(r.Result=="loss"?1e8:0)-r.Terrain.Remaining*(policy==1?2800:5000)
            +r.Delivered*(policy==1?38000:22000)+depth*(policy==1?4500:1800)+colors*(policy==2?1400:350)
            +Math.Min(r.Score,s.Score)*.35+powers*(policy==2?700:90)+r.Score*.001;
    }
    [Theory]
    [MemberData(nameof(OriginalLevels))]
    public void OriginalFiftyLevelsHaveWinningRoutesUnderNativeRules(int level){
        var spec=JewelCampaign.Get(level);
        for(int policy=0;policy<3;policy++){
            var run=JewelRun.Start(level,0,false);
            while(run.Result=="playing"){
                JewelRun? best=null;double value=double.NegativeInfinity;
                for(int a=0;a<64;a++)foreach(int b in new[]{a%8<7?a+1:-1,a<56?a+8:-1}){
                    if(b<0||run.Board[a] is null||run.Board[b] is null||run.Terrain.Chains[a]>0||run.Terrain.Chains[b]>0)continue;
                    var trial=Copy(run);if(!trial.Swap(a,b).Accepted)continue;
                    double u=Utility(trial,spec,policy);
                    if(u>value){best=trial;value=u;}
                }
                Assert.NotNull(best);run=best!;Assert.True(run.Valid(),$"Invalid settled board at level {level}");
            }
            if(run.Result=="win")return;
        }
        Assert.Fail($"No winning path found for campaign level {level} ({spec.Name}).");
    }

    [Fact]
    public void HistoricalAdvancedBoardResumesWithItsOwnVersionedDefinition(){
        var run=JewelRun.StartLegacy(13);
        var move=run.AvailableMove()!;Assert.True(run.Swap(move[0],move[1]).Accepted);
        var json=System.Text.Json.Nodes.JsonNode.Parse(System.Text.Json.JsonSerializer.Serialize(run))!.AsObject();
        json.Remove("RulesVersion");json.Remove("HarmonyEnabled");json.Remove("PriorFailures");
        var saved=System.Text.Json.JsonSerializer.Deserialize<JewelRun>(json.ToJsonString())!;
        Assert.Equal(0,saved.RulesVersion);Assert.False(saved.HarmonyEnabled);Assert.True(saved.Valid());
        Assert.Equal(JewelCampaign.Get(13,0).Mask,saved.Spec.Mask);
        Assert.NotEqual(JewelCampaign.Get(13).Mask,saved.Spec.Mask);
        var next=saved.AvailableMove()!;
        Assert.True(saved.Swap(next[0],next[1]).Accepted);Assert.True(saved.Valid());
    }
    [Theory]
    [InlineData(20,18,0,1.0,0)]
    [InlineData(20,7,0,.8,3)]
    [InlineData(20,7,0,.2,0)]
    [InlineData(20,19,4,.9,3)]
    [InlineData(20,0,20,1.0,0)]
    [InlineData(20,10,20,0.0,0)]
    public void HarmonyPressureIsSupportOnlyAndBounded(int total,int moves,int failures,double remaining,int expected){
        Assert.Equal(expected,JewelHarmony.Pressure(total,moves,failures,remaining));
    }
    [Fact]
    public void HarmonyPreservesExistingPiecesAndIsDeterministicAcrossSaveReload(){
        bool found=false;
        for(int level=1;level<=3&&!found;level++){
            var source=JewelRun.Start(level,4);
            for(int a=0;a<64&&!found;a++)foreach(int b in new[]{a%8<7?a+1:-1,a<56?a+8:-1}){
                if(b<0)continue;
                var assisted=Copy(source);var baseline=Copy(source);baseline.HarmonyEnabled=false;
                var first=assisted.Swap(a,b);var plain=baseline.Swap(a,b);
                Assert.Equal(plain.Accepted,first.Accepted);
                if(!first.Accepted)continue;
                Assert.Equal(baseline.Moves,assisted.Moves);
                var actual=first.Frames.First(f=>f.Kind=="fall");var original=plain.Frames.First(f=>f.Kind=="fall");
                Assert.Equal(original.Score,actual.Score);Assert.Equal(original.Collected,actual.Collected);
                Assert.Equal(original.Delivered,actual.Delivered);
                for(int i=0;i<64;i++){
                    var existing=original.Board[i];
                    if(existing is not null&&existing.Id<source.NextId)Assert.Equal(existing,actual.Board[i]);
                    Assert.Equal(existing?.Id,actual.Board[i]?.Id);
                }
                if(assisted.HelpedRefills==0)continue;
                found=true;
                var reloaded=System.Text.Json.JsonSerializer.Deserialize<JewelRun>(System.Text.Json.JsonSerializer.Serialize(source))!;
                Assert.True(reloaded.Swap(a,b).Accepted);
                Assert.Equal(assisted.Board,reloaded.Board);Assert.Equal(assisted.RandomState,reloaded.RandomState);
                Assert.Equal(assisted.Score,reloaded.Score);Assert.Equal(assisted.HelpedRefills,reloaded.HelpedRefills);
                Assert.True(assisted.Valid());
                break;
            }
        }
        Assert.True(found,"Expected at least one beneficial candidate on the authored retry boards.");
    }
    [Fact]
    public void AttemptHistoryIsLocalToLevelAndRecordedOnlyOnce(){
        var career=new JewelCareer();career.StartAttempt(1);
        var r=career.Active!;r.Result="loss";r.Moves=0;
        career.Record();career.Record();Assert.Equal(1,career.FailedAttempts[0]);Assert.Equal(0,career.FailedAttempts[1]);
        career.StartAttempt(1);Assert.Equal(1,career.Active!.PriorFailures);
        career.Active.Moves-=3;career.StartAttempt(1);Assert.Equal(2,career.FailedAttempts[0]);Assert.Equal(2,career.Active!.PriorFailures);
        career.Active.Result="win";career.Active.Score=1800;career.Record();
        Assert.Equal(0,career.FailedAttempts[0]);Assert.Equal(2,career.Unlocked);
    }

    [Fact]
    public void CompletedFirstChapterUnlocksDynastyWithoutResettingExistingProgress(){
        var run=JewelRun.Start(50,2);
        var career=new JewelCareer{Active=run,Unlocked=50,Stars=Enumerable.Repeat(3,50).ToArray(),
            BestScores=Enumerable.Range(1,50).Select(i=>i*100).ToArray(),FailedAttempts=Enumerable.Repeat(2,50).ToArray()};
        career.Normalize();
        Assert.Equal(51,career.Unlocked);
        Assert.Equal(150,career.Stars.Sum());Assert.Equal(5000,career.BestScores[49]);Assert.Equal(2,career.FailedAttempts[49]);
        Assert.Equal(0,career.Stars[50]);Assert.Equal(0,career.BestScores[50]);Assert.Equal(0,career.FailedAttempts[50]);
        Assert.Same(run,career.Active);Assert.True(run.Valid());
        career.StartAttempt(51);Assert.Equal(51,career.Active!.Level);Assert.True(career.Active.Valid());
    }
    [Theory]
    [InlineData(0)]
    [InlineData(4)]
    [InlineData(5)]
    public void AllNewColorGoalsAreAuthoritative(int color){
        var spec=JewelCampaign.Levels.Skip(50).First(l=>l.ColorGoal(color)>0);
        var run=JewelRun.Start(spec.Number,0,false);
        run.Score=spec.Score;run.Collected=Enumerable.Range(0,6).Select(spec.ColorGoal).ToArray();
        run.Terrain=new JewelTerrain();run.Delivered=spec.TreasureGoal;
        Assert.True(run.GoalReached());
        run.Collected[color]--;
        Assert.False(run.GoalReached());
    }
    [Fact]
    public void DynastyDefinitionsHaveValidMasksAndPreserveAuthoredOpeningPowers(){
        foreach(var spec in JewelCampaign.Levels.Skip(50)){
            Assert.Equal(64,spec.Layout.Length);
            Assert.InRange(spec.Mask.Count(x=>x),24,64);
            Assert.InRange(spec.Colors.Length,4,6);
            Assert.All(Enumerable.Range(0,6).Where(i=>spec.ColorGoal(i)>0),i=>Assert.Contains(i,spec.Colors));
            var terrain=spec.InitialTerrain();
            var run=JewelRun.Start(spec.Number,0,false);
            Assert.True(run.Valid());
            foreach(var token in spec.OpeningPowers.Split(' ',StringSplitOptions.RemoveEmptyEntries)){
                var parts=token.Split(':');int i=int.Parse(parts[0]);
                Assert.Equal(int.Parse(parts[1]),run.Board[i]!.Color);
                Assert.Equal(parts[2],run.Board[i]!.Special);
                Assert.Equal(0,terrain.Chains[i]);Assert.Equal(0,terrain.Marble[i]);
            }
        }
    }
}
