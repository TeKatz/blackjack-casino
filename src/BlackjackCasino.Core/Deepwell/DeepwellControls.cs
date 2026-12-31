namespace BlackjackCasino.Core.Deepwell;

internal static class DeepwellControls
{
    internal static Dictionary<string, string> Defaults() => new()
    {
        ["left"] = "a", ["right"] = "d", ["up"] = "w", ["down"] = "s",
        ["jump"] = "space", ["dig"] = "e", ["winch"] = "r", ["interact"] = "f",
        ["tool"] = "l", ["journal"] = "j", ["pause"] = "escape", ["ropeMode"] = "t", ["ropeRemove"] = "g", ["map"] = "m"
    };

    internal static bool IsKey(string key) =>
        key is "space" or "escape" or "arrowup" or "arrowdown" or "arrowleft" or "arrowright"
        || key.Length == 1 && (char.IsLetterOrDigit(key[0]) && char.ToLowerInvariant(key[0]) == key[0]
            || "-_=+[];,./'\\`<>".Contains(key[0]));

    internal static Dictionary<string,string>? Normalize(Dictionary<string,string>? candidate)
    {
        var defaults = Defaults();
        if (candidate is null || candidate.Any(pair => !defaults.ContainsKey(pair.Key) || pair.Value is null || !IsKey(pair.Value))
            || candidate.Values.Distinct(StringComparer.Ordinal).Count() != candidate.Count
            || defaults.Keys.Where(key => key is not ("ropeMode" or "ropeRemove" or "map")).Any(key => !candidate.ContainsKey(key))) return null;
        foreach (var action in new[] {"ropeMode","ropeRemove","map"})
        {
            if (candidate.ContainsKey(action)) continue;
            candidate[action] = new[] {defaults[action],"u","y","v","c","x","z","q","g","t","b","h","k","m","n","1","2"}
                .First(key=>!candidate.ContainsValue(key));
        }
        return candidate;
    }
}