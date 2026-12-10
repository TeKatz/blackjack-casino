namespace BlackjackCasino.Core.Jewels;

public sealed record Jewel(int Id,int Color);
public sealed record JewelLevel(int Number,string Name,int Moves,int Score,int Emeralds,int Rubies,int Sapphires,uint Seed);
public sealed record JewelFrame(Jewel?[] Board,int[] Removed,int Score,int[] Collected,int Chain,string Kind);
public sealed record JewelTurn(bool Accepted,JewelFrame[] Frames,string Message);
public static class JewelCampaign
{
    public static readonly JewelLevel[] Levels=[
        new(1,"The Emerald Room",20,1800,0,0,0,0xF137AEu),
        new(2,"The Ruby Chamber",23,0,18,18,0,0xA925B1u),
        new(3,"The Sapphire Suite",26,3500,0,20,20,0x72A991u)
    ];
    public static JewelLevel Get(int level)=>Levels[level-1];
}
public sealed class JewelRun
{
    public int Level {get;set;}=1;
    public uint RandomState {get;set;}=1;
    public int NextId {get;set;}=1;
    public Jewel?[] Board {get;set;}=new Jewel?[64];
    public int Moves {get;set;}
    public int Score {get;set;}
    public int[] Collected {get;set;}=new int[6];
    public int BestChain {get;set;}
    public string Result {get;set;}="playing";
    public static JewelRun Start(int level){
        var spec=JewelCampaign.Get(level);
        var run=new JewelRun{Level=level,Moves=spec.Moves,RandomState=spec.Seed};
        run.FillPlayable();
        return run;
    }
    private int Random(int n){
        uint x=RandomState;x^=x<<13;x^=x>>17;x^=x<<5;RandomState=x==0?1:x;return (int)(RandomState%(uint)n);
    }
    private Jewel New(int color)=>new(NextId++,color);
    private void FillPlayable(){
        for(int attempt=0;attempt<128;attempt++){
            Board=new Jewel?[64];
            for(int i=0;i<64;i++){
                var allowed=Enumerable.Range(0,6).Where(c=>!(i%8>=2&&Board[i-1]?.Color==c&&Board[i-2]?.Color==c)&&!(i>=16&&Board[i-8]?.Color==c&&Board[i-16]?.Color==c)).ToArray();
                Board[i]=New(allowed[Random(allowed.Length)]);
            }
            if(FindMove(Board) is not null)return;
        }
        throw new InvalidOperationException("Could not generate playable jewel board.");
    }
    public static bool Adjacent(int a,int b)=>a>=0&&a<64&&b>=0&&b<64&&(Math.Abs(a/8-b/8)+Math.Abs(a%8-b%8)==1);
    public static int[] Matches(Jewel?[] board){
        var matched=new HashSet<int>();
        for(int axis=0;axis<2;axis++)for(int line=0;line<8;line++){
            int At(int p)=>axis==0?line*8+p:p*8+line;
            for(int p=0;p<8;){
                int start=p;var color=board[At(p)]?.Color;p++;
                while(p<8&&color.HasValue&&board[At(p)]?.Color==color)p++;
                if(color.HasValue&&p-start>=3)for(int j=start;j<p;j++)matched.Add(At(j));
            }
        }
        return matched.Order().ToArray();
    }
    public static int[]? FindMove(Jewel?[] board){
        var copy=(Jewel?[])board.Clone();
        for(int i=0;i<64;i++)foreach(int j in new[]{i%8<7?i+1:-1,i<56?i+8:-1}){
            if(j<0||copy[i]?.Color==copy[j]?.Color)continue;
            (copy[i],copy[j])=(copy[j],copy[i]);bool ok=Matches(copy).Length>0;(copy[i],copy[j])=(copy[j],copy[i]);
            if(ok)return [i,j];
        }
        return null;
    }
    public bool GoalReached(){
        var spec=JewelCampaign.Get(Level);
        return Score>=spec.Score&&Collected[1]>=spec.Emeralds&&Collected[2]>=spec.Rubies&&Collected[3]>=spec.Sapphires;
    }
    private JewelFrame Frame(string kind,int chain=0,int[]? removed=null)=>new((Jewel?[])Board.Clone(),removed??[],Score,(int[])Collected.Clone(),chain,kind);
    public JewelTurn Swap(int a,int b){
        if(Result!="playing"||!Adjacent(a,b))return new(false,[],"illegal");
        (Board[a],Board[b])=(Board[b],Board[a]);
        var matches=Matches(Board);
        if(matches.Length==0){(Board[a],Board[b])=(Board[b],Board[a]);return new(false,[],"no-match");}
        Moves--;
        var frames=new List<JewelFrame>{Frame("swap")};
        int chain=0;
        while(matches.Length>0){
            chain++;BestChain=Math.Max(BestChain,chain);
            foreach(int i in matches){var g=Board[i]!;Collected[g.Color]++;Score+=50*chain;}
            frames.Add(Frame("clear",chain,matches));
            foreach(int i in matches)Board[i]=null;
            for(int col=0;col<8;col++){
                int dest=7;
                for(int row=7;row>=0;row--){
                    var g=Board[row*8+col];if(g is null)continue;
                    Board[dest*8+col]=g;dest--;
                }
                for(int row=dest;row>=0;row--)Board[row*8+col]=New(Random(6));
            }
            frames.Add(Frame("fall",chain));
            matches=Matches(Board);
            // Bound an extraordinarily long random cascade without losing already counted matches.
            if(chain>=64&&matches.Length>0){FillPlayable();frames.Add(Frame("shuffle",chain));break;}
        }
        if(GoalReached())Result="win";
        else if(Moves<=0)Result="loss";
        else if(FindMove(Board) is null){FillPlayable();frames.Add(Frame("shuffle",chain));}
        return new(true,frames.ToArray(),"");
    }
    public bool Valid()=>Level is >=1 and <=3&&RandomState!=0&&NextId>0&&Board is {Length:64}&&Board.All(g=>g is {Color:>=0 and <=5,Id:>0}&&g.Id<NextId)&&Board.Select(g=>g!.Id).Distinct().Count()==64&&Collected is {Length:6}&&Collected.All(x=>x>=0)&&Score>=0&&Moves>=0&&Moves<=JewelCampaign.Get(Level).Moves&&(Result is "playing" or "win" or "loss")&&Matches(Board).Length==0&&(Result!="playing"||Moves>0&&FindMove(Board) is not null);
}
public sealed class JewelCareer
{
    public JewelRun? Active {get;set;}
    public int Unlocked {get;set;}=1;
    public int[] BestScores {get;set;}=new int[3];
    public int[] Stars {get;set;}=new int[3];
    public void Record(){
        if(Active is not {Result:"win"} r)return;
        int i=r.Level-1;
        BestScores[i]=Math.Max(BestScores[i],r.Score);
        int stars=r.Moves>=JewelCampaign.Get(r.Level).Moves/3?3:r.Moves>=3?2:1;
        Stars[i]=Math.Max(Stars[i],stars);
        Unlocked=Math.Max(Unlocked,Math.Min(3,r.Level+1));
    }
}
