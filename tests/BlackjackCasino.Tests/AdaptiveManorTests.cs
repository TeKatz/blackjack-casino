using BlackjackCasino.Core;
using BlackjackCasino.Core.Manor;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class AdaptiveManorTests : IDisposable
{
    private readonly string folder=Path.Combine(Path.GetTempPath(),"adaptive-manor-"+Guid.NewGuid());
    private static readonly AdaptiveSlotBalanceState Eligible=new() {UnrecoveredLoss=800,NonProfitSpins=16};

    [Theory]
    [InlineData(0,2,4,6,8)]
    [InlineData(9,0,0,0,0)]
    [InlineData(31,0,0,0,0)]
    public void RecoveryUsesLegalStopsAndPreservesEverySpecialCell(int a,int b,int c,int d,int e)
    {
        int[] stops=[a,b,c,d,e];
        var natural=ManorRules.Evaluate(stops,100);
        Assert.Equal(0m,natural.Payout);
        var state=State(200);
        var machine=new ManorSession(state,Draws(stops),adaptiveBalance:true);
        ManorSpin result=machine.Start(100);
        Assert.True(result.Payout>100m && result.Payout<=500m);
        Assert.False(state.CycleActive);
        Assert.Null(state.CycleAssistance);
        var checkedResult=ManorRules.Evaluate(result.Stops,100,false,result.PaytableVersion);
        Assert.Equal(result.Cells,checkedResult.Cells);
        Assert.Equal(result.Wins,checkedResult.Wins);
        Assert.Equal(result.Payout,checkedResult.Payout);
        for(int i=0;i<15;i++)
            if(natural.Cells[i] is ManorSymbol.Wild or ManorSymbol.Scatter or ManorSymbol.Bonus
                || result.Cells[i] is ManorSymbol.Wild or ManorSymbol.Scatter or ManorSymbol.Bonus)
                Assert.Equal(natural.Cells[i],result.Cells[i]);
        Assert.Equal(200m-100m+result.Payout,state.Bankroll);
        Assert.Equal(1L,state.Statistics.PaidSpins);
        var ledger=state.Statistics.AdaptiveBalance!;
        Assert.Equal(1L,ledger.PaidSpins);
        Assert.Equal(1L,ledger.AssistedSpins);
        Assert.Equal(0m,ledger.NaturalReturned);
        Assert.Equal(result.Payout,ledger.EffectiveReturned);
        Assert.Equal(900m-result.Payout,ledger.UnrecoveredLoss);
    }

    [Fact]
    public void NaturalWinAndBaselineCallsRemainUnchanged()
    {
        int[] winning=[0,0,0,0,0];
        var original=ManorRules.Evaluate(winning,100);
        Assert.True(original.Payout>0m);
        var state=State(200);
        var result=new ManorSession(state,Draws(winning),adaptiveBalance:true).Start(100);
        Assert.Equal(original.Stops,result.Stops);
        Assert.Equal(original.Payout,result.Payout);
        Assert.Equal(0L,state.Statistics.AdaptiveBalance!.AssistedSpins);
        var baseline=State(200);
        Assert.Equal(0m,new ManorSession(baseline,Draws([0,2,4,6,8])).Start(100).Payout);
        Assert.Equal(Eligible,baseline.Statistics.AdaptiveBalance);
    }

    [Fact]
    public void CombinedRunAndFreeSpinsSettleExactlyOnceAcrossCheckpointRecovery()
    {
        int[] stops=Enumerable.Range(0,5).Select(reel=>Enumerable.Range(0,64).First(stop=>
            Enumerable.Range(0,3).Any(row=>ManorRules.SymbolAt(reel,stop,row)==
                (reel<2 ? ManorSymbol.Bonus : ManorSymbol.Scatter)))).ToArray();
        var prefs=new AppPreferences {Bankroll=200,ManorBet=100};
        var profile=new PlayerProfileState {SlotTrackingVersion=1};
        profile.Manor.AdaptiveBalance=Eligible;
        var store=new ManorPersistence(folder);
        using var progression=new PlayerProgressionController(profile);
        int index=0;
        var controller=new ManorController(prefs,200,progression,_=>{},store,max=>max==16?2:stops[index++%5]);
        var modern=new ManorModernGameService(controller);
        modern.Execute(new ManorPreviewProtocol.Command("spin.paid","paid",0,100));
        Assert.Equal(stops,controller.State.LastSpin!.Stops);
        Assert.Equal(8,controller.State.FreeSpinsRemaining);
        Assert.NotNull(controller.State.Run);
        Assert.Equal(0m,controller.State.CycleAssistance!.Value);
        Assert.Equal(Eligible,controller.State.Statistics.AdaptiveBalance);
        modern.Execute(new ManorPreviewProtocol.Command("run.auto","run",1));
        Assert.True(controller.State.CycleActive);
        Assert.Equal(Eligible,controller.State.Statistics.AdaptiveBalance);
        var saved=store.Load()!;
        using var resumedProgression=new PlayerProgressionController(saved.Profile);
        var resumed=new ManorController(saved.Preferences,saved.Machine.Bankroll,resumedProgression,_=>{},store,_=>0);
        var service=new ManorModernGameService(resumed);
        for(int i=0;i<8;i++)
        {
            var command=new ManorPreviewProtocol.Command("spin.free","free-"+i,resumed.State.Revision);
            service.Execute(command);
            service.Execute(command); // Lost response must not settle or count twice.
            if(i<7) Assert.Equal(Eligible,resumed.State.Statistics.AdaptiveBalance);
        }
        Assert.False(resumed.State.CycleActive);
        Assert.Null(resumed.State.CycleAssistance);
        var ledger=resumed.State.Statistics.AdaptiveBalance!;
        Assert.Equal(1L,ledger.PaidSpins);
        Assert.Equal(0L,ledger.AssistedSpins);
        Assert.Equal(100m,ledger.TotalWagered);
        Assert.Equal(resumed.State.CycleReturned,ledger.NaturalReturned);
        Assert.Equal(ledger.NaturalReturned,ledger.EffectiveReturned);
        Assert.Equal(200m-100m+ledger.EffectiveReturned,resumed.State.Bankroll);
        var final=store.Load()!;
        Assert.Equal(ledger,final.Profile.Manor.AdaptiveBalance);
        Assert.Equal(ledger,final.Machine.Statistics.AdaptiveBalance);
        Assert.Null(final.Machine.CycleAssistance);
    }

    [Fact]
    public void LegacyPendingCycleDoesNotInventHistoricalStakeOrAssistance()
    {
        var state=State(200);
        state.CycleActive=true;
        state.CycleId=Guid.NewGuid();
        state.Bet=100;
        state.PaytableVersion=1;
        state.FreeSpinsRemaining=1;
        var machine=new ManorSession(state,_=>0,adaptiveBalance:true);
        Assert.Equal(1,machine.SpinFree().PaytableVersion);
        Assert.False(state.CycleActive);
        Assert.Equal(Eligible,state.Statistics.AdaptiveBalance);
    }

    [Fact]
    public void AssistedCheckpointReloadKeepsLegalStopsAndDoesNotRepeatCredit()
    {
        var prefs=new AppPreferences {Bankroll=200,ManorBet=100};
        var profile=new PlayerProfileState {SlotTrackingVersion=1};
        profile.Manor.AdaptiveBalance=Eligible;
        using var progression=new PlayerProgressionController(profile);
        var store=new ManorPersistence(folder);
        var controller=new ManorController(prefs,200,progression,_=>{},store,Draws([0,2,4,6,8]));
        var cmd=new ManorPreviewProtocol.Command("spin.paid","recover-spin",0,100);
        new ManorModernGameService(controller).Execute(cmd);
        var saved=store.Load()!;
        Assert.Equal(1L,saved.Profile.Manor.AdaptiveBalance!.AssistedSpins);
        using var reopenedProgression=new PlayerProgressionController(saved.Profile);
        var reopened=new ManorController(saved.Preferences,saved.Machine.Bankroll,reopenedProgression,_=>{},store,_=>throw new Exception("No draw"));
        new ManorModernGameService(reopened).Execute(cmd);
        Assert.Equal(saved.Machine.Bankroll,reopened.State.Bankroll);
        Assert.Equal(saved.Profile.Manor.AdaptiveBalance,reopened.State.Statistics.AdaptiveBalance);
    }

    private static ManorSessionState State(decimal bankroll)=>new()
    {
        Bankroll=bankroll,Statistics=new ManorStatistics {AdaptiveBalance=Eligible}
    };
    private static Func<int,int> Draws(IEnumerable<int> stops)
    {
        var queue=new Queue<int>(stops);
        return _=>queue.Dequeue();
    }
    public void Dispose() {if(Directory.Exists(folder)) Directory.Delete(folder,true);}
}
