using System.Text.Json;
using BlackjackCasino.Core.Gambit;
namespace BlackjackCasino.Tests;
public sealed class GambitTests
{
    [Fact] public void CatalogAndAllStarterDecksAreComplete()
    {
        Assert.Equal(160,GambitCatalog.Cards.Length);Assert.Equal(73,GambitCatalog.Relics.Length);Assert.Equal(36,GambitCatalog.Enemies.Length);Assert.Equal(20,GambitCatalog.Events.Length);
        for(int h=0;h<4;h++)for(int s=0;s<3;s++)for(int d=0;d<8;d++){var r=Gambit.Start(h,d,s,42);Assert.Equal(10,r.Deck.Count);Assert.All(r.Deck,c=>Assert.Equal(h,GambitCards.Get(c).Hero));Assert.True(Gambit.Valid(new(){Run=r}));}
    }
    [Fact] public void DeterministicBattleAndSaveRoundTrip()
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42);
        var entered=Gambit.Apply(p,"route",0,0,0,0,0);
        Assert.Equal("battle",entered.Run!.Phase);Assert.Equal(5,entered.Run.Hand.Count);Assert.Equal("route",p.Run!.Phase);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(entered))!;
        Assert.True(Gambit.Valid(restored));
        var a=Gambit.Apply(entered,"play",0,0,0,0,0);var b=Gambit.Apply(restored,"play",0,0,0,0,0);
        Assert.Equal(JsonSerializer.Serialize(a),JsonSerializer.Serialize(b));Assert.Equal(1,a.CardsPlayed);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(a,"play",100,0,0,0,0));
    }
    [Fact] public void RewardsAdvanceActsAndFinalBossWinsExactlyOnce()
    {
        var r=Gambit.Start(0,0,0,42);r.WorldVersion=0;r.MapSeed=null;r.Routes.Clear();r.Act=3;r.Room=6;r.Path=Enumerable.Range(0,18).Select(i=>i%6==5?"boss":"battle").ToList();r.Phase="reward";r.Offers=[1,2,3];
        var p=new GambitProgress{Run=r,Runs=1};
        var won=Gambit.Apply(p,"reward",0,0,0,0,0);
        Assert.Equal("won",won.Run!.Phase);Assert.Equal(1,won.Wins);Assert.Equal(11,won.Run.Deck.Count);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(won,"reward",0,0,0,0,0));
    }
    [Fact] public void ShopRejectsUnaffordableAndRestUpgradeIsPersisted()
    {
        var r=Gambit.Start(1,0,0,5);r.WorldVersion=0;r.MapSeed=null;r.Routes.Clear();r.Room=2;r.Path=["battle","shop"];r.Phase="shop";r.Gold=0;r.Offers=[22,23,24];
        var p=new GambitProgress{Run=r,Runs=1};Assert.Throws<ArgumentException>(()=>Gambit.Apply(p,"buy",0,0,0,0,0));
        r.Phase="rest";r.Path[1]="rest";var upgraded=Gambit.Apply(p,"upgrade",0,0,0,0,0);Assert.Equal(r.Deck[0]+80,upgraded.Run!.Deck[0]);Assert.Equal("route",upgraded.Run.Phase);
    }

    [Fact] public void MapIsStableAndEveryLaneCanReachItsActBoss()
    {
        for(uint seed=0;seed<64;seed++)
        {
            var r=Gambit.Start(0,0,0,seed);r.WorldVersion=1;r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();var graph=GambitMap.Nodes(r);
            Assert.Equal(66,graph.Length);Assert.Equal(66,graph.Select(n=>n.Id).Distinct().Count());
            Assert.Equal(3,graph.Count(n=>n.Kind=="boss"));
            Assert.All(graph.Where(n=>n.Room==3),n=>Assert.Contains(n.Kind,new[]{"battle","elite"}));
            Assert.All(graph.Where(n=>n.Id/3<23),n=>Assert.NotEmpty(n.Next));
            foreach(var node in graph)
            {
                var visited=new HashSet<int>();var queue=new Queue<int>();queue.Enqueue(node.Id);
                while(queue.TryDequeue(out int id)){if(!visited.Add(id))continue;foreach(int next in graph.Single(n=>n.Id==id).Next)queue.Enqueue(next);}
                Assert.Contains(graph.Single(n=>n.Act==node.Act&&n.Room==8).Id,visited);
            }
            string original=JsonSerializer.Serialize(graph);r.Seed+=123u;
            Assert.Equal(original,JsonSerializer.Serialize(GambitMap.Nodes(r)));
        }
        Assert.NotEqual(JsonSerializer.Serialize(GambitMap.Nodes(Gambit.Start(0,0,0,42))),JsonSerializer.Serialize(GambitMap.Nodes(Gambit.Start(0,0,0,43))));
    }
    [Fact] public void RouteNodeMustBeConnectedAndPersisted()
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42);
        var map=GambitMap.View(p.Run!);Assert.Equal(3,map.Reachable.Length);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(p,"routeNode",17,0,0,0,0));
        int left=map.Reachable[0];var entered=Gambit.Apply(p,"routeNode",left,0,0,0,0);
        Assert.Equal(left,Assert.Single(entered.Run!.MapTrail));
        Assert.Empty(p.Run!.MapTrail);
        var save=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(entered))!;
        Assert.True(Gambit.Valid(save));
        Assert.Equal(JsonSerializer.Serialize(GambitMap.View(entered.Run)),JsonSerializer.Serialize(GambitMap.View(save.Run!)));
        var reward=save.Run!;reward.Phase="reward";reward.Offers=[];
        var route=Gambit.Apply(save,"reward",-1,0,0,0,0);
        var routeRun=route.Run ?? throw new InvalidOperationException("Expected an active run after reward.");
        var available=GambitMap.View(routeRun).Reachable;
        Assert.Equal(2,available.Length);Assert.DoesNotContain(5,available);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(route,"routeNode",5,0,0,0,0));
        var corrupt=routeRun.Copy();corrupt.MapTrail[0]=17;Assert.False(Gambit.Valid(route with {Run=corrupt}));
    }
    [Fact] public void LegacyRouteMigratesWithoutChangingExistingChoices()
    {
        var r=Gambit.Start(2,0,0,99);r.WorldVersion=0;r.MapSeed=null;r.Act=2;r.Room=3;
        r.Path=["battle","rest","battle","shop","rest","boss","battle","event","rest"];r.Routes=["battle","shop"];
        var p=new GambitProgress{Run=r,Runs=1};Assert.True(Gambit.Valid(p));
        var view=GambitMap.View(r);Assert.Null(r.MapSeed);Assert.Equal(9,view.Start);Assert.Equal(2,view.Reachable.Length);
        Assert.Equal(r.Routes,view.Reachable.Select(id=>view.Nodes.Single(n=>n.Id==id).Kind));
        var next=Gambit.Apply(p,"routeNode",view.Reachable[1],0,0,0,0);
        Assert.Equal("shop",next.Run!.Phase);Assert.Equal(10,next.Run.Path.Count);Assert.Equal(9,next.Run.MapStart);
        Assert.Equal(view.Reachable[1],Assert.Single(next.Run.MapTrail));Assert.True(Gambit.Valid(next));
    }

    private static GambitProgress Group(int hero=0)
    {
        var p=Gambit.Apply(new(),"start",-1,hero,0,0,42);
        var entered=Gambit.Apply(p,"route",0,hero,0,0,0);
        var r=entered.Run ?? throw new InvalidOperationException("Missing encounter.");
        r.ClassVersion=0;r.EquipmentVersion=0;r.ArchetypeTriggers=0;GambitCombat.Spawn(r,0,2,1);r.Energy=3;r.Hand=[0,11,22];r.Block=0;
        return entered;
    }
    [Fact] public void TargetedDamageAndAreaDamageAreIndependent()
    {
        var p=Group();var original=p.Run ?? throw new InvalidOperationException();
        int a=original.Foes[0].Health,b=original.Foes[1].Health;
        var hit=Gambit.Apply(p,"play",0,0,0,0,0,1);
        var r=hit.Run ?? throw new InvalidOperationException();
        Assert.Equal(a,r.Foes[0].Health);Assert.Equal(b-7,r.Foes[1].Health);
        Assert.Equal(b,original.Foes[1].Health);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(p,"play",0,0,0,0,0,99));
        original.Foes[0].Health=1;original.Foes[1].Health=1;GambitCombat.Sync(original);
        var won=Gambit.Apply(p,"play",1,0,0,0,0);
        var final=won.Run ?? throw new InvalidOperationException();
        Assert.Equal("reward",final.Phase);Assert.All(final.Foes,f=>Assert.Equal(0,f.Health));Assert.Equal(1,won.Battles);
    }
    [Fact] public void SingleKillDoesNotAwardVictoryAndDeadTargetsAreRejected()
    {
        var p=Group();var r=p.Run ?? throw new InvalidOperationException();
        r.Foes[0].Health=1;r.Foes[1].Health=1;GambitCombat.Sync(r);
        var hit=Gambit.Apply(p,"play",0,0,0,0,0,0);
        var after=hit.Run ?? throw new InvalidOperationException();
        Assert.Equal("battle",after.Phase);Assert.Equal(0,hit.Battles);Assert.Equal(0,after.Foes[0].Health);
        Assert.Equal(22,after.Hand[1]);
        Assert.Throws<ArgumentException>(()=>Gambit.Apply(hit,"play",1,0,0,0,0,0));
        var area=Gambit.Apply(hit,"play",0,0,0,0,0,0);
        Assert.Equal("reward",area.Run?.Phase);
        var restored=JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(hit));
        Assert.True(Gambit.Valid(restored));Assert.Equal(JsonSerializer.Serialize(hit),JsonSerializer.Serialize(restored));
    }
    [Fact] public void EnemyAttacksConsumeSharedBlockAndPoisonIsPerFoe()
    {
        var p=Group();var r=p.Run ?? throw new InvalidOperationException();
        r.Foes[0].Enemy=0;r.Foes[1].Enemy=1;r.Turn=3;r.Foes[1].Poison=2;r.Block=5;GambitCombat.Sync(r);
        int hp=r.Health,foeHp=r.Foes[1].Health;
        int total=GambitCombat.View(r).Sum(f=>f.Intent=="guard"?0:f.IntentAmount);
        var result=Gambit.Apply(p,"end",-1,0,0,0,0);var after=result.Run ?? throw new InvalidOperationException();
        Assert.Equal(hp-Math.Max(0,total-5),after.Health);
        Assert.Equal(foeHp-2,after.Foes[1].Health);Assert.Equal(1,after.Foes[1].Poison);Assert.Equal(0,after.Foes[0].Poison);
    }
    [Fact] public void LegacySingleEnemyEncounterMigratesWithoutChangingHealth()
    {
        var p=Group();var r=p.Run ?? throw new InvalidOperationException();
        r.Foes.Clear();r.Enemy=0;r.EnemyHealth=25;r.EnemyMaxHealth=30;r.EnemyBlock=2;r.EnemyPoison=3;
        Assert.True(Gambit.Valid(p));Assert.Equal(25,Assert.Single(GambitCombat.View(r)).Health);Assert.Empty(r.Foes);
        var played=Gambit.Apply(p,"play",0,0,0,0,0);
        var after=played.Run ?? throw new InvalidOperationException();
        Assert.Equal(20,Assert.Single(after.Foes).Health);Assert.Equal(3,after.Foes[0].Poison);
    }
}
