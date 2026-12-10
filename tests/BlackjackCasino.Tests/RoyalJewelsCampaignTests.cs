using BlackjackCasino.Core.Jewels;
namespace BlackjackCasino.Tests;

public sealed class RoyalJewelsCampaignTests
{
    public static IEnumerable<object[]> AllLevels()=>Enumerable.Range(1,JewelCampaign.Count).Select(n=>new object[]{n});
    public static IEnumerable<object[]> AdvancedLevels()=>Enumerable.Range(4,JewelCampaign.Count-3).Select(n=>new object[]{n});

    [Fact]
    public void CampaignHasFiveTenLevelChaptersAndSixDistinctShapes(){
        Assert.Equal(50,JewelCampaign.Levels.Length);
        Assert.Equal(Enumerable.Range(1,50),JewelCampaign.Levels.Select(x=>x.Number));
        Assert.Equal(5,JewelCampaign.Rooms.Length);
        Assert.All(JewelCampaign.Levels.GroupBy(l=>l.Room),g=>Assert.Equal(10,g.Count()));
        Assert.Equal(6,JewelCampaign.Levels.Select(l=>l.Shape).Distinct().Count());
        Assert.Equal(50,JewelCampaign.Levels.Select(l=>l.Seed).Distinct().Count());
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
        var run=JewelRun.Start(3);var move=run.AvailableMove()!;run.Swap(move[0],move[1]);
        var old=new JewelCareer{Unlocked=3,Stars=[3,2,1],BestScores=[1900,2100,3900],Active=run};
        old.Normalize();Assert.Equal(50,old.Stars.Length);Assert.Equal(50,old.BestScores.Length);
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
        Terrain=r.Terrain.Copy(),Delivered=r.Delivered
    };
    private static double Utility(JewelRun r,JewelLevel s,int policy){
        int depth=r.Board.Select((g,i)=>g?.Special=="treasure"?i/8:0).Sum();
        int powers=r.Board.Count(g=>g is not null&&!string.IsNullOrEmpty(g.Special)&&g.Special!="treasure");
        int colors=Math.Min(r.Collected[1],s.Emeralds)+Math.Min(r.Collected[2],s.Rubies)+Math.Min(r.Collected[3],s.Sapphires);
        return (r.Result=="win"?1e9:0)-(r.Result=="loss"?1e8:0)-r.Terrain.Remaining*(policy==1?2800:5000)
            +r.Delivered*(policy==1?38000:22000)+depth*(policy==1?4500:1800)+colors*(policy==2?1400:350)
            +Math.Min(r.Score,s.Score)*.35+powers*(policy==2?700:90)+r.Score*.001;
    }
    [Theory]
    [MemberData(nameof(AdvancedLevels))]
    public void EachNewLevelHasAWinningRouteUnderNativeRules(int level){
        var spec=JewelCampaign.Get(level);
        for(int policy=0;policy<3;policy++){
            var run=JewelRun.Start(level);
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
}
