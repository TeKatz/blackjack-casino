namespace BlackjackCasino.Core.Chess;

/// <summary>Offline, bounded deterministic search; no UI or wallet authority.</summary>
public static class ChessAi
{
    public static readonly string[] Difficulties=["easy","normal","hard","expert"];
    private static int Value(char p)=>char.ToLowerInvariant(p) switch{'p'=>100,'n'=>320,'b'=>335,'r'=>500,'q'=>900,'k'=>20000,_=>0};
    private static int Evaluate(ChessPosition p)
    {
        int score=0;
        for(int i=0;i<128;i++){if((i&0x88)!=0||p.Board[i]=='.')continue;
            char pc=p.Board[i];bool white=char.IsUpper(pc);int rank=i>>4,file=i&7;
            int center=14- Math.Abs(2*file-7)-Math.Abs(2*rank-7);
            int extra=char.ToLowerInvariant(pc) switch{'p'=>(white?6-rank:rank-1)*8+center*2,'n'=>center*7,'b'=>center*4,'q'=>center*2,'r'=>center,'k'=>-center*2,_=>0};
            score+=(white?1:-1)*(Value(pc)+extra);
        }
        return p.White?score:-score;
    }
    private static IEnumerable<ChessMove> Ordered(ChessPosition p,IEnumerable<ChessMove> moves)=>moves.OrderByDescending(m=>
        (p.Board[m.To]=='.'?0:10*Value(p.Board[m.To])-Value(p.Board[m.From]))+(m.Promotion=='\0'?0:Value(m.Promotion))+ (m.Flag=="castle"?60:0));
    public static ChessMove? Choose(ChessPosition p,string difficulty, int seed=0)
    {
        var legal=Ordered(p,ChessRules.Legal(p)).ToArray();if(legal.Length==0)return null;
        int tier=Array.IndexOf(Difficulties,difficulty);if(tier<0)tier=1;
        int budget=tier switch{0=>500,1=>2200,2=>8500,_=>22000};
        int maxDepth=tier switch{0=>1,1=>2,2=>3,_=>4};
        var watch=System.Diagnostics.Stopwatch.StartNew();
        int nodes=0;bool exhausted=false;ChessMove best=legal[0];var random=new Random(seed);
        int Search(ChessPosition s,int depth,int alpha,int beta,int ply){
            if(++nodes>budget||((nodes&127)==0&&watch.ElapsedMilliseconds>650)){exhausted=true;return Evaluate(s);}
            if(s.Halfmove>=150||ChessRules.DeadMaterial(s))return 0;
            var moves=ChessRules.Legal(s);
            if(moves.Count==0)return ChessRules.InCheck(s)?-100000+ply:0;
            if(depth<=0)return Evaluate(s);
            foreach(var m in Ordered(s,moves)){
                int v=-Search(ChessRules.Apply(s,m),depth-1,-beta,-alpha,ply+1);
                if(exhausted)return alpha;
                if(v>=beta)return v;
                if(v>alpha)alpha=v;
            }
            return alpha;
        }
        for(int depth=1;depth<=maxDepth;depth++){
            int top=int.MinValue;ChessMove candidate=best;
            foreach(var m in legal){
                int v=-Search(ChessRules.Apply(p,m),depth-1,-110000,110000,1);
                if(exhausted)break;
                if(tier==0&&Math.Abs(v)<90000)v+=random.Next(-100,101);
                if(v>top){top=v;candidate=m;}
            }
            if(exhausted)break;
            best=candidate;
        }
        return best;
    }
}
