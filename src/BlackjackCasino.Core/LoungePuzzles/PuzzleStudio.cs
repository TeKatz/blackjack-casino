namespace BlackjackCasino.Core.LoungePuzzles;

public sealed record NonogramDefinition(int Size, bool[] Solution, int[][] Rows, int[][] Columns);
public sealed record MahjongTile(int X, int Y, int Z, int Face);
public sealed record PuzzleRun(int[] Marks, int[] History, int Moves, int Hints)
{
    public static PuzzleRun Empty(int count) => new(new int[count], [], 0, 0);
}
public sealed record PuzzleStudioProgress
{
    public Dictionary<string, PuzzleRun> Runs { get; init; } = new(StringComparer.Ordinal);
    public HashSet<string> Completed { get; init; } = new(StringComparer.Ordinal);
    public int LastNonogram { get; init; }
    public int LastMahjong { get; init; }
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
    private static readonly MahjongTile[][] Layouts = Enumerable.Range(0, MahjongCount).Select(CreateLayout).ToArray();

    public static NonogramDefinition Picture(int level) => Pictures[level];
    public static IReadOnlyList<MahjongTile> Layout(int level) => Layouts[level];
    public static int CellCount(string mode, int level) => mode == "nonograms"
        ? Pictures[level].Solution.Length : Layouts[level].Length;
    public static PuzzleRun Run(PuzzleStudioProgress progress, string mode, int level) =>
        progress.Runs.TryGetValue(Key(mode, level), out PuzzleRun? run) ? run : PuzzleRun.Empty(CellCount(mode, level));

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

    private static MahjongTile[] CreateLayout(int level)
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
    public static bool Free(IReadOnlyList<MahjongTile> tiles,int[] marks,int i)
    {
        if(i<0||i>=tiles.Count||marks[i]!=0)return false;
        MahjongTile t=tiles[i];bool left=false,right=false;
        for(int j=0;j<tiles.Count;j++)
        {
            if(i==j||marks[j]!=0)continue;
            MahjongTile u=tiles[j];
            if(u.Z>t.Z && u.X==t.X && u.Y==t.Y)return false;
            if(u.Z==t.Z && u.Y==t.Y){left|=u.X==t.X-1;right|=u.X==t.X+1;}
        }
        return !left||!right;
    }
    public static int[] AvailablePair(int level,PuzzleRun run)
    {
        var tiles=Layout(level);
        var free=Enumerable.Range(0,tiles.Count).Where(i=>Free(tiles,run.Marks,i)).ToArray();
        for(int a=0;a<free.Length;a++)
            for(int b=a+1;b<free.Length;b++)
                if(tiles[free[a]].Face==tiles[free[b]].Face)return [free[a],free[b]];
        return [];
    }
    public static PuzzleRun? Match(int level,PuzzleRun run,int a,int b)
    {
        var tiles=Layout(level);
        if(a==b||!Free(tiles,run.Marks,a)||!Free(tiles,run.Marks,b)||tiles[a].Face!=tiles[b].Face)return null;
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
        return progress with {Runs=runs,Completed=completed,
            LastNonogram=mode=="nonograms"?level:progress.LastNonogram,
            LastMahjong=mode=="mahjong"?level:progress.LastMahjong};
    }
    public static PuzzleStudioProgress Normalize(PuzzleStudioProgress? progress)
    {
        if(progress is null)return new();
        var runs=new Dictionary<string,PuzzleRun>(StringComparer.Ordinal);
        var completed=new HashSet<string>(StringComparer.Ordinal);
        foreach(string mode in new[]{"nonograms","mahjong"})
        for(int level=0;level<Count(mode);level++)
        {
            string key=Key(mode,level);int count=CellCount(mode,level);
            if(progress.Completed?.Contains(key)==true)completed.Add(key);
            if(progress.Runs is null||!progress.Runs.TryGetValue(key,out PuzzleRun? run)||run is null
                ||run.Marks is null||run.Marks.Length!=count||run.Marks.Any(m=>m<0||m>(mode=="nonograms"?2:1))
                ||run.History is null||run.History.Length>count||run.Moves is <0 or >1_000_000||run.Hints is <0 or >1_000_000)continue;
            if(mode=="mahjong")
            {
                if(run.History.Length%2!=0)continue;
                PuzzleRun replay=PuzzleRun.Empty(count);bool valid=true;
                for(int i=0;i<run.History.Length;i+=2)
                {
                    var next=Match(level,replay,run.History[i],run.History[i+1]);
                    if(next is null){valid=false;break;}replay=next;
                }
                if(!valid||!replay.Marks.SequenceEqual(run.Marks))continue;
            }
            runs[key]=run;
        }
        return progress with {Runs=runs,Completed=completed,LastNonogram=Math.Clamp(progress.LastNonogram,0,NonogramCount-1),LastMahjong=Math.Clamp(progress.LastMahjong,0,MahjongCount-1)};
    }
}
