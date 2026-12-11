namespace BlackjackCasino.Core.Manor;

/// <summary>Manor requires legal contiguous three-symbol reel windows. Never edit
/// visible cells directly: every accepted result must survive checkpoint reevaluation.</summary>
internal static class ManorAdaptiveBalance
{
    private static bool IsSpecial(ManorSymbol symbol) =>
        symbol is ManorSymbol.Wild or ManorSymbol.Scatter or ManorSymbol.Bonus;

    internal static ManorSpin? FindRecovery(ManorSpin original,decimal bet,AdaptiveSlotBalanceState history)
    {
        decimal cap=Math.Min(5m*bet,history.UnrecoveredLoss+bet);
        // Precompute nearest legal stop for each reel, row and ordinary pay symbol.
        // Preserve the exact location of all feature symbols, including existing Wilds.
        var symbols=ManorRules.SymbolDefinitions(original.PaytableVersion).Where(d=>d.Three>0).ToArray();
        int[,,] choices=new int[5,3,symbols.Length];
        for(int reel=0;reel<5;reel++)
        for(int row=0;row<3;row++)
        for(int target=0;target<symbols.Length;target++)
        {
            int bestStop=-1, bestChanges=4;
            for(int stop=0;stop<ManorRules.StopCount;stop++)
            {
                ManorSymbol match=ManorRules.SymbolAt(reel,stop,row);
                if(match!=symbols[target].Symbol && match!=ManorSymbol.Wild) continue;
                int changes=0;
                bool valid=true;
                for(int r=0;r<3;r++)
                {
                    ManorSymbol before=original.Cells[reel*3+r];
                    ManorSymbol after=ManorRules.SymbolAt(reel,stop,r);
                    if(before==after) continue;
                    if(IsSpecial(before) || IsSpecial(after)) {valid=false;break;}
                    changes++;
                }
                if(valid && (changes<bestChanges || (changes==bestChanges && stop==original.Stops[reel])))
                {
                    bestStop=stop;
                    bestChanges=changes;
                }
            }
            choices[reel,row,target]=bestStop;
        }
        ManorSpin? best=null;
        decimal bestPayout=bet;
        int leastChanges=int.MaxValue;
        // At most 20 * 11 * 3 candidate evaluations; no additional RNG.
        foreach(var line in ManorRules.Paylines)
        for(int target=0;target<symbols.Length;target++)
        for(int length=3;length<=5;length++)
        {
            int[] stops=original.Stops.ToArray();
            bool valid=true;
            for(int reel=0;reel<length;reel++)
            {
                int stop=choices[reel,line[reel],target];
                if(stop<0) {valid=false;break;}
                stops[reel]=stop;
            }
            if(!valid || stops.SequenceEqual(original.Stops)) continue;
            ManorSpin candidate=ManorRules.Evaluate(stops,bet,false,original.PaytableVersion);
            if(candidate.Payout<=bet || candidate.Payout>cap || candidate.Payout<bestPayout) continue;
            if(candidate.Scatters!=original.Scatters || candidate.Doors!=original.Doors) continue;
            int changes=Enumerable.Range(0,15).Count(i=>candidate.Cells[i]!=original.Cells[i]);
            if(candidate.Payout==bestPayout && changes>=leastChanges) continue;
            best=candidate;
            bestPayout=candidate.Payout;
            leastChanges=changes;
        }
        return best;
    }
}
