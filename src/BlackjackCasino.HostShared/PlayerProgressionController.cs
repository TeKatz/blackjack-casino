using BlackjackCasino.Core.Collections;
using BlackjackCasino.Core.Adventure;
using BlackjackCasino.Core;

namespace BlackjackCasino.HostShared;

internal sealed class PlayerProgressionController : IDisposable
{
    private readonly TimeProvider timeProvider;
    private readonly long sessionStartedAt;
    private long accountedSessionSeconds;
    private TimeSpan? finalSessionElapsed;
    private readonly List<RoundHistoryEntry> history;
    private readonly HashSet<Guid> knownRoundIds;
    private bool disposed;
    private readonly bool persist;
    private readonly Action<PlayerProfileState> saveCollectionProfile;
    private readonly bool persistCollection;
    private readonly bool persistChallengeClaims;
    private readonly Action<PlayerProfileState> saveChallengeProfile;
    private readonly Action<PlayerProfileState> saveKniffelProfile;
    private readonly bool persistKniffelRewards;
    private readonly Action<IReadOnlyList<RoundHistoryEntry>>? saveIsolatedHistory;

    public PlayerProgressionController(PlayerProfileState? initialProfile = null, Action<PlayerProfileState>? challengeProfileSaver = null,
        TimeProvider? timeProvider = null, Action<PlayerProfileState>? kniffelProfileSaver = null, Action<PlayerProfileState>? collectionProfileSaver = null,
        IEnumerable<RoundHistoryEntry>? initialHistory = null,
        Action<IReadOnlyList<RoundHistoryEntry>>? historySaver = null)
    {
        this.timeProvider = timeProvider ?? TimeProvider.System;
        saveIsolatedHistory = historySaver;
        sessionStartedAt = this.timeProvider.GetTimestamp();
        persist = initialProfile is null;
        saveCollectionProfile = collectionProfileSaver ?? PlayerProfileStore.SaveProfileOrThrow;
        persistCollection = persist || collectionProfileSaver is not null;
        persistChallengeClaims = persist || challengeProfileSaver is not null;
        saveChallengeProfile = challengeProfileSaver ?? PlayerProfileStore.SaveProfileOrThrow;
        persistKniffelRewards = persist || kniffelProfileSaver is not null;
        saveKniffelProfile = kniffelProfileSaver ?? PlayerProfileStore.SaveNormalizedProfileOrThrow;
        Service = new ProgressionService(initialProfile ?? PlayerProfileStore.LoadProfile());
        history = initialHistory is not null
            ? initialHistory.Where(entry => entry.RoundId != Guid.Empty)
                .OrderBy(entry => entry.CompletedAt).TakeLast(1_000).ToList()
            : initialProfile is null ? PlayerProfileStore.LoadHistory().ToList() : [];
        knownRoundIds = history.Select(x => x.RoundId).ToHashSet();
    }

    public ProgressionService Service { get; }
    public PlayerProfileState Profile => Service.State;
    public IReadOnlyList<RoundHistoryEntry> History => history;
    public TimeSpan SessionElapsed => finalSessionElapsed ?? timeProvider.GetElapsedTime(sessionStartedAt);

    public TimeSpan UnrecordedSessionElapsed
    {
        get
        {
            lock (Profile) { return UnrecordedElapsed(); }
        }
    }

    public TimeSpan TotalPlaytime
    {
        get
        {
            lock (Profile) { return TimeSpan.FromSeconds(Profile.TotalPlaytimeSeconds) + UnrecordedElapsed(); }
        }
    }

    public void AccruePlaytime()
    {
        lock (Profile)
        {
            if (disposed) return;
            long elapsedSeconds = SessionElapsed.Ticks / TimeSpan.TicksPerSecond;
            long unrecordedSeconds = elapsedSeconds - accountedSessionSeconds;
            if (unrecordedSeconds <= 0) return;
            Service.AddPlaytime(TimeSpan.FromSeconds(unrecordedSeconds));
            accountedSessionSeconds = elapsedSeconds;
        }
    }

    private TimeSpan UnrecordedElapsed()
    {
        TimeSpan remaining = SessionElapsed - TimeSpan.FromSeconds(accountedSessionSeconds);
        return remaining > TimeSpan.Zero ? remaining : TimeSpan.Zero;
    }

    public ProgressionAward ProcessRound(RoundHistoryEntry round)
    {
        if (!knownRoundIds.Add(round.RoundId)) return ProgressionAward.None;
        ProgressionAward award = Service.ProcessRound(round);
        history.Add(round);
        if (history.Count > 1_000) history.RemoveRange(0, history.Count - 1_000);
        SaveAll();
        return award;
    }

    public ProgressionAward ProcessKniffel(BlackjackCasino.Core.Kniffel.KniffelState checkpoint)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Kniffel);
            ProgressionAward award = new BlackjackCasino.Core.Kniffel.KniffelProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Process(checkpoint);
            if (award == ProgressionAward.None) return award;
            CasinoVaultService.SyncFromStatistics(candidate);
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public ProgressionAward ProcessKniffelTable(BlackjackCasino.Core.Kniffel.KniffelTableState table)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Kniffel);
            ProgressionAward award = new BlackjackCasino.Core.Kniffel.KniffelProgression(ProgressionService.ForNormalizedSnapshot(candidate)).ProcessTable(table);
            CasinoVaultService.SyncFromStatistics(candidate);
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public ProgressionAward ProcessSudoku(BlackjackCasino.Core.Sudoku.SudokuCompletionRecord completion)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Sudoku);
            ProgressionAward award = new BlackjackCasino.Core.Sudoku.SudokuProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Process(completion);
            if (award == ProgressionAward.None) return award;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public ProgressionAward ProcessSudokuVariant(BlackjackCasino.Core.Sudoku.SudokuVariantCompletion completion)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Sudoku);
            ProgressionAward award = new BlackjackCasino.Core.Sudoku.SudokuVariantProgression(
                ProgressionService.ForNormalizedSnapshot(candidate)).Process(completion);
            if (award == ProgressionAward.None) return award;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public BlackjackCasino.Core.MidnightMerge.MergeProfileSyncResult ProcessMidnightMerge(BlackjackCasino.Core.MidnightMerge.MergeGameState state)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.MidnightMerge);
            var result = new BlackjackCasino.Core.MidnightMerge.MergePlayerProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Sync(state);
            if (!result.Changed) return result;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return result;
        }
    }

    public bool ProcessSolitaireStart(BlackjackCasino.Core.Solitaire.SolitaireStartRecord start)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Solitaire);
            bool changed = new BlackjackCasino.Core.Solitaire.SolitaireProgression(ProgressionService.ForNormalizedSnapshot(candidate)).ProcessStart(start);
            if (!changed) return false;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return true;
        }
    }

    public bool ProcessSolitaireAbandon(BlackjackCasino.Core.Solitaire.SolitaireAbandonRecord abandon)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Solitaire);
            bool changed = new BlackjackCasino.Core.Solitaire.SolitaireProgression(ProgressionService.ForNormalizedSnapshot(candidate)).ProcessAbandon(abandon);
            if (!changed) return false;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return true;
        }
    }

    public ProgressionAward ProcessSolitaire(BlackjackCasino.Core.Solitaire.SolitaireCompletionRecord completion)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Solitaire);
            ProgressionAward award = new BlackjackCasino.Core.Solitaire.SolitaireProgression(ProgressionService.ForNormalizedSnapshot(candidate)).ProcessWin(completion);
            if (award == ProgressionAward.None) return award;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public ProgressionAward ProcessWordSearch(BlackjackCasino.Core.WordSearch.WordSearchCompletionRecord completion)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.WordSearch);
            ProgressionAward award = new BlackjackCasino.Core.WordSearch.WordSearchProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Process(completion);
            if (award == ProgressionAward.None) return award;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public ProgressionAward ProcessMemory(BlackjackCasino.Core.Memory.MemoryCompletionRecord completion)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Memory);
            ProgressionAward award = new BlackjackCasino.Core.Memory.MemoryProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Process(completion);
            if (award == ProgressionAward.None) return award;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public ProgressionAward ProcessJigsaw(BlackjackCasino.Core.Jigsaw.JigsawCompletionRecord completion)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(Profile, RoutineProfileTransactionArea.Jigsaw);
            ProgressionAward award = new BlackjackCasino.Core.Jigsaw.JigsawProgression(ProgressionService.ForNormalizedSnapshot(candidate)).Process(completion);
            if (award == ProgressionAward.None) return award;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return award;
        }
    }

    public PurchaseResult PurchaseCosmetic(string cosmeticId)
    {
        PurchaseResult result = Service.PurchaseCosmetic(cosmeticId);
        if (result.Success && persist) PlayerProfileStore.SaveProfile(Profile);
        return result;
    }

    public bool EquipCosmetic(string cosmeticId)
    {
        bool equipped = Service.EquipCosmetic(cosmeticId);
        if (equipped && persist) PlayerProfileStore.SaveProfile(Profile);
        return equipped;
    }

    public bool RenameProfile(string name, out string message)
    {
        string previous = Profile.DisplayName;
        try
        {
            Profile.DisplayName = ProfileIdentity.Validate(name);
            if (persist) PlayerProfileStore.SaveProfileOrThrow(Profile);
            message = "Profile name saved.";
            return true;
        }
        catch (Exception ex) when (ex is ArgumentException or IOException or UnauthorizedAccessException)
        {
            Profile.DisplayName = previous;
            message = ex.Message;
            return false;
        }
    }

    public AdventureCompletionMetaResult RecordAdventureCompletion(AdventureDefinition definition, AdventureRunState state)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = ManorPersistence.Clone(Profile);
            AdventureCompletionMetaResult result = AdventureProgressionService.RecordCompletion(candidate, definition, state);
            if (!result.Recorded) return result;
            try
            {
                if (persistChallengeClaims) saveChallengeProfile(candidate);
                AdoptManorProfile(candidate);
                return result;
            }
            catch (Exception) when (persistChallengeClaims)
            {
                return new AdventureCompletionMetaResult(false, false, result.EndingKey, [], null);
            }
        }
    }

    /// <summary>Commit one finished Arcade run to the normal player profile and challenges.</summary>
    public bool ProcessArcadeRun(ArcadeRunReceipt receipt)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = PlayerProfileTransactionSnapshot.Create(
                Profile, RoutineProfileTransactionArea.Arcade);
            if (!ArcadeProgression.Process(candidate.Arcade, receipt)) return false;
            if (persistKniffelRewards) saveKniffelProfile(candidate);
            AdoptManorProfile(candidate);
            return true;
        }
    }

    public ChallengeClaimResult ClaimChallenge(string challengeId)
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = ManorPersistence.Clone(Profile);
            ChallengeClaimResult result = new ProgressionService(candidate).ClaimChallenge(challengeId);
            if (!result.Success) return result;
            try
            {
                if (persistChallengeClaims) saveChallengeProfile(candidate);
                AdoptManorProfile(candidate);
                return result;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return new(false, "Challenge reward could not be saved. " + ex.Message);
            }
        }
    }

    public ChallengeClaimAllResult ClaimAllChallenges()
    {
        lock (Profile)
        {
            AccruePlaytime();
            PlayerProfileState candidate = ManorPersistence.Clone(Profile);
            ChallengeClaimAllResult result = new ProgressionService(candidate).ClaimAllChallenges();
            if (!result.Success) return result;
            try
            {
                if (persistChallengeClaims) saveChallengeProfile(candidate);
                AdoptManorProfile(candidate);
                return result;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return new(false, "Challenge rewards could not be saved. Please try again. " + ex.Message, []);
            }
        }
    }

    public PrestigeResult Prestige()
    {
        lock (Profile)
        {
            PlayerProfileState candidate = ManorPersistence.Clone(Profile);
            PrestigeResult result = new ProgressionService(candidate).Prestige();
            if (!result.Success) return result;
            try
            {
                if (persistCollection) saveCollectionProfile(candidate);
                AdoptManorProfile(candidate);
                return result;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return new(false, Profile.Prestige, 0, [], "Prestige could not be saved. " + ex.Message);
            }
        }
    }

    public CollectionActionResult PurchaseCollectionPack(CollectionRarity rarity) =>
        CommitCollection(candidate => CollectionService.PurchasePack(candidate, rarity));

    public CollectionActionResult OpenCollectionPack(CollectionRarity rarity) =>
        CommitCollection(candidate => CollectionService.OpenPack(candidate, rarity));

    public CollectionActionResult CompleteCollectionOpening(Guid id) => CommitCollection(candidate =>
        CollectionService.CompleteOpening(candidate, id)
            ? new(true, "Cards added to your album.") : new(false, "No matching pack reveal."));

    public CollectionThemeRewardClaimResult ClaimCollectionThemeReward(string themeId)
    {
        lock (Profile)
        {
            PlayerProfileState candidate = ManorPersistence.Clone(Profile);
            CollectionThemeRewardClaimResult result = CollectionService.ClaimThemeCompletionReward(candidate, themeId);
            if (!result.Success) return result;
            try
            {
                if (persistCollection) saveCollectionProfile(candidate);
                AdoptManorProfile(candidate);
                return result;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return result with
                {
                    Success = false,
                    Message = "Collection reward could not be saved. Please try again. " + ex.Message,
                    Coins = 0,
                    PackRarity = null,
                    PackCount = 0,
                };
            }
        }
    }

    private CollectionActionResult CommitCollection(Func<PlayerProfileState, CollectionActionResult> action)
    {
        lock (Profile)
        {
            PlayerProfileState candidate = ManorPersistence.Clone(Profile);
            CollectionActionResult result = action(candidate);
            if (!result.Success) return result;
            try
            {
                // Inventory, cards, duplicate conversion and the reveal receipt commit together.
                if (persistCollection) saveCollectionProfile(candidate);
                AdoptManorProfile(candidate);
                return result;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                return new(false, "Collection could not be saved. Please try again. " + ex.Message);
            }
        }
    }

    public void AdoptManorProfile(PlayerProfileState committed)
    {
        Profile.LoungeMastery = committed.LoungeMastery;
        Profile.DistrictMastery = committed.DistrictMastery;
        Profile.Chess = committed.Chess;
        Profile.Jewels = committed.Jewels;
        Profile.Kniffel = committed.Kniffel;
        Profile.Sudoku = committed.Sudoku;
        Profile.SudokuCareer = committed.SudokuCareer;
        Profile.SudokuVariants = committed.SudokuVariants;
        Profile.Solitaire = committed.Solitaire;
        Profile.WordSearch = committed.WordSearch;
        Profile.Memory = committed.Memory;
        Profile.Jigsaw = committed.Jigsaw;
        Profile.Arcade = committed.Arcade;
        Profile.MidnightMerge = committed.MidnightMerge;
        Profile.Manor = committed.Manor;
        Profile.Vault = committed.Vault;
        Profile.Collection = committed.Collection;
        Profile.Adventure = committed.Adventure;
        Profile.ExpandedChallenges = committed.ExpandedChallenges;
        Profile.GambitRecords = committed.GambitRecords;
        Profile.GambitStoryRecords = committed.GambitStoryRecords;
        Profile.IndianRuby = committed.IndianRuby;
        Profile.Frankenstein = committed.Frankenstein;
        Profile.SchemaVersion = committed.SchemaVersion;
        Profile.SlotTrackingVersion = committed.SlotTrackingVersion;
        Profile.Slots = committed.Slots;
        Profile.NeonVault = committed.NeonVault;
        Profile.NineLives = committed.NineLives;
        Profile.LegacyPooledSlots = committed.LegacyPooledSlots;
        Profile.DisplayName = committed.DisplayName;
        Profile.Level = committed.Level;
        Profile.LevelExperience = committed.LevelExperience;
        Profile.Prestige = committed.Prestige;
        Profile.Coins = committed.Coins;
        Profile.LifetimeExperience = committed.LifetimeExperience;
        Profile.LastPlayedAt = committed.LastPlayedAt;
        Profile.Seasons = committed.Seasons;
        Profile.ActiveSeasonId = committed.ActiveSeasonId;
        Profile.OwnedCosmeticIds = committed.OwnedCosmeticIds;
        Profile.ClaimedChallengeIds = committed.ClaimedChallengeIds;
        Profile.EquippedTitleId = committed.EquippedTitleId;
        Profile.EquippedFrameId = committed.EquippedFrameId;
        Profile.EquippedPortraitId = committed.EquippedPortraitId;
        Profile.EquippedCardSetId = committed.EquippedCardSetId;
        Profile.EquippedDiceSetId = committed.EquippedDiceSetId;
        Profile.EquippedProfileBannerId = committed.EquippedProfileBannerId;
        Profile.EquippedChessPieceSetId = committed.EquippedChessPieceSetId;
        Profile.EquippedChessBoardId = committed.EquippedChessBoardId;
        Profile.EquippedMemberCardId = committed.EquippedMemberCardId;
    }

    public void SaveAll()
    {
        AccruePlaytime();
        CasinoVaultService.SyncFromStatistics(Profile);
        if (persist)
        {
            PlayerProfileStore.SaveProfile(Profile);
            PlayerProfileStore.SaveHistory(history);
        }
        else
        {
            // A native host may supply its own isolated history writer without
            // allowing this controller to write to the original WPF profile.
            saveIsolatedHistory?.Invoke(history);
        }
    }

    public void Dispose()
    {
        lock (Profile)
        {
            if (disposed) return;
            finalSessionElapsed = SessionElapsed;
            AccruePlaytime();
            disposed = true;
            SaveAll();
        }
    }
}
