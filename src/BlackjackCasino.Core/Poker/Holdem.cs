namespace BlackjackCasino.Core.Poker;

public static class PokerHandRank
{
    private static int Rank(int card)=>2+card%13;
    private static long Encode(int category,params int[] kickers)
    {
        long value=category;
        for(int i=0;i<5;i++)value=value*15+(i<kickers.Length?kickers[i]:0);
        return value;
    }
    public static long Evaluate(IReadOnlyList<int> cards)
    {
        if(cards.Count is <5 or >7||cards.Any(c=>c<0||c>=52)||cards.Distinct().Count()!=cards.Count)
            throw new ArgumentException("Expected five to seven distinct cards.");
        long best=0;
        for(int a=0;a<cards.Count-4;a++)
        for(int b=a+1;b<cards.Count-3;b++)
        for(int c=b+1;c<cards.Count-2;c++)
        for(int d=c+1;d<cards.Count-1;d++)
        for(int e=d+1;e<cards.Count;e++)
            best=Math.Max(best,Five([cards[a],cards[b],cards[c],cards[d],cards[e]]));
        return best;
    }
    public static int Category(long value)=>(int)(value/759375);
    private static long Five(int[] cards)
    {
        int[] ranks=cards.Select(Rank).OrderByDescending(x=>x).ToArray();
        var groups=ranks.GroupBy(x=>x).OrderByDescending(g=>g.Count()).ThenByDescending(g=>g.Key).ToArray();
        bool flush=cards.All(c=>c/13==cards[0]/13);
        int straight=groups.Length==5?(ranks[0]-ranks[4]==4?ranks[0]:ranks.SequenceEqual(new[]{14,5,4,3,2})?5:0):0;
        if(flush&&straight>0)return Encode(8,straight);
        if(groups[0].Count()==4)return Encode(7,groups[0].Key,groups[1].Key);
        if(groups[0].Count()==3&&groups[1].Count()==2)return Encode(6,groups[0].Key,groups[1].Key);
        if(flush)return Encode(5,ranks);
        if(straight>0)return Encode(4,straight);
        if(groups[0].Count()==3)return Encode(3,groups.Select(g=>g.Key).ToArray());
        if(groups[0].Count()==2&&groups[1].Count()==2)return Encode(2,groups.Select(g=>g.Key).ToArray());
        if(groups[0].Count()==2)return Encode(1,groups.Select(g=>g.Key).ToArray());
        return Encode(0,ranks);
    }
}
public sealed record PokerSeat(int Stack,int StreetBet,int Contribution,bool Folded,int ActedAt,int[] Cards,string Action,int Award);
public sealed record PokerTableEvent(int Seat,string Action,int Amount,int Street);
public sealed class PokerTable
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public string Mode {get;set;}="cash";
    public int Difficulty {get;set;}=1;
    public int BuyIn {get;set;}
    public int Hand {get;set;}
    public int Dealer {get;set;}=-1;
    public int BigBlind {get;set;}=10;
    public int Actor {get;set;}=-1;
    public int Street {get;set;}
    public int CurrentBet {get;set;}
    public int LastRaise {get;set;}=10;
    public int[] Deck {get;set;}=[];
    public int Cursor {get;set;}
    public int[] Board {get;set;}=[];
    public PokerSeat[] Seats {get;set;}=[];
    public bool Complete {get;set;}
    public bool Showdown {get;set;}
    public bool HeroWonPot {get;set;}
    // Null on legacy completed hands; never infer a missing stake from payout.
    public int? HeroContributionAtFinish {get;set;}
    public PokerTableEvent[] Events {get;set;}=[];
    public int Pot {get;set;}
    public int Placement {get;set;}
    public PokerTable Copy()=>new(){Id=Id,Mode=Mode,Difficulty=Difficulty,BuyIn=BuyIn,Hand=Hand,Dealer=Dealer,
        BigBlind=BigBlind,Actor=Actor,Street=Street,CurrentBet=CurrentBet,LastRaise=LastRaise,Deck=(int[])Deck.Clone(),Cursor=Cursor,
        Board=(int[])Board.Clone(),Seats=Seats.Select(s=>s with {Cards=(int[])s.Cards.Clone()}).ToArray(),
        Complete=Complete,Showdown=Showdown,HeroWonPot=HeroWonPot,HeroContributionAtFinish=HeroContributionAtFinish,Events=[..Events],Pot=Pot,Placement=Placement};
}
public sealed record PokerProgress
{
    public long Revision {get;init;}
    public PokerTable? Table {get;init;}
    public long Hands {get;init;}
    public long Wins {get;init;}
    public long Tournaments {get;init;}
    public long TournamentWins {get;init;}
    public decimal Net {get;init;}
    public int BestPot {get;init;}
    public long ShowdownWins {get;init;}
    public long CashWins {get;init;}
    public long TournamentHandWins {get;init;}
    public long ExpertWins {get;init;}
    public int WinningRankMask {get;init;}
}
public static class Holdem
{
    public static readonly int[] BuyIns=[100,500,1000,5000];
    public static readonly string[] Modes=["cash","sitgo","tournament"];
    private const int MaxStack=100_000_000;
    public static bool Valid(PokerProgress? p)
    {
        if(p is null||p.ShowdownWins<0||p.CashWins<0||p.TournamentHandWins<0||p.ExpertWins<0||p.WinningRankMask is <0 or >511||p.Revision<0||p.Revision>=long.MaxValue-1||p.Hands<0||p.Wins<0||p.Wins>p.Hands||p.Tournaments<0||p.TournamentWins<0||p.TournamentWins>p.Tournaments)return false;
        if(p.Table is not { } t)return true;
        if(t.Id==Guid.Empty||!Modes.Contains(t.Mode)||!BuyIns.Contains(t.BuyIn)||t.Difficulty is <0 or >3||t.Hand<1||
           t.Seats is null||t.Seats.Length is not (2 or 6 or 9)||t.Dealer<0||t.Dealer>=t.Seats.Length||
           t.Street is <0 or >3||t.BigBlind<1||t.BigBlind>MaxStack||t.LastRaise<1||t.LastRaise>MaxStack||
           t.Events is null||t.Events.Length>64||t.Events.Any(e=>e is null||e.Seat< -1||e.Seat>=t.Seats.Length||e.Amount<0||e.Street is <0 or >3||e.Action is null||e.Action.Length>32)||
           t.HeroContributionAtFinish is <0 or >MaxStack||(!t.Complete&&t.HeroContributionAtFinish.HasValue)||t.HeroContributionAtFinish>t.Pot||
           t.CurrentBet<0||t.CurrentBet>MaxStack||t.Placement<0||t.Placement>t.Seats.Length||t.Pot<0||
           t.Deck is null||t.Deck.Length!=52||t.Deck.Any(c=>c<0||c>=52)||t.Deck.Distinct().Count()!=52||
           t.Cursor is <0 or >52||t.Board is null||t.Board.Length is not (0 or 3 or 4 or 5)||
           t.Seats.Any(s=>s is null||s.Stack<0||s.Stack>MaxStack||s.StreetBet<0||s.Contribution<s.StreetBet||s.Contribution>MaxStack||
            s.ActedAt < -1||s.ActedAt>MaxStack||s.Cards is null||s.Cards.Length is not (0 or 2)||s.Award<0||s.Award>MaxStack))return false;
        int[] visible=t.Seats.SelectMany(s=>s.Cards).Concat(t.Board).ToArray();
        if(visible.Any(c=>c<0||c>=52)||visible.Distinct().Count()!=visible.Length||visible.Any(c=>!t.Deck.Take(t.Cursor).Contains(c)))return false;
        if(!t.Complete&&(t.Actor!=0||t.Seats[0].Folded||t.Seats[0].Stack<=0||t.Seats[0].Cards.Length!=2))return false;
        return t.Seats.Sum(s=>(long)s.Stack+s.Contribution)<=MaxStack*2L;
    }
    private static bool Live(PokerSeat s)=>!s.Folded&&s.Cards.Length==2;
    private static int Find(PokerTable t,int after,Func<PokerSeat,bool> match)
    {
        for(int j=1;j<=t.Seats.Length;j++){int i=(after+j+t.Seats.Length)%t.Seats.Length;if(match(t.Seats[i]))return i;}
        return -1;
    }
    public static PokerTable Start(string mode,int seats,int buyIn,int difficulty,Random random)
    {
        if(!Modes.Contains(mode)||seats is not (2 or 6 or 9)||!BuyIns.Contains(buyIn)||difficulty is <0 or >3)throw new ArgumentException("Invalid table.");
        int stack=mode=="cash"?buyIn:1000;
        var t=new PokerTable{Mode=mode,BuyIn=buyIn,Difficulty=difficulty,Seats=Enumerable.Range(0,seats).Select(_=>new PokerSeat(stack,0,0,false,-1,[],"",0)).ToArray()};
        return Next(t,random);
    }
    public static PokerTable Next(PokerTable previous,Random random)
    {
        if(previous.Hand>0&&(!previous.Complete||previous.Placement>0||previous.Seats[0].Stack<=0))throw new ArgumentException("Hand cannot continue.");
        var t=previous.Copy();t.Hand++;
        t.BigBlind=t.Mode=="cash"?Math.Max(2,t.BuyIn/50):Math.Min(1000,10*(1<<Math.Min(7,(t.Hand-1)/(t.Mode=="sitgo"?8:4))));
        t.LastRaise=t.BigBlind;t.CurrentBet=t.BigBlind;t.Street=0;t.Board=[];t.Cursor=0;t.Complete=false;t.Showdown=false;t.HeroWonPot=false;t.HeroContributionAtFinish=null;t.Pot=0;t.Events=[];
        t.Deck=Enumerable.Range(0,52).ToArray();random.Shuffle(t.Deck);
        for(int i=0;i<t.Seats.Length;i++)
        {
            int stack=t.Seats[i].Stack;
            if(t.Mode=="cash"&&i>0&&stack==0)stack=t.BuyIn;
            t.Seats[i]=new(stack,0,0,stack==0,-1,[],"",0);
        }
        t.Dealer=Find(t,t.Dealer,s=>s.Stack>0);
        for(int round=0;round<2;round++)
            for(int j=1;j<=t.Seats.Length;j++)
            {int i=(t.Dealer+j)%t.Seats.Length;var s=t.Seats[i];if(s.Stack>0)t.Seats[i]=s with {Cards=[..s.Cards,t.Deck[t.Cursor++]]};}
        int live=t.Seats.Count(Live);
        int small=live==2?t.Dealer:Find(t,t.Dealer,Live),big=Find(t,small,Live);
        Pay(t,small,t.BigBlind/2,"small-blind");Pay(t,big,t.BigBlind,"big-blind");
        Advance(t,big,random);return t;
    }
    private static void Trace(PokerTable t,int seat,string action,int amount=0)
    {
        t.Events=[..t.Events.TakeLast(63),new PokerTableEvent(seat,action,amount,t.Street)];
    }
    private static void Pay(PokerTable t,int i,int amount,string action)
    {
        PokerSeat s=t.Seats[i];int paid=Math.Min(s.Stack,Math.Max(0,amount));
        t.Seats[i]=s with {Stack=s.Stack-paid,StreetBet=s.StreetBet+paid,Contribution=s.Contribution+paid,Action=action};
        Trace(t,i,action,paid);
    }
    private static bool Pending(PokerTable t,PokerSeat s)
    {
        if(!Live(s)||s.Stack==0)return false;
        if(t.Seats.Count(x=>Live(x)&&x.Stack>0)<2)
            return s.StreetBet<t.Seats.Where(Live).Where(x=>!ReferenceEquals(x,s)).Select(x=>x.StreetBet).DefaultIfEmpty(0).Max();
        return s.ActedAt<0||s.StreetBet<t.CurrentBet;
    }
    public static int ToCall(PokerTable t,int i)
    {
        var s=t.Seats[i];int target=t.Seats.Count(x=>Live(x)&&x.Stack>0)<2?
            t.Seats.Where(Live).Where(x=>!ReferenceEquals(x,s)).Select(x=>x.StreetBet).DefaultIfEmpty(0).Max():t.CurrentBet;
        return Math.Min(s.Stack,Math.Max(0,target-s.StreetBet));
    }
    public static int MinimumRaiseTo(PokerTable t)=>t.CurrentBet<t.BigBlind?t.BigBlind:t.CurrentBet+t.LastRaise;
    public static bool CanRaise(PokerTable t,int i)
    {
        var s=t.Seats[i];
        return Live(s)&&s.Stack>ToCall(t,i)&&t.Seats.Any(x=>!ReferenceEquals(x,s)&&Live(x)&&x.Stack>0)
            &&(s.ActedAt<0||t.CurrentBet-s.ActedAt>=t.LastRaise);
    }
    public static PokerTable Act(PokerTable previous,string action,int amount,Random random)
    {
        if(previous.Complete||previous.Actor!=0)throw new ArgumentException("No player turn.");
        var t=previous.Copy();t.Events=[];Apply(t,0,action,amount);Advance(t,0,random);return t;
    }
    private static void Apply(PokerTable t,int i,string action,int amount)
    {
        var s=t.Seats[i];int call=ToCall(t,i);
        if(action=="fold"){t.Seats[i]=s with {Folded=true,Action="fold",ActedAt=t.CurrentBet};Trace(t,i,"fold");}
        else if(action=="call")
        {Pay(t,i,call,call==0?"check":call==s.Stack?"all-in":"call");t.Seats[i]=t.Seats[i] with {ActedAt=t.CurrentBet};}
        else if(action=="raise")
        {
            int max=s.Stack+s.StreetBet;
            if(!CanRaise(t,i)||amount<=t.CurrentBet||amount>max||(amount<MinimumRaiseTo(t)&&amount!=max))
                throw new ArgumentException("Invalid raise.");
            int old=t.CurrentBet;Pay(t,i,amount-s.StreetBet,amount==max?"all-in":old==0?"bet":"raise");
            t.CurrentBet=amount;if(amount>=MinimumRaiseToBefore(old,t.BigBlind,t.LastRaise))t.LastRaise=old<t.BigBlind?amount:amount-old;
            t.Seats[i]=t.Seats[i] with {ActedAt=t.CurrentBet};
        }else throw new ArgumentException("Invalid action.");
    }
    private static int MinimumRaiseToBefore(int current,int blind,int last)=>current<blind?blind:current+last;
    private static void Ai(PokerTable t,int i,Random random)
    {
        PokerSeat s=t.Seats[i];int call=ToCall(t,i),pot=t.Seats.Sum(x=>x.Contribution);
        int a=s.Cards[0]%13+2,b=s.Cards[1]%13+2;
        double strength=t.Board.Length>=3?
            .22+.10*PokerHandRank.Category(PokerHandRank.Evaluate([..s.Cards,..t.Board]))+(Math.Max(a,b)-2)*.012:
            (a+b)/40d+(a==b?.24:0)+(s.Cards[0]/13==s.Cards[1]/13?.06:0)+(Math.Abs(a-b)<=2?.05:0);
        // Distinct aggression/tightness profiles. Only own cards, board and
        // public contributions are used, never a peek at the remaining deck.
        double aggression=new[]{.14,-.12,.25,.02,-.04,.09}[((i-1)%6)];
        double noise=(random.NextDouble()-.5)*(.55-.10*t.Difficulty);
        strength=Math.Clamp(strength+aggression+noise,0,1.3);
        double odds=call/(double)Math.Max(1,pot+call);
        if(call>0&&strength<.20+odds*.9){Apply(t,i,"fold",0);return;}
        if(CanRaise(t,i)&&strength>.65+random.NextDouble()*.35)
        {
            int max=s.Stack+s.StreetBet,raise=Math.Min(max,Math.Max(MinimumRaiseTo(t),t.CurrentBet+Math.Max(t.BigBlind,pot/2)));
            if(raise>t.CurrentBet){Apply(t,i,"raise",raise);return;}
        }
        Apply(t,i,"call",0);
    }
    private static void Advance(PokerTable t,int after,Random random)
    {
        for(int guard=0;guard<2000;guard++)
        {
            int live=t.Seats.Count(Live);
            if(live<=1){Finish(t,false);return;}
            int next=Find(t,after,s=>Pending(t,s));
            if(next>=0)
            {
                t.Actor=next;if(next==0)return;
                Ai(t,next,random);after=next;continue;
            }
            if(t.Street==3){Finish(t,true);return;}
            t.Street++;Trace(t,-1,"street");t.Cursor++; // burn card
            int draw=t.Street==1?3:1;
            for(int i=0;i<draw;i++)t.Board=[..t.Board,t.Deck[t.Cursor++]];
            t.CurrentBet=0;t.LastRaise=t.BigBlind;
            for(int i=0;i<t.Seats.Length;i++)t.Seats[i]=t.Seats[i] with {StreetBet=0,ActedAt=-1,Action=Live(t.Seats[i])?"":t.Seats[i].Action};
            after=t.Dealer;
        }
        throw new InvalidOperationException("Poker action limit reached.");
    }
    public static int[] Distribute(int[] contribution,bool[] eligible,long[] ranks,int dealer)
    {
        if(contribution.Length!=eligible.Length||contribution.Length!=ranks.Length||contribution.Any(x=>x<0))throw new ArgumentException("Invalid pots.");
        int[] payout=new int[contribution.Length];int prior=0;
        foreach(int level in contribution.Where(x=>x>0).Distinct().Order())
        {
            int[] contributors=Enumerable.Range(0,contribution.Length).Where(i=>contribution[i]>=level).ToArray();
            int amount=checked((level-prior)*contributors.Length);
            int[] contenders=contributors.Where(i=>eligible[i]).ToArray();
            if(contributors.Length==1||contenders.Length==0)
            {foreach(int i in contributors)payout[i]+=level-prior;}
            else
            {
                long best=contenders.Max(i=>ranks[i]);int[] winners=contenders.Where(i=>ranks[i]==best)
                    .OrderBy(i=>(i-dealer-1+contribution.Length)%contribution.Length).ToArray();
                for(int j=0;j<winners.Length;j++)payout[winners[j]]+=amount/winners.Length+(j<amount%winners.Length?1:0);
            }
            prior=level;
        }
        return payout;
    }
    private static void Finish(PokerTable t,bool showdown)
    {
        bool[] eligible=t.Seats.Select(Live).ToArray();
        long[] ranks=t.Seats.Select(s=>showdown&&Live(s)?PokerHandRank.Evaluate([..s.Cards,..t.Board]):0).ToArray();
        int[] contribution=t.Seats.Select(s=>s.Contribution).ToArray();
        int[] awards=Distribute(contribution,eligible,ranks,t.Dealer);
        // Distinguish contested awards from refunds of uncalled excess.
        t.HeroWonPot=eligible[0]&&awards[0]>0&&contribution.Where(c=>c>0).Distinct().Any(level=>
            contribution[0]>=level&&contribution.Count(c=>c>=level)>1&&
            Enumerable.Range(0,contribution.Length).Where(i=>eligible[i]&&contribution[i]>=level).All(i=>ranks[i]<=ranks[0]));
        Trace(t,-1,showdown?"showdown":"finish",contribution.Sum());
        for(int i=0;i<awards.Length;i++)if(awards[i]>0)Trace(t,i,"payout",awards[i]);
        t.HeroContributionAtFinish=contribution[0];
        t.Pot=contribution.Sum();t.Showdown=showdown;t.Complete=true;t.Actor=-1;
        for(int i=0;i<t.Seats.Length;i++)t.Seats[i]=t.Seats[i] with {Stack=t.Seats[i].Stack+awards[i],Award=awards[i],StreetBet=0,Contribution=0};
        if(t.Mode!="cash")
        {int alive=t.Seats.Count(s=>s.Stack>0);if(t.Seats[0].Stack==0)t.Placement=alive+1;else if(alive==1)t.Placement=1;}
    }
    public static decimal Cashout(PokerTable t)
    {
        if(!t.Complete||(t.Mode!="cash"&&t.Placement==0))throw new ArgumentException("Table is still in progress.");
        if(t.Mode=="cash")return t.Seats[0].Stack;
        int[] shares=t.Seats.Length==2?[100]:t.Seats.Length==6?[65,35]:[50,30,20];
        return t.Placement<=shares.Length?t.BuyIn*t.Seats.Length*shares[t.Placement-1]/100m:0m;
    }
    public static PokerProgress Record(PokerProgress state,PokerTable t)
    {
        if(!t.Complete)return state with {Table=t};
        if(state.Table is {Complete:true} prior&&prior.Id==t.Id&&prior.Hand==t.Hand)return state with {Table=t};
        bool win=t.Seats[0].Award>0&&!t.Seats[0].Folded;
        bool showdownWin=t.HeroWonPot&&t.Showdown&&t.Board.Length==5&&t.Seats[0].Cards.Length==2;
        int mask=state.WinningRankMask;
        if(showdownWin)mask|=1<<PokerHandRank.Category(PokerHandRank.Evaluate([..t.Seats[0].Cards,..t.Board]));
        return state with {Table=t,Hands=state.Hands+1,Wins=state.Wins+(win?1:0),BestPot=Math.Max(state.BestPot,t.Seats[0].Award),
            ShowdownWins=state.ShowdownWins+(showdownWin?1:0),CashWins=state.CashWins+(t.HeroWonPot&&t.Mode=="cash"?1:0),
            TournamentHandWins=state.TournamentHandWins+(t.HeroWonPot&&t.Mode!="cash"?1:0),ExpertWins=state.ExpertWins+(t.HeroWonPot&&t.Difficulty==3?1:0),WinningRankMask=mask};
    }
    public static ExpandedChallengeProgress ChallengeFacts(ExpandedChallengeProgress p,PokerProgress state)
    {
        if(!Valid(state))return p;
        return p with {
            PokerHands=Math.Max(p.PokerHands,state.Hands),PokerWins=Math.Max(p.PokerWins,state.Wins),
            PokerTournaments=Math.Max(p.PokerTournaments,state.Tournaments),PokerTournamentWins=Math.Max(p.PokerTournamentWins,state.TournamentWins),
            PokerBestPot=Math.Max(p.PokerBestPot,state.BestPot),PokerShowdownWins=Math.Max(p.PokerShowdownWins,state.ShowdownWins),
            PokerCashWins=Math.Max(p.PokerCashWins,state.CashWins),PokerTournamentHandWins=Math.Max(p.PokerTournamentHandWins,state.TournamentHandWins),
            PokerExpertWins=Math.Max(p.PokerExpertWins,state.ExpertWins),PokerWinningRankMask=(p.PokerWinningRankMask|state.WinningRankMask)&511
        };
    }
}
