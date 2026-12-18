using System.Text.Json;

namespace BlackjackCasino.Core.Coop;

public sealed record PlayerLook(string Name, string Color, string Portrait, string Frame,
    string Banner, string Card, string Title, string Input);
public sealed record Wardrobe(string[] Portraits, string[] Frames, string[] Banners, string[] Cards, string[] Titles);
public sealed record Partner(Guid Id, PlayerLook Look, Wardrobe Owned, int Level, int Prestige,
    long Experience, decimal Bankroll, long Coins, long LifetimeXp = 0, long Mastery = 0);
public sealed record Partnership(int Version, Guid Id, long Revision, bool Configured,
    string Emblem, string Accent, int Level, long Experience, Partner First, Partner Second);

// Only editable presentation fields cross back from the browser. Both seats commit together.
public sealed record PartnershipEdit(long Revision, string Emblem, string Accent, PlayerLook First, PlayerLook Second);

public static class PartnershipStore
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
    public static readonly IReadOnlyList<string> Colors = Array.AsReadOnly(new[]
        { "#70dfbd", "#ebac85", "#99bfff", "#cea7ff", "#ff96b0", "#f0d47a" });
    public static readonly IReadOnlyList<string> Emblems = Array.AsReadOnly(new[] { "♠", "♣", "♦", "♥", "☾", "✦" });
    public static readonly IReadOnlyList<string> Inputs = Array.AsReadOnly(new[] { "shared", "keyboard", "split", "pad1", "pad2" });

    public static readonly IReadOnlyDictionary<string, long> Rewards = new Dictionary<string, long>
    {
        ["✧"] = 100, ["⚜"] = 500, ["♞"] = 1500, ["♜"] = 5000, ["♛"] = 15000, ["♚"] = 50000
    };

    // Each lifetime XP point counts once when both careers have reached it.
    // Reopening, switching seats or ascending prestige cannot pay it twice.
    public static Partnership Progress(Partnership team)
    {
        long xp = Math.Min(team.First.LifetimeXp, team.Second.LifetimeXp);
        return team with { Experience = xp, Level = 1 + Rewards.Values.Count(goal => xp >= goal) };
    }

    public static Wardrobe Collection(Wardrobe starter, IEnumerable<string> ids)
    {
        var owned = ids.ToHashSet(StringComparer.Ordinal);
        var items = CosmeticCatalog.All.Where(item => owned.Contains(item.Id)).ToArray();
        string[] Add(string[] defaults, CosmeticKind kind, string prefix = "") =>
            defaults.Union(items.Where(item => item.Kind == kind).Select(item =>
                kind == CosmeticKind.Title ? item.Id : prefix.Length > 0 && item.VisualVariant.StartsWith(prefix, StringComparison.Ordinal)
                    ? item.VisualVariant[prefix.Length..] : item.VisualVariant), StringComparer.Ordinal).ToArray();
        return new(Add(starter.Portraits, CosmeticKind.Portrait, "portrait-"), Add(starter.Frames, CosmeticKind.Frame),
            Add(starter.Banners, CosmeticKind.ProfileBanner, "banner-"), Add(starter.Cards, CosmeticKind.MemberCard, "member-card-"),
            Add(starter.Titles, CosmeticKind.Title));
    }

    private static Partner NewSeat(string name, bool first)
    {
        var owned = new Wardrobe(
            ["house-guest", "midnight-lady", "night-dealer", "moon-cat", "card-shark", "lucky-raven"],
            ["classic", "static-copper", "static-sage", "static-pearl", "static-slate"],
            ["classic", "linen", "walnut", "marble", "jade", "velvet", "sapphire"],
            ["classic", "linen", "walnut", "marble", "jade", "velvet", "sapphire"],
            ["member", "ace", "owl", "royal"]);
        string finish = first ? "jade" : "velvet";
        var look = new PlayerLook(name, Colors[first ? 0 : 1], first ? "night-dealer" : "midnight-lady",
            first ? "static-sage" : "static-copper", finish, finish, "member", "shared");
        return new(Guid.NewGuid(), look, owned, 1, 0, 0, 1000m, 0);
    }

    private static bool Valid(PlayerLook? look, Wardrobe? owned) =>
        look is not null && owned is not null && look.Name is { Length: > 0 and <= 24 }
        && look.Name.Trim() == look.Name && !look.Name.Any(char.IsControl)
        && Colors.Contains(look.Color) && Inputs.Contains(look.Input)
        && owned.Portraits?.Contains(look.Portrait) == true && owned.Frames?.Contains(look.Frame) == true
        && owned.Banners?.Contains(look.Banner) == true && owned.Cards?.Contains(look.Card) == true
        && owned.Titles?.Contains(look.Title) == true;

    private static bool Valid(Partner? seat) =>
        seat is { Level: > 0, Prestige: >= 0, Experience: >= 0, Bankroll: >= 0, Coins: >= 0 }
        && seat.Id != Guid.Empty && Valid(seat.Look, seat.Owned);

    private static void Check(Partnership? team, Guid id)
    {
        if (team is not { Version: 1, Revision: >= 0, Level: > 0, Experience: >= 0 }
            || id == Guid.Empty || team.Id != id || !Valid(team.First) || !Valid(team.Second)
            || team.First.Id == team.Second.Id || team.First.Look.Color == team.Second.Look.Color
            || team.First.Look.Name.Equals(team.Second.Look.Name, StringComparison.OrdinalIgnoreCase)
            || (team.First.Look.Input is "pad1" or "pad2" && team.First.Look.Input == team.Second.Look.Input)
            || !Colors.Contains(team.Accent) || (!Emblems.Contains(team.Emblem) && !Rewards.ContainsKey(team.Emblem)))
            throw new InvalidDataException("Invalid partnership data.");
    }

    private static string FilePath(string directory)
    {
        string path = Path.Combine(directory, "partnership.json");
        if (File.Exists(path) && File.GetAttributes(path).HasFlag(FileAttributes.ReparsePoint))
            throw new InvalidDataException("Invalid partnership path.");
        return path;
    }

    public static Partnership Read(string directory, Guid id)
    {
        string path = FilePath(directory);
        if (new FileInfo(path).Length > 262144) throw new InvalidDataException("Invalid partnership size.");
        var team = JsonSerializer.Deserialize<Partnership>(File.ReadAllBytes(path), Options);
        Check(team, id);
        return team!;
    }

    public static void Create(string directory, Guid id)
    {
        var team = new Partnership(1, id, 0, false, "♠", Colors[5], 1, 0,
            NewSeat("Player 1", true), NewSeat("Player 2", false));
        Check(team, id);
        Write(directory, team, false);
    }

    // The NativeProfileManager holds the exclusive registry lease for the whole session.
    public static Partnership Save(string directory, Guid id, PartnershipEdit edit, Partnership? careers = null)
    {
        var current = Read(directory, id);
        if (edit.Revision != current.Revision) throw new InvalidOperationException("Stale partnership revision.");
        // Careers is a host projection only. The client can submit appearance IDs,
        // never ownership, contribution totals or an account balance.
        if (careers is not null && (careers.Id != id || careers.Revision != current.Revision
            || careers.First.Id != current.First.Id || careers.Second.Id != current.Second.Id))
            throw new InvalidOperationException("Stale career projection.");
        long earned = careers is null ? current.Experience : Progress(careers).Experience;
        if (Rewards.TryGetValue(edit.Emblem, out long goal) && earned < goal)
            throw new InvalidDataException("Locked partnership emblem.");
        var next = current with
        {
            Revision = checked(current.Revision + 1), Configured = true,
            Emblem = edit.Emblem, Accent = edit.Accent,
            First = current.First with { Look = edit.First, Owned = careers?.First.Owned ?? current.First.Owned },
            Second = current.Second with { Look = edit.Second, Owned = careers?.Second.Owned ?? current.Second.Owned }
        };
        Check(next, id);
        Write(directory, next, true);
        return next;
    }

    private static void Write(string directory, Partnership team, bool overwrite)
    {
        string path = FilePath(directory);
        string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(stream, team, Options);
                stream.Flush(flushToDisk: true);
            }
            File.Move(temp, path, overwrite);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}
