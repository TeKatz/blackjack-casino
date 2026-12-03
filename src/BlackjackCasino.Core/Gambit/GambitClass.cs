namespace BlackjackCasino.Core.Gambit;

/// <summary>Class-specific card metadata, also exposed to the UI for accurate descriptions.</summary>
public sealed record GambitClassCard(int Id,string Kind,int Amount);
public static class GambitClass
{
    public static readonly GambitClassCard[] Cards=Enumerable.Range(0,80).Select(Rule).Concat(GambitExpansion.ClassCards).ToArray();
    public static GambitClassCard[] Catalog(int version)=>version>=2?Cards.Select(c=>c.Kind=="spend"&&GambitCards.Get(c.Id).Hero==1?c with {Amount=2}:c).ToArray():Cards;
    private static int SpendAmount(GambitRun r,GambitClassCard rule)=>GambitEndgame.Tuned(r)&&r.Hero==1?2:rule.Amount;
    public static int Cap(int hero)=>hero switch{0=>6,1=>5,2=>5,_=>0};

    private static GambitClassCard Rule(int id)
    {
        if(id<20)
        {
            if(id is 2 or 4 or 6 or 9 or 11 or 15 or 18)return new(id,"spend",2);
            if(id is 1 or 3 or 5 or 7 or 8 or 10 or 13 or 14 or 16 or 17 or 19)return new(id,"gain",1);
            return new(id,"none",0);
        }
        if(id<40)
        {
            if(id is 23 or 26 or 35 or 39)return new(id,"spend",3);
            return new(id,"gain",id is 25 or 32 or 34?2:1);
        }
        if(id<60)
        {
            if(id is 43 or 49 or 53 or 56 or 58 or 59)return new(id,"spend",2);
            return new(id,"gain",id is 44 or 45 or 51?2:1);
        }
        return new(id,id switch
        {
            60 or 62 or 66 or 69 or 72 or 74 or 79=>"toxin",
            64 or 65 or 68 or 71 or 75 or 77=>"catalyst",
            _=>"essence"
        },0);
    }

    public static bool Valid(GambitRun r)=>
        r.ClassResource>=0&&r.ClassResource<=Cap(r.Hero)&&
        (r.Hero==3?r.Reagent is "none" or "toxin" or "catalyst" or "essence":r.Reagent=="none")&&
        r.ClassEvent is "" or "gain" or "spend" or "store" or "toxic" or "neutralize" or "distill"&&
        r.ClassEventAmount is >=0 and <=20;

    public static void ClearEvent(GambitRun r){r.ClassEvent="";r.ClassEventAmount=0;}
    public static void Reset(GambitRun r){r.ClassResource=0;r.Reagent="none";ClearEvent(r);}
    private static void Gain(GambitRun r,int amount)
    {
        int added=Math.Min(amount,Cap(r.Hero)-r.ClassResource);
        r.ClassResource+=added;
        if(added<=0)return;
        if(r.ClassEvent!="gain")r.ClassEventAmount=0;
        r.ClassEvent="gain";r.ClassEventAmount+=added;
    }
    public static void Absorbed(GambitRun r,int absorbed)
    {
        if(r.Hero==0&&absorbed>0)Gain(r,1);
    }
    // Consume only the pre-existing resource. Upgraded cards use the same class rule.
    public static int BeginCard(GambitRun r,GambitCard card)
    {
        ClearEvent(r);
        var rule=Cards[GambitCards.Index(card.Id)];
        if(card.Hero!=r.Hero||rule.Kind!="spend")return 0;
        int spent=r.ClassResource;r.ClassResource=0;
        if(spent>0){r.ClassEvent="spend";r.ClassEventAmount=spent;}
        return spent;
    }
    public static int BonusDamage(GambitRun r,GambitCard card,int spent)=>
        card.Hero==r.Hero&&Cards[GambitCards.Index(card.Id)].Kind=="spend"?SpendAmount(r,Cards[GambitCards.Index(card.Id)])*spent:0;

    // Run once per card, never once per target. Reactions resolve after the card's base effects.
    public static void FinishCard(GambitRun r,GambitCard card,int target,int spent)
    {
        if(card.Hero!=r.Hero)return;
        var rule=Cards[GambitCards.Index(card.Id)];
        if(rule.Kind=="gain"){Gain(r,rule.Amount);return;}
        if(rule.Kind=="spend")
        {
            if(r.Hero==2&&spent>=3)r.Energy=Math.Min(100,r.Energy+1);
            return;
        }
        if(r.Hero!=3)return;
        int multiplier=GambitRelics.Has(r,55)?2:1;
        string reagent=rule.Kind,previous=r.Reagent;
        if(previous=="none"||previous==reagent)
        {
            r.Reagent=reagent;r.ClassEvent="store";return;
        }
        r.Reagent="none";
        if((previous=="toxin"&&reagent=="catalyst")||(previous=="catalyst"&&reagent=="toxin"))
        {
            var living=GambitCombat.Living(r);
            var foe=living.FirstOrDefault(f=>f.Slot==target)??living.FirstOrDefault();
            r.ClassEvent="toxic";
            if(foe is not null){int before=foe.Poison;foe.Poison=Math.Min(10000,foe.Poison+GambitArchetypes.Toxic(r)*multiplier);r.ClassEventAmount=foe.Poison-before;}
        }
        else if(previous=="toxin"||reagent=="toxin")
        {
            int before=r.Block;r.Block=Math.Min(10000,r.Block+GambitArchetypes.Neutralize(r)*multiplier);r.ClassEvent="neutralize";r.ClassEventAmount=r.Block-before;
        }
        else
        {
            int before=r.Energy;r.Energy=Math.Min(100,r.Energy+GambitArchetypes.Distill(r)*multiplier);r.ClassEvent="distill";r.ClassEventAmount=r.Energy-before;
        }
    }
}
