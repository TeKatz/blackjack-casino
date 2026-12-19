using System.Text.Json;
using BlackjackCasino.Core.Poker;
using BlackjackCasino.Core;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    internal object PokerSnapshot(string message="")
    {
        PokerProgress state=Preferences.Poker;
        bool valid=Holdem.Valid(state);
        PokerTable? t=valid?state.Table:null;
        return new {Language=Preferences.Language==UiLanguagePreference.German?"de":"en",Motion=Preferences.AnimationsEnabled,Valid=valid,Message=message,Revision=valid?state.Revision:0,Bankroll,
            Hands=valid?state.Hands:0,Wins=valid?state.Wins:0,Tournaments=valid?state.Tournaments:0,
            TournamentWins=valid?state.TournamentWins:0,Net=valid?state.Net:0,BestPot=valid?state.BestPot:0,
            Table=t is null?null:new {
                t.Id,t.Mode,t.Difficulty,t.BuyIn,t.Hand,t.Dealer,t.BigBlind,t.Street,t.Board,t.Complete,t.Showdown,t.Placement,t.Events,t.CurrentBet,t.HeroWonPot,t.HeroContributionAtFinish,
                Pot=t.Complete?t.Pot:t.Seats.Sum(s=>s.Contribution),
                ToCall=t.Complete?0:Holdem.ToCall(t,0),MinRaise=Holdem.MinimumRaiseTo(t),
                MaxRaise=t.Seats[0].StreetBet+t.Seats[0].Stack,CanRaise=!t.Complete&&Holdem.CanRaise(t,0),
                CanNext=t.Complete&&t.Placement==0&&t.Seats[0].Stack>0,
                CanCashout=t.Complete&&(t.Mode=="cash"||t.Placement>0),
                Cashout=t.Complete&&(t.Mode=="cash"||t.Placement>0)?Holdem.Cashout(t):0,
                Seats=t.Seats.Select((s,i)=>new {s.Stack,s.StreetBet,s.Contribution,s.Folded,s.Action,s.Award,
                    Cards=i==0||(t.Showdown&&!s.Folded)?s.Cards:Array.Empty<int>(),HasCards=s.Cards.Length==2,
                    RankCategory=(i==0||t.Showdown&&!s.Folded)&&s.Cards.Length==2&&t.Board.Length>=3?PokerHandRank.Category(PokerHandRank.Evaluate([..s.Cards,..t.Board])):-1}).ToArray()
            }};
    }
    internal object ApplyPoker(JsonElement root)
    {
        object Reject(string message)=>PokerSnapshot(message);
        if(disposed||HandInProgress||ManorRequiresRestart||rouletteRequiresRestart||loungeRequiresRestart||scratchcardRequiresRestart)
            return Reject("Casino save recovery requires restart.");
        PokerProgress state=Preferences.Poker;
        if(!Holdem.Valid(state))return Reject("Poker save requires recovery.");
        if(!root.TryGetProperty("version",out var version)||version.ValueKind!=JsonValueKind.Number||!version.TryGetInt32(out int v)||v!=1||
           !root.TryGetProperty("revision",out var rev)||rev.ValueKind!=JsonValueKind.Number||!rev.TryGetInt64(out long revision)||revision!=state.Revision||
           !root.TryGetProperty("requestId",out var request)||request.ValueKind!=JsonValueKind.String||!Guid.TryParse(request.GetString(),out Guid id)||id==Guid.Empty||
           !root.TryGetProperty("action",out var action)||action.ValueKind!=JsonValueKind.String)return Reject("Table changed. Refreshing.");
        int Number(string name)=>root.TryGetProperty(name,out var x)&&x.ValueKind==JsonValueKind.Number&&x.TryGetInt32(out int n)?n:-1;
        string? StringValue(string name)=>root.TryGetProperty(name,out var x)&&x.ValueKind==JsonValueKind.String?x.GetString():null;
        decimal balance=Bankroll;
        PokerProgress candidate=state;
        try
        {
            switch(action.GetString())
            {
                case "start" when state.Table is null:
                    int buyIn=Number("buyIn");
                    if(!Holdem.BuyIns.Contains(buyIn)||buyIn>balance)return Reject("Select an affordable buy-in.");
                    PokerTable started=Holdem.Start(StringValue("mode")??"",Number("seats"),buyIn,Number("difficulty"),Random.Shared);
                    balance-=buyIn;candidate=Holdem.Record(state with {Net=state.Net-buyIn},started);break;
                case "next" when state.Table is { } next:
                    candidate=Holdem.Record(state,Holdem.Next(next,Random.Shared));break;
                case "fold" or "call" or "raise" when state.Table is { } hand:
                    candidate=Holdem.Record(state,Holdem.Act(hand,action.GetString()!,Number("amount"),Random.Shared));break;
                case "cashout" when state.Table is { } done:
                    decimal amount=Holdem.Cashout(done);balance=checked(balance+amount);
                    candidate=state with {Table=null,Net=state.Net+amount,
                        Tournaments=state.Tournaments+(done.Mode=="cash"?0:1),
                        TournamentWins=state.TournamentWins+(done.Mode!="cash"&&done.Placement==1?1:0)};break;
                default:return Reject("Action unavailable.");
            }
        }
        catch(ArgumentException ex){return Reject(ex.Message);}
        catch(OverflowException){return Reject("Table limit reached.");}
        candidate=candidate with {Revision=state.Revision+1};
        if(!Holdem.Valid(candidate))return Reject("Table validation failed.");
        try {CommitLobbyAggregate(Preferences with {Poker=candidate,Bankroll=balance},Profile);}
        catch(Exception ex) when(ex is IOException or UnauthorizedAccessException or InvalidDataException or InvalidOperationException)
        {return Reject("Poker save interrupted. Restart before continuing.");}
        if (Pair != null)
        {
            if (action.GetString() is "start" or "cashout") Pair.Reset();
            if (action.GetString() is "fold" or "call" or "raise") Pair.Pass();
        }
        return PokerSnapshot();
    }
}
