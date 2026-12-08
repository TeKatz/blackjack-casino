namespace BlackjackCasino.Core.Gambit;

public sealed record GambitFormation(int Id,int Act,string Kind,string Name,string NameDe,int[] Enemies);

/// <summary>Authored encounter rosters and deterministic, telegraphed guardian rules.
/// Rules are versioned on each foe so legacy saves and summons stay compatible.</summary>
public static class GambitEncounters
{
    public const int Version=1;
    public static bool IsBoss(int id)=>id is >=24 and <=29;
    public static bool IsElite(int id)=>id is >=30 and <=35;
    public static readonly GambitFormation[] Formations=[
        new(0,1,"battle","Rat Nest","Rattennest",[0]),
        new(1,1,"battle","Velvet Ambush","Samtüberfall",[1,3]),
        new(2,1,"battle","Iron Patrol","Eisenpatrouille",[2,5]),
        new(3,1,"battle","Cinder Hunt","Aschejagd",[6,7]),
        new(4,1,"battle","Haunted Purse","Heimgesuchte Börse",[4,1]),
        new(5,1,"battle","Lone Hound","Einsamer Hund",[7]),
        new(6,1,"battle","Thief's Escort","Diebesgeleit",[5,1]),
        new(7,1,"elite","Collector's Toll","Zoll des Eintreibers",[30]),
        new(8,1,"elite","Executioner","Henker",[31]),
        new(9,1,"elite","Gilded Escort","Goldenes Geleit",[30,3]),
        new(10,1,"elite","Velvet Sentence","Samturteil",[31,4]),
        new(11,2,"battle","Mirror Watch","Spiegelwache",[8,11]),
        new(12,2,"battle","Ash Procession","Ascheprozession",[10,12]),
        new(13,2,"battle","Broker's Guard","Wache des Maklers",[9,14]),
        new(14,2,"battle","Crimson Challenge","Blutherausforderung",[13]),
        new(15,2,"battle","Clockwork Hunt","Uhrwerkjagd",[15,13]),
        new(16,2,"battle","Gilded Bastion","Goldbastion",[11,12]),
        new(17,2,"elite","Crucible","Schmelztiegel",[32]),
        new(18,2,"elite","Chronal Court","Zeithof",[33]),
        new(19,2,"elite","Poisoned Retinue","Vergiftetes Gefolge",[32,10]),
        new(20,2,"elite","Clock Guard","Uhrenwache",[33,8]),
        new(21,3,"battle","Royal Guard","Königsgarde",[16,17,18]),
        new(22,3,"battle","Void Conclave","Leerkonklave",[19,18]),
        new(23,3,"battle","Ember Flight","Glutflug",[20,21]),
        new(24,3,"battle","Golden Tribunal","Goldtribunal",[22,23,17]),
        new(25,3,"battle","Duelist's Challenge","Duellforderung",[23]),
        new(26,3,"battle","Obsidian Wall","Obsidianwall",[16,22]),
        new(27,3,"elite","Inquisition","Inquisition",[34]),
        new(28,3,"elite","Devourer","Verschlinger",[35]),
        new(29,3,"elite","Black Tribunal","Schwarzes Tribunal",[34,18]),
        new(30,3,"elite","Astral Hunt","Astraljagd",[35,20]),
        new(31,1,"boss","Dealer's Table","Tisch des Dealers",[24]),
        new(32,1,"boss","Ash Throne","Aschethron",[25]),
        new(33,2,"boss","Clock Court","Uhrenhof",[26]),
        new(34,2,"boss","Glass Palace","Glaspalast",[27]),
        new(35,3,"boss","Midnight Throne","Mitternachtsthron",[28]),
        new(36,3,"boss","Final Wager","Letzter Einsatz",[29]),
    ];
    public static readonly string[][] ElitePatterns=[
        ["judgment","fortify","heavy","rally"],["rally","double","weaken","heavy"],
        ["poison","heal","mirror","heavy"],["freeze","judgment","fortify","double"],
        ["judgment","rally","weaken","double"],["heavy","poison","guard","double"]
    ];
    public static bool Valid(GambitRun r)=>r.EncounterVersion is 0 or Version&&r.FormationId>=-1&&r.FormationId<Formations.Length&&r.TimeDebt is >=0 and <=2&&r.GambitPenalty is >=0 and <=8;
    public static void Reset(GambitRun r){r.TimeDebt=0;r.GambitPenalty=0;}
    public static void Spawn(GambitRun r,string room,Func<int,int> next)
    {
        int encounterAct=GambitEndgame.Active(r)?Math.Min(3,1+(r.GauntletStage-1)/3):r.Act;
        var pool=Formations.Where(x=>x.Act==encounterAct&&x.Kind==room&&(r.Room!=1||x.Enemies.Length==1)).ToArray();
        if(pool.Length==0)pool=Formations.Where(x=>x.Act==encounterAct&&x.Kind==room).ToArray();
        if(pool.Length>1)pool=pool.Where(x=>x.Id!=r.FormationId).ToArray();
        var formation=r.Story && room=="boss" ? Formations[31+(r.Act-1)*2]
            : r.Story && room=="elite" ? Formations[27] : pool[next(pool.Length)];r.FormationId=formation.Id;
        int count=formation.Enemies.Length;
        int leaderHp=GambitCatalog.Enemies[formation.Enemies[0]].Health;
        int budget=leaderHp+r.Difficulty*4+GambitEndgame.HealthBonus(r)+(room=="elite"?8+(GambitLegacy.Tier(r,1)?12:0):0);
        if(count>1)budget=budget*(count==2?120:140)/100;
        int weight=formation.Enemies.Sum(id=>GambitCatalog.Enemies[id].Health);
        r.Foes=formation.Enemies.Select((id,i)=>new GambitFoe{Slot=i,Enemy=id,Rules=Version,IntentOffset=i,IntentScale=count==1?100:count==2?65:48,MaxHealth=Math.Max(1,budget*GambitCatalog.Enemies[id].Health/weight)}).ToList();
        int remaining=budget-r.Foes.Sum(x=>x.MaxHealth);
        foreach(var foe in r.Foes.OrderByDescending(x=>budget*GambitCatalog.Enemies[x.Enemy].Health%weight).Take(remaining))foe.MaxHealth++;
        foreach(var foe in r.Foes)foe.Health=foe.MaxHealth;
        GambitCombat.Sync(r);
    }
    public static string AdaptiveKind(GambitRun r,GambitFoe f,string kind)
    {
        if(f.Rules!=Version)return kind;
        var living=GambitCombat.Living(r);
        var allies=living.Where(x=>x.Slot!=f.Slot).ToArray();
        if(kind=="heal"&&!(allies.Length==0?new[]{f}:allies).Any(x=>x.Health<x.MaxHealth))return "attack";
        if(kind=="fortify"&&allies.Length==0)return "guard";
        if(kind=="rally"&&(allies.Length==0?new[]{f}:allies).All(x=>x.Power>=20))return "attack";
        if(kind=="summon"&&(f.HasSummoned||r.Foes.Count>=3))return "attack";
        return kind;
    }
    // A signature move is visibly queued for each reached health phase, never triggered by hidden damage reactions.
    public static GambitEnemyIntent? Signature(GambitRun r,GambitFoe f)
    {
        if(f.Rules!=Version||!IsBoss(f.Enemy))return null;
        int phase=GambitEnemyBrain.Phase(f);
        if(f.MechanicPhase>=phase)return null;
        return f.Enemy switch
        {
            24=>phase==1&&!f.HasSummoned&&r.Foes.Count<3?new("dealerSummon",16,phase):new("dealerCollect",2+GambitCombat.Living(r).Count(x=>x.Slot!=f.Slot)*2,phase),
            25=>new("ash",2+phase,phase),
            26=>new("timeLock",phase==3?2:1,phase),
            27=>new("prism",phase==3?10:6,phase),
            28=>new("edict",phase+1,phase),
            29=>new("finalWager",3+phase,phase),
            _=>null
        };
    }
    public static bool ResolveSignature(GambitRun r,GambitFoe f,GambitEnemyIntent plan)
    {
        if(f.Rules!=Version||!IsBoss(f.Enemy))return false;
        switch(plan.Kind)
        {
            case "dealerSummon":GambitEnemyBrain.Support(r,f,new("summon",plan.Amount));break;
            case "dealerCollect":f.Power=Math.Min(20,f.Power+plan.Amount);break;
            case "ash":
                r.PlayerPoison=GambitStatusRules.Stack(GambitStatusKind.Poison,r.PlayerPoison,plan.Amount);
                f.Poison=Math.Max(0,f.Poison-3);f.Block=Math.Min(10000,f.Block+5);break;
            case "timeLock":r.TimeDebt=Math.Max(r.TimeDebt,plan.Amount);if(plan.Extra==3)GambitMechanics.AddStatus(r,GambitMechanics.Dazed);break;
            case "prism":f.Ward=1;f.Block=Math.Min(10000,f.Block+plan.Amount);f.Reflect=Math.Min(12,plan.Amount);break;
            case "edict":
                f.Power=Math.Min(20,f.Power+plan.Amount);GambitMechanics.AddStatus(r,GambitMechanics.Wound);
                if(plan.Extra==3)r.Weak=Math.Max(r.Weak,2);break;
            case "finalWager":r.GambitPenalty=Math.Max(r.GambitPenalty,plan.Amount);break;
            default:return false;
        }
        if(GambitLegacy.Tier(r,6)){f.Power=Math.Min(20,f.Power+2);f.Block=Math.Min(10000,f.Block+4);}
        f.MechanicPhase=Math.Max(f.MechanicPhase,plan.Extra);
        GambitMechanics.Record(r,"guardian",f.Slot,amount:plan.Amount,secondary:plan.Extra,detail:plan.Kind);
        return true;
    }
    public static void BeforeEnemy(GambitRun r)
    {
        if(r.GambitPenalty>0&&r.CardsThisTurn>=4)
        {
            int hp=r.Health;GambitRelics.DamagePlayer(r,r.GambitPenalty,"wager");
            GambitMechanics.Record(r,"wager",amount:hp-r.Health);
        }
        r.GambitPenalty=0;
    }
    public static void StartTurn(GambitRun r)
    {
        if(r.TimeDebt>0){r.Energy=Math.Max(0,r.Energy-r.TimeDebt);GambitMechanics.Record(r,"timeDebt",amount:r.TimeDebt);r.TimeDebt=0;}
    }
}
