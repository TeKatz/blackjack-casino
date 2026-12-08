using System.Text.Json;
using BlackjackCasino.Core.LoungePuzzles;

namespace BlackjackCasino.Tests;

public sealed class PuzzleStudioTests
{
    [Fact]
    public void EveryPictureHasAForcedBoundaryAndValidClues()
    {
        for(int i=0;i<PuzzleStudio.NonogramCount;i++)
        {
            var p=PuzzleStudio.Picture(i);
            Assert.Equal(5*(1+i/5),p.Size);
            Assert.True(p.Columns[0].SequenceEqual(new[]{p.Size})||p.Columns[^1].SequenceEqual(new[]{p.Size})
                ||p.Rows[0].SequenceEqual(new[]{p.Size})||p.Rows[^1].SequenceEqual(new[]{p.Size}));
            PuzzleRun run=PuzzleRun.Empty(p.Solution.Length);
            Assert.False(PuzzleStudio.IsSolved(i,run));
            for(int j=0;j<p.Solution.Length;j++)if(p.Solution[j])run=PuzzleStudio.Mark(i,run,j,1)!;
            Assert.True(PuzzleStudio.IsSolved(i,run));
            Assert.Null(PuzzleStudio.Mark(i,run,0,2));
        }
    }

    [Fact]
    public void AllThirtyLayoutsCanBeRemovedFromTheTopOutsideIn()
    {
        for(int i=0;i<PuzzleStudio.MahjongCount;i++)
        {
            var tiles=PuzzleStudio.Layout(i);
            PuzzleRun run=PuzzleRun.Empty(tiles.Count);
            foreach(var row in tiles.Select((t,j)=>(Tile:t,Index:j)).GroupBy(x=>(x.Tile.Z,x.Tile.Y)).OrderByDescending(g=>g.Key.Z).ThenBy(g=>g.Key.Y))
            {
                int[] indices=row.OrderBy(x=>x.Tile.X).Select(x=>x.Index).ToArray();
                for(int j=0;j<indices.Length/2;j++)
                {
                    var next=PuzzleStudio.Match(i,run,indices[j],indices[^(j+1)]);
                    Assert.NotNull(next);run=next!;
                }
            }
            Assert.True(PuzzleStudio.Finished("mahjong",i,run));
            var progress=PuzzleStudio.Save(new(),"mahjong",i,run);
            var restored=PuzzleStudio.Normalize(JsonSerializer.Deserialize<PuzzleStudioProgress>(JsonSerializer.Serialize(progress)));
            Assert.Contains(PuzzleStudio.Key("mahjong",i),restored.Completed);
            Assert.Equal(run.Marks,PuzzleStudio.Run(restored,"mahjong",i).Marks);
        }
    }

    [Fact]
    public void PairMovesValidateAvailabilityAndUndoWithoutAffectingOtherPuzzles()
    {
        var run=PuzzleRun.Empty(PuzzleStudio.Layout(0).Count);
        int[] pair=PuzzleStudio.AvailablePair(0,run);
        Assert.Equal(2,pair.Length);
        Assert.Null(PuzzleStudio.Match(0,run,pair[0],pair[0]));
        var after=PuzzleStudio.Match(0,run,pair[0],pair[1])!;
        Assert.Null(PuzzleStudio.Match(0,after,pair[0],pair[1]));
        Assert.Equal(run.Marks,PuzzleStudio.Undo(0,after)!.Marks);
        var progress=PuzzleStudio.Save(new(),"mahjong",0,after);
        Assert.Empty(PuzzleStudio.Run(progress,"mahjong",1).History);
        Assert.Empty(PuzzleStudio.Normalize(progress with {Runs=new(){["mahjong:0"]=after with {History=[-1,0]}}}).Runs);
    }
}
