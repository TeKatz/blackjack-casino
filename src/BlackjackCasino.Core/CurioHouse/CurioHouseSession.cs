using System.Text.Json;

namespace BlackjackCasino.Core.CurioHouse;

public sealed class CurioHouseSession(string profileDirectory)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly string path = Path.Combine(profileDirectory, "curio-house-v1.json");
    private CurioHouseRun? saved;
    private CurioHouseRun? run;
    private string status = "empty";
    private string error = "";
    private string session = "";
    private int revision;

    public object? Handle(JsonElement message)
    {
        if (Number(message, "version") != 1) return null;
        string? command = Text(message, "command", 16);
        if (command == "open")
        {
            session = Guid.NewGuid().ToString("N");
            revision = 0;
            error = "";
            run = null;
            Load();
            return Snapshot();
        }

        if (session.Length == 0 || Text(message, "session", 32) != session ||
            Number(message, "expectedRevision") is not int expected || expected < 0 ||
            !Guid.TryParseExact(Text(message, "requestId", 36), "D", out _))
            return null;
        if (expected != revision) return Snapshot();

        revision++;
        error = "";
        switch (command)
        {
            case "new" when run is null || run.Phase >= 4:
                if ((status == "empty" || (status == "valid" && Flag(message, "confirmed"))) &&
                    Write(CurioHouseRun.Start(Random.Shared.Next())))
                    run = saved;
                break;
            case "continue" when run is null:
                if (status == "valid" && saved is { } existing)
                    run = existing.Lesson == 0 ? existing.Apply("intro", -1, null, null) : existing;
                break;
            case "save" when run is not null:
                Write(run);
                break;
            case "menu" when run is not null:
                if (Write(run)) run = null;
                break;
            default:
                if (run is null || command is null) break;
                var next = run.Apply(command, Number(message, "item") ?? -1, Number(message, "partner"),
                    Text(message, "choice", 16), Number(message, "u"), Number(message, "v"));
                if (!ReferenceEquals(next, run) && Write(next)) run = saved;
                break;
        }
        return Snapshot();
    }

    private object Snapshot() => new
    {
        Version = 1, Session = session, Revision = revision, Status = status, Error = error,
        Run = run is null ? null : new
        {
            run.Day, run.Week, run.Rent, run.Money, run.Minutes, run.Lesson, run.Phase, run.Visits,
            run.Negotiated, run.Story, run.StockCapacity, run.EquipmentLimit, run.EquippedCount, run.DayMinuteLimit,
            Clues = (int)run.Clues, run.Caravan, run.CanHearRumor, run.CanResolve, run.EvidenceReward, run.Specialty, run.Tools, run.BrushCost, run.ClothCost, run.RepairMinutes, BrushMinutes = CurioHouseRun.BrushMinutes,
            Market = run.Market.Select(piece => Piece(run, piece)), Stock = run.Stock.Select(piece => Piece(run, piece)),
            Buyer = run.Phase == 1 ? run.Buyer() : null
        }
    };

    private static object Piece(CurioHouseRun current, CurioPiece item) => new
    {
        item.Id, item.Kind, item.Cost, item.Examined, item.Wear, item.BenchU, item.BenchV, item.RestorationCost, item.Equipped, item.State, item.Maximum,
        EquipBlock = item.Examined && item.Kind is >= CurioHouseRun.Loupe and <= CurioHouseRun.TravelCase ? current.EquipBlock(item) : null,
        Claim = current.IsCaravanClaim(item), ClaimOffer = current.IsCaravanClaim(item) ? current.CaravanOffer(item) : 0,
        Discoveries = new[] { "force-casket", "unlock-casket", "open-goblet", "align", "open-journal", "reveal-mirror" }
            .Select(action => current.Discovery(action, item)).OfType<CurioDiscovery>(),
        JewelryDetail = item.Examined && item.Kind is 1 or CurioHouseRun.Medallion && current.HasEquipment(CurioHouseRun.Loupe)
            ? item.Genuine ? "original" : "replacement" : null,
        Risk = item.Wear >= 50 ? "surface" : item.Id % 3 == 0 ? "papers" : "unverified",
        Treatments = item.Examined ? new[] { current.Treatment("brush", item), current.Treatment("cloth", item) } : Array.Empty<CurioTreatment>(),
        Condition = item.Examined ? item.Condition : (int?)null,
        Genuine = item.Examined ? item.Genuine : (bool?)null,
        Value = item.Examined ? CurioHouseRun.Value(item) : (int?)null
    };

    private void Load()
    {
        saved = null;
        try
        {
            using var stream = File.OpenRead(path);
            if (stream.Length is > 0 and <= 32768 &&
                JsonSerializer.Deserialize<CurioHouseRun>(stream, Json) is { } data && data.IsValid())
                saved = data.Upgrade();
            status = saved is null ? "invalid" : "valid";
        }
        catch (FileNotFoundException) { status = "empty"; }
        catch (DirectoryNotFoundException) { status = "empty"; }
        catch (JsonException) { status = "invalid"; }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { status = "unavailable"; }
    }

    private bool Write(CurioHouseRun next)
    {
        string temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            Directory.CreateDirectory(profileDirectory);
            using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(stream, next, Json);
                stream.Flush(flushToDisk: true);
            }
            File.Move(temporary, path, overwrite: status == "valid");
            status = "valid";
            saved = next;
            return true;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            error = "save";
            return false;
        }
        finally
        {
            try { File.Delete(temporary); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
        }
    }

    private static JsonElement Field(JsonElement root, string key) =>
        root.ValueKind == JsonValueKind.Object && root.TryGetProperty(key, out var value) ? value : default;

    private static string? Text(JsonElement root, string key, int limit) =>
        Field(root, key) is { ValueKind: JsonValueKind.String } element &&
        element.GetString() is { } text && text.Length <= limit ? text : null;

    private static int? Number(JsonElement root, string key) =>
        Field(root, key) is { ValueKind: JsonValueKind.Number } element && element.TryGetInt32(out int value) ? value : null;

    private static bool Flag(JsonElement root, string key) => Field(root, key).ValueKind == JsonValueKind.True;
}
