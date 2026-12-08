namespace BlackjackCasino.Core.Gambit;

public enum GambitRandomStream { Shuffle, Loot, Encounter, Event }

/// <summary>Versioned, persisted independent streams. Legacy saves keep their original sequence.</summary>
public static class GambitRandom
{
    public static void Initialize(GambitRun r,uint seed)
    {
        r.RngVersion=1;
        r.ShuffleState=Mix(seed^0x243f6a88u);
        r.LootState=Mix(seed^0x85a308d3u);
        r.EncounterState=Mix(seed^0x13198a2eu);
        r.EventState=Mix(seed^0x03707344u);
    }
    private static uint Mix(uint x)
    {
        unchecked {x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
    }
    public static int Next(GambitRun r,int n,GambitRandomStream stream)
    {
        if(n<=0)throw new ArgumentOutOfRangeException(nameof(n));
        if(r.RngVersion==0)
        {
            r.Seed=unchecked(r.Seed*1664525u+1013904223u);
            return (int)(r.Seed%(uint)n);
        }
        uint state=stream switch{GambitRandomStream.Shuffle=>r.ShuffleState,GambitRandomStream.Loot=>r.LootState,GambitRandomStream.Encounter=>r.EncounterState,_=>r.EventState};
        uint bound=(uint)n,threshold=unchecked(0u-bound)%bound,x;
        do {state=unchecked(state+0x9e3779b9u);x=Mix(state);}while(x<threshold);
        switch(stream)
        {
            case GambitRandomStream.Shuffle:r.ShuffleState=state;break;
            case GambitRandomStream.Loot:r.LootState=state;break;
            case GambitRandomStream.Encounter:r.EncounterState=state;break;
            case GambitRandomStream.Event:r.EventState=state;break;
        }
        return (int)(x%bound);
    }
}
