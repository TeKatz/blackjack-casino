using BlackjackCasino.Core;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

public sealed class BoutiqueCosmeticsTests
{
    [Fact]
    public void CatalogueHasFortyFiveDistinctPurchasableItemsAndFourDefaults()
    {
        var kinds = new[] { CosmeticKind.ProfileBanner, CosmeticKind.ChessPieceSet, CosmeticKind.ChessBoard, CosmeticKind.MemberCard };
        var items = CosmeticCatalog.All.Where(c => kinds.Contains(c.Kind)).ToArray();
        Assert.Equal(49, items.Length);
        Assert.Equal(49, items.Select(c => c.Id).Distinct().Count());
        Assert.Equal(45, items.Count(c => c.ShopAvailable));
        Assert.Equal(15, items.Count(c => c.ShopAvailable && c.Kind == CosmeticKind.ProfileBanner));
        Assert.Equal("The Hollow Manor", items.Single(c => c.Id == "banner-manor").Name);
        Assert.All(items.Where(c => c.ShopAvailable), c => {
            Assert.True(c.Price > 0);
            Assert.Equal(0, c.RequiredPrestige);
            Assert.NotEqual(c.Description, CosmeticCatalog.Description(c.Id, true));
        });
    }

    [Fact]
    public void EveryDesignPurchasesEquipsAndSurvivesProfileReload()
    {
        var kinds = new[] { CosmeticKind.ProfileBanner, CosmeticKind.ChessPieceSet, CosmeticKind.ChessBoard, CosmeticKind.MemberCard };
        foreach (var item in CosmeticCatalog.ShopItems.Where(c => kinds.Contains(c.Kind)))
        {
            var profile = new PlayerProfileState { Coins = item.Price };
            var service = new ProgressionService(profile);
            Assert.False(service.EquipCosmetic(item.Id));
            Assert.True(service.PurchaseCosmetic(item.Id).Success);
            Assert.True(service.EquipCosmetic(item.Id));
            Assert.Equal(0L, profile.Coins);
            Assert.False(service.PurchaseCosmetic(item.Id).Success);
            var restored = ManorPersistence.Clone(profile);
            _ = new ProgressionService(restored);
            Assert.Contains(item.Id, restored.OwnedCosmeticIds);
            string equipped = item.Kind switch {
                CosmeticKind.ProfileBanner => restored.EquippedProfileBannerId,
                CosmeticKind.ChessPieceSet => restored.EquippedChessPieceSetId,
                CosmeticKind.ChessBoard => restored.EquippedChessBoardId,
                _ => restored.EquippedMemberCardId,
            };
            Assert.Equal(item.Id, equipped);
            var candidate = PlayerProfileTransactionSnapshot.Create(restored, RoutineProfileTransactionArea.Arcade);
            Assert.Equal(restored.EquippedProfileBannerId, candidate.EquippedProfileBannerId);
            Assert.Equal(restored.EquippedChessPieceSetId, candidate.EquippedChessPieceSetId);
            Assert.Equal(restored.EquippedChessBoardId, candidate.EquippedChessBoardId);
            Assert.Equal(restored.EquippedMemberCardId, candidate.EquippedMemberCardId);
        }
    }

    [Fact]
    public void UnknownOrUnownedDesignsNormalizeToSeparateDefaults()
    {
        var profile = new PlayerProfileState { Coins = 0, OwnedCosmeticIds = [], EquippedProfileBannerId = "missing",
            EquippedChessPieceSetId = "chess-board-jade", EquippedChessBoardId = "chess-board-jade",
            EquippedMemberCardId = "member-card-neon" };
        var service = new ProgressionService(profile);
        Assert.Equal(CosmeticCatalog.DefaultProfileBannerId, profile.EquippedProfileBannerId);
        Assert.Equal(CosmeticCatalog.DefaultChessPieceSetId, profile.EquippedChessPieceSetId);
        Assert.Equal(CosmeticCatalog.DefaultChessBoardId, profile.EquippedChessBoardId);
        Assert.Equal(CosmeticCatalog.DefaultMemberCardId, profile.EquippedMemberCardId);
        Assert.False(service.PurchaseCosmetic("banner-neon").Success);
    }
}
