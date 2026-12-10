namespace BlackjackCasino.Core.Jewels;

public sealed partial class JewelRun
{
    private sealed record Pattern(string Kind,int[] Cells);
    private sealed record MatchGroup(int[] Cells,string? Special);
    private static bool IsTreasure(Jewel? g)=>g?.Special=="treasure";
    private static bool IsPower(Jewel? g)=>g?.Special is "beam-h" or "beam-v" or "nova" or "crown" or "seal";
    private static bool IsBeam(string? s)=>s is "beam-h" or "beam-v";
    private static int ColorOf(Jewel? g)=>g is null||g.Special is "treasure" or "crown"?-1:g.Color;
    private static bool Direct(Jewel? a,Jewel? b)=>a is not null&&b is not null&&!IsTreasure(a)&&!IsTreasure(b)&&
        (a.Special=="crown"||b.Special=="crown"||IsPower(a)&&IsPower(b));
    private static IEnumerable<int> Neighbors(int i){
        if(i%8>0)yield return i-1;
        if(i%8<7)yield return i+1;
        if(i>=8)yield return i-8;
        if(i<56)yield return i+8;
    }
    private List<Pattern> Patterns(Jewel?[] board){
        var matches=new List<Pattern>();
        for(int axis=0;axis<2;axis++)for(int line=0;line<8;line++){
            int At(int p)=>axis==0?line*8+p:p*8+line;
            for(int p=0;p<8;){
                int first=p,color=ColorOf(board[At(p++)]);
                while(p<8&&color>=0&&ColorOf(board[At(p)])==color)p++;
                if(color>=0&&p-first>=3)matches.Add(new(axis==0?"h":"v",Enumerable.Range(first,p-first).Select(At).ToArray()));
            }
        }
        if(PowersEnabled)for(int y=0;y<7;y++)for(int x=0;x<7;x++){
            int i=y*8+x,c=ColorOf(board[i]);
            if(c>=0&&ColorOf(board[i+1])==c&&ColorOf(board[i+8])==c&&ColorOf(board[i+9])==c)
                matches.Add(new("square",[i,i+1,i+8,i+9]));
        }
        return matches;
    }
    private static List<MatchGroup> Groups(List<Pattern> patterns){
        var remaining=new List<Pattern>(patterns);var result=new List<MatchGroup>();
        while(remaining.Count>0){
            var group=new List<Pattern>{remaining[0]};remaining.RemoveAt(0);
            var cells=group[0].Cells.ToHashSet();
            bool changed;
            do{
                changed=false;
                for(int i=remaining.Count-1;i>=0;i--)if(remaining[i].Cells.Any(cells.Contains)){
                    group.Add(remaining[i]);cells.UnionWith(remaining[i].Cells);remaining.RemoveAt(i);changed=true;
                }
            }while(changed);
            var lines=group.Where(p=>p.Kind!="square").ToArray();
            string? special=null;
            if(lines.Any(p=>p.Cells.Length>=5))special="crown";
            else if(lines.Any(h=>h.Kind=="h"&&lines.Any(v=>v.Kind=="v"&&v.Cells.Intersect(h.Cells).Any())))special="nova";
            else if(lines.FirstOrDefault(p=>p.Cells.Length>=4) is { } line)special=line.Kind=="h"?"beam-h":"beam-v";
            else if(group.Any(p=>p.Kind=="square"))special="seal";
            result.Add(new(cells.Order().ToArray(),special));
        }
        return result;
    }
    private bool CanSwap(int i)=>i>=0&&i<64&&Board[i] is not null&&!IsTreasure(Board[i])&&Terrain.Chains[i]==0&&Terrain.Marble[i]==0;
    private bool HasAdvancedMatch(){
        Span<int> colors=stackalloc int[64];
        for(int i=0;i<64;i++)colors[i]=ColorOf(Board[i]);
        return JewelMatchScan.HasMatch(colors,PowersEnabled);
    }
    private bool LegalAdvanced(int a,int b){
        if(!Adjacent(a,b)||!CanSwap(a)||!CanSwap(b))return false;
        if(Direct(Board[a],Board[b]))return true;
        if(ColorOf(Board[a])==ColorOf(Board[b]))return false;
        (Board[a],Board[b])=(Board[b],Board[a]);
        bool legal=HasAdvancedMatch();
        (Board[a],Board[b])=(Board[b],Board[a]);
        return legal;
    }
    public int[]? AvailableMove(){
        if(!Advanced)return FindMove(Board);
        for(int a=0;a<64;a++){
            if(a%8<7&&LegalAdvanced(a,a+1))return [a,a+1];
            if(a<56&&LegalAdvanced(a,a+8))return [a,a+8];
        }
        return null;
    }
    private void StartAdvanced(JewelLevel spec){
        Terrain=spec.InitialTerrain();Board=new Jewel?[64];
        var mask=spec.Mask;
        foreach(int i in spec.TreasureCells){
            if(i<0||i>=64||!mask[i]||Terrain.Marble[i]!=0||Terrain.Chains[i]!=0||Board[i] is not null)
                throw new InvalidOperationException("Invalid treasure layout: "+spec.Number);
            Board[i]=new(NextId++,0,"treasure");
        }
        // Authored opening lessons guarantee a legal four, five, T and square on levels 4–7.
        (int Cell,int Color)[] lesson=Level switch{
            4=>[(24,0),(25,1),(26,1),(27,2),(28,1),(29,3),(19,1),(35,0)],
            5=>[(25,1),(26,1),(27,2),(28,1),(29,1),(19,1)],
            6=>[(25,0),(26,2),(27,3),(28,2),(29,1),(11,2),(19,2),(35,2)],
            7=>[(20,0),(27,3),(28,3),(34,0),(35,3),(36,1),(37,3),(44,0)],
            _=>[]
        };
        foreach(var (cell,color) in lesson)Board[cell]=New(color);
        if(Level==8){Board[27]=new(NextId++,1,"beam-h");Board[28]=new(NextId++,2,"nova");}
        foreach(var token in spec.OpeningPowers.Split(' ',StringSplitOptions.RemoveEmptyEntries)){
            var parts=token.Split(':');
            if(parts.Length!=3||!int.TryParse(parts[0],out int i)||i<0||i>=64||!int.TryParse(parts[1],out int color)||
                !mask[i]||!spec.Colors.Contains(color)||Board[i] is not null||Terrain.Marble[i]>0||Terrain.Chains[i]>0||
                parts[2] is not ("beam-h" or "beam-v" or "nova" or "crown" or "seal"))
                throw new InvalidOperationException("Invalid authored jewel power: "+spec.Number+" "+token);
            Board[i]=new(NextId++,color,parts[2]);
        }
        if(!FillAdvanced(mask,true))throw new InvalidOperationException("No playable initial jewel board: "+Level);
    }
    // Preserve stationary chains, relics and existing special jewels during a dead-board reshuffle.
    // Retry without retaining movable specials only for a capped cascade with pre-existing matches.
    private bool FillAdvanced(bool[] mask,bool initial=false){
        var before=(Jewel?[])Board.Clone();
        var palette=Spec.Colors;
        Jewel?[]? stable=null;
        for(int attempt=0;attempt<192;attempt++){
            Board=new Jewel?[64];
            for(int i=0;i<64;i++){
                if(!mask[i]||Terrain.Marble[i]>0)continue;
                if(IsTreasure(before[i])||initial&&before[i] is not null||(!initial&&Terrain.Chains[i]>0)||attempt<96&&IsPower(before[i]))Board[i]=before[i];
            }
            for(int i=0;i<64;i++){
                if(!mask[i]||Terrain.Marble[i]>0||Board[i] is not null)continue;
                int[] allowed=palette.Where(c=>
                    !(i%8>=2&&ColorOf(Board[i-1])==c&&ColorOf(Board[i-2])==c)&&
                    !(i>=16&&ColorOf(Board[i-8])==c&&ColorOf(Board[i-16])==c)&&
                    !(PowersEnabled&&i>=9&&i%8>0&&ColorOf(Board[i-1])==c&&ColorOf(Board[i-8])==c&&ColorOf(Board[i-9])==c)).ToArray();
                Board[i]=New(allowed[Random(allowed.Length)]);
            }
            if(HasAdvancedMatch())continue;
            stable=(Jewel?[])Board.Clone();
            if(AvailableMove() is not null)return true;
        }
        Board=stable??before;
        return false;
    }
    private IEnumerable<int> Row(int i)=>Enumerable.Range(i/8*8,8);
    private IEnumerable<int> Column(int i)=>Enumerable.Range(0,8).Select(y=>y*8+i%8);
    private IEnumerable<int> Area(int i,int radius)=>Enumerable.Range(0,64).Where(j=>Math.Abs(i%8-j%8)<=radius&&Math.Abs(i/8-j/8)<=radius);
    private int TargetPriority(int i,JewelLevel spec){
        var g=Board[i];
        if(IsTreasure(g))return -1;
        int layers=Terrain.Frost[i]+Terrain.Chains[i]+Terrain.Marble[i]+Terrain.Seals[i];
        if(layers>0)return 100+layers*10;
        if(g is null)return -1;
        if(Collected[g.Color]<spec.ColorGoal(g.Color))return 70;
        int y=i/8,x=i%8;
        for(int r=0;r<y;r++)if(IsTreasure(Board[r*8+x]))return 80;
        return IsPower(g)?30:10;
    }
    private int[] Targets(bool[] mask,JewelLevel spec,HashSet<int> hit,int origin,int count=1){
        return Enumerable.Range(0,64).Where(i=>mask[i]&&i!=origin&&!hit.Contains(i)&&TargetPriority(i,spec)>=0)
            .OrderByDescending(i=>TargetPriority(i,spec)).ThenByDescending(i=>i/8).ThenBy(i=>i).Take(count).ToArray();
    }
    private JewelFrame AdvancedFrame(string kind,int chain=0,int[]? removed=null,JewelEffect[]? effects=null)=>
        new((Jewel?[])Board.Clone(),removed??[],Score,(int[])Collected.Clone(),chain,kind,Terrain.Copy(),Delivered,effects??[]);
    private JewelTurn SwapAdvanced(int a,int b){
        if(Result!="playing"||!Adjacent(a,b)||!CanSwap(a)||!CanSwap(b))return new(false,[],"illegal");
        var spec=Spec;var mask=spec.Mask;
        var first=Board[a]!;var second=Board[b]!;bool direct=Direct(first,second);
        (Board[a],Board[b])=(Board[b],Board[a]);
        var groups=Groups(Patterns(Board));
        if(!direct&&groups.Count==0){(Board[a],Board[b])=(Board[b],Board[a]);return new(false,[],"no-match");}
        if(!Cozy)Moves--;
        if(MovesUsed<int.MaxValue)MovesUsed++;var frames=new List<JewelFrame>{AdvancedFrame("swap")};int chain=0;
        while(direct||groups.Count>0){
            chain++;BestChain=Math.Max(BestChain,chain);
            var hit=new HashSet<int>();var processed=new HashSet<int>();var reserved=new Dictionary<int,Jewel>();var effects=new List<JewelEffect>();
            void Add(IEnumerable<int> cells){foreach(int i in cells)if(i>=0&&i<64&&mask[i])hit.Add(i);}
            void Effect(string kind,int origin,IEnumerable<int> targets){
                var cells=targets.Where(i=>i>=0&&i<64&&mask[i]).Distinct().Order().ToArray();
                Add(cells);effects.Add(new(kind,origin,cells));
            }
            void Power(string kind,int origin,int color){
                switch(kind){
                    case "beam-h":Effect(kind,origin,Row(origin));break;
                    case "beam-v":Effect(kind,origin,Column(origin));break;
                    case "nova":Effect(kind,origin,Area(origin,1));break;
                    case "crown":Effect(kind,origin,Enumerable.Range(0,64).Where(i=>Board[i]?.Color==color&&!IsTreasure(Board[i])));break;
                    case "seal":
                        var targets=Targets(mask,spec,hit,origin);
                        Effect(kind,origin,targets);break;
                }
            }
            if(direct){
                // Swapped powers activate exactly once; their combination replaces individual activation.
                Add([a,b]);processed.Add(a);processed.Add(b);
                string? x=first.Special,y=second.Special;
                if(x=="crown"||y=="crown"){
                    var other=x=="crown"?second:first;
                    if(other.Special=="crown")Effect("crown-crown",b,Enumerable.Range(0,64));
                    else{
                        var colored=Enumerable.Range(0,64).Where(i=>Board[i]?.Color==other.Color&&!IsTreasure(Board[i])).ToArray();
                        Effect("crown",b,colored);
                        if(IsPower(other))foreach(int i in colored)Power(other.Special!,i,other.Color);
                    }
                }else if(IsBeam(x)&&IsBeam(y))Effect("cross",b,Row(b).Concat(Column(b)));
                else if(x=="nova"&&y=="nova")Effect("nova-nova",b,Area(b,2));
                else if(IsBeam(x)&&y=="nova"||x=="nova"&&IsBeam(y)){
                    Effect("royal-cascade",b,Enumerable.Range(0,64).Where(i=>Math.Abs(i/8-b/8)<=1||Math.Abs(i%8-b%8)<=1));
                }else if(x=="seal"&&y=="seal")Effect("seal-seal",b,Targets(mask,spec,hit,b,4));
                else{
                    string kind=x=="seal"?y!:x!;
                    var target=Targets(mask,spec,hit,b).FirstOrDefault(b);
                    Effect("seal",b,[target]);
                    Power(kind,target,first.Color);
                }
                direct=false;
            }
            foreach(var group in groups){
                Add(group.Cells);
                if(!PowersEnabled||group.Special is null)continue;
                var candidates=group.Cells.Where(i=>Board[i] is { } g&&string.IsNullOrEmpty(g.Special)&&Terrain.Chains[i]==0).ToArray();
                if(candidates.Length==0)continue;
                int anchor=chain==1&&candidates.Contains(b)?b:chain==1&&candidates.Contains(a)?a:candidates[0];
                // Directly activated swap cells cannot also become a fresh special.
                if(processed.Contains(anchor))continue;
                reserved[anchor]=Board[anchor]! with {Special=group.Special};
            }
            // Every affected existing power may fire once, including powers hit by another power.
            while(true){
                int i=-1;
                for(int j=0;j<64;j++)if(hit.Contains(j)&&!processed.Contains(j)&&IsPower(Board[j])){i=j;break;}
                if(i<0)break;
                processed.Add(i);var g=Board[i]!;Power(g.Special!,i,g.Color);
            }
            var removed=hit.Where(i=>Board[i] is not null&&!IsTreasure(Board[i])&&!reserved.ContainsKey(i)).Order().ToArray();
            var marbleHits=hit.Where(i=>Terrain.Marble[i]>0).ToHashSet();
            foreach(int i in removed)foreach(int j in Neighbors(i))if(Terrain.Marble[j]>0)marbleHits.Add(j);
            foreach(int i in hit){
                if(Terrain.Frost[i]>0)Terrain.Frost[i]--;
                if(Terrain.Chains[i]>0)Terrain.Chains[i]--;
                if(Terrain.Seals[i]>0)Terrain.Seals[i]--;
            }
            foreach(int i in marbleHits)Terrain.Marble[i]--;
            foreach(int i in removed){var g=Board[i]!;Collected[g.Color]++;Score+=50*chain;}
            foreach(int i in reserved.Keys){Collected[Board[i]!.Color]++;Score+=50*chain;effects.Add(new("create-"+reserved[i].Special,i,[i]));}
            // Clear frame retains old gem identities for the shatter animation, but reports earned goals.
            frames.Add(AdvancedFrame("clear",chain,removed,effects.ToArray()));
            foreach(int i in removed)Board[i]=null;
            foreach(var (i,g) in reserved)Board[i]=g;
            Fall(mask,chain);
            frames.Add(AdvancedFrame("fall",chain));
            groups=Groups(Patterns(Board));
            if(chain>=64&&groups.Count>0){
                bool playable=FillAdvanced(mask);
                frames.Add(AdvancedFrame("shuffle",chain));
                if(!playable&&!GoalReached())Result="loss";
                break;
            }
        }
        if(GoalReached())Result="win";
        else if(!Cozy&&Moves<=0)Result="loss";
        else if(Result=="playing"&&AvailableMove() is null){
            if(!FillAdvanced(mask))Result="loss";
            frames.Add(AdvancedFrame("shuffle",chain));
        }
        return new(true,frames.ToArray(),"");
    }
    // Each uninterrupted mask segment has an exit at its lowest active cell. Marble and chains
    // divide gravity temporarily; they do not create premature treasure exits.
    private void Fall(bool[] mask,int chain){
        var palette=Spec.Colors;
        var fresh=new List<int>();
        for(int col=0;col<8;col++){
            int y=7;
            while(y>=0){
                int index=y*8+col;
                if(!mask[index]||Terrain.Marble[index]>0||Terrain.Chains[index]>0){y--;continue;}
                int bottom=y;
                while(y>=0&&mask[y*8+col]&&Terrain.Marble[y*8+col]==0&&Terrain.Chains[y*8+col]==0)y--;
                int top=y+1;
                var gems=new List<Jewel>();
                for(int r=bottom;r>=top;r--)if(Board[r*8+col] is { } g)gems.Add(g);
                bool exit=bottom==7||!mask[(bottom+1)*8+col];
                while(exit&&gems.Count>0&&IsTreasure(gems[0])){Delivered++;Score+=150;gems.RemoveAt(0);}
                int dest=bottom;
                foreach(var g in gems)Board[dest--*8+col]=g;
                while(dest>=top){int i=dest--*8+col;Board[i]=New(palette[Random(palette.Length)]);fresh.Add(i);}
            }
        }
        if(chain==1)BalanceRefill(fresh,palette);
    }
    private bool ValidAdvanced(){
        if(Level<1||Level>JewelCampaign.Count||RandomState==0||PriorFailures is <0 or >20||HelpedRefills<0||NextId<=0||Board is not {Length:64}||Terrain is null||
            Collected is not {Length:6}||Collected.Any(n=>n<0)||Score<0||BestChain is <0 or >64||
            Result is not ("playing" or "win" or "loss"))return false;
        var spec=Spec;var mask=spec.Mask;var palette=spec.Colors;
        if(MovesUsed<0||Cozy&&(Moves!=spec.Moves||HarmonyEnabled)||Moves<0||Moves>spec.Moves||Delivered<0||Delivered>spec.TreasureGoal||!Terrain.Valid(spec))return false;
        var ids=new HashSet<int>();int treasures=0;
        for(int i=0;i<64;i++){
            var g=Board[i];bool open=mask[i]&&Terrain.Marble[i]==0;
            if(!open){if(g is not null)return false;continue;}
            if(g is null||g.Id<=0||g.Id>=NextId||!ids.Add(g.Id)||g.Color is <0 or >5||
                !(string.IsNullOrEmpty(g.Special)||IsPower(g)||IsTreasure(g))||(!IsTreasure(g)&&!palette.Contains(g.Color))||(!PowersEnabled&&IsPower(g)))return false;
            if(IsTreasure(g)){treasures++;if(Terrain.Chains[i]>0)return false;}
        }
        if(treasures+Delivered!=spec.TreasureGoal)return false;
        if(Result=="playing")return Moves>0&&!GoalReached()&&!HasAdvancedMatch()&&AvailableMove() is not null;
        return Result=="win"?GoalReached():!GoalReached();
    }
}
