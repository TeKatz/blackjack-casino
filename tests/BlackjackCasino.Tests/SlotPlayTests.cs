using BlackjackCasino.Core;

namespace BlackjackCasino.Tests;

public sealed class SlotPlayTests
{
    [Theory]
    [InlineData(10)] [InlineData(25)] [InlineData(50)] [InlineData(100)]
    public void FiniteAutoBudgetCannotOverlapAndStopsExactlyAtBudget(int count)
    {
        var play=new SlotPlayController(); play.StartAuto(new(){Count=count});
        for(int i=0;i<count;i++)
        {
            Assert.True(play.TryBegin(true,1_000,25));
            Assert.False(play.TryBegin(true,1_000,25));
            Assert.Equal(count-i-1,play.Remaining);
            play.Complete(1_000,false,false);
        }
        Assert.False(play.CanAutoStart); Assert.False(play.TryBegin(true,1_000,25));
    }
    [Fact]
    public void StopIsImmediateDuringFeatureAndNeverStartsAgainByItself()
    {
        var play=new SlotPlayController(); Assert.False(play.AutoActive);
        play.StartAuto(new(){Count=-1}); Assert.True(play.TryBegin(true,100,5));
        play.Pause(); Assert.False(play.CanAutoStart); Assert.Equal(-1,play.Remaining);
        play.CancelAuto(); Assert.False(play.AutoActive);
        play.Resume(); play.Complete(100,false,true); Assert.False(play.CanAutoStart);
        Assert.True(play.TryBegin(false,100,5));
    }
    [Fact]
    public void AutoStopsOnConfiguredWinBonusOrFloorWithoutAnotherWager()
    {
        foreach(var settings in new[]{new AutoSpinSettings {Count=10,StopOnBigWin=true},new AutoSpinSettings{Count=10,StopOnBonus=true}})
        {
            var play=new SlotPlayController(); play.StartAuto(settings); Assert.True(play.TryBegin(true,100,5));
            play.Complete(100,settings.StopOnBigWin,settings.StopOnBonus); Assert.False(play.AutoActive);
        }
        var floor=new SlotPlayController(); floor.StartAuto(new(){Count=-1,MinimumBalance=90});
        Assert.False(floor.TryBegin(true,100,25)); Assert.False(floor.Busy); Assert.False(floor.AutoActive);
    }
    [Fact]
    public void LiveStopConditionsAndSelectingOffApplyWithoutRestartingTheBudget()
    {
        var play=new SlotPlayController(); play.StartAuto(new(){Count=25});
        Assert.True(play.TryBegin(true,100,1));
        play.UpdateSettings(new(){Count=25,StopOnBonus=true});
        Assert.Equal(24,play.Remaining);
        play.Complete(100,false,true); Assert.False(play.AutoActive);
        play.StartAuto(new(){Count=-1}); play.UpdateSettings(new(){Count=0}); Assert.False(play.CanAutoStart);
    }

    [Fact]
    public void InvalidSavedConfigurationIsSanitizedButNeverActivatesAuto()
    {
        var settings=new AutoSpinSettings {Count=-7,MinimumBalance=-5};
        Assert.Equal(0,settings.Sanitize().Count); Assert.Equal(0,settings.Sanitize().MinimumBalance);
        var play=new SlotPlayController(); play.StartAuto(settings); Assert.False(play.AutoActive);
    }

    [Fact]
    public void FrankensteinPaysOnlyTheBestSubstitutionPerLineAndNeverSubstitutesACoil()
    {
        var grid = Enumerable.Repeat(LabSymbol.Coil, 15).ToArray();
        grid[0] = grid[1] = grid[2] = LabSymbol.Heart;
        grid[3] = LabSymbol.Ace;
        var hit = Assert.Single(Frankenstein.Evaluate(grid, 10m));
        Assert.Equal(LabSymbol.Creature, hit.Symbol);
        Assert.Equal(60m, hit.Amount);
        Assert.Equal(3, hit.Count);
        Assert.Throws<ArgumentOutOfRangeException>(() => Frankenstein.Spin(9m, 10m, new()));
    }

    [Fact]
    public void FrankensteinLocksChargesResetsAttemptsAndSettlesOnce()
    {
        int calls = 0;
        int Draw(int bound)
        {
            if (bound == 100) return 40;
            int n = calls++;
            if (n < 15) return n < 3 ? 999 : 0;
            return n == 27 ? 0 : 999;
        }
        var spin = Frankenstein.Spin(100m, 5m, new(), Draw);
        Assert.Equal(new[] { 3, 2, 3, 2, 1, 0 }, spin.Pulses.Select(p => p.Remaining).ToArray());
        Assert.Equal(3m, spin.Pulses[0].Cells.Sum());
        Assert.Equal(20m, spin.Bonus);
        Assert.Equal(spin.Bonus + spin.Wins.Sum(w => w.Amount), spin.Payout);
        var profile = new PlayerProfileState();
        var service = new SlotProgression(new ProgressionService(profile));
        service.Process(spin);
        service.Process(spin);
        Assert.Equal(1, profile.Frankenstein.Spins);
        Assert.Equal(spin.Payout, profile.Frankenstein.TotalReturned);
        Assert.Equal(0, profile.IndianRuby.Spins);
        var full = Frankenstein.Spin(100m, 1m, new(), n => n - 1);
        Assert.Equal(175m, full.Bonus);
        Assert.Equal(0, Assert.Single(full.Pulses).Remaining);
    }

    [Fact]
    public void LabWalletSettlesOnceAndShopUsesOnlyLatestPaidBets()
    {
        var profile = new PlayerProfileState();
        var service = new SlotProgression(new ProgressionService(profile));
        var stats = profile.Frankenstein;
        Assert.Throws<InvalidOperationException>(() => Frankenstein.Purchase(stats));
        var spin = Frankenstein.Spin(10000m, 10000m, new(), _ => 0);
        service.Process(spin);
        service.Process(spin);
        Assert.Equal(15, stats.Coins);
        Assert.Equal(10000m, stats.AverageBet);
        Assert.Throws<InvalidOperationException>(() => Frankenstein.Purchase(stats));

        for (int i = 0; i < 100; i++)
            service.Process(Frankenstein.Spin(100m, i == 99 ? 100m : 1m, new(),
                n => n == 100 && i < 7 ? 0 : 50));
        Assert.Equal(Frankenstein.Price, stats.Coins);
        Assert.Equal(1.99m, stats.AverageBet);
        Assert.Equal(101, stats.Spins);
        decimal paid = stats.TotalWagered, returned = stats.TotalReturned;
        var bonus = Frankenstein.Purchase(stats, n => n == 100 ? 0 : n - 1);
        Assert.True(bonus.Purchased);
        Assert.Equal(1.99m, bonus.Bet);
        Assert.Equal(2.99m, bonus.Payout);
        Assert.Empty(bonus.CoinCells);
        Assert.Empty(bonus.Wins);
        Assert.Equal(ProgressionAward.None, service.Process(bonus));
        Assert.Equal(0, stats.Coins);
        Assert.Equal(1, stats.Purchases);
        Assert.Equal(0, stats.Triggers);
        Assert.Equal(101, stats.Spins);
        Assert.Equal(paid, stats.TotalWagered);
        Assert.Equal(returned + bonus.Payout, stats.TotalReturned);
        Assert.Equal(1.99m, stats.AverageBet);
        Assert.Throws<InvalidOperationException>(() => Frankenstein.Purchase(stats));
        var restored = System.Text.Json.JsonSerializer.Deserialize<LabStatistics>(
            System.Text.Json.JsonSerializer.Serialize(stats))!;
        restored.Normalize();
        Assert.Equal(stats.AverageBet, restored.AverageBet);
        Assert.Equal(stats.SpentCoins, restored.SpentCoins);
        Assert.Equal(1m, ExpandedChallengeCatalog.Progress(profile, "lab-shop-1"));
    }
}
