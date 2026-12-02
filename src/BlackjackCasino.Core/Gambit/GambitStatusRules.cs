namespace BlackjackCasino.Core.Gambit;

/// <summary>Centralized native status resolution while preserving the original serialized fields.
/// The order remains poison, enemy actions, expiry, then next-turn effects.</summary>
public static class GambitStatusRules
{
    public static int AttackDamage(int amount,int weak,int vulnerable)
    {
        if(weak>0)amount=amount*3/4;
        if(vulnerable>0)amount=amount*3/2;
        return amount;
    }
    public static void ApplyFoe(GambitFoe f,int poison,int weak,int vulnerable)
    {
        f.Poison=Math.Min(10000,f.Poison+poison);
        f.Weak=Math.Min(100,f.Weak+weak);
        f.Vulnerable=Math.Min(100,f.Vulnerable+vulnerable);
    }
    public static void ApplyPlayer(GambitRun r,string kind,int extra)
    {
        if(kind=="weaken")r.Weak=Math.Max(r.Weak,2);
        if(kind=="poison")r.PlayerPoison=Math.Min(10000,r.PlayerPoison+extra);
        if(kind=="freeze")r.Frost=1;
    }
    public static void TickPoison(GambitFoe f)
    {
        if(f.Poison<=0)return;
        f.Health=Math.Max(0,f.Health-f.Poison);f.Poison--;
    }
    public static void TickPlayerPoison(GambitRun r)
    {
        if(r.PlayerPoison<=0)return;
        GambitRelics.DamagePlayer(r,r.PlayerPoison);r.PlayerPoison--;
    }
    public static void Expire(GambitRun r)
    {
        r.Weak=Math.Max(0,r.Weak-1);
        foreach(var f in GambitCombat.Living(r))
        {
            f.Weak=Math.Max(0,f.Weak-1);f.Vulnerable=Math.Max(0,f.Vulnerable-1);
        }
    }
}
