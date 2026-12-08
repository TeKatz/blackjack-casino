namespace BlackjackCasino.Core.Gambit;

public sealed record GambitArchetype(int Hero,int Starter,string Name,string NameDe,string Description,string DescriptionDe,int[] Deck,int[] Synergies);

/// <summary>Versioned, native specialization rules. Existing saves use the original class rules.</summary>
public static class GambitArchetypes
{
    public const int CurrentVersion=1;
    public static readonly GambitArchetype[] Catalog=[
        new(0,0,"Bastion","Bastion","First defensive card each turn grants 4 extra Block. Start each battle with 3 Block.","Erste Verteidigungskarte je Zug: +4 Block. Beginne jeden Kampf mit 3 Block.",[0,0,1,1,2,3,8,161,164,168],[1,3,8,13,14,161,164,168,174,175,177,19]),
        new(0,1,"Vanguard","Vorhut","First attack each turn deals 4 extra damage (total per target). Start with 1 Resolve.","Erster Angriff je Zug: +4 Gesamtschaden je Ziel. Beginne mit 1 Entschlossenheit.",[0,0,1,1,2,4,6,9,165,167],[4,6,9,11,15,18,165,167,170,173,176,179]),
        new(0,2,"Standard Bearer","Standartenträger","Spending at least 3 Resolve grants 3 Block and draws 1 card once per turn.","Ab 3 verbrauchter Entschlossenheit einmal je Zug +3 Block und 1 Karte ziehen.",[0,1,1,2,5,7,10,14,166,169],[5,7,10,14,17,19,166,169,172,174,177,178]),
        new(1,0,"Duelist","Duellant","First finisher spending 3+ Combo each turn grants 4 Block.","Erster Finisher mit mindestens 3 Kombo je Zug: +4 Block.",[20,20,21,21,23,25,26,27,181,185],[23,25,26,27,35,36,181,185,187,191,194,198]),
        new(1,1,"Venomancer","Giftklinge","First poison card each turn applies 2 extra Poison to each affected living target.","Erste Giftkarte je Zug: +2 Gift je betroffenem lebenden Ziel.",[20,21,21,22,22,29,30,182,183,188],[22,29,30,33,38,182,188,195,199,189,192,39]),
        new(1,2,"Phantom","Phantom","First card that draws cards each turn grants 1 Evasion (max 2).","Erste Karte mit Kartenziehen je Zug: +1 Ausweichen (max. 2).",[20,21,21,25,27,29,32,180,184,186],[25,27,31,32,34,37,180,181,184,186,190,196]),
        new(2,0,"Spellblade","Zauberklinge","First discharge of 3+ charges each turn deals 4 additional damage per target.","Erste Entladung ab 3 Ladungen je Zug: +4 Gesamtschaden je Ziel.",[40,40,41,41,42,43,44,47,205,206],[43,47,49,53,56,57,58,200,205,206,212,217]),
        new(2,1,"Chronomancer","Chronomant","First channel or scry card each turn banks 1 additional energy for next turn.","Erste Kanalisierungs- oder Vorausschaukarte je Zug speichert 1 zusätzliche Energie.",[40,41,41,42,44,45,50,203,204,211],[44,45,50,51,55,203,204,209,211,215,216,218]),
        new(2,2,"Frostbinder","Frostbinder","First card applying Weak each turn grants 5 Block.","Erste Karte mit Schwäche je Zug: +5 Block.",[40,40,41,41,42,42,46,48,202,207],[42,46,48,56,59,202,207,209,214,216,219,201]),
        new(3,0,"Toxicologist","Toxikologe","Toxic reaction adds 4 Poison; other reactions give 4 Block or 1 Energy. First toxic reaction each turn adds 1 extra Poison.","Giftreaktion: 4 Gift; andere Reaktionen: 4 Block oder 1 Energie. Erste Giftreaktion je Zug: +1 Gift.",[60,60,61,61,62,64,66,220,224,226],[62,64,66,69,72,74,220,226,228,229,234,237]),
        new(3,1,"Apothecary","Apotheker","Neutralization gives 5 Block; other reactions give 3 Poison or 1 Energy. First neutralization each turn cleanses 2 Poison.","Neutralisierung: 5 Block; andere Reaktionen: 3 Gift oder 1 Energie. Erste Neutralisierung je Zug entfernt 2 eigenes Gift.",[60,61,61,62,63,65,67,221,225,230],[63,67,70,73,76,78,221,225,227,230,236,238]),
        new(3,2,"Transmuter","Transmutator","Distillation gives 1 Energy; other reactions give 3 Poison or 4 Block. First distillation each turn draws 1 card.","Destillation: 1 Energie; andere Reaktionen: 3 Gift oder 4 Block. Erste Destillation je Zug zieht 1 Karte.",[60,60,61,61,65,68,71,222,224,233],[65,68,71,75,77,78,222,224,231,233,235,239]),
    ];
    public static GambitArchetype Get(int hero,int starter)=>Catalog[hero*3+starter];
    public static bool Active(GambitRun r)=>r.ClassVersion==CurrentVersion;
    public static bool Valid(GambitRun r)=>r.ClassVersion is 0 or CurrentVersion&&r.ArchetypeTriggers is >=0 and <=1;
    public static bool Ready(GambitRun r)=>Active(r)&&r.ArchetypeTriggers==0;
    private static void Trigger(GambitRun r,int card,int amount,string detail)
    {
        r.ArchetypeTriggers=1;GambitEquipment.ArchetypeTrigger(r);GambitMechanics.Record(r,"archetype",card:card,amount:amount,detail:detail);
    }
    public static void StartBattle(GambitRun r)
    {
        r.ArchetypeTriggers=0;
        if(!Active(r))return;
        if(r.Hero==0&&r.Starter==0)r.Block=Math.Min(10000,r.Block+3);
        if(r.Hero==0&&r.Starter==1)r.ClassResource=1;
        if(GambitEndgame.Balanced(r)&&r.Hero==2&&r.Starter==1)r.ClassResource=GambitEndgame.Tuned(r)?1:2;
    }
    public static void StartTurn(GambitRun r)=>r.ArchetypeTriggers=0;
    public static int RewardWeight(GambitRun r,GambitCard c,int weight)=>Active(r)&&Get(r.Hero,r.Starter).Synergies.Contains(c.Id)?weight*3/2:weight;
    public static int AttackBonus(GambitRun r,GambitCard c,int spent)
    {
        if(!Ready(r)||c.Hero!=r.Hero||c.Damage<=0)return 0;
        return (r.Hero==0&&r.Starter==1)||(r.Hero==2&&r.Starter==0&&spent>=3)?(4+(r.Hero==0&&GambitRelics.Has(r,59)?3:r.Hero==2&&GambitRelics.Has(r,64)?5:0)):0;
    }
    public static int PoisonBonus(GambitRun r,GambitCard c)=>Ready(r)&&r.Hero==1&&r.Starter==1&&c.Hero==1&&c.Poison>0?2+(GambitRelics.Has(r,62)?2:0):0;
    public static int Toxic(GambitRun r)=>!Active(r)?5:r.Starter==0?4:r.Starter==1&&GambitEndgame.Tuned(r)?2:3;
    public static int Neutralize(GambitRun r)=>!Active(r)?6:r.Starter==1?(GambitEndgame.Balanced(r)?3:5):4;
    public static int Distill(GambitRun r)=>1;
    public static void Finish(GambitRun r,GambitCard c,int spent,Action<int> draw)
    {
        if(!Ready(r)||c.Hero!=r.Hero)return;
        var rule=GambitMechanics.Rule(c.Id);
        switch(r.Hero*3+r.Starter)
        {
            case 0 when c.Block>0:r.Block=Math.Min(10000,r.Block+4);Trigger(r,c.Id,4,"block");break;
            case 1 when c.Damage>0:Trigger(r,c.Id,4,"damage");break;
            case 2 when spent>=(GambitEndgame.Balanced(r)?2:3):int banner=GambitEndgame.Balanced(r)?5:3;r.Block=Math.Min(10000,r.Block+banner);draw(1);Trigger(r,c.Id,banner,"blockDraw");break;
            case 3 when spent>=3:int duel=GambitEndgame.Balanced(r)?3:4;r.Block=Math.Min(10000,r.Block+duel);Trigger(r,c.Id,duel,"block");break;
            case 4 when c.Poison>0:Trigger(r,c.Id,2,"poison");break;
            case 5 when c.Draw>0&&(!GambitEndgame.Balanced(r)||c.Cost>=1&&c.Exhaust==0&&(!GambitEndgame.Tuned(r)||c.Draw>=2)):r.Evasion=GambitStatusRules.Stack(GambitStatusKind.Evasion,r.Evasion,1);Trigger(r,c.Id,1,"evasion");break;
            case 6 when c.Damage>0&&spent>=3:Trigger(r,c.Id,4,"damage");break;
            case 7 when rule.Channel>0||rule.Scry>0:if(GambitEndgame.Balanced(r))r.Block=Math.Min(10000,r.Block+(GambitEndgame.Tuned(r)?1:3));r.ChannelEnergy=GambitStatusRules.Stack(GambitStatusKind.Channel,r.ChannelEnergy,1);Trigger(r,c.Id,1,"channel");break;
            case 8 when c.Weak>0:int frost=GambitEndgame.Balanced(r)?3:5;r.Block=Math.Min(10000,r.Block+frost);Trigger(r,c.Id,frost,"block");break;
            case 9 when r.ClassEvent=="toxic":
                var foe=GambitCombat.Living(r).FirstOrDefault(f=>f.Slot==r.ArchetypeTarget)??GambitCombat.Living(r).FirstOrDefault();
                if(foe is not null)foe.Poison=GambitStatusRules.Stack(GambitStatusKind.Poison,foe.Poison,1);
                Trigger(r,c.Id,1,"poison");break;
            case 10 when r.ClassEvent=="neutralize":int cleared=Math.Min(2,r.PlayerPoison);r.PlayerPoison-=cleared;Trigger(r,c.Id,cleared,"cleanse");break;
            case 11 when r.ClassEvent=="distill":draw(1);Trigger(r,c.Id,1,"draw");break;
        }
    }
}
