using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Jewels;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;
internal sealed class NativeJewelSession(NativeCasinoRuntime owner)
{
    private readonly string session=Guid.NewGuid().ToString("D");
    private readonly Dictionary<string,JewelReply> receipts=new(StringComparer.Ordinal);
    private long revision;
    private bool playing;
    internal sealed record JewelReply(string RequestId,bool Success,string Message,long Revision,JewelFrame[] Frames);
    private static object LevelView(JewelLevel l)=>new{l.Number,l.Name,l.Moves,l.Score,l.Emeralds,l.Rubies,l.Sapphires,l.Diamonds,l.Topaz,l.Garnets,l.Room,l.RoomName,l.Shape,l.Mask,l.LayoutName,Palette=l.Colors,l.FrostGoal,l.ChainGoal,l.MarbleGoal,l.SealGoal,l.TreasureGoal,l.Chapter,l.ChapterName};
    // Immutable catalog presentation is built once, rather than parsing every
    // level's masks, obstacle layers and palette again after each swap.
    private static readonly object[] currentCatalog=JewelCampaign.Levels.Select(LevelView).ToArray();
    private static readonly object[] legacyCatalog=JewelCampaign.LegacyLevels.Select(LevelView).ToArray();
    internal object Snapshot(){
        var career=owner.Profile.Jewels;var run=career.Active;
        return new{Session=session,Revision=revision,Screen=playing?"game":"menu",HasSaved=run is {Result:"playing"}&&run.Valid(),career.Unlocked,career.BestScores,career.Stars,career.CozyCompleted,career.Cosmetics,Shop=JewelPrestige.Items,Ranks=JewelPrestige.Ranks,
            Run=playing&&run is not null?new{run.Level,run.Board,run.Moves,run.Cozy,run.MovesUsed,run.EarnedStars,run.Score,run.Collected,run.BestChain,run.Result,run.Terrain,run.Delivered,Definition=(run.RulesVersion==0?legacyCatalog:currentCatalog)[run.Level-1]}:null,
            Levels=currentCatalog};
    }
    internal NativeLoungeReply? Execute(string payload,out bool exit){
        exit=false;if(payload.Length>2048)return null;
        try{
            using var doc=JsonDocument.Parse(payload);var r=doc.RootElement;if(r.ValueKind!=JsonValueKind.Object)return null;
            string? Str(string name)=>r.TryGetProperty(name,out var e)&&e.ValueKind==JsonValueKind.String?e.GetString():null;
            int Num(string name)=>r.TryGetProperty(name,out var e)&&e.ValueKind==JsonValueKind.Number&&e.TryGetInt32(out int n)?n:-1;
            if(Str("type")!="lounge.jewels.command"||Num("version")!=1||Str("session")!=session||!r.TryGetProperty("expectedRevision",out var rev)||rev.ValueKind!=JsonValueKind.Number||!rev.TryGetInt64(out long expected))return null;
            var id=Str("requestId");if(!Guid.TryParseExact(id,"D",out _))return null;
            if(receipts.TryGetValue(id!,out var old))return new("lounge.jewels.result",old);
            NativeLoungeReply Reply(bool success,string message,JewelFrame[]? frames=null){
                if(success)revision++;
                var reply=new JewelReply(id!,success,message,revision,frames??[]);
                if(receipts.Count>=64)receipts.Remove(receipts.Keys.First());receipts[id!]=reply;return new("lounge.jewels.result",reply);
            }
            if(expected!=revision)return Reply(false,"stale");
            var action=Str("action");
            if(action=="jewels.exit"){exit=true;return Reply(true,"");}
            if(action=="jewels.menu"){playing=false;return Reply(true,"");}
            if(action=="jewels.resume"){
                if(owner.Profile.Jewels.Active is not {Result:"playing"} saved||!saved.Valid())return Reply(false,"no-save");
                playing=true;return Reply(true,"");
            }
            var career=ManorPersistence.Clone(owner.Profile.Jewels);
            JewelFrame[] frames=[];
            if(action=="jewels.start"){
                int level=Num("level");if(level<1||level>JewelCampaign.Count||level>career.Unlocked)return Reply(false,"locked");
                bool cozy=false;
                if(r.TryGetProperty("cozy",out var modifier)){
                    if(modifier.ValueKind is not (JsonValueKind.True or JsonValueKind.False))return Reply(false,"invalid-modifier");
                    cozy=modifier.GetBoolean();
                }
                career.StartAttempt(level,cozy);
            }else if(action=="jewels.equip"){
                if(playing||!career.Cosmetics.Equip(Str("item"),career.Stars.Sum()))return Reply(false,"locked-cosmetic");
            }else if(action=="jewels.swap"){
                if(!playing||career.Active is not {Result:"playing"} run||!run.Valid())return Reply(false,"no-game");
                var turn=run.Swap(Num("from"),Num("to"));if(!turn.Accepted)return Reply(false,turn.Message);
                frames=turn.Frames;career.Record();
            }else return Reply(false,"unknown");
            var candidate=ManorPersistence.Clone(owner.Profile);candidate.Jewels=career;
            // Commit newly earned stars and mastery watermarks in the same profile transaction.
            // Avoid reconciling all other providers on every ordinary swap.
            if(JewelProgress.Stars(career)>JewelProgress.Stars(owner.Profile.Jewels))
                candidate.LoungeMastery=LoungeMastery.Reconcile(candidate.LoungeMastery,
                    new MasterySources(candidate,owner.Preferences.Memory.CompletedGames,owner.Preferences.WordSearch.CompletedGames,owner.Preferences.LoungePuzzles),
                    LoungeMastery.Providers.Where(p=>p.Id=="jewels"));
            owner.CommitLobbyAggregate(owner.Preferences with {Bankroll=owner.Bankroll},candidate);
            if(action!="jewels.equip")playing=true;return Reply(true,"",frames);
        }catch(JsonException){return null;}
    }
}
