using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Gambit;
using System.Text.Json;

namespace BlackjackCasino.Tests;
public sealed class GambitEndgameTests
{
    private static GambitRun R(GambitProgress p)=>p.Run!;
    private static GambitProgress Act(GambitProgress p,string action,int value=-1,int target=-1)=>Gambit.Apply(p,action,value,0,0,0,0,target);
    private static GambitProgress Restore(GambitProgress p)=>JsonSerializer.Deserialize<GambitProgress>(JsonSerializer.Serialize(p))!;
    private static GambitProgress CampaignVictory(int challenge=-1,bool legacy=true)
    {
        var p=Gambit.Apply(new(),"start",-1,0,0,0,42,legacy:legacy,challenge:challenge);var r=R(p);
        var nodes=GambitMap.Nodes(r);var chain=new List<GambitMapNode>{nodes.Single(n=>n.Act==3&&n.Kind=="boss")};
        while(chain[0].Id/3>0)chain.Insert(0,nodes.First(n=>n.Next.Contains(chain[0].Id)));
        r.Act=3;r.Room=8;r.Path=chain.Select(n=>n.Kind).ToList();r.MapTrail=chain.Select(n=>n.Id).ToList();
        r.Phase="reward";r.Routes.Clear();r.Offers.Clear();r.Enemy=29;r.GuardiansWon=[24,26,29];r.Victories=10;
        return Act(p,"reward");
    }
    private static GambitProgress Kill(GambitProgress p)
    {
        var r=R(p);foreach(var foe in r.Foes){foe.Health=1;foe.Block=0;foe.Ward=0;foe.Reflect=0;}
        GambitCombat.Sync(r);r.Hand=[11];r.Energy=10;r.Weak=0;r.Strength=50;
        return Act(p,"play",0,0);
    }
    private static GambitProgress ResolveEquipment(GambitProgress p)
    {
        if(R(p).PendingRelic>=0)p=Act(p,"relicChoice",-1);
        if(R(p).PendingPotion>=0)p=Act(p,"potionChoice",-1);
        return p;
    }
    [Fact] public void AllTwelveStagesPreserveOriginalWinAndPersistHistory()
    {
        var won=CampaignVictory();Assert.True(GambitEndgame.CanEnter(R(won)));
        var p=Act(won,"gauntletStart",0);long xp=won.Career.TotalXp;
        Assert.Equal(1,p.Career.Gauntlets);Assert.Equal(1,p.Wins);Assert.Equal(1,R(p).GauntletStage);
        for(int stage=1;stage<=12;stage++)
        {
            Assert.Equal(stage,R(p).GauntletStage);Assert.Equal(stage-1,R(p).GauntletCleared);Assert.Equal("battle",R(p).Phase);
            Assert.Equal(GambitEndgame.Kind(stage),GambitEncounters.Formations[R(p).FormationId].Kind);
            Assert.True(Gambit.Valid(p));Assert.Throws<ArgumentException>(()=>Act(p,"gauntletStart",0));
            p=Kill(Restore(p));Assert.Equal("reward",R(p).Phase);Assert.Equal(stage,R(p).GauntletCleared);
            Assert.Equal(stage,p.Career.BestGauntlet);Assert.Equal(stage,p.Career.GauntletBattles);
            Assert.Equal(1,p.Wins);Assert.Equal(xp,p.Career.TotalXp);
            p=ResolveEquipment(p);p=Act(Restore(p),"reward");
        }
        Assert.Equal("completed",R(p).GauntletOutcome);Assert.Equal("won",R(p).Phase);
        Assert.Equal(1,p.Career.GauntletWins);Assert.Equal(1,p.Career.Finished);Assert.Equal(1,p.Career.Mastery[0].Wins);Assert.Equal(won.Battles+12,p.Battles);
        var history=Assert.Single(p.Career.History);Assert.Equal("won",history.Outcome);Assert.Equal(12,history.GauntletCleared);Assert.Equal("completed",history.GauntletOutcome);
        Assert.Throws<ArgumentException>(()=>Act(Restore(p),"gauntletStart",0));Assert.Throws<ArgumentException>(()=>Act(p,"reward"));
        var profile=new PlayerProfileState{GambitRecords=GambitLegacy.Snapshot(p)};var service=new ProgressionService(profile);
        Assert.True(service.ClaimChallenge("gambit-gauntlet-12").Success);Assert.Contains("title-gambit-beyond",profile.OwnedCosmeticIds);
        Assert.False(service.ClaimChallenge("gambit-gauntlet-12").Success);
    }
    [Fact] public void RetiringAndDyingNeverChangeCampaignOutcomeOrAwardAnotherWin()
    {
        var won=CampaignVictory();var entered=Act(won,"gauntletStart",0);
        var retreat=Act(ResolveEquipment(Kill(Restore(entered))),"gauntletRetire");
        Assert.Equal("retired",R(retreat).GauntletOutcome);Assert.Equal(1,retreat.Wins);Assert.Equal(1,retreat.Career.Finished);Assert.Equal(0,retreat.Career.GauntletWins);
        var p=Restore(entered);R(p).Health=1;R(p).PlayerPoison=2;R(p).Relics.Remove(54);
        var defeated=Act(p,"end");Assert.Equal("lost",R(defeated).Phase);Assert.Equal("defeated",R(defeated).GauntletOutcome);Assert.Equal(1,defeated.Wins);Assert.Equal(0,defeated.Career.Defeats);
        Assert.Equal("won",Assert.Single(defeated.Career.History).Outcome);
        Assert.False(GambitEndgame.CanEnter(R(CampaignVictory(0))));Assert.False(GambitEndgame.CanEnter(R(CampaignVictory(legacy:false))));
    }
    [Fact] public void PaidRecoveryIsOneUsePerStageAndNativePricesAreEnforced()
    {
        var p=ResolveEquipment(Kill(Act(CampaignVictory(),"gauntletStart",0)));R(p).Health=20;R(p).Gold=100;
        int price=GambitEndgame.HealPrice(R(p));Assert.True(GambitEndgame.CanHeal(R(p)));
        var recovered=Act(Restore(p),"gauntletHeal");Assert.Equal(32,R(recovered).Health);Assert.Equal(100-price,R(recovered).Gold);
        Assert.Equal(p.Career.GoldSpent+price,recovered.Career.GoldSpent);
        Assert.Throws<ArgumentException>(()=>Act(recovered,"gauntletHeal"));Assert.False(R(Act(recovered,"reward")).GauntletHealed);
    }
    [Fact] public void BalanceChangesAreVersionedAndNewDecksAreValid()
    {
        for(int h=0;h<4;h++)for(int s=0;s<3;s++)
        {
            var old=Gambit.Start(h,0,s,42);var next=Gambit.Start(h,0,s,42,true);
            Assert.Equal(GambitArchetypes.Get(h,s).Deck,old.Deck);
            Assert.Equal(GambitEndgame.Catalog(true)[h*3+s].Deck,next.Deck);Assert.Equal(10,next.Deck.Count);
            Assert.All(next.Deck,id=>Assert.Equal(h,GambitCards.Get(id).Hero));
        }
        var apothecary=Gambit.Start(3,0,1,42,true);Assert.Equal(3,GambitArchetypes.Neutralize(apothecary));
        Assert.Equal(5,GambitArchetypes.Neutralize(Gambit.Start(3,0,1,42)));
    }
}
