using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitEncounterTests
{
    private static GambitRun R(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Act(GambitProgress p,string action,int value=-1,int target=-1)=>Gambit.Apply(p,action,value,0,0,0,0,target);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    private static GambitProgress Battle(int id)
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42);
        p=Act(p,"route",0);
        var r=R(p);r.Foes=[new(){Slot=0,Enemy=id,Rules=1,Health=100,MaxHealth=100,IntentScale=100}];
        r.Hand=[0,0,0,0];r.Draw.Clear();r.Discard.Clear();r.Energy=10;r.Block=0;r.Strength=0;r.ClassResource=0;r.ArchetypeTriggers=0;GambitCombat.Sync(r);return p;
    }
    [Fact] public void AllFormationsHaveValidUniqueRostersAndOnlyElitesInEliteRooms()
    {
        Assert.Equal(37,GambitEncounters.Formations.Length);
        Assert.Equal(Enumerable.Range(0,37),GambitEncounters.Formations.Select(x=>x.Id));
        foreach(var f in GambitEncounters.Formations)
        {
            Assert.InRange(f.Enemies.Length,1,3);Assert.Equal(f.Enemies.Length,f.Enemies.Distinct().Count());
            Assert.All(f.Enemies,id=>Assert.InRange(id,0,35));
            if(f.Kind=="elite"){Assert.True(GambitEncounters.IsElite(f.Enemies[0]));Assert.Equal(f.Act,(f.Enemies[0]-30)/2+1);}
            else Assert.DoesNotContain(f.Enemies,GambitEncounters.IsElite);
            if(f.Kind=="boss")Assert.True(GambitEncounters.IsBoss(Assert.Single(f.Enemies)));
        }
        foreach(int act in Enumerable.Range(1,3))
        foreach(string kind in new[]{"battle","elite","boss"})
        {
            var r=Gambit.Start(0,3,0,42);r.Act=act;r.Room=3;r.Phase="battle";r.Elite=kind=="elite";
            var seen=new HashSet<int>();
            for(int i=0;i<32;i++)
            {
                int previous=r.FormationId;GambitEncounters.Spawn(r,kind,n=>i%n);
                Assert.NotEqual(previous,r.FormationId);seen.Add(r.FormationId);
                var formation=GambitEncounters.Formations[r.FormationId];
                Assert.Equal(formation.Enemies,r.Foes.Select(x=>x.Enemy).ToArray());
                Assert.Equal(r.Foes.Sum(x=>x.MaxHealth),r.EnemyHealth);
                Assert.All(r.Foes,x=>Assert.Equal(1,x.Rules));
                Assert.True(GambitCombat.Valid(r));
            }
            Assert.True(seen.Count>=2);
        }
    }
    [Fact] public void SeededOpeningIsStableAndLegacySaveStillUsesOriginalRules()
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42);
        var opened=Act(p,"route",0);Assert.Equal(JsonSerializer.Serialize(opened),JsonSerializer.Serialize(Act(Restore(p),"route",0)));
        Assert.Single(R(opened).Foes);Assert.True(R(opened).FormationId>=0);
        R(p).EncounterVersion=0;var legacy=Act(p,"route",0);Assert.Equal(-1,R(legacy).FormationId);Assert.Equal(0,Assert.Single(R(legacy).Foes).Rules);
    }
    [Theory]
    [InlineData(24,"dealerSummon",2)]
    [InlineData(25,"ash",2)]
    [InlineData(26,"timeLock",3)]
    [InlineData(27,"prism",3)]
    [InlineData(28,"edict",3)]
    [InlineData(29,"finalWager",3)]
    public void GuardianSignatureIsTelegraphedOncePerReachedPhase(int id,string kind,int phases)
    {
        var p=Battle(id);var r=R(p);var f=r.Foes[0];var plan=GambitEnemyBrain.Plan(r,f);
        Assert.Equal(kind,plan.Kind);Assert.Equal(1,plan.Extra);Assert.Equal(phases,GambitEnemyBrain.PhaseCount(id));
        var forecast=Gambit.PreviewEnd(r)!;var n=Act(p,"end");Assert.Equal(forecast.Health,R(n).Health);
        Assert.Equal(JsonSerializer.Serialize(n),JsonSerializer.Serialize(Act(Restore(p),"end")));
        Assert.Equal(1,R(n).Foes[0].MechanicPhase);Assert.Single(R(n).CombatEvents,e=>e.Kind=="guardian");
        Assert.NotEqual(kind,GambitEnemyBrain.Plan(R(n),R(n).Foes[0]).Kind);
        R(n).Foes[0].Health=20;GambitCombat.Sync(R(n));var final=GambitEnemyBrain.Plan(R(n),R(n).Foes[0]);
        Assert.Equal(phases,final.Extra);Assert.Equal(id==24?"dealerCollect":kind,final.Kind);
        var resolved=Act(n,"end");Assert.Equal(phases,R(resolved).Foes[0].MechanicPhase);
    }
    [Fact] public void DealerSummonsWithoutChangingLeaderScaleOrActingOnArrival()
    {
        var p=Battle(24);int hp=R(p).Health;var next=R(Act(p,"end"));
        Assert.Equal(hp,next.Health);Assert.Equal(2,next.Foes.Count);Assert.Equal(100,next.Foes[0].IntentScale);
        Assert.Equal(16,next.Foes[1].Health);Assert.Equal(65,next.Foes[1].IntentScale);
        Assert.True(next.Foes[0].HasSummoned);
    }
    [Fact] public void PrismHalvesOnlyFirstDirectHitAndForecastUsesSameRule()
    {
        var p=Battle(27);var next=Act(p,"end");var r=R(next);
        Assert.Equal(1,r.Foes[0].Ward);Assert.Equal(6,r.Foes[0].Block);
        r.Hand=[0,0];r.Energy=3;
        var forecast=Gambit.Preview(r)[0].Targets[0];var first=Act(next,"play",0,0);var f=R(first).Foes[0];
        Assert.Equal(0,f.Ward);Assert.Equal(2,f.Block);Assert.Equal(100,f.Health);Assert.Equal(4,forecast.BlockLoss);
        var second=Act(first,"play",0,0);Assert.Equal(95,R(second).Foes[0].Health);
    }
    [Fact] public void ClockLockReducesNextTurnEnergyAndFinalPhaseAddsDazed()
    {
        var p=Battle(26);var next=Act(p,"end");Assert.Equal(2,R(next).Energy);Assert.Equal(0,R(next).TimeDebt);
        R(next).Foes[0].Health=30;GambitCombat.Sync(R(next));var final=Act(next,"end");Assert.Equal(1,R(final).Energy);
        Assert.Contains(GambitMechanics.Dazed,R(final).Hand.Concat(R(final).Draw).Concat(R(final).Discard));
    }
    [Fact] public void WagerPenaltyIsConditionalAndPreviewIsExact()
    {
        var p=Act(Battle(29),"end");var r=R(p);Assert.Equal(4,r.GambitPenalty);
        r.CardsThisTurn=3;r.Block=1000;var safe=R(Act(p,"end"));Assert.Equal(r.Health,safe.Health);
        r.CardsThisTurn=4;var forecast=Gambit.PreviewEnd(r)!;var penalized=R(Act(Restore(p),"end"));
        Assert.Equal(r.Health-4,penalized.Health);Assert.Equal(forecast.Health,penalized.Health);Assert.Equal(0,penalized.GambitPenalty);
    }
    [Fact] public void SupportChangesIntentOnlyWhenAHealWouldBeWasted()
    {
        var r=R(Battle(9));var foe=r.Foes[0];Assert.Equal("attack",GambitEnemyBrain.Plan(r,foe).Kind);
        foe.Health=50;GambitCombat.Sync(r);Assert.Equal("heal",GambitEnemyBrain.Plan(r,foe).Kind);
        foe.Rules=0;foe.Health=100;Assert.Equal("heal",GambitEnemyBrain.Plan(r,foe).Kind);
    }
}
