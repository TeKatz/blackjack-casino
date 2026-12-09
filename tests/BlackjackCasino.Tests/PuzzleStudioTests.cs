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
    public void AllThirtyDealsHaveDistinctGeometryAndLegalSolutions()
    {
        var shapes=new HashSet<string>();
        for(int i=0;i<PuzzleStudio.MahjongCount;i++)
        {
            var tiles=PuzzleStudio.Layout(i);
            Assert.InRange(tiles.Count, 12, 144);
            Assert.Equal(0,tiles.Count%2);
            Assert.Equal(tiles.Count,tiles.Select(t=>(t.X,t.Y,t.Z)).Distinct().Count());
            foreach(var tile in tiles.Where(t=>t.Z>0))
            for(int y=tile.Y;y<tile.Y+2;y++)
            for(int x=tile.X;x<tile.X+2;x++)
                Assert.Contains(tiles,t=>t.Z==tile.Z-1&&t.X<=x&&x<t.X+2&&t.Y<=y&&y<t.Y+2);
            Assert.True(shapes.Add(string.Join(";",tiles.Select(t=>$"{t.X},{t.Y},{t.Z}"))));
            Assert.All(tiles.GroupBy(t=>t.Face),g=>Assert.Contains(g.Count(),new[]{2,4}));
            var order=PuzzleStudio.SolutionOrder(i);
            Assert.Equal(tiles.Count,order.Count);
            Assert.Equal(tiles.Count,order.Distinct().Count());
            PuzzleRun run=PuzzleRun.Empty(tiles.Count);
            int crossRow=0;
            for(int j=0;j<order.Count;j+=2)
            {
                var a=tiles[order[j]];var b=tiles[order[j+1]];
                if(a.Y!=b.Y||a.Z!=b.Z)crossRow++;
                var next=PuzzleStudio.Match(i,run,order[j],order[j+1]);
                Assert.NotNull(next);run=next!;
            }
            Assert.True(crossRow>0);
            Assert.True(PuzzleStudio.Finished("mahjong",i,run));
            var progress=PuzzleStudio.Save(new(),"mahjong",i,run);
            var restored=PuzzleStudio.Normalize(JsonSerializer.Deserialize<PuzzleStudioProgress>(JsonSerializer.Serialize(progress)));
            Assert.Contains(PuzzleStudio.Key("mahjong",i),restored.Completed);
            Assert.Equal(run.Marks,PuzzleStudio.Run(restored,"mahjong",i).Marks);
        }
        Assert.True(PuzzleStudio.Layout(29).Count>PuzzleStudio.Layout(0).Count*2);
        Assert.True(PuzzleStudio.Layout(29).Max(t=>t.Z)>PuzzleStudio.Layout(0).Max(t=>t.Z));
        Assert.Contains(PuzzleStudio.Layout(29).GroupBy(t=>t.Face),g=>g.Count()==4);
    }

    [Fact]
    public void HalfTileOverlapAndBothSideBlocksAreEnforced()
    {
        MahjongTile[] tiles=[new(2,2,0,1),new(0,2,0,2),new(4,2,0,3),new(3,3,1,1)];
        int[] marks=[0,0,0,0];
        Assert.False(PuzzleStudio.Free(tiles,marks,0));
        marks[3]=1;
        Assert.False(PuzzleStudio.Free(tiles,marks,0));
        marks[1]=1;
        Assert.True(PuzzleStudio.Free(tiles,marks,0));
    }

    [Fact]
    public void OriginalSavedBoardsContinueUntilRestart()
    {
        var legacy=PuzzleRun.Empty(64) with {LayoutVersion=0};
        legacy=PuzzleRun.Empty(PuzzleStudio.Layout(0,legacy).Count) with {LayoutVersion=0};
        int[] pair=PuzzleStudio.AvailablePair(0,legacy);
        var played=PuzzleStudio.Match(0,legacy,pair[0],pair[1])!;
        var progress=PuzzleStudio.Normalize(PuzzleStudio.Save(new(),"mahjong",0,played));
        Assert.Equal(0,PuzzleStudio.Run(progress,"mahjong",0).LayoutVersion);
        Assert.Equal(played.Marks,PuzzleStudio.Run(progress,"mahjong",0).Marks);
        var reset=PuzzleRun.Empty(PuzzleStudio.CellCount("mahjong",0));
        Assert.Equal(1,reset.LayoutVersion);
        Assert.NotEqual(legacy.Marks.Length,reset.Marks.Length);
    }

    [Fact]
    public void ConstructionHintsCanSolveEachFreshBoard()
    {
        for(int i=0;i<PuzzleStudio.MahjongCount;i++)
        {
            var run=PuzzleRun.Empty(PuzzleStudio.Layout(i).Count);
            for(int j=0;j<run.Marks.Length/2;j++)
            {
                int[] pair=PuzzleStudio.AvailablePair(i,run);
                Assert.Equal(2,pair.Length);
                var next=PuzzleStudio.Match(i,run,pair[0],pair[1]);
                Assert.NotNull(next);run=next!;
            }
            Assert.True(PuzzleStudio.Finished("mahjong",i,run));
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
