namespace BlackjackCasino.Core.Deepwell;

internal static class DeepwellControls
{
    internal static Dictionary<string, string> Defaults() => new()
    {
        ["left"] = "a", ["right"] = "d", ["up"] = "w", ["down"] = "s",
        ["jump"] = "space", ["dig"] = "e", ["winch"] = "r", ["interact"] = "f",
        ["tool"] = "l", ["journal"] = "j", ["pause"] = "escape"
    };

    internal static bool IsKey(string key) =>
        key is "space" or "escape" or "arrowup" or "arrowdown" or "arrowleft" or "arrowright"
        || key.Length == 1 && (char.IsLetterOrDigit(key[0]) && char.ToLowerInvariant(key[0]) == key[0]
            || "-_=+[];,./'\\`<>".Contains(key[0]));

    internal static bool IsValid(Dictionary<string, string>? candidate)
    {
        var defaults = Defaults();
        return candidate is not null && candidate.Count == defaults.Count
            && candidate.All(pair => defaults.ContainsKey(pair.Key) && pair.Value is not null && IsKey(pair.Value))
            && candidate.Values.Distinct(StringComparer.Ordinal).Count() == candidate.Count;
    }
}
