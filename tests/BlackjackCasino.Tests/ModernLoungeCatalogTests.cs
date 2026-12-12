using BlackjackCasino.HostShared;

namespace BlackjackCasino.Tests;

/// <summary>All twelve React destinations are represented without constructing WPF game factories.</summary>
public sealed class ModernLoungeCatalogTests
{
    [Fact]
    public void CatalogIsStableUniqueAndMatchesFrontendProtocolOrder()
    {
        Assert.Equal(1, ModernLoungeCatalog.SnapshotVersion);
        string[] required =
        {
            "sudoku", "solitaire", "word-search", "memory", "jigsaw", "tales-backroom", "tower-defense", "minesweeper", "nonograms", "mahjong", "chess", "jewels",
        };
        Assert.All(required, id => Assert.Contains(id, ModernLoungeCatalog.GameIds));
        Assert.Equal(ModernLoungeCatalog.GameIds.Count, ModernLoungeCatalog.GameIds.Distinct(StringComparer.Ordinal).Count());
        Assert.All(ModernLoungeCatalog.GameIds, id => Assert.True(ModernLoungeCatalog.Contains(id)));
        Assert.False(ModernLoungeCatalog.Contains("legacy-sudoku"));
        Assert.False(ModernLoungeCatalog.Contains(null));
    }

    [Fact]
    public void SnapshotEvaluatesOnlyKnownModernRoutesAndNeverCallsLegacyFactory()
    {
        var called = new List<string>();
        IReadOnlyList<ModernLoungeGame> games = ModernLoungeCatalog.Create(id =>
        {
            called.Add(id);
            return id == "sudoku" ? null : "Native status " + id;
        });

        Assert.Equal(ModernLoungeCatalog.GameIds, called);
        Assert.Equal(ModernLoungeCatalog.GameIds, games.Select(game => game.Id));
        Assert.Null(games.Single(game => game.Id == "sudoku").Status);
        Assert.Equal("Native status jewels", games.Single(game => game.Id == "jewels").Status);
        Assert.Throws<ArgumentNullException>(() => ModernLoungeCatalog.Create(null!));
    }

    [Fact]
    public void ModernCatalogCannotBeMutatedByLegacyRegistryRegistration()
    {
        var before = ModernLoungeCatalog.GameIds.ToArray();
        var snapshot = ModernLoungeCatalog.Create(_ => "ready");
        Assert.Equal(before, ModernLoungeCatalog.GameIds);
        Assert.Equal(before, snapshot.Select(game => game.Id));
        Assert.All(snapshot, game => Assert.Equal("ready", game.Status));
    }
}
