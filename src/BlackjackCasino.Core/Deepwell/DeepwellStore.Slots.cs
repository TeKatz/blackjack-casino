using System.Text.Json;

namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellSlotFile(int Version, string Name, DateTimeOffset SavedAt, DateTimeOffset OpenedAt,
    DeepwellSave? Save, bool Deleted = false);
public sealed record DeepwellSlotRead(DeepwellLoadStatus Status, DeepwellSlotFile? File);
public sealed record DeepwellSlotCard(int Id, string Status, string? Name, DateTimeOffset? SavedAt,
    int? MaxDepth, long? ActiveTicks, bool PartialTime, bool LastActive);

public sealed partial class DeepwellStore
{
    internal const int SlotCount = 5;
    internal const int NameLimit = 40;

    private string SlotPath(int id)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(id,1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(id,SlotCount);
        return Path.Combine(profilePath,$"deepwell-slot-{id}.json");
    }

    internal static string? SlotName(string? raw)
    {
        string? name = raw?.Trim();
        return name is { Length: > 0 and <= NameLimit } && !name.Any(char.IsControl) ? name : null;
    }

    public void AdoptLegacy()
    {
        // Slot 1 (including its deletion tombstone) is the adoption marker.
        // The validated save and its metadata commit in one atomic rename.
        if (ReadSlotFile(1).Status != DeepwellLoadStatus.Empty || File.Exists(SlotPath(1))) return;
        var previous = Load();
        if (previous.Save is not { } save || !save.IsValid()) return;
        var date = new DateTimeOffset(File.GetLastWriteTimeUtc(path));
        try { WriteFile(SlotPath(1), new DeepwellSlotFile(1,"Expedition 1",date,date,save), overwrite:false); }
        catch (IOException) when (File.Exists(SlotPath(1))) { }
    }

    private DeepwellSlotRead ReadSlotFile(int id)
    {
        try
        {
            using var stream = File.OpenRead(SlotPath(id));
            if (stream.Length is 0 or > MaxBytes) return new(DeepwellLoadStatus.Invalid,null);
            var slot = JsonSerializer.Deserialize<DeepwellSlotFile>(stream,Json);
            if (slot is not { Version: 1 } || SlotName(slot.Name) is null || SlotName(slot.Name) != slot.Name)
                return new(DeepwellLoadStatus.Invalid,null);
            if (slot.Deleted)
                return slot.Save is null ? new(DeepwellLoadStatus.Empty,slot) : new(DeepwellLoadStatus.Invalid,null);
            if (slot.Save?.IsValid() != true || slot.SavedAt == default || slot.OpenedAt == default)
                return new(DeepwellLoadStatus.Invalid,null);
            var save = Upgrade(slot.Save);
            return save.IsValid() ? new(DeepwellLoadStatus.Valid,slot with { Save = save })
                : new(DeepwellLoadStatus.Invalid,null);
        }
        catch (FileNotFoundException) { return new(DeepwellLoadStatus.Empty,null); }
        catch (DirectoryNotFoundException) { return new(DeepwellLoadStatus.Empty,null); }
        catch (JsonException) { return new(DeepwellLoadStatus.Invalid,null); }
        catch (IOException) { return new(DeepwellLoadStatus.Unavailable,null); }
        catch (UnauthorizedAccessException) { return new(DeepwellLoadStatus.Unavailable,null); }
    }

    public DeepwellSlotRead ReadSlot(int id)
    {
        var result = ReadSlotFile(id);
        if (id != 1 || result is not { Status: DeepwellLoadStatus.Empty, File: null }) return result;
        // A corrupt or interrupted legacy adoption remains visible. Continue
        // never invents a fresh expedition in its place.
        var legacy = Load();
        return new(legacy.Save is not null ? DeepwellLoadStatus.Unavailable : legacy.Status,null);
    }

    public DeepwellSlotCard[] SlotCards()
    {
        var reads = Enumerable.Range(1,SlotCount).Select(ReadSlot).ToArray();
        int last = Enumerable.Range(0,SlotCount).Where(i => reads[i].Status == DeepwellLoadStatus.Valid)
            .OrderByDescending(i=>reads[i].File!.OpenedAt).DefaultIfEmpty(-1).First();
        return reads.Select((slot,i) =>
        {
            var save = slot.File?.Save;
            return new DeepwellSlotCard(i+1,slot.Status.ToString().ToLowerInvariant(),save is null ? null : slot.File!.Name,
                save is null ? null : slot.File!.SavedAt,save?.MaxDepth,save?.Depths?.ActiveTicks,save?.Depths?.Migrated == true,i == last);
        }).ToArray();
    }

    public void WriteSlot(int id, DeepwellSlotFile slot) => WriteFile(SlotPath(id),slot);

    public void DeleteSlot(int id, DeepwellSlotFile? slot, DateTimeOffset now) =>
        WriteSlot(id,new(1,slot?.Name ?? $"Expedition {id}",now,now,null,true));

    internal bool HideTutorial()
    {
        try
        {
            using var file = File.OpenRead(Path.Combine(profilePath,"deepwell-tutorial.json"));
            return file.Length is > 0 and <= 5 && JsonSerializer.Deserialize<bool>(file,Json);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException) { return false; }
    }

    internal void WriteTutorial(bool hidden) => WriteFile(Path.Combine(profilePath,"deepwell-tutorial.json"),hidden);
}
