using System.Text.Json;
using BlackjackCasino.Core.Valley;

namespace BlackjackCasino.Tests;

public sealed class ValleyDialogueTests
{
    private static ValleyResult Talk(ValleyState s,string actor="mara")=>ValleyFarm.Apply(s,new ValleyIntent("talk",X:-1,Z:-1,Item:actor,PlayerX:s.X,PlayerZ:s.Z));
    private static ValleyResult Step(ValleyState s,string action="dialogue-next",string item="",string? scene=null,string? node=null)
        =>ValleyFarm.Apply(s,new ValleyIntent(action,Item:item,PlayerX:s.X,PlayerZ:s.Z,DialogueScene:scene??s.Story.Active!.Scene,DialogueNode:node??s.Story.Active!.Node));
    private static ValleyState OpenChoice()=>Step(Talk(ValleyFarm.New()).State).State;
    private static ValleyState Complete(string choice)
    {
        var s=OpenChoice();
        s=Step(s,"dialogue-choice",choice).State;
        s=Step(s).State;
        return Step(s).State;
    }

    private static ValleyState FinishOffer(ValleyState s)
    {
        var opened=Talk(s);Assert.True(opened.Success);Assert.Equal("mara-quest-offer",opened.State.Story.Active!.Scene);
        return Step(Step(opened.State,"dialogue-choice","accept").State).State;
    }

    [Fact]
    public void BranchesAndMemoriesArePersistedOnlyOnCompletion()
    {
        var s=OpenChoice();
        var view=ValleyDialogueEngine.Default.View(s)!;
        Assert.False(view.CanContinue);Assert.Equal(3,view.Choices.Length);
        Assert.False(Step(s).Success);
        Assert.False(Step(s,"dialogue-choice","invalid").Success);
        var chosen=Step(s,"dialogue-choice","farm");
        Assert.True(chosen.Success);Assert.Equal("farm-answer",chosen.State.Story.Active!.Node);
        Assert.Contains("likes-farming",chosen.State.Story.Active.PendingMemories);
        Assert.Empty(s.Story.Memories);Assert.Empty(chosen.State.Story.Memories);
        Assert.Same(chosen.State,Step(chosen.State,"dialogue-choice","farm",node:"answer").State);
        var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(chosen.State))!;
        Assert.True(ValleyFarm.Valid(loaded));Assert.Equal("player",ValleyDialogueEngine.Default.View(loaded)!.Speaker.Id);
        var finished=Step(Step(loaded).State).State;
        Assert.Null(finished.Story.Active);Assert.Contains("likes-farming",finished.Story.Memories);
        Assert.Equal(1,finished.Story.Completed["mara-introduction"]);
        finished=FinishOffer(finished);
        Assert.Equal("mara-repeat",Talk(finished).State.Story.Active!.Scene);
        var tomorrow=finished with {Day=2};
        var follow=Talk(tomorrow).State;
        Assert.Equal("mara-farm-followup",follow.Story.Active!.Scene);
        Assert.Single(ValleyDialogueEngine.Default.View(follow)!.Choices);
        Assert.False(Step(follow,"dialogue-choice","harvest").Success);
        Assert.Equal(2,ValleyDialogueEngine.Default.View(follow with {Harvest=1})!.Choices.Length);
    }
    [Fact]
    public void AbandonmentDiscardsStagedMemoryAndDoesNotCompleteScene()
    {
        var chosen=Step(OpenChoice(),"dialogue-choice","explore").State;
        var left=Step(chosen,"dialogue-leave");
        Assert.True(left.Success);Assert.Null(left.State.Story.Active);Assert.Empty(left.State.Story.Completed);Assert.Empty(left.State.Story.Memories);
        Assert.Equal("mara-introduction",Talk(left.State).State.Story.Active!.Scene);
    }
    [Fact]
    public void DialogueFreezesClockAndBlocksUnrelatedActions()
    {
        var s=Talk(ValleyFarm.New()).State;
        foreach(var action in new[]{"tick","sleep","rest","travel","buy","use","talk"})
        {
            var result=ValleyFarm.Apply(s,new ValleyIntent(action,PlayerX:s.X,PlayerZ:s.Z));
            Assert.False(result.Success);Assert.Same(s,result.State);
        }
        var saved=ValleyFarm.Apply(s,new ValleyIntent("checkpoint",PlayerX:10,PlayerZ:10));
        Assert.True(saved.Success);Assert.Equal(s.X,saved.State.X);Assert.Equal(s.Z,saved.State.Z);
        Assert.Equal(s.Minute,saved.State.Minute);Assert.Equal(s.Energy,saved.State.Energy);
        Assert.Equal(s.Inventory,saved.State.Inventory);
        Assert.NotNull(saved.State.Story.Active);
    }
    [Fact]
    public void ContextAndReachChooseAppropriateScenes()
    {
        var s=ValleyFarm.New();Assert.False(Talk(s with {X=16,Z=16}).Success);
        Assert.False(Talk(s with {Area="woods"}).Success);
        Assert.False(Talk(s,"unknown").Success);
        var done=FinishOffer(Complete("quiet"));
        Assert.Equal("mara-rain",Talk(done with {Day=5}).State.Story.Active!.Scene);
        Assert.Equal("mara-evening",Talk(done with {Day=2,Minute=1200,Area="inn",X=8.5,Z=7.5}).State.Story.Active!.Scene);
        Assert.Equal("mara-idle",Talk(done with {Day=2}).State.Story.Active!.Scene);
    }
    [Fact]
    public void LegacySaveWithoutStoryLoadsWithoutChangingFarm()
    {
        var s=ValleyFarm.New();var json=JsonSerializer.SerializeToNode(s)!.AsObject();json.Remove("Story");
        var restored=JsonSerializer.Deserialize<ValleyState>(json.ToJsonString())!;
        Assert.True(ValleyFarm.Valid(restored));Assert.Empty(restored.Story.Memories);Assert.Null(restored.Story.Active);
        Assert.Equal(s.Inventory,restored.Inventory);Assert.Equal(s.Coins,restored.Coins);Assert.Equal(s.Plots,restored.Plots);
    }
    private static ValleyDialogueContent Content(ValleyNode[] nodes)
        =>new(1,[new("speaker",new("Name","Name"),"prop-portrait-test")],[new("actor","speaker","farm",7,7)],
            [new("scene","actor",0,[],"start",nodes)]);
    private static ValleyNode Node(string id,string? next=null,ValleyChoice[]? choices=null)
        =>new(id,"speaker",new("Line","Zeile"),"neutral",next,choices??[],[]);
    [Fact]
    public void InvalidContentFailsBeforeGameplay()
    {
        Assert.Throws<InvalidDataException>(()=>new ValleyDialogueEngine(Content([Node("start","missing")])));
        Assert.Throws<InvalidDataException>(()=>new ValleyDialogueEngine(Content([Node("start","start")])));
        Assert.Throws<InvalidDataException>(()=>new ValleyDialogueEngine(Content([Node("start"),Node("orphan")])));
        Assert.Throws<InvalidDataException>(()=>new ValleyDialogueEngine(Content([Node("start",choices:[new("choice",new("Yes","Ja"),null,[new("rain",Number:1)],[])])])));
        Assert.Throws<InvalidDataException>(()=>new ValleyDialogueEngine(Content([Node("start"),Node("start")])));
        Assert.NotNull(new ValleyDialogueEngine(Content([Node("start","end"),Node("end")])));
    }
    [Fact]
    public void QuestSignalPersistsUntilQuestConversationStarts()
    {
        var initial=ValleyFarm.New();Assert.False(ValleyDialogueEngine.Default.ActorsIn(initial).Single().QuestAvailable);
        var unlocked=Complete("quiet");Assert.True(ValleyDialogueEngine.Default.ActorsIn(unlocked).Single().QuestAvailable);
        var later=unlocked with {Day=99,Minute=960,Area="lakeside",X=12.5,Z=14.5};
        Assert.True(ValleyDialogueEngine.Default.ActorsIn(later).Single().QuestAvailable);
        var loaded=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(later))!;
        Assert.True(ValleyDialogueEngine.Default.ActorsIn(loaded).Single().QuestAvailable);
        var offered=Talk(loaded);Assert.True(offered.Success);Assert.Equal("first-harvest-request",ValleyDialogueEngine.Default.View(offered.State)!.QuestOffer);
        Assert.False(ValleyDialogueEngine.Default.ActorsIn(offered.State).Single().QuestAvailable);
        Assert.Contains("first-harvest-request",offered.State.Story.SeenQuestOffers);Assert.Empty(loaded.Story.SeenQuestOffers);
        var left=Step(offered.State,"dialogue-leave").State;Assert.False(ValleyDialogueEngine.Default.ActorsIn(left).Single().QuestAvailable);
        var resumed=Talk(left);Assert.Equal("mara-quest-offer",resumed.State.Story.Active!.Scene);
        var complete=Step(Step(resumed.State,"dialogue-choice","accept").State).State;
        Assert.Contains("first-harvest-request-accepted",complete.Story.Memories);
        Assert.NotEqual("mara-quest-offer",Talk(complete).State.Story.Active!.Scene);
    }
    [Fact]
    public void MaraHasACompleteDeterministicDailyRoutine()
    {
        Assert.Null(ValleyNpcRoutine.At("mara",360));
        Assert.Equal(("farm",7,7),Location(480));
        Assert.Equal(("village",17,14),Location(690));
        Assert.Equal(("shop",7,7),Location(765));
        Assert.Equal(("lakeside",12,13),Location(960));
        Assert.Equal(("inn",8,6),Location(1140));
        Assert.Null(ValleyNpcRoutine.At("mara",1380));
        Assert.Null(ValleyNpcRoutine.At("unknown",480));
        static (string,int,int) Location(int minute){var p=ValleyNpcRoutine.At("mara",minute)!;return (p.Area,p.X,p.Z);}
        var changes=0;
        for(int minute=0;minute<1439;minute++)
        {
            var a=ValleyNpcRoutine.At("mara",minute);var b=ValleyNpcRoutine.At("mara",minute+1);
            if(a is not null)
            {
                var map=ValleyMaps.Find(a.Area)!;
                Assert.True(map.Contains(a.X,a.Z));
                Assert.DoesNotContain(map.Tile(a.X,a.Z),new[]{'w','b','s'});
            }
            if(a is null||b is null)continue;
            if(a.Area==b.Area)Assert.InRange(Math.Abs(a.X-b.X)+Math.Abs(a.Z-b.Z),0,1);
            else
            {
                changes++;
                Assert.Contains(ValleyMaps.Find(a.Area)!.Portals,p=>p.X==a.X&&p.Z==a.Z&&p.To==b.Area&&(int)p.ArrivalX==b.X&&(int)p.ArrivalZ==b.Z&&p.IsOpen(minute+1));
            }
        }
        Assert.Equal(8,changes);
    }
    [Fact]
    public void MovingMaraUsesTheActualScheduledTileForTalkAndPersistsThatPose()
    {
        var moving=Enumerable.Range(630,10).Select(m=>ValleyNpcRoutine.At("mara",m)).OfType<ValleyNpcPosition>().First(p=>p.Area=="farm"&&p.X!=7);
        var s=ValleyFarm.New() with {Minute=630,Area="farm",X=moving.X+.5,Z=moving.Z+.5};
        var actor=ValleyDialogueEngine.Default.ActorsIn(s).Single();
        Assert.Equal(11,actor.Route!.Length);
        Assert.Contains(actor.Route!,p=>p is not null&&p.X==moving.X&&p.Z==moving.Z);
        Assert.False(ValleyFarm.Apply(s,new ValleyIntent("talk",X:17,Z:17,Item:"mara",PlayerX:s.X,PlayerZ:s.Z)).Success);
        var open=ValleyFarm.Apply(s,new ValleyIntent("talk",X:moving.X,Z:moving.Z,Item:"mara",PlayerX:s.X,PlayerZ:s.Z));
        Assert.True(open.Success);
        var saved=JsonSerializer.Deserialize<ValleyState>(JsonSerializer.Serialize(open.State))!;
        Assert.True(ValleyFarm.Valid(saved));
        var fixedActor=ValleyDialogueEngine.Default.ActorsIn(saved).Single();
        Assert.Equal(moving.X,fixedActor.X);Assert.Equal(moving.Z,fixedActor.Z);Assert.Null(fixedActor.Route);
        var advanced=Step(saved).State;
        Assert.Equal(saved.Story.Active!.ActorPosition,advanced.Story.Active!.ActorPosition);
        Assert.Equal(630,advanced.Minute);
        Assert.Empty(ValleyDialogueEngine.Default.ActorsIn(s with {Minute=1380}));
        Assert.False(Talk(s with {Minute=1380}).Success);
    }
    [Fact]
    public void QuestMarkerFollowsMaraAcrossAreasAndSurvivesNight()
    {
        var s=Complete("quiet");
        Assert.True(ValleyDialogueEngine.Default.ActorsIn(s).Single().QuestAvailable);
        var later=s with {Minute=960,Area="lakeside"};
        Assert.True(ValleyDialogueEngine.Default.ActorsIn(later).Single().QuestAvailable);
        Assert.Empty(ValleyDialogueEngine.Default.ActorsIn(later with {Area="farm"}));
        Assert.Empty(ValleyDialogueEngine.Default.ActorsIn(later with {Minute=1380}));
        Assert.True(ValleyDialogueEngine.Default.ActorsIn(s with {Day=2}).Single().QuestAvailable);
    }
}
