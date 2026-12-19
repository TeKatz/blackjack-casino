using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Chess;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

/// <summary>Revision-scoped native commands and atomic profile/MP commits.</summary>
internal sealed class NativeChessSession
{
    private readonly NativeCasinoRuntime owner;
    private readonly string session=Guid.NewGuid().ToString("D");
    private readonly Dictionary<string,ChessReply> receipts=new(StringComparer.Ordinal);
    private long revision;
    private bool playing;
    internal sealed record ChessReply(string RequestId,bool Success,string Message,long Revision);
    internal NativeChessSession(NativeCasinoRuntime owner)
    {
        this.owner=owner;
        if(owner.Profile.Chess.Active is { } saved&&!saved.Valid())
            throw new InvalidDataException("Saved chess match is invalid; refusing to overwrite it.");
    }
    private bool Duel => owner.Pair?.Mode == "chess-vs";
    internal object Snapshot()
    {
        var career=owner.Profile.Chess;var g=career.Active;
        var p=g?.Position;
        List<ChessMove> legal=playing&&g is {Result.Finished:false}&&p is not null&&(Duel||p.White)?ChessRules.Legal(p):[];
        string claim=playing&&g is {Result.Finished:false}&&p is not null&&(Duel||p.White)?ChessRules.Claim(p,g.Keys):"";
        var claimMoves=g is not null&&p is not null&&claim==""?legal.Where(m=>{
            var next=ChessRules.Apply(p,m);
            return ChessRules.Claim(next,[..g.Keys,ChessRules.Key(next)])!="";
        }).Select(m=>m.Uci).ToArray():[];
        return new {
            Duel,Session=session,Revision=revision,Screen=playing?"game":"menu",
            HasSaved=g is {Result.Finished:false},Difficulty=g?.Difficulty??"normal",
            PieceVariant=owner.Profile.EquippedChessPieceSetId,BoardVariant=owner.Profile.EquippedChessBoardId,
            Board=p is null?"":string.Concat(Enumerable.Range(0,64).Select(i=>p.Board[(i/8)*16+i%8])),
            White=p?.White??true,Check=p is not null&&ChessRules.InCheck(p),
            King=p is null?"":ChessRules.Square(p.Board.IndexOf(p.White?'K':'k')),
            Result=g?.Result.Kind??"playing",Reason=g?.Result.Reason??"",
            Moves=g?.Moves.Select(m=>new{m.Uci,m.San,Captured=m.Captured.ToString()}).ToArray()??[],
            Legal=legal.Select(m=>m.Uci).ToArray(),Claim=claim,ClaimMoves=claimMoves,
            career.Games,career.Wins,career.Losses,career.Draws,career.BestStreak,
            Mastery=owner.Profile.LoungeMastery.GamePoints.GetValueOrDefault("chess"),
        };
    }
    internal NativeLoungeReply? Execute(string payload,out bool exit)
    {
        exit=false;
        if(payload.Length>2048)return null;
        try{
            using var doc=JsonDocument.Parse(payload);var r=doc.RootElement;
            if(r.ValueKind!=JsonValueKind.Object)return null;
            string? Str(string name)=>r.TryGetProperty(name,out var e)&&e.ValueKind==JsonValueKind.String?e.GetString():null;
            if(Str("type")!="lounge.chess.command"||!r.TryGetProperty("version",out var ver)||ver.ValueKind!=JsonValueKind.Number||!ver.TryGetInt32(out int v)||v!=1||
                !r.TryGetProperty("expectedRevision",out var rev)||rev.ValueKind!=JsonValueKind.Number||!rev.TryGetInt64(out long expected)||expected<0)return null;
            string? id=Str("requestId"),action=Str("action"),uci=Str("uci"),difficulty=Str("difficulty");
            if(!Guid.TryParseExact(id,"D",out _)||Str("session")!=session)return null;
            if(receipts.TryGetValue(id!,out var old))return new("lounge.chess.result",old);
            NativeLoungeReply Reply(bool success,string message){
                if(success)revision++;
                var reply=new ChessReply(id!,success,message,revision);
                if(receipts.Count>=4096)receipts.Remove(receipts.Keys.First());
                receipts[id!]=reply;return new("lounge.chess.result",reply);
            }
            if(expected!=revision)return Reply(false,"stale");
            if(action=="chess.exit"){exit=true;return Reply(true,"");}
            if(action=="chess.menu"){playing=false;return Reply(true,"");}
            if(action=="chess.resume"){
                if(owner.Profile.Chess.Active is not {Result.Finished:false})return Reply(false,"no-save");
                playing=true;return Reply(true,"");
            }
            var career=ManorPersistence.Clone(owner.Profile.Chess);
            if(action=="chess.new"){
                if(difficulty is null||!ChessAi.Difficulties.Contains(difficulty))return Reply(false,"difficulty");
                if(career.Active is {Result.Finished:false} running){running.Resign();career.Record();}
                career.Active=new(){Difficulty=difficulty!};
            }else{
                var g=career.Active;
                if(!playing||g is null||g.Result.Finished)return Reply(false,"no-game");
                bool ok=false;
                switch(action){
                    case "chess.move":ok=(Duel||g.Position.White)&&uci is {Length:4 or 5}&&g.Play(uci);break;
                    case "chess.ai":
                        if(!Duel&&!g.Position.White){
                            var claim=ChessRules.Claim(g.Position,g.Keys);
                            if(claim!=""){g.Result=new("draw",claim);ok=true;}
                            else if(ChessAi.Choose(g.Position,g.Difficulty,g.Id.GetHashCode()^g.Moves.Count) is { } m)ok=g.Play(m.Uci);
                        }
                        break;
                    case "chess.claim":ok=g.ClaimDraw(uci, Duel);break;
                    case "chess.resign":ok=g.Resign();if(ok&&Duel&&!g.Position.White)g.Result=new("win","resigned");break;
                }
                if(!ok)return Reply(false,"illegal");
                career.Record();
            }
            var candidate=ManorPersistence.Clone(owner.Profile);
            candidate.Chess=career;
            candidate.LoungeMastery=LoungeMastery.Reconcile(candidate.LoungeMastery,
                new MasterySources(candidate,owner.Preferences.Memory.CompletedGames,owner.Preferences.WordSearch.CompletedGames,owner.Preferences.LoungePuzzles));
            owner.CommitLobbyAggregate(owner.Preferences with {Bankroll=owner.Bankroll},candidate);
            if(owner.Pair is { } pair){
                if(action=="chess.new")pair.Reset();
                if(action=="chess.move")pair.Pass();
                if(career.Active is {Result.Finished:true} ended)
                    pair.Result=ended.Result.Kind switch {"win"=>Duel?"first":"won","loss"=>Duel?"second":"lost",_=>"draw"};
            }
            playing=true;return Reply(true,"");
        }catch(JsonException){return null;}
    }
}
