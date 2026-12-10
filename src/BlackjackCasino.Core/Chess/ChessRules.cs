using System.Globalization;

namespace BlackjackCasino.Core.Chess;

public sealed record ChessMove(int From, int To, char Promotion = '\0', string Flag = "")
{
    public string Uci => ChessRules.Square(From) + ChessRules.Square(To) + (Promotion == '\0' ? "" : Promotion.ToString());
}
public sealed record ChessPosition(string Board, bool White, int Castling, int EnPassant, int Halfmove, int Fullmove);
public sealed record ChessPly(string Uci, string San, char Captured, bool Check, bool Castle, bool Promotion);
public sealed record ChessResult(string Kind, string Reason)
{
    public bool Finished => Kind != "playing";
}
public static class ChessRules
{
    public const string InitialFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    private static readonly int[] Knight = [-33,-31,-18,-14,14,18,31,33];
    private static readonly int[] Bishop = [-17,-15,15,17];
    private static readonly int[] Rook = [-16,-1,1,16];
    private static readonly int[] King = [-17,-16,-15,-1,1,15,16,17];
    private static bool On(int i) => i >= 0 && i < 128 && (i & 0x88) == 0;
    private static int Side(char p) => p == '.' ? 0 : char.IsUpper(p) ? 1 : -1;
    private static int Color(ChessPosition s) => s.White ? 1 : -1;
    public static string Square(int i) => On(i) ? $"{(char)('a'+(i&7))}{8-(i>>4)}" : "";
    public static int Index(string s) => s.Length==2 && s[0] is >= 'a' and <= 'h' && s[1] is >= '1' and <= '8' ? (8-(s[1]-'0'))*16+s[0]-'a' : -1;
    public static ChessPosition Initial() => FromFen(InitialFen);
    public static ChessPosition FromFen(string fen)
    {
        string[] f=fen.Split(' ',StringSplitOptions.RemoveEmptyEntries);
        if(f.Length!=6||f[1] is not ("w" or "b")) throw new FormatException("Invalid FEN.");
        string[] rows=f[0].Split('/');
        if(rows.Length!=8) throw new FormatException("Invalid FEN ranks.");
        char[] board=new string('.',128).ToCharArray();
        for(int r=0;r<8;r++){
            int c=0;
            foreach(char p in rows[r]){
                if(p is >= '1' and <= '8') c+=p-'0';
                else {if(c>=8||!"PNBRQKpnbrqk".Contains(p))throw new FormatException("Invalid piece.");board[r*16+c++]=p;}
            }
            if(c!=8)throw new FormatException("Invalid rank.");
        }
        if(board.Count(p=>p=='K')!=1||board.Count(p=>p=='k')!=1)throw new FormatException("Missing king.");
        int castling=0;
        foreach(char p in f[2])castling|=p switch{'K'=>1,'Q'=>2,'k'=>4,'q'=>8,'-'=>0,_=>throw new FormatException("Invalid castling.")};
        int ep=f[3]=="-"?-1:Index(f[3]);
        if(f[3]!="-"&&(ep<0||f[3][1] is not ('3' or '6')))throw new FormatException("Invalid en passant.");
        if(!int.TryParse(f[4],NumberStyles.None,CultureInfo.InvariantCulture,out int half)||!int.TryParse(f[5],NumberStyles.None,CultureInfo.InvariantCulture,out int full)||full<1)throw new FormatException("Invalid counters.");
        return new(new string(board),f[1]=="w",castling,ep,half,full);
    }
    private static int[] Directions(char p)=>p switch{'n'=>Knight,'b'=>Bishop,'r'=>Rook,_=>King};
    public static bool Attacked(ChessPosition s,int target,int by)
    {
        // Inspect rays FROM the target: avoids scanning every piece for every candidate.
        foreach(int d in new[]{-1,1}){
            int f=target+16*by+d;
            if(On(f)&&s.Board[f]==(by==1?'P':'p'))return true;
        }
        foreach(int d in Knight){int f=target+d;if(On(f)&&s.Board[f]==(by==1?'N':'n'))return true;}
        foreach(int d in King){
            for(int f=target+d,dist=1;On(f);f+=d,dist++){
                char p=s.Board[f];if(p=='.')continue;
                if(Side(p)==by){
                    char k=char.ToLowerInvariant(p);
                    bool diagonal=d is -17 or -15 or 15 or 17;
                    if(k=='q'||(k=='b'&&diagonal)||(k=='r'&&!diagonal)||(k=='k'&&dist==1))return true;
                }
                break;
            }
        }
        return false;
    }
    public static bool InCheck(ChessPosition s,bool? white=null)
    {
        bool w=white??s.White;
        return Attacked(s,s.Board.IndexOf(w?'K':'k'),w?-1:1);
    }
    private static int RookBit(int i)=>i switch{119=>1,112=>2,7=>4,0=>8,_=>0};
    public static ChessPosition Apply(ChessPosition s,ChessMove m)
    {
        char[] b=s.Board.ToCharArray();char piece=b[m.From],captured=b[m.To];
        int c=s.Castling,side=Color(s);char p=char.ToLowerInvariant(piece);
        b[m.From]='.';b[m.To]=m.Promotion=='\0'?piece:s.White?char.ToUpperInvariant(m.Promotion):m.Promotion;
        if(m.Flag=="ep")b[m.To+16*side]='.';
        if(m.Flag=="castle"){
            int rf=m.To>m.From?m.From+3:m.From-4,rt=m.To>m.From?m.From+1:m.From-1;
            b[rt]=b[rf];b[rf]='.';
        }
        if(piece=='K')c&=~3;
        if(piece=='k')c&=~12;
        if(p=='r')c&=~RookBit(m.From);
        if(char.ToLowerInvariant(captured)=='r')c&=~RookBit(m.To);
        return new(new string(b),!s.White,c,p=='p'&&Math.Abs(m.To-m.From)==32?(m.To+m.From)/2:-1,
            p=='p'||captured!='.'||m.Flag=="ep"?0:s.Halfmove+1,s.Fullmove+(s.White?0:1));
    }
    public static List<ChessMove> Legal(ChessPosition s)
    {
        var result=new List<ChessMove>(48);int side=Color(s);
        for(int f=0;f<128;f++){
            if(!On(f)||Side(s.Board[f])!=side)continue;
            char p=char.ToLowerInvariant(s.Board[f]);int from=f;
            void Add(int t,string flag=""){
                if(char.ToLowerInvariant(s.Board[t])=='k')return;
                void Try(char promotion){var m=new ChessMove(from,t,promotion,flag);if(!InCheck(Apply(s,m),s.White))result.Add(m);}
                if(p=='p'&&(t>>4 is 0 or 7)){foreach(char q in "qrbn")Try(q);}else Try('\0');
            }
            if(p=='p'){
                int t=f-16*side;
                if(On(t)&&s.Board[t]=='.'){
                    Add(t);int u=t-16*side;
                    if((f>>4)==(s.White?6:1)&&s.Board[u]=='.')Add(u);
                }
                foreach(int d in new[]{-1,1}){
                    int u=t+d;if(!On(u))continue;
                    if(Side(s.Board[u])==-side)Add(u);
                    else if(u==s.EnPassant&&s.Board[u]=='.'&&s.Board[u+16*side]==(s.White?'p':'P'))Add(u,"ep");
                }
            }else{
                foreach(int d in Directions(p))
                    for(int t=f+d;On(t);t+=d){
                        if(Side(s.Board[t])==side)break;
                        Add(t);if(s.Board[t]!='.'||p is 'n' or 'k')break;
                    }
                int home=s.White?116:4,kbit=s.White?1:4,qbit=s.White?2:8;char rook=s.White?'R':'r';
                if(p=='k'&&f==home&&!InCheck(s)){
                    if((s.Castling&kbit)!=0&&s.Board[f+3]==rook&&s.Board[f+1]=='.'&&s.Board[f+2]=='.'&&!Attacked(s,f+1,-side)&&!Attacked(s,f+2,-side))Add(f+2,"castle");
                    if((s.Castling&qbit)!=0&&s.Board[f-4]==rook&&s.Board[f-1]=='.'&&s.Board[f-2]=='.'&&s.Board[f-3]=='.'&&!Attacked(s,f-1,-side)&&!Attacked(s,f-2,-side))Add(f-2,"castle");
                }
            }
        }
        return result;
    }
    public static string Key(ChessPosition s)
    {
        int ep=s.EnPassant>=0&&Legal(s).Any(m=>m.Flag=="ep")?s.EnPassant:-1;
        return s.Board+":"+(s.White?"w":"b")+":"+s.Castling+":"+ep;
    }
    public static bool DeadMaterial(ChessPosition s)
    {
        var pieces=Enumerable.Range(0,128).Where(i=>On(i)&&s.Board[i]!='.'&&char.ToLowerInvariant(s.Board[i])!='k').ToArray();
        return pieces.Length==0||(pieces.Length==1&&char.ToLowerInvariant(s.Board[pieces[0]]) is 'b' or 'n')||
            (pieces.All(i=>char.ToLowerInvariant(s.Board[i])=='b')&&pieces.Select(i=>((i>>4)+(i&7))%2).Distinct().Count()==1);
    }
    public static ChessResult Status(ChessPosition s,IReadOnlyList<string> keys)
    {
        if(Legal(s).Count==0)return InCheck(s)?new(s.White?"loss":"win","checkmate"):new("draw","stalemate");
        if(DeadMaterial(s))return new("draw","material");
        if(s.Halfmove>=150)return new("draw","75-move");
        if(keys.Count(k=>k==Key(s))>=5)return new("draw","fivefold");
        return new("playing","");
    }
    public static string Claim(ChessPosition s,IReadOnlyList<string> keys)
        =>s.Halfmove>=100?"50-move":keys.Count(k=>k==Key(s))>=3?"threefold":"";
    public static ChessPly Describe(ChessPosition s,ChessMove m)
    {
        char p=char.ToUpperInvariant(s.Board[m.From]);
        char capture=m.Flag=="ep"?(s.White?'p':'P'):s.Board[m.To];
        string san="";
        if(m.Flag=="castle")san=m.To>m.From?"O-O":"O-O-O";
        else{
            if(p!='P'){
                san=p.ToString();
                var others=Legal(s).Where(x=>x.From!=m.From&&x.To==m.To&&s.Board[x.From]==s.Board[m.From]).ToArray();
                if(others.Length>0)san+=!others.Any(x=>(x.From&7)==(m.From&7))?Square(m.From)[..1]:!others.Any(x=>(x.From>>4)==(m.From>>4))?Square(m.From)[1..]:Square(m.From);
            }else if(capture!='.')san=Square(m.From)[..1];
            san+=(capture!='.'?"x":"")+Square(m.To)+(m.Promotion=='\0'?"":"="+char.ToUpperInvariant(m.Promotion));
        }
        ChessPosition next=Apply(s,m);bool check=InCheck(next);
        if(check)san+=Legal(next).Count==0?"#":"+";
        return new(m.Uci,san,capture,check,m.Flag=="castle",m.Promotion!='\0');
    }
    public static long Perft(ChessPosition s,int depth)=>depth==0?1:Legal(s).Sum(m=>Perft(Apply(s,m),depth-1));
}
