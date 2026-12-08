using System.Diagnostics;
using System.Text.Json;
using BlackjackCasino.Core.Valley;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private ValleyState? valleyState;
    private string? valleySession;
    private long valleyClock;
    private int valleyProfile = 1;
    private string ValleyPath => ValleyProfilePath(valleyProfile);
    private string ValleyProfilePath(int slot) => ValleyProfiles.PathFor(runtime.ProfileDirectory, slot);
    private void ListValleyProfiles(string request)
    {
        var profiles = Enumerable.Range(1, ValleyProfiles.Count).Select(slot =>
            ValleyProfiles.Describe(ValleyProfilePath(slot), slot, MessageJson)).ToArray();
        Post("lobby.valley.profiles", new { Version = 1, RequestId = request, Profiles = profiles });
    }

    private void SaveValley(ValleyState state, bool create = false)
    {
        if (!ValleyFarm.Valid(state)) throw new InvalidDataException("Invalid farm state.");
        Directory.CreateDirectory(runtime.ProfileDirectory);
        string temporary = ValleyPath + ".tmp";
        using (var stream = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, state, MessageJson);
            stream.Flush(flushToDisk: true);
        }
        File.Move(temporary, ValleyPath, overwrite: !create);
    }

    private void SendValley(bool success, string code, string requestId = "")
        => Post("lobby.valley.snapshot", new
        {
            Version = 1, Session = valleySession, RequestId = requestId,
            Success = success, Code = code, State = valleyState,
            Catalog = ValleyFarm.Catalog,
            Maps = ValleyMaps.All,
            Actors = valleyState is null ? Array.Empty<ValleyActorView>() : ValleyDialogueEngine.Default.ActorsIn(valleyState),
            Dialogue = valleyState is null ? null : ValleyDialogueEngine.Default.View(valleyState),
        });

    private void OpenValleyFarm(JsonElement root)
    {
        if (!root.TryGetProperty("version", out var version) || version.ValueKind != JsonValueKind.Number || !version.TryGetInt32(out int protocol) || protocol != 1 ||
            !root.TryGetProperty("requestId", out var id) || id.ValueKind != JsonValueKind.String || !Guid.TryParse(id.GetString(), out _)) return;
        string request = id.GetString()!;
        string operation = root.TryGetProperty("operation", out var op) && op.ValueKind == JsonValueKind.String ? op.GetString() ?? "" : "load";
        if (operation == "list") { ListValleyProfiles(request); return; }
        if (operation is not ("new" or "load") || !root.TryGetProperty("profile", out var profile) || profile.ValueKind != JsonValueKind.Number || !profile.TryGetInt32(out int slot) || slot < 1 || slot > ValleyProfiles.Count) return;
        valleySession = null;
        valleyState = null;
        valleyProfile = slot;
        try
        {
            if (operation == "new" && File.Exists(ValleyPath)) { SendValley(false, "profile-occupied", request); return; }
            if (operation == "load" && !File.Exists(ValleyPath)) { SendValley(false, "profile-empty", request); return; }
            if (valleyState is null)
            {
                if (File.Exists(ValleyPath))
                {
                    if (new FileInfo(ValleyPath).Length > 1_000_000) throw new InvalidDataException("Farm save too large.");
                    var saved = JsonSerializer.Deserialize<ValleyState>(File.ReadAllText(ValleyPath), MessageJson);
                    if (saved is null) throw new InvalidDataException("Invalid farm save.");
                    if (!ValleyFarm.Valid(saved))
                    {
                        if (saved.Story?.Active is null) throw new InvalidDataException("Invalid farm save.");
                        var recovered = saved with { Story = saved.Story with { Active = null } };
                        if (!ValleyFarm.Valid(recovered)) throw new InvalidDataException("Invalid farm save.");
                        string backup = ValleyPath + ".dialogue-recovery.json";
                        if (!File.Exists(backup)) File.Copy(ValleyPath, backup);
                        SaveValley(recovered);
                        saved = recovered;
                    }
                    var upgraded = ValleyFarm.UpgradeInventorySlots(ValleyFarm.UpgradeEconomy(ValleyFarm.UpgradeWorld(saved)));
                    if (upgraded.WorldVersion != saved.WorldVersion)
                    {
                        string backup = ValleyPath + ".pre-world-expansion.json";
                        if (!File.Exists(backup)) File.Copy(ValleyPath, backup);
                    }
                    if (upgraded.EconomyVersion != saved.EconomyVersion)
                    {
                        string backup = ValleyPath + ".pre-economy.json";
                        if (!File.Exists(backup)) File.Copy(ValleyPath, backup);
                    }
                    if (saved.Inventory.Any(i=>i.Slot<0))
                    {
                        string backup = ValleyPath + ".pre-inventory-layout.json";
                        if (!File.Exists(backup)) File.Copy(ValleyPath, backup);
                    }
                    if (!ReferenceEquals(upgraded, saved)) SaveValley(upgraded);
                    valleyState = upgraded;
                }
                else
                {
                    var initial = ValleyFarm.New();
                    SaveValley(initial, create: true);
                    valleyState = initial;
                }
            }
            valleySession = Guid.NewGuid().ToString();
            valleyClock = Stopwatch.GetTimestamp();
            SendValley(true, "loaded", request);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException or InvalidDataException or InvalidOperationException)
        {
            SendValley(false, "load-error", request);
        }
    }

    private void ApplyValleyCommand(JsonElement root)
    {
        if (valleyState is not { } state || valleySession is null) return;
        static string ReadString(JsonElement r, string key) =>
            r.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : "";
        static int ReadInt(JsonElement r, string key, int fallback = 0) =>
            r.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out int n) ? n : fallback;
        static double ReadDouble(JsonElement r, string key) =>
            r.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDouble(out double n) ? n : double.NaN;
        string request = ReadString(root, "requestId");
        if (!Guid.TryParse(request, out _) || ReadInt(root, "version") != 1 || ReadString(root, "session") != valleySession)
            return;
        if (!root.TryGetProperty("expectedRevision", out var revision) || revision.ValueKind != JsonValueKind.Number ||
            !revision.TryGetInt64(out long expected) || expected != state.Revision)
        {
            SendValley(false, "stale", request);
            return;
        }
        string action = ReadString(root, "action"), item = ReadString(root, "item");
        string dialogueScene = ReadString(root, "dialogueScene"), dialogueNode = ReadString(root, "dialogueNode");
        if (action.Length > 20 || item.Length > 40 || dialogueScene.Length > 40 || dialogueNode.Length > 40) { SendValley(false, "invalid", request); return; }
        if (action == "tick" && Stopwatch.GetElapsedTime(valleyClock).TotalSeconds < 9)
        {
            SendValley(false, "clock", request);
            return;
        }
        try
        {
            var result = ValleyFarm.Apply(state, new ValleyIntent(action, ReadInt(root,"x",-1), ReadInt(root,"z",-1),
                item, ReadInt(root,"count",1), ReadDouble(root,"playerX"), ReadDouble(root,"playerZ"), ReadDouble(root,"direction"), ReadInt(root,"slot",-1),dialogueScene,dialogueNode));
            if (result.Success)
            {
                SaveValley(result.State);
                valleyState = result.State;
                if (action is "tick" or "sleep" or "rest") valleyClock = Stopwatch.GetTimestamp();
            }
            SendValley(result.Success, result.Code, request);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException or InvalidOperationException or OverflowException)
        {
            SendValley(false, "save-error", request);
        }
    }
}
