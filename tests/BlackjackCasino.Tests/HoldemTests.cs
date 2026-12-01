using System.Text.Json;
using BlackjackCasino.Core.Poker;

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
        Assert.True(PokerHandRank.Evaluate([12,25,11,23,30])>PokerHandRank.Evaluate([12,25,10,23,30]));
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
    public void TournamentCannotCashOutWhileInProgress()
    {
        var t=Holdem.Start("sitgo",6,100,1,new Random(42));
        Assert.Throws<ArgumentException>(()=>Holdem.Cashout(t));
        t.Complete=true;t.Placement=2;
        Assert.Equal(210m,Holdem.Cashout(t));
    }
}
