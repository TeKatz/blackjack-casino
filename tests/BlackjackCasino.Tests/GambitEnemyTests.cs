using System.Text.Json;
using BlackjackCasino.Core.Gambit;

namespace BlackjackCasino.Tests;
public sealed class GambitEnemyTests
{
    private static GambitRun Run(GambitProgress p)=>p.Run??throw new InvalidOperationException();
    private static GambitProgress Battle(params int[] ids)
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42);
        var entered=Gambit.Apply(p,"route",0,0,0,0,0);var r=Run(entered);
        r.Foes=ids.Select((id,i)=>new GambitFoe{Slot=i,Enemy=id,Health=100,MaxHealth=100}).ToList();
        r.Hand=[0,0,0,0];r.Energy=10;r.Block=0;GambitCombat.Sync(r);
        return entered;
    }
    private static GambitProgress End(GambitProgress p)=>Gambit.Apply(p,"end",-1,0,0,0,0);
    private static GambitProgress Play(GambitProgress p,int target=0)=>Gambit.Apply(p,"play",0,0,0,0,0,target);
    [Fact] public void AllThirtyEnemiesHaveDeterministicProfilesAndBossPhases()
    {
        Assert.Equal(36,GambitEnemyBrain.Profiles.Length);
        var signatures=new HashSet<string>();
        for(int id=0;id<30;id++)
        {
            var r=Run(Battle(id));var f=r.Foes[0];var kinds=new List<string>();
            for(int turn=1;turn<=12;turn++)
            {
                r.Turn=turn;var plan=GambitEnemyBrain.Plan(r,f);
                Assert.NotEqual("none",plan.Kind);Assert.True(plan.Amount>=0);Assert.Equal(plan,GambitEnemyBrain.Plan(r,f));
                kinds.Add(plan.Kind);
            }
            signatures.Add(string.Join(",",kinds));
            if(id<24)continue;
            f.Health=20;Assert.Equal(GambitEnemyBrain.PhaseCount(id),GambitEnemyBrain.Phase(f));
            var finalKinds=new List<string>();
            for(int turn=1;turn<=12;turn++){r.Turn=turn;finalKinds.Add(GambitEnemyBrain.Plan(r,f).Kind);}
            Assert.NotEqual(string.Join(",",kinds),string.Join(",",finalKinds));
        }
        Assert.True(signatures.Count>=22);
    }
    [Fact] public void SummonIsBoundedPersistedAndDoesNotAttackOnArrival()
    {
        var p=Battle(0);var r=Run(p);int hp=r.Health;
        Assert.Equal("summon",GambitCombat.View(r)[0].Intent);
        var next=End(p);var after=Run(next);
        Assert.Equal(hp,after.Health);Assert.Equal(2,after.Foes.Count);Assert.True(after.Foes[0].HasSummoned);
        Assert.Equal(10,after.Foes[1].Health);Assert.Equal(1,after.Foes[1].Slot);
        after.Turn=5;Assert.Equal("attack",GambitEnemyBrain.Plan(after,after.Foes[0]).Kind);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(next));
        Assert.True(Gambit.Valid(restored));Assert.Equal(JsonSerializer.Serialize(next),JsonSerializer.Serialize(restored));
    }
    [Fact] public void GroupProtectionSurvivesLaterAllyActionAndHealingCannotRevive()
    {
        var p=Battle(2,1);var after=Run(End(p));
        Assert.True(after.Foes[0].Block>0);Assert.True(after.Foes[1].Block>0);
        var heal=Battle(9,8,7);var r=Run(heal);r.Foes[1].Health=50;r.Foes[2].Health=0;GambitCombat.Sync(r);
        var plan=GambitEnemyBrain.Plan(r,r.Foes[0]);Assert.Equal("heal",plan.Kind);
        var result=Run(End(heal));Assert.Equal(50+plan.Amount,result.Foes[1].Health);Assert.Equal(0,result.Foes[2].Health);
    }
    [Fact] public void FrostChangesActualCostOnceAndPoisonTicksNextEnd()
    {
        var p=Battle(18);var frozen=End(p);var r=Run(frozen);Assert.Equal(1,r.Frost);
        r.Hand=[0,0];r.Energy=1;
        Assert.Throws<ArgumentException>(()=>Play(frozen));r.Energy=3;
        var next=Play(frozen);Assert.Equal(1,Run(next).Energy);Assert.Equal(0,Run(next).Frost);
        Assert.Equal(0,Run(Play(next)).Energy);
        var venom=Battle(10);var v=End(venom);var vr=Run(v);Assert.Equal(2,vr.PlayerPoison);
        vr.Block=100;int hp=vr.Health;var later=Run(End(v));Assert.Equal(hp-2,later.Health);Assert.Equal(1,later.PlayerPoison);
    }
    [Fact] public void MirrorReflectsOnceAndJudgmentTracksCardsPlayed()
    {
        var p=End(Battle(8));var r=Run(p);r.Hand=[0,0];r.Energy=3;int hp=r.Health;
        Assert.Equal(4,r.Foes[0].Reflect);var hit=Play(p);Assert.Equal(hp-4,Run(hit).Health);Assert.Equal(0,Run(hit).Foes[0].Reflect);
        Assert.Equal(hp-4,Run(Play(hit)).Health);
        var judgment=Battle(15);var j=Run(judgment);int before=GambitEnemyBrain.Plan(j,j.Foes[0]).Amount;
        var played=Run(Play(judgment));Assert.Equal(before+2,GambitEnemyBrain.Plan(played,played.Foes[0]).Amount);
    }
    [Fact] public void PreviewMatchesResolvedDoubleStrikeAndWeakness()
    {
        var p=Battle(3);var r=Run(p);r.Foes[0].Weak=1;r.Block=2;
        int hp=r.Health;var plan=GambitEnemyBrain.Plan(r,r.Foes[0]);
        Assert.Equal("double",plan.Kind);Assert.Equal(2,plan.Hits);Assert.Equal(plan.Amount,GambitCombat.View(r)[0].IntentAmount);
        var after=Run(End(p));Assert.Equal(hp-Math.Max(0,plan.Amount*2-2),after.Health);
    }
    [Fact] public void PoisonDoesNotChangeTheAlreadyTelegraphedBossAction()
    {
        var p=Battle(25);var r=Run(p);r.Foes[0].Health=51;r.Foes[0].Poison=2;GambitCombat.Sync(r);
        var plan=GambitEnemyBrain.Plan(r,r.Foes[0]);Assert.Equal("poison",plan.Kind);
        var after=Run(End(p));Assert.Equal(2,GambitEnemyBrain.Phase(after.Foes[0]));Assert.Equal(plan.Extra,after.PlayerPoison);
    }
}
