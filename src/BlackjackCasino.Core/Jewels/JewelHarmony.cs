namespace BlackjackCasino.Core.Jewels;

// All measurements and interventions are local and deterministic. No network, time-based
// decisions, spending signals, player-facing difficulty controls or frontend authority.
public static class JewelHarmony
{
    // Behind schedule means the hardest remaining objective is lagging the move budget.
    // Retry assistance is limited to this level and is cleared by a win.
    public static int Pressure(int totalMoves,int moves,int priorFailures,double remaining){
        if(totalMoves<=0||moves<=0||remaining<=0)return 0;
        int spent=totalMoves-moves;
        if(spent<=0)return 0;
        double lag=remaining-(double)moves/totalMoves;
        int retry=Math.Clamp(priorFailures,0,20);
        int pressure=retry>=4?3:retry>=2?2:retry>=1?1:0;
        if(spent>=Math.Max(3,totalMoves/4)&&lag>.14)
            pressure=Math.Max(pressure,lag>.36?3:lag>.24?2:1);
        return pressure;
    }
}
public sealed partial class JewelRun
{
    private double RemainingWork(JewelLevel spec){
        double Ratio(int left,int total)=>total<=0?0:Math.Clamp((double)left/total,0,1);
        return new[]{
            Ratio(spec.Score-Score,spec.Score),Ratio(spec.Emeralds-Collected[1],spec.Emeralds),
            Ratio(spec.Rubies-Collected[2],spec.Rubies),Ratio(spec.Sapphires-Collected[3],spec.Sapphires),
            Ratio(spec.Diamonds-Collected[0],spec.Diamonds),Ratio(spec.Topaz-Collected[4],spec.Topaz),Ratio(spec.Garnets-Collected[5],spec.Garnets),
            Ratio(Terrain.Frost.Sum(),spec.FrostGoal),Ratio(Terrain.Chains.Sum(),spec.ChainGoal),
            Ratio(Terrain.Marble.Sum(),spec.MarbleGoal),Ratio(Terrain.Seals.Sum(),spec.SealGoal),
            Ratio(spec.TreasureGoal-Delivered,spec.TreasureGoal)
        }.Max();
    }

    private readonly record struct RefillQuality(int Immediate,int BestMove,int Mobility);
    private RefillQuality MeasureRefill(JewelLevel spec){
        // A cheap one-ply opportunity estimate, not a prediction or a guaranteed victory.
        // Count each impacted cell once; favor remaining objectives and accessible special setups.
        Span<int> targets=stackalloc int[64];
        for(int i=0;i<64;i++){
            int goal=TargetPriority(i,spec);
            int nearMarble=(i%8>0&&Terrain.Marble[i-1]>0?1:0)+(i%8<7&&Terrain.Marble[i+1]>0?1:0)+
                (i>=8&&Terrain.Marble[i-8]>0?1:0)+(i<56&&Terrain.Marble[i+8]>0?1:0);
            targets[i]=goal>=100?22+nearMarble*9:goal==80?18+nearMarble*9:goal==70?14+nearMarble*9:3+nearMarble*9;
        }
        Span<int> colors=stackalloc int[64];
        for(int i=0;i<64;i++)colors[i]=ColorOf(Board[i]);
        int immediate=JewelMatchScan.Measure(colors,targets,PowersEnabled),best=0,mobility=0;
        for(int a=0;a<64;a++){
            if(!CanSwap(a))continue;
            for(int axis=0;axis<2;axis++){
                int b=axis==0?(a%8<7?a+1:-1):(a<56?a+8:-1);
                if(!CanSwap(b))continue;
                int value;
                if(Direct(Board[a],Board[b]))value=36+targets[a]+targets[b];
                else{
                    if(colors[a]==colors[b])continue;
                    int first=colors[a],second=colors[b];
                    colors[a]=second;colors[b]=first;
                    value=JewelMatchScan.Measure(colors,targets,PowersEnabled);
                    colors[a]=first;colors[b]=second;
                }
                if(value>0){mobility++;best=Math.Max(best,value);}
            }
        }
        return new(immediate,best,mobility);
    }
    private void BalanceRefill(List<int> fresh,int[] palette){
        if(RulesVersion==0||!HarmonyEnabled||fresh.Count==0||Moves<=0||GoalReached())return;
        var spec=Spec;
        int pressure=JewelHarmony.Pressure(spec.Moves,Moves,PriorFailures,RemainingWork(spec));
        if(pressure==0)return;
        // The unmodified random refill is always one candidate. Evaluate alternatives
        // using a private stream derived from the saved RNG; never consume extra gameplay
        // RNG, change a survivor, reroll an existing piece or alter the move/goal budget.
        var baseline=fresh.Select(i=>Board[i]!).ToArray();
        var chosen=baseline;
        var baseQuality=MeasureRefill(spec);
        var best=baseQuality;
        uint sample=unchecked(RandomState^0xA341316Cu^((uint)Moves*0x9E3779B9u));
        if(sample==0)sample=1;
        int NextColor(){sample^=sample<<13;sample^=sample>>17;sample^=sample<<5;return palette[(int)(sample%(uint)palette.Length)];}
        for(int attempt=0;attempt<pressure+1;attempt++){
            for(int j=0;j<fresh.Count;j++)Board[fresh[j]]=baseline[j] with {Color=NextColor()};
            var quality=MeasureRefill(spec);
            // Never select a candidate worse than the baseline in any tracked dimension.
            // A meaningful improvement is required rather than always selecting a reroll.
            bool safe=quality.Immediate>=baseQuality.Immediate&&quality.BestMove>=baseQuality.BestMove&&quality.Mobility>=baseQuality.Mobility;
            int Merit(RefillQuality q)=>q.Immediate*2+q.BestMove*2+Math.Min(q.Mobility,20);
            if(safe&&Merit(quality)>=Merit(best)+4){
                chosen=fresh.Select(i=>Board[i]!).ToArray();best=quality;
            }
        }
        for(int j=0;j<fresh.Count;j++)Board[fresh[j]]=chosen[j];
        if(!ReferenceEquals(chosen,baseline))HelpedRefills++;
    }
}
