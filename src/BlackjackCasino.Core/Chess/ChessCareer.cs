namespace BlackjackCasino.Core.Chess;

public sealed class ChessGame
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Difficulty { get; set; } = "normal";
    public ChessPosition Position { get; set; } = ChessRules.Initial();
    public List<string> Keys { get; set; } = [ChessRules.Key(ChessRules.Initial())];
    public List<ChessPly> Moves { get; set; } = [];
    public ChessResult Result { get; set; } = new("playing","");
    public bool Play(string uci)
    {
        if(Result.Finished||Moves.Count>=16000)return false;
        var move=ChessRules.Legal(Position).FirstOrDefault(m=>m.Uci==uci);
        if(move is null)return false;
        Moves.Add(ChessRules.Describe(Position,move));
        Position=ChessRules.Apply(Position,move);
        Keys.Add(ChessRules.Key(Position));Result=ChessRules.Status(Position,Keys);
        return true;
    }
    public bool ClaimDraw(string? intended=null, bool allowBlack=false)
    {
        if(Result.Finished||(!allowBlack&&!Position.White))return false;
        var reason=ChessRules.Claim(Position,Keys);
        if(reason==""&&intended is not null){
            var move=ChessRules.Legal(Position).FirstOrDefault(m=>m.Uci==intended);
            if(move is not null){
                var after=ChessRules.Apply(Position,move);
                reason=ChessRules.Claim(after,[..Keys,ChessRules.Key(after)]);
            }
        }
        if(reason=="")return false;
        Result=new("draw",reason);return true;
    }
    public bool Resign()
    {
        if(Result.Finished)return false;
        Result=new("loss","resigned");return true;
    }
    public bool Valid()
    {
        if(Id==Guid.Empty||!ChessAi.Difficulties.Contains(Difficulty)||Position is null||Keys is null||Moves is null||Result is null||
            Moves.Count>16000||Keys.Count!=Moves.Count+1||Position.Board is null||Position.Board.Length!=128)return false;
        // Full replay is deliberately reserved for loading a career, never every UI frame.
        var replay=new ChessGame{Id=Id,Difficulty=Difficulty};
        foreach(var move in Moves){
            if(move is null||!replay.Play(move.Uci)||replay.Moves[^1]!=move)return false;
        }
        if(replay.Position!=Position||!replay.Keys.SequenceEqual(Keys))return false;
        if(replay.Result==Result)return true;
        if(replay.Result.Finished)return false;
        if(Result.Kind=="loss"&&Result.Reason=="resigned")return true;
        if(Result.Kind!="draw"||Result.Reason is not ("50-move" or "threefold"))return false;
        if(ChessRules.Claim(Position,Keys)==Result.Reason)return true;
        return Position.White&&ChessRules.Legal(Position).Any(m=>{
            var next=ChessRules.Apply(Position,m);
            return ChessRules.Claim(next,[..Keys,ChessRules.Key(next)])==Result.Reason;
        });
    }
}
public sealed class ChessCareer
{
    public ChessGame? Active {get;set;}
    public int Games {get;set;}
    public int Completed {get;set;}
    public int Wins {get;set;}
    public int Losses {get;set;}
    public int Draws {get;set;}
    public int EasyWins {get;set;}
    public int NormalWins {get;set;}
    public int HardWins {get;set;}
    public int ExpertWins {get;set;}
    public int Checks {get;set;}
    public int Captures {get;set;}
    public int Castles {get;set;}
    public int Promotions {get;set;}
    public int BestStreak {get;set;}
    public int Streak {get;set;}
    public int Moves {get;set;}
    public int ShortWins {get;set;}
    public int MateWins {get;set;}
    public HashSet<Guid> Recorded {get;set;}=[];
    public bool Record()
    {
        var game=Active;
        if(game is null||!game.Result.Finished||!Recorded.Add(game.Id))return false;
        Games++;
        if(game.Result.Kind=="win"){
            Wins++;Streak++;BestStreak=Math.Max(BestStreak,Streak);
            switch(game.Difficulty){case "easy":EasyWins++;break;case "normal":NormalWins++;break;case "hard":HardWins++;break;case "expert":ExpertWins++;break;}
            if(game.Result.Reason=="checkmate")MateWins++;
            if(game.Moves.Count<=60)ShortWins++;
        }else{Streak=0;if(game.Result.Kind=="draw")Draws++;else Losses++;}
        // Resignation cannot farm action milestones.
        if(game.Result.Reason!="resigned"){
            Completed++;
            var human=game.Moves.Where((_,i)=>i%2==0).ToArray();
            Moves+=human.Length;Checks+=human.Count(m=>m.Check);Captures+=human.Count(m=>m.Captured!='.');
            Castles+=human.Count(m=>m.Castle);Promotions+=human.Count(m=>m.Promotion);
        }
        return true;
    }
}
