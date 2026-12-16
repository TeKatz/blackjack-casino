using System.Globalization;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core.Collections;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Core.Gambit;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

/// <summary>
/// Read-only projection of the casino's genuine C# financial and profile state
/// into the existing React lobby wire contract. No mock account balances or
/// synthetic progress; unavailable sub-systems stay disabled.
/// </summary>
internal static class NativeLobbySnapshot
{
    internal static object Create(NativeCasinoRuntime session, bool showStartupNews = false)
    {
        NativePlayerNewsFeed playerNews = NativePlayerNews.Current;
        PlayerProfileState player = session.Profile;
        AppPreferences preferences = session.Preferences;
        LobbyProgressSnapshot progress = LobbyProgressSnapshot.From(player);
        CasinoVaultSnapshot vault = CasinoVaultService.Snapshot(player);
        var visibleChallenges = ChallengeRegistry.Visible(player).ToArray();
        int challenges = visibleChallenges.Length;
        int complete = visibleChallenges.Count(challenge =>
            ChallengeRegistry.Complete(player, challenge));
        DailyLoginStatus daily = DailyLoginProgress.GetStatus(
            preferences.LastDailyLoginClaimDate,
            preferences.DailyLoginClaims,
            DateOnly.FromDateTime(DateTime.Now));
        int cycleStart = Math.Max(0, daily.TotalClaims - daily.CycleCompletedSteps);
        var rewards = Enumerable.Range(0, DailyLoginRewardSchedule.CycleLength)
            .Select(i =>
            {
                DailyLoginRewardDefinition reward = DailyLoginRewardSchedule.GetDefinition(cycleStart + i);
                return new
                {
                    Day = i + 1,
                    Bankroll = Cash(reward.Bankroll),
                    Coins = reward.CosmeticCoins,
                    Pack = reward.PackRarity?.ToString(),
                };
            }).ToArray();

        return new
        {
            NativePreview = true,
            DeveloperProfile = session.DeveloperProfile,
            DistrictProfileKey = DistrictMastery.Owner(player),
            ShowStartupNews = showStartupNews,
            News = playerNews.Entries,
            NewsReleaseSpecific = playerNews.ReleaseSpecific,
            InstalledVersion = playerNews.InstalledVersion,
            DailyLogin = new
            {
                // The daily claim now commits coins, packs and cash atomically.
                CanClaim = daily.CanClaim,
                daily.ClaimedToday,
                daily.TotalClaims,
                daily.ActiveStep,
                daily.NextStep,
                daily.CycleCompletedSteps,
                ActiveReward = Cash(daily.ActiveReward),
                NextReward = Cash(daily.NextReward),
                Rewards = rewards,
            },
            DisplayName = player.DisplayName,
            Level = player.Level,
            Coins = player.Coins.ToString("N0", CultureInfo.InvariantCulture),
            Prestige = player.Prestige,
            Title = CosmeticCatalog.DisplayName(player.EquippedTitleId, preferences.Language == UiLanguagePreference.German),
            TitleVariant = CosmeticCatalog.Get(player.EquippedTitleId).VisualVariant ?? "title-default",
            PortraitVariant = CosmeticCatalog.Get(player.EquippedPortraitId).VisualVariant ?? "portrait-house-guest",
            FrameVariant = CosmeticCatalog.Get(player.EquippedFrameId).VisualVariant ?? "classic",
            BannerVariant = player.EquippedProfileBannerId,
            MemberCardVariant = player.EquippedMemberCardId,
            Bankroll = Cash(session.Bankroll),
            BankrollValue = session.Bankroll,
            EmpireCredits = EmpireCreditsLabel(session),
            AlbumOwned = player.Collection.OwnedCardIds.Count,
            AlbumTotal = CollectionCatalog.Cards.Count,
            AlbumPacksReady = CollectionService.UnopenedPackCount(player),
            SeasonTier = progress.SeasonTier,
            SeasonNextTier = progress.SeasonNextTier,
            SeasonExperience = progress.SeasonExperience,
            SeasonRequired = progress.SeasonRequired,
            SeasonFraction = progress.SeasonFraction,
            SeasonComplete = progress.SeasonComplete,
            ChallengeName = progress.ChallengeId is string challengeId && ChallengeRegistry.TryGet(challengeId) is { } nextChallenge
                ? ExpandedChallengeCatalog.Localize(nextChallenge, preferences.Language == UiLanguagePreference.German).Name
                : progress.ChallengeName,
            ChallengeFraction = progress.ChallengeFraction,
            GambitResume = Gambit.Valid(preferences.Gambit) && preferences.Gambit.Run is { Phase: not ("won" or "lost") },
            DashboardChallenges = visibleChallenges.Where(challenge => !ChallengeRegistry.Complete(player, challenge))
                .Select(challenge => new { Challenge = challenge, Fraction = (double)Math.Clamp(challenge.Goal == 0 ? 1m : ChallengeRegistry.Progress(player, challenge) / challenge.Goal, 0m, 1m) })
                .OrderByDescending(entry => entry.Fraction).Take(3)
                .Select(entry => new { entry.Challenge.Id, Name = ExpandedChallengeCatalog.Localize(entry.Challenge, preferences.Language == UiLanguagePreference.German).Name, entry.Fraction }).ToArray(),
            ChallengeTotal = challenges,
            ChallengeCompleted = complete,
            ChallengeOverallFraction = challenges == 0 ? 1d : (double)complete / challenges,
            ChallengesReady = progress.ReadyCount,
            VaultTier = vault.Tier.Name.Replace(" Vault", "", StringComparison.Ordinal).ToUpperInvariant(),
            VaultAmount = Cash(vault.CurrentAmount),
            VaultCapacity = Cash(vault.Tier.Capacity),
            VaultFraction = Math.Clamp((double)vault.Progress, 0d, 1d),
            AnimationsEnabled = preferences.Presentation("lobby").AnimationsEnabled,
            AlbumSoundEnabled = preferences.Presentation("album").SoundEnabled,
            MusicEnabled = preferences.MusicEnabled,
            MusicVolume = preferences.MusicVolume,
            ShowEmpireBalance = preferences.ShowEmpireBalance,
            Language = preferences.Language == UiLanguagePreference.German ? "de" : "en",
            Modes = NativeRouteCatalog.CasinoRoutes.Select(mode => new
            {
                Id = mode.DesktopModeId,
                Title = GameIdentityCatalog.Name(mode.DesktopModeId, preferences.Language == UiLanguagePreference.German, mode.DisplayName),
                Category = Category(mode.DesktopModeId),
                Description = mode.DesktopModeId == "frankenstein" && preferences.Language == UiLanguagePreference.German
                    ? "Fünf Walzen, zehn Linien. Lade die Spulen und erwecke die Kreatur."
                    : mode.DesktopModeId == "texas-holdem" && preferences.Language == UiLanguagePreference.German
                    ? "No-Limit Poker gegen KI. Cash Game, Sit & Go und Turbo-Turniere."
                    : Description(mode.DesktopModeId),
                Enabled = mode.HasWebPage,
                Secondary = mode.HasSecondaryWindow && mode.HasWebPage,
            }).Concat(new[] { new {
                Id = "midnight-gambit", Title = GameIdentityCatalog.Name("midnight-gambit", preferences.Language == UiLanguagePreference.German), Category = "Deckbuilding Roguelite",
                Description = preferences.Language == UiLanguagePreference.German
                    ? "Baue dein Deck, entdecke Relikte und bezwinge drei Akte."
                    : "Build your deck, discover relics and conquer three acts.",
                Enabled = true, Secondary = false
            }}).ToArray(),
        };
    }

    internal static string EmpireCreditsLabel(NativeCasinoRuntime session) =>
        session.EmpireStarted
            ? session.EmpireCredits.ToString("N0", CultureInfo.InvariantCulture) + " cr" : "—";

    private static string Cash(decimal money) =>
        money.ToString("C2", CultureInfo.GetCultureInfo("en-US"));

    private static string Category(string id) => id switch
    {
        "blackjack" or "roulette" or "texas-holdem" or "kniffel" => "Table games",
        "midnight-reels" => "Classic slots",
        "neon-vault" or "nine-lives" or "midnight-manor" or "indian-ruby" or "frankenstein" => "Video slots",
        "casino-empire" => "Incremental clicker",
        "midnight-merge" => "Casino restoration",
        "chill-lounge" => "Relaxed games",
        _ => "Action Roguelite",
    };

    private static string Description(string id) => id switch
    {
        "blackjack" => "Classic blackjack. Play your hand at the table.",
        "roulette" => "European roulette. Place your bets and spin.",
        "texas-holdem" => "No-limit poker against AI. Cash games, Sit & Go and turbo tournaments.",
        "midnight-reels" => "Three reels, timeless symbols and classic wins.",
        "frankenstein" => "Five reels, ten lines. Charge the coils and awaken the creature.",
        "indian-ruby" => "Sunset Ruby: five reels, ruby wilds and the Elephant Bonus.",
        "neon-vault" => "Five reels, wilds and electrifying vault bonuses.",
        "nine-lives" => "Find lucky cats and unlock free spins.",
        "midnight-manor" => "Haunted reels, hidden rooms and free spins.",
        "midnight-merge" => "Restore the Midnight Club one room at a time.",
        "kniffel" => "Roll the dice, fill your sheet and beat the house.",
        "casino-empire" => "Stack chips and grow your casino, one upgrade at a time.",
        "chill-lounge" => "Ten relaxing games and a mystery to solve.",
        _ => "Not yet available in the independent native host.",
    };
}
