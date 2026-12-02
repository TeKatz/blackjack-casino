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
    public int Power {get;set;}
    public int Reflect {get;set;}
    public bool HasSummoned {get;set;}
    // Zero denotes a legacy slot, resolved using the saved encounter size.
    public int IntentScale {get;set;}
    public int Rules {get;set;}
    public int IntentOffset {get;set;}
    public int MechanicPhase {get;set;}
    public int Ward {get;set;}
    public GambitFoe Copy()=>(GambitFoe)MemberwiseClone();
}
public sealed record GambitFoeView(int Slot,int Enemy,int Health,int MaxHealth,int Block,int Poison,int Weak,int Vulnerable,string Intent,int IntentAmount,int IntentExtra,int IntentHits,int Power,int Reflect,int BossPhase,int PhaseCount,int Ward=0,int MechanicPhase=0);

public static class GambitCombat
{
    public static bool AllTargets(int cardId)=>GambitCards.Get(cardId).Area;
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
            r.Foes.Add(new(){Slot=i,Enemy=id,IntentScale=count==1?100:count==2?65:48});
        }
        int weight=r.Foes.Sum(f=>GambitCatalog.Enemies[f.Enemy].Health);
        foreach(var f in r.Foes)f.MaxHealth=Math.Max(1,budget*GambitCatalog.Enemies[f.Enemy].Health/weight);
        int remaining=budget-r.Foes.Sum(f=>f.MaxHealth);
        foreach(var f in r.Foes.OrderByDescending(f=>budget*GambitCatalog.Enemies[f.Enemy].Health%weight).Take(remaining))f.MaxHealth++;
        foreach(var f in r.Foes)f.Health=f.MaxHealth;
        Sync(r);
    }
    public static (string Kind,int Amount) Intent(GambitRun r,GambitFoe f)
    {
        var plan=GambitEnemyBrain.Plan(r,f);return (plan.Kind,plan.Amount);
    }
    public static GambitFoeView[] View(GambitRun r)
    {
        if(r.Foes.Count==0&&r.Phase=="battle"){r=r.Copy();Prepare(r);}
        return r.Foes.Select(f=>{var plan=GambitEnemyBrain.Plan(r,f);return new GambitFoeView(f.Slot,f.Enemy,f.Health,f.MaxHealth,f.Block,f.Poison,f.Weak,f.Vulnerable,plan.Kind,plan.Amount,plan.Extra,plan.Hits,f.Power,f.Reflect,GambitEnemyBrain.Phase(f),GambitEnemyBrain.PhaseCount(f.Enemy),f.Ward,f.Rules==GambitEncounters.Version?f.MechanicPhase:-1);}).ToArray();
    }
    public static void Damage(GambitFoe f,int amount)
    {
        if(amount<=0||f.Health<=0)return;
        if(f.Ward>0){f.Ward--;amount=(amount+1)/2;}
        int n=Math.Max(0,amount-f.Block);f.Block=Math.Max(0,f.Block-amount);f.Health=Math.Max(0,f.Health-n);
    }
    public static bool Valid(GambitRun r)
    {
        if(r.Foes is null||r.Foes.Count>3)return false;
        if(r.Foes.Count==0)return r.Phase!="battle"||(r.Enemy>=0&&r.EnemyHealth>0&&r.EnemyMaxHealth>0);
        for(int i=0;i<r.Foes.Count;i++)
        {
            var f=r.Foes[i];
            if(f is null||f.Slot!=i||f.Enemy<0||f.Enemy>=GambitCatalog.Enemies.Length||f.MaxHealth is <=0 or >10000||f.Health<0||f.Health>f.MaxHealth||f.Block is <0 or >10000||f.Poison is <0 or >10000||f.Weak is <0 or >100||f.Vulnerable is <0 or >100||f.Power is <0 or >20||f.Reflect is <0 or >12||f.IntentScale is not (0 or 48 or 65 or 100)||f.Rules is not (0 or GambitEncounters.Version)||f.IntentOffset is <0 or >2||f.MechanicPhase<0||f.MechanicPhase>GambitEnemyBrain.PhaseCount(f.Enemy)||f.Ward is <0 or >1||(!GambitEncounters.IsBoss(f.Enemy)&&(f.MechanicPhase!=0||f.Ward!=0)))return false;
        }
        return r.Enemy==r.Foes[0].Enemy&&r.EnemyHealth==r.Foes.Sum(f=>f.Health)&&r.EnemyMaxHealth==r.Foes.Sum(f=>f.MaxHealth)&&(r.Phase!="battle"||r.EnemyHealth>0);
    }
}
