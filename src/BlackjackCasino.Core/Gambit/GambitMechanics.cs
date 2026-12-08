namespace BlackjackCasino.Core.Gambit;

public sealed record GambitCardMechanic(bool Innate=false,bool Ethereal=false,bool XCost=false,int Scry=0,bool Discover=false,bool Transform=false,bool Echo=false,int Channel=0,string Stance="",int Evasion=0);
public sealed record GambitCombatEvent(int Turn,string Kind,int Slot=-1,int Card=-1,int Amount=0,int Secondary=0,string Detail="");

/// <summary>Rules for combat-only cards, persistent curses, and explicit player decisions.
/// Existing collectible card and upgrade IDs remain stable.</summary>
public static class GambitMechanics
{
    public const int Wound=320,Dazed=321,Debt=322,MaxGenerated=16,MaxPile=96,MaxJournal=1024;
    public static readonly GambitCard[] NegativeCards=[
        new(Wound,-1,"Wound","Wunde",0,0,0,0,0,0,0,0,0,0,0,"status"),
        new(Dazed,-1,"Dazed","Benommen",0,0,0,0,0,0,0,0,0,0,0,"status"),
        new(Debt,-1,"Cursed Debt","Verfluchte Schuld",0,0,0,0,0,0,0,0,0,0,0,"curse")
    ];
    public static bool Negative(int id)=>id is >=Wound and <=Debt;
    public static bool DeckCard(int id)=>GambitCards.Valid(id)&&(!Negative(id)||id==Debt);
    public static bool Upgradeable(int id)=>GambitCards.Valid(id)&&!Negative(id)&&!GambitCards.Upgraded(id);
    public static GambitCardMechanic Rule(int id)=>GambitCards.BaseId(id) switch
    {
        161=>new(Stance:"neutral"),
        164=>new(Stance:"guard"),
        165=>new(Innate:true,Stance:"assault"),
        169=>new(Scry:2),
        172=>new(Innate:true),
        178=>new(Ethereal:true),
        181=>new(Evasion:1),
        186=>new(Scry:2),
        187=>new(Innate:true),
        198=>new(Ethereal:true),
        203=>new(Scry:3),
        204=>new(Channel:1),
        211=>new(Scry:3),
        215=>new(Channel:2),
        218=>new(XCost:true),
        219=>new(Ethereal:true),
        224=>new(Transform:true),
        231=>new(Discover:true),
        233=>new(Scry:2),
        235=>new(Echo:true),
        239=>new(XCost:true),
        Dazed=>new(Ethereal:true),
        _=>new()
    };
    public static int Cost(GambitRun r,int id,GambitCard c)
    {
        if(Negative(id))return 101;
        if(!Rule(id).XCost)return GambitRelics.Cost(r,c);
        // X spends all available energy; Frost requires one additional energy and consumes one charge of X.
        return r.Energy>r.Frost?r.Energy:101;
    }
    public static int X(GambitRun r,int id)=>Rule(id).XCost?Math.Min(6,Math.Max(0,r.Energy-r.Frost)):1;
    public static void Record(GambitRun r,string kind,int slot=-1,int card=-1,int amount=0,int secondary=0,string detail="")
    {
        r.CombatEvents.Add(new(r.Turn,kind,slot,card,amount,secondary,detail));
        if(r.CombatEvents.Count>MaxJournal){r.CombatEvents.RemoveAt(0);r.JournalOmitted=Math.Min(int.MaxValue-1,r.JournalOmitted+1);}
    }
    public static void Reset(GambitRun r)
    {
        r.PendingKind="";r.PendingCards.Clear();r.CombatEvents.Clear();r.JournalOmitted=0;r.Generated=0;r.ChannelEnergy=0;r.Echo=0;r.Stance="neutral";r.Evasion=0;
    }
    public static void ClearChoice(GambitRun r)
    {
        r.PendingKind="";r.PendingCards.Clear();
    }
    public static bool Valid(GambitRun r)
    {
        if(r.Generated is <0 or >MaxGenerated||r.ChannelEnergy is <0 or >3||r.Echo is <0 or >1||r.Evasion is <0 or >2||r.Stance is not ("neutral" or "guard" or "assault"))return false;
        if(r.PendingCards is null||r.PendingCards.Count>3||!r.PendingCards.All(GambitCards.Valid)||r.PendingKind is not ("" or "scry" or "discover" or "transform"))return false;
        if(r.PendingKind!=""&&r.Phase!="battle")return false;
        if(r.PendingKind=="scry"&&r.PendingCards.Count==0)return false;
        if(r.PendingKind=="discover"&&(r.PendingCards.Count==0||r.PendingCards.Any(Negative)||r.PendingCards.Distinct().Count()!=r.PendingCards.Count))return false;
        if((r.PendingKind is "" or "transform")&&r.PendingCards.Count!=0)return false;
        return r.JournalOmitted>=0&&r.CombatEvents is {Count:<=MaxJournal}&&r.CombatEvents.All(e=>e is not null&&e.Turn is >=0 and <=10000&&e.Kind is {Length:>0 and <=32}&&e.Detail is {Length:<=64}&&e.Slot is >=-1 and <=2&&e.Card>=-1&&e.Card<=Debt&&e.Amount is >=-10000 and <=10000&&e.Secondary is >=-10000 and <=10000);
    }
    public static void AddStatus(GambitRun r,int id)
    {
        if(id is not (Wound or Dazed)||r.Generated>=MaxGenerated)return;
        r.Generated++;r.Discard.Add(id);Record(r,"statusCard",card:id,amount:1);
    }
    public static int StanceDamage(GambitRun r,int amount)=>r.Stance switch{"guard"=>amount*9/10,"assault"=>amount+2,_=>amount};
    public static int Incoming(GambitRun r,int amount)=>r.Stance=="assault"?amount+2:amount;
    public static int BlockGain(GambitRun r,int amount)=>amount>0&&r.Stance=="guard"?amount+2:amount;
    public static void ApplyCard(GambitRun r,int id)
    {
        var rule=Rule(id);
        if(rule.Stance!=""){r.Stance=rule.Stance;Record(r,"stance",card:id,detail:rule.Stance);}
        if(rule.Channel>0){r.ChannelEnergy=GambitStatusRules.Stack(GambitStatusKind.Channel,r.ChannelEnergy,rule.Channel);Record(r,"channel",card:id,amount:r.ChannelEnergy);}
        if(rule.Evasion>0){r.Evasion=GambitStatusRules.Stack(GambitStatusKind.Evasion,r.Evasion,rule.Evasion);Record(r,"evasion",card:id,amount:r.Evasion);}
        if(rule.Echo){r.Echo=GambitStatusRules.Stack(GambitStatusKind.Echo,r.Echo,1);Record(r,"echoReady",card:id,amount:1);}
    }
    public static void StartTurn(GambitRun r)
    {
        if(r.ChannelEnergy>0){r.Energy=Math.Min(100,r.Energy+r.ChannelEnergy);Record(r,"channelRelease",amount:r.ChannelEnergy);r.ChannelEnergy=0;}
        r.Evasion=0;
    }
    public static void BeginChoice(GambitRun r,int id,Func<int,int> next,Action refill)
    {
        var rule=Rule(id);
        if(rule.Scry>0)
        {
            if(r.Draw.Count==0)refill();
            int count=Math.Min(rule.Scry+(GambitCards.Upgraded(id)?1:0),Math.Min(3,r.Draw.Count));
            if(count==0)return;
            r.PendingKind="scry";
            for(int i=0;i<count;i++){r.PendingCards.Add(r.Draw[^1]);r.Draw.RemoveAt(r.Draw.Count-1);}
        }
        else if(rule.Discover&&r.Generated<MaxGenerated)
        {
            var pool=GambitCatalog.Cards.Where(c=>c.Hero==r.Hero&&!Rule(c.Id).Discover&&!Rule(c.Id).Transform&&!Rule(c.Id).Echo).Select(c=>c.Id).ToList();
            r.PendingKind="discover";
            for(int i=0;i<3;i++){int j=next(pool.Count);r.PendingCards.Add(pool[j]);pool.RemoveAt(j);}
        }
        else if(rule.Transform&&r.Hand.Any(i=>!Negative(i)))r.PendingKind="transform";
        if(r.PendingKind!="")Record(r,"choice",card:id,detail:r.PendingKind);
    }
    public static void Choose(GambitRun r,int value,Func<int,int> next)
    {
        string kind=r.PendingKind;
        if(value< -1||kind=="")throw new ArgumentException("Invalid combat choice.");
        if(kind=="scry")
        {
            if(value==-1)
            {
                for(int i=r.PendingCards.Count-1;i>=0;i--)r.Draw.Add(r.PendingCards[i]);
                ClearChoice(r);return;
            }
            if(value>=r.PendingCards.Count)throw new ArgumentException("Invalid scry card.");
            int id=r.PendingCards[value];r.PendingCards.RemoveAt(value);r.Discard.Add(id);Record(r,"scryDiscard",card:id);
            if(r.PendingCards.Count==0)ClearChoice(r);
            return;
        }
        if(kind=="discover")
        {
            if(value>=r.PendingCards.Count)throw new ArgumentException("Invalid discovery.");
            if(value>=0&&r.Generated<MaxGenerated)
            {
                int id=r.PendingCards[value];r.Generated++;
                if(r.Hand.Count<12)r.Hand.Add(id);else r.Discard.Add(id);
                Record(r,"discover",card:id);
            }
        }
        else if(kind=="transform"&&value>=0)
        {
            if(value>=r.Hand.Count||Negative(r.Hand[value]))throw new ArgumentException("Invalid transformation.");
            int old=r.Hand[value];var c=GambitCards.Get(old);
            var pool=GambitCatalog.Cards.Where(x=>x.Hero==c.Hero&&x.Rarity==c.Rarity&&x.Id!=c.Id&&!Rule(x.Id).Transform).ToArray();
            if(pool.Length==0)pool=GambitCatalog.Cards.Where(x=>x.Hero==c.Hero&&x.Id!=c.Id&&!Rule(x.Id).Transform).ToArray();
            int replacement=pool[next(pool.Length)].Id+(GambitCards.Upgraded(old)?80:0);
            r.Hand[value]=replacement;Record(r,"transform",card:replacement,secondary:old);
        }
        ClearChoice(r);
    }
}
