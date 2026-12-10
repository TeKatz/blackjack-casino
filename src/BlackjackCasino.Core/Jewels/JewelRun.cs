namespace BlackjackCasino.Core.Jewels;

public sealed record Jewel(int Id,int Color,string? Special=null);
public sealed record JewelEffect(string Kind,int Origin,int[] Targets);
public sealed record JewelFrame(Jewel?[] Board,int[] Removed,int Score,int[] Collected,int Chain,string Kind,JewelTerrain? Terrain=null,int Delivered=0,JewelEffect[]? Effects=null);
public sealed record JewelTurn(bool Accepted,JewelFrame[] Frames,string Message);
public sealed partial class JewelRun
{
    public int Level {get;set;}=1;
    public uint RandomState {get;set;}=1;
    public int NextId {get;set;}=1;
    public Jewel?[] Board {get;set;}=new Jewel?[64];
    public int Moves {get;set;}
    public bool Cozy {get;set;}
    public int MovesUsed {get;set;}
    [System.Text.Json.Serialization.JsonIgnore]
    public int EarnedStars=>Result=="win"&&!Cozy?(Moves>=Spec.Moves/3?3:Moves>=3?2:1):0;
    public int Score {get;set;}
    public int[] Collected {get;set;}=new int[6];
    public int BestChain {get;set;}
    public string Result {get;set;}="playing";
    public JewelTerrain Terrain {get;set;}=new();
    public int Delivered {get;set;}
    // Missing version in historical saves means version zero, not the current layout.
    public int RulesVersion {get;set;}
    public int PriorFailures {get;set;}
    public bool HarmonyEnabled {get;set;}
    public bool ResultRecorded {get;set;}
    public int HelpedRefills {get;set;}
    [System.Text.Json.Serialization.JsonIgnore]
    public JewelLevel Spec=>JewelCampaign.Get(Level,RulesVersion);
    public bool Advanced=>RulesVersion>=1||Level>=4;
    [System.Text.Json.Serialization.JsonIgnore]
    private bool PowersEnabled=>Level>=4;
    public static JewelRun Start(int level,int priorFailures=0,bool harmony=true,bool cozy=false){
        var spec=JewelCampaign.Get(level);
        int failures=Math.Clamp(priorFailures,0,20);
        JewelRun Create(uint seed){
            var r=new JewelRun{Level=level,Moves=spec.Moves,RandomState=seed==0?1:seed,RulesVersion=JewelCampaign.CurrentRulesVersion,PriorFailures=failures,HarmonyEnabled=harmony&&!cozy,Cozy=cozy};
            r.StartAdvanced(spec);return r;
        }
        var baseline=Create(spec.Seed);
        // Retry openings may vary only if the alternate legal board has at least as
        // much measured opportunity as the authored-seed board. Never replace lessons.
        if(harmony&&!cozy&&failures>=2&&level>8){
            try{
                var candidate=Create(unchecked(spec.Seed^(0x9E3779B9u*(uint)failures)));
                var original=baseline.MeasureRefill(spec);var next=candidate.MeasureRefill(spec);
                if(next.Immediate>=original.Immediate&&next.BestMove>=original.BestMove&&next.Mobility>=original.Mobility&&
                    (next.BestMove>original.BestMove||next.Mobility>original.Mobility))return candidate;
            }catch(InvalidOperationException){/* retain the validated authored opening */}
        }
        return baseline;
    }
    // Historical deterministic engine and definitions, retained for migration and regression tests.
    public static JewelRun StartLegacy(int level){
        var spec=JewelCampaign.Get(level,0);
        var run=new JewelRun{Level=level,Moves=spec.Moves,RandomState=spec.Seed};
        if(run.Advanced)run.StartAdvanced(spec);else run.FillPlayable();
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
        var spec=Spec;
        return Score>=spec.Score&&Collected[1]>=spec.Emeralds&&Collected[2]>=spec.Rubies&&Collected[3]>=spec.Sapphires&&Collected[0]>=spec.Diamonds&&Collected[4]>=spec.Topaz&&Collected[5]>=spec.Garnets&&(!Advanced||Terrain.Remaining==0&&Delivered>=spec.TreasureGoal);
    }
    private JewelFrame Frame(string kind,int chain=0,int[]? removed=null)=>new((Jewel?[])Board.Clone(),removed??[],Score,(int[])Collected.Clone(),chain,kind,Terrain.Copy(),Delivered,[]);
    public JewelTurn Swap(int a,int b){
        if(Advanced)return SwapAdvanced(a,b);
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
    public bool Valid()=>Cozy&&RulesVersion==0?false:RulesVersion is <0 or >JewelCampaign.CurrentRulesVersion||Level<1||Level>JewelCampaign.Count||RulesVersion==0&&Level>JewelCampaign.LegacyLevels.Length?false:Advanced?ValidAdvanced():Level is >=1 and <=3&&RandomState!=0&&NextId>0&&Board is {Length:64}&&Board.All(g=>g is {Color:>=0 and <=5,Id:>0}&&g.Id<NextId&&string.IsNullOrEmpty(g.Special))&&Board.Select(g=>g!.Id).Distinct().Count()==64&&Collected is {Length:6}&&Collected.All(x=>x>=0)&&Score>=0&&Moves>=0&&Moves<=Spec.Moves&&(Result is "playing" or "win" or "loss")&&Matches(Board).Length==0&&(Result!="playing"||Moves>0&&FindMove(Board) is not null);
}
public sealed class JewelCareer
{
    public JewelRun? Active {get;set;}
    public int Unlocked {get;set;}=1;
    public int[] BestScores {get;set;}=new int[JewelCampaign.Count];
    public int[] Stars {get;set;}=new int[JewelCampaign.Count];
    public int[] FailedAttempts {get;set;}=new int[JewelCampaign.Count];
    public bool[] CozyCompleted {get;set;}=new bool[JewelCampaign.Count];
    public JewelCosmetics Cosmetics {get;set;}=new();
    public void Normalize(){
        var scores=new int[JewelCampaign.Count];var stars=new int[JewelCampaign.Count];var failures=new int[JewelCampaign.Count];var cozy=new bool[JewelCampaign.Count];
        for(int i=0;i<scores.Length;i++){
            if(BestScores is not null&&i<BestScores.Length)scores[i]=Math.Max(0,BestScores[i]);
            if(Stars is not null&&i<Stars.Length)stars[i]=Math.Clamp(Stars[i],0,3);
            if(CozyCompleted is not null&&i<CozyCompleted.Length)cozy[i]=CozyCompleted[i];
            if(FailedAttempts is not null&&i<FailedAttempts.Length)failures[i]=Math.Clamp(FailedAttempts[i],0,20);
        }
        BestScores=scores;Stars=stars;FailedAttempts=failures;CozyCompleted=cozy;Cosmetics??=new();Cosmetics.Normalize(stars.Sum());Unlocked=Math.Clamp(Unlocked,1,JewelCampaign.Count);
        for(int i=0;i<stars.Length;i++)if(stars[i]>0||cozy[i])Unlocked=Math.Max(Unlocked,Math.Min(JewelCampaign.Count,i+2));
        if(Active is not null)Active.Terrain??=new();
    }
    public void StartAttempt(int level,bool cozy=false){
        // Count a confirmed same-level restart after meaningful play, not a room
        // change, a cancelled confirmation or a restart immediately after opening.
        if(Active is {Result:"playing"} previous&&!previous.Cozy&&!cozy&&previous.Level==level&&previous.Spec.Moves-previous.Moves>=3)
            FailedAttempts[level-1]=Math.Min(20,FailedAttempts[level-1]+1);
        Active=JewelRun.Start(level,cozy?0:FailedAttempts[level-1],!cozy,cozy);
    }
    public void Record(){
        if(Active is not {Result:"win" or "loss",ResultRecorded:false} r)return;
        int i=r.Level-1;
        if(i<0||i>=JewelCampaign.Count)return;
        r.ResultRecorded=true;
        if(r.Cozy){
            if(r.Result=="win"){CozyCompleted[i]=true;Unlocked=Math.Max(Unlocked,Math.Min(JewelCampaign.Count,r.Level+1));}
            return;
        }
        if(r.Result=="loss"){FailedAttempts[i]=Math.Min(20,FailedAttempts[i]+1);return;}
        FailedAttempts[i]=0;
        BestScores[i]=Math.Max(BestScores[i],r.Score);
        int stars=r.EarnedStars;
        Stars[i]=Math.Max(Stars[i],stars);
        Unlocked=Math.Max(Unlocked,Math.Min(JewelCampaign.Count,r.Level+1));
    }
}
