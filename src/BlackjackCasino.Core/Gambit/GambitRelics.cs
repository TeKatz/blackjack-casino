namespace BlackjackCasino.Core.Gambit;

/// <summary>Special relic state is kept in the native save, never in the presentation.</summary>
public static class GambitRelics
{
    public static bool Has(GambitRun r,int id)=>r.Relics.Contains(id);
    public static void ResetBattle(GambitRun r){r.FirstAttackUsed=false;r.PhantomUsed=false;r.RelicCards=0;r.RetainBlock=false;}
    public static bool BloodAttack(GambitRun r,GambitCard c)=>Has(r,50)&&!r.FirstAttackUsed&&c.Damage>0&&!GambitMechanics.Rule(c.Id).XCost;
    public static int Cost(GambitRun r,GambitCard c)=>(BloodAttack(r,c)?0:c.Cost)+r.Frost;
    public static bool Phantom(GambitRun r,GambitCard c)=>Has(r,52)&&!r.PhantomUsed&&c.Damage>0;
    public static void DamagePlayer(GambitRun r,int amount,string cause="relic")
    {
        if(amount<=0)return;
        int before=r.Health;r.Health=Math.Max(0,r.Health-amount);r.BattleDamage=(int)Math.Min(int.MaxValue,(long)r.BattleDamage+before-r.Health);if(r.Health==0)r.DeathCause=cause;
        if(r.Health==0&&Has(r,54)&&!r.PhoenixUsed){r.PhoenixUsed=true;r.Health=1;r.DeathCause="";}
    }
    public static void CardPlayed(GambitRun r,GambitCard c,bool blood,bool phantom)
    {
        if(c.Damage>0)r.FirstAttackUsed=true;
        if(phantom)r.PhantomUsed=true;
        if(blood)DamagePlayer(r,2);
        r.RelicCards=(r.RelicCards+1)%5;
        if(r.RelicCards==0&&Has(r,51))r.Energy=Math.Min(100,r.Energy+1);
    }
    public static int NextBlock(GambitRun r)=>r.RetainBlock?r.Block:Has(r,56)?Math.Min(4,r.Block):0;
    public static void EndTurn(GambitRun r)
    {
        if(!Has(r,57))return;
        var target=GambitCombat.Living(r).FirstOrDefault(f=>f.Poison>0);
        if(target is not null)target.Poison=Math.Min(10000,target.Poison+2);
    }
}
