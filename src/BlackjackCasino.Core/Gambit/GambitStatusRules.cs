namespace BlackjackCasino.Core.Gambit;

public enum GambitStatusKind { Poison, Weak, Vulnerable, Frost, Evasion, Channel, Echo }
public enum GambitStatusStacking { Add, Refresh, Flag }
public sealed record GambitStatusDefinition(GambitStatusKind Kind,int Maximum,GambitStatusStacking Stacking,bool Decays);
public sealed record GambitStatusValue(string Id,int Value);

/// <summary>Shared status definitions and lifecycle. The storage adapters preserve historical save fields.</summary>
public static class GambitStatusRules
{
    private static readonly IReadOnlyDictionary<GambitStatusKind,GambitStatusDefinition> Definitions=
        new GambitStatusDefinition[]
        {
            new(GambitStatusKind.Poison,10000,GambitStatusStacking.Add,true),
            new(GambitStatusKind.Weak,100,GambitStatusStacking.Add,true),
            new(GambitStatusKind.Vulnerable,100,GambitStatusStacking.Add,true),
            new(GambitStatusKind.Frost,1,GambitStatusStacking.Flag,false),
            new(GambitStatusKind.Evasion,2,GambitStatusStacking.Add,false),
            new(GambitStatusKind.Channel,3,GambitStatusStacking.Add,false),
            new(GambitStatusKind.Echo,1,GambitStatusStacking.Flag,false)
        }.ToDictionary(d=>d.Kind);
    public static GambitStatusDefinition Definition(GambitStatusKind kind)=>Definitions[kind];
    public static int Stack(GambitStatusKind kind,int current,int amount,GambitStatusStacking? mode=null)
    {
        if(amount<=0)return current;
        var d=Definition(kind);
        return (mode??d.Stacking) switch
        {
            GambitStatusStacking.Refresh=>Math.Min(d.Maximum,Math.Max(current,amount)),
            GambitStatusStacking.Flag=>1,
            _=>(int)Math.Min(d.Maximum,(long)current+amount)
        };
    }
    public static int Decay(GambitStatusKind kind,int value)=>Definition(kind).Decays?Math.Max(0,value-1):value;
    public static int AttackDamage(int amount,int weak,int vulnerable)
    {
        if(weak>0)amount=amount*3/4;
        if(vulnerable>0)amount=amount*3/2;
        return amount;
    }
    public static void ApplyFoe(GambitFoe f,int poison,int weak,int vulnerable)
    {
        f.Poison=Stack(GambitStatusKind.Poison,f.Poison,poison);
        f.Weak=Stack(GambitStatusKind.Weak,f.Weak,weak);
        f.Vulnerable=Stack(GambitStatusKind.Vulnerable,f.Vulnerable,vulnerable);
    }
    public static void ApplyPlayer(GambitRun r,string kind,int extra)
    {
        if(kind=="weaken"){r.Weak=Stack(GambitStatusKind.Weak,r.Weak,GambitLegacy.Tier(r,5)?3:2,GambitStatusStacking.Refresh);GambitMechanics.Record(r,"playerStatus",amount:r.Weak,detail:"weak");}
        if(kind=="poison"){r.PlayerPoison=Stack(GambitStatusKind.Poison,r.PlayerPoison,extra);GambitMechanics.Record(r,"playerStatus",amount:r.PlayerPoison,detail:"poison");}
        if(kind=="freeze"){r.Frost=Stack(GambitStatusKind.Frost,r.Frost,1);GambitMechanics.Record(r,"playerStatus",amount:r.Frost,detail:"frost");}
    }
    public static void TickPoison(GambitFoe f)
    {
        if(f.Poison<=0)return;
        f.Health=Math.Max(0,f.Health-f.Poison);f.Poison=Decay(GambitStatusKind.Poison,f.Poison);
    }
    public static void TickPlayerPoison(GambitRun r)
    {
        if(r.PlayerPoison<=0)return;
        GambitRelics.DamagePlayer(r,r.PlayerPoison,"poison");r.PlayerPoison=Decay(GambitStatusKind.Poison,r.PlayerPoison);
    }
    public static void Expire(GambitRun r)
    {
        r.Weak=Decay(GambitStatusKind.Weak,r.Weak);
        foreach(var f in GambitCombat.Living(r))
        {
            f.Weak=Decay(GambitStatusKind.Weak,f.Weak);
            f.Vulnerable=Decay(GambitStatusKind.Vulnerable,f.Vulnerable);
        }
    }
    public static GambitStatusValue[] Player(GambitRun r)=>new GambitStatusValue[]
    {
        new("poison",r.PlayerPoison),new("weak",r.Weak),new("frost",r.Frost),
        new("evasion",r.Evasion),new("channel",r.ChannelEnergy),new("echo",r.Echo)
    }.Where(s=>s.Value>0).ToArray();
}
