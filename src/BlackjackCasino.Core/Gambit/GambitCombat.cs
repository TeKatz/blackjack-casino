namespace BlackjackCasino.Core.Gambit;

/// <summary>Stable encounter slot; defeated slots remain until the encounter is left.</summary>
public sealed class GambitFoe
{
    public int Slot {get;set;}
    public int Enemy {get;set;}
    public int Health {get;set;}
    public int MaxHealth {get;set;}
    public int Block {get;set;}
    public int Poison {get;set;}
    public int Weak {get;set;}
    public int Vulnerable {get;set;}
    public GambitFoe Copy()=>(GambitFoe)MemberwiseClone();
}
public sealed record GambitFoeView(int Slot,int Enemy,int Health,int MaxHealth,int Block,int Poison,int Weak,int Vulnerable,string Intent,int IntentAmount);

public static class GambitCombat
{
    public static bool AllTargets(int cardId)=>cardId%80 is 11 or 39 or 58 or 79;
    public static bool Offensive(GambitCard c)=>c.Damage>0||c.Poison>0||c.Weak>0||c.Vulnerable>0;
    public static GambitFoe[] Living(GambitRun r)=>r.Foes.Where(f=>f.Health>0).ToArray();
    public static void Prepare(GambitRun r)
    {
        if(r.Phase!="battle"||r.Foes.Count>0)return;
        r.Foes=[new(){Slot=0,Enemy=r.Enemy,Health=r.EnemyHealth,MaxHealth=r.EnemyMaxHealth,Block=r.EnemyBlock,Poison=r.EnemyPoison,Weak=r.EnemyWeak,Vulnerable=r.EnemyVulnerable}];
    }
    // Preserve the encounter leader ID and aggregate HP for the old presentation and save readers.
    public static void Sync(GambitRun r)
    {
        if(r.Foes.Count==0)return;
        r.Enemy=r.Foes[0].Enemy;
        r.EnemyHealth=r.Foes.Sum(f=>f.Health);r.EnemyMaxHealth=r.Foes.Sum(f=>f.MaxHealth);
        var f=Living(r).FirstOrDefault()??r.Foes[0];
        r.EnemyBlock=f.Block;r.EnemyPoison=f.Poison;r.EnemyWeak=f.Weak;r.EnemyVulnerable=f.Vulnerable;
    }
    public static void Spawn(GambitRun r,int leader,int count,int variation)
    {
        r.Foes=[];
        int budget=GambitCatalog.Enemies[leader].Health+r.Difficulty*4+(r.Elite?18:0);
        if(count>1)budget=budget*(count==2?120:140)/100;
        for(int i=0;i<count;i++)
        {
            int id=i==0?leader:(r.Act-1)*8+(leader%8+i+variation)%8;
            // Do not duplicate the leader or another member.
            while(r.Foes.Any(f=>f.Enemy==id))id=(r.Act-1)*8+(id%8+1)%8;
            int hp=budget/count+(i<budget%count?1:0);
            r.Foes.Add(new(){Slot=i,Enemy=id,Health=hp,MaxHealth=hp});
        }
        Sync(r);
    }
    public static (string Kind,int Amount) Intent(GambitRun r,GambitFoe f)
    {
        if(r.Phase!="battle"||f.Health<=0||f.Enemy<0)return ("none",0);
        var e=GambitCatalog.Enemies[f.Enemy];int n=e.Attack+r.Difficulty+(r.Elite?3:0)+r.Turn/4;
        var (kind,amount)=((r.Turn+e.Pattern)%5) switch{0=>("guard",8+r.Act*3),1=>("heavy",n+4),2=>("weaken",Math.Max(1,n-3)),_=>("attack",n)};
        int count=Math.Max(1,r.Foes.Count);
        if(count>1)amount=Math.Max(1,(amount*(count==2?65:48)+99)/100);
        return (kind,amount);
    }
    public static GambitFoeView[] View(GambitRun r)
    {
        if(r.Foes.Count==0&&r.Phase=="battle"){r=r.Copy();Prepare(r);}
        return r.Foes.Select(f=>{var (kind,amount)=Intent(r,f);return new GambitFoeView(f.Slot,f.Enemy,f.Health,f.MaxHealth,f.Block,f.Poison,f.Weak,f.Vulnerable,kind,amount);}).ToArray();
    }
    public static void Damage(GambitFoe f,int amount)
    {
        if(amount<=0||f.Health<=0)return;
        int n=Math.Max(0,amount-f.Block);f.Block=Math.Max(0,f.Block-amount);f.Health=Math.Max(0,f.Health-n);
    }
    public static bool Valid(GambitRun r)
    {
        if(r.Foes is null||r.Foes.Count>3)return false;
        if(r.Foes.Count==0)return r.Phase!="battle"||(r.Enemy>=0&&r.EnemyHealth>0&&r.EnemyMaxHealth>0);
        for(int i=0;i<r.Foes.Count;i++)
        {
            var f=r.Foes[i];
            if(f is null||f.Slot!=i||f.Enemy is <0 or >=30||f.MaxHealth is <=0 or >10000||f.Health<0||f.Health>f.MaxHealth||f.Block is <0 or >10000||f.Poison is <0 or >10000||f.Weak is <0 or >100||f.Vulnerable is <0 or >100)return false;
        }
        return r.Enemy==r.Foes[0].Enemy&&r.EnemyHealth==r.Foes.Sum(f=>f.Health)&&r.EnemyMaxHealth==r.Foes.Sum(f=>f.MaxHealth)&&(r.Phase!="battle"||r.EnemyHealth>0);
    }
}
