namespace BlackjackCasino.Core.Gambit;

/// <summary>Versioned final balance and a bounded, optional post-victory gauntlet.</summary>
public static class GambitEndgame
{
    public const int Version=1,MaxStage=12;
    public static bool Balanced(GambitRun r)=>r.BalanceVersion==Version;
    public static bool Active(GambitRun r)=>r.GauntletStage>0&&r.GauntletOutcome=="";
    public static bool CanEnter(GambitRun r)=>Balanced(r)&&r.LegacyVersion==1&&r.Challenge<0&&r.Phase=="won"&&r.GauntletStage==0&&r.Health>0;
    public static string Kind(int stage)=>stage%3==0?"boss":"elite";
    public static int HealthBonus(GambitRun r)=>Active(r)?18+r.GauntletStage*12:Balanced(r)?r.Difficulty*2:0;
    public static int HealPrice(GambitRun r)=>GambitLegacy.Price(r,25);
    public static bool CanHeal(GambitRun r)=>Active(r)&&r.Phase=="reward"&&r.GauntletStage<MaxStage&&!r.GauntletHealed&&r.Health<r.MaxHealth&&r.Gold>=HealPrice(r);
    public static int AttackBonus(GambitRun r)=>Active(r)?2+r.GauntletStage:0;
    public static bool Valid(GambitRun r)
    {
        if(r.BalanceVersion is <0 or >Version||r.GauntletStage is <0 or >MaxStage||r.GauntletCleared<0||r.GauntletCleared>r.GauntletStage||r.GauntletOutcome is not ("" or "retired" or "defeated" or "completed"))return false;
        if(r.GauntletStage==0)return r.GauntletCleared==0&&r.GauntletOutcome==""&&r.GauntletCards==0&&!r.GauntletHealed;
        if(!Balanced(r)||r.LegacyVersion!=1||r.Challenge>=0||r.Act!=3||r.Room!=GambitWorld.Depth(r)||r.GauntletCards<0)return false;
        return r.GauntletOutcome switch
        {
            ""=>r.Phase=="battle"&&r.GauntletCleared==r.GauntletStage-1||r.Phase=="reward"&&r.GauntletCleared==r.GauntletStage,
            "defeated"=>r.Phase=="lost"&&r.GauntletCleared==r.GauntletStage-1,
            "retired"=>r.Phase=="won"&&r.GauntletCleared<=r.GauntletStage,
            "completed"=>r.Phase=="won"&&r.GauntletCleared==MaxStage,
            _=>false
        };
    }
    public static void Begin(GambitRun r,int boon)
    {
        if(!CanEnter(r)||boon is <0 or >2)throw new ArgumentException("Gauntlet unavailable.");
        // One irreversible boon, before the first battle. No casino money is granted.
        if(boon==0)r.Health=Math.Min(r.MaxHealth,r.Health+25);
        if(boon==1)
        {
            int index=r.Deck.FindIndex(GambitMechanics.Upgradeable);
            if(index<0)throw new ArgumentException("No card to upgrade.");
            r.Deck[index]+=80;
        }
        if(boon==2)
        {
            if(r.Potions.Count>=GambitEquipment.PotionCap)throw new ArgumentException("Potion belt full.");
            GambitEquipment.OfferPotion(r,0);
        }
        r.GauntletStage=1;r.Offers.Clear();r.DeathCause="";
    }
    public static GambitArchetype[] Catalog(bool balanced)=>balanced?BalancedCatalog:GambitArchetypes.Catalog;
    private static readonly GambitArchetype[] BalancedCatalog=GambitArchetypes.Catalog.Select(a=>(a.Hero,a.Starter) switch
    {
        (0,2)=>a with {Deck=[0,1,1,2,4,7,10,14,166,169],Description="Spending 2+ Resolve grants 5 Block and draws 1 card once per turn.",DescriptionDe="Ab 2 verbrauchter Entschlossenheit einmal je Zug +5 Block und 1 Karte ziehen."},
        (1,0)=>a with {Description="First finisher spending 3+ Combo grants 3 Block each turn.",DescriptionDe="Erster Finisher mit mindestens 3 Kombo je Zug: +3 Block."},
        (1,2)=>a with {Deck=[20,20,21,21,25,27,29,180,181,186],Description="First non-exhausting draw card costing at least 1 energy grants 1 Evasion once per turn.",DescriptionDe="Erste nicht erschöpfende Ziehkarte mit mindestens 1 Energiekosten gewährt einmal je Zug 1 Ausweichen."},
        (2,1)=>a with {Deck=[40,41,42,43,44,47,50,203,204,211],Description="Start with 2 charges. First channel or scry card banks 1 energy and grants 3 Block.",DescriptionDe="Beginne mit 2 Ladungen. Erste Kanalisierungs- oder Vorausschaukarte speichert 1 Energie und gibt 3 Block."},
        (3,1)=>a with {Deck=[60,61,61,62,64,65,67,221,225,230],Description="Neutralization gives 3 Block; first neutralization cleanses 2 Poison.",DescriptionDe="Neutralisierung gibt 3 Block; erste Neutralisierung entfernt 2 eigenes Gift."},
        (2,2)=>a with {Description="First card applying Weak each turn grants 3 Block.",DescriptionDe="Erste Karte mit Schwäche je Zug: +3 Block."},
        _=>a
    }).ToArray();
    public static GambitArchetype Archetype(GambitRun r)=>Catalog(Balanced(r))[r.Hero*3+r.Starter];
}
