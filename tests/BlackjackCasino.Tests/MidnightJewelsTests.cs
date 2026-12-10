using BlackjackCasino.Core.Jewels;
namespace BlackjackCasino.Tests;
public sealed class MidnightJewelsTests
{
    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    public void InitialBoardsAreDeterministicMatchFreeAndPlayable(int level){
        var a=JewelRun.StartLegacy(level);var b=JewelRun.StartLegacy(level);
        Assert.True(a.Valid());Assert.Equal(a.Board,b.Board);Assert.Empty(JewelRun.Matches(a.Board));Assert.NotNull(JewelRun.FindMove(a.Board));
        Assert.False(a.Swap(0,63).Accepted);Assert.Equal(JewelCampaign.Get(level,0).Moves,a.Moves);
    }
    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    public void AuthoredLevelHasWinningPath(int level){
        var run=JewelRun.StartLegacy(level);
        while(run.Result=="playing"){
            JewelRun? best=null;
            int utility=-1;
            for(int i=0;i<64;i++)foreach(int j in new[]{i%8<7?i+1:-1,i<56?i+8:-1}){
                if(j<0)continue;
                var copy=System.Text.Json.JsonSerializer.Deserialize<JewelRun>(System.Text.Json.JsonSerializer.Serialize(run))!;
                if(!copy.Swap(i,j).Accepted)continue;
                var spec=JewelCampaign.Get(level,0);
                int value=(copy.Score-run.Score)+500*(Math.Min(copy.Collected[1],spec.Emeralds)+Math.Min(copy.Collected[2],spec.Rubies)+Math.Min(copy.Collected[3],spec.Sapphires));
                if(copy.Result=="win")value+=1000000;
                if(value>utility){utility=value;best=copy;}
            }
            Assert.NotNull(best);run=best!;Assert.True(run.Valid());
        }
        Assert.Equal("win",run.Result);
        var career=new JewelCareer{Active=run};career.Record();int stars=career.Stars[level-1];career.Record();Assert.Equal(stars,career.Stars[level-1]);
    }
    [Fact]
    public void ValidSwapCostsOneMoveAndProducesStableUniqueIdentities(){
        var run=JewelRun.StartLegacy(1);var move=JewelRun.FindMove(run.Board)!;
        var turn=run.Swap(move[0],move[1]);
        Assert.True(turn.Accepted);Assert.Equal(19,run.Moves);Assert.Equal("swap",turn.Frames[0].Kind);
        Assert.Contains(turn.Frames,f=>f.Kind=="clear");Assert.Contains(turn.Frames,f=>f.Kind=="fall");Assert.True(run.Valid());Assert.True(run.Score>0);
    }
}
