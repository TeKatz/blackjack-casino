using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Collections;

namespace BlackjackCasino.Core;

/// <summary>Permanent additive challenges with bilingual descriptions. Existing IDs and rewards remain unchanged.</summary>
public static class ExpandedChallengeCatalog
{
    private sealed record Entry(ChallengeDefinition Definition, string GermanName, string GermanDescription,
        Func<PlayerProfileState, decimal> Read);
    private static readonly Dictionary<string, Entry> Entries = Build();
    public static IReadOnlyList<ChallengeDefinition> All { get; } =
        Array.AsReadOnly(Entries.Values.Select(e => e.Definition).ToArray());

    public static decimal Progress(PlayerProfileState profile, string id) =>
        Entries.TryGetValue(id, out Entry? entry) ? Math.Max(0, entry.Read(profile)) : 0;
    public static (string Name, string Description) Localize(ChallengeDefinition challenge, bool german) =>
        german && Entries.TryGetValue(challenge.Id, out Entry? entry)
            ? (entry.GermanName, entry.GermanDescription) : (challenge.Name, challenge.Description);

    private static Dictionary<string, Entry> Build()
    {
        var entries = new Dictionary<string, Entry>(StringComparer.Ordinal);
        void Add(string id, ChallengeCategory category, string name, string description, string de, string descriptionDe,
            decimal goal, long coins, Func<PlayerProfileState, decimal> read, bool endgame = false, string? reward = null) =>
            entries.Add(id, new(new(id, category, name, description, ChallengeMetric.Expanded, goal, coins, endgame, reward), de, descriptionDe, read));
        Add("lab-spins-1", ChallengeCategory.Frankenstein, "First Spark", "Complete a paid spin.",
            "Erster Funke", "Schließe eine bezahlte Drehung ab.", 1, 50, p => p.Frankenstein.Spins);
        Add("lab-spins-100", ChallengeCategory.Frankenstein, "Lab Journal", "Complete 100 paid spins.",
            "Laborjournal", "Schließe 100 bezahlte Drehungen ab.", 100, 125, p => p.Frankenstein.Spins);
        Add("lab-spins-1000", ChallengeCategory.Frankenstein, "Night Shift", "Complete 1,000 paid spins.",
            "Nachtschicht", "Schließe 1.000 bezahlte Drehungen ab.", 1000, 650, p => p.Frankenstein.Spins);
        Add("lab-spins-5000", ChallengeCategory.Frankenstein, "The Modern Prometheus", "Complete 5,000 paid spins.",
            "Der moderne Prometheus", "Schließe 5.000 bezahlte Drehungen ab.", 5000, 1800, p => p.Frankenstein.Spins, true);
        Add("lab-wins-10", ChallengeCategory.Frankenstein, "Positive Charge", "Finish 10 paid spins in profit.",
            "Positive Ladung", "Erziele bei 10 Drehungen einen Nettogewinn.", 10, 100, p => p.Frankenstein.Wins);
        Add("lab-wins-100", ChallengeCategory.Frankenstein, "Stable Current", "Finish 100 paid spins in profit.",
            "Stabiler Strom", "Erziele bei 100 Drehungen einen Nettogewinn.", 100, 450, p => p.Frankenstein.Wins);
        Add("lab-wins-500", ChallengeCategory.Frankenstein, "Perpetual Motion", "Finish 500 paid spins in profit.",
            "Perpetuum mobile", "Erziele bei 500 Drehungen einen Nettogewinn.", 500, 1200, p => p.Frankenstein.Wins, true);
        Add("lab-coins-25", ChallengeCategory.Frankenstein, "Copper Collector", "Collect 25 lab coins.",
            "Kupfersammler", "Sammle 25 Labormünzen.", 25, 75, p => p.Frankenstein.EarnedCoins);
        Add("lab-coins-250", ChallengeCategory.Frankenstein, "Research Grant", "Collect 250 lab coins.",
            "Forschungsgeld", "Sammle 250 Labormünzen.", 250, 300, p => p.Frankenstein.EarnedCoins);
        Add("lab-coins-1500", ChallengeCategory.Frankenstein, "Treasury of Ingolstadt", "Collect 1,500 lab coins.",
            "Schatz von Ingolstadt", "Sammle 1.500 Labormünzen.", 1500, 1250, p => p.Frankenstein.EarnedCoins, true);
        Add("lab-shower-3", ChallengeCategory.Frankenstein, "Coin Shower", "Find 3 lab coins in one spin.",
            "Münzregen", "Finde 3 Labormünzen bei einer Drehung.", 3, 150, p => p.Frankenstein.MostCoins);
        Add("lab-shower-4", ChallengeCategory.Frankenstein, "Magnetic Field", "Find 4 lab coins in one spin.",
            "Magnetfeld", "Finde 4 Labormünzen bei einer Drehung.", 4, 500, p => p.Frankenstein.MostCoins);
        Add("lab-natural-1", ChallengeCategory.Frankenstein, "A Sign of Life", "Trigger Awakening on the reels.",
            "Ein Lebenszeichen", "Starte die Erweckung über die Walzen.", 1, 100, p => p.Frankenstein.Triggers);
        Add("lab-natural-15", ChallengeCategory.Frankenstein, "Lightning Rod", "Trigger 15 Awakenings on the reels.",
            "Blitzableiter", "Starte 15 Erweckungen über die Walzen.", 15, 400, p => p.Frankenstein.Triggers);
        Add("lab-natural-100", ChallengeCategory.Frankenstein, "Storm Chaser", "Trigger 100 Awakenings on the reels.",
            "Sturmjäger", "Starte 100 Erweckungen über die Walzen.", 100, 1500, p => p.Frankenstein.Triggers, true);
        Add("lab-shop-1", ChallengeCategory.Frankenstein, "Special Order", "Buy an Awakening in the lab shop.",
            "Sonderbestellung", "Kaufe eine Erweckung im Laborshop.", 1, 150, p => p.Frankenstein.Purchases);
        Add("lab-shop-10", ChallengeCategory.Frankenstein, "Experiments on Demand", "Buy 10 Awakenings in the lab shop.",
            "Versuchsreihe", "Kaufe 10 Erweckungen im Laborshop.", 10, 1000, p => p.Frankenstein.Purchases, true);
        Add("lab-cells-100", ChallengeCategory.Frankenstein, "Power Grid", "Charge 100 cells across bonuses.",
            "Stromnetz", "Lade insgesamt 100 Bonusfelder auf.", 100, 350, p => p.Frankenstein.ChargedCells);
        Add("lab-board-10", ChallengeCategory.Frankenstein, "High Voltage", "Charge 10 cells in one bonus.",
            "Hochspannung", "Lade in einem Bonus 10 Felder auf.", 10, 500, p => p.Frankenstein.BestBoard);
        Add("lab-board-13", ChallengeCategory.Frankenstein, "Overdrive", "Charge 13 cells in one bonus.",
            "Überlastung", "Lade in einem Bonus 13 Felder auf.", 13, 1500, p => p.Frankenstein.BestBoard, true);

        void Billiards(string fact, string english, string german, int[] goals)
        {
            foreach (int goal in goals)
                Add($"billiards-{fact}-{goal}", ChallengeCategory.Billiards, $"{english} · {goal}", $"{english}: {goal}.",
                    $"{german} · {goal}", $"{german}: {goal}.", goal,
                    goal == goals[^1] ? 900 : goal == goals[0] ? 100 : 350,
                    p => fact == "tricks" ? LoungeMastery.BilliardsTricks(p.LoungeMastery) : LoungeMastery.BilliardsFact(p.LoungeMastery, fact),
                    goal == goals[^1]);
        }
        Billiards("matches", "AI matches completed", "KI-Partien abgeschlossen", [1, 10, 50, 150]);
        Billiards("eight-wins", "8-Ball victories", "8-Ball-Siege", [1, 10, 50]);
        Billiards("nine-wins", "9-Ball victories", "9-Ball-Siege", [1, 10, 50]);
        Billiards("expert-wins", "Expert victories", "Expertensiege", [1, 5, 25]);
        Billiards("pots", "Balls pocketed in AI matches", "Versenkte Kugeln in KI-Partien", [25, 100, 500]);
        Billiards("best-run", "Balls in one visit", "Kugeln in einer Aufnahme", [3, 5, 7]);
        Billiards("tricks", "Distinct trickshots cleared", "Unterschiedliche Trickshots gelöst", [1, 10, 25, 50]);
        Billiards("local-matches", "Local matches completed", "Lokale Partien abgeschlossen", [1, 10]);
        void Bounce(string fact, string english, string german, int[] goals)
        {
            foreach (int goal in goals)
                Add($"bounce-{fact}-{goal}", ChallengeCategory.Bounce, $"{english} · {goal:N0}", $"{english}: {goal:N0}.",
                    $"{german} · {goal:N0}", $"{german}: {goal:N0}.", goal,
                    goals.Length == 1 ? 300 : goal == goals[0] ? 100 : goal == goals[^1] ? 900 : 350,
                    p => LoungeMastery.BounceFact(p.LoungeMastery, fact), goals.Length > 1 && goal == goals[^1]);
        }
        Bounce("shots", "Shots taken", "Schüsse", [10, 100, 500]);
        Bounce("gold", "Gold targets hit", "Goldtreffer", [25, 250, 1000]);
        Bounce("caught", "Balls caught", "Gefangene Kugeln", [5, 25, 100]);
        Bounce("chain", "Hits in one shot", "Treffer mit einem Schuss", [5, 10, 15]);
        Bounce("wins", "Victories", "Siege", [1, 10, 50]);
        Bounce("levels", "Distinct levels cleared", "Verschiedene Level geschafft", [3, 6, 10]);
        Bounce("best", "Score in one round", "Punkte in einer Runde", [25000, 50000]);
        void Pinball(string fact, string english, string german, int[] goals)
        {
            foreach (int goal in goals)
                Add($"pinball-{fact}-{goal}", ChallengeCategory.Pinball, $"{english} · {goal:N0}", $"{english}: {goal:N0}.",
                    $"{german} · {goal:N0}", $"{german}: {goal:N0}.", goal,
                    goals.Length == 1 ? 300 : goal == goals[0] ? 100 : goal == goals[^1] ? 900 : 350,
                    p => LoungeMastery.PinballFact(p.LoungeMastery, fact), goals.Length > 1 && goal == goals[^1]);
        }
        Pinball("balls", "Balls played", "Kugeln gespielt", [10, 100, 500]);
        Pinball("score", "Lifetime score", "Gesamtpunktzahl", [10000, 100000, 1000000]);
        Pinball("best-ball", "Score with one ball", "Punkte mit einer Kugel", [2000, 10000, 25000]);
        Pinball("bumpers", "Bumper hits", "Bumpertreffer", [100, 1000, 10000]);
        Pinball("targets", "Target hits", "Zieltreffer", [25, 250, 1500]);
        Pinball("boosts", "Overdrive boosts", "Overdrive-Booster", [25, 250]);
        Pinball("portals", "Orrery gate transits", "Orrery-Portaltransits", [10, 100]);
        Pinball("novas", "Stellar nova discharges", "Sternen-Nova-Entladungen", [10, 100]);
        Pinball("best-chain", "Hits in one chain", "Treffer in einer Kette", [10]);
        Pinball("foundry-best-ball", "Foundry single-ball score", "Foundry-Einzelkugelrekord", [5000]);
        Pinball("overdrive-best-ball", "Overdrive single-ball score", "Overdrive-Einzelkugelrekord", [5000]);
        Pinball("orrery-best-ball", "Orrery single-ball score", "Orrery-Einzelkugelrekord", [5000]);
        foreach (var a in DistrictMastery.Achievements)
            Add(a.Id, ChallengeCategory.MidnightDistrict, a.Name, a.Description, a.GermanName, a.GermanDescription,
                a.Goal, a.Coins, profile => DistrictMastery.Progress(profile.DistrictMastery,a), a.Endgame, a.Reward);
        Add("poker-hands-1", ChallengeCategory.Poker, "Hands played I", "Complete 1 poker hands.", "Gespielte Hände I", "Beende 1 Pokerhände.", 1m, 50, p => p.ExpandedChallenges.PokerHands, false);
        Add("poker-hands-25", ChallengeCategory.Poker, "Hands played II", "Complete 25 poker hands.", "Gespielte Hände II", "Beende 25 Pokerhände.", 25m, 150, p => p.ExpandedChallenges.PokerHands, false);
        Add("poker-hands-100", ChallengeCategory.Poker, "Hands played III", "Complete 100 poker hands.", "Gespielte Hände III", "Beende 100 Pokerhände.", 100m, 400, p => p.ExpandedChallenges.PokerHands, false);
        Add("poker-hands-500", ChallengeCategory.Poker, "Hands played IV", "Complete 500 poker hands.", "Gespielte Hände IV", "Beende 500 Pokerhände.", 500m, 1200, p => p.ExpandedChallenges.PokerHands, false);
        Add("poker-hands-2000", ChallengeCategory.Poker, "Hands played V", "Complete 2000 poker hands.", "Gespielte Hände V", "Beende 2000 Pokerhände.", 2000m, 4000, p => p.ExpandedChallenges.PokerHands, true);
        Add("poker-wins-1", ChallengeCategory.Poker, "Winning hands I", "Win 1 hands.", "Gewonnene Hände I", "Gewinne 1 Hände.", 1m, 75, p => p.ExpandedChallenges.PokerWins, false);
        Add("poker-wins-10", ChallengeCategory.Poker, "Winning hands II", "Win 10 hands.", "Gewonnene Hände II", "Gewinne 10 Hände.", 10m, 200, p => p.ExpandedChallenges.PokerWins, false);
        Add("poker-wins-50", ChallengeCategory.Poker, "Winning hands III", "Win 50 hands.", "Gewonnene Hände III", "Gewinne 50 Hände.", 50m, 500, p => p.ExpandedChallenges.PokerWins, false);
        Add("poker-wins-200", ChallengeCategory.Poker, "Winning hands IV", "Win 200 hands.", "Gewonnene Hände IV", "Gewinne 200 Hände.", 200m, 1600, p => p.ExpandedChallenges.PokerWins, false);
        Add("poker-wins-750", ChallengeCategory.Poker, "Winning hands V", "Win 750 hands.", "Gewonnene Hände V", "Gewinne 750 Hände.", 750m, 4500, p => p.ExpandedChallenges.PokerWins, true);
        Add("poker-tournaments-1", ChallengeCategory.Poker, "Tournament career I", "Finish and cash out 1 tournaments (including Sit & Go).", "Turnierkarriere I", "Beende 1 Turniere (inklusive Sit & Go) und löse sie ab.", 1m, 100, p => p.ExpandedChallenges.PokerTournaments, false);
        Add("poker-tournaments-5", ChallengeCategory.Poker, "Tournament career II", "Finish and cash out 5 tournaments (including Sit & Go).", "Turnierkarriere II", "Beende 5 Turniere (inklusive Sit & Go) und löse sie ab.", 5m, 250, p => p.ExpandedChallenges.PokerTournaments, false);
        Add("poker-tournaments-20", ChallengeCategory.Poker, "Tournament career III", "Finish and cash out 20 tournaments (including Sit & Go).", "Turnierkarriere III", "Beende 20 Turniere (inklusive Sit & Go) und löse sie ab.", 20m, 650, p => p.ExpandedChallenges.PokerTournaments, false);
        Add("poker-tournaments-50", ChallengeCategory.Poker, "Tournament career IV", "Finish and cash out 50 tournaments (including Sit & Go).", "Turnierkarriere IV", "Beende 50 Turniere (inklusive Sit & Go) und löse sie ab.", 50m, 1500, p => p.ExpandedChallenges.PokerTournaments, false);
        Add("poker-tournaments-150", ChallengeCategory.Poker, "Tournament career V", "Finish and cash out 150 tournaments (including Sit & Go).", "Turnierkarriere V", "Beende 150 Turniere (inklusive Sit & Go) und löse sie ab.", 150m, 3500, p => p.ExpandedChallenges.PokerTournaments, true);
        Add("poker-tournament-wins-1", ChallengeCategory.Poker, "Tournament champion I", "Win and cash out 1 tournaments.", "Turniersieger I", "Gewinne 1 Turniere und löse sie ab.", 1m, 200, p => p.ExpandedChallenges.PokerTournamentWins, false);
        Add("poker-tournament-wins-3", ChallengeCategory.Poker, "Tournament champion II", "Win and cash out 3 tournaments.", "Turniersieger II", "Gewinne 3 Turniere und löse sie ab.", 3m, 450, p => p.ExpandedChallenges.PokerTournamentWins, false);
        Add("poker-tournament-wins-10", ChallengeCategory.Poker, "Tournament champion III", "Win and cash out 10 tournaments.", "Turniersieger III", "Gewinne 10 Turniere und löse sie ab.", 10m, 1000, p => p.ExpandedChallenges.PokerTournamentWins, false);
        Add("poker-tournament-wins-25", ChallengeCategory.Poker, "Tournament champion IV", "Win and cash out 25 tournaments.", "Turniersieger IV", "Gewinne 25 Turniere und löse sie ab.", 25m, 2500, p => p.ExpandedChallenges.PokerTournamentWins, false);
        Add("poker-tournament-wins-75", ChallengeCategory.Poker, "Tournament champion V", "Win and cash out 75 tournaments.", "Turniersieger V", "Gewinne 75 Turniere und löse sie ab.", 75m, 6000, p => p.ExpandedChallenges.PokerTournamentWins, true);
        Add("poker-payout-100", ChallengeCategory.Poker, "Big payout I", "Receive at least 100 chips from one hand.", "Große Auszahlung I", "Erhalte mindestens 100 Chips aus einer Hand.", 100m, 75, p => p.ExpandedChallenges.PokerBestPot, false);
        Add("poker-payout-500", ChallengeCategory.Poker, "Big payout II", "Receive at least 500 chips from one hand.", "Große Auszahlung II", "Erhalte mindestens 500 Chips aus einer Hand.", 500m, 175, p => p.ExpandedChallenges.PokerBestPot, false);
        Add("poker-payout-1000", ChallengeCategory.Poker, "Big payout III", "Receive at least 1000 chips from one hand.", "Große Auszahlung III", "Erhalte mindestens 1000 Chips aus einer Hand.", 1000m, 350, p => p.ExpandedChallenges.PokerBestPot, false);
        Add("poker-payout-5000", ChallengeCategory.Poker, "Big payout IV", "Receive at least 5000 chips from one hand.", "Große Auszahlung IV", "Erhalte mindestens 5000 Chips aus einer Hand.", 5000m, 900, p => p.ExpandedChallenges.PokerBestPot, false);
        Add("poker-payout-10000", ChallengeCategory.Poker, "Big payout V", "Receive at least 10000 chips from one hand.", "Große Auszahlung V", "Erhalte mindestens 10000 Chips aus einer Hand.", 10000m, 1800, p => p.ExpandedChallenges.PokerBestPot, true);
        Add("poker-showdown-1", ChallengeCategory.Poker, "Showdown specialist I", "Win 1 showdowns.", "Showdown-Spezialist I", "Gewinne 1 Showdowns.", 1m, 100, p => p.ExpandedChallenges.PokerShowdownWins, false);
        Add("poker-showdown-10", ChallengeCategory.Poker, "Showdown specialist II", "Win 10 showdowns.", "Showdown-Spezialist II", "Gewinne 10 Showdowns.", 10m, 250, p => p.ExpandedChallenges.PokerShowdownWins, false);
        Add("poker-showdown-40", ChallengeCategory.Poker, "Showdown specialist III", "Win 40 showdowns.", "Showdown-Spezialist III", "Gewinne 40 Showdowns.", 40m, 650, p => p.ExpandedChallenges.PokerShowdownWins, false);
        Add("poker-showdown-150", ChallengeCategory.Poker, "Showdown specialist IV", "Win 150 showdowns.", "Showdown-Spezialist IV", "Gewinne 150 Showdowns.", 150m, 1800, p => p.ExpandedChallenges.PokerShowdownWins, false);
        Add("poker-showdown-500", ChallengeCategory.Poker, "Showdown specialist V", "Win 500 showdowns.", "Showdown-Spezialist V", "Gewinne 500 Showdowns.", 500m, 4500, p => p.ExpandedChallenges.PokerShowdownWins, true);
        Add("poker-cash-1", ChallengeCategory.Poker, "Cash table veteran I", "Win 1 cash game hands.", "Cash-Game-Veteran I", "Gewinne 1 Cash-Game-Hände.", 1m, 75, p => p.ExpandedChallenges.PokerCashWins, false);
        Add("poker-cash-20", ChallengeCategory.Poker, "Cash table veteran II", "Win 20 cash game hands.", "Cash-Game-Veteran II", "Gewinne 20 Cash-Game-Hände.", 20m, 250, p => p.ExpandedChallenges.PokerCashWins, false);
        Add("poker-cash-100", ChallengeCategory.Poker, "Cash table veteran III", "Win 100 cash game hands.", "Cash-Game-Veteran III", "Gewinne 100 Cash-Game-Hände.", 100m, 700, p => p.ExpandedChallenges.PokerCashWins, false);
        Add("poker-cash-300", ChallengeCategory.Poker, "Cash table veteran IV", "Win 300 cash game hands.", "Cash-Game-Veteran IV", "Gewinne 300 Cash-Game-Hände.", 300m, 2000, p => p.ExpandedChallenges.PokerCashWins, false);
        Add("poker-cash-1000", ChallengeCategory.Poker, "Cash table veteran V", "Win 1000 cash game hands.", "Cash-Game-Veteran V", "Gewinne 1000 Cash-Game-Hände.", 1000m, 5000, p => p.ExpandedChallenges.PokerCashWins, true);
        Add("poker-tournament-hands-1", ChallengeCategory.Poker, "Tournament tactician I", "Win 1 tournament hands.", "Turniertaktiker I", "Gewinne 1 Turnierhände.", 1m, 75, p => p.ExpandedChallenges.PokerTournamentHandWins, false);
        Add("poker-tournament-hands-20", ChallengeCategory.Poker, "Tournament tactician II", "Win 20 tournament hands.", "Turniertaktiker II", "Gewinne 20 Turnierhände.", 20m, 250, p => p.ExpandedChallenges.PokerTournamentHandWins, false);
        Add("poker-tournament-hands-100", ChallengeCategory.Poker, "Tournament tactician III", "Win 100 tournament hands.", "Turniertaktiker III", "Gewinne 100 Turnierhände.", 100m, 700, p => p.ExpandedChallenges.PokerTournamentHandWins, false);
        Add("poker-tournament-hands-300", ChallengeCategory.Poker, "Tournament tactician IV", "Win 300 tournament hands.", "Turniertaktiker IV", "Gewinne 300 Turnierhände.", 300m, 2000, p => p.ExpandedChallenges.PokerTournamentHandWins, false);
        Add("poker-tournament-hands-1000", ChallengeCategory.Poker, "Tournament tactician V", "Win 1000 tournament hands.", "Turniertaktiker V", "Gewinne 1000 Turnierhände.", 1000m, 5000, p => p.ExpandedChallenges.PokerTournamentHandWins, true);
        Add("poker-rank-0", ChallengeCategory.Poker, "High card victor", "Win a showdown with high card.", "High Card – Sieger", "Gewinne einen Showdown mit High Card.", 1m, 100, p => (p.ExpandedChallenges.PokerWinningRankMask >> 0) & 1, false);
        Add("poker-rank-1", ChallengeCategory.Poker, "One pair victor", "Win a showdown with one pair.", "Ein Paar – Sieger", "Gewinne einen Showdown mit Ein Paar.", 1m, 140, p => (p.ExpandedChallenges.PokerWinningRankMask >> 1) & 1, false);
        Add("poker-rank-2", ChallengeCategory.Poker, "Two pair victor", "Win a showdown with two pair.", "Zwei Paare – Sieger", "Gewinne einen Showdown mit Zwei Paare.", 1m, 260, p => (p.ExpandedChallenges.PokerWinningRankMask >> 2) & 1, false);
        Add("poker-rank-3", ChallengeCategory.Poker, "Three of a kind victor", "Win a showdown with three of a kind.", "Drilling – Sieger", "Gewinne einen Showdown mit Drilling.", 1m, 460, p => (p.ExpandedChallenges.PokerWinningRankMask >> 3) & 1, false);
        Add("poker-rank-4", ChallengeCategory.Poker, "Straight victor", "Win a showdown with straight.", "Straße – Sieger", "Gewinne einen Showdown mit Straße.", 1m, 740, p => (p.ExpandedChallenges.PokerWinningRankMask >> 4) & 1, false);
        Add("poker-rank-5", ChallengeCategory.Poker, "Flush victor", "Win a showdown with flush.", "Flush – Sieger", "Gewinne einen Showdown mit Flush.", 1m, 1100, p => (p.ExpandedChallenges.PokerWinningRankMask >> 5) & 1, false);
        Add("poker-rank-6", ChallengeCategory.Poker, "Full house victor", "Win a showdown with full house.", "Full House – Sieger", "Gewinne einen Showdown mit Full House.", 1m, 1540, p => (p.ExpandedChallenges.PokerWinningRankMask >> 6) & 1, false);
        Add("poker-rank-7", ChallengeCategory.Poker, "Four of a kind victor", "Win a showdown with four of a kind.", "Vierling – Sieger", "Gewinne einen Showdown mit Vierling.", 1m, 2060, p => (p.ExpandedChallenges.PokerWinningRankMask >> 7) & 1, true);
        Add("poker-rank-8", ChallengeCategory.Poker, "Straight flush victor", "Win a showdown with straight flush.", "Straight Flush – Sieger", "Gewinne einen Showdown mit Straight Flush.", 1m, 2660, p => (p.ExpandedChallenges.PokerWinningRankMask >> 8) & 1, true);
        Add("poker-expert-100", ChallengeCategory.Poker, "Against the best", "Win 100 hands at Expert difficulty.", "Gegen die Besten", "Gewinne 100 Hände auf Experten-Schwierigkeit.", 100m, 2500, p => p.ExpandedChallenges.PokerExpertWins, true);
        Add("nonogram-clear-1", ChallengeCategory.Nonograms, "First Picture", "Solve 1 distinct Nonograms.", "Erstes Bild", "Löse 1 unterschiedliche Nonograms.", 1m, 50, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), false);
        Add("nonogram-clear-3", ChallengeCategory.Nonograms, "Pixel Apprentice", "Solve 3 distinct Nonograms.", "Pixel-Lehrling", "Löse 3 unterschiedliche Nonograms.", 3m, 100, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), false);
        Add("nonogram-clear-5", ChallengeCategory.Nonograms, "Small Gallery", "Solve 5 distinct Nonograms.", "Kleine Galerie", "Löse 5 unterschiedliche Nonograms.", 5m, 175, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), false);
        Add("nonogram-clear-10", ChallengeCategory.Nonograms, "Mosaic Maker", "Solve 10 distinct Nonograms.", "Mosaikkünstler", "Löse 10 unterschiedliche Nonograms.", 10m, 300, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), false);
        Add("nonogram-clear-15", ChallengeCategory.Nonograms, "Night Artist", "Solve 15 distinct Nonograms.", "Nachtkünstler", "Löse 15 unterschiedliche Nonograms.", 15m, 500, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), false);
        Add("nonogram-clear-20", ChallengeCategory.Nonograms, "Atelier Keeper", "Solve 20 distinct Nonograms.", "Atelier-Hüter", "Löse 20 unterschiedliche Nonograms.", 20m, 800, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), true);
        Add("nonogram-clear-25", ChallengeCategory.Nonograms, "Grand Exhibition", "Solve 25 distinct Nonograms.", "Große Ausstellung", "Löse 25 unterschiedliche Nonograms.", 25m, 1500, p => NonogramCount(p.ExpandedChallenges.NonogramSolvedMask), true);
        Add("nonogram-size-5", ChallengeCategory.Nonograms, "5 by 5 Collection", "Solve all five 5 by 5 puzzles.", "5 × 5 Sammlung", "Löse alle fünf 5 × 5 Rätsel.", 5m, 200, p => NonogramCount((p.ExpandedChallenges.NonogramSolvedMask >> 0) & 31), false);
        Add("nonogram-size-10", ChallengeCategory.Nonograms, "10 by 10 Collection", "Solve all five 10 by 10 puzzles.", "10 × 10 Sammlung", "Löse alle fünf 10 × 10 Rätsel.", 5m, 350, p => NonogramCount((p.ExpandedChallenges.NonogramSolvedMask >> 5) & 31), false);
        Add("nonogram-size-15", ChallengeCategory.Nonograms, "15 by 15 Collection", "Solve all five 15 by 15 puzzles.", "15 × 15 Sammlung", "Löse alle fünf 15 × 15 Rätsel.", 5m, 500, p => NonogramCount((p.ExpandedChallenges.NonogramSolvedMask >> 10) & 31), false);
        Add("nonogram-size-20", ChallengeCategory.Nonograms, "20 by 20 Collection", "Solve all five 20 by 20 puzzles.", "20 × 20 Sammlung", "Löse alle fünf 20 × 20 Rätsel.", 5m, 650, p => NonogramCount((p.ExpandedChallenges.NonogramSolvedMask >> 15) & 31), true);
        Add("nonogram-size-25", ChallengeCategory.Nonograms, "25 by 25 Collection", "Solve all five 25 by 25 puzzles.", "25 × 25 Sammlung", "Löse alle fünf 25 × 25 Rätsel.", 5m, 800, p => NonogramCount((p.ExpandedChallenges.NonogramSolvedMask >> 20) & 31), true);
        Add("nonogram-hintless-1", ChallengeCategory.Nonograms, "Independent Sketch", "Solve 1 distinct puzzles without hints.", "Eigenständige Skizze", "Löse 1 unterschiedliche Rätsel ohne Hinweise.", 1m, 100, p => NonogramCount(p.ExpandedChallenges.NonogramHintlessMask), false);
        Add("nonogram-hintless-5", ChallengeCategory.Nonograms, "Steady Pencil", "Solve 5 distinct puzzles without hints.", "Ruhiger Stift", "Löse 5 unterschiedliche Rätsel ohne Hinweise.", 5m, 250, p => NonogramCount(p.ExpandedChallenges.NonogramHintlessMask), false);
        Add("nonogram-hintless-15", ChallengeCategory.Nonograms, "Silent Logic", "Solve 15 distinct puzzles without hints.", "Stille Logik", "Löse 15 unterschiedliche Rätsel ohne Hinweise.", 15m, 650, p => NonogramCount(p.ExpandedChallenges.NonogramHintlessMask), true);
        Add("nonogram-hintless-25", ChallengeCategory.Nonograms, "No Guidance Needed", "Solve 25 distinct puzzles without hints.", "Ohne Wegweiser", "Löse 25 unterschiedliche Rätsel ohne Hinweise.", 25m, 1300, p => NonogramCount(p.ExpandedChallenges.NonogramHintlessMask), true);
        Add("nonogram-clean-1", ChallengeCategory.Nonograms, "Clean Canvas", "Solve 1 distinct puzzles without hints or corrections.", "Saubere Leinwand", "Löse 1 unterschiedliche Rätsel ohne Hinweise oder Korrekturen.", 1m, 150, p => NonogramCount(p.ExpandedChallenges.NonogramCleanMask), false);
        Add("nonogram-clean-5", ChallengeCategory.Nonograms, "Precise Strokes", "Solve 5 distinct puzzles without hints or corrections.", "Präzise Striche", "Löse 5 unterschiedliche Rätsel ohne Hinweise oder Korrekturen.", 5m, 350, p => NonogramCount(p.ExpandedChallenges.NonogramCleanMask), false);
        Add("nonogram-clean-15", ChallengeCategory.Nonograms, "Perfect Technique", "Solve 15 distinct puzzles without hints or corrections.", "Perfekte Technik", "Löse 15 unterschiedliche Rätsel ohne Hinweise oder Korrekturen.", 15m, 900, p => NonogramCount(p.ExpandedChallenges.NonogramCleanMask), true);
        Add("nonogram-clean-25", ChallengeCategory.Nonograms, "Masterpiece Collection", "Solve 25 distinct puzzles without hints or corrections.", "Meisterstück-Sammlung", "Löse 25 unterschiedliche Rätsel ohne Hinweise oder Korrekturen.", 25m, 2000, p => NonogramCount(p.ExpandedChallenges.NonogramCleanMask), true);
        Add("mahjong-clear-1", ChallengeCategory.Mahjong, "First Pairing", "Clear 1 distinct Mahjong boards.", "Erster Abschluss", "Löse 1 unterschiedliche Mahjong-Bretter.", 1m, 50, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), false);
        Add("mahjong-clear-3", ChallengeCategory.Mahjong, "Garden Visitor", "Clear 3 distinct Mahjong boards.", "Gartenbesucher", "Löse 3 unterschiedliche Mahjong-Bretter.", 3m, 100, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), false);
        Add("mahjong-clear-6", ChallengeCategory.Mahjong, "Quiet Steps", "Clear 6 distinct Mahjong boards.", "Stille Schritte", "Löse 6 unterschiedliche Mahjong-Bretter.", 6m, 175, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), false);
        Add("mahjong-clear-10", ChallengeCategory.Mahjong, "Tile Collector", "Clear 10 distinct Mahjong boards.", "Steinesammler", "Löse 10 unterschiedliche Mahjong-Bretter.", 10m, 250, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), false);
        Add("mahjong-clear-15", ChallengeCategory.Mahjong, "Halfway to Midnight", "Clear 15 distinct Mahjong boards.", "Auf halbem Weg", "Löse 15 unterschiedliche Mahjong-Bretter.", 15m, 400, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), false);
        Add("mahjong-clear-20", ChallengeCategory.Mahjong, "Garden Keeper", "Clear 20 distinct Mahjong boards.", "Gartenhüter", "Löse 20 unterschiedliche Mahjong-Bretter.", 20m, 650, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), false);
        Add("mahjong-clear-25", ChallengeCategory.Mahjong, "Moonlit Expert", "Clear 25 distinct Mahjong boards.", "Mondlicht-Experte", "Löse 25 unterschiedliche Mahjong-Bretter.", 25m, 900, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), true);
        Add("mahjong-clear-30", ChallengeCategory.Mahjong, "Master of the Garden", "Clear 30 distinct Mahjong boards.", "Meister des Gartens", "Löse 30 unterschiedliche Mahjong-Bretter.", 30m, 1500, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask), true);
        Add("mahjong-chapter-1", ChallengeCategory.Mahjong, "First Steps Complete", "Clear all six boards in chapter 1.", "Einführung abgeschlossen", "Löse alle sechs Bretter in Kapitel 1.", 6m, 200, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask >> 0 & 63), false);
        Add("mahjong-chapter-2", ChallengeCategory.Mahjong, "Garden Paths Complete", "Clear all six boards in chapter 2.", "Gartenpfade abgeschlossen", "Löse alle sechs Bretter in Kapitel 2.", 6m, 350, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask >> 6 & 63), false);
        Add("mahjong-chapter-3", ChallengeCategory.Mahjong, "Terraces Complete", "Clear all six boards in chapter 3.", "Terrassen abgeschlossen", "Löse alle sechs Bretter in Kapitel 3.", 6m, 500, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask >> 12 & 63), false);
        Add("mahjong-chapter-4", ChallengeCategory.Mahjong, "Moon Palace Complete", "Clear all six boards in chapter 4.", "Mondpalast abgeschlossen", "Löse alle sechs Bretter in Kapitel 4.", 6m, 650, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask >> 18 & 63), true);
        Add("mahjong-chapter-5", ChallengeCategory.Mahjong, "Master Garden Complete", "Clear all six boards in chapter 5.", "Meistergarten abgeschlossen", "Löse alle sechs Bretter in Kapitel 5.", 6m, 800, p => MahjongCount(p.ExpandedChallenges.MahjongSolvedMask >> 24 & 63), true);
        Add("mahjong-hintless-1", ChallengeCategory.Mahjong, "Independent Mind", "Clear 1 distinct boards without hints.", "Eigenständiger Geist", "Löse 1 unterschiedliche Bretter ohne Hinweise.", 1m, 100, p => MahjongCount(p.ExpandedChallenges.MahjongHintlessMask), false);
        Add("mahjong-hintless-5", ChallengeCategory.Mahjong, "Steady Focus", "Clear 5 distinct boards without hints.", "Ruhiger Fokus", "Löse 5 unterschiedliche Bretter ohne Hinweise.", 5m, 250, p => MahjongCount(p.ExpandedChallenges.MahjongHintlessMask), false);
        Add("mahjong-hintless-15", ChallengeCategory.Mahjong, "Silent Wisdom", "Clear 15 distinct boards without hints.", "Stille Weisheit", "Löse 15 unterschiedliche Bretter ohne Hinweise.", 15m, 600, p => MahjongCount(p.ExpandedChallenges.MahjongHintlessMask), true);
        Add("mahjong-hintless-30", ChallengeCategory.Mahjong, "No Guidance Needed", "Clear 30 distinct boards without hints.", "Ohne Wegweiser", "Löse 30 unterschiedliche Bretter ohne Hinweise.", 30m, 1300, p => MahjongCount(p.ExpandedChallenges.MahjongHintlessMask), true);
        Add("mahjong-flawless-1", ChallengeCategory.Mahjong, "Flawless Start", "Clear 1 distinct boards without hints or undo.", "Makelloser Anfang", "Löse 1 unterschiedliche Bretter ohne Hinweise oder Rücknahmen.", 1m, 150, p => MahjongCount(p.ExpandedChallenges.MahjongFlawlessMask), false);
        Add("mahjong-flawless-10", ChallengeCategory.Mahjong, "Ten Perfect Paths", "Clear 10 distinct boards without hints or undo.", "Zehn perfekte Wege", "Löse 10 unterschiedliche Bretter ohne Hinweise oder Rücknahmen.", 10m, 650, p => MahjongCount(p.ExpandedChallenges.MahjongFlawlessMask), true);
        Add("mahjong-flawless-30", ChallengeCategory.Mahjong, "Perfect Harmony", "Clear 30 distinct boards without hints or undo.", "Perfekte Harmonie", "Löse 30 unterschiedliche Bretter ohne Hinweise oder Rücknahmen.", 30m, 2000, p => MahjongCount(p.ExpandedChallenges.MahjongFlawlessMask), true);
        Add("roulette-rounds-1", ChallengeCategory.Roulette, "Rien ne va plus", "Complete one settled roulette round.", "Rien ne va plus", "Schließe eine Roulette-Runde ab.", 1m, 50, p => p.ExpandedChallenges.RouletteRounds, false);
        Add("roulette-rounds-25", ChallengeCategory.Roulette, "At the Wheel", "Complete 25 settled roulette rounds.", "Am Rad", "Schließe 25 Roulette-Runden ab.", 25m, 125, p => p.ExpandedChallenges.RouletteRounds, false);
        Add("roulette-rounds-100", ChallengeCategory.Roulette, "Wheel Regular", "Complete 100 settled roulette rounds.", "Stammgast am Rad", "Schließe 100 Roulette-Runden ab.", 100m, 350, p => p.ExpandedChallenges.RouletteRounds, false);
        Add("roulette-rounds-500", ChallengeCategory.Roulette, "Wheel Veteran", "Complete 500 settled roulette rounds.", "Roulette-Veteran", "Schließe 500 Roulette-Runden ab.", 500m, 900, p => p.ExpandedChallenges.RouletteRounds, true);
        Add("roulette-rounds-2500", ChallengeCategory.Roulette, "Wheel Institution", "Complete 2500 settled roulette rounds.", "Roulette-Legende", "Schließe 2500 Roulette-Runden ab.", 2500m, 2200, p => p.ExpandedChallenges.RouletteRounds, true);
        Add("roulette-wins-1", ChallengeCategory.Roulette, "Lucky Turn", "Finish 1 roulette rounds with a net profit.", "Glückliche Drehung", "Beende 1 Roulette-Runden mit Nettogewinn.", 1m, 75, p => p.ExpandedChallenges.RouletteWins, false);
        Add("roulette-wins-25", ChallengeCategory.Roulette, "Lucky Wheel", "Finish 25 roulette rounds with a net profit.", "Glücksrad", "Beende 25 Roulette-Runden mit Nettogewinn.", 25m, 200, p => p.ExpandedChallenges.RouletteWins, false);
        Add("roulette-wins-100", ChallengeCategory.Roulette, "Wheel of Fortune", "Finish 100 roulette rounds with a net profit.", "Rad des Schicksals", "Beende 100 Roulette-Runden mit Nettogewinn.", 100m, 600, p => p.ExpandedChallenges.RouletteWins, false);
        Add("roulette-streak-3", ChallengeCategory.Roulette, "Three in a Row", "Win 3 consecutive settled rounds.", "Drei in Folge", "Gewinne 3 abgeschlossene Runden in Folge.", 3m, 150, p => p.ExpandedChallenges.RouletteBestStreak, false);
        Add("roulette-streak-7", ChallengeCategory.Roulette, "Lucky Seven", "Win 7 consecutive settled rounds.", "Glückliche Sieben", "Gewinne 7 abgeschlossene Runden in Folge.", 7m, 650, p => p.ExpandedChallenges.RouletteBestStreak, true);
        Add("roulette-zero-1", ChallengeCategory.Roulette, "The Magic Zero", "Win a straight-up bet on zero.", "Die magische Null", "Gewinne einen Plein-Einsatz auf die Null.", 1m, 250, p => p.ExpandedChallenges.RouletteZeroWins, false);
        Add("roulette-straight-5", ChallengeCategory.Roulette, "Precision Player", "Win straight-up bets in 5 rounds.", "Präzisionsspieler", "Gewinne in 5 Runden einen Plein-Einsatz.", 5m, 400, p => p.ExpandedChallenges.RouletteStraightWins, false);
        Add("roulette-kinds-6", ChallengeCategory.Roulette, "Wheel Virtuoso", "Win across 6 different bet families.", "Meister des Roulettes", "Gewinne mit 6 verschiedenen Einsatzfamilien.", 6m, 900, p => p.ExpandedChallenges.RouletteWinningKinds, true, "title-mastery-roulette");
        Add("ruby-spins-1", ChallengeCategory.SunsetRuby, "First Ruby", "Complete one Sunset Ruby spin.", "Erster Rubin", "Schließe einen Sunset-Ruby-Spin ab.", 1m, 50, p => p.IndianRuby.Spins, false);
        Add("ruby-spins-25", ChallengeCategory.SunsetRuby, "Palace Visitor", "Complete 25 Sunset Ruby spins.", "Palastbesucher", "Schließe 25 Sunset-Ruby-Spins ab.", 25m, 75, p => p.IndianRuby.Spins, false);
        Add("ruby-spins-100", ChallengeCategory.SunsetRuby, "Royal Guest", "Complete 100 Sunset Ruby spins.", "Königlicher Gast", "Schließe 100 Sunset-Ruby-Spins ab.", 100m, 150, p => p.IndianRuby.Spins, false);
        Add("ruby-spins-500", ChallengeCategory.SunsetRuby, "Ruby Regular", "Complete 500 Sunset Ruby spins.", "Rubin-Stammgast", "Schließe 500 Sunset-Ruby-Spins ab.", 500m, 450, p => p.IndianRuby.Spins, false);
        Add("ruby-spins-2500", ChallengeCategory.SunsetRuby, "Palace Veteran", "Complete 2500 Sunset Ruby spins.", "Palastveteran", "Schließe 2500 Sunset-Ruby-Spins ab.", 2500m, 1200, p => p.IndianRuby.Spins, true);
        Add("ruby-spins-10000", ChallengeCategory.SunsetRuby, "Ruby Dynasty", "Complete 10000 Sunset Ruby spins.", "Rubin-Dynastie", "Schließe 10000 Sunset-Ruby-Spins ab.", 10000m, 2500, p => p.IndianRuby.Spins, true);
        Add("ruby-wins-1", ChallengeCategory.SunsetRuby, "Royal Ruby", "Finish 1 spins with a net profit.", "Königlicher Rubin", "Beende 1 Spins mit Nettogewinn.", 1m, 75, p => p.IndianRuby.Wins, false);
        Add("ruby-wins-100", ChallengeCategory.SunsetRuby, "Royal Fortune", "Finish 100 spins with a net profit.", "Königliches Glück", "Beende 100 Spins mit Nettogewinn.", 100m, 350, p => p.IndianRuby.Wins, false);
        Add("ruby-wins-1000", ChallengeCategory.SunsetRuby, "Ruby Treasure", "Finish 1000 spins with a net profit.", "Rubinschatz", "Beende 1000 Spins mit Nettogewinn.", 1000m, 1500, p => p.IndianRuby.Wins, true);
        Add("ruby-bonuses-1", ChallengeCategory.SunsetRuby, "The Great Herd", "Trigger the Elephant Bonus once.", "Die große Herde", "Aktiviere den Elefantenbonus einmal.", 1m, 150, p => p.ExpandedChallenges.RubyBonuses, false);
        Add("ruby-bonuses-10", ChallengeCategory.SunsetRuby, "Elephant Whisperer", "Trigger the Elephant Bonus 10 times.", "Elefantenflüsterer", "Aktiviere den Elefantenbonus 10-mal.", 10m, 500, p => p.ExpandedChallenges.RubyBonuses, false);
        Add("ruby-bonuses-50", ChallengeCategory.SunsetRuby, "Royal Herd", "Trigger the Elephant Bonus 50 times.", "Königliche Herde", "Aktiviere den Elefantenbonus 50-mal.", 50m, 1400, p => p.ExpandedChallenges.RubyBonuses, true);
        Add("ruby-bonuses-250", ChallengeCategory.SunsetRuby, "Herd of Legends", "Trigger the Elephant Bonus 250 times.", "Legendäre Herde", "Aktiviere den Elefantenbonus 250-mal.", 250m, 3500, p => p.ExpandedChallenges.RubyBonuses, true);
        Add("ruby-multiplier-50", ChallengeCategory.SunsetRuby, "Golden Ruby", "Receive at least 50 times the stake in one spin.", "Goldener Rubin", "Erhalte in einem Spin mindestens das 50-Fache des Einsatzes.", 50m, 250, p => p.ExpandedChallenges.RubyBestMultiplier, false);
        Add("ruby-multiplier-250", ChallengeCategory.SunsetRuby, "Ruby Sovereign", "Receive at least 250 times the stake in one spin.", "Rubinlegende", "Erhalte in einem Spin mindestens das 250-Fache des Einsatzes.", 250m, 1200, p => p.ExpandedChallenges.RubyBestMultiplier, true, "title-mastery-ruby");
        Add("empire-levels-1", ChallengeCategory.CasinoEmpire, "First Foundation", "Build your first casino building.", "Der erste Grundstein", "Errichte dein erstes Casino-Gebäude.", 1m, 50, p => p.ExpandedChallenges.EmpirePeakLevels, false);
        Add("empire-levels-20", ChallengeCategory.CasinoEmpire, "Grand Opening", "Reach 20 combined building levels in a single run.", "Große Eröffnung", "Erreiche 20 Gebäudestufen in einem Durchlauf.", 20m, 200, p => p.ExpandedChallenges.EmpirePeakLevels, false);
        Add("empire-levels-50", ChallengeCategory.CasinoEmpire, "Property Mogul", "Reach 50 combined building levels in a single run.", "Immobilienmogul", "Erreiche 50 Gebäudestufen in einem Durchlauf.", 50m, 500, p => p.ExpandedChallenges.EmpirePeakLevels, false);
        Add("empire-levels-96", ChallengeCategory.CasinoEmpire, "Perfect Casino", "Reach 96 combined building levels in a single run.", "Das perfekte Casino", "Erreiche 96 Gebäudestufen in einem Durchlauf.", 96m, 2500, p => p.ExpandedChallenges.EmpirePeakLevels, true, "title-mastery-empire");
        Add("empire-clicks-250", ChallengeCategory.CasinoEmpire, "Busy Hands", "Make 250 lifetime clicks.", "Fleißige Hände", "Klicke insgesamt 250-mal.", 250m, 75, p => p.ExpandedChallenges.EmpireClicks, false);
        Add("empire-clicks-5000", ChallengeCategory.CasinoEmpire, "Chip Artisan", "Make 5000 lifetime clicks.", "Chip-Künstler", "Klicke insgesamt 5000-mal.", 5000m, 350, p => p.ExpandedChallenges.EmpireClicks, false);
        Add("empire-clicks-20000", ChallengeCategory.CasinoEmpire, "Golden Hands", "Make 20000 lifetime clicks.", "Goldene Hände", "Klicke insgesamt 20000-mal.", 20000m, 1000, p => p.ExpandedChallenges.EmpireClicks, true);
        Add("empire-credits-1000000", ChallengeCategory.CasinoEmpire, "Millionaire", "Earn 1000000 lifetime construction credits.", "Millionär", "Verdiene insgesamt 1000000 Bau-Credits.", 1000000m, 250, p => p.ExpandedChallenges.EmpireLifetimeCredits, false);
        Add("empire-credits-50000000", ChallengeCategory.CasinoEmpire, "Casino Fortune", "Earn 50000000 lifetime construction credits.", "Casino-Vermögen", "Verdiene insgesamt 50000000 Bau-Credits.", 50000000m, 650, p => p.ExpandedChallenges.EmpireLifetimeCredits, false);
        Add("empire-credits-2000000000", ChallengeCategory.CasinoEmpire, "Empire Fortune", "Earn 2000000000 lifetime construction credits.", "Empire-Vermögen", "Verdiene insgesamt 2000000000 Bau-Credits.", 2000000000m, 1600, p => p.ExpandedChallenges.EmpireLifetimeCredits, true);
        Add("empire-prestige-1", ChallengeCategory.CasinoEmpire, "New Beginnings", "Reach Empire Prestige 1.", "Neuanfang", "Erreiche Empire-Prestige 1.", 1m, 250, p => p.ExpandedChallenges.EmpirePrestige, false);
        Add("empire-prestige-5", ChallengeCategory.CasinoEmpire, "Casino Dynasty", "Reach Empire Prestige 5.", "Casino-Dynastie", "Erreiche Empire-Prestige 5.", 5m, 900, p => p.ExpandedChallenges.EmpirePrestige, true);
        Add("empire-prestige-10", ChallengeCategory.CasinoEmpire, "Midnight Empire", "Reach Empire Prestige 10.", "Midnight Empire", "Erreiche Empire-Prestige 10.", 10m, 2200, p => p.ExpandedChallenges.EmpirePrestige, true);
        Add("empire-hybrid-5", ChallengeCategory.CasinoEmpire, "Inner Circle", "Complete the Inner Circle Legacy path.", "Inner Circle", "Vervollständige den Inner-Circle-Legacy-Pfad.", 5m, 1000, p => p.ExpandedChallenges.EmpireHybridUpgrades, true);
        Add("empire-paths-3", ChallengeCategory.CasinoEmpire, "Legacy Architect", "Complete all three Legacy paths.", "Architekt des Vermächtnisses", "Vervollständige alle drei Legacy-Pfade.", 3m, 2200, p => p.ExpandedChallenges.EmpireCompletePaths, true);
        Add("scratch-tickets-1", ChallengeCategory.Scratchcards, "Under the Surface", "Collect the result of 1 scratchcards.", "Unter der Oberfläche", "Schließe 1 Rubbellose durch Abholen des Ergebnisses ab.", 1m, 50, p => p.ExpandedChallenges.ScratchCompleted, false);
        Add("scratch-tickets-25", ChallengeCategory.Scratchcards, "Silver Dust", "Collect the result of 25 scratchcards.", "Silberstaub", "Schließe 25 Rubbellose durch Abholen des Ergebnisses ab.", 25m, 125, p => p.ExpandedChallenges.ScratchCompleted, false);
        Add("scratch-tickets-100", ChallengeCategory.Scratchcards, "Ticket Collector", "Collect the result of 100 scratchcards.", "Los-Sammler", "Schließe 100 Rubbellose durch Abholen des Ergebnisses ab.", 100m, 400, p => p.ExpandedChallenges.ScratchCompleted, false);
        Add("scratch-tickets-500", ChallengeCategory.Scratchcards, "Ticket Veteran", "Collect the result of 500 scratchcards.", "Rubbellos-Veteran", "Schließe 500 Rubbellose durch Abholen des Ergebnisses ab.", 500m, 1200, p => p.ExpandedChallenges.ScratchCompleted, true);
        Add("scratch-gold-1", ChallengeCategory.Scratchcards, "Gold Find", "Finish a Gold Rush ticket with a net profit.", "Goldfund", "Schließe ein Gold-Rush-Los mit Nettogewinn ab.", 1m, 100, p => p.ExpandedChallenges.ScratchGoldWins, false);
        Add("scratch-editions-4", ChallengeCategory.Scratchcards, "Four Editions", "Complete a ticket from all four editions.", "Vier Editionen", "Schließe ein Los jeder der vier Editionen ab.", 4m, 250, p => p.ExpandedChallenges.ScratchEditions, false);
        Add("scratch-winning-editions-4", ChallengeCategory.Scratchcards, "Ticket Connoisseur", "Earn a net profit on a ticket in every edition.", "Kenner aller Editionen", "Erziele mit einem Los jeder Edition einen Nettogewinn.", 4m, 750, p => p.ExpandedChallenges.ScratchWinningEditions, true, "title-mastery-scratch");
        Add("scratch-diamond-1", ChallengeCategory.Scratchcards, "Diamond Fever", "Collect the top Diamond Royale prize.", "Diamantenfieber", "Hole den Hauptpreis von Diamond Royale ab.", 1m, 1200, p => p.ExpandedChallenges.ScratchDiamondJackpot ? 1 : 0, true);
        Add("descent-attempts-1", ChallengeCategory.MidnightDescent, "First Descent", "Finish 1 Midnight Descent expeditions.", "Erster Abstieg", "Beende 1 Midnight-Descent-Expeditionen.", 1m, 75, p => p.ExpandedChallenges.DescentAttempts, false);
        Add("descent-attempts-10", ChallengeCategory.MidnightDescent, "Into the Darkness", "Finish 10 Midnight Descent expeditions.", "In die Dunkelheit", "Beende 10 Midnight-Descent-Expeditionen.", 10m, 200, p => p.ExpandedChallenges.DescentAttempts, false);
        Add("descent-attempts-50", ChallengeCategory.MidnightDescent, "Dungeon Regular", "Finish 50 Midnight Descent expeditions.", "Dungeon-Stammgast", "Beende 50 Midnight-Descent-Expeditionen.", 50m, 750, p => p.ExpandedChallenges.DescentAttempts, false);
        Add("descent-attempts-250", ChallengeCategory.MidnightDescent, "Below Midnight", "Finish 250 Midnight Descent expeditions.", "Unter Mitternacht", "Beende 250 Midnight-Descent-Expeditionen.", 250m, 2200, p => p.ExpandedChallenges.DescentAttempts, true);
        Add("descent-kills-100", ChallengeCategory.MidnightDescent, "Monster Hunter", "Defeat 100 enemies in completed expeditions.", "Monsterjäger", "Besiege 100 Gegner in beendeten Expeditionen.", 100m, 125, p => p.ExpandedChallenges.DescentKills, false);
        Add("descent-kills-1000", ChallengeCategory.MidnightDescent, "Depth Hunter", "Defeat 1000 enemies in completed expeditions.", "Jäger der Tiefe", "Besiege 1000 Gegner in beendeten Expeditionen.", 1000m, 500, p => p.ExpandedChallenges.DescentKills, false);
        Add("descent-kills-10000", ChallengeCategory.MidnightDescent, "The Deep Reaper", "Defeat 10000 enemies in completed expeditions.", "Sensenmann der Tiefe", "Besiege 10000 Gegner in beendeten Expeditionen.", 10000m, 2000, p => p.ExpandedChallenges.DescentKills, true);
        Add("descent-elites-5", ChallengeCategory.MidnightDescent, "Elite Hunter", "Defeat 5 elite enemies.", "Elitejäger", "Besiege 5 Elitegegner.", 5m, 150, p => p.ExpandedChallenges.DescentElites, false);
        Add("descent-elites-25", ChallengeCategory.MidnightDescent, "Elite Bane", "Defeat 25 elite enemies.", "Schrecken der Elite", "Besiege 25 Elitegegner.", 25m, 500, p => p.ExpandedChallenges.DescentElites, false);
        Add("descent-elites-100", ChallengeCategory.MidnightDescent, "Elite Legend", "Defeat 100 elite enemies.", "Elite-Legende", "Besiege 100 Elitegegner.", 100m, 1300, p => p.ExpandedChallenges.DescentElites, true);
        Add("descent-boss-1", ChallengeCategory.MidnightDescent, "Into the Depths", "Defeat at least 1 bosses in one expedition.", "In die Tiefe", "Besiege mindestens 1 Bosse in einer Expedition.", 1m, 200, p => p.ExpandedChallenges.DescentDeepestBoss, false);
        Add("descent-boss-2", ChallengeCategory.MidnightDescent, "Depths Conquered", "Defeat at least 2 bosses in one expedition.", "Eroberer der Tiefe", "Besiege mindestens 2 Bosse in einer Expedition.", 2m, 500, p => p.ExpandedChallenges.DescentDeepestBoss, false);
        Add("descent-boss-3", ChallengeCategory.MidnightDescent, "Hollow Crown", "Defeat at least 3 bosses in one expedition.", "Hohle Krone", "Besiege mindestens 3 Bosse in einer Expedition.", 3m, 1000, p => p.ExpandedChallenges.DescentDeepestBoss, true);
        Add("descent-wins-1", ChallengeCategory.MidnightDescent, "Emerging Victorious", "Win 1 expeditions.", "Siegreiche Rückkehr", "Gewinne 1 Expeditionen.", 1m, 350, p => p.ExpandedChallenges.DescentWins, false);
        Add("descent-wins-10", ChallengeCategory.MidnightDescent, "Dungeon Master", "Win 10 expeditions.", "Dungeon-Meister", "Gewinne 10 Expeditionen.", 10m, 900, p => p.ExpandedChallenges.DescentWins, true);
        Add("descent-wins-50", ChallengeCategory.MidnightDescent, "Eternal Descent", "Win 50 expeditions.", "Ewiger Abstieg", "Gewinne 50 Expeditionen.", 50m, 2500, p => p.ExpandedChallenges.DescentWins, true);
        Add("descent-classes-2", ChallengeCategory.MidnightDescent, "Versatile Adventurer", "Win with 2 different character classes.", "Vielseitiger Abenteurer", "Gewinne mit 2 verschiedenen Charakterklassen.", 2m, 500, p => p.ExpandedChallenges.DescentWinningClasses, false);
        Add("descent-classes-4", ChallengeCategory.MidnightDescent, "Crown of the Depths", "Win with 4 different character classes.", "Krone der Tiefe", "Gewinne mit 4 verschiedenen Charakterklassen.", 4m, 1800, p => p.ExpandedChallenges.DescentWinningClasses, true, "title-mastery-descent");
        Add("descent-relics-10", ChallengeCategory.MidnightDescent, "Relic Hunter", "Discover 10 distinct relics.", "Reliktjäger", "Entdecke 10 verschiedene Relikte.", 10m, 350, p => p.ExpandedChallenges.DescentDiscoveredRelics, false);
        Add("descent-relics-20", ChallengeCategory.MidnightDescent, "Relic Curator", "Discover 20 distinct relics.", "Reliktkurator", "Entdecke 20 verschiedene Relikte.", 20m, 800, p => p.ExpandedChallenges.DescentDiscoveredRelics, false);
        Add("descent-tracks-1", ChallengeCategory.MidnightDescent, "Soul Master", "Max out one permanent upgrade track.", "Seelenmeister", "Maximiere einen permanenten Upgrade-Pfad.", 1m, 650, p => p.ExpandedChallenges.DescentMaxedTracks, true);
        Add("descent-tracks-8", ChallengeCategory.MidnightDescent, "Ascended Soul", "Max out 8 permanent upgrade tracks.", "Aufgestiegene Seele", "Maximiere 8 permanente Upgrade-Pfade.", 8m, 2200, p => p.ExpandedChallenges.DescentMaxedTracks, true);
        Add("album-cards-25", ChallengeCategory.Collection, "Collector", "Own 25 distinct cards.", "Der Sammler", "Besitze 25 unterschiedliche Karten.", 25m, 100, p => p.Collection.OwnedCardIds.Count, false);
        Add("album-cards-50", ChallengeCategory.Collection, "Archive Builder", "Own 50 distinct cards.", "Archivar", "Besitze 50 unterschiedliche Karten.", 50m, 200, p => p.Collection.OwnedCardIds.Count, false);
        Add("album-cards-100", ChallengeCategory.Collection, "Gallery Owner", "Own 100 distinct cards.", "Galeriebesitzer", "Besitze 100 unterschiedliche Karten.", 100m, 550, p => p.Collection.OwnedCardIds.Count, false);
        Add("album-cards-120", ChallengeCategory.Collection, "Grand Gallery", "Own 120 distinct cards.", "Große Galerie", "Besitze 120 unterschiedliche Karten.", 120m, 1000, p => p.Collection.OwnedCardIds.Count, true);
        Add("album-legendary-1", ChallengeCategory.Collection, "Legendary Find", "Own 1 distinct Legendary cards.", "Legendärer Fund", "Besitze 1 unterschiedliche legendäre Karten.", 1m, 150, p => CollectionCatalog.Cards.Count(c => c.Rarity == CollectionRarity.Legendary && p.Collection.OwnedCardIds.Contains(c.Id)), false);
        Add("album-legendary-10", ChallengeCategory.Collection, "Keeper of Legends", "Own 10 distinct Legendary cards.", "Hüter der Legenden", "Besitze 10 unterschiedliche legendäre Karten.", 10m, 500, p => CollectionCatalog.Cards.Count(c => c.Rarity == CollectionRarity.Legendary && p.Collection.OwnedCardIds.Contains(c.Id)), false);
        Add("album-themes-1", ChallengeCategory.Collection, "First Exhibition", "Complete 1 distinct card sets.", "Erste Ausstellung", "Vervollständige 1 verschiedene Kartensets.", 1m, 250, p => CollectionCatalog.Themes.Count(t => CollectionService.IsThemeComplete(p,t)), false);
        Add("album-themes-5", ChallengeCategory.Collection, "Curator", "Complete 5 distinct card sets.", "Kurator", "Vervollständige 5 verschiedene Kartensets.", 5m, 650, p => CollectionCatalog.Themes.Count(t => CollectionService.IsThemeComplete(p,t)), false);
        Add("album-themes-12", ChallengeCategory.Collection, "Grand Exhibition", "Complete 12 distinct card sets.", "Große Ausstellung", "Vervollständige 12 verschiedene Kartensets.", 12m, 1600, p => CollectionCatalog.Themes.Count(t => CollectionService.IsThemeComplete(p,t)), true);
        Add("album-themes-16", ChallengeCategory.Collection, "Grand Curator", "Complete 16 distinct card sets.", "Das Museum", "Vervollständige 16 verschiedene Kartensets.", 16m, 3000, p => CollectionCatalog.Themes.Count(t => CollectionService.IsThemeComplete(p,t)), true, "title-mastery-album");
        Add("album-ultra-1", ChallengeCategory.Collection, "Rare Gallery", "Complete one ultra-rare card set.", "Seltene Galerie", "Vervollständige ein ultraseltenes Kartenset.", 1m, 1200, p => CollectionCatalog.Themes.Count(t => t.UltraRare && CollectionService.IsThemeComplete(p,t)), true);
        Add("album-packs-25", ChallengeCategory.Collection, "A Stack of Packs", "Open 25 card packs.", "Ein Stapel Packs", "Öffne 25 Kartenpakete.", 25m, 150, p => p.Collection.PacksOpened, false);
        Add("dice-precision-score-350", ChallengeCategory.MidnightDice, "Dice Virtuoso", "Score at least 350 points in one completed game.", "Perfektion", "Erreiche mindestens 350 Punkte in einer abgeschlossenen Partie.", 350m, 900, p => p.Kniffel.BestScore, true, "title-mastery-dice");
        Add("dice-multi-kniffel-1", ChallengeCategory.MidnightDice, "Double Delight", "Complete 1 games with at least two Kniffels in each.", "Doppelt hält besser", "Beende 1 Partien mit jeweils mindestens zwei Kniffeln.", 1m, 350, p => p.Kniffel.MultipleKniffelGames, false);
        Add("dice-multi-kniffel-10", ChallengeCategory.MidnightDice, "Fivefold Fortune", "Complete 10 games with at least two Kniffels in each.", "Fünffaches Glück", "Beende 10 Partien mit jeweils mindestens zwei Kniffeln.", 10m, 1000, p => p.Kniffel.MultipleKniffelGames, true);
        Add("dice-no-scratch-1", ChallengeCategory.MidnightDice, "Full Sheet", "Complete a game with positive points in every category.", "Das volle Blatt", "Beende eine Partie mit positiven Punkten in jeder Kategorie.", 1m, 500, p => p.Kniffel.NoScratchGames, true);
        Add("mastery-main-modes-12", ChallengeCategory.Mastery, "World Traveler", "Complete a round, spin, order or game in all 11 original remaining main casino modes.", "Weltenbummler", "Schließe in allen elf verbleibenden ursprünglichen Hauptspielmodi eine Runde, einen Spin, einen Auftrag oder ein Spiel ab.", 11m, 500, p => MainModes(p), false);
        Add("mastery-lounge-variety-4", ChallengeCategory.Mastery, "A Beautiful Evening", "Complete games in 4 different puzzle and strategy lounge modes.", "Ein schöner Abend", "Schließe Spiele in 4 verschiedenen Rätsel- und Strategiespielen der Lounge ab.", 4m, 350, p => LoungeModes(p), false);
        Add("mastery-lounge-variety-7", ChallengeCategory.Mastery, "Lounge Explorer", "Complete games in 7 different puzzle and strategy lounge modes.", "Lounge-Entdecker", "Schließe Spiele in 7 verschiedenen Rätsel- und Strategiespielen der Lounge ab.", 7m, 700, p => LoungeModes(p), false);
        Add("mastery-arcade-expert-10", ChallengeCategory.Mastery, "Arcade Enthusiast", "Reach the Expert score challenge in 10 different Arcade games.", "Arcade-Enthusiast", "Erreiche die Experten-Punkte-Challenge in 10 verschiedenen Arcade-Spielen.", 10m, 1500, p => ArcadeExperts(p), false);
        Add("mastery-arcade-expert-20", ChallengeCategory.Mastery, "Arcade Royalty", "Reach the Expert score challenge in 20 different Arcade games.", "Arcade-König", "Erreiche die Experten-Punkte-Challenge in 20 verschiedenen Arcade-Spielen.", 20m, 3500, p => ArcadeExperts(p), true, "title-mastery-arcade");
        Add("mastery-lounge-endgame-7", ChallengeCategory.Mastery, "Lounge Maestro", "Complete an endgame challenge in all seven puzzle and strategy lounge categories.", "Meister der Lounge", "Schließe in jeder der sieben Rätsel- und Strategie-Kategorien der Lounge einen Endgame-Erfolg ab.", 7m, 3500, p => LoungeEndgame(p), true, "title-mastery-lounge");
        Add("mastery-endgame-25", ChallengeCategory.Mastery, "Midnight Elite", "Complete 25 non-mastery endgame challenges.", "Midnight-Elite", "Schließe 25 Endgame-Challenges außerhalb der Mastery-Kategorie ab.", 25m, 1000, p => EndgameCount(p), false);
        Add("mastery-endgame-50", ChallengeCategory.Mastery, "Club Elite", "Complete 50 non-mastery endgame challenges.", "Elite des Midnight Clubs", "Schließe 50 Endgame-Challenges außerhalb der Mastery-Kategorie ab.", 50m, 2500, p => EndgameCount(p), true);
        Add("mastery-endgame-100", ChallengeCategory.Mastery, "Club Legend", "Complete 100 non-mastery endgame challenges.", "Club-Legende", "Schließe 100 Endgame-Challenges außerhalb der Mastery-Kategorie ab.", 100m, 5000, p => EndgameCount(p), true);
        Add("mastery-claimed-100", ChallengeCategory.Mastery, "Achievement Hunter", "Claim 100 non-mastery challenges (automatic puzzle awards count).", "Erfolgsjäger", "Hole 100 Challenges außerhalb der Mastery-Kategorie ab (automatische Puzzle-Belohnungen zählen).", 100m, 500, p => NonMasteryClaimed(p), false);
        Add("mastery-claimed-250", ChallengeCategory.Mastery, "Achievement Collector", "Claim 250 non-mastery challenges (automatic puzzle awards count).", "Erfolgssammler", "Hole 250 Challenges außerhalb der Mastery-Kategorie ab (automatische Puzzle-Belohnungen zählen).", 250m, 1500, p => NonMasteryClaimed(p), false);
        Add("mastery-claimed-500", ChallengeCategory.Mastery, "Midnight Completionist", "Claim 500 non-mastery challenges (automatic puzzle awards count).", "Midnight Completionist", "Hole 500 Challenges außerhalb der Mastery-Kategorie ab (automatische Puzzle-Belohnungen zählen).", 500m, 5000, p => NonMasteryClaimed(p), true, "title-mastery-club");
        Add("memory-perfect-master-1", ChallengeCategory.Memory, "Memory Genius", "Complete a Master Memory board without wrong matches.", "Gedächtnisgenie", "Schließe ein Master-Memory ohne Fehlversuche ab.", 1m, 500, p => p.Memory.PerfectMasterGames, true);
        Add("memory-perfect-master-10", ChallengeCategory.Memory, "Flawless Memory", "Complete 10 Master Memory boards without wrong matches.", "Fehlerloses Gedächtnis", "Schließe 10 Master-Memorys ohne Fehlversuche ab.", 10m, 1400, p => p.Memory.PerfectMasterGames, true);
        Add("sudoku-master-no-hint-1", ChallengeCategory.Sudoku, "Independent Mind", "Solve a Master Sudoku without hints.", "Klarer Kopf", "Löse ein Master-Sudoku ohne Hinweise.", 1m, 350, p => p.Sudoku.MasterNoHintCompletions);
        Add("sudoku-master-no-hint-10", ChallengeCategory.Sudoku, "Master Logic", "Solve 10 Master Sudoku puzzles without hints.", "Meister der Logik", "Löse 10 Master-Sudokus ohne Hinweise.", 10m, 1400, p => p.Sudoku.MasterNoHintCompletions, true);
        Add("sweep-expert-speed-1", ChallengeCategory.Minesweeper, "Under Pressure", "Win an Expert board in under 180 seconds.", "Unter Zeitdruck", "Gewinne ein Expertenfeld in unter 180 Sekunden.", 1m, 500, p => p.Minesweeper.FastExpertWins, true);
        Add("sweep-expert-speed-10", ChallengeCategory.Minesweeper, "Quick Sweep", "Win 10 Expert boards in under 180 seconds each.", "Blitzräumer", "Gewinne 10 Expertenfelder in jeweils unter 180 Sekunden.", 10m, 1400, p => p.Minesweeper.FastExpertWins, true);
        Add("bastion-perfect-1", ChallengeCategory.TowerDefense, "Untouchable", "Win a normal stage without losing a life.", "Unberührbar", "Gewinne eine normale Stage ohne Lebensverlust.", 1m, 500, p => p.TowerDefense.PerfectVictories, true);
        Add("bastion-minimal-1", ChallengeCategory.TowerDefense, "The Minimalist", "Win a normal stage without ever having more than three towers at once.", "Der Minimalist", "Gewinne eine normale Stage mit nie mehr als drei gleichzeitig platzierten Türmen.", 1m, 750, p => p.TowerDefense.MinimalVictories, true);
        Add("mastery-story-endings-12", ChallengeCategory.Mastery, "Master Detective", "Discover all twelve registered Adventure endings.", "Meisterdetektiv", "Entdecke alle zwölf registrierten Adventure-Enden.", 12m, 1500, p => AdventureChallengeCatalog.All.Count(c => c.Id.StartsWith("adventure-black-stag-", StringComparison.Ordinal) || c.Id.StartsWith("adventure-drowned-bell-", StringComparison.Ordinal) ? AdventureChallengeCatalog.Progress(p,c) >= c.Goal : false), true);
        Add("gambit-story-after-hours", ChallengeCategory.MidnightGambit, "After Closing", "Finish The Last Hand Ledger.", "Nach Geschäftsschluss", "Schließe Das Buch der letzten Hand ab.", 1m, 100, p => p.GambitStoryRecords.Opened + p.GambitStoryRecords.Recorded, true, "title-gambit-last-hand");
        Add("gambit-story-all-names", ChallengeCategory.MidnightGambit, "Every Name", "Open the ledger and release the names.", "Alle Namen", "Öffne das Buch und gib die Namen frei.", 1m, 100, p => p.GambitStoryRecords.Opened);
        Add("gambit-story-open-books", ChallengeCategory.MidnightGambit, "Open Books", "Strike the names and stand surety for the archive.", "Offene Bücher", "Trage die Namen aus und bürge für das Archiv.", 1m, 100, p => p.GambitStoryRecords.Recorded);
        Add("gambit-runs-1", ChallengeCategory.MidnightGambit, "Night Visitor", "Start campaigns: 1.", "Nachtbesucher", "Starte Kampagnen: 1.", 1m, 100, p => p.GambitRecords.Runs, false);
        Add("gambit-runs-10", ChallengeCategory.MidnightGambit, "Night Visitor 2", "Start campaigns: 10.", "Nachtbesucher 2", "Starte Kampagnen: 10.", 10m, 250, p => p.GambitRecords.Runs, false);
        Add("gambit-runs-50", ChallengeCategory.MidnightGambit, "Night Visitor 3", "Start campaigns: 50.", "Nachtbesucher 3", "Starte Kampagnen: 50.", 50m, 400, p => p.GambitRecords.Runs, false);
        Add("gambit-runs-100", ChallengeCategory.MidnightGambit, "Night Visitor 4", "Start campaigns: 100.", "Nachtbesucher 4", "Starte Kampagnen: 100.", 100m, 550, p => p.GambitRecords.Runs, true);
        Add("gambit-wins-1", ChallengeCategory.MidnightGambit, "First Blood", "Win campaigns: 1.", "Erstes Blut", "Gewinne Kampagnen: 1.", 1m, 100, p => p.GambitRecords.Wins, false);
        Add("gambit-wins-5", ChallengeCategory.MidnightGambit, "First Blood 2", "Win campaigns: 5.", "Erstes Blut 2", "Gewinne Kampagnen: 5.", 5m, 250, p => p.GambitRecords.Wins, false);
        Add("gambit-wins-20", ChallengeCategory.MidnightGambit, "First Blood 3", "Win campaigns: 20.", "Erstes Blut 3", "Gewinne Kampagnen: 20.", 20m, 400, p => p.GambitRecords.Wins, false);
        Add("gambit-wins-50", ChallengeCategory.MidnightGambit, "First Blood 4", "Win campaigns: 50.", "Erstes Blut 4", "Gewinne Kampagnen: 50.", 50m, 550, p => p.GambitRecords.Wins, true);
        Add("gambit-battles-10", ChallengeCategory.MidnightGambit, "Battle Tested", "Win battles: 10.", "Kampferprobt", "Gewinne Kämpfe: 10.", 10m, 100, p => p.GambitRecords.Battles, false);
        Add("gambit-battles-50", ChallengeCategory.MidnightGambit, "Battle Tested 2", "Win battles: 50.", "Kampferprobt 2", "Gewinne Kämpfe: 50.", 50m, 250, p => p.GambitRecords.Battles, false);
        Add("gambit-battles-250", ChallengeCategory.MidnightGambit, "Battle Tested 3", "Win battles: 250.", "Kampferprobt 3", "Gewinne Kämpfe: 250.", 250m, 400, p => p.GambitRecords.Battles, false);
        Add("gambit-battles-1000", ChallengeCategory.MidnightGambit, "Battle Tested 4", "Win battles: 1000.", "Kampferprobt 4", "Gewinne Kämpfe: 1000.", 1000m, 550, p => p.GambitRecords.Battles, true);
        Add("gambit-cards-100", ChallengeCategory.MidnightGambit, "Card Weaver", "Play cards: 100.", "Kartenweber", "Spiele Karten: 100.", 100m, 100, p => p.GambitRecords.Cards, false);
        Add("gambit-cards-1000", ChallengeCategory.MidnightGambit, "Card Weaver 2", "Play cards: 1000.", "Kartenweber 2", "Spiele Karten: 1000.", 1000m, 250, p => p.GambitRecords.Cards, false);
        Add("gambit-cards-5000", ChallengeCategory.MidnightGambit, "Card Weaver 3", "Play cards: 5000.", "Kartenweber 3", "Spiele Karten: 5000.", 5000m, 400, p => p.GambitRecords.Cards, true);
        Add("gambit-elites-1", ChallengeCategory.MidnightGambit, "Elite Hunter", "Defeat elite encounters: 1.", "Elitenjäger", "Besiege Elitebegegnungen: 1.", 1m, 100, p => p.GambitRecords.Elites, false);
        Add("gambit-elites-10", ChallengeCategory.MidnightGambit, "Elite Hunter 2", "Defeat elite encounters: 10.", "Elitenjäger 2", "Besiege Elitebegegnungen: 10.", 10m, 250, p => p.GambitRecords.Elites, false);
        Add("gambit-elites-50", ChallengeCategory.MidnightGambit, "Elite Hunter 3", "Defeat elite encounters: 50.", "Elitenjäger 3", "Besiege Elitebegegnungen: 50.", 50m, 400, p => p.GambitRecords.Elites, true);
        Add("gambit-guardians-1", ChallengeCategory.MidnightGambit, "Guardian Slayer", "Defeat guardians: 1.", "Wächterbezwinger", "Besiege Wächter: 1.", 1m, 100, p => p.GambitRecords.Guardians, false);
        Add("gambit-guardians-10", ChallengeCategory.MidnightGambit, "Guardian Slayer 2", "Defeat guardians: 10.", "Wächterbezwinger 2", "Besiege Wächter: 10.", 10m, 250, p => p.GambitRecords.Guardians, false);
        Add("gambit-guardians-50", ChallengeCategory.MidnightGambit, "Guardian Slayer 3", "Defeat guardians: 50.", "Wächterbezwinger 3", "Besiege Wächter: 50.", 50m, 400, p => p.GambitRecords.Guardians, true);
        Add("gambit-potions-5", ChallengeCategory.MidnightGambit, "Potion Master", "Use potions: 5.", "Trankmeister", "Benutze Tränke: 5.", 5m, 100, p => p.GambitRecords.Potions, false);
        Add("gambit-potions-25", ChallengeCategory.MidnightGambit, "Potion Master 2", "Use potions: 25.", "Trankmeister 2", "Benutze Tränke: 25.", 25m, 250, p => p.GambitRecords.Potions, true);
        Add("gambit-upgrades-10", ChallengeCategory.MidnightGambit, "Forgemaster", "Upgrade cards: 10.", "Schmiedemeister", "Verbessere Karten: 10.", 10m, 100, p => p.GambitRecords.Upgrades, false);
        Add("gambit-upgrades-50", ChallengeCategory.MidnightGambit, "Forgemaster 2", "Upgrade cards: 50.", "Schmiedemeister 2", "Verbessere Karten: 50.", 50m, 250, p => p.GambitRecords.Upgrades, true);
        Add("gambit-gold-spent-500", ChallengeCategory.MidnightGambit, "Night Merchant", "Spend campaign gold: 500.", "Nachthändler", "Gib Kampagnengold aus: 500.", 500m, 100, p => p.GambitRecords.GoldSpent, false);
        Add("gambit-gold-spent-2500", ChallengeCategory.MidnightGambit, "Night Merchant 2", "Spend campaign gold: 2500.", "Nachthändler 2", "Gib Kampagnengold aus: 2500.", 2500m, 250, p => p.GambitRecords.GoldSpent, true);
        Add("gambit-flawless", ChallengeCategory.MidnightGambit, "Untouchable", "Defeat a guardian without losing HP during battle.", "Unberührbar", "Besiege einen Wächter ohne LP-Verlust im Kampf.", 1m, 350, p => p.GambitRecords.FlawlessGuardians, false);
        Add("gambit-poison", ChallengeCategory.MidnightGambit, "Toxic Overload", "Reach 100 Poison on one enemy.", "Giftüberladung", "Erreiche 100 Gift auf einem Gegner.", 100m, 500, p => p.GambitRecords.PeakPoison, true);
        Add("gambit-minimal", ChallengeCategory.MidnightGambit, "Minimalist", "Win a regular campaign with at most ten cards.", "Minimalist", "Gewinne eine reguläre Kampagne mit höchstens zehn Karten.", 1m, 500, p => p.GambitRecords.MinimalWins, true);
        Add("gambit-rich", ChallengeCategory.MidnightGambit, "Golden Empire", "Hold 500 campaign gold at once.", "Goldimperium", "Besitze gleichzeitig 500 Kampagnengold.", 500m, 350, p => p.GambitRecords.PeakGold, false);
        Add("gambit-one-hp", ChallengeCategory.MidnightGambit, "Against All Odds", "Win a battle at exactly one HP.", "Gegen jede Chance", "Gewinne einen Kampf mit genau einem LP.", 1m, 250, p => p.GambitRecords.OneHpWins, false);
        Add("gambit-relics", ChallengeCategory.MidnightGambit, "Relic Archive", "Acquire 40 different relics.", "Reliktarchiv", "Erwirb 40 verschiedene Relikte.", 40m, 700, p => p.GambitRecords.SeenRelics.Length, true);
        Add("gambit-all-guardians", ChallengeCategory.MidnightGambit, "The Six Thrones", "Defeat all six guardians.", "Die sechs Throne", "Besiege alle sechs Wächter.", 6m, 500, p => p.GambitRecords.SeenGuardians.Length, false);
        Add("gambit-all-classes", ChallengeCategory.MidnightGambit, "Four Paths", "Win a regular campaign with each class.", "Vier Pfade", "Gewinne regulär mit jeder Klasse.", 4m, 600, p => p.GambitRecords.WinningClasses, true);
        Add("gambit-all-archetypes", ChallengeCategory.MidnightGambit, "Master of All", "Win a regular campaign with all twelve archetypes.", "Meister aller Pfade", "Gewinne regulär mit allen zwölf Archetypen.", 12m, 1600, p => p.GambitRecords.WinningArchetypes, true, "title-gambit-master");
        Add("gambit-ascension-2", ChallengeCategory.MidnightGambit, "Ascension 2", "Win at Ascension 2 or higher.", "Aufstieg 2", "Gewinne auf Aufstieg 2 oder höher.", 2m, 300, p => p.GambitRecords.BestAscension+1, false);
        Add("gambit-ascension-3", ChallengeCategory.MidnightGambit, "Ascension 3", "Win at Ascension 3 or higher.", "Aufstieg 3", "Gewinne auf Aufstieg 3 oder höher.", 3m, 450, p => p.GambitRecords.BestAscension+1, false);
        Add("gambit-ascension-4", ChallengeCategory.MidnightGambit, "Ascension 4", "Win at Ascension 4 or higher.", "Aufstieg 4", "Gewinne auf Aufstieg 4 oder höher.", 4m, 600, p => p.GambitRecords.BestAscension+1, false);
        Add("gambit-ascension-5", ChallengeCategory.MidnightGambit, "Ascension 5", "Win at Ascension 5 or higher.", "Aufstieg 5", "Gewinne auf Aufstieg 5 oder höher.", 5m, 750, p => p.GambitRecords.BestAscension+1, false);
        Add("gambit-ascension-6", ChallengeCategory.MidnightGambit, "Ascension 6", "Win at Ascension 6 or higher.", "Aufstieg 6", "Gewinne auf Aufstieg 6 oder höher.", 6m, 900, p => p.GambitRecords.BestAscension+1, true);
        Add("gambit-ascension-7", ChallengeCategory.MidnightGambit, "Ascension 7", "Win at Ascension 7 or higher.", "Aufstieg 7", "Gewinne auf Aufstieg 7 oder höher.", 7m, 1050, p => p.GambitRecords.BestAscension+1, true);
        Add("gambit-ascension-8", ChallengeCategory.MidnightGambit, "Midnight Survivor", "Win at Ascension 8 or higher.", "Mitternachtsüberlebender", "Gewinne auf Aufstieg 8 oder höher.", 8m, 1200, p => p.GambitRecords.BestAscension+1, true, "title-gambit-midnight");
        Add("gambit-trial-0", ChallengeCategory.MidnightGambit, "Glass Cannon", "Win the Glass Cannon challenge.", "Glaskanone", "Gewinne die Herausforderung Glaskanone.", 1m, 300, p => p.GambitRecords.Challenges[0].Wins, true);
        Add("gambit-trial-1", ChallengeCategory.MidnightGambit, "Endless Debt", "Win the Endless Debt challenge.", "Endlose Schuld", "Gewinne die Herausforderung Endlose Schuld.", 1m, 300, p => p.GambitRecords.Challenges[1].Wins, true);
        Add("gambit-trial-2", ChallengeCategory.MidnightGambit, "Collector", "Win the Collector challenge.", "Sammler", "Gewinne die Herausforderung Sammler.", 1m, 300, p => p.GambitRecords.Challenges[2].Wins, true);
        Add("gambit-trial-3", ChallengeCategory.MidnightGambit, "Poverty", "Win the Poverty challenge.", "Armut", "Gewinne die Herausforderung Armut.", 1m, 300, p => p.GambitRecords.Challenges[3].Wins, true);
        Add("gambit-trial-4", ChallengeCategory.MidnightGambit, "Purist", "Win the Purist challenge.", "Purist", "Gewinne die Herausforderung Purist.", 1m, 300, p => p.GambitRecords.Challenges[4].Wins, true);
        Add("gambit-trial-5", ChallengeCategory.MidnightGambit, "Wild Magic", "Win the Wild Magic challenge.", "Wilde Magie", "Gewinne die Herausforderung Wilde Magie.", 1m, 300, p => p.GambitRecords.Challenges[5].Wins, true);
        Add("gambit-all-trials", ChallengeCategory.MidnightGambit, "Keeper of Trials", "Win all six challenge campaigns.", "Hüter der Prüfungen", "Gewinne alle sechs Herausforderungen.", 6m, 1500, p => p.GambitRecords.ChallengeWins, true, "title-gambit-trials");
        Add("gambit-gauntlet-entry", ChallengeCategory.MidnightGambit, "Beyond the Gates", "Enter the post-victory gauntlet.", "Jenseits der Tore", "Betritt die Prüfungen nach einem Kampagnensieg.", 1m, 150, p => p.GambitRecords.Gauntlets);
        Add("gambit-gauntlet-3", ChallengeCategory.MidnightGambit, "Nightfall", "Clear three gauntlet stages in one run.", "Einbruch der Nacht", "Bestehe drei Prüfungen in einem Lauf.", 3m, 300, p => p.GambitRecords.BestGauntlet);
        Add("gambit-gauntlet-6", ChallengeCategory.MidnightGambit, "No Retreat", "Clear six gauntlet stages in one run.", "Kein Rückzug", "Bestehe sechs Prüfungen in einem Lauf.", 6m, 600, p => p.GambitRecords.BestGauntlet, true);
        Add("gambit-gauntlet-9", ChallengeCategory.MidnightGambit, "Deep Midnight", "Clear nine gauntlet stages in one run.", "Tiefe Mitternacht", "Bestehe neun Prüfungen in einem Lauf.", 9m, 1000, p => p.GambitRecords.BestGauntlet, true);
        Add("gambit-gauntlet-12", ChallengeCategory.MidnightGambit, "Beyond Midnight", "Complete all twelve gauntlet stages.", "Jenseits der Mitternacht", "Bestehe alle zwölf Prüfungen.", 1m, 1800, p => p.GambitRecords.GauntletWins, true, "title-gambit-beyond");
        Add("gambit-gauntlet-all-classes", ChallengeCategory.MidnightGambit, "Four Crowns", "Complete the gauntlet with each class.", "Vier Kronen", "Bestehe alle Prüfungen mit jeder Klasse.", 4m, 3500, p => p.GambitRecords.GauntletClassBest.Count(x=>x>=12), true, "title-gambit-four-crowns");
        Add("chess-played-1", ChallengeCategory.Chess, "Completed games · 1", "Record 1 completed games.", "Abgeschlossene Partien · 1", "1 Abgeschlossene Partien erreichen.", 1m, 100, p => p.Chess.Completed, false);
        Add("chess-played-10", ChallengeCategory.Chess, "Completed games · 10", "Record 10 completed games.", "Abgeschlossene Partien · 10", "10 Abgeschlossene Partien erreichen.", 10m, 300, p => p.Chess.Completed, false);
        Add("chess-played-50", ChallengeCategory.Chess, "Completed games · 50", "Record 50 completed games.", "Abgeschlossene Partien · 50", "50 Abgeschlossene Partien erreichen.", 50m, 800, p => p.Chess.Completed, false);
        Add("chess-played-200", ChallengeCategory.Chess, "Completed games · 200", "Record 200 completed games.", "Abgeschlossene Partien · 200", "200 Abgeschlossene Partien erreichen.", 200m, 2000, p => p.Chess.Completed, true);
        Add("chess-wins-1", ChallengeCategory.Chess, "Victories · 1", "Record 1 victories.", "Siege · 1", "1 Siege erreichen.", 1m, 100, p => p.Chess.Wins, false);
        Add("chess-wins-10", ChallengeCategory.Chess, "Victories · 10", "Record 10 victories.", "Siege · 10", "10 Siege erreichen.", 10m, 300, p => p.Chess.Wins, false);
        Add("chess-wins-50", ChallengeCategory.Chess, "Victories · 50", "Record 50 victories.", "Siege · 50", "50 Siege erreichen.", 50m, 800, p => p.Chess.Wins, false);
        Add("chess-wins-100", ChallengeCategory.Chess, "Victories · 100", "Record 100 victories.", "Siege · 100", "100 Siege erreichen.", 100m, 2000, p => p.Chess.Wins, true);
        Add("chess-normal-1", ChallengeCategory.Chess, "Normal wins · 1", "Record 1 normal wins.", "Siege auf Normal · 1", "1 Siege auf Normal erreichen.", 1m, 100, p => p.Chess.NormalWins, false);
        Add("chess-normal-10", ChallengeCategory.Chess, "Normal wins · 10", "Record 10 normal wins.", "Siege auf Normal · 10", "10 Siege auf Normal erreichen.", 10m, 300, p => p.Chess.NormalWins, true);
        Add("chess-hard-1", ChallengeCategory.Chess, "Hard wins · 1", "Record 1 hard wins.", "Siege auf Schwer · 1", "1 Siege auf Schwer erreichen.", 1m, 100, p => p.Chess.HardWins, false);
        Add("chess-hard-10", ChallengeCategory.Chess, "Hard wins · 10", "Record 10 hard wins.", "Siege auf Schwer · 10", "10 Siege auf Schwer erreichen.", 10m, 300, p => p.Chess.HardWins, true);
        Add("chess-expert-1", ChallengeCategory.Chess, "Expert wins · 1", "Record 1 expert wins.", "Siege auf Experte · 1", "1 Siege auf Experte erreichen.", 1m, 100, p => p.Chess.ExpertWins, false);
        Add("chess-expert-10", ChallengeCategory.Chess, "Expert wins · 10", "Record 10 expert wins.", "Siege auf Experte · 10", "10 Siege auf Experte erreichen.", 10m, 300, p => p.Chess.ExpertWins, true);
        Add("chess-check-25", ChallengeCategory.Chess, "Checks delivered · 25", "Record 25 checks delivered.", "Schachgebote · 25", "25 Schachgebote erreichen.", 25m, 100, p => p.Chess.Checks, false);
        Add("chess-check-100", ChallengeCategory.Chess, "Checks delivered · 100", "Record 100 checks delivered.", "Schachgebote · 100", "100 Schachgebote erreichen.", 100m, 300, p => p.Chess.Checks, true);
        Add("chess-castle-10", ChallengeCategory.Chess, "Castling moves · 10", "Record 10 castling moves.", "Rochaden · 10", "10 Rochaden erreichen.", 10m, 100, p => p.Chess.Castles, true);
        Add("chess-promotion-5", ChallengeCategory.Chess, "Pawn promotions · 5", "Record 5 pawn promotions.", "Bauernumwandlungen · 5", "5 Bauernumwandlungen erreichen.", 5m, 100, p => p.Chess.Promotions, false);
        Add("chess-streak-5", ChallengeCategory.Chess, "Win streak · 5", "Reach 5 win streak in a row.", "Siegesserie · 5", "5 Siegesserie in Folge erreichen.", 5m, 100, p => p.Chess.BestStreak, false);
        Add("chess-short-5", ChallengeCategory.Chess, "Wins in 30 moves or fewer · 5", "Record 5 wins in 30 moves or fewer.", "Siege in höchstens 30 Zügen · 5", "5 Siege in höchstens 30 Zügen erreichen.", 5m, 100, p => p.Chess.ShortWins, false);
        Add("chess-easy-5", ChallengeCategory.Chess, "Opening Repertoire", "Win 5 games on Easy.", "Eröffnungsrepertoire", "Gewinne 5 Partien auf Einfach.", 5m, 200, p => p.Chess.EasyWins, false);
        Add("chess-captures-100", ChallengeCategory.Chess, "Material Advantage", "Capture 100 opposing pieces in completed, non-resigned games.", "Materialvorteil", "Schlage 100 gegnerische Figuren in abgeschlossenen Partien ohne Aufgabe.", 100m, 300, p => p.Chess.Captures, false);
        Add("chess-mate-10", ChallengeCategory.Chess, "Master of the Final Move", "Win 10 games by checkmate.", "Meister des letzten Zuges", "Gewinne 10 Partien durch Schachmatt.", 10m, 600, p => p.Chess.MateWins, false);
        Add("chess-moves-1000", ChallengeCategory.Chess, "A Thousand Decisions", "Make 1,000 moves in completed, non-resigned games.", "Tausend Entscheidungen", "Spiele 1.000 Züge in abgeschlossenen Partien ohne Aufgabe.", 1000m, 700, p => p.Chess.Moves, true);
        Add("chess-draws-5", ChallengeCategory.Chess, "Equal Footing", "Finish 5 games in a draw.", "Auf Augenhöhe", "Beende 5 Partien mit einem Remis.", 5m, 150, p => p.Chess.Draws, false);
        Add("jewels-clear-1", ChallengeCategory.Jewels, "First Facet", "Earn at least one star in one distinct level.", "Erste Facette", "Erreiche mindestens einen Stern in einem Level.", 1m, 75, p => Jewels.JewelProgress.Cleared(p.Jewels), false);
        Add("jewels-clear-5", ChallengeCategory.Jewels, "Gem Apprentice", "Earn at least one star in 5 distinct levels.", "Edelstein-Lehrling", "Erreiche mindestens einen Stern in 5 unterschiedlichen Leveln.", 5m, 150, p => Jewels.JewelProgress.Cleared(p.Jewels), false);
        Add("jewels-clear-10", ChallengeCategory.Jewels, "Room Explorer", "Earn at least one star in 10 distinct levels.", "Raum-Entdecker", "Erreiche mindestens einen Stern in 10 unterschiedlichen Leveln.", 10m, 250, p => Jewels.JewelProgress.Cleared(p.Jewels), false);
        Add("jewels-clear-25", ChallengeCategory.Jewels, "Royal Collector", "Earn at least one star in 25 distinct levels.", "Königlicher Sammler", "Erreiche mindestens einen Stern in 25 unterschiedlichen Leveln.", 25m, 500, p => Jewels.JewelProgress.Cleared(p.Jewels), false);
        Add("jewels-clear-50", ChallengeCategory.Jewels, "Palace Artisan", "Earn at least one star in 50 distinct levels.", "Palastjuwelier", "Erreiche mindestens einen Stern in 50 unterschiedlichen Leveln.", 50m, 900, p => Jewels.JewelProgress.Cleared(p.Jewels), true);
        Add("jewels-clear-75", ChallengeCategory.Jewels, "Dynasty Explorer", "Earn at least one star in 75 distinct levels.", "Entdecker der Dynastie", "Erreiche mindestens einen Stern in 75 unterschiedlichen Leveln.", 75m, 1300, p => Jewels.JewelProgress.Cleared(p.Jewels), true);
        Add("jewels-clear-100", ChallengeCategory.Jewels, "Crown of the Campaign", "Earn at least one star in 100 distinct levels.", "Krone der Kampagne", "Erreiche mindestens einen Stern in 100 unterschiedlichen Leveln.", 100m, 2200, p => Jewels.JewelProgress.Cleared(p.Jewels), true);
        Add("jewels-stars-10", ChallengeCategory.Jewels, "A Handful of Stars", "Collect 10 permanent campaign stars.", "Eine Handvoll Sterne", "Sammle 10 dauerhafte Kampagnensterne.", 10m, 100, p => Jewels.JewelProgress.Stars(p.Jewels), false);
        Add("jewels-stars-30", ChallengeCategory.Jewels, "Starlit Cabinet", "Collect 30 permanent campaign stars.", "Sternenvitrine", "Sammle 30 dauerhafte Kampagnensterne.", 30m, 250, p => Jewels.JewelProgress.Stars(p.Jewels), false);
        Add("jewels-stars-75", ChallengeCategory.Jewels, "Jeweler of the Night", "Collect 75 permanent campaign stars.", "Juwelier der Nacht", "Sammle 75 dauerhafte Kampagnensterne.", 75m, 500, p => Jewels.JewelProgress.Stars(p.Jewels), false);
        Add("jewels-stars-150", ChallengeCategory.Jewels, "Royal Constellation", "Collect 150 permanent campaign stars.", "Königliches Sternbild", "Sammle 150 dauerhafte Kampagnensterne.", 150m, 1000, p => Jewels.JewelProgress.Stars(p.Jewels), true);
        Add("jewels-stars-225", ChallengeCategory.Jewels, "Treasury of Light", "Collect 225 permanent campaign stars.", "Schatzkammer des Lichts", "Sammle 225 dauerhafte Kampagnensterne.", 225m, 1600, p => Jewels.JewelProgress.Stars(p.Jewels), true);
        Add("jewels-stars-300", ChallengeCategory.Jewels, "Celestial Sovereign", "Collect 300 permanent campaign stars.", "Himmlischer Souverän", "Sammle 300 dauerhafte Kampagnensterne.", 300m, 3000, p => Jewels.JewelProgress.Stars(p.Jewels), true);
        Add("jewels-perfect-1", ChallengeCategory.Jewels, "Flawless Cut", "Earn all three stars in one level.", "Makelloser Schliff", "Erreiche alle drei Sterne in einem Level.", 1m, 125, p => Jewels.JewelProgress.Perfect(p.Jewels), false);
        Add("jewels-perfect-10", ChallengeCategory.Jewels, "Ten Brilliant Cuts", "Earn all three stars in 10 distinct levels.", "Zehn brillante Schliffe", "Erreiche alle drei Sterne in 10 unterschiedlichen Leveln.", 10m, 350, p => Jewels.JewelProgress.Perfect(p.Jewels), false);
        Add("jewels-perfect-25", ChallengeCategory.Jewels, "Master Cutter", "Earn all three stars in 25 distinct levels.", "Meisterschleifer", "Erreiche alle drei Sterne in 25 unterschiedlichen Leveln.", 25m, 750, p => Jewels.JewelProgress.Perfect(p.Jewels), false);
        Add("jewels-perfect-50", ChallengeCategory.Jewels, "Perfect Treasury", "Earn all three stars in 50 distinct levels.", "Perfekte Schatzkammer", "Erreiche alle drei Sterne in 50 unterschiedlichen Leveln.", 50m, 1500, p => Jewels.JewelProgress.Perfect(p.Jewels), true);
        Add("jewels-perfect-100", ChallengeCategory.Jewels, "Every Jewel Perfect", "Earn all three stars in 100 distinct levels.", "Jedes Juwel vollkommen", "Erreiche alle drei Sterne in 100 unterschiedlichen Leveln.", 100m, 3500, p => Jewels.JewelProgress.Perfect(p.Jewels), true);
        Add("jewels-chapter-royal", ChallengeCategory.Jewels, "Royal Collection Complete", "Earn stars in all 50 Royal Collection levels.", "Königliche Sammlung", "Erreiche Sterne in allen 50 Leveln der Royal Collection.", 50m, 1200, p => Jewels.JewelProgress.Chapter(p.Jewels, 1), true);
        Add("jewels-chapter-dynasty", ChallengeCategory.Jewels, "The Lost Dynasty Restored", "Earn stars in all 50 Lost Dynasty levels.", "Die verlorene Dynastie", "Erreiche Sterne in allen 50 Leveln der Lost Dynasty.", 50m, 1700, p => Jewels.JewelProgress.Chapter(p.Jewels, 2), true);
        Add("jewels-rooms-1", ChallengeCategory.Jewels, "Room Restored", "Earn stars in every level of one room.", "Raum restauriert", "Erreiche Sterne in allen Leveln eines Raumes.", 1m, 200, p => Jewels.JewelProgress.Rooms(p.Jewels), false);
        Add("jewels-rooms-5", ChallengeCategory.Jewels, "Royal Wing Restored", "Earn stars in every level of 5 distinct rooms.", "Königsflügel restauriert", "Erreiche Sterne in allen Leveln 5 unterschiedlicher Räume.", 5m, 900, p => Jewels.JewelProgress.Rooms(p.Jewels), false);
        Add("jewels-rooms-10", ChallengeCategory.Jewels, "All Halls Restored", "Earn stars in every level of 10 distinct rooms.", "Alle Hallen restauriert", "Erreiche Sterne in allen Leveln 10 unterschiedlicher Räume.", 10m, 1800, p => Jewels.JewelProgress.Rooms(p.Jewels), true);
        Add("jewels-score-5000", ChallengeCategory.Jewels, "Brilliant Score", "Reach a best score of 5,000 in a normal level.", "Brillante Punktzahl", "Erreiche in einem normalen Level eine Bestpunktzahl von 5.000.", 5000m, 150, p => Jewels.JewelProgress.BestScore(p.Jewels), false);
        Add("jewels-score-total-100000", ChallengeCategory.Jewels, "A Grand Collection", "Reach 100,000 combined best scores across starred levels.", "Eine große Sammlung", "Erreiche insgesamt 100.000 Bestpunkte über Level mit Sternen.", 100000m, 500, p => Jewels.JewelProgress.TotalBestScore(p.Jewels), false);
        return entries;
    }

    private static int MainModes(PlayerProfileState p) => new bool[]
    {
        p.LifetimeStatistics.RoundsPlayed > 0, p.ExpandedChallenges.RouletteRounds > 0,
        p.Slots.Spins > 0, p.IndianRuby.Spins > 0, p.NeonVault.Spins > 0, p.NineLives.Spins > 0,
        p.Manor.PaidSpins + p.Manor.FreeSpins > 0, p.Kniffel.CompletedGames > 0,
        p.ExpandedChallenges.EmpirePeakLevels > 0, p.MidnightMerge.OrdersCompleted > 0,
        LoungeModes(p) > 0 || p.Adventure.RunsCompleted > 0,
    }.Count(x => x);
    private static int NonogramCount(int mask) => System.Numerics.BitOperations.PopCount((uint)(mask&0x1ffffff));
    private static int MahjongCount(int mask) => System.Numerics.BitOperations.PopCount((uint)(mask&0x3fffffff));
    private static int LoungeModes(PlayerProfileState p) => new bool[]
    {
        p.Sudoku.CompletedPuzzles + p.SudokuVariants.CompletedPuzzles > 0, p.Solitaire.Wins > 0,
        p.WordSearch.CompletedPuzzles > 0, p.Memory.CompletedGames > 0, p.Jigsaw.CompletedGames > 0,
        p.TowerDefense.Victories > 0, p.Minesweeper.Wins > 0,
    }.Count(x => x);
    private static int ArcadeExperts(PlayerProfileState p) => ArcadeChallengeCatalog.All
        .Count(c => c.Id.EndsWith("-score-3", StringComparison.Ordinal) && ChallengeCatalog.Complete(p,c));
    private static readonly ChallengeCategory[] LoungeCategories =
    [
        ChallengeCategory.Sudoku, ChallengeCategory.Solitaire, ChallengeCategory.WordSearch,
        ChallengeCategory.Memory, ChallengeCategory.Jigsaw, ChallengeCategory.TowerDefense, ChallengeCategory.Minesweeper,
    ];
    // Never evaluate mastery goals recursively. Count only the original and new
    // non-mastery achievements, and honor already awarded Jigsaw milestones.
    private static int LoungeEndgame(PlayerProfileState p) => LoungeCategories.Count(category =>
        ChallengeRegistry.All.Any(c => c.Category == category && c.IsEndgame && ChallengeRegistry.Complete(p,c)));
    private static int EndgameCount(PlayerProfileState p) => ChallengeRegistry.All.Count(c =>
        c.Category != ChallengeCategory.Mastery && c.IsEndgame && ChallengeRegistry.Complete(p,c));
    private static int NonMasteryClaimed(PlayerProfileState p)
    {
        var claimed = p.ClaimedChallengeIds.ToHashSet(StringComparer.Ordinal);
        return ChallengeRegistry.All.Count(c => c.Category != ChallengeCategory.Mastery &&
            (claimed.Contains(c.Id) || c.Category == ChallengeCategory.Jigsaw &&
             p.Jigsaw.UnlockedAchievementIds.Contains(c.Id["jigsaw-".Length..])));
    }
}
