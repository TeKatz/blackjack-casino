namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellRopeAim(int X, int Y, string? PlaceError, string? RemoveError);
public sealed record DeepwellRopeEffect(int Revision, int X, int Y, bool Removed);

public sealed partial class DeepwellMine
{
    public bool RopeMode { get; private set; }
    public DeepwellRopeAim? RopeAim { get; private set; }
    public DeepwellRopeEffect? RopeEffect { get; private set; }

    private void AimRope(int? x, int? y)
    {
        RopeAim = RopeMode && x is int tx && y is int ty
            ? new(tx,ty,RopeError(tx,ty,remove:false),RopeError(tx,ty,remove:true)) : null;
    }

    private string? RopeError(int x,int y,bool remove)
    {
        if (x is < 0 or >= DeepwellMap.Width || y is < DeepwellMap.StartY or >= DeepwellMap.Height) return "rope-field";
        int dx = x-State.X, dy = y-State.Y;
        int distance = Math.Abs(dx)+Math.Abs(dy);
        if (distance > 2 || dx != 0 && dy != 0) return "rope-reach";
        if (distance == 2 && Tile(State.X+Math.Sign(dx),State.Y+Math.Sign(dy)) != '.') return "rope-obstructed";
        if (Tile(x,y) != '.') return "rope-field";
        bool exists = HasRope(x,y);
        if (remove)
        {
            if (!exists) return "rope-missing";
            if (x == DeepwellMap.SpawnX && y <= 2 || DeepwellMap.Depots.Any(depot=>depot.X == x && depot.Y == y)
                || DeepwellIndustrial.LiftStops.Any(stop=>stop.X == x && stop.Y == y)) return "rope-anchor";
            if (distance == 0) return "rope-in-use";
            return null;
        }
        if (exists) return "rope-present";
        if (State.Ropes.Count >= RopeCapacity) return "rope-empty";
        if (Support(x-1,y) || Support(x+1,y) || Support(x,y-1) || Support(x,y+1)
            || DeepwellMap.HasDepotPlatform(x,y) || x == DeepwellMap.SpawnX && y == DeepwellMap.StartY) return null;
        return "rope-unsupported";

        bool Support(int nx,int ny) => nx >= 0 && nx < DeepwellMap.Width && ny >= DeepwellMap.StartY
            && (HasRope(nx,ny) || Tile(nx,ny) is not ('.' or '#'));
    }

    private bool LayRope(int x,int y,bool feedback = false)
    {
        if (RopeError(x,y,remove:false) is { } error)
        {
            if (feedback || error == "rope-empty") Report(error);
            return false;
        }
        State.Ropes.Add(DeepwellMap.Cell(x,y));
        ChangeTerrain();
        Changed = true;
        return true;
    }

    private bool HandleRope(string action,int? x,int? y)
    {
        if (action == "rope-mode")
        {
            RopeMode = !RopeMode;
            RopeAim = null;
            ClearDig();
            Report(RopeMode ? "rope-mode-on" : "rope-mode-off");
            return true;
        }
        if (action is not ("rope-place" or "rope-remove")) return false;
        if (!RopeMode || x is not int tx || y is not int ty) return true;
        bool remove = action == "rope-remove";
        if (remove)
        {
            if (RopeError(tx,ty,remove:true) is { } error) { Report(error); return true; }
            State.Ropes.Remove(DeepwellMap.Cell(tx,ty));
            ChangeTerrain();
        }
        else if (!LayRope(tx,ty,feedback:true)) return true;
        State.Expedition = Expedition with { UsedWinch = true };
        RopeEffect = new(TerrainRevision,tx,ty,remove);
        AimRope(tx,ty);
        Commit(remove ? "rope-removed" : "rope-placed");
        return true;
    }
}
