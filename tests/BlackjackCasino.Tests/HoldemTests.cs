using System.Text.Json;
using BlackjackCasino.Core.Poker;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;

namespace BlackjackCasino.Tests;

public sealed class HoldemTests
{
    [Fact]
    public void RanksStraightFlushWheelAndKickersCorrectly()
    {
        long royal=PokerHandRank.Evaluate([8,9,10,11,12,25,38]);
        long wheel=PokerHandRank.Evaluate([12,0,1,2,3,14,30]);
        long quads=PokerHandRank.Evaluate([12,25,38,51,3,18,29]);
        Assert.Equal(8,PokerHandRank.Category(royal));Assert.Equal(8,PokerHandRank.Category(wheel));
        Assert.True(royal>wheel);Assert.True(wheel>quads);
        Assert.True(PokerHandRank.Evaluate([12,25,11,23,30])>PokerHandRank.Evaluate([12,25,10,22,30]));
    }
    [Fact]
    public void SidePotsAndUncalledExcessConserveEveryChip()
    {
        int[] awards=Holdem.Distribute([100,300,500],[true,true,true],[100,90,80],0);
        Assert.Equal(new[]{300,400,200},awards);
        Assert.Equal(new[]{2,3,0},Holdem.Distribute([2,2,1],[true,true,false],[50,50,0],0));
        Assert.Equal(900,awards.Sum());
    }
    [Fact]
    public void CashTableRoundTripAndFoldOrCallConserveChips()
    {
        foreach(int seats in new[]{2,6,9})
        {
            var random=new Random(31);
            PokerTable t=Holdem.Start("cash",seats,500,2,random);
            var p=JsonSerializer.Deserialize<PokerProgress>(JsonSerializer.Serialize(new PokerProgress{Table=t}))!;
            Assert.True(Holdem.Valid(p));int loops=0;
            while(!t.Complete&&loops++<30)t=Holdem.Act(t,"call",0,random);
            Assert.True(t.Complete);Assert.Equal(seats*500,t.Seats.Sum(s=>s.Stack));
            Assert.Equal((decimal)t.Seats[0].Stack,Holdem.Cashout(t));Assert.True(Holdem.Valid(new(){Table=t}));
        }
    }
    [Fact]
    public void SettledHandPreservesRealStakeAndNetAcrossSaveAndNextHand()
    {
        foreach(int seats in new[]{2,6,9})
        {
            var random=new Random(31);
            var t=Holdem.Start("cash",seats,500,2,random);
            while(!t.Complete)t=Holdem.Act(t,"call",0,random);
            Assert.NotNull(t.HeroContributionAtFinish);
            Assert.Equal(t.Seats[0].Stack-500,t.Seats[0].Award-t.HeroContributionAtFinish!.Value);
            Assert.Equal(0,t.Seats[0].Contribution);
            var restored=JsonSerializer.Deserialize<PokerProgress>(JsonSerializer.Serialize(new PokerProgress{Table=t}))!;
            Assert.True(Holdem.Valid(restored));
            Assert.Equal(t.HeroContributionAtFinish,restored.Table!.HeroContributionAtFinish);
            if(t.Seats[0].Stack>0)
            {
                var next=Holdem.Next(t,random);
                if(!next.Complete)Assert.Null(next.HeroContributionAtFinish);
            }
            var legacy=t.Copy();legacy.HeroContributionAtFinish=null;
            Assert.True(Holdem.Valid(new(){Table=legacy}));
        }
    }

    [Fact]
    public void TournamentCannotCashOutWhileInProgress()
    {
        var t=Holdem.Start("sitgo",6,100,1,new Random(42));
        Assert.Throws<ArgumentException>(()=>Holdem.Cashout(t));
        t.Complete=true;t.Placement=2;
        Assert.Equal(210m,Holdem.Cashout(t));
    }
    [Fact]
    public void PokerCareerFactsRetainLegacyTotalsAndDoNotRepeatCompletedHands()
    {
        var old=new PokerProgress{Hands=25,Wins=10,Tournaments=5,TournamentWins=1,BestPot=500};
        var facts=Holdem.ChallengeFacts(new(),old);
        Assert.Equal(25L,facts.PokerHands);
        Assert.Equal(10L,facts.PokerWins);
        Assert.Equal(0L,facts.PokerShowdownWins);
        var random=new Random(31);
        var t=Holdem.Start("cash",2,100,3,random);
        while(!t.Complete)t=Holdem.Act(t,"call",0,random);
        var recorded=Holdem.Record(old,t);
        Assert.Equal(26L,recorded.Hands);
        Assert.Equal(recorded,Holdem.Record(recorded,t));
        Assert.InRange(t.Events.Length,1,64);
        Assert.Contains(t.Events,e=>e.Action=="finish"||e.Action=="showdown");
        var profile=new PlayerProfileState{ExpandedChallenges=Holdem.ChallengeFacts(facts,recorded)};
        var challenges=ChallengeRegistry.All.Where(c=>c.Category==ChallengeCategory.Poker).ToArray();
        Assert.Equal(50,challenges.Length);
        Assert.True(ChallengeRegistry.Complete(profile,ChallengeRegistry.TryGet("poker-hands-25")!));
        var service=new ProgressionService(profile);
        Assert.True(service.ClaimChallenge("poker-hands-1").Success);
        Assert.False(service.ClaimChallenge("poker-hands-1").Success);
        Assert.Equal(profile.ExpandedChallenges,Holdem.ChallengeFacts(profile.ExpandedChallenges,recorded));
    }
}
