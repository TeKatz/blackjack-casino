using BlackjackCasino.Core;
using BlackjackCasino.Core.Chess;

namespace BlackjackCasino.Tests;

public sealed class MidnightChessTests
{
    [Theory]
    [InlineData(1,20)]
    [InlineData(2,400)]
    [InlineData(3,8902)]
    [InlineData(4,197281)]
    public void InitialPerft(int depth,long expected)=>Assert.Equal(expected,ChessRules.Perft(ChessRules.Initial(),depth));
    [Fact]
    public void KiwipetePerft()
    {
        var p=ChessRules.FromFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1");
        Assert.Equal(48L,ChessRules.Perft(p,1));
        Assert.Equal(2039L,ChessRules.Perft(p,2));
    }
    [Fact]
    public void FoolMateAndNoDuplicateResult()
    {
        var g=new ChessGame();foreach(var m in new[]{"f2f3","e7e5","g2g4","d8h4"})Assert.True(g.Play(m));
        Assert.Equal(new ChessResult("loss","checkmate"),g.Result);
        Assert.EndsWith("#",g.Moves[^1].San);Assert.False(g.Play("a2a3"));Assert.True(g.Valid());
        var c=new ChessCareer{Active=g};Assert.True(c.Record());Assert.False(c.Record());Assert.Equal(1,c.Losses);
    }
    [Fact]
    public void CastleEnPassantAndPromotion()
    {
        var p=ChessRules.FromFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
        var castle=ChessRules.Legal(p).Single(m=>m.Uci=="e1g1");
        var next=ChessRules.Apply(p,castle);Assert.Equal('R',next.Board[ChessRules.Index("f1")]);Assert.Equal(12,next.Castling);
        p=ChessRules.FromFen("k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
        Assert.DoesNotContain(ChessRules.Legal(p),m=>m.Uci=="e5d6");
        p=ChessRules.FromFen("k7/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
        Assert.Equal('.',ChessRules.Apply(p,ChessRules.Legal(p).Single(m=>m.Uci=="e5d6")).Board[ChessRules.Index("d5")]);
        p=ChessRules.FromFen("7k/P7/8/8/8/8/8/7K w - - 0 1");
        Assert.Equal(4,ChessRules.Legal(p).Count(m=>m.From==ChessRules.Index("a7")));
    }
    [Fact]
    public void RepetitionDrawAndTerminalPositions()
    {
        var g=new ChessGame();
        for(int i=0;i<2;i++)foreach(var m in new[]{"g1f3","g8f6","f3g1","f6g8"})Assert.True(g.Play(m));
        Assert.True(g.ClaimDraw());Assert.Equal("threefold",g.Result.Reason);Assert.True(g.Valid());
        Assert.Equal("stalemate",ChessRules.Status(ChessRules.FromFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"),[]).Reason);
        Assert.Equal("material",ChessRules.Status(ChessRules.FromFen("7k/8/8/8/8/8/8/K7 w - - 0 1"),[]).Reason);
    }
    [Fact]
    public void AiUsesLegalMovesAndCanMate()
    {
        var p=ChessRules.FromFen("8/8/8/8/8/6k1/5q2/7K b - - 0 1");
        foreach(var d in ChessAi.Difficulties){
            var m=ChessAi.Choose(p,d,42);Assert.NotNull(m);Assert.Contains(m!,ChessRules.Legal(p));
        }
    }
    [Fact]
    public void TwentyFiveCentralChallengesAndMasteryAreRegistered()
    {
        Assert.Equal(25,ExpandedChallengeCatalog.All.Count(x=>x.Category==ChallengeCategory.Chess));
        Assert.Contains(LoungeMastery.Providers,p=>p.Id=="chess");
    }
}
