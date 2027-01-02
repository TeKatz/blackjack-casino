namespace BlackjackCasino.Core.CurioHouse;

[Flags]
public enum CurioClue
{
    None = 0, Letter = 1, Crest = 2, Cipher = 4, Journal = 8, Mirror = 16, Key = 32, CasketCoins = 64
}

public sealed record CurioDiscovery(string Action, int Minutes, int Condition, int Maximum, int Coins, string? Block);

public sealed partial record CurioHouseRun
{
    public const int Loupe = 6, Clock = 7, Pliers = 8, Plate = 9, TravelCase = 10;
    public const int Casket = 11, Goblet = 12, Medallion = 13, Journal = 14, Mirror = 15;

    public CurioClue Clues { get; init; }
    public string Caravan { get; init; } = "";
    public int DayMinuteLimit { get; init; } = DailyMinutes;
    public int StockCapacity => Capacity + (HasEquipment(TravelCase) ? 2 : 0);
    public int EquipmentLimit => Day < 3 ? 0 : Day < 8 ? 2 : 3;
    public int EquippedCount => Stock.Count(piece => piece.Equipped);
    public bool HasEquipment(int kind) => Stock.Any(piece => piece.Kind == kind && piece.Equipped);
    public bool CanHearRumor => Day >= 5 && !Clues.HasFlag(CurioClue.Letter) && Phase < 3;
    public bool CanResolve => Day >= 6 && Caravan.Length == 0 && Clues.HasFlag(CurioClue.Letter) && Phase < 3;

    private static bool IsEquipment(int kind) => kind is >= Loupe and <= TravelCase;
    private static bool IsMetal(int kind) => kind is 0 or 1 or 2 or 5 or Loupe or Clock or Pliers or Plate or Goblet or Medallion or Mirror;
    private static readonly int[] AntiquityOrder = [Casket, Loupe, Goblet, Pliers, Journal, Clock, Medallion, Plate, Mirror, TravelCase];

    public string? EquipBlock(CurioPiece piece, int? replacement = null)
    {
        if (Phase >= 3) return "closed";
        if (!IsEquipment(piece.Kind) || !piece.Examined) return "unexamined";
        if (piece.Equipped)
            return piece.Kind == TravelCase && Stock.Length > Capacity ? "capacity" : null;
        if (piece.Condition < 70 || piece.Wear > 0) return "restore";
        if (HasEquipment(piece.Kind)) return "duplicate";
        var previous = Stock.FirstOrDefault(candidate => candidate.Id == replacement && candidate.Equipped);
        if (previous?.Kind == TravelCase && Stock.Length > Capacity) return "capacity";
        return previous is null && EquippedCount >= EquipmentLimit ? "slots" : null;
    }

    private CurioHouseRun Equip(CurioPiece piece, int? replacement)
    {
        if (EquipBlock(piece, replacement) is not null) return this;
        return this with { Stock = Stock.Select(candidate => candidate.Id == piece.Id
            ? candidate with { Equipped = !piece.Equipped }
            : !piece.Equipped && candidate.Id == replacement ? candidate with { Equipped = false } : candidate).ToArray() };
    }

    private bool SaleFits(int item, int? partner) =>
        Stock.Length - (partner.HasValue ? 2 : 1) <= (Stock.Any(piece =>
            piece.Equipped && piece.Kind == TravelCase && piece.Id != item && piece.Id != partner) ? Capacity + 2 : Capacity);

    public CurioDiscovery? Discovery(string action, CurioPiece piece)
    {
        if (piece.Kind < Casket || piece.State.Length != 0) return null;
        if (!piece.Examined) return null;
        int time = 0, harm = 0, reward = 0;
        string? block = null;
        switch (action)
        {
            case "force-casket" when piece.Kind == Casket:
                harm = 15;
                reward = Clues.HasFlag(CurioClue.CasketCoins) ? 0 : 12;
                break;
            case "unlock-casket" when piece.Kind == Casket:
                block = Clues.HasFlag(CurioClue.Key) ? null : "key";
                reward = Clues.HasFlag(CurioClue.CasketCoins) ? 0 : 12;
                break;
            case "open-goblet" when piece.Kind == Goblet: time = 15; break;
            case "align" when piece.Kind == Medallion: break;
            case "open-journal" when piece.Kind == Journal: harm = 10; break;
            case "reveal-mirror" when piece.Kind == Mirror:
                block = piece.Condition >= 80 && piece.Wear == 0 ? null : "restore-mirror";
                break;
            default: return null;
        }
        if (Phase >= 3) block = "closed";
        else if (time > Minutes) block = "time";
        return new(action, time, Math.Max(0, piece.Condition - harm), piece.Maximum - harm, reward, block);
    }

    private CurioHouseRun Discover(CurioPiece piece, string action, string? choice)
    {
        var discovery = Discovery(action, piece);
        if (discovery is not { Block: null } ||
            (action is "force-casket" or "open-journal") && choice != "confirm" ||
            action == "align" && choice != "203") return this;
        var clues = action switch
        {
            "force-casket" or "unlock-casket" => CurioClue.Letter | CurioClue.CasketCoins,
            "open-goblet" => CurioClue.Crest,
            "align" => CurioClue.Cipher | CurioClue.Key,
            "open-journal" => CurioClue.Journal | CurioClue.Key,
            "reveal-mirror" => CurioClue.Mirror,
            _ => CurioClue.None
        };
        return Work(piece with { State = action, Maximum = discovery.Maximum, Condition = discovery.Condition, Soil = piece.Wear },
            -discovery.Coins, discovery.Minutes) with { Clues = Clues | clues };
    }

    public bool IsCaravanClaim(CurioPiece piece) => piece.Kind is Casket or Goblet or Medallion
        && piece.Examined && piece.Genuine && piece.State.Length > 0;

    public int CaravanOffer(CurioPiece piece) => Value(piece) + 18;
    public int EvidenceReward => 14 + (Clues.HasFlag(CurioClue.Crest) ? 4 : 0)
        + (Clues.HasFlag(CurioClue.Cipher) ? 4 : 0) + (Clues.HasFlag(CurioClue.Mirror) ? 4 : 0);

    private CurioHouseRun ResolveCaravan(string? choice, CurioPiece? piece)
    {
        if (!CanResolve) return this;
        if (choice == "report") return this with { Caravan = "reported", Money = Money + EvidenceReward };
        if (piece is null || !IsCaravanClaim(piece)) return this;
        if (choice == "keep") return this with { Caravan = "kept" };
        if (choice is not ("sell" or "return")) return this;
        return this with
        {
            Caravan = choice == "sell" ? "sold" : "returned",
            Money = Money + (choice == "sell" ? CaravanOffer(piece) : EvidenceReward),
            Stock = Stock.Where(candidate => candidate.Id != piece.Id).ToArray()
        };
    }
}
