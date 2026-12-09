using System.Text.Json;
using BlackjackCasino.Core.LoungePuzzles;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed class NativePuzzleStudio(NativeCasinoRuntime owner, string mode)
{
    internal Guid Session { get; } = Guid.NewGuid();
    internal long Revision { get; private set; }
    private int Level { get; set; } = mode=="nonograms"?owner.Preferences.LoungePuzzles.LastNonogram:owner.Preferences.LoungePuzzles.LastMahjong;
    private int[] hint=[];
    private bool playing;
    private PuzzleStudioProgress Progress => owner.Preferences.LoungePuzzles;
    internal object Snapshot()
    {
        PuzzleRun run=PuzzleStudio.Run(Progress,mode,Level);
        bool nonogram=mode=="nonograms";
        var picture=nonogram?PuzzleStudio.Picture(Level):null;
        var layout=nonogram?Array.Empty<MahjongTile>():PuzzleStudio.Layout(Level,run);
        int step=PuzzleStudio.CoordinateStep(run);
        var tiles=nonogram?Array.Empty<object>():layout.Select((t,i)=>(object)new
        {X=(double)t.X/step,Y=(double)t.Y/step,t.Z,t.Face,Removed=run.Marks[i]==1,Free=PuzzleStudio.Free(layout,run.Marks,i,step)}).ToArray();
        var nonogramLevels=nonogram?Enumerable.Range(0,PuzzleStudio.NonogramCount).Select(i=>
        {
            var saved=PuzzleStudio.Run(Progress,mode,i);
            return (object)new {Level=i,Size=PuzzleStudio.Picture(i).Size,
                Started=saved.Marks.Any(m=>m!=0)&&!PuzzleStudio.IsSolved(i,saved)};
        }).ToArray():Array.Empty<object>();
        var levels=nonogram?Array.Empty<object>():Enumerable.Range(0,PuzzleStudio.MahjongCount).Select(i=>
        {
            var saved=PuzzleStudio.Run(Progress,mode,i);
            var board=PuzzleStudio.Layout(i,saved);
            return (object)new {Level=i,Tiles=board.Count,Layers=board.Max(t=>t.Z)+1,
                Started=saved.History.Length>0&&!PuzzleStudio.Finished(mode,i,saved),Legacy=saved.LayoutVersion==0};
        }).ToArray();
        return new {Mode=mode,Screen=playing?"game":"menu",Levels=levels,NonogramLevels=nonogramLevels,Level,Total=PuzzleStudio.Count(mode),Completed=Enumerable.Range(0,PuzzleStudio.Count(mode))
            .Where(i=>Progress.Completed.Contains(PuzzleStudio.Key(mode,i))).ToArray(),
            Size=picture?.Size??0,Rows=picture?.Rows??[],Columns=picture?.Columns??[],
            Marks=nonogram?run.Marks:[],Tiles=tiles,run.Moves,run.Hints,
            Finished=PuzzleStudio.Finished(mode,Level,run),CanUndo=!nonogram&&run.History.Length>0&&!PuzzleStudio.Finished(mode,Level,run),
            HasPair=nonogram||PuzzleStudio.AvailablePair(Level,run).Length>0,Hint=hint};
    }
    internal NativeLoungeReply? Execute(string payload,out bool exit)
    {
        exit=false;
        using var doc=JsonDocument.Parse(payload);
        var root=doc.RootElement;
        if(root.ValueKind!=JsonValueKind.Object||!root.TryGetProperty("version",out var version)||version.ValueKind!=JsonValueKind.Number||!version.TryGetInt32(out int v)||v!=1||
           !root.TryGetProperty("requestId",out var rid)||rid.ValueKind!=JsonValueKind.String||!Guid.TryParse(rid.GetString(),out Guid id)||id==Guid.Empty||
           !root.TryGetProperty("session",out var sid)||sid.ValueKind!=JsonValueKind.String||!Guid.TryParse(sid.GetString(),out Guid session)||
           !root.TryGetProperty("expectedRevision",out var rev)||rev.ValueKind!=JsonValueKind.Number||!rev.TryGetInt64(out long revision)||
           !root.TryGetProperty("action",out var action)||action.ValueKind!=JsonValueKind.String)return null;
        NativeLoungeReply Reply(bool success,string message)=>new("lounge.puzzle-studio.result",new{RequestId=id,Success=success,Message=message,Revision});
        if(session!=Session||revision!=Revision)return Reply(false,"Puzzle changed. Refreshing.");
        int Number(string name)=>root.TryGetProperty(name,out var x)&&x.ValueKind==JsonValueKind.Number&&x.TryGetInt32(out int n)?n:-1;
        var run=PuzzleStudio.Run(Progress,mode,Level);
        PuzzleRun? next=null;
        hint=[];
        if(!playing&&action.GetString() is not ("studio.select" or "studio.exit"))return Reply(false,"Select a puzzle first.");
        switch(action.GetString())
        {
            case "studio.exit": exit=true;Revision++;return Reply(true,"");
            case "studio.menu": playing=false;Revision++;return Reply(true,"");
            case "studio.select":
                int level=Number("level");
                if(level<0||level>=PuzzleStudio.Count(mode))return Reply(false,"Invalid puzzle.");
                Level=level;playing=true;next=PuzzleStudio.Run(Progress,mode,Level);break;
            case "studio.reset":next=PuzzleRun.Empty(PuzzleStudio.CellCount(mode,Level));break;
            case "studio.paint" when mode=="nonograms":
                if(!root.TryGetProperty("marks",out var edits)||edits.ValueKind!=JsonValueKind.Array||edits.GetArrayLength() is <1 or >128)
                    return Reply(false,"Invalid paint batch.");
                var batch=new List<(int Index,int Mark)>();
                foreach(var edit in edits.EnumerateArray())
                {
                    if(edit.ValueKind!=JsonValueKind.Object||!edit.TryGetProperty("index",out var ix)||ix.ValueKind!=JsonValueKind.Number||!ix.TryGetInt32(out int index)
                        ||!edit.TryGetProperty("mark",out var mk)||mk.ValueKind!=JsonValueKind.Number||!mk.TryGetInt32(out int mark))
                        return Reply(false,"Invalid paint batch.");
                    batch.Add((index,mark));
                }
                next=PuzzleStudio.Paint(Level,run,batch);break;
            case "studio.mark" when mode=="nonograms":
                next=PuzzleStudio.Mark(Level,run,Number("index"),Number("mark"));break;
            case "studio.hint" when mode=="nonograms":
                if(!PuzzleStudio.IsSolved(Level,run))next=PuzzleStudio.Hint(Level,run);break;
            case "studio.match" when mode=="mahjong":
                next=PuzzleStudio.Match(Level,run,Number("first"),Number("second"));break;
            case "studio.undo" when mode=="mahjong":
                next=PuzzleStudio.Undo(Level,run);break;
            case "studio.hint" when mode=="mahjong":
                hint=PuzzleStudio.AvailablePair(Level,run);
                if(hint.Length>0)next=run with {Hints=Math.Min(1_000_000,run.Hints+1)};break;
        }
        if(next is null)return Reply(false,"Move unavailable.");
        PuzzleStudioProgress candidate=PuzzleStudio.Save(Progress,mode,Level,next);
        if(mode=="nonograms"&&action.GetString()=="studio.paint"&&!PuzzleStudio.IsSolved(Level,next))
            owner.SaveNonogramPaint(candidate);
        else
        {
            bool masteryChanged = candidate.Completed.Count != Progress.Completed.Count
                || candidate.NonogramHintlessMask != Progress.NonogramHintlessMask || candidate.NonogramCleanMask != Progress.NonogramCleanMask
                || candidate.MahjongHintlessMask != Progress.MahjongHintlessMask || candidate.MahjongFlawlessMask != Progress.MahjongFlawlessMask;
            owner.UpdateLoungePreferences(p=>p with {LoungePuzzles=candidate});
            if (masteryChanged) owner.ReconcileLoungeMastery();
        }
        Revision++;
        return Reply(true,"");
    }
}
