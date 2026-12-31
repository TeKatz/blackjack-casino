namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellPin(int X,int Y,string Name);
public sealed record DeepwellOutput(long Tick,string Item);

public sealed record DeepwellSurvey
{
    public const int Cells = DeepwellMap.Width * (DeepwellMap.Height + 1);
    public const int Window = 300 * DeepwellMap.TicksPerSecond;
    public byte[] Known { get; init; } = new byte[(Cells + 7) / 8];
    public DeepwellPin? Pin { get; init; }
    public Dictionary<string,long> Totals { get; init; } = [];
    public List<DeepwellOutput> Recent { get; init; } = [];
    public bool PartialProduction { get; init; }

    private static readonly HashSet<string> Products = DeepwellMap.Recipes.Select(recipe=>recipe.Output).Append("crudeOil").ToHashSet();
    internal DeepwellSurvey Copy() => this with { Known = (byte[])Known.Clone(), Totals = new(Totals), Recent = [..Recent] };
    public bool Contains(int cell) => cell >= 0 && cell < Cells && (Known[cell >> 3] & (1 << (cell & 7))) != 0;
    internal bool Reveal(int cell)
    {
        if (Contains(cell)) return false;
        Known[cell >> 3] |= (byte)(1 << (cell & 7));
        return true;
    }

    internal bool IsValid(DeepwellSave save)
    {
        long tick = save.Depths!.ActiveTicks;
        int boundary = save.Expedition!.Calibrated
            ? save.Depths.Focus ? save.Expedition.HasRestored(3) ? DeepwellMap.Height : DeepwellFinale.ThermalStart : DeepwellMap.IndustrialHeight
            : DeepwellMap.PreviousHeight;
        if (Known?.Length != (Cells+7)/8
            || Known.Skip(DeepwellMap.Cell(0,boundary)/8).Any(bits=>bits != 0)
            || Pin is { } pin && (!save.Expedition.Calibrated || pin.X is < 0 or >= DeepwellMap.Width
                || pin.Y < DeepwellMap.StartY || pin.Y >= boundary || !Contains(DeepwellMap.Cell(pin.X,pin.Y))
                || DeepwellStore.SlotName(pin.Name) is null || DeepwellStore.SlotName(pin.Name) != pin.Name)
            || Totals is null || Totals.Count > Products.Count || Totals.Any(pair=>!Products.Contains(pair.Key) || pair.Value <= 0)
            || Recent is null || Recent.Count > 512
            || Recent.Any(entry=>entry is null || entry.Item is null || !Totals.ContainsKey(entry.Item)
                || entry.Tick <= Math.Max(0,tick-Window) || entry.Tick > tick)) return false;
        return Recent.Zip(Recent.Skip(1)).All(pair=>pair.First.Tick <= pair.Second.Tick)
            && Recent.GroupBy(entry=>entry.Item).All(group=>group.LongCount() <= Totals[group.Key]);
    }
}

public sealed partial class DeepwellMine
{
    private int surveyedPosition = -1;
    private int surveyedTerrain = -1;
    private int surveyedRestored = -1;
    private readonly Dictionary<string,int> powerAllocated = [];
    public IReadOnlyDictionary<string,int> PowerAllocated => powerAllocated;
    public DeepwellPin? Pin => State.Survey?.Pin;
    public int GridAvailable { get; private set; }
    public int RemainingGrid => Math.Max(0,unusedSolar-Math.Max(0,BufferFlow)) + unusedFuelPower
        + (BufferFlow > 0 ? 0 : Math.Min(Math.Max(0,DeepwellIndustrial.BufferPower + BufferFlow),Industry.Buffer));
    public int GridDemand => Load + MissingPower.Keys.Sum(key=>attemptedPower.GetValueOrDefault(key));
    private readonly Dictionary<string,int> attemptedPower = [];
    public IReadOnlyDictionary<string,int> PowerRequested => attemptedPower;

    private void ObserveDemand(string? consumer,int power)
    {
        if (consumer is not null) attemptedPower[consumer] = power;
    }

    public object? SurveyChart => Expedition.Calibrated && State.Survey is { } survey
        ? new { survey.Known, survey.Pin } : null;

    public object ProductionReport()
    {
        var survey = State.Survey!;
        var recent = survey.Recent.GroupBy(entry=>entry.Item).ToDictionary(group=>group.Key,group=>group.Count());
        return new
        {
            survey.PartialProduction,
            Items = survey.Totals.OrderByDescending(item=>item.Value).ThenBy(item=>item.Key)
                .Select(item=>new { Item = item.Key, Total = item.Value, Recent = recent.GetValueOrDefault(item.Key) })
        };
    }

    private void RememberOutput(string item)
    {
        if (State.Survey is not { } survey) return;
        long previous = survey.Totals.GetValueOrDefault(item);
        if (previous < long.MaxValue) survey.Totals[item] = previous+1;
        survey.Recent.Add(new(Depths.ActiveTicks,item));
    }

    internal void RecoverSurvey()
    {
        foreach (int cell in State.Removed.Concat(State.Ropes))
        {
            var (x,y) = DeepwellMap.Position(cell);
            RevealNeighborhood(x,y);
        }
        for (int slot=0;slot<DeepwellMap.Depots.Count;slot++)
            if (Expedition.HasVisited(slot)) RevealNeighborhood(DeepwellMap.Depots[slot].X,DeepwellMap.Depots[slot].Y);
        ObservePosition();
    }

    private void RevealNeighborhood(int x,int y)
    {
        Reveal(x,y);
        Reveal(x-1,y); Reveal(x+1,y); Reveal(x,y-1); Reveal(x,y+1);
    }

    private bool Reveal(int x,int y)
    {
        if (State.Survey is null || x < 0 || x >= DeepwellMap.Width || y < -1 || y >= DeepwellMap.Height || Tile(x,y) == '#') return false;
        if (!State.Survey.Reveal(DeepwellMap.Cell(x,y))) return false;
        Changed = true;
        return true;
    }

    private void ObservePosition()
    {
        int center = DeepwellMap.Cell(State.X,State.Y);
        if (State.Survey is null || center == surveyedPosition && surveyedTerrain == TerrainRevision && surveyedRestored == Expedition.Restored) return;
        surveyedPosition = center;
        surveyedTerrain = TerrainRevision;
        surveyedRestored = Expedition.Restored;
        var visible = new Queue<(int X,int Y,int Steps)>();
        var visited = new HashSet<(int,int)> { (State.X,State.Y) };
        visible.Enqueue((State.X,State.Y,0));
        while (visible.TryDequeue(out var point))
        {
            Reveal(point.X,point.Y);
            if (point.Steps == 4 || Tile(point.X,point.Y) != '.') continue;
            Offer(point.X-1,point.Y); Offer(point.X+1,point.Y); Offer(point.X,point.Y-1); Offer(point.X,point.Y+1);
            void Offer(int x,int y)
            {
                if (y >= -1 && x >= 0 && x < DeepwellMap.Width && visited.Add((x,y))) visible.Enqueue((x,y,point.Steps+1));
            }
        }
    }

    private bool HandleSurvey(string action,string? name,int? x,int? y)
    {
        if (action is not ("map-pin" or "map-clear")) return false;
        if (!Expedition.Calibrated || State.Survey is not { } survey) return true;
        if (action == "map-clear") State.Survey = survey with { Pin = null };
        else if (x is >= 0 and < DeepwellMap.Width && y is >= -1 and < DeepwellMap.Height
            && survey.Contains(DeepwellMap.Cell(x.Value,y.Value)) && DeepwellStore.SlotName(name) is { } pin)
            State.Survey = survey with { Pin = new(x.Value,y.Value,pin) };
        else return true;
        Commit("map-updated");
        return true;
    }
}
