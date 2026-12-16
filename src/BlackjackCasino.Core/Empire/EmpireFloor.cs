namespace BlackjackCasino.Core.Empire;

public sealed partial class EmpireService
{
    // Alternating room groups create links. Only orthogonal edges count.
    public static int RoomGroup(string id) => id switch
    {
        "slots" or "tables" or "roulette" or "poker" or "high-limit" => 1,
        "bar" or "stage" or "vip" or "hotel" or "penthouse" => 2,
        _ => 0,
    };

    public static string[] NormalizeFloor(string[]? floor)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        return Enumerable.Range(0, 9).Select(i =>
        {
            string id = floor?.ElementAtOrDefault(i) ?? "";
            return EmpireCatalog.Find(id) != null && seen.Add(id) ? id : "";
        }).ToArray();
    }

    public static bool IsPlacement(string? id) => id is { Length: > 2 }
        && id[0] is >= '0' and <= '8' && id[1] == ':' && EmpireCatalog.Find(id[2..]) != null;

    public EmpireActionResult Place(string? id, DateTimeOffset now)
    {
        if (!Started || id is null || !IsPlacement(id) || Level(id[2..]) == 0)
            return new(false, "Room unavailable.");
        string room = id[2..];
        int target = id[0] - '0';
        var floor = state.Floor.ToArray();
        int from = Array.IndexOf(floor, room);
        if (from == target) return new(false, "Already placed.");
        Accrue(now);
        if (from >= 0) floor[from] = floor[target];
        floor[target] = room;
        state = state with { Floor = floor };
        return new(true, "Floor rearranged.");
    }

    public IReadOnlyList<string> Floor => Array.AsReadOnly(state.Floor);
    public bool Adjacent(string a, string b)
    {
        int i = Array.IndexOf(state.Floor, a), j = Array.IndexOf(state.Floor, b);
        return i >= 0 && j >= 0 && Math.Abs(i / 3 - j / 3) + Math.Abs(i % 3 - j % 3) == 1;
    }

    public int Links
    {
        get
        {
            int result = 0;
            for (int i = 0; i < state.Floor.Length; i++)
            {
                string a = state.Floor[i];
                if (Level(a) == 0) continue;
                bool Linked(string b) => Level(b) > 0 && RoomGroup(a) != RoomGroup(b);
                if (i % 3 < 2 && Linked(state.Floor[i + 1])) result++;
                if (i < 6 && Linked(state.Floor[i + 3])) result++;
            }
            return result;
        }
    }
}
