using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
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
            Assert.True(crossRow*2>=order.Count/2,$"Level {i+1} must distribute at least half its pairs across rows or layers.");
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
    public void LegacyBoardsNeverAppearAndCompletionReceiptsSurvive()
    {
        var legacy=PuzzleRun.Empty(64) with {LayoutVersion=0};
        legacy=PuzzleRun.Empty(PuzzleStudio.Layout(5,legacy).Count) with {LayoutVersion=0};
        int[] pair=PuzzleStudio.AvailablePair(5,legacy);
        var played=PuzzleStudio.Match(5,legacy,pair[0],pair[1])!;
        var progress=new PuzzleStudioProgress
        {
            Runs=new(){["mahjong:5"]=legacy,["mahjong:0"]=played,["nonograms:0"]=PuzzleRun.Empty(25)},
            Completed=new(){"mahjong:0","mahjong:4"},LastMahjong=5
        };
        // The screenshot regression: an untouched saved Level 06 must use the
        // current 40-tile deal immediately, not the old mirrored 112-tile deal.
        var current=PuzzleStudio.Run(progress,"mahjong",5);
        Assert.Equal(1,current.LayoutVersion);
        Assert.Equal(40,current.Marks.Length);
        Assert.Empty(current.History);
        var restored=PuzzleStudio.Normalize(JsonSerializer.Deserialize<PuzzleStudioProgress>(JsonSerializer.Serialize(progress)));
        Assert.DoesNotContain("mahjong:5",restored.Runs.Keys);
        Assert.DoesNotContain("mahjong:0",restored.Runs.Keys);
        Assert.Contains("nonograms:0",restored.Runs.Keys);
        Assert.Equal(progress.Completed.OrderBy(x=>x),restored.Completed.OrderBy(x=>x));
        Assert.Equal(5,restored.LastMahjong);
        Assert.Equal(40,PuzzleStudio.Run(restored,"mahjong",5).Marks.Length);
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
    public void MahjongChallengesUseDistinctDurableNativeClears()
    {
        var progress=new PuzzleStudioProgress {Completed=new(){"mahjong:5","nonograms:0"}};
        var facts=PuzzleStudio.MahjongFacts(new(),progress);
        Assert.Equal(1<<5,facts.MahjongSolvedMask);
        Assert.Equal(0,facts.MahjongHintlessMask);
        var run=PuzzleRun.Empty(PuzzleStudio.CellCount("mahjong",0));
        var order=PuzzleStudio.SolutionOrder(0);
        for(int i=0;i<order.Count;i+=2)run=PuzzleStudio.Match(0,run,order[i],order[i+1])!;
        progress=PuzzleStudio.Save(progress,"mahjong",0,run);
        progress=PuzzleStudio.Save(progress,"mahjong",0,PuzzleRun.Empty(run.Marks.Length));
        var restored=PuzzleStudio.Normalize(JsonSerializer.Deserialize<PuzzleStudioProgress>(JsonSerializer.Serialize(progress)));
        facts=PuzzleStudio.MahjongFacts(facts,restored);
        Assert.Equal(33,facts.MahjongSolvedMask);
        Assert.Equal(1,facts.MahjongHintlessMask);
        Assert.Equal(1,facts.MahjongFlawlessMask);
        Assert.Equal(facts,PuzzleStudio.MahjongFacts(facts,restored));
        var profile=new PlayerProfileState {ExpandedChallenges=facts};
        var service=new ProgressionService(profile);
        var challenges=ChallengeRegistry.All.Where(c=>c.Category==ChallengeCategory.Mahjong).ToArray();
        Assert.Equal(20,challenges.Length);
        Assert.Equal(2m,ChallengeRegistry.Progress(profile,ChallengeRegistry.TryGet("mahjong-clear-1")!));
        Assert.Equal(2m,ChallengeRegistry.Progress(profile,ChallengeRegistry.TryGet("mahjong-chapter-1")!));
        Assert.Equal(1m,ChallengeRegistry.Progress(profile,ChallengeRegistry.TryGet("mahjong-flawless-1")!));
        Assert.True(service.ClaimChallenge("mahjong-clear-1").Success);
        Assert.False(service.ClaimChallenge("mahjong-clear-1").Success);
        Assert.False(service.ClaimChallenge("mahjong-clear-3").Success);
        profile.ExpandedChallenges=new(){MahjongSolvedMask=0x3fffffff,MahjongHintlessMask=0x3fffffff,MahjongFlawlessMask=0x3fffffff};
        Assert.All(challenges,c=>Assert.True(ChallengeRegistry.Complete(profile,c)));
    }

    [Fact]
    public void NonogramChallengesKeepDistinctClearsAndQualityAfterReplay()
    {
        var progress=new PuzzleStudioProgress {Completed=new(){"nonograms:4","mahjong:0"}};
        var facts=PuzzleStudio.NonogramFacts(new(),progress);
        Assert.Equal(16,facts.NonogramSolvedMask);
        var picture=PuzzleStudio.Picture(0);
        var run=PuzzleRun.Empty(picture.Solution.Length);
        // A cross is a valid one-time mark, not a correction.
        for(int i=0;i<picture.Solution.Length;i++)
            if(!picture.Solution[i])run=PuzzleStudio.Mark(0,run,i,2)!;
        for(int i=0;i<picture.Solution.Length;i++)
            if(picture.Solution[i])run=PuzzleStudio.Mark(0,run,i,1)!;
        Assert.True(PuzzleStudio.IsSolved(0,run));
        progress=PuzzleStudio.Save(progress,"nonograms",0,run);
        progress=PuzzleStudio.Save(progress,"nonograms",0,PuzzleRun.Empty(run.Marks.Length));
        var restored=PuzzleStudio.Normalize(JsonSerializer.Deserialize<PuzzleStudioProgress>(JsonSerializer.Serialize(progress)));
        facts=PuzzleStudio.NonogramFacts(facts,restored);
        Assert.Equal(17,facts.NonogramSolvedMask);
        Assert.Equal(1,facts.NonogramHintlessMask);
        Assert.Equal(1,facts.NonogramCleanMask);
        Assert.Equal(facts,PuzzleStudio.NonogramFacts(facts,restored));
        var profile=new PlayerProfileState {ExpandedChallenges=facts};
        var service=new ProgressionService(profile);
        var challenges=ChallengeRegistry.All.Where(c=>c.Category==ChallengeCategory.Nonograms).ToArray();
        Assert.Equal(20,challenges.Length);
        Assert.Equal(2m,ChallengeRegistry.Progress(profile,ChallengeRegistry.TryGet("nonogram-size-5")!));
        Assert.True(service.ClaimChallenge("nonogram-clear-1").Success);
        Assert.False(service.ClaimChallenge("nonogram-clear-1").Success);
        Assert.False(service.ClaimChallenge("nonogram-clear-3").Success);
        profile.ExpandedChallenges=new(){NonogramSolvedMask=0x1ffffff,NonogramHintlessMask=0x1ffffff,NonogramCleanMask=0x1ffffff};
        Assert.All(challenges,c=>Assert.True(ChallengeRegistry.Complete(profile,c)));
    }

    [Fact]
    public void NonogramPaintBatchesPreserveSequentialRulesAndRejectMalformedEdits()
    {
        var picture=PuzzleStudio.Picture(20);
        var original=PuzzleRun.Empty(picture.Solution.Length);
        var edits=new (int Index,int Mark)[]{(0,1),(1,2),(0,0),(2,1)};
        var batch=PuzzleStudio.Paint(20,original,edits)!;
        var sequential=original;
        foreach(var (index,mark) in edits)sequential=PuzzleStudio.Mark(20,sequential,index,mark)!;
        Assert.Equal(sequential.Marks,batch.Marks);
        Assert.Equal(sequential.Moves,batch.Moves);
        Assert.All(original.Marks,m=>Assert.Equal(0,m));
        Assert.Null(PuzzleStudio.Paint(20,original,[(0,1),(625,1)]));
        Assert.Null(PuzzleStudio.Paint(20,original,[(0,3)]));
        Assert.Null(PuzzleStudio.Paint(20,original,[]));
        Assert.Null(PuzzleStudio.Paint(20,original,Enumerable.Repeat((0,1),129).ToArray()));
        Assert.Null(PuzzleStudio.Paint(20,original,[(0,0)]));
        var small=PuzzleStudio.Picture(0);
        var final=Enumerable.Range(0,small.Solution.Length).Where(i=>small.Solution[i]).Select(i=>(i,1)).ToList();
        final.Add((0,2));
        var solved=PuzzleStudio.Paint(0,PuzzleRun.Empty(small.Solution.Length),final)!;
        Assert.True(PuzzleStudio.IsSolved(0,solved));
        Assert.Equal(final.Count-1,solved.Moves);
    }

    [Fact]
    public void NonogramHintsAndCorrectionsDoNotEarnCleanClears()
    {
        var picture=PuzzleStudio.Picture(0);
        var run=PuzzleRun.Empty(picture.Solution.Length);
        int first=Array.FindIndex(picture.Solution,x=>x);
        run=PuzzleStudio.Mark(0,run,first,1)!;
        run=PuzzleStudio.Mark(0,run,first,1)!;
        for(int i=0;i<picture.Solution.Length;i++)if(picture.Solution[i])run=PuzzleStudio.Mark(0,run,i,1)!;
        var progress=PuzzleStudio.Save(new(),"nonograms",0,run);
        Assert.Equal(1,progress.NonogramHintlessMask);
        Assert.Equal(0,progress.NonogramCleanMask);
        progress=PuzzleStudio.Save(new(),"nonograms",0,run with {Hints=1});
        Assert.Equal(0,progress.NonogramHintlessMask);
        Assert.Equal(0,progress.NonogramCleanMask);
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
