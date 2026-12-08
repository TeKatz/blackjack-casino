namespace BlackjackCasino.Core.Gambit;

public sealed record GambitRelicInfo(int Id,string Rarity,int Hero,int Starter,int Price,string Description,string DescriptionDe,string Icon);
public sealed record GambitPotion(int Id,string Name,string NameDe,string Description,string DescriptionDe,string Icon,int Price,bool Targeted);
public static class GambitEquipment
{
    public const int Version=1,RelicCap=8,PotionCap=3;
    private static readonly GambitRelicInfo[] Unique=[
        new(58,"rare",0,0,75,"Bastion trigger grants 3 more Block.","Bastionsauslösung: +3 weiterer Block.","shield"),
        new(59,"rare",0,1,75,"Vanguard trigger adds 3 more attack damage per target.","Vorhutauslösung: +3 weiterer Angriffsschaden je Ziel.","blade"),
        new(60,"rare",0,2,75,"Standard Bearer trigger grants 1 Energy.","Standartenträgerauslösung: +1 Energie.","spark"),
        new(61,"rare",1,0,75,"Duelist trigger grants 3 additional Block.","Duellantenauslösung: +3 weiterer Block.","shield"),
        new(62,"rare",1,1,75,"Venomancer trigger applies 2 more Poison per target.","Giftklingenauslösung: +2 weiteres Gift je Ziel.","flask"),
        new(63,"rare",1,2,75,"Phantom trigger grants 3 Block as well as Evasion.","Phantomauslösung: zusätzlich 3 Block.","eye"),
        new(64,"rare",2,0,75,"Spellblade trigger adds 5 more attack damage per target.","Zauberklingenauslösung: +5 weiterer Angriffsschaden je Ziel.","spark"),
        new(65,"rare",2,1,75,"Chronomancer trigger also grants 3 Block.","Chronomantenauslösung: zusätzlich 3 Block.","spark"),
        new(66,"rare",2,2,75,"Frostbinder trigger adds 4 more Block.","Frostbinderauslösung: +4 weiterer Block.","shield"),
        new(67,"rare",3,0,75,"Toxicologist trigger adds 2 more Poison to the reaction target.","Toxikologenauslösung: +2 weiteres Gift auf das Reaktionsziel.","flask"),
        new(68,"rare",3,1,75,"Apothecary trigger also heals 2 HP.","Apothekerauslösung: zusätzlich 2 LP Heilung.","heart"),
        new(69,"rare",3,2,75,"Transmuter trigger also grants 4 Block.","Transmutatorauslösung: zusätzlich 4 Block.","flask"),
        new(70,"cursed",-1,-1,50,"Start each battle with +2 Strength but lose 3 HP (nonlethal).","Kampfbeginn: +2 Stärke, aber 3 LP Verlust (nicht tödlich).","flame"),
        new(71,"cursed",-1,-1,50,"Every turn +1 Energy, but lose 1 HP at end of turn before enemy attacks.","Jeder Zug: +1 Energie, aber 1 LP Verlust am Zugende vor Gegnerangriffen.","heart"),
        new(72,"cursed",-1,-1,50,"End of turn: 4 direct damage to first living enemy; gain 2 player Poison each turn.","Zugende: 4 direkter Schaden auf ersten lebenden Gegner; jeder Zug +2 eigenes Gift.","flask")
    ];
    public static readonly GambitRelicInfo[] Relics=Enumerable.Range(0,58).Select(id=>
    {
        string rarity=id<50?(id%5) switch{0 or 1=>"common",2 or 3=>"uncommon",_=>"rare"}:id==50?"cursed":id is 52 or 54 or 55?"legendary":"rare";
        return new GambitRelicInfo(id,rarity,id==55?3:-1,-1,rarity switch{"common"=>35,"uncommon"=>50,"rare"=>65,"legendary"=>90,_=>50},"","","");
    }).Concat(Unique).ToArray();
    public static readonly GambitPotion[] Potions=[
        new(0,"Crimson Tonic","Purpurtonikum","Heal 14 HP.","Heile 14 LP.","heart",28,false),
        new(1,"Iron Draught","Eisentrank","Gain 12 Block.","Erhalte 12 Block.","shield",22,false),
        new(2,"Spark Elixir","Funkenelexier","Gain 2 Energy.","Erhalte 2 Energie.","spark",28,false),
        new(3,"Venom Vial","Giftphiole","Apply 8 Poison to a living enemy.","Füge einem lebenden Gegner 8 Gift zu.","flask",24,true),
        new(4,"Fire Bomb","Feuerbombe","Deal 14 damage to a living enemy (blocked normally).","Füge einem lebenden Gegner 14 Schaden zu (Block wirkt normal).","flame",26,true),
        new(5,"Cleansing Water","Reinigungswasser","Remove player Poison, Weak and Frost.","Entferne eigenes Gift, Schwäche und Frost.","heart",24,false),
        new(6,"Focus Draught","Fokustrank","Draw 2 cards.","Ziehe 2 Karten.","cards",22,false),
        new(7,"Smoke Vial","Rauchphiole","Gain 1 Evasion (max 2).","Erhalte 1 Ausweichen (max. 2).","eye",28,false)
    ];
    public static bool Active(GambitRun r)=>r.EquipmentVersion==Version;
    public static bool RelicId(int id)=>id>=0&&id<Relics.Length;
    public static bool PotionId(int id)=>id>=0&&id<Potions.Length;
    public static bool Eligible(GambitRun r,int id)
    {
        if(GambitLegacy.IsChallenge(r,4)||!RelicId(id)||r.Relics.Contains(id))return false;
        var info=Relics[id];
        return (info.Hero<0||info.Hero==r.Hero)&&(info.Starter<0||GambitArchetypes.Active(r)&&info.Starter==r.Starter);
    }
    public static int RelicPrice(GambitRun r,int id)=>Active(r)?GambitLegacy.Price(r,Math.Max(25,Relics[id].Price-(GambitWorld.BlackMarket(r)?5:0)-(GambitEconomy.Active(r)&&r.MerchantKind==1?5:0))):65;
    public static int PotionPrice(GambitRun r,int id)=>GambitLegacy.Price(r,Potions[id].Price-(GambitWorld.BlackMarket(r)?3:0)-(GambitEconomy.Active(r)&&r.MerchantKind==2?4:0));
    public static bool Valid(GambitRun r)
    {
        if(r.EquipmentVersion is not (0 or Version)||r.Potions is null||r.Potions.Count>PotionCap||!r.Potions.All(PotionId)||r.ShopPotions is null||r.ShopPotions.Count>2||!r.ShopPotions.All(PotionId)||r.ShopPotions.Distinct().Count()!=r.ShopPotions.Count)return false;
        if(r.ShopPotions.Count>0&&r.Phase!="shop")return false;
        if(!Active(r)&&(r.Potions.Count>0||r.ShopPotions.Count>0||r.Relics.Any(id=>id>=58)))return false;
        if(r.Relics.Any(id=>id>=58&&(Relics[id].Hero>=0&&(Relics[id].Hero!=r.Hero||Relics[id].Starter!=r.Starter||!GambitArchetypes.Active(r)))))return false;
        if(r.PendingRelic< -1||r.PendingPotion< -1||r.PendingRelicCost<0||r.PendingPotionCost<0)return false;
        if(r.PendingRelic==-1&&r.PendingRelicCost!=0||r.PendingPotion==-1&&r.PendingPotionCost!=0)return false;
        if(r.PendingRelic>=0&&(!Active(r)||!Eligible(r,r.PendingRelic)||r.Phase is not ("route" or "reward" or "shop")||r.PendingRelicCost>r.Gold))return false;
        if(r.PendingPotion>=0&&(!Active(r)||!PotionId(r.PendingPotion)||r.Phase is not ("reward" or "shop")||r.Potions.Count!=PotionCap||r.PendingPotionCost>r.Gold))return false;
        if(r.PendingRelicCost>0&&(r.Phase!="shop"||r.PendingRelic!=r.ShopRelic||r.PendingRelicCost!=RelicPrice(r,r.PendingRelic)))return false;
        if(r.PendingPotionCost>0&&(r.Phase!="shop"||!r.ShopPotions.Contains(r.PendingPotion)||r.PendingPotionCost!=PotionPrice(r,r.PendingPotion)))return false;
        return true;
    }
    public static bool Pending(GambitRun r)=>r.PendingRelic>=0||r.PendingPotion>=0;
    public static void ClearPending(GambitRun r){r.PendingRelic=-1;r.PendingPotion=-1;r.PendingRelicCost=0;r.PendingPotionCost=0;}
    private static int Weight(GambitRun r,int id,bool elite,bool shop)
    {
        var info=Relics[id];
        int w=info.Rarity switch{"common"=>elite?8:20,"uncommon"=>elite?16:12,"rare"=>elite?14:5,"legendary"=>elite?8:2,_=>shop?9:2};
        int effect=GambitCatalog.Relics[id].Effect;
        if(info.Starter>=0)w*=3;
        else if(effect==5&&r.Hero is 1 or 3||effect==1&&r.Hero==0||effect==6&&r.Hero==2)w=w*3/2;
        return w;
    }
    public static int RollRelic(GambitRun r,Func<int,int> next,bool elite=false,bool shop=false)
    {
        var pool=Relics.Where(x=>Eligible(r,x.Id)&&(!shop||!GambitWorld.BlackMarket(r)||x.Id>=50)).Select(x=>x.Id).ToArray();
        if(pool.Length==0)return -1;
        int n=next(pool.Sum(id=>Weight(r,id,elite,shop)));
        foreach(int id in pool){n-=Weight(r,id,elite,shop);if(n<0)return id;}
        return -1;
    }
    public static void OfferRelic(GambitRun r,int id,int cost=0)
    {
        if(id<0)return;
        if(!Active(r)||!Eligible(r,id)||r.PendingRelic>=0||cost<0||r.Gold<cost)throw new ArgumentException("Invalid relic offer.");
        if(r.Relics.Count<GambitLegacy.Cap(r)&&Relics[id].Rarity!="cursed"&&cost==0){r.Relics.Add(id);return;}
        r.PendingRelic=id;r.PendingRelicCost=cost;
    }
    public static void ChooseRelic(GambitRun r,int slot)
    {
        if(r.PendingRelic<0||slot< -1)throw new ArgumentException("Invalid relic choice.");
        if(slot>=0)
        {
            if(slot==GambitLegacy.Cap(r)&&r.Relics.Count<GambitLegacy.Cap(r))r.Relics.Add(r.PendingRelic);
            else if(slot<r.Relics.Count)r.Relics[slot]=r.PendingRelic;
            else throw new ArgumentException("Invalid relic slot.");
            GambitLegacy.Spend(r,r.PendingRelicCost);if(r.PendingRelicCost>0)r.ShopRelic=-1;
        }
        r.PendingRelic=-1;r.PendingRelicCost=0;
    }
    public static void OfferPotion(GambitRun r,int id,int cost=0)
    {
        if(!Active(r)||!PotionId(id)||r.PendingPotion>=0||cost<0||r.Gold<cost)throw new ArgumentException("Invalid potion offer.");
        if(r.Potions.Count<PotionCap){r.Potions.Add(id);GambitLegacy.Spend(r,cost);if(cost>0)r.ShopPotions.Remove(id);return;}
        r.PendingPotion=id;r.PendingPotionCost=cost;
    }
    public static void ChoosePotion(GambitRun r,int slot)
    {
        if(r.PendingPotion<0||slot< -1||slot>=r.Potions.Count)throw new ArgumentException("Invalid potion slot.");
        if(slot>=0){r.Potions[slot]=r.PendingPotion;GambitLegacy.Spend(r,r.PendingPotionCost);if(r.PendingPotionCost>0)r.ShopPotions.Remove(r.PendingPotion);}
        r.PendingPotion=-1;r.PendingPotionCost=0;
    }
    public static void Stock(GambitRun r,Func<int,int> next)
    {
        r.ShopRelic=RollRelic(r,next,true,true);r.ShopPotions.Clear();
        int a=next(Potions.Length),b=next(Potions.Length-1);if(b>=a)b++;
        r.ShopPotions.Add(a);r.ShopPotions.Add(b);
    }
    public static void UsePotion(GambitRun r,int slot,int target,Action<int> draw)
    {
        if(!Active(r)||r.Phase!="battle"||r.PendingKind!=""||Pending(r)||slot<0||slot>=r.Potions.Count)throw new ArgumentException("Potion unavailable.");
        int id=r.Potions[slot];GambitFoe? foe=null;
        if(Potions[id].Targeted){foe=GambitCombat.Living(r).FirstOrDefault(f=>target==-1||f.Slot==target);if(foe is null)throw new ArgumentException("Invalid potion target.");}
        r.Potions.RemoveAt(slot);
        switch(id)
        {
            case 0:r.Health=Math.Min(r.MaxHealth,r.Health+14);break;
            case 1:r.Block=Math.Min(10000,r.Block+12);break;
            case 2:r.Energy=Math.Min(100,r.Energy+2);break;
            case 3:foe!.Poison=GambitStatusRules.Stack(GambitStatusKind.Poison,foe.Poison,8);break;
            case 4:GambitCombat.Damage(foe!,14);break;
            case 5:r.PlayerPoison=0;r.Weak=0;r.Frost=0;break;
            case 6:draw(2);break;
            case 7:r.Evasion=GambitStatusRules.Stack(GambitStatusKind.Evasion,r.Evasion,1);break;
        }
        GambitMechanics.Record(r,"potion",slot:foe?.Slot??-1,amount:id);
    }
    public static void StartBattle(GambitRun r)
    {
        if(GambitRelics.Has(r,70)){r.Strength=Math.Min(10000,r.Strength+2);int loss=Math.Min(3,Math.Max(0,r.Health-1));r.Health-=loss;r.BattleDamage+=loss;GambitMechanics.Record(r,"relic",amount:70);}
        StartTurn(r);
    }
    public static void StartTurn(GambitRun r)
    {
        if(GambitRelics.Has(r,71))r.Energy=Math.Min(100,r.Energy+1);
        if(GambitRelics.Has(r,72))r.PlayerPoison=GambitStatusRules.Stack(GambitStatusKind.Poison,r.PlayerPoison,2);
    }
    public static void BeforeEnemy(GambitRun r){if(GambitRelics.Has(r,71)){GambitRelics.DamagePlayer(r,1);GambitMechanics.Record(r,"relic",amount:71);}}
    public static void EndTurn(GambitRun r)
    {
        if(!GambitRelics.Has(r,72))return;
        var foe=GambitCombat.Living(r).FirstOrDefault();if(foe is not null){foe.Health=Math.Max(0,foe.Health-4);GambitMechanics.Record(r,"relic",slot:foe.Slot,amount:72);}
    }
    public static void ArchetypeTrigger(GambitRun r)
    {
        int id=58+r.Hero*3+r.Starter;if(!GambitRelics.Has(r,id))return;
        switch(id)
        {
            case 58:case 61:case 63:case 65:r.Block=Math.Min(10000,r.Block+3);break;
            case 60:r.Energy=Math.Min(100,r.Energy+1);break;
            case 66:case 69:r.Block=Math.Min(10000,r.Block+4);break;
            case 67:
                var foe=GambitCombat.Living(r).FirstOrDefault(f=>f.Slot==r.ArchetypeTarget)??GambitCombat.Living(r).FirstOrDefault();
                if(foe is not null)foe.Poison=GambitStatusRules.Stack(GambitStatusKind.Poison,foe.Poison,2);break;
            case 68:r.Health=Math.Min(r.MaxHealth,r.Health+2);break;
        }
        GambitMechanics.Record(r,"relic",amount:id);
    }
}
