using System.Text.Json;

namespace BlackjackCasino.Core;

/// <summary>Presentation names shared with React. Never use these names as save keys.</summary>
public static class GameIdentityCatalog
{
    private sealed record LocalizedName(string En, string De);
    private sealed record Identity(string Id, LocalizedName DisplayName, string Category, string[] LegacyNames, string[] RouteAliases);
    private static readonly IReadOnlyDictionary<string, Identity> ById = Load();

    private static IReadOnlyDictionary<string, Identity> Load()
    {
        using var stream = typeof(GameIdentityCatalog).Assembly.GetManifestResourceStream("BlackjackCasino.Core.gameIdentity.json")
            ?? throw new InvalidOperationException("Missing game identity catalog.");
        var identities = JsonSerializer.Deserialize<Identity[]>(stream, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? throw new InvalidOperationException("Invalid game identity catalog.");
        var result = new Dictionary<string, Identity>(StringComparer.Ordinal);
        foreach (var identity in identities)
        {
            result.Add(identity.Id, identity);
            foreach (var alias in identity.RouteAliases)
                result.Add(alias, identity);
        }
        return result;
    }

    public static string Name(string id, bool german = false, string? fallback = null) =>
        ById.TryGetValue(id, out var identity) ? (german ? identity.DisplayName.De : identity.DisplayName.En) : fallback ?? id;
}
