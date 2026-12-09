namespace BlackjackCasino.Core;

/// <summary>Optional additive facts. Journal-backed values are reconstructed from
/// settled receipts, never inferred from old pooled totals or browser events.</summary>
public sealed record ExpandedChallengeProgress
{
    // Null means the native receipt journal has not yet been observed.
    public decimal? RouletteTotalWagered { get; init; }
    public long RouletteRounds { get; init; }
    public long RouletteWins { get; init; }
    public long RouletteBestStreak { get; init; }
    public long RouletteZeroWins { get; init; }
    public long RouletteStraightWins { get; init; }
    public int RouletteWinningKinds { get; init; }
    public long ScratchCompleted { get; init; }
    public long ScratchProfitTickets { get; init; }
    public int ScratchEditions { get; init; }
    public int ScratchWinningEditions { get; init; }
    public long ScratchGoldWins { get; init; }
    public long ScratchJackpots { get; init; }
    public bool ScratchDiamondJackpot { get; init; }
    public long RubyBonuses { get; init; }
    public decimal RubyBestMultiplier { get; init; }
    public long EmpireClicks { get; init; }
    public decimal EmpireLifetimeCredits { get; init; }
    public int EmpirePeakLevels { get; init; }
    public int EmpirePrestige { get; init; }
    public int EmpireLegacyUpgrades { get; init; }
    public int EmpireCompletePaths { get; init; }
    public int EmpireHybridUpgrades { get; init; }
    public int DescentAttempts { get; init; }
    public int DescentWins { get; init; }
    public int DescentKills { get; init; }
    public int DescentElites { get; init; }
    public int DescentDeepestBoss { get; init; }
    public int DescentWinningClasses { get; init; }
    public int DescentDiscoveredRelics { get; init; }
    public int DescentMaxedTracks { get; init; }
    public int MahjongSolvedMask { get; init; }
    public int MahjongHintlessMask { get; init; }
    public int MahjongFlawlessMask { get; init; }
    public int NonogramSolvedMask { get; init; }
    public int NonogramHintlessMask { get; init; }
    public int NonogramCleanMask { get; init; }
    public long PokerHands { get; init; }
    public long PokerWins { get; init; }
    public long PokerTournaments { get; init; }
    public long PokerTournamentWins { get; init; }
    public int PokerBestPot { get; init; }
    public long PokerShowdownWins { get; init; }
    public long PokerCashWins { get; init; }
    public long PokerTournamentHandWins { get; init; }
    public long PokerExpertWins { get; init; }
    public int PokerWinningRankMask { get; init; }
}
