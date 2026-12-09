namespace BlackjackCasino.Core.LoungePuzzles;

public sealed record NonogramDefinition(int Size, bool[] Solution, int[][] Rows, int[][] Columns);
public sealed record MahjongTile(int X, int Y, int Z, int Face);
public sealed record PuzzleRun(int[] Marks, int[] History, int Moves, int Hints)
{
    // Missing version in older JSON means the original mirrored Mahjong board.
    public int LayoutVersion { get; init; }
    public static PuzzleRun Empty(int count) => new(new int[count], [], 0, 0) { LayoutVersion = 1 };
}
public sealed record PuzzleStudioProgress
{
    public Dictionary<string, PuzzleRun> Runs { get; init; } = new(StringComparer.Ordinal);
    public HashSet<string> Completed { get; init; } = new(StringComparer.Ordinal);
    public int LastNonogram { get; init; }
    public int LastMahjong { get; init; }
    // Durable per-level records; replaying or restarting never revokes a clear.
    public int MahjongHintlessMask { get; init; }
    public int MahjongFlawlessMask { get; init; }
    public int NonogramHintlessMask { get; init; }
    public int NonogramCleanMask { get; init; }
}
/// <summary>Native, deterministic puzzle rules. No wallet or payout operations.</summary>
public static class PuzzleStudio
{
    public const int NonogramCount = 25;
    public const int MahjongCount = 30;
    public static int Count(string mode) => mode switch
    {
        "nonograms" => NonogramCount, "mahjong" => MahjongCount, _ => 0
    };
    public static string Key(string mode, int level) => mode + ":" + level;
    private static readonly NonogramDefinition[] Pictures = Enumerable.Range(0, NonogramCount).Select(CreatePicture).ToArray();
    private static readonly MahjongTile[][] LegacyLayouts = Enumerable.Range(0, MahjongCount).Select(CreateLegacyLayout).ToArray();
    private sealed record Deal(MahjongTile[] Tiles, int[] Solution);
    private static readonly Deal[] Layouts = Enumerable.Range(0, MahjongCount).Select(CreateLayout).ToArray();

    public static NonogramDefinition Picture(int level) => Pictures[level];
    public static IReadOnlyList<MahjongTile> Layout(int level) => Layouts[level].Tiles;
    public static IReadOnlyList<MahjongTile> Layout(int level, PuzzleRun run) =>
        run.LayoutVersion == 0 ? LegacyLayouts[level] : Layout(level);
    public static int CoordinateStep(PuzzleRun run) => run.LayoutVersion == 0 ? 1 : 2;
    public static IReadOnlyList<int> SolutionOrder(int level) => Array.AsReadOnly(Layouts[level].Solution);
    public static int CellCount(string mode, int level) => mode == "nonograms"
        ? Pictures[level].Solution.Length : Layouts[level].Tiles.Length;
    public static PuzzleRun Run(PuzzleStudioProgress progress, string mode, int level)
    {
        if(progress.Runs.TryGetValue(Key(mode,level),out PuzzleRun? run)
            && (mode!="mahjong" || run.LayoutVersion==1))return run;
        // Never expose the retired mirrored deal, even when merely opening a
        // level had persisted an empty legacy run. Completion receipts are separate.
        return PuzzleRun.Empty(CellCount(mode,level));
    }

    // Every row is a nonempty contiguous run touching the same edge (or its
    // rotated equivalent). The clue for that boundary column is the full size,
    // so every row's start is forced. All clues have exactly one solution.
    private static NonogramDefinition CreatePicture(int level)
    {
        int n = 5 * (1 + level / 5), motif = level % 5;
        bool[] cells = new bool[n * n];
        for (int row = 0; row < n; row++)
        {
            double t = (double)row / (n - 1);
            double width = motif switch
            {
                0 => t, 1 => 1 - Math.Abs(2 * t - 1),
                2 => .3 + .7 * Math.Pow(t, 2),
                3 => .5 + .45 * Math.Sin(t * Math.PI * 3),
                _ => .25 + .65 * Math.Abs(Math.Cos(t * Math.PI * 2))
            };
            int length = Math.Clamp(1 + (int)Math.Round(width * (n - 1)), 1, n);
            for (int col = 0; col < length; col++)
            {
                int x = col, y = row;
                if (motif == 1) x = n - 1 - col;
                if (motif == 2) { x = row; y = col; }
                if (motif == 3) { x = row; y = n - 1 - col; }
                cells[y * n + x] = true;
            }
        }
        int[][] rows = Enumerable.Range(0,n).Select(y => Clues(Enumerable.Range(0,n).Select(x=>cells[y*n+x]))).ToArray();
        int[][] cols = Enumerable.Range(0,n).Select(x => Clues(Enumerable.Range(0,n).Select(y=>cells[y*n+x]))).ToArray();
        return new(n,cells,rows,cols);
    }
    public static int[] Clues(IEnumerable<bool> cells)
    {
        var result = new List<int>(); int count = 0;
        foreach (bool cell in cells)
        {
            if (cell) count++;
            else if (count > 0) { result.Add(count); count = 0; }
        }
        if (count > 0) result.Add(count);
        return result.Count == 0 ? [0] : result.ToArray();
    }
    public static bool IsSolved(int level, PuzzleRun run) =>
        run.Marks.Length == Picture(level).Solution.Length
        && Picture(level).Solution.Select((v,i)=>v == (run.Marks[i] == 1)).All(v=>v);

    public static PuzzleRun? Mark(int level, PuzzleRun run, int index, int mark)
    {
        if (index < 0 || index >= run.Marks.Length || mark is < 0 or > 2 || IsSolved(level, run)) return null;
        int[] marks = (int[])run.Marks.Clone();
        marks[index] = marks[index] == mark ? 0 : mark;
        if (marks[index] == run.Marks[index]) return null;
        return run with { Marks = marks, Moves = Math.Min(1_000_000,run.Moves+1) };
    }
    // Validate the entire batch before changing anything. Apply explicit target
    // marks in order, preserving move counts and the first completed board.
    public static PuzzleRun? Paint(int level,PuzzleRun run,IReadOnlyList<(int Index,int Mark)> edits)
    {
        bool[] solution=Picture(level).Solution;
        if(edits.Count is <1 or >128||run.Marks.Length!=solution.Length||IsSolved(level,run)
            ||edits.Any(e=>e.Index<0||e.Index>=solution.Length||e.Mark is <0 or >2))return null;
        int[] marks=(int[])run.Marks.Clone();int moves=0,incorrect=0;
        for(int i=0;i<marks.Length;i++)if(solution[i]!=(marks[i]==1))incorrect++;
        foreach(var (index,mark) in edits)
        {
            if(marks[index]==mark)continue;
            bool before=solution[index]!=(marks[index]==1),after=solution[index]!=(mark==1);
            incorrect+=(after?1:0)-(before?1:0);
            marks[index]=mark;moves++;
            if(incorrect==0)break;
        }
        return moves==0?null:run with {Marks=marks,Moves=Math.Min(1_000_000,run.Moves+moves)};
    }

    public static PuzzleRun? Hint(int level, PuzzleRun run)
    {
        bool[] solution = Picture(level).Solution;
        for (int i=0;i<solution.Length;i++)
            if (solution[i] ? run.Marks[i]!=1 : run.Marks[i]==1 || run.Marks[i]==0)
            {
                int[] marks = (int[])run.Marks.Clone(); marks[i]=solution[i]?1:2;
                return run with { Marks=marks,Hints=Math.Min(1_000_000,run.Hints+1) };
            }
        return null;
    }

    private static MahjongTile[] CreateLegacyLayout(int level)
    {
        var positions = new List<MahjongTile>();
        // Each layer has even, contiguous rows. Removing the highest layer
        // from the outside inward produces a guaranteed legal pairing order.
        int width=8+2*(level%3), height=6+level/10, layers=2+(level/3)%2;
        for (int z=0;z<layers;z++)
        {
            int w=width-4*z, h=height-2*z;
            if(w<2||h<1)break;
            for(int y=0;y<h;y++)
            {
                int trim=(level%5==1 && (y==0||y==h-1) && w>=6)?2:
                    (level%5==2 && y%2==0 && w>=6)?2:0;
                int left=(width-w)/2+trim/2, rowWidth=w-trim;
                int yy=y+z;
                for(int x=left;x<left+rowWidth;x++)
                    positions.Add(new(x,yy,z,-1));
            }
        }
        var pairs=new List<(int A,int B)>();
        foreach(var row in positions.Select((t,i)=>(Tile:t,Index:i)).GroupBy(x=>(x.Tile.Z,x.Tile.Y)).OrderByDescending(g=>g.Key.Z).ThenBy(g=>g.Key.Y))
        {
            int[] indices=row.OrderBy(x=>x.Tile.X).Select(x=>x.Index).ToArray();
            for(int i=0;i<indices.Length/2;i++)pairs.Add((indices[i],indices[indices.Length-1-i]));
        }
        var random=new Random(19371+level*997);
        int[] faces=Enumerable.Range(0,pairs.Count).Select(i=>i%36).ToArray();
        random.Shuffle(faces);
        for(int i=0;i<pairs.Count;i++)
        {
            var (a,b)=pairs[i];positions[a]=positions[a] with {Face=faces[i]};positions[b]=positions[b] with {Face=faces[i]};
        }
        return positions.ToArray();
    }
    // Five increasingly dense chapters, each with six distinct silhouettes.
    // Positions use half-tile units so upper tiles can overlap several lower tiles.
    private static Deal CreateLayout(int level)
    {
        int tier=level/6, variant=level%6;
        int width=6+2*tier, height=4+tier/2+variant%3;
        var positions=new List<MahjongTile>();
        int layers=tier switch {0=>variant<3?1:2, 1=>2, 2=>2, _=>3};
        // Expert boards deliberately reserve space for all terraces instead
        // of cutting a layer off at the 144-tile budget.
        for(int z=0;z<layers;z++)
        {
            int w=tier==4 && z>0?(z==1?10:6):Math.Max(2,width-4*z);
            int h=tier==4 && z>0?(z==1?3:1):Math.Max(1,height-2*z);
            if(z>0 && (width-4*(z-1)<6 || height-2*(z-1)<3))break;
            for(int y=0;y<h;y++)
            {
                int trim=z==0 && w>=6 ? variant switch
                {
                    1 when y==0||y==h-1=>2,
                    2 when y%2==0=>2,
                    3 when y>0&&y<h-1=>2,
                    4 when y==0||y==h-2=>2,
                    5 when y==1||y==h-1=>2,
                    _=>0
                }:0;
                int rowWidth=w-trim;
                int x0=width-w+trim+(z%2), yy=height-h+2*y+(z%2);
                // Alternating offsets and split outer rows introduce
                // asymmetric edges and additional independent free groups.
                if(z==0 && variant==4)x0+=y%2;
                var row=new List<MahjongTile>();
                for(int x=0;x<rowWidth;x++)
                {
                    if(z==0 && variant==5 && rowWidth>=8 && (y==0||y==h-1)
                        && (x==rowWidth/2-1||x==rowWidth/2))continue;
                    var tile=new MahjongTile(x0+2*x,yy,z,-1);
                    // Every quarter of an upper tile must rest on the layer
                    // below, including half-offset tiles spanning two or four.
                    if(z>0 && !Supported(positions,tile))continue;
                    row.Add(tile);
                }
                if(row.Count%2!=0)row.RemoveAt(row.Count-1);
                if(positions.Count+row.Count>144)throw new InvalidOperationException("Mahjong tile budget exceeded.");
                positions.AddRange(row);
            }
        }
        var random=new Random(73139+level*1901);
        // Construct a witness by removing arbitrary simultaneously free tiles,
        // preferring different rows or layers instead of mirrored row endpoints.
        // Retry only when a geometric choice strands a single tile.
        var order=new List<int>();
        for(int attempt=0;attempt<64;attempt++)
        {
            order.Clear();
            int[] marks=new int[positions.Count];
            while(order.Count<positions.Count)
            {
                int[] free=Enumerable.Range(0,positions.Count).Where(i=>Free(positions,marks,i,2)).ToArray();
                if(free.Length<2)break;
                int a=free[random.Next(free.Length)];
                int[] other=free.Where(i=>i!=a && (positions[i].Y!=positions[a].Y||positions[i].Z!=positions[a].Z)).ToArray();
                int[] candidates=other.Length>0 && random.Next(100)<90?other:free.Where(i=>i!=a).ToArray();
                int b=candidates[random.Next(candidates.Length)];
                marks[a]=marks[b]=1;order.Add(a);order.Add(b);
            }
            if(order.Count==positions.Count)break;
        }
        if(order.Count!=positions.Count)
        {
            // Every row is even; removing top layers before lower ones is a
            // deterministic legal fallback, independent of the random seed.
            order.Clear();
            foreach(var row in positions.Select((t,i)=>(Tile:t,Index:i)).GroupBy(x=>(x.Tile.Z,x.Tile.Y)).OrderByDescending(g=>g.Key.Z).ThenBy(g=>g.Key.Y))
            {
                int[] indices=row.OrderBy(x=>x.Tile.X).Select(x=>x.Index).ToArray();
                for(int i=0;i<indices.Length/2;i++){order.Add(indices[i]);order.Add(indices[^(i+1)]);}
            }
        }
        int pairs=order.Count/2;
        // Early boards mostly have unique pairs. Later boards reuse faces (up to
        // four identical stones), creating genuine choices and possible dead ends.
        int distinct=Math.Max((pairs+1)/2,Math.Min(pairs,24-tier*3));
        int[] palette=Enumerable.Range(0,36).ToArray();
        random.Shuffle(palette);
        int[] faces=Enumerable.Range(0,pairs).Select(i=>palette[i%distinct]).ToArray();
        random.Shuffle(faces);
        for(int i=0;i<pairs;i++)
        {
            int a=order[2*i],b=order[2*i+1];
            positions[a]=positions[a] with {Face=faces[i]};
            positions[b]=positions[b] with {Face=faces[i]};
        }
        return new(positions.ToArray(),order.ToArray());
    }

    private static bool Supported(IReadOnlyList<MahjongTile> tiles,MahjongTile tile)
    {
        for(int y=tile.Y;y<tile.Y+2;y++)
        for(int x=tile.X;x<tile.X+2;x++)
            if(!tiles.Any(t=>t.Z==tile.Z-1 && t.X<=x && x<t.X+2 && t.Y<=y && y<t.Y+2))return false;
        return true;
    }

    public static bool Free(IReadOnlyList<MahjongTile> tiles,int[] marks,int i,int step=2)
    {
        if(i<0||i>=tiles.Count||marks[i]!=0)return false;
        MahjongTile t=tiles[i];bool left=false,right=false;
        for(int j=0;j<tiles.Count;j++)
        {
            if(i==j||marks[j]!=0)continue;
            MahjongTile u=tiles[j];
            if(u.Z>t.Z && Math.Abs(u.X-t.X)<step && Math.Abs(u.Y-t.Y)<step)return false;
            if(u.Z==t.Z && Math.Abs(u.Y-t.Y)<step)
            {left|=u.X==t.X-step;right|=u.X==t.X+step;}
        }
        return !left||!right;
    }
    public static int[] AvailablePair(int level,PuzzleRun run)
    {
        var tiles=Layout(level,run);
        var free=Enumerable.Range(0,tiles.Count).Where(i=>Free(tiles,run.Marks,i,CoordinateStep(run))).ToArray();
        // Prefer a pair from the construction witness if all previous witness
        // pairs are still intact or already removed. Never expose a blocked pair.
        if(run.LayoutVersion==1)
        {
            var solution=Layouts[level].Solution;
            bool intact=true;
            for(int i=0;i<solution.Length;i+=2)
                if(run.Marks[solution[i]]!=run.Marks[solution[i+1]]){intact=false;break;}
            if(intact)
                for(int i=0;i<solution.Length;i+=2)
                {
                    int a=solution[i],b=solution[i+1];
                    if(run.Marks[a]==0 && free.Contains(a) && free.Contains(b))return [a,b];
                }
        }
        for(int a=0;a<free.Length;a++)
            for(int b=a+1;b<free.Length;b++)
                if(tiles[free[a]].Face==tiles[free[b]].Face)return [free[a],free[b]];
        return [];
    }
    public static PuzzleRun? Match(int level,PuzzleRun run,int a,int b)
    {
        var tiles=Layout(level,run);
        if(run.Marks.Length!=tiles.Count||a==b||!Free(tiles,run.Marks,a,CoordinateStep(run))||!Free(tiles,run.Marks,b,CoordinateStep(run))||tiles[a].Face!=tiles[b].Face)return null;
        int[] marks=(int[])run.Marks.Clone();marks[a]=marks[b]=1;
        return run with {Marks=marks,History=[..run.History,a,b],Moves=Math.Min(1_000_000,run.Moves+1)};
    }
    public static PuzzleRun? Undo(int level,PuzzleRun run)
    {
        if(run.History.Length<2||run.Marks.All(m=>m==1))return null;
        int[] marks=(int[])run.Marks.Clone();marks[run.History[^1]]=marks[run.History[^2]]=0;
        return run with {Marks=marks,History=run.History[..^2]};
    }
    public static bool Finished(string mode,int level,PuzzleRun run) =>
        mode=="nonograms"?IsSolved(level,run):run.Marks.All(m=>m==1);
    public static PuzzleStudioProgress Save(PuzzleStudioProgress progress,string mode,int level,PuzzleRun run)
    {
        var runs=new Dictionary<string,PuzzleRun>(progress.Runs,StringComparer.Ordinal){[Key(mode,level)]=run};
        var completed=new HashSet<string>(progress.Completed,StringComparer.Ordinal);
        if(Finished(mode,level,run))completed.Add(Key(mode,level));
        int hintless=progress.MahjongHintlessMask,flawless=progress.MahjongFlawlessMask;
        if(mode=="mahjong"&&run.LayoutVersion==1&&Finished(mode,level,run)&&run.Hints==0)
        {
            hintless|=1<<level;
            if(run.Moves==run.Marks.Length/2)flawless|=1<<level;
        }
        int nonogramHintless=progress.NonogramHintlessMask,nonogramClean=progress.NonogramCleanMask;
        if(mode=="nonograms"&&IsSolved(level,run)&&run.Hints==0)
        {
            nonogramHintless|=1<<level;
            if(run.Moves==run.Marks.Count(m=>m!=0))nonogramClean|=1<<level;
        }
        return progress with {Runs=runs,Completed=completed,MahjongHintlessMask=hintless,MahjongFlawlessMask=flawless,
            NonogramHintlessMask=nonogramHintless,NonogramCleanMask=nonogramClean,
            LastNonogram=mode=="nonograms"?level:progress.LastNonogram,
            LastMahjong=mode=="mahjong"?level:progress.LastMahjong};
    }
    public static int MahjongCompletionMask(IEnumerable<string> completed)
    {
        var ids=completed.ToHashSet(StringComparer.Ordinal);int mask=0;
        for(int level=0;level<MahjongCount;level++)if(ids.Contains(Key("mahjong",level)))mask|=1<<level;
        return mask;
    }
    public static ExpandedChallengeProgress MahjongFacts(ExpandedChallengeProgress previous,PuzzleStudioProgress progress)
    {
        int solved=MahjongCompletionMask(progress.Completed);
        int hintless=progress.MahjongHintlessMask&solved;
        int flawless=progress.MahjongFlawlessMask&hintless;
        // Monotonic union protects already recorded achievements across replay
        // and preferences recovery; the completion set is the native source.
        return previous with {
            MahjongSolvedMask=(previous.MahjongSolvedMask|solved)&0x3fffffff,
            MahjongHintlessMask=(previous.MahjongHintlessMask|hintless)&0x3fffffff,
            MahjongFlawlessMask=(previous.MahjongFlawlessMask|flawless)&0x3fffffff
        };
    }
    private static int NonogramCompletionMask(IEnumerable<string> completed)
    {
        var ids=completed.ToHashSet(StringComparer.Ordinal);int mask=0;
        for(int level=0;level<NonogramCount;level++)if(ids.Contains(Key("nonograms",level)))mask|=1<<level;
        return mask;
    }
    public static ExpandedChallengeProgress NonogramFacts(ExpandedChallengeProgress previous,PuzzleStudioProgress progress)
    {
        int solved=NonogramCompletionMask(progress.Completed);
        int hintless=progress.NonogramHintlessMask&solved,clean=progress.NonogramCleanMask&hintless;
        return previous with {
            NonogramSolvedMask=(previous.NonogramSolvedMask|solved)&0x1ffffff,
            NonogramHintlessMask=(previous.NonogramHintlessMask|hintless)&0x1ffffff,
            NonogramCleanMask=(previous.NonogramCleanMask|clean)&0x1ffffff
        };
    }
    public static PuzzleStudioProgress Normalize(PuzzleStudioProgress? progress)
    {
        if(progress is null)return new();
        var runs=new Dictionary<string,PuzzleRun>(StringComparer.Ordinal);
        var completed=new HashSet<string>(StringComparer.Ordinal);
        foreach(string mode in new[]{"nonograms","mahjong"})
        for(int level=0;level<Count(mode);level++)
        {
            string key=Key(mode,level);
            if(progress.Completed?.Contains(key)==true)completed.Add(key);
            if(progress.Runs is null||!progress.Runs.TryGetValue(key,out PuzzleRun? run)||run is null
                ||run.LayoutVersion is <0 or >1)continue;
            int count=mode=="mahjong"?Layout(level,run).Count:CellCount(mode,level);
            if(run.Marks is null||run.Marks.Length!=count||run.Marks.Any(m=>m<0||m>(mode=="nonograms"?2:1))
                ||run.History is null||run.History.Length>count||run.Moves is <0 or >1_000_000||run.Hints is <0 or >1_000_000)continue;
            if(mode=="mahjong")
            {
                // A different deal cannot safely inherit tile indices or moves.
                // Keep all completion receipts above, retire only old board state.
                if(run.LayoutVersion==0)continue;
                if(run.History.Length%2!=0)continue;
                PuzzleRun replay=PuzzleRun.Empty(count) with {LayoutVersion=run.LayoutVersion};bool valid=true;
                for(int i=0;i<run.History.Length;i+=2)
                {
                    var next=Match(level,replay,run.History[i],run.History[i+1]);
                    if(next is null){valid=false;break;}replay=next;
                }
                if(!valid||!replay.Marks.SequenceEqual(run.Marks))continue;
            }
            runs[key]=run;
        }
        int solved=MahjongCompletionMask(completed);
        int hintless=progress.MahjongHintlessMask&solved,flawless=progress.MahjongFlawlessMask&hintless;
        for(int level=0;level<MahjongCount;level++)
            if(runs.TryGetValue(Key("mahjong",level),out var run)&&run.Hints==0&&Finished("mahjong",level,run))
            {
                hintless|=1<<level;
                if(run.Moves==run.Marks.Length/2)flawless|=1<<level;
            }
        int nonogramSolved=NonogramCompletionMask(completed);
        int nonogramHintless=progress.NonogramHintlessMask&nonogramSolved,nonogramClean=progress.NonogramCleanMask&nonogramHintless;
        for(int level=0;level<NonogramCount;level++)
            if(runs.TryGetValue(Key("nonograms",level),out var pictureRun)&&pictureRun.Hints==0&&IsSolved(level,pictureRun))
            {
                nonogramHintless|=1<<level;
                if(pictureRun.Moves==pictureRun.Marks.Count(m=>m!=0))nonogramClean|=1<<level;
            }
        return progress with {Runs=runs,Completed=completed,MahjongHintlessMask=hintless&solved,MahjongFlawlessMask=flawless&solved,
            NonogramHintlessMask=nonogramHintless&nonogramSolved,NonogramCleanMask=nonogramClean&nonogramSolved,LastNonogram=Math.Clamp(progress.LastNonogram,0,NonogramCount-1),LastMahjong=Math.Clamp(progress.LastMahjong,0,MahjongCount-1)};
    }
}
