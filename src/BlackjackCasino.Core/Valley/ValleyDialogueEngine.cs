using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace BlackjackCasino.Core.Valley;

public sealed record ValleyText(string En,string De);
public sealed record ValleySpeaker(string Id,ValleyText Name,string Portrait);
public sealed record ValleyActor(string Id,string Speaker,string Area,int X,int Z);
public sealed record ValleyCondition(string Kind,string Value="",int Number=0);
public sealed record ValleyChoice(string Id,ValleyText Text,string? Next,ValleyCondition[] When,string[] Remember);
public sealed record ValleyNode(string Id,string Speaker,ValleyText Text,string Emotion,string? Next,ValleyChoice[] Choices,string[] Remember);
public sealed record ValleyScene(string Id,string Actor,int Priority,ValleyCondition[] When,string Start,ValleyNode[] Nodes,string? QuestOffer=null);
public sealed record ValleyDialogueContent(int SchemaVersion,ValleySpeaker[] Speakers,ValleyActor[] Actors,ValleyScene[] Scenes);
public sealed record ValleyConversation(string Scene,string Node,int Steps=0) { public string[] PendingMemories { get; init; } = []; public ValleyNpcPosition? ActorPosition { get; init; } }
public sealed record ValleyStoryState
{
    public int SchemaVersion { get; init; } = 1;
    public HashSet<string> Memories { get; init; } = new(StringComparer.Ordinal);
    public Dictionary<string,int> Completed { get; init; } = new(StringComparer.Ordinal);
    public Dictionary<string,int> LastSpokenDay { get; init; } = new(StringComparer.Ordinal);
    public HashSet<string> SeenQuestOffers { get; init; } = new(StringComparer.Ordinal);
    public ValleyConversation? Active { get; set; }
    public ValleyStoryState Copy()=>this with {Memories=new(Memories,StringComparer.Ordinal),Completed=new(Completed,StringComparer.Ordinal),LastSpokenDay=new(LastSpokenDay,StringComparer.Ordinal),SeenQuestOffers=new(SeenQuestOffers,StringComparer.Ordinal)};
}
public sealed record ValleyDialogueOption(string Id,ValleyText Text);
public sealed record ValleyDialogueView(string Scene,string Node,ValleySpeaker Speaker,ValleyText Text,string Emotion,ValleyDialogueOption[] Choices,bool CanContinue,bool Ends,string? QuestOffer);
public sealed record ValleyActorView(string Id,ValleyText Name,string Area,int X,int Z,string Sprite,bool QuestAvailable) { public string Facing {get;init;}="down"; public ValleyNpcStep?[]? Route {get;init;} }

/// <summary>Validated content graph and authoritative, save-backed conversation cursor.</summary>
public sealed class ValleyDialogueEngine
{
    private static readonly Regex KeyPattern=new("^[a-z][a-z0-9-]{0,39}$",RegexOptions.CultureInvariant);
    private readonly Dictionary<string,ValleySpeaker> speakers;
    private readonly Dictionary<string,ValleyActor> actors;
    private readonly Dictionary<string,ValleyScene> scenes;
    private readonly Dictionary<string,Dictionary<string,ValleyNode>> nodes;
    public static ValleyDialogueEngine Default { get; }=Load();
    private static ValleyDialogueEngine Load()
    {
        using var stream=typeof(ValleyDialogueEngine).Assembly.GetManifestResourceStream("BlackjackCasino.Core.Valley.dialogue.json")??throw new InvalidDataException("Valley dialogue content missing.");
        var content=JsonSerializer.Deserialize<ValleyDialogueContent>(stream,new JsonSerializerOptions{PropertyNameCaseInsensitive=true})??throw new InvalidDataException("Empty dialogue content.");
        return new(content);
    }
    private static bool Key(string? v)=>v is not null&&KeyPattern.IsMatch(v);
    private static bool Text(ValleyText? t,int max)=>t is not null&&!string.IsNullOrWhiteSpace(t.En)&&!string.IsNullOrWhiteSpace(t.De)&&t.En.Length<=max&&t.De.Length<=max;
    private static void Require([DoesNotReturnIf(false)] bool ok,string reason){if(!ok)throw new InvalidDataException("Valley dialogue: "+reason);}
    private static bool Keys(string[]? list)=>list is not null&&list.Length<=16&&list.All(Key)&&list.Distinct(StringComparer.Ordinal).Count()==list.Length;
    private static bool Conditions(ValleyCondition[]? list)=>list is not null&&list.Length<=16&&list.All(c=>c is not null&&(c.Kind switch
    {
        "memory" or "not-memory" or "completed" or "not-completed" or "spoken-today" or "not-spoken-today"=>Key(c.Value),
        "area"=>ValleyMaps.Find(c.Value) is not null,
        "rain"=>c.Number is 0 or 1,
        "day-at-least"=>c.Number>=1&&c.Number<=1_000_000,
        "minute-at-least" or "minute-before"=>c.Number>=0&&c.Number<=1440,
        "harvest-at-least"=>c.Number>=0,
        _=>false
    }));
    public ValleyDialogueEngine(ValleyDialogueContent content)
    {
        Require(content.SchemaVersion==1&&content.Speakers is {Length:>0 and <=128}&&content.Actors is {Length:>0 and <=128}&&content.Scenes is {Length:>0 and <=512},"catalog bounds");
        Require(content.Speakers.All(s=>s is not null&&Key(s.Id)&&Text(s.Name,48)&&Key(s.Portrait))&&content.Speakers.Select(s=>s.Id).Distinct().Count()==content.Speakers.Length,"speaker IDs");
        speakers=content.Speakers.ToDictionary(s=>s.Id,StringComparer.Ordinal);
        Require(content.Actors.All(a=>a is not null&&Key(a.Id)&&speakers.ContainsKey(a.Speaker)&&ValleyMaps.Find(a.Area)?.Contains(a.X,a.Z)==true)&&content.Actors.Select(a=>a.Id).Distinct().Count()==content.Actors.Length,"actor IDs or coordinates");
        actors=content.Actors.ToDictionary(a=>a.Id,StringComparer.Ordinal);
        Require(content.Scenes.All(s=>s is not null&&Key(s.Id)&&actors.ContainsKey(s.Actor)&&Conditions(s.When)&&s.Nodes is {Length:>0 and <=128})&&content.Scenes.Select(s=>s.Id).Distinct().Count()==content.Scenes.Length,"scene IDs or conditions");
        scenes=content.Scenes.ToDictionary(s=>s.Id,StringComparer.Ordinal);
        nodes=new(StringComparer.Ordinal);
        foreach(var scene in content.Scenes)
        {
            Require(scene.Nodes.All(n=>n is not null&&Key(n.Id)&&speakers.ContainsKey(n.Speaker)&&Text(n.Text,500)&&(n.Emotion is "neutral" or "happy" or "thoughtful" or "sad" or "surprised")&&Keys(n.Remember)&&n.Choices is {Length:<=4})&&scene.Nodes.Select(n=>n.Id).Distinct().Count()==scene.Nodes.Length,"invalid node in "+scene.Id);
            var graph=scene.Nodes.ToDictionary(n=>n.Id,StringComparer.Ordinal);nodes.Add(scene.Id,graph);
            Require(graph.ContainsKey(scene.Start),"missing entry "+scene.Id);
            foreach(var node in scene.Nodes)
            {
                Require(node.Next is null||graph.ContainsKey(node.Next),"broken next "+node.Id);
                Require(node.Choices.Length==0||node.Next is null,"ambiguous choice/next "+node.Id);
                Require(node.Choices.All(c=>c is not null&&Key(c.Id)&&Text(c.Text,140)&&Conditions(c.When)&&Keys(c.Remember)&&(c.Next is null||graph.ContainsKey(c.Next)))&&node.Choices.Select(c=>c.Id).Distinct().Count()==node.Choices.Length,"invalid choice "+node.Id);
                Require(node.Choices.Length==0||node.Choices.Any(c=>c.When.Length==0),"choice node needs unconditional exit "+node.Id);
            }
            var visiting=new HashSet<string>();var visited=new HashSet<string>();
            void Visit(string id)
            {
                Require(!visiting.Contains(id),"dialogue cycle "+scene.Id);
                if(!visited.Add(id))return;
                visiting.Add(id);var n=graph[id];
                if(n.Next is not null)Visit(n.Next);
                foreach(var c in n.Choices)if(c.Next is not null)Visit(c.Next);
                visiting.Remove(id);
            }
            Visit(scene.Start);Require(visited.Count==graph.Count,"unreachable node "+scene.Id);
        }
        var offers=scenes.Values.Where(s=>s.QuestOffer is not null).ToArray();
        Require(offers.All(s=>Key(s.QuestOffer)&&s.When.All(c=>c.Kind is "memory" or "completed" or "day-at-least" or "harvest-at-least"))&&offers.Select(s=>s.QuestOffer).Distinct().Count()==offers.Length,"quest offers need unique IDs and permanent unlock conditions");
        foreach(var actor in actors.Values)Require(scenes.Values.Any(s=>s.Actor==actor.Id&&s.QuestOffer is null&&s.When.Length==0),"actor needs fallback "+actor.Id);
        var knownMemories=scenes.Values.SelectMany(s=>s.Nodes.SelectMany(n=>n.Remember.Concat(n.Choices.SelectMany(c=>c.Remember)))).ToHashSet(StringComparer.Ordinal);
        Require(knownMemories.Count<=2048,"too many memory keys");
        foreach(var condition in scenes.Values.SelectMany(s=>s.When.Concat(s.Nodes.SelectMany(n=>n.Choices.SelectMany(c=>c.When)))))
        {
            if(condition.Kind is "memory" or "not-memory")Require(knownMemories.Contains(condition.Value),"unknown memory condition");
            if(condition.Kind is "completed" or "not-completed")Require(scenes.ContainsKey(condition.Value),"unknown scene condition");
            if(condition.Kind is "spoken-today" or "not-spoken-today")Require(actors.ContainsKey(condition.Value),"unknown actor condition");
        }
    }
    public bool Valid(ValleyStoryState? story,int day)
    {
        if(story is null||story.SchemaVersion!=1||story.Memories is null||story.Completed is null||story.LastSpokenDay is null||story.SeenQuestOffers is null||story.SeenQuestOffers.Count>512||!story.SeenQuestOffers.All(Key)||story.Memories.Count>2048||story.Completed.Count>512||story.LastSpokenDay.Count>128)return false;
        if(!story.Memories.All(Key)||!story.Completed.All(p=>Key(p.Key)&&p.Value>=1&&p.Value<=1_000_000)||!story.LastSpokenDay.All(p=>Key(p.Key)&&p.Value>=1&&p.Value<=day))return false;
        return story.Active is null||(story.Active.Steps>=0&&story.Active.Steps<128&&story.Active.PendingMemories is {Length:<=2048}&&story.Active.PendingMemories.All(Key)&&story.Active.PendingMemories.Distinct().Count()==story.Active.PendingMemories.Length&&(story.Active.ActorPosition is null||ValidPosition(story.Active.ActorPosition))&&Key(story.Active.Scene)&&Key(story.Active.Node)&&nodes.TryGetValue(story.Active.Scene,out var graph)&&graph.ContainsKey(story.Active.Node));
    }
    private static bool ValidPosition(ValleyNpcPosition p)=>ValleyMaps.Find(p.Area)?.Contains(p.X,p.Z)==true&&p.Facing is "up" or "down" or "left" or "right";
    private bool Matches(ValleyState s,ValleyCondition c)=>c.Kind switch
    {
        "memory"=>HasMemory(s.Story,c.Value),
        "not-memory"=>!HasMemory(s.Story,c.Value),
        "completed"=>s.Story.Completed.ContainsKey(c.Value),
        "not-completed"=>!s.Story.Completed.ContainsKey(c.Value),
        "spoken-today"=>s.Story.LastSpokenDay.GetValueOrDefault(c.Value)==s.Day,
        "not-spoken-today"=>s.Story.LastSpokenDay.GetValueOrDefault(c.Value)!=s.Day,
        "area"=>s.Area==c.Value,
        "rain"=>s.Rain==(c.Number==1),
        "day-at-least"=>s.Day>=c.Number,
        "minute-at-least"=>s.Minute>=c.Number,
        "minute-before"=>s.Minute<c.Number,
        "harvest-at-least"=>s.Harvest>=c.Number,
        _=>false
    };
    private IEnumerable<ValleyScene> Available(ValleyState s,string actor)=>scenes.Values.Where(scene=>scene.Actor==actor&&scene.When.All(c=>Matches(s,c))&&(scene.QuestOffer is null||!s.Story.Completed.ContainsKey(scene.Id)));
    private ValleyNpcPosition? ConversationPosition(ValleyState state,ValleyActor actor)
    {
        if(state.Story.Active is {} cursor&&scenes[cursor.Scene].Actor==actor.Id)
            return cursor.ActorPosition??new(actor.Area,actor.X,actor.Z); // legacy active conversation
        return null;
    }
    private ValleyNpcPosition?[] Positions(ValleyState state,ValleyActor actor)
    {
        if(ConversationPosition(state,actor) is {} fixedPosition)return [fixedPosition];
        if(ValleyNpcRoutine.Scheduled(actor.Id))return ValleyNpcRoutine.WindowAt(actor.Id,state.Minute);
        return [new(actor.Area,actor.X,actor.Z)];
    }
    public ValleyActorView[] ActorsIn(ValleyState state)
    {
        var views=new List<ValleyActorView>();
        foreach(var a in actors.Values)
        {
            var positions=Positions(state,a);
            var present=positions.FirstOrDefault(p=>p?.Area==state.Area);
            if(present is null)continue;
            var view=new ValleyActorView(a.Id,speakers[a.Speaker].Name,present.Area,present.X,present.Z,"prop-npc-"+a.Id,
                Available(state,a.Id).Any(s=>s.QuestOffer is not null&&!state.Story.SeenQuestOffers.Contains(s.QuestOffer)))
                {Facing=present.Facing};
            if(positions.Length>1)view=view with {Route=positions.Select(p=>p is not null&&p.Area==state.Area?new ValleyNpcStep(p.X,p.Z,p.Facing):null).ToArray()};
            views.Add(view);
        }
        return views.ToArray();
    }
    public ValleyDialogueView? View(ValleyState s)
    {
        if(s.Story.Active is not {} cursor)return null;
        var n=nodes[cursor.Scene][cursor.Node];
        return new(cursor.Scene,n.Id,speakers[n.Speaker],n.Text,n.Emotion,n.Choices.Where(c=>c.When.All(w=>Matches(s,w))).Select(c=>new ValleyDialogueOption(c.Id,c.Text)).ToArray(),n.Choices.Length==0,n.Choices.Length==0&&n.Next is null,scenes[cursor.Scene].QuestOffer);
    }
    private static bool HasMemory(ValleyStoryState s,string key)=>s.Memories.Contains(key)||(s.Active?.PendingMemories.Contains(key)??false);
    private void Enter(ValleyStoryState s,ValleyScene scene,string node,int steps,IEnumerable<string>? chosen=null)
    {
        s.Active=new(scene.Id,node,steps){ActorPosition=s.Active?.ActorPosition,PendingMemories=(chosen??[]).Concat(nodes[scene.Id][node].Remember).Distinct(StringComparer.Ordinal).ToArray()};
    }
    public string Apply(ValleyState state,ValleyIntent intent)
    {
        var story=state.Story;
        if(intent.Action=="talk")
        {
            if(story.Active is not null)return "dialogue-active";
            if(!actors.TryGetValue(intent.Item,out var actor))return "reach";
            var positions=Positions(state,actor).OfType<ValleyNpcPosition>().Where(p=>p.Area==state.Area&&Math.Sqrt(Math.Pow(state.X-p.X-.5,2)+Math.Pow(state.Z-p.Z-.5,2))<=2.25);
            // Modern clients send the exact displayed tile. Older callers can select the nearest scheduled tile.
            var pose=intent.X>=0&&intent.Z>=0?positions.FirstOrDefault(p=>p.X==intent.X&&p.Z==intent.Z)
                :positions.OrderBy(p=>Math.Pow(state.X-p.X-.5,2)+Math.Pow(state.Z-p.Z-.5,2)).FirstOrDefault();
            if(pose is null)return "reach";
            var scene=Available(state,actor.Id).OrderByDescending(s=>s.QuestOffer is not null&&!story.SeenQuestOffers.Contains(s.QuestOffer)).ThenByDescending(s=>s.Priority).ThenBy(s=>s.Id,StringComparer.Ordinal).FirstOrDefault();
            if(scene is null)return "dialogue-unavailable";
            if(scene.QuestOffer is not null)story.SeenQuestOffers.Add(scene.QuestOffer);
            double dx=state.X-pose.X-.5,dz=state.Z-pose.Z-.5;
            string facing=Math.Abs(dx)>Math.Abs(dz)?dx<0?"left":"right":dz<0?"up":"down";
            Enter(story,scene,scene.Start,0);story.Active=story.Active! with {ActorPosition=pose with {Facing=facing}};return "dialogue-open";
        }
        if(story.Active is not {} cursor||intent.DialogueNode!=cursor.Node||intent.DialogueScene!=cursor.Scene)return "dialogue-stale";
        if(intent.Action=="dialogue-leave"){story.Active=null;return "dialogue-closed";}
        var current=scenes[cursor.Scene];var node=nodes[cursor.Scene][cursor.Node];string? next;
        IEnumerable<string> memories=cursor.PendingMemories;
        if(intent.Action=="dialogue-next")
        {
            if(node.Choices.Length!=0)return "dialogue-choice-required";
            next=node.Next;
        }
        else if(intent.Action=="dialogue-choice")
        {
            var choice=node.Choices.FirstOrDefault(c=>c.Id==intent.Item&&c.When.All(w=>Matches(state,w)));
            if(choice is null)return "dialogue-unavailable";
            memories=memories.Concat(choice.Remember);next=choice.Next;
        }
        else return "invalid";
        if(next is not null){Enter(story,current,next,cursor.Steps+1,memories);return "dialogue-open";}
        story.Memories.UnionWith(memories);
        story.Completed[current.Id]=Math.Min(1_000_000,story.Completed.GetValueOrDefault(current.Id)+1);
        story.LastSpokenDay[current.Actor]=state.Day;story.Active=null;
        return "dialogue-closed";
    }
}
