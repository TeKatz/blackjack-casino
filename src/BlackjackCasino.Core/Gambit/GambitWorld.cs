namespace BlackjackCasino.Core.Gambit;

public sealed record GambitWorldChoice(int Id,string Name,string NameDe,string Detail,string DetailDe,bool Enabled,string Reason,string ReasonDe);
public sealed record GambitWorldView(string Name,string NameDe,string Story,string StoryDe,GambitWorldChoice[] Choices);
public static class GambitWorld
{
    public const int CurrentVersion=2;
    public static int Depth(GambitRun r)=>r.Story?(r.Act==3?3:4):r.WorldVersion==0?6:8;
    public static int Total(GambitRun r)=>r.Story?11:3*Depth(r);
    public static string Room(GambitRun r)=>r.Path.LastOrDefault()??"";
    public static bool BlackMarket(GambitRun r)=>r.Phase=="shop"&&Room(r)=="blackmarket";
    public static int Price(GambitRun r,int id)=>GambitLegacy.Price(r,Math.Max(15,GambitCards.Price(id)-(BlackMarket(r)&&(GambitCards.Get(id).Rarity is "rare" or "legendary")?10:0)-(GambitEconomy.Active(r)&&r.ShopSaleCard==id&&r.Phase=="shop"?10:0)),true);
    public static int RemovePrice(GambitRun r)=>GambitLegacy.Price(r,(BlackMarket(r)?25:35)+10*r.Removals);
    public static int RelicPrice=>65;
    public static bool Valid(GambitRun r)=>(r.WorldVersion is 0 or 1 or CurrentVersion)&&r.ShopRelic>=-1&&r.ShopRelic<GambitCatalog.Relics.Length&&
        (r.ShopRelic==-1||(GambitEquipment.Active(r)?r.Phase=="shop"&&GambitEquipment.Eligible(r,r.ShopRelic):BlackMarket(r)&&r.ShopRelic>=50&&r.ShopRelic<58&&!r.Relics.Contains(r.ShopRelic)))&&
        (r.WorldVersion==0||r.Phase!="event"||Current(r) is not null)&&GambitEconomy.Valid(r);
    private sealed record Choice(string Name,string De,string Effect,int Value=0,int Gold=0,int Hp=0);
    private sealed record Encounter(string Story,string De,Choice A,Choice B);
    private static Choice C(string n,string de,string e,int v=0,int g=0,int hp=0)=>new(n,de,e,v,g,hp);
    private static readonly Encounter[] Events=[
        new("A candle burns in a shrine no one has visited for years.","In einem seit Jahren unbesuchten Schrein brennt eine Kerze.",C("Light a candle","Kerze entzünden","heal",14),C("Make an offering","Eine Gabe darbringen","max",5,15)),
        new("Clear water flows from a cracked marble fountain.","Klares Wasser fließt aus einem gesprungenen Marmorbrunnen.",C("Drink","Trinken","heal",18),C("Collect the coins","Münzen sammeln","gold",20)),
        new("Something at the bottom of the well whispers your name.","Etwas am Grund des Brunnens flüstert deinen Namen.",C("Cast a coin","Münze werfen","card",1,15),C("Give blood","Blut geben","relic",0,0,9)),
        new("A masked apothecary offers two sealed bottles.","Ein maskierter Apotheker bietet zwei versiegelte Flaschen an.",C("Buy a tonic","Tonikum kaufen","heal",25,20),C("Try the elixir","Elixier probieren","max",7,0,6)),
        new("A choir echoes through the deserted chapel.","Ein Chor hallt durch die verlassene Kapelle.",C("Pray","Beten","heal",16),C("Take the sacred seal","Heiliges Siegel nehmen","relic",0,30)),
        new("A traveling merchant wants something other than gold.","Ein reisender Händler verlangt etwas anderes als Gold.",C("Accept the bargain","Handel annehmen","card",2,0,7),C("Guide the merchant","Händler den Weg zeigen","gold",18)),
        new("A purse lies beneath a broken statue.","Unter einer zerbrochenen Statue liegt eine Börse.",C("Take the purse","Börse nehmen","gold",28),C("Search the alcove","Nische durchsuchen","card",1,0,4)),
        new("The silver door opens only to an offering.","Die Silbertür öffnet sich nur gegen eine Opfergabe.",C("Pay the toll","Zoll zahlen","card",2,25),C("Force the lock","Schloss aufbrechen","gold",42,0,10)),
        new("The chest is guarded by a spring-loaded trap.","Eine gespannte Falle schützt die Truhe.",C("Disarm the trap","Falle entschärfen","gold",24),C("Reach inside","Hineingreifen","relic",0,0,12)),
        new("An auctioneer displays an artifact beneath a black cloth.","Ein Auktionator zeigt ein Artefakt unter schwarzem Tuch.",C("Bid on the artifact","Auf Artefakt bieten","relic",0,45),C("Buy the manuscript","Manuskript kaufen","card",2,30)),
        new("Your reflection moves a heartbeat too late.","Dein Spiegelbild bewegt sich einen Herzschlag zu spät.",C("Break the mirror","Spiegel zerbrechen","upgrade",1,0,5),C("Step through","Hindurchtreten","fight")),
        new("A library holds forgotten techniques.","Eine Bibliothek birgt vergessene Techniken.",C("Study","Studieren","upgrade",1,15),C("Take a forbidden book","Verbotenes Buch nehmen","card",2,0,8)),
        new("A fallen knight still clutches a small relic.","Ein gefallener Ritter umklammert ein kleines Relikt.",C("Pay your respects","Respekt erweisen","heal",12),C("Challenge the echo","Echo herausfordern","fight")),
        new("A contract promises fortune in exchange for vitality.","Ein Vertrag verspricht Reichtum gegen Lebenskraft.",C("Sign in blood","Mit Blut unterschreiben","curseGold",65),C("Burn the contract","Vertrag verbrennen","heal",10)),
        new("The black bell answers with a distant roar.","Die schwarze Glocke antwortet mit fernem Brüllen.",C("Ring the bell","Glocke läuten","fight"),C("Take the offering","Opfergabe nehmen","gold",16)),
        new("Tools are neatly laid out on a dusty workbench.","Werkzeuge liegen ordentlich auf einer staubigen Werkbank.",C("Practice a technique","Technik üben","upgrade",1),C("Sell the tools","Werkzeuge verkaufen","gold",18)),
        new("The forge is still hot beneath the ashes.","Unter der Asche ist die Schmiede noch heiß.",C("Reforge a card","Karte neu schmieden","upgrade",2,30),C("Warm yourself","Wärmen","heal",16)),
        new("A royal sarcophagus bears a warning.","Ein königlicher Sarkophag trägt eine Warnung.",C("Open the tomb","Grab öffnen","fight"),C("Take the tribute","Tribut nehmen","gold",32,0,6)),
        new("An altar of glass refracts impossible colors.","Ein gläserner Altar bricht unmögliche Farben.",C("Offer a coin","Münze opfern","max",6,20),C("Touch the crystal","Kristall berühren","card",2,0,8)),
        new("The oracle offers a vision of a stronger future.","Das Orakel bietet eine Vision einer stärkeren Zukunft.",C("Hear the prophecy","Prophezeiung hören","card",2,25),C("Accept the burden","Bürde annehmen","relic",0,0,10))
    ];
    private static readonly Encounter Cache=new("A sealed vault contains gold and a relic. Only one can be taken.","Ein versiegeltes Gewölbe enthält Gold und ein Relikt. Nur eines lässt sich mitnehmen.",C("Take the gold","Gold nehmen","gold",45),C("Take the relic","Relikt nehmen","relic"));
    private static readonly Encounter Shrine=new("A forgotten deity offers shelter or a lasting blessing.","Eine vergessene Gottheit bietet Zuflucht oder einen bleibenden Segen.",C("Recover","Erholen","heal",24),C("Seek a blessing","Segen erbitten","max",6,20));
    private static readonly Encounter Forge=new("The forge can refine your deck, for a price.","Die Schmiede kann dein Deck verbessern – gegen Bezahlung.",C("Reforge two cards","Zwei Karten schmieden","upgrade",2,30),C("Salvage metal","Metall bergen","gold",20));
    private static readonly Encounter Rift=new("The air splits. Something dangerous waits beyond the threshold.","Die Luft reißt auf. Hinter der Schwelle wartet etwas Gefährliches.",C("Enter the rift","Riss betreten","fight"),C("Gather fragments","Fragmente sammeln","gold",15));
    private static Encounter? Current(GambitRun r)=>Room(r) switch
    {
        "cache"=>Cache,"shrine"=>Shrine,"forge"=>Forge,"rift"=>Rift,
        "event" when r.Event>=0&&r.Event<Events.Length=>Events[r.Event],
        _=>null
    };
    public static bool IsExpandedEvent(GambitRun r)=>r.WorldVersion>=1&&r.Phase=="event"&&Current(r) is not null;
    private static Choice[] Choices(GambitRun r,Encounter e)
    {
        if(!GambitEconomy.Active(r))return [e.A,e.B];
        // The extra option is derived from the saved room/act and current resources, never rolled in View().
        Choice extra=Room(r) switch
        {
            "cache"=>C("Unlock the medicine chest","Medizintruhe öffnen","potion",0,12),
            "shrine"=>C("Lift a curse","Fluch aufheben","purge",0,15),
            "forge"=>C("Trade spare metal","Altmetall eintauschen","max",3,18),
            "rift"=>C("Seal the rift","Riss versiegeln","max",4,12),
            _=>(r.Event%6) switch
            {
                0=>C("Offer a remedy","Heilmittel erbitten","potion",0,12+2*r.Act),
                1=>C("Sell a basic technique","Grundtechnik verkaufen","sell",18+3*r.Act),
                2=>C("Lift a curse","Fluch aufheben","purge",0,15),
                3=>C("Seek a blessing","Segen erbitten","max",3+r.Act,18+3*r.Act),
                4=>C("Take the challenge","Herausforderung annehmen","fight"),
                _=>C("Study a technique","Technik studieren","upgrade",1,12+3*r.Act)
            }
        };
        Choice Adjust(Choice c)=>c.Effect=="gold"?c with {Value=c.Value+5*(r.Act-1)}:c.Effect=="heal"?c with {Value=c.Value+2*(r.Act-1)}:c;
        return [Adjust(e.A),Adjust(e.B),extra];
    }
    private static int BasicIndex(GambitRun r)=>r.Deck.FindIndex(id=>!GambitCards.Upgraded(id)&&(id==r.Hero*20||id==r.Hero*20+1));
    private static int UpgradeCount(GambitRun r)=>r.Deck.Count(GambitMechanics.Upgradeable);
    private static string Reason(GambitRun r,Choice c,bool de)
    {
        if(r.Gold<c.Gold)return de?"Nicht genug Gold":"Not enough gold";
        if(r.Health<=c.Hp)return de?"Nicht genug LP":"Not enough HP";
        if(c.Effect=="relic"&&GambitLegacy.IsChallenge(r,4))return de?"Purist: keine Relikte":"Purist: no relics";
        if(c.Effect=="relic"&&r.Relics.Count>=8&&!GambitEquipment.Active(r))return de?"Reliktplätze voll":"Relic slots full";
        if(c.Effect is "card" or "curseGold"&&r.Deck.Count>=60)return de?"Deck voll":"Deck full";
        if(c.Effect=="upgrade"&&UpgradeCount(r)==0)return de?"Keine verbesserbaren Karten":"No upgradeable cards";
        if(c.Effect=="max"&&r.MaxHealth>=200)return de?"Maximale LP erreicht":"Maximum HP reached";
        if(c.Effect=="potion"&&(!GambitEquipment.Active(r)||r.Potions.Count>=GambitEquipment.PotionCap))return de?"Trankgürtel voll oder nicht verfügbar":"Potion belt full or unavailable";
        if(c.Effect=="purge"&&(!r.Deck.Contains(GambitMechanics.Debt)||r.Deck.Count<=5))return de?"Kein entfernbarer Fluch":"No removable curse";
        if(c.Effect=="sell"&&(BasicIndex(r)<0||r.Deck.Count<=5))return de?"Keine entbehrliche Grundkarte":"No spare basic card";
        if(c.Effect=="heal"&&r.Health==r.MaxHealth)return de?"LP bereits voll":"Already at full HP";
        return "";
    }
    private static string Detail(GambitRun r,Choice c,bool de)
    {
        string cost=(c.Gold>0?"−"+c.Gold+" Gold · ":"")+(c.Hp>0?"−"+c.Hp+" HP · ":"");
        string reward=c.Effect switch
        {
            "heal"=>"+"+Math.Min(c.Value,r.MaxHealth-r.Health+c.Hp)+" HP",
            "max"=>"+"+Math.Min(c.Value,200-r.MaxHealth)+(de?" max. LP":" max HP"),
            "gold"=>"+"+Math.Min(c.Value,100000-r.Gold+c.Gold)+" Gold",
            "curseGold"=>"+"+Math.Min(c.Value,100000-r.Gold)+" Gold · "+(de?"Verfluchte Schuld ins Deck (2 LP am Zugende auf der Hand)":"Cursed Debt added to deck (2 HP if held at turn end)"),
            "card"=>c.Value==2?(de?"Zufällige seltene oder legendäre Karte":"Random rare or legendary card"):(de?"Zufällige ungewöhnliche oder bessere Karte":"Random uncommon or better card"),
            "relic"=>de?"Zufälliges neues Relikt (bei vollem Inventar Austausch)":"Random new relic (exchange if inventory full)",
            "upgrade"=>(de?"Zufällige Karten verbessern: ":"Random cards upgraded: ")+Math.Min(c.Value,UpgradeCount(r)),
            "potion"=>de?"Ein Heiltrank (14 LP bei Verwendung)":"One healing potion (14 HP when used)",
            "purge"=>de?"Eine verfluchte Schuld entfernen":"Remove one Cursed Debt",
            "sell"=>"+"+Math.Min(c.Value,100000-r.Gold)+" Gold · "+(de?"Erste unverbesserte Grundkarte entfernen":"Remove first unupgraded basic card")+(BasicIndex(r)>=0?" ("+(de?GambitCards.Get(r.Deck[BasicIndex(r)]).NameDe:GambitCards.Get(r.Deck[BasicIndex(r)]).Name)+")":""),
            "fight"=>GambitEquipment.Active(r)?(de?"Elitebegegnung · Relikt bei Sieg (Austausch möglich)":"Elite encounter · relic on victory (exchange available)"):(de?"Elitebegegnung · garantiertes Relikt bei Sieg (wenn Platz)":"Elite encounter · guaranteed relic on victory (if space)"),
            _=>""
        };
        return cost+reward;
    }
    public static GambitWorldView? View(GambitRun r)
    {
        if(!IsExpandedEvent(r)||Current(r) is not { } e)return null;
        var (name,de)=Room(r) switch
        {
            "cache"=>("Hidden Vault","Verstecktes Gewölbe"),"shrine"=>("Forgotten Shrine","Vergessener Schrein"),
            "forge"=>("Ember Forge","Glutschmiede"),"rift"=>("Unstable Rift","Instabiler Riss"),
            _=>(GambitCatalog.Events[r.Event].Name,GambitCatalog.Events[r.Event].NameDe)
        };
        var choices=Choices(r,e).Select((c,i)=>new GambitWorldChoice(i,c.Name,c.De,Detail(r,c,false),Detail(r,c,true),Reason(r,c,false)=="",Reason(r,c,false),Reason(r,c,true))).ToArray();
        return new(name,de,e.Story,e.De,choices);
    }
    // Returns true for an optional fight. All other effects finish the room.
    public static bool Resolve(GambitRun r,int id,Func<int,int> next,Action awardRelic)
    {
        if(!IsExpandedEvent(r)||Current(r) is not { } e||id<0)throw new ArgumentException("Invalid event choice.");
        var choices=Choices(r,e);if(id>=choices.Length)throw new ArgumentException("Invalid event choice.");
        var c=choices[id];string reason=Reason(r,c,false);
        if(reason!="")throw new ArgumentException(reason);
        GambitLegacy.Spend(r,c.Gold);r.Health-=c.Hp;
        switch(c.Effect)
        {
            case "heal":r.Health=Math.Min(r.MaxHealth,r.Health+c.Value);break;
            case "max":int added=Math.Min(c.Value,200-r.MaxHealth);r.MaxHealth+=added;r.Health=Math.Min(r.MaxHealth,r.Health+added);break;
            case "gold":r.Gold=Math.Min(100000,r.Gold+c.Value);break;
            case "curseGold":r.Gold=Math.Min(100000,r.Gold+c.Value);r.Deck.Add(GambitMechanics.Debt);break;
            case "relic":awardRelic();break;
            case "card":
                var pool=GambitCatalog.Cards.Where(x=>x.Hero==r.Hero&&(x.Rarity=="rare"||x.Rarity=="legendary"||(c.Value==1&&x.Rarity=="uncommon"))).ToArray();
                r.Deck.Add(pool[next(pool.Length)].Id);break;
            case "upgrade":
                for(int i=0;i<c.Value;i++)
                {
                    var indices=Enumerable.Range(0,r.Deck.Count).Where(j=>GambitMechanics.Upgradeable(r.Deck[j])).ToArray();
                    if(indices.Length==0)break;r.Deck[indices[next(indices.Length)]]+=80;
                }
                break;
            case "potion":GambitEquipment.OfferPotion(r,0);break;
            case "purge":r.Deck.Remove(GambitMechanics.Debt);break;
            case "sell":r.Deck.RemoveAt(BasicIndex(r));r.Gold=Math.Min(100000,r.Gold+c.Value);break;
            case "fight":return true;
        }
        return false;
    }
}
